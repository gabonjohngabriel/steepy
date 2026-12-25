/// <reference types="vite/client" />
import type { CalendarEvent, CalendarEventCategory } from '../types/burnout';

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as
  | string
  | undefined;

const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client';
const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
}

interface GoogleGlobal {
  accounts?: {
    oauth2?: GoogleAccountsOAuth2;
  };
}

export interface GoogleCalendarApiItem {
  id?: string;
  summary?: string;
  status?: string;
  start?: {
    dateTime?: string;
    date?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
  };
}

interface GoogleCalendarApiResponse {
  items?: GoogleCalendarApiItem[];
}

export function categorizeCalendarEvent(title: string): CalendarEventCategory {
  const normalized = title.toLowerCase();
  if (/\b(exam|quiz|midterm|final|finals|defense|test)\b/.test(normalized)) {
    return 'exam';
  }
  if (/\b(due|deadline|submit|submission|thesis|capstone|deliverable)\b/.test(normalized)) {
    return 'deadline';
  }
  if (/\b(lab|lecture|class|seminar|recitation|workshop)\b/.test(normalized)) {
    return 'class';
  }
  if (/\b(study|review|prep|reading)\b/.test(normalized)) {
    return 'study';
  }
  if (/\b(meeting|sync|org|standup|committee|check-in)\b/.test(normalized)) {
    return 'meeting';
  }
  return 'personal';
}

function getGoogleGlobal(): GoogleGlobal | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & { google?: GoogleGlobal }).google;
}

function loadGoogleIdentityScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (getGoogleGlobal()?.accounts?.oauth2) {
      resolve();
      return;
    }

    if (typeof document === 'undefined') {
      reject(new Error('Google Calendar sync is only available in a browser environment.'));
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_GSI_SRC}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Could not load Google Identity Services script.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_GSI_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('Could not load Google Identity Services script.'));
    document.head.appendChild(script);
  });
}

function parseGoogleDate(
  point: { dateTime?: string; date?: string } | undefined,
  fallbackMs: number
): string {
  if (point?.dateTime) {
    const parsed = new Date(point.dateTime);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  if (point?.date) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(point.date);
    if (match) {
      const local = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        9,
        0,
        0,
        0
      );
      return local.toISOString();
    }
  }
  return new Date(fallbackMs).toISOString();
}

export function isGoogleConfigured(): boolean {
  return Boolean(GOOGLE_CLIENT_ID?.trim());
}

export const GOOGLE_NOT_CONFIGURED_MESSAGE =
  'Google Calendar Client ID is not configured (missing VITE_GOOGLE_CLIENT_ID). Upload an .ics file or load the Finals Week Demo instead.';

/** Ask Google for a read-only Calendar access token. `prompt: 'none'`-style silent refresh uses ''. */
export async function requestGoogleAccessToken(prompt = ''): Promise<string> {
  const clientId = GOOGLE_CLIENT_ID?.trim();
  if (!clientId) throw new Error(GOOGLE_NOT_CONFIGURED_MESSAGE);

  await loadGoogleIdentityScript();
  const oauth2 = getGoogleGlobal()?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error(
      'Google OAuth client failed to initialize. Please check your connection and try again.'
    );
  }

  return new Promise<string>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_CALENDAR_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Google Calendar authorization was cancelled.'
            )
          );
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        reject(
          new Error(
            err.message || 'Google Calendar sign-in popup was closed before completing.'
          )
        );
      },
    });

    tokenClient.requestAccessToken({ prompt });
  });
}

/** Convert one Google Calendar API item into a CalendarEvent (null if unusable or cancelled). */
export function mapGoogleItem(
  item: GoogleCalendarApiItem,
  index: number,
  nowMs: number
): CalendarEvent | null {
  if (item.status === 'cancelled') return null;
  if (!item.start?.dateTime && !item.start?.date) return null;
  const title = item.summary?.trim() || 'Scheduled Event';
  const startIso = parseGoogleDate(item.start, nowMs);
  const startMs = new Date(startIso).getTime();
  const endIso = parseGoogleDate(item.end, startMs + 60 * 60 * 1000);
  const endMs = new Date(endIso).getTime();
  return {
    id: item.id || `gcal-${index}-${startMs}`,
    title,
    startIso,
    endIso: endMs > startMs ? endIso : new Date(startMs + 60 * 60 * 1000).toISOString(),
    category: categorizeCalendarEvent(title),
    source: 'google',
  };
}

/**
 * Apply an incremental Google delta: cancelled items remove events, others upsert.
 * Pure; returns a new array sorted by start time.
 */
