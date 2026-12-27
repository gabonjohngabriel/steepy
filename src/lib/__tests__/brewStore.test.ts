import { beforeEach, describe, expect, it } from 'vitest';
import {
  STARTING_BEANS,
  STEEP_STORAGE_KEY,
  migrateSteepState,
  useSteepStore,
} from '../../store/useSteepStore';
import { WALK_IN_DURATION_SEC } from '@/features/cafe';
import { mergeGoogleDelta } from '@/features/wellness';
import { buildCustomerLine } from '@/features/cafe';
import { getRecipeById } from '@/features/cafe';
import type { CalendarEvent } from '@/features/wellness';

const HOUR = 3_600_000;

function futureEvent(id: string, title: string, hoursAhead: number): CalendarEvent {
  const start = Date.now() + hoursAhead * HOUR;
  return {
    id,
    title,
    startIso: new Date(start).toISOString(),
    endIso: new Date(start + HOUR).toISOString(),
    category: 'personal',
    source: 'demo',
  };
}

describe('v6 migration', () => {
  it('uses the v6 storage key', () => {
    expect(STEEP_STORAGE_KEY).toBe('steep_and_pause_v6');
  });

  it('migrates v5/v4/v3 payloads cleanly: converts pasko->night, migrates Floor 1 hotel rooms to Floor 2+, merges teaLeaves', () => {
    const migrated = migrateSteepState({
      teaLeaves: 77,
      beans: 13,
      lightingMode: 'pasko',
      gacha: { pity: 42 },
      gachaHidden: true,
      optionalVitalLogs: [{ id: 'v1' }],
      checkIns: [{ id: 'x' }],
      profile: { name: 'Avery', optionalVitalsEnabled: true, medications: ['Med'] },
      hotel: {
        hotelName: 'Steepy Hotel',
        unlockedFloors: 1,
        rooms: [
          { id: 'f1-s0', floor: 1, slotIndex: 0, type: 'lobby', needsFluff: false, occupantGuestId: null, quizBellActive: false, quizBellElapsedSec: 0 },
          { id: 'f1-s1', floor: 1, slotIndex: 1, type: 'study_lounge', needsFluff: false, occupantGuestId: null, quizBellActive: false, quizBellElapsedSec: 0 },
        ],
        guests: [],
        hiredStaff: [],
        staffPositions: [],
        elevatorFloor: 1,
        speed: 1,
        stars: 1,
        totalCheckouts: 0,
        totalHotelQuizzes: 0,
        floatingPopups: [],
      },
    });

    expect(migrated.beans).toBe(90);
    expect(migrated.lightingMode).toBe('night');
    expect(migrated).not.toHaveProperty('teaLeaves');
    expect(migrated).not.toHaveProperty('gacha');
    expect(migrated.profile).toEqual({ name: 'Avery' });
    const hotel = migrated.hotel as { unlockedFloors: number; rooms: { floor: number; type: string | null; level: number }[] };
    expect(hotel.unlockedFloors).toBe(2);
    expect(hotel.rooms.every((r) => r.floor >= 2 && r.level === 1)).toBe(true);
    expect(hotel.rooms.some((r) => r.type === 'study_lounge')).toBe(true);
  });

  it('tolerates garbage input cleanly', () => {
    expect(migrateSteepState(null).beans).toBe(STARTING_BEANS);
    expect(migrateSteepState('nope').taskOrders).toEqual([]);
  });
});

