import type { KettleSlot, KettleSlotId, KitchenState } from '../types/kitchen.types';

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

export function makeEmptyKettle(id: KettleSlotId): KettleSlot {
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