export function mergeGoogleDelta(
  current: readonly CalendarEvent[],
  items: readonly GoogleCalendarApiItem[],
  nowMs: number = Date.now()
): CalendarEvent[] {
  const byId = new Map(current.map((e) => [e.id, e]));
  items.forEach((item, index) => {
    if (item.id && item.status === 'cancelled') {
      byId.delete(item.id);
      return;
    }
    const mapped = mapGoogleItem(item, index, nowMs);
    if (mapped) byId.set(mapped.id, mapped);
  });
  return [...byId.values()].sort(
    (a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime()
  );
}

export async function connectGoogleCalendar(): Promise<CalendarEvent[]> {
  const accessToken = await requestGoogleAccessToken('');

  const now = new Date();
  const timeMin = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString();
  const timeMax = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const url = new URL(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events'
  );
  url.searchParams.set('timeMin', timeMin);
  url.searchParams.set('timeMax', timeMax);
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('maxResults', '250');

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(
      `Google Calendar request failed (${response.status}). Please reconnect and try again.`
    );
  }

  const data = (await response.json()) as GoogleCalendarApiResponse;
  const items = Array.isArray(data.items) ? data.items : [];

  const events: CalendarEvent[] = [];
  items.forEach((item, i) => {
    const mapped = mapGoogleItem(item, i, now.getTime());
    if (mapped) events.push(mapped);
  });

  return events.sort(
    (a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime()
  );
}

function parseIcsDateValue(raw: string): { date: Date; isAllDay: boolean } | null {
  const value = raw.trim();

  // YYYYMMDDTHHMMSSZ (UTC)
  const utcMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  if (utcMatch) {
    const date = new Date(
      Date.UTC(
        Number(utcMatch[1]),
        Number(utcMatch[2]) - 1,
        Number(utcMatch[3]),
        Number(utcMatch[4]),
        Number(utcMatch[5]),
        Number(utcMatch[6])
      )
    );
    return Number.isNaN(date.getTime()) ? null : { date, isAllDay: false };
  }

  // YYYYMMDDTHHMMSS (floating / local time)
  const localTimeMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(value);
  if (localTimeMatch) {
    const date = new Date(
      Number(localTimeMatch[1]),
      Number(localTimeMatch[2]) - 1,
      Number(localTimeMatch[3]),
      Number(localTimeMatch[4]),
      Number(localTimeMatch[5]),
      Number(localTimeMatch[6])
    );
    return Number.isNaN(date.getTime()) ? null : { date, isAllDay: false };
  }

  // YYYYMMDD (all-day date)
  const dateOnlyMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  if (dateOnlyMatch) {
    const date = new Date(
      Number(dateOnlyMatch[1]),
      Number(dateOnlyMatch[2]) - 1,
      Number(dateOnlyMatch[3]),
      9,
      0,
      0,
      0
    );
    return Number.isNaN(date.getTime()) ? null : { date, isAllDay: true };
  }

  return null;
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

export function parseIcsCalendar(icsText: string): CalendarEvent[] {
  if (!icsText || typeof icsText !== 'string') return [];

  // RFC 5545 line unfolding: CRLF or LF followed by a single space or horizontal tab
  const normalized = icsText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const unfolded = normalized.replace(/\n[ \t]/g, '');
  const lines = unfolded.split('\n');

  const events: CalendarEvent[] = [];
  let inEvent = false;
  let uid = '';
  let summary = '';
  let dtStartRaw = '';
  let dtEndRaw = '';
  let eventIndex = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      uid = '';
      summary = '';
      dtStartRaw = '';
      dtEndRaw = '';
      continue;
    }

    if (line === 'END:VEVENT') {
      if (inEvent && dtStartRaw) {
        const parsedStart = parseIcsDateValue(dtStartRaw);
        if (parsedStart) {
          const parsedEnd = dtEndRaw ? parseIcsDateValue(dtEndRaw) : null;
          const defaultDurationMs = parsedStart.isAllDay
            ? 2 * 60 * 60 * 1000
            : 60 * 60 * 1000;
          const startMs = parsedStart.date.getTime();
          const endMs =
            parsedEnd && parsedEnd.date.getTime() > startMs
              ? parsedEnd.date.getTime()
              : startMs + defaultDurationMs;

          const title = summary ? unescapeIcsText(summary) : 'Scheduled Event';
          events.push({
            id: uid ? `ics-${uid}` : `ics-evt-${eventIndex}-${startMs}`,
            title,
            startIso: new Date(startMs).toISOString(),
            endIso: new Date(endMs).toISOString(),
            category: categorizeCalendarEvent(title),
            source: 'ics',
          });
          eventIndex += 1;
        }
      }
      inEvent = false;
      continue;
    }

    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;

    const rawProp = line.slice(0, colonIdx).toUpperCase();
    const propName = rawProp.split(';')[0];
    const propValue = line.slice(colonIdx + 1);

    if (propName === 'UID') {
      uid = propValue.trim();
    } else if (propName === 'SUMMARY') {
      summary = propValue;
    } else if (propName === 'DTSTART') {
      dtStartRaw = propValue.trim();
    } else if (propName === 'DTEND') {
      dtEndRaw = propValue.trim();
    }
  }

  return events.sort(
    (a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime()
  );
}

function makeDayEvent(
  baseNow: Date,
  dayOffset: number,
  startHour: number,
  startMinute: number,
  durationMinutes: number,
  id: string,
  title: string,
  category?: CalendarEventCategory
): CalendarEvent {
  const start = new Date(baseNow);
  start.setDate(start.getDate() + dayOffset);
  start.setHours(startHour, startMinute, 0, 0);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  return {
    id,
    title,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    category: category ?? categorizeCalendarEvent(title),
    source: 'demo',
  };
}

export function generateFinalsWeekDemoSchedule(
  now: Date = new Date()
): CalendarEvent[] {
  const upcomingExamStart = new Date(now.getTime() + 45 * 60 * 1000);
  const upcomingExamEnd = new Date(upcomingExamStart.getTime() + 90 * 60 * 1000);

  const events: CalendarEvent[] = [
    // Past 5 days — escalating finals-week rhythm
    makeDayEvent(now, -5, 9, 0, 90, 'demo-d5-1', 'Systems Architecture Lecture', 'class'),
    makeDayEvent(now, -5, 13, 0, 90, 'demo-d5-2', 'Statistics Review Session', 'study'),
    makeDayEvent(now, -5, 16, 0, 60, 'demo-d5-3', 'Student Org Weekly Sync', 'meeting'),

    makeDayEvent(now, -4, 9, 0, 90, 'demo-d4-1', 'Machine Learning Lab', 'class'),
    makeDayEvent(now, -4, 10, 35, 90, 'demo-d4-2', 'Algorithms Seminar', 'class'),
    makeDayEvent(now, -4, 14, 0, 120, 'demo-d4-3', 'Group Project Study Block', 'study'),
    makeDayEvent(now, -4, 18, 0, 60, 'demo-d4-4', 'Research Advisor Meeting', 'meeting'),

    makeDayEvent(now, -3, 8, 30, 90, 'demo-d3-1', 'Operating Systems Lecture', 'class'),
    makeDayEvent(now, -3, 10, 5, 90, 'demo-d3-2', 'Database Systems Lab', 'class'),
    makeDayEvent(now, -3, 13, 30, 120, 'demo-d3-3', 'Midterm Practice Review', 'study'),
    makeDayEvent(now, -3, 21, 45, 90, 'demo-d3-4', 'Thesis Literature Draft Deadline', 'deadline'),

    makeDayEvent(now, -2, 9, 0, 90, 'demo-d2-1', 'Software Engineering Studio', 'class'),
    makeDayEvent(now, -2, 10, 35, 90, 'demo-d2-2', 'Human-Computer Interaction Lab', 'class'),
    makeDayEvent(now, -2, 12, 10, 60, 'demo-d2-3', 'Capstone Team Sync', 'meeting'),
    makeDayEvent(now, -2, 15, 0, 120, 'demo-d2-4', 'Algorithms Final Prep', 'study'),
    makeDayEvent(now, -2, 22, 0, 90, 'demo-d2-5', 'Late-Night Thesis Slide Polish', 'deadline'),

    makeDayEvent(now, -1, 8, 30, 90, 'demo-d1-1', 'Distributed Systems Lecture', 'class'),
    makeDayEvent(now, -1, 10, 5, 90, 'demo-d1-2', 'Statistics Quiz', 'exam'),
    makeDayEvent(now, -1, 11, 40, 90, 'demo-d1-3', 'Data Visualization Lab', 'class'),
    makeDayEvent(now, -1, 14, 30, 120, 'demo-d1-4', 'Defense Dry-Run Study', 'study'),
    makeDayEvent(now, -1, 21, 35, 95, 'demo-d1-5', 'Final Thesis Manuscript Formatting', 'deadline'),

    // Today — back-to-back lectures/labs, upcoming defense ~45m from now, and late-night thesis block
    makeDayEvent(now, 0, 8, 30, 90, 'demo-d0-1', 'Distributed Systems Lecture', 'class'),
    makeDayEvent(now, 0, 10, 5, 90, 'demo-d0-2', 'Machine Learning Lab', 'class'),
    makeDayEvent(now, 0, 11, 40, 80, 'demo-d0-3', 'Algorithms Review Seminar', 'class'),
    {
      id: 'demo-d0-upcoming-exam',
      title: 'Capstone Thesis Defense Exam',
      startIso: upcomingExamStart.toISOString(),
      endIso: upcomingExamEnd.toISOString(),
      category: 'exam',
      source: 'demo',
    },
    makeDayEvent(now, 0, 21, 40, 95, 'demo-d0-late', 'Thesis Final Submission Package', 'deadline'),

    // Next 2 days — deadline cluster
    makeDayEvent(now, 1, 9, 0, 120, 'demo-p1-1', 'Algorithms Final Exam', 'exam'),
    makeDayEvent(now, 1, 11, 10, 90, 'demo-p1-2', 'Capstone Report Submission Due', 'deadline'),
    makeDayEvent(now, 1, 14, 0, 90, 'demo-p1-3', 'Systems Lab Practical', 'class'),
    makeDayEvent(now, 1, 17, 0, 60, 'demo-p1-4', 'Org Handover Meeting', 'meeting'),

    makeDayEvent(now, 2, 10, 0, 120, 'demo-p2-1', 'Operating Systems Final Exam', 'exam'),
    makeDayEvent(now, 2, 14, 0, 90, 'demo-p2-2', 'Term Paper Final Deadline', 'deadline'),
  ];

  return events.sort(
    (a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime()
  );
}
