import { create } from 'zustand';
import { startGoogleLiveSync, type LiveSyncStatus } from '../engine/googleLiveSync';
import { useSteepStore } from '@/store/useSteepStore';

interface LiveSyncUiState {
  status: LiveSyncStatus;
  message: string | null;
  active: boolean;
}

export const useLiveSyncStatus = create<LiveSyncUiState>()(() => ({
  status: 'idle',
  message: null,
  active: false,
}));

let stopFn: (() => void) | null = null;

export function stopGoogleLive(): void {
  stopFn?.();
  stopFn = null;
  useLiveSyncStatus.setState({ status: 'idle', message: null, active: false });
}

/** Start read-only live sync. Never throws: failures surface in `useLiveSyncStatus`. */
export async function connectGoogleLive(): Promise<void> {
  stopGoogleLive();
  try {
    stopFn = await startGoogleLiveSync({
      onEvents: (events) => useSteepStore.getState().setCalendarSync(events, 'google'),
      onStatus: (status, message) =>
        useLiveSyncStatus.setState({ status, message: message ?? null }),
    });
    useLiveSyncStatus.setState({ active: true });
  } catch (err) {
    useLiveSyncStatus.setState({
      status: 'error',
      active: false,
      message: err instanceof Error ? err.message : 'Could not connect to Google Calendar.',
    });
  }
}
