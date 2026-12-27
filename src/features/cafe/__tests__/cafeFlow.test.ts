import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ORDER_QUIZ_CHANCE,
  FULL_REWARD_CUTOFF_PATIENT,
  FULL_REWARD_CUTOFF_REGULAR,
  PATIENT_PATIENCE_SEC,
  REGULAR_PATIENCE_SEC,
  REVIEW_SHIFT_DURATION_SEC,
  SIP_DELIGHT_SEC,
  WALK_IN_DURATION_SEC,
  WALK_OUT_DURATION_SEC,
  WRONG_ANSWER_TIP_MULTIPLIER,
  buildShiftSummary,
  computeGuestBeans,
  createInitialCafeFlowState,
  deliverCupToGuest,
  getPatienceTier,
  markGuestScholarQuizClaimed,
  pickEmptyTable,
  prepareCupForGuest,
  spawnGuestAtBottom,
  stepShiftSimulation,
  takeGuestOrder,
} from '../engine/cafeFlow';
import type  { BrewResult } from '../types/cafe.types';

const MOCK_PERFECT_BREW: BrewResult = {
  quality: 'cozy_perfect',
  beansEarned: 25,
  starDelta: 0.15,
  heartDelta: 1,
  feedbackLine: 'Cozy Perfect!',
  baseMatched: true,
  steepInSweetSpot: true,
  modifiersMatched: true,
};

