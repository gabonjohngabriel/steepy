import type { QuizFormat, StudyNoteCategory } from '../../types/study.types';
import { MAX_SIP_MINUTES, MIN_SIP_MINUTES } from '@/store/useSteepStore';

export type NotesShelfTab = 'study' | 'pdfs' | 'practice' | 'calm';

export const CALM_GUIDE_TIPS: Record<string, readonly string[]> = {
  'curated-cyclic-sigh': [
    'Inhale through your nose, then add one quick top-up sip of air.',
    'Exhale slowly through your mouth for twice as long as you inhaled.',
    'Repeat 3–5 cycles (~60s) between study blocks to drop heart rate.',
  ],
  'curated-bedtime-buffer': [
    'Stop new study material 60–90 minutes before your target bedtime.',
    'Switch to Relax Mode or 4-7-8 breathing instead of late-night cramming.',
    'Let sleep consolidate what you already reviewed today.',
  ],
  'curated-non-punitive': [
    'Treat missed days as neutral pauses, never broken streaks.',
    'Celebrate tiny starts — one page or one breath still counts.',
    'Keep goals gentle so returning tomorrow feels welcoming.',
  ],
  'curated-micro-breaks': [
    'Step away for 3–5 minutes every 20–30 minutes of deep reading.',
    'Stand up, stretch your shoulders, or look away from screens.',
    'Use short shifts to pace energy before fatigue sets in.',
  ],
  'curated-cozy-adherence': [
    'Pair a study review with a warm drink or calming ambient sound.',
    'Personalize one small space so opening your notes feels inviting.',
    'Anchor check-ins to an existing daily cue like morning tea.',
  ],
};

export const EMPTY_READ_REWARD_DATES: Record<string, string> = {};

export const SIP_CHOICES = [MIN_SIP_MINUTES, 15, MAX_SIP_MINUTES] as const;

export const CATEGORY_META: Record<
  StudyNoteCategory,
  { label: string; bg: string; text: string }
> = {
  study: { label: 'Study', bg: '#FFF1B8', text: '#5E420E' },
  calm: { label: 'Calm', bg: '#DCF0E0', text: '#245130' },
  sleep: { label: 'Sleep', bg: '#DCE3F9', text: '#344575' },
};

export const QA_FORMAT_META: Record<
  QuizFormat,
  { label: string; shortLabel: string; bg: string; text: string; hint: string }
> = {
  multiple_choice: {
    label: 'Multiple Choice',
    shortLabel: 'MC',
    bg: '#FFF1B8',
    text: '#5E420E',
    hint: 'Add 2–4 choices; the answer is matched automatically.',
  },
  fill_blank: {
    label: 'Fill in the Blank',
    shortLabel: 'Fill Blank',
    bg: '#DCF0E0',
    text: '#245130',
    hint: 'Use _____ in the prompt where the missing term goes.',
  },
  identification: {
    label: 'Identification',
    shortLabel: 'ID',
    bg: '#DCE3F9',
    text: '#344575',
    hint: 'Ask a direct recall question with a concise answer.',
  },
  matching: {
    label: 'Matching Type',
    shortLabel: 'Match',
    bg: '#F2E4FA',
    text: '#4E2C6E',
    hint: 'Pairs terms with definitions (auto-generated from PDFs).',
  },
};

export function newModuleId(): string {
  return `mod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function keywordsFromName(name: string): string[] {
  return name
    .replace(/\.pdf$/i, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);
}
