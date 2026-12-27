import type {
  HeldItem,
  KettleSlot,
  KettleSlotId,
  KitchenServeOutcome,
  KitchenState,
  KitchenStepOutcome,
} from '../types/kitchen';
import type { DrinkBaseId, DrinkModifierId, ShiftMode } from '../types/wellness';
import { evaluateBrewCraft, getVisitorInfo } from './cafeEngine';
import { computeGuestBeans, type CafeFlowGuest } from './cafeFlow';
import { DRINK_RECIPES, getRecipeById } from './recipes';

export const KETTLE_BREW_SEC = 4.5;
export const KETTLE_OVERSTEEP_SEC = 8.5;
export const KETTLE_EARLY_PICK_SEC = 2.2;
export const SINK_RINSE_SEC = 1.4;
export const DIRTY_DISH_AUTOCLEAR_SEC = 18.0;
export const DIRTY_DISH_RINSE_BEANS = 2;

export const MAX_CUP_MODIFIERS = 3;

export interface WingCafeUpgrades {
  slotsPerFloor: number;
  activeKettles: 3 | 4 | 5;
  brewSpeedMultiplier: number;
  tipMultiplier: number;
  hasBookshelfNook: boolean;
  hasPastryDisplay: boolean;
  hasEspressoExtension: boolean;
  perkLabel: string | null;
}

const ALL_KETTLE_IDS: readonly KettleSlotId[] = [
  'kettle_0',
  'kettle_1',
  'kettle_2',
  'kettle_3',
  'kettle_4',
];

export function getWingCafeUpgrades(slotsPerFloor: number): WingCafeUpgrades {
  const safeSlots = Number.isFinite(slotsPerFloor)
    ? Math.max(3, Math.floor(slotsPerFloor))
    : 3;
  if (safeSlots >= 6) {
    return {
      slotsPerFloor: safeSlots,
      activeKettles: 5,
      brewSpeedMultiplier: 1.25,
      tipMultiplier: 1.25,
      hasBookshelfNook: true,
      hasPastryDisplay: true,
      hasEspressoExtension: true,
      perkLabel: '🥐 +25% Tips · Grand Bar',
    };
  }
  if (safeSlots === 5) {
    return {
      slotsPerFloor: safeSlots,
      activeKettles: 5,
      brewSpeedMultiplier: 1.15,
      tipMultiplier: 1.15,
      hasBookshelfNook: true,
      hasPastryDisplay: true,
      hasEspressoExtension: false,
      perkLabel: '🥐 +15% Tips · K5',
    };
  }
  if (safeSlots === 4) {
    return {
      slotsPerFloor: safeSlots,
      activeKettles: 4,
      brewSpeedMultiplier: 1.0,
      tipMultiplier: 1.0,
      hasBookshelfNook: true,
      hasPastryDisplay: false,
      hasEspressoExtension: false,
      perkLabel: 'K4 + Reading Nook',
    };
  }
  return {
    slotsPerFloor: safeSlots,
    activeKettles: 3,
    brewSpeedMultiplier: 1.0,
    tipMultiplier: 1.0,
    hasBookshelfNook: false,
    hasPastryDisplay: false,
    hasEspressoExtension: false,
    perkLabel: null,
  };
}

export function ensureKitchenKettlesForWing(
  kitchen: KitchenState,
  slotsPerFloor: number
): KitchenState {
  const targetCount = getWingCafeUpgrades(slotsPerFloor).activeKettles;
  if (kitchen.kettles.length >= targetCount) {
    return kitchen;
  }
  const nextKettles = [...kitchen.kettles];
  for (let i = nextKettles.length; i < targetCount; i += 1) {
    const id = ALL_KETTLE_IDS[i];
    if (id) {
      nextKettles.push(makeEmptyKettle(id));
    }
  }
  return {
    ...kitchen,
    kettles: nextKettles,
  };
}

export type KettleAction = 'loaded' | 'picked' | 'busy' | 'empty' | 'hands_full';

export interface KitchenActionResult {
  ok: boolean;
  kitchen: KitchenState;
}

