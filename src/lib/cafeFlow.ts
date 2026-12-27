import type {
  ActiveGuestOrder,
  BrewResult,
  PatienceTier,
  ShiftMode,
  ShiftSummary,
  VisitorId,
} from '../types/wellness';
import { WOODLAND_VISITORS, getVisitorInfo } from './cafeEngine';
import { DRINK_RECIPES, getRecipeById } from './recipes';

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

export function createInitialCafeFlowState(
  mode: ShiftMode,
  unlockedRecipeIds: readonly string[],
  dayNumber: number
): CafeFlowState {
  const safeDay = Math.max(1, Math.floor(dayNumber));
  const fallbackPool = DRINK_RECIPES.filter((r) => r.unlockLevel === 1).map(
    (r) => r.id
  );
  const validUnlocked = unlockedRecipeIds.filter((id) => Boolean(getRecipeById(id)));
  const pool = validUnlocked.length > 0 ? validUnlocked : fallbackPool;

  return {
    mode,
    dayNumber: safeDay,
    shiftElapsedSec: 0,
    shiftDurationSec: mode === 'review' ? REVIEW_SHIFT_DURATION_SEC : 0,
    isComplete: false,
    guests: [],
    unlockedRecipeIds: [...pool],
    nextSpawnInSec: mode === 'idle' ? 0 : SPAWN_INITIAL_DELAY_SEC,
    spawnCounter: 0,
    cupsServed: 0,
    fullBeanCups: 0,
    lateBeanCups: 0,
    walkOuts: 0,
    beansEarned: 0,
    notesRead: 0,
    breathsTaken: 0,
  };
}

function chooseRecipeId(
  unlockedRecipeIds: readonly string[],
  mode: ShiftMode,
  seed: number
): string {
  const fallbackPool = DRINK_RECIPES.filter((r) => r.unlockLevel === 1).map(
    (r) => r.id
  );
  const valid = unlockedRecipeIds.filter((id) => Boolean(getRecipeById(id)));
  const pool = valid.length > 0 ? valid : fallbackPool;

  if (mode === 'relax') {
    const soothingPool = pool.filter((id) => {
      const recipe = getRecipeById(id);
      return recipe && recipe.base !== 'espresso';
    });
    const relaxPool = soothingPool.length > 0 ? soothingPool : pool;
    return relaxPool[seed % relaxPool.length];
  }

  return pool[seed % pool.length];
}

function chooseVisitorId(
  guests: readonly ActiveGuestOrder[],
  seed: number,
  preferredVisitorId?: VisitorId
): VisitorId {
  if (preferredVisitorId) {
    return preferredVisitorId;
  }
  const activeVisitors = new Set(guests.map((g) => g.visitorId));
  const rotated = [
    ...WOODLAND_VISITORS.slice(seed % WOODLAND_VISITORS.length),
    ...WOODLAND_VISITORS.slice(0, seed % WOODLAND_VISITORS.length),
  ];
  const available = rotated.find((v) => !activeVisitors.has(v.id));
  return (available ?? rotated[0]).id;
}

/**
 * Spawns a woodland guest at the bottom courtyard entrance heading to an empty table.
 * Returns the original state unchanged if all tables are currently occupied.
 */
export function spawnGuestAtBottom(
  state: CafeFlowState,
  options: SpawnGuestOptions = {}
): CafeFlowState {
  const maxTables = options.maxTables ?? 3;
  const tableIndex = pickEmptyTable(
    state.guests,
    options.dirtyTableIndices,
    maxTables
  );
  if (tableIndex === null) {
    return state;
  }

  const nextCounter = state.spawnCounter + 1;
  const seed = state.dayNumber * 17 + nextCounter * 7 + tableIndex;
  const isScholarVip = nextCounter % 3 === 0;

  const visitorId = chooseVisitorId(
    state.guests,
    seed,
    options.preferredVisitorId
  );
  const visitor = getVisitorInfo(visitorId);
  const tier = getPatienceTier(visitorId);
  const { maxSec, fullRewardSec } = getPatienceConfig(tier);

  const recipeId =
    options.preferredRecipeId && getRecipeById(options.preferredRecipeId)
      ? options.preferredRecipeId
      : chooseRecipeId(state.unlockedRecipeIds, state.mode, seed);

  const storyLine = visitor.stories[seed % visitor.stories.length];

  const guest: CafeFlowGuest = {
    id: `guest-d${state.dayNumber}-s${nextCounter}-${visitorId}`,
    visitorId,
    visitorName: visitor.name,
    recipeId,
    storyLine,
    tableIndex,
    phase: 'walking_in',
    phaseElapsedSec: 0,
    patienceTier: tier,
    elapsedSec: 0,
    maxSec,
    fullRewardSec,
    beansAwarded: 0,
    linkedTaskEventId: options.linkedTaskEventId,
    spawnedAtMs: options.nowMs,
    ...(isScholarVip
      ? { isScholarVip: true, scholarQuizBonusClaimed: false }
      : {}),
  };

  const cadenceSpan = SPAWN_CADENCE_MAX_SEC - SPAWN_CADENCE_MIN_SEC;
  const nextCadence =
    SPAWN_CADENCE_MIN_SEC + ((nextCounter * 1.5) % (cadenceSpan + 0.5));

  return {
    ...state,
    guests: [...state.guests, guest],
    spawnCounter: nextCounter,
    nextSpawnInSec: Math.min(SPAWN_CADENCE_MAX_SEC, nextCadence),
  };
}

