export type QuizFormat =
  | 'multiple_choice'
  | 'identification'
  | 'fill_blank'
  | 'matching';

export interface MatchingPair {
  id: string;
  term: string;
  definition: string;
}

export interface StudyQaCard {
  id: string;
  format: QuizFormat;
  prompt: string;
  answer: string;
  choices?: string[];
  matchingPairs?: MatchingPair[];
}

export interface NoteQuizQuestion {
  id: string;
  format: QuizFormat;
  prompt: string;
  answer: string;
  choices?: string[];
  matchingPairs?: MatchingPair[];
  sourceTitle: string;
  sourceExcerpt: string;
  sourceKind: 'note' | 'schedule' | 'pdf';
  sourcePage?: number;
}

export interface PdfStudyCard {
  id: string;
  term: string;
  summary: string;
  sourceTitle: string;
  sourcePage?: number;
  linkedQuestionId?: string;
}

export type StudyNoteCategory = 'study' | 'calm' | 'sleep';

export interface StudyNote {
  id: string;
  title: string;
  content: string;
  category: StudyNoteCategory;
  tags: string[];
  qaCards?: StudyQaCard[];
  createdAt: string;
  updatedAt: string;
  readCount: number;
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