export interface KettleInteractionResult extends KitchenActionResult {
  action: KettleAction;
}

function makeEmptyKettle(id: KettleSlotId): KettleSlot {
  return {
    id,
    base: null,
    elapsedSec: 0,
    targetSec: KETTLE_BREW_SEC,
    status: 'empty',
  };
}

export function createInitialKitchenState(): KitchenState {
  return {
    held: null,
    kettles: [
      makeEmptyKettle('kettle_0'),
      makeEmptyKettle('kettle_1'),
      makeEmptyKettle('kettle_2'),
    ],
    prepCounter: { item: null },
    sink: { dirtyCount: 0, washProgress01: 0, washing: false },
    dirtyTables: [],
    comboStreak: 0,
    maxCombo: 0,
    oversteepedCount: 0,
  };
}

/**
 * Returns the recipe id whose base and exact modifier set match the given cup,
 * or null if no known recipe matches yet.
 */
export function findMatchingRecipeId(
  base: DrinkBaseId,
  modifiers: readonly DrinkModifierId[]
): string | null {
  const chosenSet = new Set(modifiers);
  for (const recipe of DRINK_RECIPES) {
    if (recipe.base !== base) continue;
    if (recipe.modifiers.length !== chosenSet.size) continue;
    let allMatch = true;
    for (const mod of recipe.modifiers) {
      if (!chosenSet.has(mod)) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) {
      return recipe.id;
    }
  }
  return null;
}

/**
 * Advances active kettle timers, sink rinsing, and table dirty-dish auto-clear.
 * Freezes completely when `paused === true` (reading Notes, Breathing, modals).
 */
export function stepKitchenSimulation(
  kitchen: KitchenState,
  deltaSec: number,
  paused: boolean,
  brewSpeedMultiplier = 1.0
): KitchenStepOutcome {
  if (paused || !Number.isFinite(deltaSec) || deltaSec <= 0) {
    return {
      kitchen,
      rinseBeansEarned: 0,
      autoClearedTables: [],
    };
  }

  const safeBrewSpeed =
    Number.isFinite(brewSpeedMultiplier) && brewSpeedMultiplier > 0
      ? brewSpeedMultiplier
      : 1.0;

  let oversteepedCount = kitchen.oversteepedCount;

  const nextKettles = kitchen.kettles.map((slot): KettleSlot => {
    if (slot.status === 'empty' || slot.base === null) {
      return slot;
    }
    const elapsedSec = slot.elapsedSec + deltaSec * safeBrewSpeed;
    const status: KettleSlot['status'] =
      elapsedSec >= KETTLE_OVERSTEEP_SEC
        ? 'oversteeped'
        : elapsedSec >= slot.targetSec
          ? 'perfect'
          : 'brewing';

    if (slot.status !== 'oversteeped' && status === 'oversteeped') {
      oversteepedCount += 1;
    }

    return {
      ...slot,
      elapsedSec,
      status,
    };
  });

  let rinseBeansEarned = 0;
  let sink = kitchen.sink;
  if (sink.dirtyCount > 0 && sink.washing) {
    let dirtyCount = sink.dirtyCount;
    let progress = sink.washProgress01 + deltaSec / SINK_RINSE_SEC;

    while (progress >= 1 && dirtyCount > 0) {
      progress -= 1;
      dirtyCount -= 1;
      rinseBeansEarned += DIRTY_DISH_RINSE_BEANS;
    }

    if (dirtyCount <= 0) {
      sink = { dirtyCount: 0, washProgress01: 0, washing: false };
    } else {
      sink = { dirtyCount, washProgress01: progress, washing: true };
    }
  }

  const autoClearedTables: number[] = [];
  const dirtyTables = kitchen.dirtyTables.reduce<KitchenState['dirtyTables']>(
    (acc, dish) => {
      const nextElapsed = dish.elapsedSec + deltaSec;
      if (nextElapsed >= DIRTY_DISH_AUTOCLEAR_SEC) {
        autoClearedTables.push(dish.tableIndex);
      } else {
        acc.push({ ...dish, elapsedSec: nextElapsed });
      }
      return acc;
    },
    []
  );

  return {
    kitchen: {
      ...kitchen,
      kettles: nextKettles,
      sink,
      dirtyTables,
      oversteepedCount,
    },
    rinseBeansEarned,
    autoClearedTables,
  };
}

