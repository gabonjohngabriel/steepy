import { beforeEach, describe, expect, it } from 'vitest';
import {
  CHECKIN_DAILY_REWARD,
  NOTE_READ_BEANS,
  NOTE_READ_CALM_BOOST,
  STARTING_BEANS,
  STEEP_STORAGE_KEY,
  useSteepStore,
} from '../../store/useSteepStore';
import {
  REVIEW_SHIFT_DURATION_SEC,
  WALK_IN_DURATION_SEC,
} from '../cafeFlow';
import { ANCHOR_SLOTS, DECOR_CATALOG } from '../decorCatalog';
import { getRecipeById } from '../recipes';
import { SLEEP_CHECKIN_BEANS } from '../sleepEngine';

describe('useSteepStore (v5 Steepy Café & 3D Theme Hotel Store)', () => {
  beforeEach(() => {
    useSteepStore.getState().resetFresh();
  });

  it('starts fresh as Traveler in idle café mode with Steepy Hotel Floor 2 unlocked and 40 Beans', () => {
    const state = useSteepStore.getState();
    expect(STEEP_STORAGE_KEY).toBe('steep_and_pause_v6');
    expect(state.profile.name).toBe('Traveler');
    expect(state.beans).toBe(STARTING_BEANS);
    expect(state.cafeFlow.mode).toBe('idle');
    expect(state.cafeFlow.guests).toEqual([]);
    expect(state.hotel.hotelName).toBe('Steepy Hotel');
    expect(state.hotel.unlockedFloors).toBe(2);
    expect(state.cafeStars).toBe(state.hotel.stars);
    expect(state.dailyPlan).toBeNull();
    expect(state.carryingCup).toBeNull();
    expect(state.ambienceMode).toBe('off');
  });

  it('runs a Review shift with physical order-taking, cup carrying, delivery, and Paper Receipt', () => {
    const store = useSteepStore.getState();
    store.startCafeShift('review');

    let state = useSteepStore.getState();
    expect(state.cafeFlow.mode).toBe('review');
    expect(state.shiftOpenSplashTick).toBe(1);
    expect(state.cafeFlow.guests.length).toBe(1);
    expect(state.cafeFlow.guests[0].phase).toBe('walking_in');

    // Paused tick does not advance guest or shift timer
    state.tickCafeShift(10, true);
    expect(useSteepStore.getState().cafeFlow.guests[0].phase).toBe('walking_in');
    expect(useSteepStore.getState().cafeFlow.shiftElapsedSec).toBe(0);

    // Unpaused tick seats guest in seated_unordered
    state.tickCafeShift(WALK_IN_DURATION_SEC + 0.1, false);
    state = useSteepStore.getState();
    const guest = state.cafeFlow.guests[0];
    expect(guest.phase).toBe('seated_unordered');

    // Take guest's order -> seated_ordered
    state.takeGuestOrder(guest.id);
    expect(useSteepStore.getState().cafeFlow.guests[0].phase).toBe('seated_ordered');

    // Brew & pick up cup (carryingCup active, guest still seated until delivered)
    const recipe = getRecipeById(guest.recipeId)!;
    const midSteep = (recipe.sweetSpotRange[0] + recipe.sweetSpotRange[1]) / 2;
    const beansBefore = useSteepStore.getState().beans;
    const cup = useSteepStore
      .getState()
      .pickUpBrewedCup(guest.id, recipe.base, midSteep, recipe.modifiers);

    expect(cup).not.toBeNull();
    expect(cup?.beansAwarded).toBe(25);
    expect(useSteepStore.getState().carryingCup?.guestId).toBe(guest.id);

    // Deliver carried cup to guest table
    const delivered = useSteepStore.getState().deliverCarriedCup(guest.id);
    expect(delivered).not.toBeNull();
    expect(delivered?.brewResult.quality).toBe('cozy_perfect');
    expect(delivered?.beansAwarded).toBe(25);
    expect(useSteepStore.getState().carryingCup).toBeNull();
    expect(useSteepStore.getState().beans).toBe(beansBefore + 25);
    expect(useSteepStore.getState().totalCupsServed).toBe(1);
    expect(useSteepStore.getState().visitorHearts[guest.visitorId]).toBe(1);
    // Delighted Cozy Perfect guest checks into Steepy Hotel!
    expect(delivered?.wantsHotelStay).toBe(true);
    expect(useSteepStore.getState().hotel.guests.length).toBeGreaterThanOrEqual(1);

    // Fast-forward & finish shift to produce Cozy Paper Receipt & track bestShiftBeans
    useSteepStore.getState().fastForwardShift();
    expect(
      REVIEW_SHIFT_DURATION_SEC -
        useSteepStore.getState().cafeFlow.shiftElapsedSec
    ).toBeCloseTo(3, 1);

    useSteepStore.getState().tickCafeShift(4, false);
    state = useSteepStore.getState();
    expect(state.cafeFlow.mode).toBe('idle');
    expect(state.lastShiftSummary).not.toBeNull();
    expect(state.lastShiftSummary?.cupsServed).toBe(1);
    expect(state.bestShiftBeans).toBeGreaterThanOrEqual(25);
    expect(state.consecutiveReviewShifts).toBe(1);

    // Breathing break resets consecutiveReviewShifts
    useSteepStore.getState().completeBreathingSession(3, 60);
    expect(useSteepStore.getState().consecutiveReviewShifts).toBe(0);

    useSteepStore.getState().dismissShiftSummary();
    expect(useSteepStore.getState().lastShiftSummary).toBeNull();
  });

  it('completes Morning Ritual with Sleep Check-In + Morning Hotel Bonus + Today Plan & toggles focus items', () => {
    const beans0 = useSteepStore.getState().beans;
    const res = useSteepStore.getState().completeMorningRitual({
      sleepHoursBucket: '7-8h',
      sleepQuality: 'rested',
      focusTaskIds: [],
      customFocusItems: ['Review Algorithms', 'Read 10 pages'],
      justRestToday: false,
    });

    expect(res.morningHotelBonusBeans).toBeGreaterThan(0);
    expect(res.totalBeansAwarded).toBe(
      SLEEP_CHECKIN_BEANS + res.morningHotelBonusBeans
    );

    const state = useSteepStore.getState();
    expect(state.beans).toBe(beans0 + res.totalBeansAwarded);
    expect(state.dailyPlan).not.toBeNull();
    expect(state.dailyPlan?.customFocusItems.length).toBe(2);
    expect(state.sleepCheckIns[0].hoursBucket).toBe('7-8h');
    expect(state.taskOrders.length).toBe(2);

    const itemId = state.dailyPlan!.customFocusItems[0].id;
    state.toggleDailyFocusItem(itemId);
    expect(useSteepStore.getState().dailyPlan?.customFocusItems[0].done).toBe(true);
    expect(
      useSteepStore.getState().taskOrders.find((t) => t.eventId === itemId)?.status
    ).toBe('done');

    state.replayMorningRitual();
    expect(useSteepStore.getState().dailyPlan).toBeNull();
  });

  it('supports manual Schedule CRUD, Notes Q&A cards, pinning, and strict Quiz rewards', () => {
    const note = useSteepStore
      .getState()
      .addStudyNote('CS Notes', '1 + 1 = 2', 'study', ['CS']);
    expect(note).not.toBeNull();

    useSteepStore.getState().setPinnedNoteId(note!.id);
    expect(useSteepStore.getState().pinnedNoteId).toBe(note!.id);

    const card = useSteepStore.getState().addNoteQaCard(note!.id, {
      format: 'identification',
      prompt: 'Who is the first programmer?',
      answer: 'Ada Lovelace',
    });
    expect(card).not.toBeNull();
    expect(useSteepStore.getState().studyNotes[0].qaCards?.length).toBe(1);

    // Manual Schedule CRUD
    const task = useSteepStore.getState().manualAddTask({
      title: 'Practice Dijkstra',
      type: 'review',
      dueIso: new Date(Date.now() + 3_600_000).toISOString(),
      linkedNoteId: note!.id,
    });
    expect(task).not.toBeNull();
    expect(useSteepStore.getState().taskOrders.length).toBe(1);

    useSteepStore.getState().updateTaskOrder(task!.eventId, { title: 'Master Dijkstra' });
    expect(useSteepStore.getState().taskOrders[0].title).toBe('Master Dijkstra');

    // Strict Quiz Recording (cafe & hotel, zero penalty on wrong)
    const beansBeforeQuiz = useSteepStore.getState().beans;
    const cafeCorrect = useSteepStore
      .getState()
      .recordQuizResult({ source: 'cafe', correct: true });
    expect(cafeCorrect.beansAwarded).toBeGreaterThanOrEqual(10);
    expect(useSteepStore.getState().shiftQuizBonusBeans).toBe(
      cafeCorrect.beansAwarded
    );

    const hotelWrong = useSteepStore
      .getState()
      .recordQuizResult({ source: 'hotel', roomId: 'f1-s1', correct: false });
    expect(hotelWrong.beansAwarded).toBe(3);
    expect(useSteepStore.getState().hotel.totalHotelQuizzes).toBe(1);
    expect(useSteepStore.getState().beans).toBe(
      beansBeforeQuiz + cafeCorrect.beansAwarded + hotelWrong.beansAwarded
    );

    useSteepStore.getState().deleteNoteQaCard(note!.id, card!.id);
    expect(useSteepStore.getState().studyNotes[0].qaCards?.length).toBe(0);

    useSteepStore.getState().deleteTaskOrder(task!.eventId);
    expect(useSteepStore.getState().taskOrders.length).toBe(0);
  });

  it('builds, upgrades, and swaps Steepy Hotel rooms, unlocks Floor 3, hires helpers, and claims Hotel milestones', () => {
    useSteepStore.getState().addDemoBeans(800);

    const builtStudy = useSteepStore
      .getState()
      .buildHotelRoom('f2-s2', 'study_lounge');
    expect(builtStudy.ok).toBe(true);

    const upgraded = useSteepStore.getState().upgradeHotelRoom('f2-s2');
    expect(upgraded.ok).toBe(true);
    expect(upgraded.newLevel).toBe(2);

    const swapped = useSteepStore
      .getState()
      .swapHotelRoomType('f2-s0', 'breathing_spa');
    expect(swapped.ok).toBe(true);

    const floor3 = useSteepStore.getState().unlockHotelFloor();
    expect(floor3.ok).toBe(true);
    expect(floor3.floor).toBe(3);

    expect(useSteepStore.getState().hireHotelStaff('housekeeper')).toBe(true);
    useSteepStore.getState().setHotelSpeed(2);
    useSteepStore.getState().renameHotel('Moonbeam Inn');
    expect(useSteepStore.getState().hotel.speed).toBe(2);
    expect(useSteepStore.getState().hotel.hotelName).toBe('Moonbeam Inn');
    expect(useSteepStore.getState().cafeStars).toBe(
      useSteepStore.getState().hotel.stars
    );

    // Claim newly completed Hotel milestones!
    expect(useSteepStore.getState().claimMilestone('innkeeper_first_floor').ok).toBe(
      true
    );
    expect(useSteepStore.getState().claimMilestone('sanctuary_architect').ok).toBe(
      true
    );
  });

  it('manages Study Notes reading rewards and prevents check-in spam', () => {
    useSteepStore.setState({ calm: 60 });
    const beans0 = useSteepStore.getState().beans;

    const note = useSteepStore
      .getState()
      .addStudyNote('Organic Chem', 'Review SN1 vs SN2', 'study', ['Chem']);
    const readRes = useSteepStore.getState().markNoteRead(note!.id);
    expect(readRes).toEqual({
      beansAwarded: NOTE_READ_BEANS,
      calmDelta: NOTE_READ_CALM_BOOST,
    });
    expect(useSteepStore.getState().beans).toBe(beans0 + NOTE_READ_BEANS);

    const first = useSteepStore.getState().saveDailyCheckIn({
      dateKey: '2026-12-23',
      slot: 'am',
      mood: 'cloudy',
      stress: 3,
      energy: 3,
      sleepHours: 6.5,
      sleepQuality: 3,
      habits: ['hydrated'],
    });
    expect(first.beansAwarded).toBe(CHECKIN_DAILY_REWARD);

    const second = useSteepStore.getState().saveDailyCheckIn({
      dateKey: '2026-12-23',
      slot: 'am',
      mood: 'breezy',
      stress: 2,
      energy: 4,
      sleepHours: 7.0,
      sleepQuality: 4,
      habits: ['hydrated'],
    });
    expect(second.beansAwarded).toBe(0);
  });

  it('buys decor with Beans and enforces curated anchor slot validation & anti-overlap', () => {
    expect(ANCHOR_SLOTS.length).toBe(12);
    expect(DECOR_CATALOG.length).toBe(12);
    expect(useSteepStore.getState().placeDecorAtAnchor('patio_rug', 'parol')).toBe(false);
    expect(useSteepStore.getState().placeDecorAtAnchor('porch_hook_left', 'parol')).toBe(true);

    const beansBefore = useSteepStore.getState().beans;
    expect(useSteepStore.getState().buyDecor('wind_chime')).toBe(true);
    expect(useSteepStore.getState().beans).toBe(beansBefore - 20);
    expect(useSteepStore.getState().placeDecorAtAnchor('porch_hook_right', 'wind_chime')).toBe(
      true
    );
    expect(useSteepStore.getState().placeDecorAtAnchor('porch_hook_right', null)).toBe(true);
  });

  it('round-trips v5 JSON backup including hotel, studyNotes, sleepCheckIns, and placedDecor', () => {
    useSteepStore.getState().loadFinalsWeekDemo();
    useSteepStore.getState().renameHotel('Starlight Lodge');
    useSteepStore.getState().placeDecorAtAnchor('porch_hook_left', 'parol');

    const json = useSteepStore.getState().exportBackupJson();
    useSteepStore.getState().resetFresh();
    expect(useSteepStore.getState().hotel.hotelName).toBe('Steepy Hotel');

    expect(useSteepStore.getState().importBackupJson(json)).toBe(true);
    expect(useSteepStore.getState().hotel.hotelName).toBe('Starlight Lodge');
    expect(useSteepStore.getState().studyNotes.length).toBe(3);
    expect(useSteepStore.getState().sleepCheckIns.length).toBe(7);
    expect(useSteepStore.getState().placedDecor.porch_hook_left).toBe('parol');
  });
});
