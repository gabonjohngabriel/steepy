import type { DrinkBaseId } from '@/shared/types';
import type { DrinkModifierId } from '@/features/cafe/types';
import type { KitchenState } from '../types/kitchen.types';
import { KETTLE_BREW_SEC, KETTLE_EARLY_PICK_SEC, KETTLE_OVERSTEEP_SEC, makeEmptyKettle, type KettleInteractionResult, type KitchenActionResult } from './constants';
import { findMatchingRecipeId } from './scoring';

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