describe('Brew-to-Learn store loop (v5)', () => {
  beforeEach(() => {
    useSteepStore.getState().resetFresh();
  });

  it('turns synced events into orders and a customer, then reconciles edits', () => {
    const s = useSteepStore.getState();
    s.setCalendarSync(
      [futureEvent('a', 'Statistics Quiz', 5), futureEvent('b', 'Lab Session', 30)],
      'ics'
    );
    let state = useSteepStore.getState();
    expect(state.taskOrders.map((o) => o.eventId)).toEqual(['a', 'b']);
    expect(state.customerEventId).toBe('a');

    state.setCalendarSync([futureEvent('a', 'Statistics Quiz', 50)], 'ics');
    state = useSteepStore.getState();
    expect(state.taskOrders.find((o) => o.eventId === 'b')?.status).toBe('cancelled');
    expect(state.taskOrders.find((o) => o.eventId === 'a')?.status).toBe('open');
  });

  it('serves an active shift guest on brew, pays Beans, and completes activity orders', () => {
    useSteepStore
      .getState()
      .setCalendarSync([futureEvent('lab', 'Machine Learning Lab', 3)], 'ics');
    expect(useSteepStore.getState().customerServed).toBe(false);

    useSteepStore.getState().startCafeShift('review');
    useSteepStore.getState().tickCafeShift(WALK_IN_DURATION_SEC + 0.1, false);

    const guest = useSteepStore.getState().cafeFlow.guests[0];
    useSteepStore.getState().takeGuestOrder(guest.id);

    const recipe = getRecipeById(guest.recipeId)!;
    const mid = (recipe.sweetSpotRange[0] + recipe.sweetSpotRange[1]) / 2;
    const beansBefore = useSteepStore.getState().beans;

    useSteepStore
      .getState()
      .serveActiveGuest(guest.id, recipe.base, mid, recipe.modifiers);
    expect(useSteepStore.getState().beans).toBeGreaterThan(beansBefore);
    expect(useSteepStore.getState().customerServed).toBe(true);

    const res = useSteepStore.getState().completeTask('lab');
    expect(res?.beans).toBeGreaterThanOrEqual(1);
    const state = useSteepStore.getState();
    expect(state.taskOrders[0].status).toBe('done');
    expect(state.customerEventId).toBeNull();
  });

  it('does not let quiz/exam/review be marked done without a Focus Sip', () => {
    useSteepStore
      .getState()
      .setCalendarSync([futureEvent('q', 'Statistics Quiz', 3)], 'ics');
    expect(useSteepStore.getState().completeTask('q')).toBeNull();
  });

  it('Focus Sip: rewards only on completion, abandoning costs nothing', () => {
    const s = useSteepStore.getState();
    s.setCalendarSync([futureEvent('q', 'Statistics Quiz', 3)], 'ics');
    s.addModule({ id: 'm1', name: 'Stats.pdf', sizeBytes: 1, keywords: [], addedAt: '' });

    expect(useSteepStore.getState().startFocusSip('q', 'm1', 10)).toBe(true);
    const beans0 = useSteepStore.getState().beans;

    expect(useSteepStore.getState().completeFocusSip()).toBeNull();

    useSteepStore.getState().cancelFocusSip();
    expect(useSteepStore.getState().focusSip).toBeNull();
    expect(useSteepStore.getState().beans).toBe(beans0);
    expect(useSteepStore.getState().taskOrders[0].status).toBe('open');

    useSteepStore.getState().startFocusSip('q', 'm1', 10);
    useSteepStore.getState().pauseFocusSip();
    const paused = useSteepStore.getState().focusSip!;
    expect(paused.endsAtMs).toBeNull();
    expect(paused.remainingMs).toBeGreaterThan(9 * 60_000);
    useSteepStore.getState().resumeFocusSip();
    useSteepStore.getState().demoFastForwardFocusSip();
    const done = useSteepStore.getState().completeFocusSip(4);
    expect(done?.beans).toBeGreaterThanOrEqual(1);
    const after = useSteepStore.getState();
    expect(after.beans).toBeGreaterThan(beans0);
    expect(after.taskOrders[0].status).toBe('done');
    expect(after.focusLog[0].rating).toBe(4);
  });

  it('rejects a Focus Sip for an unknown module', () => {
    useSteepStore
      .getState()
      .setCalendarSync([futureEvent('q', 'Statistics Quiz', 3)], 'ics');
    expect(useSteepStore.getState().startFocusSip('q', 'ghost', 10)).toBe(false);
  });

  it('retagging persists across re-syncs', () => {
    const events = [futureEvent('x', 'Machine Learning Lab', 4)];
    useSteepStore.getState().setCalendarSync(events, 'ics');
    useSteepStore.getState().setTaskType('x', 'exam');
    useSteepStore.getState().setCalendarSync(events, 'ics');
    expect(useSteepStore.getState().taskOrders[0].type).toBe('exam');
  });

  it('low Calm never removes Beans', () => {
    const s = useSteepStore.getState();
    s.addDemoBeans(40);
    const expectedBeans = STARTING_BEANS + 40;
    useSteepStore.setState({ calm: 0 });
    useSteepStore.getState().refreshCalm();
    const state = useSteepStore.getState();
    expect(state.beans).toBe(expectedBeans);
  });

  it('breathing restores Calm, increments breath counters, and pays Beans', () => {
    useSteepStore.setState({ calm: 20 });
    const res = useSteepStore.getState().completeBreathingSession(4, 64);
    expect(res.beansAwarded).toBeGreaterThanOrEqual(1);
    expect(useSteepStore.getState().calm).toBeGreaterThan(20);
    expect(useSteepStore.getState().totalBreathsCompleted).toBe(1);
  });

  it('loadFinalsWeekDemo seeds 120 Beans, sample Q&A notes, 7-day sleep history, and orders', () => {
    useSteepStore.getState().loadFinalsWeekDemo();
    const state = useSteepStore.getState();
    expect(state.calendarSource).toBe('demo');
    expect(state.beans).toBeGreaterThanOrEqual(120);
    expect(state.studyNotes.length).toBe(3);
    expect(state.sleepCheckIns.length).toBe(7);
    expect(state.taskOrders.some((o) => o.status === 'open' && o.type === 'exam')).toBe(
      true
    );
    expect(state.customerEventId).not.toBeNull();
  });

  it('demoEditCalendar moves one event and the order follows', () => {
    useSteepStore.getState().loadFinalsWeekDemo();
    const before = useSteepStore
      .getState()
      .taskOrders.filter((o) => o.status === 'open').length;
    const msg = useSteepStore.getState().demoEditCalendar();
    expect(msg).toContain('Moved');
    const state = useSteepStore.getState();
    expect(state.taskOrders.some((o) => o.title.endsWith('(moved)'))).toBe(true);
    expect(
      state.taskOrders.filter((o) => o.status === 'open').length
    ).toBeLessThan(before + 1);
  });
});