/**
 * Transitions a seated guest who is waving ('seated_unordered') into
 * 'seated_ordered', starting their 2m/3m patience timer in Review Mode.
 */
export function takeGuestOrder(
  state: CafeFlowState,
  guestId: string,
  orderQuizResult: OrderQuizResult = 'skipped'
): CafeFlowState {
  const idx = state.guests.findIndex((g) => g.id === guestId);
  if (idx === -1) return state;
  const guest = state.guests[idx];
  if (guest.phase !== 'seated_unordered') return state;

  const nextGuests = [...state.guests];
  nextGuests[idx] = {
    ...guest,
    phase: 'seated_ordered',
    phaseElapsedSec: 0,
    elapsedSec: 0,
    orderQuizResult,
  };

  return {
    ...state,
    guests: nextGuests,
  };
}

/**
 * Computes Beans awarded for serving a guest:
 * - 100% in full reward window (<= 90s regular, <= 120s patient) or in 'relax' mode
 * - 50% in late window (final 30s regular, final 60s patient)
 * - 0 on timeout
 * - Multiplies by WRONG_ANSWER_TIP_MULTIPLIER (0.6) when orderQuizResult === 'wrong'
 */
export function computeGuestBeans(
  baseBeans: number,
  guest: Pick<
    CafeFlowGuest,
    'elapsedSec' | 'maxSec' | 'fullRewardSec' | 'phase' | 'orderQuizResult'
  >,
  mode: ShiftMode
): GuestBeansComputation {
  const safeBase = Math.max(0, Math.round(baseBeans));

  if (guest.phase === 'leaving_timeout') {
    return { beans: 0, tier: 'timeout' };
  }

  const applyQuizMultiplier = (beans: number): number => {
    if (guest.orderQuizResult === 'wrong' && beans > 0) {
      return Math.max(1, Math.round(beans * WRONG_ANSWER_TIP_MULTIPLIER));
    }
    return beans;
  };

  if (mode === 'relax') {
    return { beans: applyQuizMultiplier(safeBase), tier: 'full' };
  }

  if (guest.elapsedSec >= guest.maxSec) {
    return { beans: 0, tier: 'timeout' };
  }

  if (guest.elapsedSec <= guest.fullRewardSec) {
    return { beans: applyQuizMultiplier(safeBase), tier: 'full' };
  }

  const lateBeans = safeBase > 0 ? Math.max(1, Math.round(baseBeans * 0.5)) : 0;
  return { beans: applyQuizMultiplier(lateBeans), tier: 'late' };
}

/**
 * Marks a Scholar VIP guest's optional 2× bonus quiz as claimed.
 */
export function markGuestScholarQuizClaimed(
  state: CafeFlowState,
  guestId: string
): CafeFlowState {
  const idx = state.guests.findIndex((g) => g.id === guestId);
  if (idx === -1) return state;
  const guest = state.guests[idx];
  if (guest.scholarQuizBonusClaimed) return state;

  const nextGuests = [...state.guests];
  nextGuests[idx] = {
    ...guest,
    scholarQuizBonusClaimed: true,
  };

  return {
    ...state,
    guests: nextGuests,
  };
}

/**
 * Advances the pure café shift simulation by deltaSec.
 * - When paused (reading notes, breathing, quiz), timers and guests do NOT advance.
 * - Guests arrive in 'seated_unordered' by default (or 'seated_ordered' when `autoOrderOnSeat` is true).
 * - Once 'seated_ordered', patience ticks down in 'review' mode (never in 'relax' mode).
 */
