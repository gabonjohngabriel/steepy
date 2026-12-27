import { beforeEach, describe, expect, it } from 'vitest';
import {
  BURNOUT_RESEARCH_CITATIONS,
  computeBurnoutSnapshot,
} from '../engine/burnoutEngine';
import {
  categorizeCalendarEvent,
  connectGoogleCalendar,
  generateFinalsWeekDemoSchedule,
  parseIcsCalendar,
} from '../engine/calendarSync';
import {
  CHECKIN_DAILY_REWARD,
  getLocalDateKey,
  useSteepStore,
} from '@/store/useSteepStore';
import type  { CalendarEvent } from '../types';

const FIXED_NOW = new Date(2026, 11, 23, 14, 0, 0, 0); // Dec 23, 2026 14:00 local

function makeEvent(
  id: string,
  title: string,
  start: Date,
  durationMin: number,
  category: CalendarEvent['category'] = 'class'
): CalendarEvent {
  return {
    id,
    title,
    startIso: start.toISOString(),
    endIso: new Date(start.getTime() + durationMin * 60 * 1000).toISOString(),
    category,
    source: 'demo',
  };
}

describe('BURNOUT_RESEARCH_CITATIONS', () => {
  it('contains all 6 verified OpenAlex citations with exact DOI and OpenAlex URLs', () => {
    const keys = Object.keys(BURNOUT_RESEARCH_CITATIONS);
    expect(keys.sort()).toEqual([
      'albulescu2022',
      'barbayannis2022',
      'fincham2023',
      'liu2023',
      'madigan2020',
      'sighing2026',
    ]);

    expect(BURNOUT_RESEARCH_CITATIONS.madigan2020.doiUrl).toBe(
      'https://doi.org/10.1007/s10648-020-09533-1'
    );
    expect(BURNOUT_RESEARCH_CITATIONS.madigan2020.openAlexUrl).toBe(
      'https://openalex.org/W3019559272'
    );
    expect(BURNOUT_RESEARCH_CITATIONS.sighing2026.doiUrl).toBe(
      'https://doi.org/10.1080/10615806.2026.2659809'
    );
    expect(BURNOUT_RESEARCH_CITATIONS.sighing2026.openAlexUrl).toBe(
      'https://openalex.org/W7154911959'
    );
  });
});

describe('calendarSync', () => {
  it('categorizes calendar events by title keywords', () => {
    expect(categorizeCalendarEvent('Algorithms Final Exam')).toBe('exam');
    expect(categorizeCalendarEvent('Thesis Draft Submission Due')).toBe('deadline');
    expect(categorizeCalendarEvent('Operating Systems Lab')).toBe('class');
    expect(categorizeCalendarEvent('Group Review & Study')).toBe('study');
    expect(categorizeCalendarEvent('Org Committee Sync')).toBe('meeting');
    expect(categorizeCalendarEvent('Coffee with Sam')).toBe('personal');
  });

  it('parses RFC 5545 .ics files with folded lines, UTC, local, and all-day dates', () => {
    const sampleIcs = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:evt-utc-1',
      'DTSTART:20261223T150000Z',
      'DTEND:20261223T163000Z',
      'SUMMARY:Distributed Systems Final ',
      ' Exam\\, Room 402',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:evt-local-2',
      'DTSTART;TZID=Asia/Manila:20261223T214500',
      'DTEND;TZID=Asia/Manila:20261223T231500',
      'SUMMARY:Thesis Manuscript Deadline',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:evt-allday-3',
      'DTSTART;VALUE=DATE:20261224',
      'SUMMARY:Org Planning Meeting',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const parsed = parseIcsCalendar(sampleIcs);
    expect(parsed.length).toBe(3);

    const utcEvt = parsed.find((e) => e.id === 'ics-evt-utc-1')!;
    expect(utcEvt.title).toBe('Distributed Systems Final Exam, Room 402');
    expect(utcEvt.category).toBe('exam');
    expect(utcEvt.source).toBe('ics');
    expect(utcEvt.startIso).toBe('2026-12-23T15:00:00.000Z');
    expect(utcEvt.endIso).toBe('2026-12-23T16:30:00.000Z');

    const localEvt = parsed.find((e) => e.id === 'ics-evt-local-2')!;
    expect(localEvt.category).toBe('deadline');
    expect(new Date(localEvt.startIso).getHours()).toBe(21);
    expect(new Date(localEvt.startIso).getMinutes()).toBe(45);

    const allDayEvt = parsed.find((e) => e.id === 'ics-evt-allday-3')!;
    expect(allDayEvt.category).toBe('meeting');
    expect(new Date(allDayEvt.startIso).getDate()).toBe(24);
  });

  it('generates a realistic finals-week demo schedule anchored to now', () => {
    const demo = generateFinalsWeekDemoSchedule(FIXED_NOW);
    expect(demo.length).toBeGreaterThanOrEqual(20);

    const upcomingExam = demo.find((e) => e.id === 'demo-d0-upcoming-exam');
    expect(upcomingExam).toBeDefined();
    expect(upcomingExam?.category).toBe('exam');

    const minsUntil = Math.round(
      (new Date(upcomingExam!.startIso).getTime() - FIXED_NOW.getTime()) / 60000
    );
    expect(minsUntil).toBe(45);

    const snapshot = computeBurnoutSnapshot({
      events: demo,
      breathingSessions: [],
      gratitudeNotes: [],
      totalCupsServed: 0,
      calibration: null,
      now: FIXED_NOW,
    });

    expect(snapshot.score).toBeGreaterThanOrEqual(65);
    expect(['Strained', 'Overload']).toContain(snapshot.zone);
    expect(snapshot.backToBackCountToday).toBeGreaterThanOrEqual(2);
    expect(snapshot.lateNightBlocksThisWeek).toBeGreaterThanOrEqual(3);
    expect(snapshot.nextTask?.event.id).toBe('demo-d0-upcoming-exam');
    expect(snapshot.nextTask?.minutesUntil).toBe(45);
    expect(snapshot.nextTask?.urgency).toBe('high');
    expect(snapshot.nextTask?.actionTarget).toBe('breathe');
    expect(snapshot.nextTask?.citationId).toBe('sighing2026');
    expect(snapshot.dailySeries.length).toBe(7);
  });

  it('throws a clean user-friendly error when VITE_GOOGLE_CLIENT_ID is missing', async () => {
    await expect(connectGoogleCalendar()).rejects.toThrow(
      /VITE_GOOGLE_CLIENT_ID/i
    );
  });
});

