import type { BrewResult, VisitorId } from './wellness';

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

export type DailySleepHoursBucket = '<5h' | '5-6h' | '7-8h' | '8h+';

export interface DailyPlanFocusItem {
  id: string;
  text: string;
  done: boolean;
}

export interface DailyPlanState {
  /** Local calendar day key in YYYY-MM-DD format */
  dateKey: string;
  sleepHoursBucket: DailySleepHoursBucket;
  sleepQuality: 'rested' | 'okay' | 'tired';
  focusTaskIds: string[];
  customFocusItems: DailyPlanFocusItem[];
  justRestToday: boolean;
  morningHotelBonusBeans: number;
  completedAt: string;
}

export interface CarryingCupState {
  guestId: string;
  guestName: string;
  visitorId: VisitorId;
  recipeId: string;
  recipeName: string;
  brewResult: BrewResult;
  beansAwarded: number;
  rewardTier: 'full' | 'late' | 'relax';
}