export function stepShiftSimulation(
  state: CafeFlowState,
  deltaSec: number,
  options: StepShiftOptions
): CafeFlowState {
  if (
    options.paused ||
    state.mode === 'idle' ||
    state.isComplete ||
    !Number.isFinite(deltaSec) ||
    deltaSec <= 0
  ) {
    return state;
  }

  const nextShiftElapsedSec = state.shiftElapsedSec + deltaSec;
  let walkOuts = state.walkOuts;

  const updatedGuests: CafeFlowGuest[] = [];

  for (const guest of state.guests) {
    if (guest.phase === 'walking_in') {
      const nextPhaseElapsed = guest.phaseElapsedSec + deltaSec;
      if (nextPhaseElapsed >= WALK_IN_DURATION_SEC) {
        updatedGuests.push({
          ...guest,
          phase: options.autoOrderOnSeat ? 'seated_ordered' : 'seated_unordered',
          phaseElapsedSec: 0,
          elapsedSec: 0,
        });
      } else {
        updatedGuests.push({
          ...guest,
          phaseElapsedSec: nextPhaseElapsed,
        });
      }
      continue;
    }

    if (guest.phase === 'seated_unordered') {
      // Timer stays at 0 until the player physically takes their order!
      updatedGuests.push(guest);
      continue;
    }

    if (guest.phase === 'seated_ordered') {
      if (state.mode === 'relax') {
        // Seated guests NEVER time out in Relax Mode.
        updatedGuests.push(guest);
      } else {
        const nextElapsed = guest.elapsedSec + deltaSec;
        if (nextElapsed >= guest.maxSec) {
          walkOuts += 1;
          updatedGuests.push({
            ...guest,
            phase: 'leaving_timeout',
            phaseElapsedSec: 0,
            elapsedSec: guest.maxSec,
            beansAwarded: 0,
          });
        } else {
          updatedGuests.push({
            ...guest,
            elapsedSec: nextElapsed,
          });
        }
      }
      continue;
    }

    if (guest.phase === 'leaving_happy') {
      const nextPhaseElapsed = guest.phaseElapsedSec + deltaSec;
      if (nextPhaseElapsed < SIP_DELIGHT_SEC + WALK_OUT_DURATION_SEC) {
        updatedGuests.push({
          ...guest,
          phaseElapsedSec: nextPhaseElapsed,
        });
      }
      continue;
    }

    if (guest.phase === 'leaving_timeout') {
      const nextPhaseElapsed = guest.phaseElapsedSec + deltaSec;
      if (nextPhaseElapsed < WALK_OUT_DURATION_SEC) {
        updatedGuests.push({
          ...guest,
          phaseElapsedSec: nextPhaseElapsed,
        });
      }
      continue;
    }
  }

  const shiftComplete =
    state.mode === 'review' && nextShiftElapsedSec >= state.shiftDurationSec;

  let nextState: CafeFlowState = {
    ...state,
    shiftElapsedSec: shiftComplete ? state.shiftDurationSec : nextShiftElapsedSec,
    isComplete: shiftComplete,
    guests: updatedGuests,
    walkOuts,
  };

  const canSpawn =
    !shiftComplete &&
    (state.mode === 'relax' ||
      nextState.shiftElapsedSec <
        state.shiftDurationSec - REVIEW_NO_SPAWN_TAIL_SEC);

  const maxTables = options.maxTables ?? 3;
  if (
    canSpawn &&
    pickEmptyTable(nextState.guests, options.dirtyTableIndices, maxTables) !==
      null
  ) {
    const remainingSpawn = nextState.nextSpawnInSec - deltaSec;
    if (remainingSpawn <= 0) {
      nextState = spawnGuestAtBottom(nextState, {
        nowMs: options.nowMs,
        dirtyTableIndices: options.dirtyTableIndices,
        maxTables,
      });
    } else {
      nextState = {
        ...nextState,
        nextSpawnInSec: remainingSpawn,
      };
    }
  }

  return nextState;
}

/**
 * Computes the reward outcome when the player finishes brewing a cup at the Brew Counter
 * (before carrying it to the guest's table).
 */
export function prepareCupForGuest(
  state: CafeFlowState,
  guestId: string,
  brewResult: BrewResult
): PreparedCupOutcome | null {
  const guest = state.guests.find((g) => g.id === guestId);
  if (
    !guest ||
    (guest.phase !== 'seated_ordered' && guest.phase !== 'seated_unordered')
  ) {
    return null;
  }

  const { beans, tier } = computeGuestBeans(
    brewResult.beansEarned,
    guest,
    state.mode
  );
  const rewardTier: 'full' | 'late' | 'relax' =
    state.mode === 'relax' ? 'relax' : tier === 'late' ? 'late' : 'full';

  return {
    beansAwarded: beans,
    rewardTier,
    brewResult,
  };
}

