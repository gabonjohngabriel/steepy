import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SLEEP_SETTINGS,
  SLEEP_CHECKIN_BEANS,
  SLEEP_CHECKIN_CALM_DELTA,
  evaluateMilestones,
  formatMinutesToHoursMins,
  isEveningWindDown,
  isWithinBedtime,
  minutesUntilWake,
} from '../engine/sleepEngine';
import type  { SleepSettings } from '../types';

function makeLocalDate(hour: number, minute: number): Date {
  return new Date(2026, 4, 10, hour, minute, 0, 0);
}

describe('sleepEngine', () => {
  it('exposes expected defaults and sleep check-in constants', () => {
    expect(DEFAULT_SLEEP_SETTINGS).toEqual({
      bedtimeHour: 23,
      bedtimeMinute: 0,
      wakeHour: 6,
      wakeMinute: 30,
      curfewEnabled: false,
      judgeOverride: false,
    });
    expect(SLEEP_CHECKIN_CALM_DELTA).toEqual({
      rested: 12,
      okay: 6,
      tired: 4,
    });
    expect(SLEEP_CHECKIN_BEANS).toBe(15);
  });

  it('does not lock at 23:30 by default when curfewEnabled is false', () => {
    expect(DEFAULT_SLEEP_SETTINGS.curfewEnabled).toBe(false);
    expect(isWithinBedtime(makeLocalDate(23, 30), DEFAULT_SLEEP_SETTINGS)).toBe(
      false
    );
  });

  it('accurately evaluates overnight bedtime windows (23:00 -> 06:30)', () => {
    const enabledSettings: SleepSettings = {
      ...DEFAULT_SLEEP_SETTINGS,
      curfewEnabled: true,
    };
    expect(isWithinBedtime(makeLocalDate(22, 59), enabledSettings)).toBe(
      false
    );
    expect(isWithinBedtime(makeLocalDate(23, 0), enabledSettings)).toBe(
      true
    );
    expect(isWithinBedtime(makeLocalDate(2, 15), enabledSettings)).toBe(
      true
    );
    expect(isWithinBedtime(makeLocalDate(6, 29), enabledSettings)).toBe(
      true
    );
    expect(isWithinBedtime(makeLocalDate(6, 30), enabledSettings)).toBe(
      false
    );
    expect(isWithinBedtime(makeLocalDate(14, 0), enabledSettings)).toBe(
      false
    );
  });

  it('accurately evaluates same-day bedtime windows (01:00 -> 07:30)', () => {
    const sameDay: SleepSettings = {
      bedtimeHour: 1,
      bedtimeMinute: 0,
      wakeHour: 7,
      wakeMinute: 30,
      curfewEnabled: true,
      judgeOverride: false,
    };
    expect(isWithinBedtime(makeLocalDate(0, 59), sameDay)).toBe(false);
    expect(isWithinBedtime(makeLocalDate(1, 0), sameDay)).toBe(true);
    expect(isWithinBedtime(makeLocalDate(5, 0), sameDay)).toBe(true);
    expect(isWithinBedtime(makeLocalDate(7, 30), sameDay)).toBe(false);
  });

  it('respects curfewEnabled, simulatedBedtime, and judgeOverride', () => {
    const noon = makeLocalDate(12, 0);
    const midnight = makeLocalDate(0, 30);

    expect(isWithinBedtime(noon, DEFAULT_SLEEP_SETTINGS, true)).toBe(true);

    const overridden: SleepSettings = {
      ...DEFAULT_SLEEP_SETTINGS,
      judgeOverride: true,
    };
    expect(isWithinBedtime(midnight, overridden, false)).toBe(false);
    expect(isWithinBedtime(noon, overridden, true)).toBe(false);

    const disabled: SleepSettings = {
      ...DEFAULT_SLEEP_SETTINGS,
      curfewEnabled: false,
    };
    expect(isWithinBedtime(midnight, disabled, false)).toBe(false);
  });

  it('computes minutesUntilWake and formats hours/minutes cleanly', () => {
    expect(minutesUntilWake(makeLocalDate(23, 0), DEFAULT_SLEEP_SETTINGS)).toBe(
      450
    );
    expect(minutesUntilWake(makeLocalDate(5, 30), DEFAULT_SLEEP_SETTINGS)).toBe(
      60
    );
    expect(minutesUntilWake(makeLocalDate(6, 30), DEFAULT_SLEEP_SETTINGS)).toBe(
      0
    );
    expect(formatMinutesToHoursMins(450)).toBe('7h 30m');
    expect(formatMinutesToHoursMins(60)).toBe('1h');
    expect(formatMinutesToHoursMins(45)).toBe('45m');
  });

  it('detects the 90-minute evening wind-down window including midnight wrap', () => {
    expect(isEveningWindDown(makeLocalDate(21, 29), DEFAULT_SLEEP_SETTINGS)).toBe(
      false
    );
    expect(isEveningWindDown(makeLocalDate(21, 30), DEFAULT_SLEEP_SETTINGS)).toBe(
      true
    );
    expect(isEveningWindDown(makeLocalDate(22, 45), DEFAULT_SLEEP_SETTINGS)).toBe(
      true
    );
    expect(isEveningWindDown(makeLocalDate(23, 0), DEFAULT_SLEEP_SETTINGS)).toBe(
      false
    );

    const lateBed: SleepSettings = {
      ...DEFAULT_SLEEP_SETTINGS,
      bedtimeHour: 0,
      bedtimeMinute: 30,
    };
    expect(isEveningWindDown(makeLocalDate(23, 15), lateBed)).toBe(true);
    expect(isEveningWindDown(makeLocalDate(22, 59), lateBed)).toBe(false);
  });

  it('evaluates all 12 Nook-Miles-style wellness & Steepy Hotel milestones accurately', () => {
    const progress = evaluateMilestones({
      shiftsCompleted: 2,
      relaxShiftsCompleted: 0,
      breathsCompleted: 3,
      notesRead: 1,
      sleepCheckInsCount: 3,
      bedtimeCurfewEnabled: true,
      decorPlacedCount: 2,
      totalCupsServed: 12,
      claimedMilestones: ['first_shift'],
      unlockedFloors: 3,
      totalHotelQuizzes: 3,
      hasStudyAndSpa: true,
      hotelStars: 4.5,
    });

    expect(progress.length).toBe(12);
    expect(progress.filter((m) => m.category === 'wellness').length).toBe(8);
    expect(progress.filter((m) => m.category === 'hotel').length).toBe(4);

    const byId = Object.fromEntries(progress.map((m) => [m.id, m]));
    expect(byId.first_shift.completed).toBe(true);
    expect(byId.first_shift.claimed).toBe(true);
    expect(byId.calm_breather.completed).toBe(true);
    expect(byId.note_reader.completed).toBe(false);
    expect(byId.innkeeper_first_floor.completed).toBe(true);
    expect(byId.room_service_scholar.completed).toBe(true);
    expect(byId.sanctuary_architect.completed).toBe(true);
    expect(byId.five_star_inn.completed).toBe(false);
    expect(byId.five_star_inn.current).toBe(4);
  });
});