describe('computeBurnoutSnapshot', () => {
  it('returns Steady zone with low score on an empty schedule', () => {
    const snapshot = computeBurnoutSnapshot({
      events: [],
      breathingSessions: [],
      gratitudeNotes: [],
      totalCupsServed: 0,
      calibration: null,
      now: FIXED_NOW,
    });

    expect(snapshot.score).toBeLessThan(35);
    expect(snapshot.zone).toBe('Steady');
    expect(snapshot.nextTask).toBeNull();
    expect(snapshot.upcomingEvents).toEqual([]);
    expect(snapshot.dailySeries.length).toBe(7);
    expect(snapshot.drivers.length).toBe(1);
    expect(snapshot.drivers[0].severity).toBe('low');
  });

  it('detects back-to-back blocks (<15m gap), late-night blocks, and 48h high-stakes clustering', () => {
    const events: CalendarEvent[] = [
      makeEvent('e1', 'Lecture A', new Date(2026, 11, 23, 8, 0), 90, 'class'),
      makeEvent('e2', 'Lab B', new Date(2026, 11, 23, 9, 40), 90, 'class'), // 10m gap -> back-to-back
      makeEvent('e3', 'Seminar C', new Date(2026, 11, 23, 11, 15), 90, 'class'), // 5m gap -> back-to-back
      makeEvent('e4', 'Midterm Exam', new Date(2026, 11, 23, 14, 30), 90, 'exam'), // 30m from now
      makeEvent('e5', 'Late Thesis Push', new Date(2026, 11, 23, 21, 30), 90, 'deadline'), // late night + high stakes
      makeEvent('e6', 'Tomorrow Final', new Date(2026, 11, 24, 9, 0), 120, 'exam'), // within 48h
    ];

    const snapshot = computeBurnoutSnapshot({
      events,
      breathingSessions: [],
      gratitudeNotes: [],
      totalCupsServed: 0,
      calibration: null,
      now: FIXED_NOW,
    });

    expect(snapshot.backToBackCountToday).toBe(2);
    expect(snapshot.lateNightBlocksThisWeek).toBe(1);
    expect(snapshot.totalScheduledHoursToday).toBe(7.5);
    expect(snapshot.score).toBeGreaterThanOrEqual(75);
    expect(snapshot.drivers.some((d) => d.id === 'back-to-back-density')).toBe(true);
    expect(snapshot.drivers.some((d) => d.id === 'late-night-blocks')).toBe(true);
    expect(snapshot.drivers.some((d) => d.id === 'high-stakes-cluster')).toBe(true);
    expect(snapshot.nextTask?.event.id).toBe('e4');
    expect(snapshot.nextTask?.minutesUntil).toBe(30);
    expect(snapshot.nextTask?.citationId).toBe('sighing2026');
  });

  it('reduces burnout score with recovery pauses and applies pulse calibration (-12 / 0 / +12)', () => {
    const events: CalendarEvent[] = [
      makeEvent('e1', 'Lecture A', new Date(2026, 11, 23, 9, 0), 120, 'class'),
      makeEvent('e2', 'Lab B', new Date(2026, 11, 23, 11, 5), 120, 'class'),
      makeEvent('e3', 'Quiz Prep', new Date(2026, 11, 23, 15, 0), 90, 'exam'),
    ];

    const base = computeBurnoutSnapshot({
      events,
      breathingSessions: [],
      gratitudeNotes: [],
      totalCupsServed: 0,
      calibration: 'spot_on',
      now: FIXED_NOW,
    });

    const lighter = computeBurnoutSnapshot({
      events,
      breathingSessions: [],
      gratitudeNotes: [],
      totalCupsServed: 0,
      calibration: 'lighter',
      now: FIXED_NOW,
    });

    const heavier = computeBurnoutSnapshot({
      events,
      breathingSessions: [],
      gratitudeNotes: [],
      totalCupsServed: 0,
      calibration: 'heavier',
      now: FIXED_NOW,
    });

    expect(base.score - lighter.score).toBe(12);
    expect(heavier.score - base.score).toBe(12);

    const withRecovery = computeBurnoutSnapshot({
      events,
      breathingSessions: [
        {
          id: 'b1',
          timestamp: new Date(2026, 11, 23, 12, 30).toISOString(),
          cyclesCompleted: 6,
          durationSec: 300,
        },
      ],
      gratitudeNotes: [
        {
          id: 'g1',
          timestamp: new Date(2026, 11, 23, 12, 40).toISOString(),
          kind: 'gratitude',
          text: 'Quiet tea break',
        },
      ],
      totalCupsServed: 4,
      calibration: 'spot_on',
      now: FIXED_NOW,
    });

    expect(withRecovery.recoveryMinutesThisWeek).toBeGreaterThan(0);
    expect(withRecovery.score).toBeLessThan(base.score);
  });
});