/**
 * Picks a raw drink base from the Pantry. Allowed when hands are empty or
 * already holding a raw base (so players can swap choices effortlessly).
 */
export function pickBaseFromPantry(
  kitchen: KitchenState,
  base: DrinkBaseId
): KitchenActionResult {
  if (kitchen.held !== null && kitchen.held.kind !== 'raw_base') {
    return { ok: false, kitchen };
  }
  return {
    ok: true,
    kitchen: {
      ...kitchen,
      held: { kind: 'raw_base', base },
    },
  };
}

/**
 * Loads a raw base into an empty kettle, or lifts a brewed cup into empty hands.
 */
export function interactKettle(
  kitchen: KitchenState,
  kettleIndex: number
): KettleInteractionResult {
  if (
    !Number.isInteger(kettleIndex) ||
    kettleIndex < 0 ||
    kettleIndex >= kitchen.kettles.length
  ) {
    return { ok: false, action: 'empty', kitchen };
  }
  const kettle = kitchen.kettles[kettleIndex];
  if (!kettle) {
    return { ok: false, action: 'empty', kitchen };
  }

  if (kitchen.held?.kind === 'raw_base') {
    if (kettle.status !== 'empty') {
      return { ok: false, action: 'busy', kitchen };
    }
    const nextKettles = [...kitchen.kettles];
    nextKettles[kettleIndex] = {
      ...kettle,
      base: kitchen.held.base,
      elapsedSec: 0,
      targetSec: KETTLE_BREW_SEC,
      status: 'brewing',
    };
    return {
      ok: true,
      action: 'loaded',
      kitchen: {
        ...kitchen,
        held: null,
        kettles: nextKettles,
      },
    };
  }

  if (kitchen.held !== null) {
    return { ok: false, action: 'hands_full', kitchen };
  }

  if (kettle.status === 'empty' || kettle.base === null) {
    return { ok: false, action: 'empty', kitchen };
  }

  const canPick =
    kettle.status === 'perfect' ||
    kettle.status === 'oversteeped' ||
    (kettle.status === 'brewing' && kettle.elapsedSec >= KETTLE_EARLY_PICK_SEC);

  if (!canPick) {
    return { ok: false, action: 'busy', kitchen };
  }

  const steep01 = Math.max(0, Math.min(1, kettle.elapsedSec / KETTLE_OVERSTEEP_SEC));
  const steepStatus = kettle.status;
  const modifiers: DrinkModifierId[] = [];
  const recipeId = findMatchingRecipeId(kettle.base, modifiers);

  const nextKettles = [...kitchen.kettles];
  nextKettles[kettleIndex] = makeEmptyKettle(kettle.id);

  return {
    ok: true,
    action: 'picked',
    kitchen: {
      ...kitchen,
      held: {
        kind: 'cup',
        base: kettle.base,
        steep01,
        steepStatus,
        modifiers,
        recipeId,
      },
      kettles: nextKettles,
    },
  };
}

/**
 * Garnishes a held or counter-staged cup, or puts down / picks up / swaps items
 * with the prep counter when no modifier is provided.
 */
