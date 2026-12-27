import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHECKIN_DAILY_REWARD,
  NOTE_READ_BEANS,
  NOTE_READ_CALM_BOOST,
  STARTING_BEANS,
  STEEP_STORAGE_KEY,
  STORE_VERSION,
  migrateSteepState,
  useSteepStore,
} from '../useSteepStore';
import { mergeSteepState } from '../persistence/merge';
import { sanitizePlacedSeatingEntries } from '../constants';
import type  { NoteQuizQuestion, PdfStudyCard } from '@/features/study';
import type  { VisitorId } from '@/shared/types';
import {
  REVIEW_SHIFT_DURATION_SEC,
  WALK_IN_DURATION_SEC,
} from '@/features/cafe';
import { ANCHOR_SLOTS, DECOR_CATALOG } from '@/features/decor';
import { getRecipeById } from '@/features/cafe';
import { SLEEP_CHECKIN_BEANS } from '@/features/wellness';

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
    expect(state.musicEnabled).toBe(true);
    expect(state.musicVolume).toBeCloseTo(0.35, 5);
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

    // Unpaused tick seats guest straight into seated_ordered (Overcooked! auto-order on seat)
    state.tickCafeShift(WALK_IN_DURATION_SEC + 0.1, false);
    state = useSteepStore.getState();
    const guest = state.cafeFlow.guests[0];
    expect(guest.phase).toBe('seated_ordered');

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

    // Deliver carried cup to guest table (stub Math.random < 0.5 for deterministic 50% hotel roll)
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.2);
    let delivered;
    try {
      delivered = useSteepStore.getState().deliverCarriedCup(guest.id);
    } finally {
      randomSpy.mockRestore();
    }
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
      alreadyRewardedToday: false,
    });
    expect(useSteepStore.getState().beans).toBe(beans0 + NOTE_READ_BEANS);

    // Repeat read of the same note on the same day awards 0 Beans & 0 Calm (exploit fix)
    const repeatRes = useSteepStore.getState().markNoteRead(note!.id);
    expect(repeatRes).toEqual({
      beansAwarded: 0,
      calmDelta: 0,
      alreadyRewardedToday: true,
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
    expect(DECOR_CATALOG.length).toBe(26);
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

  it('migrates v6 saves to v10 without losing progress, migrates legacy decor to grid, and creates starter outdoor tables', () => {
    expect(STORE_VERSION).toBe(10);

    const legacyV6 = {
      profile: { name: 'Gab' },
      beans: 185,
      visitorHearts: { hedgehog: 3, fox: 2 },
      studyNotes: [
        {
          id: 'note-1',
          title: 'OOP Basics',
          content: 'Encapsulation hides state.',
          category: 'study',
          tags: ['OOP'],
          createdAt: '2026-12-20T08:00:00.000Z',
          updatedAt: '2026-12-20T08:00:00.000Z',
          readCount: 1,
        },
      ],
      taskOrders: [
        {
          eventId: 'task-1',
          type: 'review',
          title: 'Review Polymorphism',
          due: '2026-12-27T10:00:00.000Z',
          status: 'open',
        },
      ],
      placedDecor: { porch_hook_left: 'parol' },
    };

    const migrated = migrateSteepState(legacyV6);

    expect(migrated.beans).toBe(185);
    expect((migrated.profile as { name: string }).name).toBe('Gab');
    expect((migrated.studyNotes as unknown[]).length).toBe(1);
    expect((migrated.taskOrders as unknown[]).length).toBe(1);
    expect(migrated.placedDecor).toEqual({});

    const hearts = migrated.visitorHearts as Record<VisitorId, number>;
    expect(hearts).toEqual({
      hedgehog: 3,
      fox: 2,
      rabbit: 0,
      bear: 0,
      capybara: 0,
      calico_cat: 0,
      shiba: 0,
      tarsier: 0,
    });

    expect(migrated.pdfStudyCards).toEqual([]);
    const grid = migrated.placedGridDecor as Array<{ decorId: string }>;
    expect(grid).toHaveLength(3);
    expect(grid.filter((g) => g.decorId === 'seating_bistro')).toHaveLength(2);
    expect(grid.filter((g) => g.decorId === 'parol')).toHaveLength(1);
    expect(migrated.ownedSeatingCounts).toEqual({ seating_bistro: 2 });
    expect(migrated.clinicalVitals).toEqual([]);
    expect(migrated.medicationLogs).toEqual([]);
    expect(migrated.clinicalLanguage).toBe('en');
    expect(migrated.lastOrderQuizQuestion).toBeNull();
  });

  it('migrates v7 saves to v10 converting hanging, ground, and tabletop legacy placedDecor while shifting grid columns to preserve world X', () => {
    const legacyV7 = {
      profile: { name: 'Sam' },
      beans: 300,
      placedDecor: {
        porch_hook_left: 'parol',
        table_center: 'teapot',
        path_lantern_left: 'lantern_post',
        path_lantern_right: 'poinsettia',
      },
      placedGridDecor: [
        { id: 'existing-lantern', decorId: 'lantern_post', col: 1, row: 5, rotation: 0 },
      ],
    };

    const migrated = migrateSteepState(legacyV7);
    const placedDecor = migrated.placedDecor as Record<string, string>;
    expect(placedDecor).toEqual({
      cafe_table_top_migrated_table_2: 'teapot',
    });

    const grid = migrated.placedGridDecor as Array<{
      id: string;
      decorId: string;
      col: number;
      row: number;
      rotation: number;
      seatIndex?: number;
    }>;
    // 1 shifted existing lantern + 2 migrated starter tables + 2 migrated legacy non-tabletop items (parol, poinsettia)
    expect(grid).toHaveLength(5);
    expect(grid.filter((d) => d.decorId === 'lantern_post')).toEqual([
      { id: 'existing-lantern', decorId: 'lantern_post', col: 5, row: 5, rotation: 0 },
    ]);
    const decorIds = grid.map((d) => d.decorId);
    expect(decorIds).toContain('parol');
    expect(decorIds).toContain('poinsettia');
    expect(grid.filter((d) => d.decorId === 'seating_bistro').map((d) => d.seatIndex)).toEqual([0, 2]);
    expect(migrated.ownedSeatingCounts).toEqual({ seating_bistro: 2 });
  });

  it('supports v7 actions for PDF study cards, order quiz, grid decor, clinical vitals, meds, and language', () => {
    const store = useSteepStore.getState();

    // PDF Study Cards & Last Order Quiz Question
    const cards: PdfStudyCard[] = [
      {
        id: 'card-1',
        term: 'Polymorphism',
        summary: 'Allows one interface to represent different underlying forms.',
        sourceTitle: 'IT206 Handout',
        sourcePage: 3,
      },
    ];
    store.setPdfStudyCards(cards);
    expect(useSteepStore.getState().pdfStudyCards).toEqual(cards);

    const quizQ: NoteQuizQuestion = {
      id: 'q-1',
      format: 'matching',
      prompt: 'Match each OOP concept to its definition.',
      answer: '3 pairs',
      matchingPairs: [
        { id: 'p1', term: 'Class', definition: 'Blueprint for objects' },
        { id: 'p2', term: 'Object', definition: 'Instance of a class' },
        { id: 'p3', term: 'Method', definition: 'Behavior attached to a class' },
      ],
      sourceTitle: 'IT206 Handout',
      sourceExcerpt: 'Classes define blueprints.',
      sourceKind: 'pdf',
      sourcePage: 2,
    };
    store.setLastOrderQuizQuestion(quizQ);
    expect(useSteepStore.getState().lastOrderQuizQuestion).toEqual(quizQ);

    // Grid Decor placement & removal (starts with 2 starter outdoor tables)
    const initialCount = useSteepStore.getState().placedGridDecor.length;
    expect(initialCount).toBe(2);
    const placed = store.placeDecorOnGrid('lantern_post', 3, 2, 1);
    expect(placed.decorId).toBe('lantern_post');
    expect(placed.col).toBe(3);
    expect(placed.row).toBe(2);
    expect(placed.rotation).toBe(1);
    expect(useSteepStore.getState().placedGridDecor.length).toBe(initialCount + 1);

    expect(store.removeGridDecor(placed.id)).toEqual({ ok: true });
    expect(useSteepStore.getState().placedGridDecor.length).toBe(initialCount);

    // clearGridDecor clears all un-occupied grid items and placedDecor
    store.placeDecorOnGrid('parol', 0, 5, 0);
    store.placeDecorOnGrid('teapot', 1, 5, 0);
    store.placeDecorAtAnchor('porch_hook_left', 'parol');
    expect(useSteepStore.getState().placedGridDecor).toHaveLength(initialCount + 2);
    const cleared = store.clearGridDecor();
    expect(cleared).toEqual({ removedCount: initialCount + 2, keptOccupiedCount: 0 });
    expect(useSteepStore.getState().placedGridDecor).toEqual([]);
    expect(useSteepStore.getState().placedDecor).toEqual({});

    // Clinical vitals add & remove (auto ID and explicit ID)
    const vitalAuto = store.addClinicalVital({
      timestamp: '2026-12-26T08:00:00.000Z',
      dateKey: '2026-12-26',
      slot: 'am',
      systolic: 122,
      diastolic: 78,
      pulse: 72,
      source: 'manual',
    });
    expect(vitalAuto.id).toBeTruthy();

    const vitalExplicit = store.addClinicalVital({
      id: 'vital-explicit-1',
      timestamp: '2026-12-26T20:00:00.000Z',
      dateKey: '2026-12-26',
      slot: 'pm',
      glucoseMgDl: 94,
      glucoseContext: 'fasting',
      source: 'ocr',
    });
    expect(vitalExplicit.id).toBe('vital-explicit-1');
    expect(useSteepStore.getState().clinicalVitals.length).toBe(2);

    store.removeClinicalVital(vitalAuto.id);
    expect(useSteepStore.getState().clinicalVitals.map((v) => v.id)).toEqual([
      'vital-explicit-1',
    ]);

    // Medication schedule & toggle
    const med = store.addMedicationSchedule({
      name: 'Vitamin D3',
      dose: '1000 IU',
      scheduledTime: '08:00',
      dateKey: '2026-12-26',
    });
    expect(med).not.toBeNull();
    expect(med?.taken).toBe(false);
    expect(useSteepStore.getState().medicationLogs.length).toBe(1);

    store.toggleMedicationLog(med!.id);
    const takenMed = useSteepStore.getState().medicationLogs[0];
    expect(takenMed.taken).toBe(true);
    expect(typeof takenMed.takenAt).toBe('string');

    store.toggleMedicationLog(med!.id);
    expect(useSteepStore.getState().medicationLogs[0].taken).toBe(false);
    expect(useSteepStore.getState().medicationLogs[0].takenAt).toBeUndefined();

    // Clinical language is strictly English-only
    store.setClinicalLanguage('taglish');
    expect(useSteepStore.getState().clinicalLanguage).toBe('en');
    store.setClinicalLanguage('en');
    expect(useSteepStore.getState().clinicalLanguage).toBe('en');

    // Judge demo preset stub
    store.loadJudgeDemoPreset();
    expect(useSteepStore.getState().hasStarted).toBe(true);
    expect(useSteepStore.getState().beans).toBe(240);
    expect(useSteepStore.getState().studyNotes.length).toBeGreaterThan(0);
    expect(useSteepStore.getState().placedDecor).toEqual({});
    expect(useSteepStore.getState().hotel.unlockedFloors).toBe(3);
    expect(useSteepStore.getState().hotel.slotsPerFloor).toBe(4);
    expect(useSteepStore.getState().hotel.financialHistory.length).toBe(6);
    expect(useSteepStore.getState().cafeFlow.mode).toBe('relax');
  });

  it('sanitizes persisted moduleQuestions when quizSchemaVersion < 2 and initializes kitchen', () => {
    const legacy = {
      profile: { name: 'Tester' },
      beans: 100,
      quizSchemaVersion: 1,
      moduleQuestions: {
        'mod-1': [
          {
            id: 'dup-q',
            format: 'identification',
            prompt: 'Encapsulation protects protects internal state.',
            answer: 'Encapsulation',
            sourceTitle: 'Handout',
            sourceExcerpt: 'Encapsulation protects internal state.',
            sourceKind: 'pdf',
          },
          {
            id: 'leaky-fill',
            format: 'fill_blank',
            prompt: 'Encapsulation _____ internal state.',
            answer: 'Encapsulation',
            sourceTitle: 'Handout',
            sourceExcerpt: 'Encapsulation protects internal state.',
            sourceKind: 'pdf',
          },
        ],
      },
    };
    const migrated = migrateSteepState(legacy);
    expect(migrated.quizSchemaVersion).toBe(2);
    expect(migrated.kitchen).toBeDefined();
    const qs = (migrated.moduleQuestions as Record<string, NoteQuizQuestion[]>)['mod-1'];
    expect(qs.length).toBe(1);
    expect(qs[0].prompt).toBe('Encapsulation protects internal state.');
  });

  it('runs Overcooked! kitchen store actions end-to-end and awards beans, combo, and hotel synergy', () => {
    const store = useSteepStore.getState();
    store.startCafeShift('review');
    store.tickCafeShift(WALK_IN_DURATION_SEC + 0.1, false);
    const guest = useSteepStore.getState().cafeFlow.guests[0];
    const recipe = getRecipeById(guest.recipeId)!;

    // Pick base -> load kettle 0 -> brew to perfect -> pick cup -> garnish -> serve
    store.pickPantryBase(recipe.base);
    expect(useSteepStore.getState().kitchen.held?.kind).toBe('raw_base');

    const loadRes = store.interactKettle(0);
    expect(loadRes.ok).toBe(true);
    expect(loadRes.action).toBe('loaded');

    store.stepKitchen(5.0, false);
    expect(useSteepStore.getState().kitchen.kettles[0].status).toBe('perfect');

    const pickRes = store.interactKettle(0);
    expect(pickRes.ok).toBe(true);
    expect(pickRes.action).toBe('picked');
    expect(useSteepStore.getState().kitchen.held?.kind).toBe('cup');

    for (const mod of recipe.modifiers) {
      store.interactGarnish(mod);
    }

    const beansBefore = useSteepStore.getState().beans;
    const outcome = store.serveKitchenCupToGuest(guest.id);
    expect(outcome).not.toBeNull();
    expect(outcome!.beansAwarded).toBeGreaterThan(0);
    expect(useSteepStore.getState().beans).toBe(beansBefore + outcome!.beansAwarded);
    expect(useSteepStore.getState().kitchen.comboStreak).toBe(1);
    expect(useSteepStore.getState().kitchen.dirtyTables.length).toBe(1);
    expect(useSteepStore.getState().hotel.currentCycleLedger.cafeIncome).toBe(
      outcome!.beansAwarded
    );

    // Bus dirty table -> sink -> rinse finishes and earns +2 Beans
    const bus = store.busDirtyTable(guest.tableIndex as 0 | 1 | 2);
    expect(bus.ok).toBe(true);
    expect(store.interactSink().ok).toBe(true);
    const beforeRinse = useSteepStore.getState().beans;
    store.stepKitchen(2.0, false);
    expect(useSteepStore.getState().beans).toBe(beforeRinse + 2);
  });

  it('supports expanded Hotel Tycoon actions: expandWing, expandShaft, loan, certify, and demolish', () => {
    const store = useSteepStore.getState();
    store.addDemoBeans(600);

    // Expand horizontal wing 3 -> 4 slots
    const wing = store.expandHotelWing();
    expect(wing.ok).toBe(true);
    expect(wing.slotsPerFloor).toBe(4);
    expect(useSteepStore.getState().hotel.slotsPerFloor).toBe(4);

    // Unlock Floor 3 then extend elevator shaft 2 -> 3
    expect(store.unlockHotelFloor().ok).toBe(true);
    const shaft = store.expandElevatorShaft();
    expect(shaft.ok).toBe(true);
    expect(shaft.elevatorMaxFloor).toBe(3);

    // Borrow & repay loan
    const beans0 = useSteepStore.getState().beans;
    const borrow = store.borrowHotelLoan(100);
    expect(borrow.ok).toBe(true);
    expect(borrow.newBalance).toBe(100);
    expect(useSteepStore.getState().beans).toBe(beans0 + 100);

    const repay = store.repayHotelLoan(100);
    expect(repay.ok).toBe(true);
    expect(repay.newBalance).toBe(0);
    expect(useSteepStore.getState().beans).toBe(beans0);

    // Build amenity + reach reputation threshold then certify 2★
    expect(store.buildHotelRoom('f2-s2', 'laundry_room').ok).toBe(true);
    store.recordCafeOrderToHotel(25, 60); // 480 + 60 = 540 >= 520
    const cert = store.certifyHotelStar();
    expect(cert.ok).toBe(true);
    expect(cert.newStars).toBe(2);

    // Demolish room for 50% refund
    const beansBeforeDemolish = useSteepStore.getState().beans;
    const demolished = store.demolishHotelRoom('f2-s2');
    expect(demolished.ok).toBe(true);
    expect(demolished.refund).toBeGreaterThan(0);
    expect(useSteepStore.getState().beans).toBe(
      beansBeforeDemolish + demolished.refund
    );
  });

  it('supports café plot expansion, >3 simultaneous guests, hotel color themes, dynamic hanging hooks, and validated placeGridDecor', () => {
    const store = useSteepStore.getState();
    expect(store.cafePlotTier).toBe(0);

    // Reject expansion when broke
    useSteepStore.setState({ beans: 10 });
    expect(store.expandCafePlot().ok).toBe(false);
    expect(useSteepStore.getState().cafePlotTier).toBe(0);

    // Expand 7×7 -> 12×12 -> 15×15
    store.addDemoBeans(500);
    const e1 = useSteepStore.getState().expandCafePlot();
    expect(e1).toMatchObject({ ok: true, cost: 95, plotTier: 1, gridLabel: '12×12', tableCount: 5 });
    const e2 = useSteepStore.getState().expandCafePlot();
    expect(e2).toMatchObject({ ok: true, cost: 165, plotTier: 2, gridLabel: '15×15', tableCount: 7 });

    // Start shift & tick until > 3 guests spawn simultaneously by placing 2 extra owned tables
    store.buySeating('seating_bistro');
    store.buySeating('seating_study_desk');
    expect(useSteepStore.getState().placeGridDecor('seating_bistro', 6, 8, 0).ok).toBe(true);
    expect(useSteepStore.getState().placeGridDecor('seating_study_desk', 14, 8, 0).ok).toBe(true);
    useSteepStore.getState().startCafeShift('relax');
    for (let i = 0; i < 6; i++) {
      useSteepStore.getState().tickCafeShift(8, false);
    }
    expect(useSteepStore.getState().cafeFlow.guests.length).toBeGreaterThan(3);

    // Hotel color theme persists in backup JSON round-trip
    useSteepStore.getState().setHotelColorTheme({
      presetId: 'starlight_indigo',
      roof: '#4A5A8C',
    });
    expect(useSteepStore.getState().hotel.colorTheme.presetId).toBe('starlight_indigo');
    const json = useSteepStore.getState().exportBackupJson();
    useSteepStore.getState().resetFresh();
    expect(useSteepStore.getState().cafePlotTier).toBe(0);
    expect(useSteepStore.getState().importBackupJson(json)).toBe(true);
    expect(useSteepStore.getState().cafePlotTier).toBe(2);
    expect(useSteepStore.getState().hotel.colorTheme.presetId).toBe('starlight_indigo');

    // Dynamic hanging hook placeDecor / removeDecor
    expect(useSteepStore.getState().placeDecor('fascia_hook_1', 'wisteria_garland')).toBe(true);
    expect(useSteepStore.getState().placedDecor['fascia_hook_1']).toBe('wisteria_garland');
    useSteepStore.getState().removeDecor('fascia_hook_1');
    expect(useSteepStore.getState().placedDecor['fascia_hook_1']).toBeUndefined();

    // placeGridDecor validates against current cafePlotTier (row 13 valid on tier 2 15×15)
    expect(useSteepStore.getState().placeGridDecor('bonsai_pine', 2, 13, 0).ok).toBe(true);
    expect(useSteepStore.getState().placeGridDecor('bonsai_pine', 2, 13, 0).ok).toBe(false);
  });

  it('expands kitchen kettles and applies wing brew speed & tip bonuses across 3 -> 4 -> 5 -> 6 slots', () => {
    const store = useSteepStore.getState();
    store.addDemoBeans(3000);
    expect(useSteepStore.getState().hotel.slotsPerFloor).toBe(3);
    expect(useSteepStore.getState().kitchen.kettles).toHaveLength(3);

    // 3 -> 4 unlocks K4
    expect(store.expandHotelWing().slotsPerFloor).toBe(4);
    expect(useSteepStore.getState().kitchen.kettles).toHaveLength(4);
    store.pickPantryBase('chamomile');
    expect(useSteepStore.getState().interactKettle(3)).toMatchObject({
      ok: true,
      action: 'loaded',
    });

    // 4 -> 5 unlocks K5 and 1.15x brew speed + 1.15x tips
    expect(store.expandHotelWing().slotsPerFloor).toBe(5);
    expect(useSteepStore.getState().kitchen.kettles).toHaveLength(5);
    store.pickPantryBase('matcha');
    expect(useSteepStore.getState().interactKettle(4)).toMatchObject({
      ok: true,
      action: 'loaded',
    });

    // 4.0s at 1.15x = 4.6s -> perfect
    store.stepKitchen(4.0, false);
    expect(useSteepStore.getState().kitchen.kettles[4].elapsedSec).toBeCloseTo(4.6, 5);
    expect(useSteepStore.getState().kitchen.kettles[4].status).toBe('perfect');

    // Start shift & serve with 1.15x tip bonus
    store.startCafeShift('review');
    store.tickCafeShift(WALK_IN_DURATION_SEC + 0.1, false);
    const g1 = useSteepStore.getState().cafeFlow.guests[0];
    const r1 = getRecipeById(g1.recipeId)!;
    store.pickPantryBase(r1.base);
    store.interactKettle(0);
    store.stepKitchen(4.5, false);
    store.interactKettle(0);
    for (const mod of r1.modifiers) store.interactGarnish(mod);
    const o1 = store.serveKitchenCupToGuest(g1.id);
    expect(o1).not.toBeNull();
    // 25 base * 1.0 combo * 1.15 wing tip = 29
    expect(o1!.beansAwarded).toBe(29);

    // 5 -> 6 enables 1.25x brew speed + 1.25x tips
    expect(store.expandHotelWing().slotsPerFloor).toBe(6);
    expect(useSteepStore.getState().kitchen.kettles).toHaveLength(5);
    store.pickPantryBase('hibiscus');
    store.interactKettle(0);
    store.stepKitchen(2.0, false);
    expect(useSteepStore.getState().kitchen.kettles[0].elapsedSec).toBeCloseTo(2.5, 5);

    // Hydrating a persisted 5-slot save with only 3 kettles auto-expands to 5
    const migrated = migrateSteepState({
      hotel: {
        ...useSteepStore.getState().hotel,
        slotsPerFloor: 5,
        unlockedFloors: 2,
      },
      kitchen: {
        held: null,
        kettles: [
          { id: 'kettle_0', base: null, elapsedSec: 0, targetSec: 4.5, status: 'empty' },
          { id: 'kettle_1', base: null, elapsedSec: 0, targetSec: 4.5, status: 'empty' },
          { id: 'kettle_2', base: null, elapsedSec: 0, targetSec: 4.5, status: 'empty' },
        ],
        prepCounter: { item: null },
        sink: { dirtyCount: 0, washProgress01: 0, washing: false },
        dirtyTables: [],
        comboStreak: 0,
        maxCombo: 0,
        oversteepedCount: 0,
      },
    });
    expect((migrated.kitchen as { kettles: unknown[] }).kettles).toHaveLength(5);
  });

  it('persists independent background music preferences, clamps volume, and migrates missing/corrupt fields', () => {
    const store = useSteepStore.getState();
    expect(store.soundEnabled).toBe(true);
    expect(store.musicEnabled).toBe(true);
    expect(store.musicVolume).toBeCloseTo(0.35, 5);

    // Independent from toggleSound()
    store.toggleSound();
    expect(useSteepStore.getState().soundEnabled).toBe(false);
    expect(useSteepStore.getState().musicEnabled).toBe(true);

    store.toggleMusic();
    expect(useSteepStore.getState().musicEnabled).toBe(false);
    expect(useSteepStore.getState().soundEnabled).toBe(false);

    store.setMusicVolume(-0.5);
    expect(useSteepStore.getState().musicVolume).toBe(0);
    store.setMusicVolume(1.8);
    expect(useSteepStore.getState().musicVolume).toBe(1);
    store.setMusicVolume(Number.NaN);
    expect(useSteepStore.getState().musicVolume).toBeCloseTo(0.35, 5);
    store.setMusicVolume(0.6);
    expect(useSteepStore.getState().musicVolume).toBeCloseTo(0.6, 5);

    // Backup JSON round-trip preserves musicEnabled & musicVolume
    const json = useSteepStore.getState().exportBackupJson();
    useSteepStore.getState().resetFresh();
    expect(useSteepStore.getState().musicEnabled).toBe(true);
    expect(useSteepStore.getState().musicVolume).toBeCloseTo(0.35, 5);

    expect(useSteepStore.getState().importBackupJson(json)).toBe(true);
    expect(useSteepStore.getState().musicEnabled).toBe(false);
    expect(useSteepStore.getState().musicVolume).toBeCloseTo(0.6, 5);

    // Legacy / corrupt save migration normalizes safely without bumping STORE_VERSION
    expect(STORE_VERSION).toBe(10);
    const missingMusic = migrateSteepState({ profile: { name: 'Old' }, beans: 50 });
    expect(missingMusic.musicEnabled).toBe(true);
    expect(missingMusic.musicVolume).toBeCloseTo(0.35, 5);

    const corruptMusic = migrateSteepState({
      profile: { name: 'Bad' },
      musicEnabled: 'yes',
      musicVolume: -99,
    });
    expect(corruptMusic.musicEnabled).toBe(true);
    expect(corruptMusic.musicVolume).toBe(0);

    const nanMusic = migrateSteepState({
      profile: { name: 'NaN' },
      musicEnabled: false,
      musicVolume: 'loud',
    });
    expect(nanMusic.musicEnabled).toBe(false);
    expect(nanMusic.musicVolume).toBeCloseTo(0.35, 5);
  });

  it('starts fresh with 2 owned starter outdoor tables (seatIndex 0 and 2)', () => {
    const state = useSteepStore.getState();
    expect(state.ownedSeatingCounts).toEqual({ seating_bistro: 2 });
    expect(state.placedGridDecor).toHaveLength(2);
    expect(state.placedGridDecor.map((e) => e.seatIndex)).toEqual([0, 2]);
    expect(state.placedGridDecor.every((e) => e.decorId === 'seating_bistro')).toBe(true);
    expect(state.placedGridDecor.every((e) => e.finishId === 'honey_oak')).toBe(true);
  });

  it('buySeating deducts Beans, increments ownedSeatingCounts, enforces 16-seat cap (15 outdoor + 1 indoor)', () => {
    useSteepStore.getState().addDemoBeans(2000);
    const beans0 = useSteepStore.getState().beans;

    const first = useSteepStore.getState().buySeating('seating_study_desk');
    expect(first).toEqual({ ok: true, ownedCount: 1, totalOwnedSeats: 4 });
    expect(useSteepStore.getState().beans).toBe(beans0 - 60);
    expect(useSteepStore.getState().ownedSeatingCounts.seating_study_desk).toBe(1);

    // buyDecor routes seating items through buySeating
    expect(useSteepStore.getState().buyDecor('seating_lounge_table')).toBe(true);
    expect(useSteepStore.getState().ownedSeatingCounts.seating_lounge_table).toBe(1);

    // Fill up to 15 outdoor seats (16 total including indoor lobby table)
    while (
      1 +
        Object.values(useSteepStore.getState().ownedSeatingCounts).reduce(
          (sum, n) => sum + (n ?? 0),
          0
        ) <
      16
    ) {
      expect(useSteepStore.getState().buySeating('seating_bistro').ok).toBe(true);
    }

    const capped = useSteepStore.getState().buySeating('seating_bistro');
    expect(capped.ok).toBe(false);
    expect(capped.totalOwnedSeats).toBe(16);
    expect(capped.reason).toBe('Max 16 seats reached');
  });

  it('placeGridDecor enforces owned seating stock, assigns unique non-1 seatIndex and default finishId', () => {
    const store = useSteepStore.getState();
    // Fresh save owns 2 bistro tables and both are already placed
    expect(store.placeGridDecor('seating_bistro', 6, 8, 0)).toEqual({
      ok: false,
      reason: 'No unplaced stock left',
    });

    store.addDemoBeans(300);
    expect(store.buySeating('seating_study_desk').ok).toBe(true);
    expect(store.buySeating('seating_study_desk').ok).toBe(true);

    const p1 = store.placeGridDecor('seating_study_desk', 6, 8, 0);
    expect(p1.ok).toBe(true);
    expect(p1.entry?.seatIndex).toBe(3);
    expect(p1.entry?.finishId).toBe('honey_oak');

    const p2 = store.placeGridDecor('seating_study_desk', 14, 8, 0);
    expect(p2.ok).toBe(true);
    expect(p2.entry?.seatIndex).toBe(4);
    expect(p2.entry?.finishId).toBe('honey_oak');

    // No unplaced study desks left
    expect(store.placeGridDecor('seating_study_desk', 6, 11, 0)).toEqual({
      ok: false,
      reason: 'No unplaced stock left',
    });
  });

  it('moveGridDecor allows 1-tile overlapping nudge, preserves id/seatIndex/finishId, and is free; setGridDecorFinish updates finish for free', () => {
    const store = useSteepStore.getState();
    const west = store.placedGridDecor.find((e) => e.seatIndex === 0)!;
    const beans0 = store.beans;

    expect(store.setGridDecorFinish(west.id, 'matcha_cedar')).toBe(true);
    expect(store.setGridDecorFinish('nonexistent', 'walnut_amber')).toBe(false);
    expect(useSteepStore.getState().beans).toBe(beans0);

    // Nudge 1 tile down (row 2 -> row 3), overlapping its own old footprint
    const moved = store.moveGridDecor(west.id, west.col, west.row + 1, 1, 90);
    expect(moved.ok).toBe(true);
    expect(moved.entry?.id).toBe(west.id);
    expect(moved.entry?.seatIndex).toBe(0);
    expect(moved.entry?.finishId).toBe('matcha_cedar');
    expect(moved.entry?.row).toBe(west.row + 1);
    expect(moved.entry?.rotationDeg).toBe(90);
    expect(useSteepStore.getState().beans).toBe(beans0);
  });

  it('removeGridDecor blocks stashing occupied tables, cleans tabletop anchor & dirty dish when empty; clearGridDecor keeps occupied tables', () => {
    const store = useSteepStore.getState();
    const west = store.placedGridDecor.find((e) => e.seatIndex === 0)!;
    const east = store.placedGridDecor.find((e) => e.seatIndex === 2)!;

    // Decorate both tabletops and add a non-seating item
    store.placeDecor('cafe_table_top_starter_table_west', 'teapot');
    store.placeDecor('cafe_table_top_starter_table_east', 'matcha_set');
    store.placeDecorOnGrid('lantern_post', 2, 10, 0);

    // Seat a guest at table 0 (west) and leave a dirty dish on table 2 (east)
    store.startCafeShift('review');
    const guestAtWest = {
      ...useSteepStore.getState().cafeFlow.guests[0],
      tableIndex: 0,
      phase: 'seated_ordered' as const,
    };
    useSteepStore.setState((s) => ({
      cafeFlow: { ...s.cafeFlow, guests: [guestAtWest] },
      kitchen: {
        ...s.kitchen,
        dirtyTables: [{ tableIndex: 2, elapsedSec: 1.5 }],
      },
    }));

    // Occupied west table cannot be removed
    const blocked = useSteepStore.getState().removeGridDecor(west.id);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('A guest is currently using this table!');

    // Empty east table removes cleanly along with its tabletop anchor and dirty dish
    const removed = useSteepStore.getState().removeGridDecor(east.id);
    expect(removed).toEqual({ ok: true });
    expect(useSteepStore.getState().placedDecor['cafe_table_top_starter_table_east']).toBeUndefined();
    expect(useSteepStore.getState().kitchen.dirtyTables).toEqual([]);

    // Re-add east table and call clearGridDecor -> keeps occupied west table and its teapot only
    useSteepStore.getState().placeGridDecor('seating_bistro', 14, 2, 0);
    const cleared = useSteepStore.getState().clearGridDecor();
    expect(cleared).toEqual({ removedCount: 2, keptOccupiedCount: 1 });
    expect(useSteepStore.getState().placedGridDecor.map((e) => e.id)).toEqual([west.id]);
    expect(useSteepStore.getState().placedDecor).toEqual({
      cafe_table_top_starter_table_west: 'teapot',
    });
  });

  it('migrates v9 save with cafePlotTier = 4 (10 outdoor tables) into 10 movable seating_bistro entries, shifts grid cols, and remaps tabletop anchors', () => {
    const legacyV9 = {
      profile: { name: 'Chef' },
      beans: 500,
      cafePlotTier: 4,
      hotel: {
        ...useSteepStore.getState().hotel,
        slotsPerFloor: 4,
      },
      placedDecor: {
        reading_nook: 'candle_cluster',
        table_center: 'teapot',
        cafe_table_top_3: 'matcha_set',
      },
      placedGridDecor: [
        { id: 'lantern-a', decorId: 'lantern_post', col: 1, row: 3, rotation: 0 },
      ],
    };

    const migrated = migrateSteepState(legacyV9);
    expect(migrated.ownedSeatingCounts).toEqual({ seating_bistro: 10 });

    const grid = migrated.placedGridDecor as Array<{
      id: string;
      decorId: string;
      col: number;
      row: number;
      seatIndex?: number;
      finishId?: string;
    }>;

    // oldMinX for tier 4 = -(5.6 + 4*1.6) = -12.0; colShift = Math.round((-12.0 - (-8.8)) / 0.8) = -4 -> clamped to 0
    const lantern = grid.find((e) => e.id === 'lantern-a')!;
    expect(lantern.col).toBe(0);
    expect(lantern.row).toBe(3);

    const tables = grid.filter((e) => e.decorId === 'seating_bistro');
    expect(tables).toHaveLength(10);
    expect(tables.every((t) => t.seatIndex !== 1)).toBe(true);
    expect(tables.every((t) => t.finishId === 'honey_oak')).toBe(true);
    expect(new Set(tables.map((t) => t.seatIndex)).size).toBe(10);

    const placedDecor = migrated.placedDecor as Record<string, string>;
    expect(placedDecor['cafe_table_top_migrated_table_0']).toBe('candle_cluster');
    expect(placedDecor['cafe_table_top_migrated_table_2']).toBe('teapot');
    expect(placedDecor['cafe_table_top_migrated_table_3']).toBe('matcha_set');
  });

  it('reconciles 11 persisted guests (tableIndex 0..10) and orphaned dirtyTables on a 3-seat terrace in migrateSteepState and mergeSteepState', () => {
    const elevenGuests = Array.from({ length: 11 }, (_, idx) => ({
      id: `old-guest-${idx}`,
      visitorId: 'hedgehog' as const,
      visitorName: 'Hedgehog',
      recipeId: 'chamomile-honey',
      storyLine: 'Legacy save guest',
      tableIndex: idx,
      phase: 'seated_ordered' as const,
      phaseElapsedSec: 0,
      patienceTier: 'regular' as const,
      elapsedSec: 0,
      maxSec: 120,
      fullRewardSec: 90,
      beansAwarded: 0,
    }));

    const starterTables = useSteepStore.getState().placedGridDecor;
    const rawSave = {
      profile: { name: 'Legacy' },
      beans: 120,
      ownedSeatingCounts: { seating_bistro: 2 },
      placedGridDecor: starterTables,
      cafeFlow: {
        ...useSteepStore.getState().cafeFlow,
        mode: 'relax' as const,
        guests: elevenGuests,
      },
      kitchen: {
        ...useSteepStore.getState().kitchen,
        dirtyTables: [
          { tableIndex: 0, elapsedSec: 1 },
          { tableIndex: 5, elapsedSec: 2 },
          { tableIndex: 9, elapsedSec: 3 },
        ],
      },
    };

    // migrateSteepState prunes 11 -> 3 unique active seats {0, 1, 2} and drops orphaned dirtyTables
    const migrated = migrateSteepState(rawSave);
    const migratedGuests = (migrated.cafeFlow as { guests: Array<{ tableIndex: number }> }).guests;
    const migratedDirty = (migrated.kitchen as { dirtyTables: Array<{ tableIndex: number }> }).dirtyTables;
    expect(migratedGuests).toHaveLength(3);
    expect(migratedGuests.map((g) => g.tableIndex).sort((a, b) => a - b)).toEqual([0, 1, 2]);
    expect(migratedDirty.map((d) => d.tableIndex)).toEqual([0]);

    // mergeSteepState reconciles the same save AND remaps orphan/duplicate onto free non-dirty seat
    const hydrated = mergeSteepState(rawSave, useSteepStore.getState());
    expect(hydrated.cafeFlow.guests).toHaveLength(3);
    expect(hydrated.cafeFlow.guests.map((g) => g.tableIndex).sort((a, b) => a - b)).toEqual([0, 1, 2]);
    expect(hydrated.kitchen.dirtyTables.map((d) => d.tableIndex)).toEqual([0]);

    const remapSave = {
      ...rawSave,
      cafeFlow: {
        ...rawSave.cafeFlow,
        guests: [
          { ...elevenGuests[0], id: 'keep-0', tableIndex: 0 },
          { ...elevenGuests[1], id: 'dup-0', tableIndex: 0 },
          { ...elevenGuests[7], id: 'orphan-7', tableIndex: 7 },
        ],
      },
      kitchen: {
        ...rawSave.kitchen,
        dirtyTables: [
          { tableIndex: 1, elapsedSec: 1 },
          { tableIndex: 8, elapsedSec: 2 },
        ],
      },
    };
    const remapped = mergeSteepState(remapSave, useSteepStore.getState());
    expect(remapped.cafeFlow.guests.map((g) => [g.id, g.tableIndex])).toEqual([
      ['keep-0', 0],
      ['dup-0', 2],
    ]);
    expect(remapped.kitchen.dirtyTables.map((d) => d.tableIndex)).toEqual([1]);
  });

  it('tickCafeShift skips seated_unordered without quiz material and uses 0.65 orderQuizChance when quiz material exists', () => {
    const dt = WALK_IN_DURATION_SEC + 0.1;

    // 1. No quiz material: always seats directly as seated_ordered even with Math.random() = 0
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      useSteepStore.getState().startCafeShift('review');
      useSteepStore.getState().tickCafeShift(dt, false);
      expect(useSteepStore.getState().cafeFlow.guests[0].phase).toBe('seated_ordered');
    } finally {
      spy.mockRestore();
    }

    // 2. Quiz material via note Q&A card: 0.64 -> seated_unordered, 0.65 -> seated_ordered
    const note = useSteepStore
      .getState()
      .addStudyNote('Tea Quiz', 'Chamomile is calming', 'study', ['Tea']);
    useSteepStore.getState().addNoteQaCard(note!.id, {
      format: 'identification',
      prompt: 'Which herb is calming?',
      answer: 'Chamomile',
    });

    const spyBelow = vi.spyOn(Math, 'random').mockReturnValue(0.64);
    try {
      useSteepStore.getState().startCafeShift('review');
      useSteepStore.getState().tickCafeShift(dt, false);
      expect(useSteepStore.getState().cafeFlow.guests[0].phase).toBe('seated_unordered');
    } finally {
      spyBelow.mockRestore();
    }

    const spyAt = vi.spyOn(Math, 'random').mockReturnValue(0.65);
    try {
      useSteepStore.getState().startCafeShift('review');
      useSteepStore.getState().tickCafeShift(dt, false);
      expect(useSteepStore.getState().cafeFlow.guests[0].phase).toBe('seated_ordered');
    } finally {
      spyAt.mockRestore();
    }

    // 3. Quiz material via moduleQuestions alone also enables orderQuizChance
    useSteepStore.getState().resetFresh();
    useSteepStore.setState({
      moduleQuestions: {
        'mod-1': [
          {
            id: 'mq-1',
            format: 'identification',
            prompt: 'What is FIFO?',
            answer: 'First In First Out',
            sourceTitle: 'Module 1',
            sourceExcerpt: 'Queues are FIFO.',
            sourceKind: 'pdf',
          },
        ],
      },
    });
    const spyMod = vi.spyOn(Math, 'random').mockReturnValue(0.64);
    try {
      useSteepStore.getState().startCafeShift('review');
      useSteepStore.getState().tickCafeShift(dt, false);
      expect(useSteepStore.getState().cafeFlow.guests[0].phase).toBe('seated_unordered');
    } finally {
      spyMod.mockRestore();
    }
  });

  it('sanitizePlacedSeatingEntries skips null, primitive, and non-finite col/row entries and clears non-finite rotationDeg', () => {
    const raw = [
      null,
      'bad',
      42,
      { id: 'nan-col', decorId: 'seating_bistro', col: Number.NaN, row: 2, rotation: 0 },
      { id: 'inf-row', decorId: 'lantern_post', col: 1, row: Number.POSITIVE_INFINITY, rotation: 0 },
      {
        id: 'bad-deg',
        decorId: 'seating_bistro',
        col: 6,
        row: 2,
        rotation: 0,
        rotationDeg: Number.NaN,
        seatIndex: 0,
        finishId: 'honey_oak',
      },
    ] as unknown as Parameters<typeof sanitizePlacedSeatingEntries>[0];

    const cleaned = sanitizePlacedSeatingEntries(raw);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].id).toBe('bad-deg');
    expect(Number.isFinite(cleaned[0].col)).toBe(true);
    expect(Number.isFinite(cleaned[0].row)).toBe(true);
    expect(cleaned[0].rotationDeg).toBeUndefined();
  });

  it('migrateSteepState (pre-v10) skips null, primitive, and non-finite col/row entries in placedGridDecor', () => {
    const migrated = migrateSteepState({
      profile: { name: 'Legacy' },
      beans: 100,
      placedGridDecor: [
        null,
        'oops',
        { id: 'nan-lantern', decorId: 'lantern_post', col: Number.NaN, row: 2, rotation: 0 },
        { id: 'ok-lantern', decorId: 'lantern_post', col: 1, row: 2, rotation: 0, rotationDeg: Number.NaN },
      ],
    });
    const grid = migrated.placedGridDecor as Array<{
      id: string;
      col: number;
      row: number;
      rotationDeg?: number;
    }>;
    expect(grid.some((e) => e.id === 'nan-lantern')).toBe(false);
    const okLantern = grid.find((e) => e.id === 'ok-lantern');
    expect(okLantern).toBeDefined();
    expect(Number.isFinite(okLantern!.col)).toBe(true);
    expect(Number.isFinite(okLantern!.row)).toBe(true);
    expect(okLantern!.rotationDeg).toBeUndefined();
  });

  it('tickCafeShift survives null or non-array entries inside moduleQuestions', () => {
    useSteepStore.getState().startCafeShift('review');
    useSteepStore.setState({
      moduleQuestions: {
        broken: null,
        alsoBroken: 'not-an-array',
      } as unknown as Record<string, NoteQuizQuestion[]>,
    });
    expect(() =>
      useSteepStore.getState().tickCafeShift(WALK_IN_DURATION_SEC + 0.1, false)
    ).not.toThrow();

    useSteepStore.setState({
      moduleQuestions: null as unknown as Record<string, NoteQuizQuestion[]>,
    });
    expect(() =>
      useSteepStore.getState().tickCafeShift(0.2, false)
    ).not.toThrow();
  });

  it('generateModuleQuestions deduplicates in-flight calls and stores moduleQuizMeta', async () => {
    const moduleStorage = await import('@/shared/utils/moduleStorage');
    const quizClient = await import('@/features/study/engine');
    const modId = 'mod-dedup-test';
    useSteepStore.getState().addModule({
      id: modId,
      name: 'notes.txt',
      sizeBytes: 120,
      keywords: ['notes'],
      addedAt: new Date().toISOString(),
    });

    const loadSpy = vi.spyOn(moduleStorage, 'loadModuleBlob').mockResolvedValue({
      text: async () =>
        'CSS refers to cascading style sheets used to style web pages. Flexbox is a one-dimensional layout method.',
    } as unknown as Blob);

    let resolveBuild!: (value: {
      questions: NoteQuizQuestion[];
      backend: 'worker_gemini' | 'direct_gemini' | 'offline';
      error?: string;
    }) => void;
    const buildSpy = vi
      .spyOn(quizClient, 'buildModuleQuestionsDetailed')
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveBuild = resolve;
          })
      );

    try {
      const p1 = useSteepStore.getState().generateModuleQuestions(modId);
      const p2 = useSteepStore.getState().generateModuleQuestions(modId);
      await vi.waitFor(() => {
        expect(buildSpy).toHaveBeenCalledTimes(1);
      });

      resolveBuild({
        questions: [
          {
            id: 'ai-notes-0',
            format: 'identification',
            prompt: 'What does CSS stand for?',
            answer: 'Cascading Style Sheets',
            sourceTitle: 'notes.txt',
            sourceExcerpt: 'CSS refers to cascading style sheets used to style web pages.',
            sourceKind: 'pdf',
            sourcePage: 1,
          },
        ],
        backend: 'worker_gemini',
      });

      const [r1] = await Promise.all([p1, p2]);
      expect(r1.count).toBe(1);
      expect(r1.backend).toBe('worker_gemini');
      const state = useSteepStore.getState();
      expect(state.moduleQuizMeta[modId]?.backend).toBe('worker_gemini');
      expect(state.moduleQuestions[modId]).toHaveLength(1);
    } finally {
      loadSpy.mockRestore();
      buildSpy.mockRestore();
    }
  });

  it('generateModuleQuestions records error in moduleQuizMeta without marking moduleTextless on thrown error', async () => {
    const moduleStorage = await import('@/shared/utils/moduleStorage');
    const modId = 'mod-err-test';
    useSteepStore.getState().addModule({
      id: modId,
      name: 'notes.txt',
      sizeBytes: 120,
      keywords: ['notes'],
      addedAt: new Date().toISOString(),
    });

    const loadSpy = vi
      .spyOn(moduleStorage, 'loadModuleBlob')
      .mockRejectedValue(new Error('IndexedDB unavailable'));

    try {
      const res = await useSteepStore.getState().generateModuleQuestions(modId);
      expect(res.textless).toBe(false);
      expect(res.count).toBe(0);
      expect(res.error).toBe('Failed to generate questions');
      const state = useSteepStore.getState();
      expect(state.moduleTextless[modId]).toBeFalsy();
      expect(state.moduleQuizMeta[modId]?.error).toBe('Failed to generate questions');
      expect(state.moduleQuizMeta[modId]?.backend).toBe('offline');

      // Preserves prior AI backend when a later regeneration throws
      useSteepStore.setState((s) => ({
        moduleQuestions: {
          ...s.moduleQuestions,
          [modId]: [
            {
              id: 'ai-notes-0',
              format: 'identification',
              prompt: 'What is CSS?',
              answer: 'Cascading Style Sheets',
              sourceTitle: 'notes.txt',
              sourceExcerpt: 'CSS refers to cascading style sheets.',
              sourceKind: 'pdf',
            },
          ],
        },
        moduleQuizMeta: {
          ...s.moduleQuizMeta,
          [modId]: { backend: 'direct_gemini', updatedAt: new Date().toISOString() },
        },
      }));
      const retryRes = await useSteepStore.getState().generateModuleQuestions(modId);
      expect(retryRes.backend).toBe('direct_gemini');
      expect(useSteepStore.getState().moduleQuizMeta[modId]?.backend).toBe('direct_gemini');

      // removeModule cleans up moduleQuizMeta
      useSteepStore.getState().removeModule(modId);
      expect(useSteepStore.getState().moduleQuizMeta[modId]).toBeUndefined();
    } finally {
      loadSpy.mockRestore();
    }
  });
});