describe('mergeGoogleDelta (incremental sync)', () => {
  const base: CalendarEvent[] = [
    futureEvent('a', 'Alpha', 2),
    futureEvent('b', 'Beta', 4),
  ];

  it('upserts changed items and removes cancelled ones', () => {
    const merged = mergeGoogleDelta(base, [
      {
        id: 'a',
        summary: 'Alpha (moved)',
        status: 'confirmed',
        start: { dateTime: new Date(Date.now() + 9 * HOUR).toISOString() },
        end: { dateTime: new Date(Date.now() + 10 * HOUR).toISOString() },
      },
      { id: 'b', status: 'cancelled' },
      {
        id: 'c',
        summary: 'New',
        start: { dateTime: new Date(Date.now() + 3 * HOUR).toISOString() },
      },
    ]);
    expect(merged.map((e) => e.id)).toEqual(['c', 'a']);
    expect(merged.find((e) => e.id === 'a')?.title).toBe('Alpha (moved)');
    expect(merged.every((e) => e.source === 'google')).toBe(true);
  });

  it('ignores unusable items and never mutates the input', () => {
    const copy = JSON.stringify(base);
    const merged = mergeGoogleDelta(base, [{ id: 'z' }]);
    expect(merged).toHaveLength(2);
    expect(JSON.stringify(base)).toBe(copy);
  });
});

describe('customer dialogue', () => {
  const order = {
    eventId: 'e1',
    type: 'exam',
    title: 'Algorithms Final Exam',
    due: new Date(Date.now() + 2 * 24 * HOUR).toISOString(),
    status: 'open',
  } as const;

  it('states the task with a friendly due date', () => {
    const line = buildCustomerLine(order, new Date(), 90);
    expect(line.text).toContain('Algorithms Final Exam');
    expect(line.text).toContain('in 2 days');
    expect(line.suggestsBreathing).toBe(false);
  });

  it('suggests a breathing break only when Calm is low, and is deterministic', () => {
    const a = buildCustomerLine(order, new Date(), 10);
    const b = buildCustomerLine(order, new Date(), 10);
    expect(a.suggestsBreathing).toBe(true);
    expect(a.text).toBe(b.text);
  });
});
