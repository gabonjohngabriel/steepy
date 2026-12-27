import type { DrinkBaseId } from '@/shared/types';
import type { BrewResult, DrinkModifierId } from '@/features/cafe/types';

export type KettleSlotId =
  | 'kettle_0'
  | 'kettle_1'
  | 'kettle_2'
  | 'kettle_3'
  | 'kettle_4';

export type KettleStatus = 'empty' | 'brewing' | 'perfect' | 'oversteeped';

export type HeldItem =
  | null
  | { kind: 'raw_base'; base: DrinkBaseId }
  | {
      kind: 'cup';
      base: DrinkBaseId;
      steep01: number;
      steepStatus: 'brewing' | 'perfect' | 'oversteeped';
      modifiers: DrinkModifierId[];
      recipeId: string | null;
    }
  | { kind: 'dirty_mug'; tableIndex: number };

export type KettleSlot = {
  id: KettleSlotId;
  base: DrinkBaseId | null;
  elapsedSec: number;
  targetSec: number;
  status: KettleStatus;
};

export type PrepCounterSlot = {
  item: Exclude<HeldItem, null> | null;
};

export type DishSinkState = {
  dirtyCount: number;
  washProgress01: number;
  washing: boolean;
};

export type DirtyTableDish = {
  tableIndex: number;
  elapsedSec: number;
};

export type KitchenState = {
  held: HeldItem;
  kettles: KettleSlot[];
  prepCounter: PrepCounterSlot;
  sink: DishSinkState;
  dirtyTables: DirtyTableDish[];
  comboStreak: number;
  maxCombo: number;
  oversteepedCount: number;
};

export type KitchenStepOutcome = {
  kitchen: KitchenState;
  rinseBeansEarned: number;
  autoClearedTables: number[];
};

export type KitchenServeOutcome = {
  brewResult: BrewResult;
  beansAwarded: number;
  rewardTier: 'full' | 'late' | 'relax';
  nextComboStreak: number;
  reputationDelta: number;
};