export function interactGarnishCounter(
  kitchen: KitchenState,
  modifier?: DrinkModifierId
): KitchenActionResult {
  if (modifier !== undefined) {
    const heldCup = kitchen.held?.kind === 'cup' ? kitchen.held : null;
    const counterCup =
      kitchen.prepCounter.item?.kind === 'cup'
        ? kitchen.prepCounter.item
        : null;

    const targetSlot = heldCup ? 'held' : counterCup ? 'counter' : null;
    const targetCup = heldCup ?? counterCup;

    if (!targetSlot || !targetCup) {
      return { ok: false, kitchen };
    }

    const exists = targetCup.modifiers.includes(modifier);
    let nextModifiers: DrinkModifierId[];
    if (exists) {
      nextModifiers = targetCup.modifiers.filter((m) => m !== modifier);
    } else if (targetCup.modifiers.length < MAX_CUP_MODIFIERS) {
      nextModifiers = [...targetCup.modifiers, modifier];
    } else {
      return { ok: false, kitchen };
    }

    const updatedCup: Extract<HeldItem, { kind: 'cup' }> = {
      ...targetCup,
      modifiers: nextModifiers,
      recipeId: findMatchingRecipeId(targetCup.base, nextModifiers),
    };

    if (targetSlot === 'held') {
      return { ok: true, kitchen: { ...kitchen, held: updatedCup } };
    }
    return {
      ok: true,
      kitchen: {
        ...kitchen,
        prepCounter: { item: updatedCup },
      },
    };
  }

  const held = kitchen.held;
  const onCounter = kitchen.prepCounter.item;

  if (held === null && onCounter === null) {
    return { ok: false, kitchen };
  }

  if (held !== null && onCounter === null) {
    if (held.kind === 'dirty_mug') {
      return { ok: false, kitchen };
    }
    return {
      ok: true,
      kitchen: {
        ...kitchen,
        held: null,
        prepCounter: { item: held },
      },
    };
  }

  if (held === null && onCounter !== null) {
    return {
      ok: true,
      kitchen: {
        ...kitchen,
        held: onCounter,
        prepCounter: { item: null },
      },
    };
  }

  // Both slots occupied — swap (dirty mugs belong in the sink, not on the prep counter).
  if (held !== null && held.kind === 'dirty_mug') {
    return { ok: false, kitchen };
  }

  return {
    ok: true,
    kitchen: {
      ...kitchen,
      held: onCounter,
      prepCounter: { item: held },
    },
  };
}

/**
 * Discards the currently held item cleanly with zero Bean penalty.
 */
export function interactTrashBin(kitchen: KitchenState): KitchenActionResult {
  if (kitchen.held === null) {
    return { ok: false, kitchen };
  }
  return {
    ok: true,
    kitchen: {
      ...kitchen,
      held: null,
    },
  };
}

/**
 * Idempotently records a dirty mug left at a table after a guest finishes sipping.
 */
export function addDirtyTableDish(
  kitchen: KitchenState,
  tableIndex: number
): KitchenState {
  if (kitchen.dirtyTables.some((d) => d.tableIndex === tableIndex)) {
    return kitchen;
  }
  return {
    ...kitchen,
    dirtyTables: [...kitchen.dirtyTables, { tableIndex, elapsedSec: 0 }],
  };
}

/**
 * Picks up a dirty mug from a table into empty hands.
 */
export function busTableDish(
  kitchen: KitchenState,
  tableIndex: number
): KitchenActionResult {
  if (kitchen.held !== null) {
    return { ok: false, kitchen };
  }
  const hasDish = kitchen.dirtyTables.some((d) => d.tableIndex === tableIndex);
  if (!hasDish) {
    return { ok: false, kitchen };
  }
  return {
    ok: true,
    kitchen: {
      ...kitchen,
      held: { kind: 'dirty_mug', tableIndex },
      dirtyTables: kitchen.dirtyTables.filter((d) => d.tableIndex !== tableIndex),
    },
  };
}

/**
 * Drops a held dirty mug into the dish sink and starts rinsing automatically.
 */
export function interactDishSink(kitchen: KitchenState): KitchenActionResult {
  if (kitchen.held?.kind === 'dirty_mug') {
    return {
      ok: true,
      kitchen: {
        ...kitchen,
        held: null,
        sink: {
          dirtyCount: kitchen.sink.dirtyCount + 1,
          washProgress01: kitchen.sink.washProgress01,
          washing: true,
        },
      },
    };
  }
  if (kitchen.sink.dirtyCount > 0 && !kitchen.sink.washing) {
    return {
      ok: true,
      kitchen: {
        ...kitchen,
        sink: {
          ...kitchen.sink,
          washing: true,
        },
      },
    };
  }
  return { ok: false, kitchen };
}