describe('useSteepStore burnout & calendar actions', () => {
  beforeEach(() => {
    useSteepStore.getState().resetFresh();
  });

  it('syncs and clears calendar events cleanly', () => {
    const demo = generateFinalsWeekDemoSchedule(FIXED_NOW);
    useSteepStore.getState().setCalendarSync(demo, 'demo');

    let state = useSteepStore.getState();
    expect(state.calendarEvents.length).toBe(demo.length);
    expect(state.calendarSource).toBe('demo');
    expect(state.lastSyncedAt).not.toBeNull();

    useSteepStore.getState().clearCalendarSync();
    state = useSteepStore.getState();
    expect(state.calendarEvents).toEqual([]);
    expect(state.calendarSource).toBe('none');
    expect(state.lastSyncedAt).toBeNull();
  });

  it('setPulseCalibration awards CHECKIN_DAILY_REWARD once per day and upserts DailyCheckIn', () => {
    const startBeans = useSteepStore.getState().beans;
    const todayKey = getLocalDateKey(new Date());

    const first = useSteepStore.getState().setPulseCalibration('heavier');
    expect(first.beansAwarded).toBe(CHECKIN_DAILY_REWARD);
    expect(useSteepStore.getState().beans).toBe(
      startBeans + CHECKIN_DAILY_REWARD
    );
    expect(useSteepStore.getState().pulseCalibration).toEqual({
      dateKey: todayKey,
      value: 'heavier',
    });
    expect(useSteepStore.getState().checkIns.length).toBe(1);
    expect(useSteepStore.getState().checkIns[0].dateKey).toBe(todayKey);

    // Recalibrating on the same day updates without awarding extra beans or duplicating
    const second = useSteepStore.getState().setPulseCalibration('lighter');
    expect(second.beansAwarded).toBe(0);
    expect(useSteepStore.getState().beans).toBe(
      startBeans + CHECKIN_DAILY_REWARD
    );
    expect(useSteepStore.getState().pulseCalibration?.value).toBe('lighter');
    expect(useSteepStore.getState().checkIns.length).toBe(1);
  });

  it('loadFinalsWeekDemo populates finals-week demo schedule with calendarSource=demo', () => {
    useSteepStore.getState().loadFinalsWeekDemo();
    const state = useSteepStore.getState();
    expect(state.calendarSource).toBe('demo');
    expect(state.calendarEvents.length).toBeGreaterThanOrEqual(20);
    expect(state.lastSyncedAt).not.toBeNull();
  });
});