describe('cafeFlow simulation engine (v5 order-taking & cup delivery)', () => {
  it('maps visitor patience tiers accurately for all 8 animals and uses 4.5s sip delight', () => {
    expect(SIP_DELIGHT_SEC).toBe(4.5);
    expect(getPatienceTier('hedgehog')).toBe('regular');
    expect(getPatienceTier('fox')).toBe('regular');
    expect(getPatienceTier('calico_cat')).toBe('regular');
    expect(getPatienceTier('shiba')).toBe('regular');
    expect(getPatienceTier('rabbit')).toBe('patient');
    expect(getPatienceTier('bear')).toBe('patient');
    expect(getPatienceTier('capybara')).toBe('patient');
    expect(getPatienceTier('tarsier')).toBe('patient');
  });

  it('picks empty tables 0..2 and returns null when all 3 are occupied', () => {
    let state = createInitialCafeFlowState(
      'review',
      ['chamomile-honey', 'matcha-oat'],
      1
    );
    expect(pickEmptyTable(state.guests)).toBe(0);

    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    expect(state.guests[0].tableIndex).toBe(0);
    expect(pickEmptyTable(state.guests)).toBe(1);

    state = spawnGuestAtBottom(state, { preferredVisitorId: 'fox' });
    expect(state.guests[1].tableIndex).toBe(1);
    expect(pickEmptyTable(state.guests)).toBe(2);

    state = spawnGuestAtBottom(state, { preferredVisitorId: 'bear' });
    expect(state.guests[2].tableIndex).toBe(2);
    expect(pickEmptyTable(state.guests)).toBeNull();

    const afterFull = spawnGuestAtBottom(state);
    expect(afterFull.guests.length).toBe(3);
  });

  it('seats guests in seated_unordered with timer paused at 0 until takeGuestOrder is called', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    state = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, {
      paused: false,
    });
    const guest = state.guests[0];
    expect(guest.phase).toBe('seated_unordered');
    expect(guest.elapsedSec).toBe(0);

    // Even after 60 seconds, an unordered guest's patience does NOT drain
    state = stepShiftSimulation(state, 60, { paused: false });
    const stillUnordered = state.guests.find((g) => g.id === guest.id)!;
    expect(stillUnordered.phase).toBe('seated_unordered');
    expect(stillUnordered.elapsedSec).toBe(0);

    // Taking order transitions to seated_ordered and starts patience timer
    state = takeGuestOrder(state, guest.id);
    const ordered = state.guests.find((g) => g.id === guest.id)!;
    expect(ordered.phase).toBe('seated_ordered');
    expect(ordered.elapsedSec).toBe(0);

    state = stepShiftSimulation(state, 30, { paused: false });
    expect(state.guests.find((g) => g.id === guest.id)?.elapsedSec).toBe(30);
  });

  it('does NOT advance timers or guests when paused (reading notes, breathing, or quiz)', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    state = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, {
      paused: false,
    });
    state = takeGuestOrder(state, state.guests[0].id);

    const beforePaused = state;
    const afterPaused = stepShiftSimulation(state, 45, { paused: true });
    expect(afterPaused).toBe(beforePaused);
    expect(afterPaused.shiftElapsedSec).toBe(beforePaused.shiftElapsedSec);
    expect(afterPaused.guests[0].elapsedSec).toBe(0);
  });

  it('advances walking_in -> seated_unordered -> seated_ordered -> leaving_timeout -> removed in review mode', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    expect(state.guests[0].phase).toBe('walking_in');
    expect(state.guests[0].maxSec).toBe(REGULAR_PATIENCE_SEC);
    expect(state.guests[0].fullRewardSec).toBe(FULL_REWARD_CUTOFF_REGULAR);

    state = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, {
      paused: false,
    });
    const hedgehog = state.guests.find((g) => g.visitorId === 'hedgehog')!;
    expect(hedgehog.phase).toBe('seated_unordered');

    state = takeGuestOrder(state, hedgehog.id);
    state = stepShiftSimulation(state, REGULAR_PATIENCE_SEC, { paused: false });
    const timedOut = state.guests.find((g) => g.id === hedgehog.id)!;
    expect(timedOut.phase).toBe('leaving_timeout');
    expect(timedOut.beansAwarded).toBe(0);
    expect(state.walkOuts).toBe(1);

    state = stepShiftSimulation(state, WALK_OUT_DURATION_SEC + 0.1, {
      paused: false,
    });
    expect(state.guests.find((g) => g.id === hedgehog.id)).toBeUndefined();
  });

  it('never times out seated guests in relax mode', () => {
    let state = createInitialCafeFlowState('relax', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    state = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, {
      paused: false,
    });
    state = takeGuestOrder(state, state.guests[0].id);

    state = stepShiftSimulation(state, 600, { paused: false });
    const guest = state.guests.find((g) => g.visitorId === 'hedgehog')!;
    expect(guest.phase).toBe('seated_ordered');
    expect(guest.elapsedSec).toBe(0);
    expect(state.walkOuts).toBe(0);
    expect(state.isComplete).toBe(false);
  });

  it('computes 100% beans in full window, 50% in late window, 0 on timeout, and always 100% in relax mode', () => {
    expect(
      computeGuestBeans(
        20,
        {
          elapsedSec: 60,
          fullRewardSec: FULL_REWARD_CUTOFF_REGULAR,
          maxSec: REGULAR_PATIENCE_SEC,
          phase: 'seated_ordered',
        },
        'review'
      )
    ).toEqual({ beans: 20, tier: 'full' });

    expect(
      computeGuestBeans(
        20,
        {
          elapsedSec: 105,
          fullRewardSec: FULL_REWARD_CUTOFF_REGULAR,
          maxSec: REGULAR_PATIENCE_SEC,
          phase: 'seated_ordered',
        },
        'review'
      )
    ).toEqual({ beans: 10, tier: 'late' });

    expect(
      computeGuestBeans(
        24,
        {
          elapsedSec: 150,
          fullRewardSec: FULL_REWARD_CUTOFF_PATIENT,
          maxSec: PATIENT_PATIENCE_SEC,
          phase: 'seated_ordered',
        },
        'review'
      )
    ).toEqual({ beans: 12, tier: 'late' });

    expect(
      computeGuestBeans(
        24,
        {
          elapsedSec: 500,
          fullRewardSec: FULL_REWARD_CUTOFF_REGULAR,
          maxSec: REGULAR_PATIENCE_SEC,
          phase: 'seated_ordered',
        },
        'relax'
      )
    ).toEqual({ beans: 24, tier: 'full' });
  });

  it('prepares and delivers a cup to a seated guest, signals wantsHotelStay, and builds non-punitive ShiftSummary', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 2);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'rabbit' });
    state = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, {
      paused: false,
    });
    const rabbit = state.guests.find((g) => g.visitorId === 'rabbit')!;
    state = takeGuestOrder(state, rabbit.id);

    const prepared = prepareCupForGuest(state, rabbit.id, MOCK_PERFECT_BREW);
    expect(prepared).not.toBeNull();
    expect(prepared?.beansAwarded).toBe(25);
    expect(prepared?.rewardTier).toBe('full');

    const delivered = deliverCupToGuest(state, rabbit.id, prepared!, {
      rng: () => 0.2,
    });
    expect(delivered.beansAwarded).toBe(25);
    expect(delivered.wantsHotelStay).toBe(true);
    expect(delivered.state.cupsServed).toBe(1);
    expect(delivered.state.beansEarned).toBe(25);
    expect(
      delivered.state.guests.find((g) => g.id === rabbit.id)?.phase
    ).toBe('leaving_happy');

    const afterWalkOut = stepShiftSimulation(
      delivered.state,
      SIP_DELIGHT_SEC + WALK_OUT_DURATION_SEC + 0.1,
      { paused: false }
    );
    expect(afterWalkOut.guests.find((g) => g.id === rabbit.id)).toBeUndefined();

    const finished = stepShiftSimulation(
      afterWalkOut,
      REVIEW_SHIFT_DURATION_SEC,
      { paused: false }
    );
    expect(finished.isComplete).toBe(true);
    const summary = buildShiftSummary(finished);
    expect(summary.cupsServed).toBe(1);
    expect(summary.starsEarned).toBeGreaterThanOrEqual(2);
  });

  it('always awards at least 1 Cozy Star and never negative beans even with walk-outs', () => {
    const emptyReview = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    const summary = buildShiftSummary({ ...emptyReview, walkOuts: 4 });
    expect(summary.starsEarned).toBe(1);
    expect(summary.beansEarned).toBe(0);
    expect(summary.walkOuts).toBe(4);
  });

  it('wrong answer pays 60%', () => {
    expect(WRONG_ANSWER_TIP_MULTIPLIER).toBe(0.6);
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    state = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, { paused: false });
    const guestId = state.guests[0].id;

    state = takeGuestOrder(state, guestId, 'wrong');
    expect(state.guests[0].orderQuizResult).toBe('wrong');

    const prepared = prepareCupForGuest(state, guestId, MOCK_PERFECT_BREW);
    expect(prepared?.beansAwarded).toBe(15); // 25 * 0.6
  });

  it('correct pays 100%', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    state = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, { paused: false });
    const guestId = state.guests[0].id;

    state = takeGuestOrder(state, guestId, 'correct');
    expect(state.guests[0].orderQuizResult).toBe('correct');

    const prepared = prepareCupForGuest(state, guestId, MOCK_PERFECT_BREW);
    expect(prepared?.beansAwarded).toBe(25);
  });

  it('skips quiz when pool empty', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    state = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, { paused: false });
    const guestId = state.guests[0].id;

    state = takeGuestOrder(state, guestId, 'skipped');
    expect(state.guests[0].phase).toBe('seated_ordered');
    expect(state.guests[0].orderQuizResult).toBe('skipped');

    const prepared = prepareCupForGuest(state, guestId, MOCK_PERFECT_BREW);
    expect(prepared?.beansAwarded).toBe(25);
  });

  it('rolls wantsHotelStay at 50% probability using injectable rng', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'capybara' });
    state = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, { paused: false });
    const guestId = state.guests[0].id;
    const prepared = prepareCupForGuest(state, guestId, MOCK_PERFECT_BREW)!;

    const yesRoll = deliverCupToGuest(state, guestId, prepared, { rng: () => 0.2 });
    expect(yesRoll.wantsHotelStay).toBe(true);

    const noRoll = deliverCupToGuest(state, guestId, prepared, { rng: () => 0.8 });
    expect(noRoll.wantsHotelStay).toBe(false);
  });

  it('marks every 3rd spawned guest as Scholar VIP and tracks quiz claim idempotently', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'fox' });
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'rabbit' });

    expect(state.guests[0].isScholarVip).toBeUndefined();
    expect(state.guests[1].isScholarVip).toBeUndefined();
    expect(state.guests[2].isScholarVip).toBe(true);
    expect(state.guests[2].scholarQuizBonusClaimed).toBe(false);

    const claimed = markGuestScholarQuizClaimed(state, state.guests[2].id);
    expect(claimed.guests[2].scholarQuizBonusClaimed).toBe(true);
    expect(markGuestScholarQuizClaimed(claimed, state.guests[2].id)).toBe(
      claimed
    );
  });

  it('skips dirtyTableIndices when picking empty tables or spawning new guests', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    expect(pickEmptyTable(state.guests, [0])).toBe(1);
    expect(pickEmptyTable(state.guests, [0, 1, 2])).toBeNull();

    state = spawnGuestAtBottom(state, {
      preferredVisitorId: 'hedgehog',
      dirtyTableIndices: [0, 1],
    });
    expect(state.guests[0].tableIndex).toBe(2);

    // Full because tables 0 & 1 are dirty and 2 is occupied
    const blocked = spawnGuestAtBottom(state, {
      preferredVisitorId: 'fox',
      dirtyTableIndices: [0, 1],
    });
    expect(blocked.guests).toHaveLength(1);
  });

  it('transitions walking_in directly to seated_ordered when autoOrderOnSeat is true', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });

    const autoState = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, {
      paused: false,
      autoOrderOnSeat: true,
    });
    expect(autoState.guests[0].phase).toBe('seated_ordered');
    expect(autoState.guests[0].elapsedSec).toBe(0);

    const defaultState = stepShiftSimulation(state, WALK_IN_DURATION_SEC + 0.1, {
      paused: false,
    });
    expect(defaultState.guests[0].phase).toBe('seated_unordered');
  });

  it('applies orderQuizChance precedence and deterministic rng rolls on seat arrival', () => {
    let state = createInitialCafeFlowState('review', ['chamomile-honey'], 1);
    state = spawnGuestAtBottom(state, { preferredVisitorId: 'hedgehog' });
    const dt = WALK_IN_DURATION_SEC + 0.1;

    // orderQuizChance: 0 always seats as seated_ordered
    const zeroChance = stepShiftSimulation(state, dt, {
      paused: false,
      orderQuizChance: 0,
      rng: () => 0,
    });
    expect(zeroChance.guests[0].phase).toBe('seated_ordered');

    // orderQuizChance: 1 always seats as seated_unordered
    const fullChance = stepShiftSimulation(state, dt, {
      paused: false,
      orderQuizChance: 1,
      rng: () => 0.99,
    });
    expect(fullChance.guests[0].phase).toBe('seated_unordered');

    // DEFAULT_ORDER_QUIZ_CHANCE (0.65) threshold boundary
    expect(DEFAULT_ORDER_QUIZ_CHANCE).toBe(0.65);
    const belowThreshold = stepShiftSimulation(state, dt, {
      paused: false,
      orderQuizChance: DEFAULT_ORDER_QUIZ_CHANCE,
      rng: () => 0.64,
    });
    expect(belowThreshold.guests[0].phase).toBe('seated_unordered');

    const atThreshold = stepShiftSimulation(state, dt, {
      paused: false,
      orderQuizChance: DEFAULT_ORDER_QUIZ_CHANCE,
      rng: () => 0.65,
    });
    expect(atThreshold.guests[0].phase).toBe('seated_ordered');

    // autoOrderOnSeat: true overrides orderQuizChance: 1
    const overridden = stepShiftSimulation(state, dt, {
      paused: false,
      autoOrderOnSeat: true,
      orderQuizChance: 1,
      rng: () => 0,
    });
    expect(overridden.guests[0].phase).toBe('seated_ordered');
  });

  it('supports maxTables = 5 and maxTables = 7 for simultaneous expanded café customers', () => {
    let state = createInitialCafeFlowState('relax', ['chamomile-honey'], 1);
    for (let i = 0; i < 5; i++) {
      state = spawnGuestAtBottom(state, { maxTables: 5 });
    }
    expect(state.guests).toHaveLength(5);
    expect(state.guests.map((g) => g.tableIndex)).toEqual([0, 1, 2, 3, 4]);
    expect(pickEmptyTable(state.guests, undefined, 5)).toBeNull();
    expect(pickEmptyTable(state.guests, undefined, 7)).toBe(5);

    // Step simulation with maxTables=7 spawns 6th & 7th guests
    state = stepShiftSimulation(state, 10, { paused: false, maxTables: 7 });
    expect(state.guests).toHaveLength(6);
    state = stepShiftSimulation(state, 10, { paused: false, maxTables: 7 });
    expect(state.guests).toHaveLength(7);
    expect(state.guests.map((g) => g.tableIndex)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('supports sparse availableTableIndices (e.g. [1, 2, 5]) without spawning at stashed index 0', () => {
    const sparse = [1, 2, 5] as const;
    let state = createInitialCafeFlowState('relax', ['chamomile-honey'], 1);

    expect(pickEmptyTable(state.guests, undefined, 3, sparse)).toBe(1);
    expect(pickEmptyTable(state.guests, [1], 3, sparse)).toBe(2);
    expect(pickEmptyTable(state.guests, [1, 2, 5], 3, sparse)).toBeNull();
    expect(pickEmptyTable(state.guests, undefined, 3, [])).toBeNull();

    // First spawn takes 1, skipping stashed 0
    state = spawnGuestAtBottom(state, {
      preferredVisitorId: 'hedgehog',
      availableTableIndices: sparse,
    });
    expect(state.guests.map((g) => g.tableIndex)).toEqual([1]);

    // With 2 marked dirty, stepShiftSimulation skips 0 and 2 and spawns at 5
    state = stepShiftSimulation(state, 10, {
      paused: false,
      dirtyTableIndices: [2],
      availableTableIndices: sparse,
    });
    expect(state.guests.map((g) => g.tableIndex)).toEqual([1, 5]);

    // Once 2 is cleaned, next spawn takes 2
    state = stepShiftSimulation(state, 10, {
      paused: false,
      availableTableIndices: sparse,
    });
    expect(state.guests.map((g) => g.tableIndex)).toEqual([1, 5, 2]);

    // All sparse seats full -> no further spawns (never falls back to 0)
    const full = stepShiftSimulation(state, 10, {
      paused: false,
      availableTableIndices: sparse,
    });
    expect(full.guests).toHaveLength(3);
    expect(full.guests.map((g) => g.tableIndex)).not.toContain(0);
    expect(pickEmptyTable(full.guests, undefined, 16, sparse)).toBeNull();
  });

  it('reconciles orphaned and duplicate active guests against availableTableIndices and dirty seats', () => {
    const base = createInitialCafeFlowState('relax', ['chamomile-honey'], 1);
    const makeGuest = (
      id: string,
      tableIndex: number,
      phase: 'walking_in' | 'seated_unordered' | 'seated_ordered' | 'leaving_happy'
    ) => ({
      id,
      visitorId: 'hedgehog' as const,
      visitorName: 'Hedgehog',
      recipeId: 'chamomile-honey',
      storyLine: 'Cozy visit',
      tableIndex,
      phase,
      phaseElapsedSec: 0,
      patienceTier: 'regular' as const,
      elapsedSec: 0,
      maxSec: REGULAR_PATIENCE_SEC,
      fullRewardSec: FULL_REWARD_CUTOFF_REGULAR,
      beansAwarded: 0,
    });

    // 1. Valid guest keeps seat 0, orphaned (5) remaps to 2 (skipping dirty 1), duplicate (0) is dropped.
    const dirtyState = {
      ...base,
      nextSpawnInSec: 99,
      guests: [
        makeGuest('g-valid', 0, 'seated_ordered'),
        makeGuest('g-orphan', 5, 'walking_in'),
        makeGuest('g-dup', 0, 'seated_unordered'),
      ],
    };

    const reconciled = stepShiftSimulation(dirtyState, 0.1, {
      paused: false,
      dirtyTableIndices: [1],
      availableTableIndices: [1, 0, 2],
    });
    expect(reconciled.guests.map((g) => [g.id, g.tableIndex])).toEqual([
      ['g-valid', 0],
      ['g-orphan', 2],
    ]);
    expect(new Set(reconciled.guests.map((g) => g.tableIndex)).size).toBe(
      reconciled.guests.length
    );

    // 2. 11 guests (0..10) on a 3-seat terrace reconcile strictly to unique active seats {0, 1, 2}.
    const crowdedState = {
      ...base,
      nextSpawnInSec: 99,
      guests: Array.from({ length: 11 }, (_, idx) =>
        makeGuest(`g-${idx}`, idx, 'seated_ordered')
      ),
    };
    const trimmed = stepShiftSimulation(crowdedState, 0.1, {
      paused: false,
      availableTableIndices: [1, 0, 2],
    });
    expect(trimmed.guests).toHaveLength(3);
    expect(trimmed.guests.map((g) => g.tableIndex)).toEqual([0, 1, 2]);
  });
});
