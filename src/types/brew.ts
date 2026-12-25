export type TaskType = 'activity' | 'quiz' | 'exam' | 'review' | 'deadline';

export type TaskStatus = 'open' | 'done' | 'cancelled';

/** One real-world task, derived from a calendar event. */
export interface TaskOrder {
  eventId: string;
  type: TaskType;
  title: string;
  /** ISO timestamp of the event start (when it is due). */
  due: string;
  moduleId?: string;
  linkedNoteId?: string;
  status: TaskStatus;
  /** True when the player retagged the type; sync never overrides it. */
  typeOverridden?: boolean;
}

export interface ModuleMeta {
  id: string;
  name: string;
  sizeBytes: number;
  /** Lower-case words used to suggest this module for matching orders. */
  keywords: string[];
  addedAt: string;
}

export interface FocusSipState {
  eventId: string;
  moduleId: string;
  durationMs: number;
  /** Wall-clock end time while running; null while paused. */
  endsAtMs: number | null;
  /** Time left while paused. */
  remainingMs: number;
}
