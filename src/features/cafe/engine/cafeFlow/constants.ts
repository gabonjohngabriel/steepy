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
export const DEFAULT_ORDER_QUIZ_CHANCE = 0.65;

export const MAX_CUSTOMER_SEATS = 16;
export const INDOOR_LOBBY_SEAT_INDEX = 1;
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
  /** Optional explicit list of available seat indices (e.g. [1, 2, 5]). Overrides 0..maxTables-1 when provided. */
  availableTableIndices?: readonly number[];
  /**
   * Seat-arrival transition precedence when a guest finishes 'walking_in':
   * 1. When `autoOrderOnSeat` is `true`, always transition directly to 'seated_ordered'.
   * 2. Otherwise, when `orderQuizChance` is defined, clamp it to `[0, 1]` and roll
   *    `(options.rng ?? Math.random)() < chance`: `true` -> 'seated_unordered',
   *    `false` -> 'seated_ordered'.
   * 3. Otherwise, preserve the default 'seated_unordered' behavior.
   */
  autoOrderOnSeat?: boolean;
  /**
   * Optional probability in `[0, 1]` that a newly seated guest pauses in
   * 'seated_unordered' (asking an order quiz) when `autoOrderOnSeat` is not `true`.
   * Defaults to undefined (always 'seated_unordered').
   */
  orderQuizChance?: number;
  /** Optional random source returning `[0, 1)` for deterministic `orderQuizChance` rolls. */
  rng?: () => number;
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
  /** Optional explicit list of available seat indices (e.g. [1, 2, 5]). Overrides 0..maxTables-1 when provided. */
  availableTableIndices?: readonly number[];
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
 * Returns the first unoccupied (and non-dirty, when provided) cafe table index.
 * When `availableTableIndices` is provided, iterates those exact indices;
 * otherwise scans `0..maxTables-1`. Returns null if all tables are busy or awaiting bussing.
 */
export function pickEmptyTable(
  guests: readonly ActiveGuestOrder[],
  dirtyTableIndices?: readonly number[],
  maxTables = 3,
  availableTableIndices?: readonly number[]
): number | null {
  const occupied = new Set<number>();
  for (const guest of guests) {
    occupied.add(guest.tableIndex);
  }
  if (dirtyTableIndices) {
    for (const idx of dirtyTableIndices) {
      occupied.add(idx);
    }
  }
  if (availableTableIndices !== undefined) {
    for (const idx of availableTableIndices) {
      if (!occupied.has(idx)) {
        return idx;
      }
    }
    return null;
  }
  const safeMax = Math.max(
    1,
    Math.floor(Number.isFinite(maxTables) ? maxTables : 3)
  );
  for (let idx = 0; idx < safeMax; idx += 1) {
    if (!occupied.has(idx)) {
      return idx;
    }
  }
  return null;
}
