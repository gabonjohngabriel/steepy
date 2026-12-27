import type { KettleSlot, KitchenState, KitchenStepOutcome } from '../types/kitchen.types';
import { DIRTY_DISH_AUTOCLEAR_SEC, DIRTY_DISH_RINSE_BEANS, KETTLE_OVERSTEEP_SEC, SINK_RINSE_SEC } from './constants';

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