/**
 * Delivers a brewed cup to a seated guest at their table, awarding Beans,
 * marking the guest 'leaving_happy', updating shift counters, and signaling
 * whether the delighted guest wants to ride the elevator up to Steepy Hotel!
 */
export function deliverCupToGuest(
  state: CafeFlowState,
  guestId: string,
  outcome: PreparedCupOutcome,
  options?: { rng?: () => number }
): DeliverCupOutcome {
  const idx = state.guests.findIndex((g) => g.id === guestId);
  if (idx === -1) {
    return { state, beansAwarded: 0, rewardTier: 'timeout', wantsHotelStay: false };
  }

  const guest = state.guests[idx];
  if (guest.phase !== 'seated_ordered' && guest.phase !== 'seated_unordered') {
    return { state, beansAwarded: 0, rewardTier: 'timeout', wantsHotelStay: false };
  }

  const rewardTier: GuestRewardTier =
    outcome.rewardTier === 'late' ? 'late' : 'full';
  const beans = Math.max(0, Math.round(outcome.beansAwarded));

  const updatedGuest: ActiveGuestOrder = {
    ...guest,
    phase: 'leaving_happy',
    phaseElapsedSec: 0,
    beansAwarded: beans,
    servedQuality: outcome.brewResult.quality,
  };

  const nextGuests = [...state.guests];
  nextGuests[idx] = updatedGuest;

  const nextCupsServed = state.cupsServed + 1;
  // 50% of delighted café guests choose to head over to Steepy Hotel's Front Desk
  const rng = options?.rng ?? Math.random;
  const wantsHotelStay = rng() < 0.5;

  const nextState: CafeFlowState = {
    ...state,
    guests: nextGuests,
    cupsServed: nextCupsServed,
    fullBeanCups: state.fullBeanCups + (rewardTier === 'full' ? 1 : 0),
    lateBeanCups: state.lateBeanCups + (rewardTier === 'late' ? 1 : 0),
    beansEarned: state.beansEarned + beans,
  };

  return {
    state: nextState,
    beansAwarded: beans,
    rewardTier,
    wantsHotelStay,
  };
}

/**
 * Convenience wrapper combining `prepareCupForGuest` + `deliverCupToGuest`.
 */
export function serveGuestInFlow(
  state: CafeFlowState,
  guestId: string,
  brewResult: BrewResult,
  options?: { rng?: () => number }
): ServeGuestOutcome {
  const prepared = prepareCupForGuest(state, guestId, brewResult);
  if (!prepared) {
    return { state, beansAwarded: 0, rewardTier: 'timeout', wantsHotelStay: false };
  }
  return deliverCupToGuest(state, guestId, prepared, options);
}

/**
 * Builds the Cozy Paper Shift Receipt summary.
 * Awards 1..3 Cozy Stars with zero negative deductions (faithful to PMID 30552080).
 */
export function buildShiftSummary(state: CafeFlowState): ShiftSummary {
  const mode: Exclude<ShiftMode, 'idle'> =
    state.mode === 'relax' ? 'relax' : 'review';

  let starsEarned: 1 | 2 | 3 = 1;
  if (mode === 'review') {
    if (
      state.cupsServed >= 3 ||
      (state.cupsServed >= 2 && (state.notesRead > 0 || state.breathsTaken > 0)) ||
      state.beansEarned >= 65
    ) {
      starsEarned = 3;
    } else if (
      state.cupsServed >= 1 ||
      state.notesRead > 0 ||
      state.breathsTaken > 0
    ) {
      starsEarned = 2;
    }
  } else {
    const calmActions = state.cupsServed + state.notesRead + state.breathsTaken;
    if (calmActions >= 3) {
      starsEarned = 3;
    } else if (calmActions >= 1) {
      starsEarned = 2;
    }
  }

  return {
    mode,
    dayNumber: state.dayNumber,
    cupsServed: state.cupsServed,
    fullBeanCups: state.fullBeanCups,
    lateBeanCups: state.lateBeanCups,
    walkOuts: state.walkOuts,
    beansEarned: Math.max(0, state.beansEarned),
    notesRead: state.notesRead,
    breathsTaken: state.breathsTaken,
    starsEarned,
    durationSec: Math.max(0, Math.round(state.shiftElapsedSec)),
  };
}
