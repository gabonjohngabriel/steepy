import { describe, expect, it } from 'vitest';
import {
  WOODLAND_VISITORS,
  computeCafeLevel,
  evaluateBrewCraft,
  generateShiftOrders,
  getVisitorInfo,
} from '../engine/cafeEngine';
import { DRINK_RECIPES, getRecipeById } from '../engine/recipes';

const EMPTY_HEARTS = {
  hedgehog: 0,
  fox: 0,
  rabbit: 0,
  bear: 0,
  capybara: 0,
  calico_cat: 0,
  shiba: 0,
  tarsier: 0,
};

describe('cafeEngine & recipes', () => {
  it('defines 10 unlockable recipes across Cafe Levels 1..5 and 8 woodland visitors with patience tiers', () => {
    expect(DRINK_RECIPES.length).toBe(10);
    expect(WOODLAND_VISITORS.length).toBe(8);
    expect(DRINK_RECIPES.some((r) => r.unlockLevel === 1)).toBe(true);
    expect(DRINK_RECIPES.some((r) => r.unlockLevel === 5)).toBe(true);

    expect(getVisitorInfo('hedgehog').patienceTier).toBe('regular');
    expect(getVisitorInfo('fox').patienceTier).toBe('regular');
    expect(getVisitorInfo('rabbit').patienceTier).toBe('patient');
    expect(getVisitorInfo('bear').patienceTier).toBe('patient');

    const capybara = getVisitorInfo('capybara');
    expect(capybara.name).toBe('Bibo the Capybara');
    expect(capybara.species).toBe('Capybara');
    expect(capybara.modelFile).toBe('visitor_capybara.glb');
    expect(capybara.accentHex).toBe('#8E9E6E');
    expect(capybara.patienceTier).toBe('patient');
    expect(capybara.favoriteBase).toBe('matcha');
    expect(capybara.stories.length).toBe(4);
    expect(capybara.delightQuotes.length).toBe(3);

    const calico = getVisitorInfo('calico_cat');
    expect(calico.name).toBe('Mochi the Calico Cat');
    expect(calico.species).toBe('Calico Cat');
    expect(calico.modelFile).toBe('visitor_calico_cat.glb');
    expect(calico.accentHex).toBe('#D88C51');
    expect(calico.patienceTier).toBe('regular');
    expect(calico.favoriteBase).toBe('hojicha');
    expect(calico.stories.length).toBe(4);
    expect(calico.delightQuotes.length).toBe(3);

    const shiba = getVisitorInfo('shiba');
    expect(shiba.name).toBe('Toby the Shiba');
    expect(shiba.species).toBe('Shiba Inu');
    expect(shiba.modelFile).toBe('visitor_shiba.glb');
    expect(shiba.accentHex).toBe('#CF6A4E');
    expect(shiba.patienceTier).toBe('regular');
    expect(shiba.favoriteBase).toBe('espresso');
    expect(shiba.stories.length).toBe(4);
    expect(shiba.delightQuotes.length).toBe(3);

    const tarsier = getVisitorInfo('tarsier');
    expect(tarsier.name).toBe('Tala the Tarsier');
    expect(tarsier.species).toBe('Philippine Tarsier');
    expect(tarsier.modelFile).toBe('visitor_tarsier.glb');
    expect(tarsier.accentHex).toBe('#9C836B');
    expect(tarsier.patienceTier).toBe('patient');
    expect(tarsier.favoriteBase).toBe('ginger');
    expect(tarsier.stories.length).toBe(4);
    expect(tarsier.delightQuotes.length).toBe(3);
  });

  it('generates 3 orders on Day 1 and 4 orders on Day 2+ using only unlocked recipes', () => {
    const unlocked = ['chamomile-honey', 'matcha-oat', 'iced-hibiscus'];

    const day1 = generateShiftOrders(1, unlocked, EMPTY_HEARTS);
    expect(day1.length).toBe(3);
    for (const order of day1) {
      expect(unlocked).toContain(order.recipeId);
      expect(order.status).toBe('waiting');
      expect([0, 1, 2, -1]).toContain(order.tableIndex);
    }

    const day2 = generateShiftOrders(2, unlocked, EMPTY_HEARTS);
    expect(day2.length).toBe(4);
    expect(day2.map((o) => o.tableIndex)).toEqual([0, 1, 2, -1]);
  });

  it('evaluates cozy_perfect, warm_good, and gentle_try with beansEarned and zero harsh penalties', () => {
    const [order] = generateShiftOrders(
      1,
      ['chamomile-honey'],
      EMPTY_HEARTS
    );
    const recipe = getRecipeById(order.recipeId)!;
    const midSweetSpot = (recipe.sweetSpotRange[0] + recipe.sweetSpotRange[1]) / 2;

    const perfect = evaluateBrewCraft(
      order,
      recipe.base,
      midSweetSpot,
      recipe.modifiers
    );
    expect(perfect.quality).toBe('cozy_perfect');
    expect(perfect.beansEarned).toBe(25);
    expect(perfect.heartDelta).toBe(1);
    expect(perfect.baseMatched && perfect.steepInSweetSpot && perfect.modifiersMatched).toBe(
      true
    );

    const warmGood = evaluateBrewCraft(order, recipe.base, 0.25, recipe.modifiers);
    expect(warmGood.quality).toBe('warm_good');
    expect(warmGood.beansEarned).toBe(18);
    expect(warmGood.steepInSweetSpot).toBe(false);

    const gentleTry = evaluateBrewCraft(order, 'espresso', 0.1, []);
    expect(gentleTry.quality).toBe('gentle_try');
    expect(gentleTry.beansEarned).toBeGreaterThan(0);
    expect(gentleTry.heartDelta).toBeGreaterThan(0);
    expect(gentleTry.starDelta).toBeGreaterThan(0);
  });

  it('advances cafe level cleanly as cups are served', () => {
    expect(computeCafeLevel(0)).toBe(1);
    expect(computeCafeLevel(3)).toBe(2);
    expect(computeCafeLevel(7)).toBe(3);
    expect(computeCafeLevel(12)).toBe(4);
    expect(computeCafeLevel(18)).toBe(5);
  });
});
