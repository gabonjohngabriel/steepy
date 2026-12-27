import type { DrinkModifierId } from '@/features/cafe/types';
import type { HeldItem, KitchenState } from '../types/kitchen.types';
import { MAX_CUP_MODIFIERS, type KitchenActionResult } from './constants';
import { findMatchingRecipeId } from './scoring';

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

