import { describe, expect, it } from 'vitest';
import {
  DIRTY_DISH_AUTOCLEAR_SEC,
  DIRTY_DISH_RINSE_BEANS,
  KETTLE_BREW_SEC,
  KETTLE_EARLY_PICK_SEC,
  KETTLE_OVERSTEEP_SEC,
  SINK_RINSE_SEC,
  addDirtyTableDish,
  busTableDish,
  createInitialKitchenState,
  ensureKitchenKettlesForWing,
  evaluateKitchenServe,
  findMatchingRecipeId,
  getComboMultiplier,
  getWingCafeUpgrades,
  interactDishSink,
  interactGarnishCounter,
  interactKettle,
  interactTrashBin,
  pickBaseFromPantry,
  stepKitchenSimulation,
} from '../engine';
import {
  FULL_REWARD_CUTOFF_REGULAR,
  REGULAR_PATIENCE_SEC,
} from '@/features/cafe/engine';

describe('kitchenEngine pure deterministic simulation', () => {
  it('initializes with empty hands, 3 empty kettles, empty prep counter, idle sink, and zero counters', () => {
    const k = createInitialKitchenState();
    expect(k.held).toBeNull();
    expect(k.kettles).toHaveLength(3);
    expect(k.kettles.map((s) => s.id)).toEqual([
      'kettle_0',
      'kettle_1',
      'kettle_2',
    ]);
    expect(k.kettles.every((s) => s.status === 'empty' && s.base === null)).toBe(
      true
    );
    expect(k.prepCounter.item).toBeNull();
    expect(k.sink).toEqual({ dirtyCount: 0, washProgress01: 0, washing: false });
    expect(k.dirtyTables).toEqual([]);
    expect(k.comboStreak).toBe(0);
    expect(k.maxCombo).toBe(0);
    expect(k.oversteepedCount).toBe(0);
  });

  it('freezes ALL kettle timers, sink rinse progress, and dirty dish timers when paused', () => {
    let k = createInitialKitchenState();
    k = pickBaseFromPantry(k, 'chamomile').kitchen;
    k = interactKettle(k, 0).kitchen;
    k = addDirtyTableDish(k, 0);
    k = busTableDish(k, 0).kitchen;
    k = interactDishSink(k).kitchen;
    k = addDirtyTableDish(k, 1);

    const before = stepKitchenSimulation(k, 1.0, false).kitchen;
    const pausedStep = stepKitchenSimulation(before, 30, true);

    expect(pausedStep.rinseBeansEarned).toBe(0);
    expect(pausedStep.autoClearedTables).toEqual([]);
    expect(pausedStep.kitchen).toBe(before);
    expect(pausedStep.kitchen.kettles[0].elapsedSec).toBe(1.0);
    expect(pausedStep.kitchen.sink.washProgress01).toBeCloseTo(1.0 / SINK_RINSE_SEC);
    expect(pausedStep.kitchen.dirtyTables[0].elapsedSec).toBe(1.0);

    // Non-positive / non-finite deltaSec also leaves state untouched
    expect(stepKitchenSimulation(before, 0, false).kitchen).toBe(before);
    expect(stepKitchenSimulation(before, -2, false).kitchen).toBe(before);
    expect(stepKitchenSimulation(before, Number.NaN, false).kitchen).toBe(before);
  });

  it('runs 3 kettles in parallel through brewing -> perfect -> oversteeped and counts transitions once', () => {
    let k = createInitialKitchenState();
    k = pickBaseFromPantry(k, 'chamomile').kitchen;
    k = interactKettle(k, 0).kitchen;

    k = stepKitchenSimulation(k, 2.0, false).kitchen;
    k = pickBaseFromPantry(k, 'matcha').kitchen;
    k = interactKettle(k, 1).kitchen;

    k = stepKitchenSimulation(k, 2.5, false).kitchen;
    // Kettle 0 is at 4.5s (perfect), Kettle 1 is at 2.5s (brewing)
    expect(k.kettles[0].status).toBe('perfect');
    expect(k.kettles[1].status).toBe('brewing');
    expect(k.oversteepedCount).toBe(0);

    k = pickBaseFromPantry(k, 'hibiscus').kitchen;
    k = interactKettle(k, 2).kitchen;

    // Advance 4.0s -> Kettle 0 at 8.5s (oversteeped), Kettle 1 at 6.5s (perfect), Kettle 2 at 4.0s (brewing)
    k = stepKitchenSimulation(k, 4.0, false).kitchen;
    expect(k.kettles[0].status).toBe('oversteeped');
    expect(k.kettles[1].status).toBe('perfect');
    expect(k.kettles[2].status).toBe('brewing');
    expect(k.oversteepedCount).toBe(1);

    // Stepping further must NOT double-increment oversteepedCount for Kettle 0
    k = stepKitchenSimulation(k, 0.5, false).kitchen;
    expect(k.kettles[0].status).toBe('oversteeped');
    expect(k.kettles[2].status).toBe('perfect');
    expect(k.oversteepedCount).toBe(1);

    // Once Kettle 1 crosses 8.5s it transitions once
    k = stepKitchenSimulation(k, 2.0, false).kitchen;
    expect(k.kettles[1].status).toBe('oversteeped');
    expect(k.oversteepedCount).toBe(2);
  });

  it('enforces early pick guard and kettle interaction actions cleanly', () => {
    let k = createInitialKitchenState();

    // Empty kettle
    expect(interactKettle(k, 0).action).toBe('empty');

    // Load raw base
    k = pickBaseFromPantry(k, 'chamomile').kitchen;
    const loaded = interactKettle(k, 0);
    expect(loaded.ok).toBe(true);
    expect(loaded.action).toBe('loaded');
    k = loaded.kitchen;
    expect(k.held).toBeNull();

    // Cannot double-load a busy kettle
    const withRaw = pickBaseFromPantry(k, 'matcha').kitchen;
    expect(interactKettle(withRaw, 0).action).toBe('busy');

    // Early pick rejected below KETTLE_EARLY_PICK_SEC
    k = stepKitchenSimulation(k, KETTLE_EARLY_PICK_SEC - 0.3, false).kitchen;
    expect(interactKettle(k, 0).action).toBe('busy');

    // Allowed at/above KETTLE_EARLY_PICK_SEC with steepStatus 'brewing'
    k = stepKitchenSimulation(k, 0.3, false).kitchen;
    const pickedEarly = interactKettle(k, 0);
    expect(pickedEarly.ok).toBe(true);
    expect(pickedEarly.action).toBe('picked');
    expect(pickedEarly.kitchen.held).toMatchObject({
      kind: 'cup',
      base: 'chamomile',
      steepStatus: 'brewing',
      modifiers: [],
      recipeId: null,
    });

    // Cannot pick from a kettle when hands hold a cup
    expect(interactKettle(pickedEarly.kitchen, 1).action).toBe('hands_full');

    // Cannot overwrite a held cup from the pantry
    expect(pickBaseFromPantry(pickedEarly.kitchen, 'matcha').ok).toBe(false);
  });

  it('supports garnish toggling (max 3), live recipeId matching, prep counter set/pick/swap, and trash bin', () => {
    let k = createInitialKitchenState();
    k = pickBaseFromPantry(k, 'hibiscus').kitchen;
    k = interactKettle(k, 0).kitchen;
    k = stepKitchenSimulation(k, KETTLE_BREW_SEC, false).kitchen;
    k = interactKettle(k, 0).kitchen;

    // Add garnishes -> matches 'iced-hibiscus'
    k = interactGarnishCounter(k, 'ice').kitchen;
    expect(k.held?.kind === 'cup' && k.held.recipeId).toBeNull();
    k = interactGarnishCounter(k, 'mint').kitchen;
    expect(k.held?.kind === 'cup' && k.held.recipeId).toBe('iced-hibiscus');

    // Max 3 modifiers enforced
    k = interactGarnishCounter(k, 'honey').kitchen;
    expect(k.held?.kind === 'cup' && k.held.modifiers).toHaveLength(3);
    expect(interactGarnishCounter(k, 'oat_milk').ok).toBe(false);

    // Toggle off honey -> back to 'iced-hibiscus'
    k = interactGarnishCounter(k, 'honey').kitchen;
    expect(k.held?.kind === 'cup' && k.held.recipeId).toBe('iced-hibiscus');

    // Place cup onto prep counter & garnish it while hands are empty
    k = interactGarnishCounter(k).kitchen;
    expect(k.held).toBeNull();
    expect(k.prepCounter.item?.kind).toBe('cup');

    k = interactGarnishCounter(k, 'mint').kitchen;
    expect(
      k.prepCounter.item?.kind === 'cup' && k.prepCounter.item.modifiers
    ).toEqual(['ice']);

    // Swap raw base in hands with cup on prep counter
    k = pickBaseFromPantry(k, 'matcha').kitchen;
    k = interactGarnishCounter(k).kitchen;
    expect(k.held?.kind).toBe('cup');
    expect(k.prepCounter.item).toEqual({ kind: 'raw_base', base: 'matcha' });

    // Trash discards held item cleanly with zero penalty
    expect(interactTrashBin(createInitialKitchenState()).ok).toBe(false);
    const trashed = interactTrashBin(k);
    expect(trashed.ok).toBe(true);
    expect(trashed.kitchen.held).toBeNull();
  });

  it('buses dirty dishes, rinses them in the sink for +2 Beans each, and auto-clears gently at 18s', () => {
    let k = createInitialKitchenState();
    k = addDirtyTableDish(k, 0);
    // Idempotent duplicate add
    expect(addDirtyTableDish(k, 0)).toBe(k);
    k = addDirtyTableDish(k, 2);

    // Bus table 0 -> dirty mug in hands
    k = busTableDish(k, 0).kitchen;
    expect(k.held).toEqual({ kind: 'dirty_mug', tableIndex: 0 });
    expect(k.dirtyTables.map((d) => d.tableIndex)).toEqual([2]);

    // Dirty mug cannot be placed on clean prep counter
    expect(interactGarnishCounter(k).ok).toBe(false);

    // Drop into sink -> starts washing
    k = interactDishSink(k).kitchen;
    expect(k.held).toBeNull();
    expect(k.sink).toEqual({ dirtyCount: 1, washProgress01: 0, washing: true });

    // Bus table 2 and add to sink right away -> 2 dishes queued
    k = busTableDish(k, 2).kitchen;
    k = interactDishSink(k).kitchen;
    expect(k.sink.dirtyCount).toBe(2);

    // Complete 1st mug rinse -> +2 Beans, keeps washing 2nd
    const step1 = stepKitchenSimulation(k, SINK_RINSE_SEC + 0.1, false);
    expect(step1.rinseBeansEarned).toBe(DIRTY_DISH_RINSE_BEANS);
    expect(step1.kitchen.sink.dirtyCount).toBe(1);
    expect(step1.kitchen.sink.washing).toBe(true);

    // Complete 2nd mug rinse -> +2 Beans, sink stops idle
    const step2 = stepKitchenSimulation(step1.kitchen, SINK_RINSE_SEC, false);
    expect(step2.rinseBeansEarned).toBe(DIRTY_DISH_RINSE_BEANS);
    expect(step2.kitchen.sink).toEqual({
      dirtyCount: 0,
      washProgress01: 0,
      washing: false,
    });

    // Auto-clear dirty dish gently at DIRTY_DISH_AUTOCLEAR_SEC
    const withDirty = addDirtyTableDish(step2.kitchen, 1);
    const cleared = stepKitchenSimulation(
      withDirty,
      DIRTY_DISH_AUTOCLEAR_SEC,
      false
    );
    expect(cleared.autoClearedTables).toEqual([1]);
    expect(cleared.kitchen.dirtyTables).toEqual([]);
  });

  it('scales combo multipliers and evaluates serves with gentle over-steep handling and Scholar VIP 2x bonus', () => {
    expect(getComboMultiplier(0)).toBe(1.0);
    expect(getComboMultiplier(1)).toBe(1.0);
    expect(getComboMultiplier(2)).toBe(1.2);
    expect(getComboMultiplier(3)).toBe(1.35);
    expect(getComboMultiplier(4)).toBe(1.5);
    expect(getComboMultiplier(8)).toBe(1.5);

    const baseOrder = {
      visitorId: 'hedgehog' as const,
      recipeId: 'chamomile-honey',
      elapsedSec: 20,
      maxSec: REGULAR_PATIENCE_SEC,
      fullRewardSec: FULL_REWARD_CUTOFF_REGULAR,
      phase: 'seated_ordered' as const,
    };

    const perfectCup = {
      kind: 'cup' as const,
      base: 'chamomile' as const,
      steep01: 0.95, // Even near the end of the perfect window it must count as perfect
      steepStatus: 'perfect' as const,
      modifiers: ['honey' as const],
      recipeId: 'chamomile-honey',
    };

    // First perfect serve: streak 0 -> 1 (1.0x), 25 Beans, +12 rep
    const first = evaluateKitchenServe(perfectCup, baseOrder, 0, 'review', false);
    expect(first.brewResult.quality).toBe('cozy_perfect');
    expect(first.brewResult.steepInSweetSpot).toBe(true);
    expect(first.nextComboStreak).toBe(1);
    expect(first.beansAwarded).toBe(25);
    expect(first.rewardTier).toBe('full');
    expect(first.reputationDelta).toBe(12);

    // 2nd consecutive serve with Scholar VIP 2x bonus: 25 * 1.2 * 2 = 60, +20 rep
    const vip = evaluateKitchenServe(perfectCup, baseOrder, 1, 'review', true);
    expect(vip.nextComboStreak).toBe(2);
    expect(vip.beansAwarded).toBe(60);
    expect(vip.reputationDelta).toBe(20);

    // Over-steeped cup: warm_good, zero negative Beans, encouraging feedback
    const overCup = {
      ...perfectCup,
      steep01: 1,
      steepStatus: 'oversteeped' as const,
    };
    const over = evaluateKitchenServe(overCup, baseOrder, 2, 'relax', false);
    expect(over.brewResult.quality).toBe('warm_good');
    expect(over.brewResult.steepInSweetSpot).toBe(false);
    expect(over.beansAwarded).toBeGreaterThan(0);
    expect(over.rewardTier).toBe('relax');
    expect(over.reputationDelta).toBe(8);
    expect(over.brewResult.feedbackLine).toMatch(/warm care|bold steep/i);

    // Wrong base cup: gentle_try, resets combo softly to 0, still positive Beans & +4 rep
    const wrongCup = {
      kind: 'cup' as const,
      base: 'matcha' as const,
      steep01: 0.4,
      steepStatus: 'brewing' as const,
      modifiers: [],
      recipeId: null,
    };
    const gentle = evaluateKitchenServe(wrongCup, baseOrder, 3, 'review', false);
    expect(gentle.brewResult.quality).toBe('gentle_try');
    expect(gentle.nextComboStreak).toBe(0);
    expect(gentle.beansAwarded).toBeGreaterThan(0);
    expect(gentle.reputationDelta).toBe(4);
  });

  it('matches recipes deterministically regardless of modifier order', () => {
    expect(findMatchingRecipeId('hibiscus', ['mint', 'ice'])).toBe(
      'iced-hibiscus'
    );
    expect(findMatchingRecipeId('hibiscus', ['ice'])).toBeNull();
    expect(findMatchingRecipeId('chamomile', ['honey'])).toBe('chamomile-honey');
  });

  it('keeps KETTLE_OVERSTEEP_SEC greater than KETTLE_BREW_SEC', () => {
    expect(KETTLE_OVERSTEEP_SEC).toBeGreaterThan(KETTLE_BREW_SEC);
  });

  it('unlocks wing café upgrades across 3 -> 4 -> 5 -> 6 slots, expands kettles safely, and speeds up brewing & tips', () => {
    expect(getWingCafeUpgrades(3)).toEqual({
      slotsPerFloor: 3,
      activeKettles: 3,
      brewSpeedMultiplier: 1.0,
      tipMultiplier: 1.0,
      hasBookshelfNook: false,
      hasPastryDisplay: false,
      hasEspressoExtension: false,
      perkLabel: null,
    });
    expect(getWingCafeUpgrades(4)).toEqual({
      slotsPerFloor: 4,
      activeKettles: 4,
      brewSpeedMultiplier: 1.0,
      tipMultiplier: 1.0,
      hasBookshelfNook: true,
      hasPastryDisplay: false,
      hasEspressoExtension: false,
      perkLabel: 'K4 + Reading Nook',
    });
    expect(getWingCafeUpgrades(5)).toEqual({
      slotsPerFloor: 5,
      activeKettles: 5,
      brewSpeedMultiplier: 1.15,
      tipMultiplier: 1.15,
      hasBookshelfNook: true,
      hasPastryDisplay: true,
      hasEspressoExtension: false,
      perkLabel: '🥐 +15% Tips · K5',
    });
    expect(getWingCafeUpgrades(6)).toEqual({
      slotsPerFloor: 6,
      activeKettles: 5,
      brewSpeedMultiplier: 1.25,
      tipMultiplier: 1.25,
      hasBookshelfNook: true,
      hasPastryDisplay: true,
      hasEspressoExtension: true,
      perkLabel: '🥐 +25% Tips · Grand Bar',
    });

    // Preserves active kettle timers & returns same reference when already sized
    let k = createInitialKitchenState();
    expect(ensureKitchenKettlesForWing(k, 3)).toBe(k);

    k = pickBaseFromPantry(k, 'chamomile').kitchen;
    k = interactKettle(k, 0).kitchen;
    k = stepKitchenSimulation(k, 1.5, false).kitchen;

    k = ensureKitchenKettlesForWing(k, 4);
    expect(k.kettles.map((s) => s.id)).toEqual([
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'kettle_3',
    ]);
    expect(k.kettles[0].elapsedSec).toBeCloseTo(1.5, 5);
    expect(interactKettle(k, 4).ok).toBe(false);

    k = ensureKitchenKettlesForWing(k, 5);
    expect(k.kettles.map((s) => s.id)).toEqual([
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'kettle_3',
      'kettle_4',
    ]);
    expect(ensureKitchenKettlesForWing(k, 6)).toBe(k);

    // Load & interact with K4 (3) and K5 (4) at 1.15x and 1.25x brew speeds
    k = pickBaseFromPantry(k, 'matcha').kitchen;
    expect(interactKettle(k, 3).ok).toBe(true);
    k = interactKettle(k, 3).kitchen;

    k = pickBaseFromPantry(k, 'hibiscus').kitchen;
    expect(interactKettle(k, 4).ok).toBe(true);
    k = interactKettle(k, 4).kitchen;

    k = stepKitchenSimulation(k, 4.0, false, 1.15).kitchen;
    expect(k.kettles[3].elapsedSec).toBeCloseTo(4.6, 5);
    expect(k.kettles[3].status).toBe('perfect');

    k = stepKitchenSimulation(k, 1.0, false, 1.25).kitchen;
    expect(k.kettles[4].elapsedSec).toBeCloseTo(5.85, 5);
    expect(k.kettles[4].status).toBe('perfect');

    // Tip multiplier scales beans awarded
    const order = {
      visitorId: 'hedgehog' as const,
      recipeId: 'chamomile-honey',
      elapsedSec: 10,
      maxSec: REGULAR_PATIENCE_SEC,
      fullRewardSec: FULL_REWARD_CUTOFF_REGULAR,
      phase: 'seated_ordered' as const,
    };
    const cup = {
      kind: 'cup' as const,
      base: 'chamomile' as const,
      steep01: 0.6,
      steepStatus: 'perfect' as const,
      modifiers: ['honey' as const],
      recipeId: 'chamomile-honey',
    };
    expect(
      evaluateKitchenServe(cup, order, 0, 'review', false, { tipMultiplier: 1.0 })
        .beansAwarded
    ).toBe(25);
    expect(
      evaluateKitchenServe(cup, order, 0, 'review', false, { tipMultiplier: 1.15 })
        .beansAwarded
    ).toBe(29);
    expect(
      evaluateKitchenServe(cup, order, 0, 'review', false, { tipMultiplier: 1.25 })
        .beansAwarded
    ).toBe(31);
  });
});
