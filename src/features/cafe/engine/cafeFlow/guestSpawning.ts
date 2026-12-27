import type { VisitorId } from '@/shared/types';
import type { ActiveGuestOrder, ShiftMode } from '../../types/cafe.types';
import { WOODLAND_VISITORS, getVisitorInfo } from '../cafeEngine';
import { DRINK_RECIPES, getRecipeById } from '../recipes';
import {
  REVIEW_SHIFT_DURATION_SEC,
  SPAWN_CADENCE_MAX_SEC,
  SPAWN_CADENCE_MIN_SEC,
  SPAWN_INITIAL_DELAY_SEC,
  type OrderQuizResult,
  getPatienceConfig,
  getPatienceTier,
  pickEmptyTable,
  type CafeFlowGuest,
  type CafeFlowState,
  type SpawnGuestOptions,
} from './constants';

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
    maxTables,
    options.availableTableIndices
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