/**
 * Cozy combo multiplier rewarding smooth back-to-back serves.
 */
export function getComboMultiplier(comboStreak: number): number {
  if (comboStreak >= 4) return 1.5;
  if (comboStreak === 3) return 1.35;
  if (comboStreak === 2) return 1.2;
  return 1.0;
}

/**
 * Evaluates serving a hand-brewed cup to a guest order with non-punitive
 * over-steep handling, combo scaling, optional Scholar VIP 2× bonus, and reputation delta.
 */
export function evaluateKitchenServe(
  cup: Extract<HeldItem, { kind: 'cup' }>,
  guestOrder: Pick<
    CafeFlowGuest,
    | 'visitorId'
    | 'recipeId'
    | 'elapsedSec'
    | 'maxSec'
    | 'fullRewardSec'
    | 'phase'
    | 'orderQuizResult'
  >,
  comboStreak: number,
  mode: ShiftMode,
  scholarQuizDoubled = false,
  options?: { tipMultiplier?: number }
): KitchenServeOutcome {
  const recipe = getRecipeById(guestOrder.recipeId) ?? DRINK_RECIPES[0];
  const visitor = getVisitorInfo(guestOrder.visitorId);
  const [sweetMin, sweetMax] = recipe.sweetSpotRange;

  // Map kettle steepStatus onto the recipe's sweet spot so a 'perfect' kettle always hits true.
  const mappedSteepFill01 =
    cup.steepStatus === 'perfect'
      ? (sweetMin + sweetMax) / 2
      : cup.steepStatus === 'brewing'
        ? Math.max(0, sweetMin - 0.12)
        : Math.min(1, sweetMax + 0.12);

  const rawBrew = evaluateBrewCraft(
    guestOrder,
    cup.base,
    mappedSteepFill01,
    cup.modifiers
  );

  let feedbackLine = rawBrew.feedbackLine;
  if (cup.steepStatus === 'oversteeped' && rawBrew.baseMatched) {
    feedbackLine = `Extra bold steep! ${visitor.name} still loved your warm care — pulling the kettle when it glows gold keeps the tip full.`;
  } else if (cup.steepStatus === 'brewing' && rawBrew.baseMatched) {
    feedbackLine = `Light & gentle pour! ${visitor.name} smiled at the soft flavor — letting it steep to gold brings out the full aroma.`;
  }

  const brewResult = {
    ...rawBrew,
    steepInSweetSpot: cup.steepStatus === 'perfect',
    feedbackLine,
  };

  const safePrevStreak = Number.isFinite(comboStreak)
    ? Math.max(0, Math.floor(comboStreak))
    : 0;
  const nextComboStreak =
    brewResult.quality === 'cozy_perfect' || brewResult.quality === 'warm_good'
      ? safePrevStreak + 1
      : 0;

  const { beans: patienceBeans, tier } = computeGuestBeans(
    brewResult.beansEarned,
    guestOrder,
    mode
  );
  const rewardTier: KitchenServeOutcome['rewardTier'] =
    mode === 'relax' ? 'relax' : tier === 'late' ? 'late' : 'full';

  const multiplier = getComboMultiplier(nextComboStreak);
  const tipMultiplier =
    options?.tipMultiplier !== undefined &&
    Number.isFinite(options.tipMultiplier) &&
    options.tipMultiplier > 0
      ? options.tipMultiplier
      : 1.0;
  let beansAwarded = Math.max(
    0,
    Math.round(patienceBeans * multiplier * tipMultiplier)
  );
  if (scholarQuizDoubled) {
    beansAwarded *= 2;
  }

  const baseReputation =
    brewResult.quality === 'cozy_perfect'
      ? 12
      : brewResult.quality === 'warm_good'
        ? 8
        : 4;
  const reputationDelta = baseReputation + (scholarQuizDoubled ? 8 : 0);

  return {
    brewResult,
    beansAwarded,
    rewardTier,
    nextComboStreak,
    reputationDelta,
  };
}
