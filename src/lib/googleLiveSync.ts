import type { CalendarEvent } from '../types/burnout';
import {
  type GoogleCalendarApiItem,
  isGoogleConfigured,
  mergeGoogleDelta,
  requestGoogleAccessToken,
} from './calendarSync';

const EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
export const POLL_INTERVAL_MS = 60_000;

interface ListResponse {
  items?: GoogleCalendarApiItem[];
  nextPageToken?: string;
  nextSyncToken?: string;
}

/** Thrown for HTTP 410 (sync token expired) so the caller can do a full re-sync. */
export class SyncTokenResetError extends Error {}
class UnauthorizedError extends Error {}

export type LiveSyncStatus = 'idle' | 'syncing' | 'ok' | 'error';

export interface LiveSyncHandlers {
  onEvents: (events: CalendarEvent[]) => void;
  onStatus: (status: LiveSyncStatus, message?: string) => void;
}

async function listPages(
  accessToken: string,
  params: Record<string, string>
): Promise<{ items: GoogleCalendarApiItem[]; nextSyncToken?: string }> {
  const items: GoogleCalendarApiItem[] = [];
  let pageToken: string | undefined;
  let nextSyncToken: string | undefined;
  do {
    const url = new URL(EVENTS_URL);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (response.status === 410) throw new SyncTokenResetError('Sync token expired');
    if (response.status === 401) throw new UnauthorizedError('Access token expired');
    if (!response.ok) throw new Error(`Google Calendar request failed (${response.status}).`);
    const data = (await response.json()) as ListResponse;
    if (Array.isArray(data.items)) items.push(...data.items);
    pageToken = data.nextPageToken;
    nextSyncToken = data.nextSyncToken ?? nextSyncToken;
  } while (pageToken);
  return { items, nextSyncToken };
}

function fullSyncParams(now: Date): Record<string, string> {
  return {
    timeMin: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString(),
    timeMax: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    singleEvents: 'true',
    maxResults: '250',
  };
}

/**
 * Read-only incremental Google Calendar sync. Polls every ~60s and when the tab regains
 * focus. The access token lives in memory only. Returns a stop function.
 * Throws immediately if no Client ID is configured so the UI can degrade gracefully.
 */
export async function startGoogleLiveSync(handlers: LiveSyncHandlers): Promise<() => void> {
  if (!isGoogleConfigured()) throw new Error('Google Calendar is not configured.');

  handlers.onStatus('syncing');
  let accessToken = await requestGoogleAccessToken('');
  let syncToken: string | undefined;
  let events: CalendarEvent[] = [];
  let stopped = false;
  let running = false;

  const fullSync = async () => {
    const now = new Date();
    const { items, nextSyncToken } = await listPages(accessToken, fullSyncParams(now));
    events = mergeGoogleDelta([], items, now.getTime());
    syncToken = nextSyncToken;
  };

  const incrementalSync = async () => {
    const { items, nextSyncToken } = await listPages(accessToken, {
      syncToken: syncToken as string,
      singleEvents: 'true',
      maxResults: '250',
    });
    events = mergeGoogleDelta(events, items);
    syncToken = nextSyncToken ?? syncToken;
  };

  const runSync = async (retriedAuth = false): Promise<void> => {
    if (stopped || running) return;
    running = true;
    handlers.onStatus('syncing');
    try {
      if (syncToken) {
        try {
          await incrementalSync();
        } catch (err) {
          if (!(err instanceof SyncTokenResetError)) throw err;
          syncToken = undefined;
          await fullSync();
        }
      } else {
        await fullSync();
      }
      if (!stopped) {
        handlers.onEvents(events);
        handlers.onStatus('ok');
      }
    } catch (err) {
      if (err instanceof UnauthorizedError && !retriedAuth) {
        running = false;
        try {
          accessToken = await requestGoogleAccessToken('');
        } catch (authErr) {
          handlers.onStatus('error', (authErr as Error).message);
          return;
        }
        return runSync(true);
      }
      handlers.onStatus('error', err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      running = false;
    }
  };

  const onVisible = () => {
    if (document.visibilityState === 'visible') void runSync();
  };
  const timer = window.setInterval(() => void runSync(), POLL_INTERVAL_MS);
  document.addEventListener('visibilitychange', onVisible);

  await runSync();

  return () => {
    stopped = true;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
