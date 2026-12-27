import type { NoteQuizQuestion } from '@/features/study';
import type { DrinkBaseId, VisitorId } from '@/shared/types';

export const OWL_COZY_TIPS: readonly string[] = [
  'Hoo-hoo! Tap a seated guest with "?" to take their order, brew at the counter, then walk their cup over!',
  'Press H anytime to admire your 3D Cutaway Steepy Hotel Tower upstairs and build cozy rooms.',
  'Press Tab for your OwlPhone, N for Study Notes, and B for a centered 60s Breathing break.',
  'Opening Study Notes, taking a breath, or visiting the Hotel Tower pauses all café shift timers automatically.',
  'Zero penalties here: polite walk-outs and peeking at notes never deduct your Beans or stars.',
];

export interface ActiveQuizState {
  mode: 'cafe_order' | 'hotel_bell' | 'hotel_fluff' | 'scholar_vip';
  guestId?: string;
  roomId?: string;
  visitorId: VisitorId;
  guestName: string;
  drinkRecipeName?: string;
  drinkBase?: DrinkBaseId;
  question: NoteQuizQuestion | null;
}

export type AppViewMode = 'health' | 'cafe' | 'tower';
