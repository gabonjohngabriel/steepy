import { computeGuestBeans, evaluateBrewCraft, getVisitorInfo, DRINK_RECIPES, getRecipeById, type CafeFlowGuest } from '@/features/cafe/engine';
import type { DrinkModifierId, ShiftMode } from '@/features/cafe/types';
import type { DrinkBaseId } from '@/shared/types';
import type { HeldItem, KitchenServeOutcome } from '../types/kitchen.types';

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

