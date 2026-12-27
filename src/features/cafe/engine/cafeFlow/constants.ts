import type { VisitorId } from '@/shared/types';
import type { ActiveGuestOrder, BrewResult, PatienceTier, ShiftMode } from '../../types/cafe.types';

export const REVIEW_SHIFT_DURATION_SEC = 240;
export const WRONG_ANSWER_TIP_MULTIPLIER = 0.6;
export const REGULAR_PATIENCE_SEC = 120;
export const FULL_REWARD_CUTOFF_REGULAR = 90;
export const PATIENT_PATIENCE_SEC = 180;
export const FULL_REWARD_CUTOFF_PATIENT = 120;

export const WALK_IN_DURATION_SEC = 2.6;
export const WALK_OUT_DURATION_SEC = 2.6;
export const SIP_DELIGHT_SEC = 4.5;

export const SPAWN_INITIAL_DELAY_SEC = 0.5;
export const SPAWN_CADENCE_MIN_SEC = 4.0;
export const SPAWN_CADENCE_MAX_SEC = 7.0;
export const REVIEW_NO_SPAWN_TAIL_SEC = 12;

export const TABLE_INDICES: readonly (0 | 1 | 2)[] = [0, 1, 2] as const;

export type OrderQuizResult = 'correct' | 'wrong' | 'skipped';

export type CafeFlowGuest = ActiveGuestOrder & {
  orderQuizResult?: OrderQuizResult;
  isScholarVip?: boolean;
  scholarQuizBonusClaimed?: boolean;
};

export interface CafeFlowState {
  mode: ShiftMode;
  dayNumber: number;
  shiftElapsedSec: number;
  /** 240 in 'review' mode, 0 in 'relax' or 'idle' (untimed) */
  shiftDurationSec: number;
  isComplete: boolean;
  guests: CafeFlowGuest[];
  unlockedRecipeIds: string[];
  nextSpawnInSec: number;
  spawnCounter: number;
  cupsServed: number;
  fullBeanCups: number;
  lateBeanCups: number;
  walkOuts: number;
  beansEarned: number;
  notesRead: number;
  breathsTaken: number;
}

export interface StepShiftOptions {
  paused: boolean;
  nowMs?: number;
  /** Optional list of table indices with unbussed dirty mugs to skip when seating new guests. */
  dirtyTableIndices?: readonly number[];
  /** Maximum simultaneous café tables available for seating (defaults to 3). */
  maxTables?: number;
  /**
   * When true, guests arriving from 'walking_in' transition directly to 'seated_ordered'
   * so visual Overcooked!-style tickets appear immediately without modal freeze.
   * Defaults to false to preserve existing 'seated_unordered' behavior.
   */
  autoOrderOnSeat?: boolean;
}

export interface SpawnGuestOptions {
  nowMs?: number;
  linkedTaskEventId?: string;
  preferredVisitorId?: VisitorId;
  preferredRecipeId?: string;
  /** Optional list of table indices with unbussed dirty mugs to skip when assigning a seat. */
  dirtyTableIndices?: readonly number[];
  /** Maximum simultaneous café tables available for seating (defaults to 3). */
  maxTables?: number;
}

export type GuestRewardTier = 'full' | 'late' | 'timeout';

export interface GuestBeansComputation {
  beans: number;
  tier: GuestRewardTier;
}

export interface PreparedCupOutcome {
  beansAwarded: number;
  rewardTier: 'full' | 'late' | 'relax';
  brewResult: BrewResult;
}

export interface DeliverCupOutcome {
  state: CafeFlowState;
  beansAwarded: number;
  rewardTier: GuestRewardTier;
  wantsHotelStay: boolean;
}

export interface ServeGuestOutcome {
  state: CafeFlowState;
  beansAwarded: number;
  rewardTier: GuestRewardTier;
  wantsHotelStay: boolean;
}

export function getPatienceTier(visitorId: VisitorId): PatienceTier {
  if (
    visitorId === 'rabbit' ||
    visitorId === 'bear' ||
    visitorId === 'capybara' ||
    visitorId === 'tarsier'
  ) {
    return 'patient';
  }
  return 'regular';
}

export function getPatienceConfig(tier: PatienceTier): {
  maxSec: number;
  fullRewardSec: number;
} {
  if (tier === 'patient') {
    return {
      maxSec: PATIENT_PATIENCE_SEC,
      fullRewardSec: FULL_REWARD_CUTOFF_PATIENT,
    };
  }
  return {
    maxSec: REGULAR_PATIENCE_SEC,
    fullRewardSec: FULL_REWARD_CUTOFF_REGULAR,
  };
}

/**
 * Returns the first unoccupied (and non-dirty, when provided) cafe table index (0..maxTables-1),
 * or null if all tables are busy or awaiting bussing.
 */
export function pickEmptyTable(
  guests: readonly ActiveGuestOrder[],
  dirtyTableIndices?: readonly number[],
  maxTables = 3
): number | null {
  const safeMax = Math.max(
    1,
    Math.floor(Number.isFinite(maxTables) ? maxTables : 3)
  );
  const occupied = new Set<number>();
  for (const guest of guests) {
    occupied.add(guest.tableIndex);
  }
  if (dirtyTableIndices) {
    for (const idx of dirtyTableIndices) {
      occupied.add(idx);
    }
  }
  for (let idx = 0; idx < safeMax; idx += 1) {
    if (!occupied.has(idx)) {
      return idx;
    }
  }
  return null;
}
