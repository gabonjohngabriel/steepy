import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DAY_CYCLE_DURATION_SEC,
  advanceCycleHour,
  formatCycleClock,
  getInitialCycleHour,
  getRealtimeHour,
  normalizeCycleHour,
  sampleDayNightLighting,
  type DayCyclePhase,
} from '../utils/dayNightCycle';

function isValidHexColor(hex: number): boolean {
  return Number.isInteger(hex) && hex >= 0x000000 && hex <= 0xffffff;
}

describe('normalizeCycleHour & clock seeding', () => {
  it('wraps negative, >=24, and boundary hours into [0, 24)', () => {
    expect(normalizeCycleHour(0)).toBe(0);
    expect(normalizeCycleHour(24)).toBe(0);
    expect(normalizeCycleHour(48.5)).toBeCloseTo(0.5, 6);
    expect(normalizeCycleHour(-1)).toBeCloseTo(23, 6);
    expect(normalizeCycleHour(-25.25)).toBeCloseTo(22.75, 6);
    expect(normalizeCycleHour(-1e-17)).toBe(0);
    expect(normalizeCycleHour(Number.NaN)).toBe(0);
    expect(normalizeCycleHour(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('seeds initial cycle hour from local Date clock', () => {
    const sampleDate = new Date(2026, 11, 27, 14, 30, 0, 0);
    expect(getRealtimeHour(sampleDate)).toBeCloseTo(14.5, 6);
    expect(getInitialCycleHour(sampleDate)).toBeCloseTo(14.5, 6);
  });
});

describe('advanceCycleHour', () => {
  it('advances smoothly using default duration and wraps past midnight', () => {
    expect(DEFAULT_DAY_CYCLE_DURATION_SEC).toBe(360);
    // 15 seconds = 1 in-game hour at 360s/day
    expect(advanceCycleHour(10, 15)).toBeCloseTo(11, 6);
    expect(advanceCycleHour(23.5, 15)).toBeCloseTo(0.5, 6);
    expect(advanceCycleHour(9, 180)).toBeCloseTo(21, 6);
  });

  it('supports custom durations', () => {
    expect(advanceCycleHour(6, 30, 120)).toBeCloseTo(12, 6);
  });

  it('handles zero, negative, and non-finite dt or duration safely', () => {
    expect(advanceCycleHour(14, 0)).toBeCloseTo(14, 6);
    expect(advanceCycleHour(14, -10)).toBeCloseTo(14, 6);
    expect(advanceCycleHour(25, -5)).toBeCloseTo(1, 6);
    expect(advanceCycleHour(8, 10, 0)).toBeCloseTo(8, 6);
    expect(advanceCycleHour(8, 10, -60)).toBeCloseTo(8, 6);
    expect(advanceCycleHour(8, Number.NaN)).toBeCloseTo(8, 6);
  });
});

describe('formatCycleClock', () => {
  it('formats midnight, noon, afternoon, and rollover near 24', () => {
    expect(formatCycleClock(0)).toBe('12:00 AM');
    expect(formatCycleClock(24)).toBe('12:00 AM');
    expect(formatCycleClock(12)).toBe('12:00 PM');
    expect(formatCycleClock(14 + 20 / 60)).toBe('2:20 PM');
    expect(formatCycleClock(23.999)).toBe('12:00 AM');
    expect(formatCycleClock(11.999)).toBe('12:00 PM');
    expect(formatCycleClock(-0.5)).toBe('11:30 PM');
  });
});

describe('sampleDayNightLighting', () => {
  it('maintains exact wrap-around continuity at 0 === 24, negatives, and >24', () => {
    const at0 = sampleDayNightLighting(0);
    const at24 = sampleDayNightLighting(24);
    const at48 = sampleDayNightLighting(48);
    expect(at0).toEqual(at24);
    expect(at0).toEqual(at48);

    const neg = sampleDayNightLighting(-2.5);
    const pos = sampleDayNightLighting(21.5);
    expect(neg).toEqual(pos);

    // Adjacent samples across midnight stay continuous
    const justBeforeMidnight = sampleDayNightLighting(23.99);
    const justAfterMidnight = sampleDayNightLighting(0.01);
    expect(justBeforeMidnight.skyHex).toBe(justAfterMidnight.skyHex);
    expect(justBeforeMidnight.nightFactor).toBeCloseTo(justAfterMidnight.nightFactor, 5);
  });

  it('matches all 6 phase boundaries and phase labels', () => {
    const cases: Array<[number, DayCyclePhase, string]> = [
      [0.0, 'night', 'Starry Night'],
      [4.99, 'night', 'Starry Night'],
      [5.0, 'dawn', 'Dawn'],
      [6.5, 'dawn', 'Dawn'],
      [7.49, 'dawn', 'Dawn'],
      [7.5, 'morning', 'Morning'],
      [9.5, 'morning', 'Morning'],
      [11.99, 'morning', 'Morning'],
      [12.0, 'afternoon', 'Afternoon'],
      [14.0, 'afternoon', 'Afternoon'],
      [16.49, 'afternoon', 'Afternoon'],
      [16.5, 'sunset', 'Golden Hour'],
      [17.5, 'sunset', 'Golden Hour'],
      [18.74, 'sunset', 'Golden Hour'],
      [18.75, 'twilight', 'Twilight'],
      [19.5, 'twilight', 'Twilight'],
      [20.99, 'twilight', 'Twilight'],
      [21.0, 'night', 'Starry Night'],
      [21.5, 'night', 'Starry Night'],
    ];

    for (const [hour, phase, label] of cases) {
      const s = sampleDayNightLighting(hour);
      expect(s.phase, `phase at ${hour}`).toBe(phase);
      expect(s.phaseLabel, `label at ${hour}`).toBe(label);
    }
  });

  it('hits the signature pastel sky at morning and starry night at midnight', () => {
    const morning = sampleDayNightLighting(9.5);
    expect(morning.skyHex).toBe(0xdbeec9);
    expect(morning.sunColorHex).toBe(0xfff4d9);
    expect(morning.hemiSkyHex).toBe(0xfff9ea);
    expect(morning.hemiGroundHex).toBe(0x7c9c6b);
    expect(morning.nightFactor).toBe(0);
    expect(morning.lanternGlow).toBe(0);
    expect(morning.starOpacity).toBe(0);

    const night = sampleDayNightLighting(0);
    expect(night.skyHex).toBe(0x1b203d);
    expect(night.sunColorHex).toBe(0x8ea9e6);
    expect(night.hemiSkyHex).toBe(0x50629e);
    expect(night.hemiGroundHex).toBe(0x1f1c2e);
    expect(night.nightFactor).toBe(1);
    expect(night.lanternGlow).toBe(1);
    expect(night.starOpacity).toBeCloseTo(0.92, 5);
    expect(night.fireflyOpacity).toBeCloseTo(0.9, 5);
  });

  it('keeps finite RGB, intensity, fog, opacity, and celestial coordinates across all 96 quarter-hours', () => {
    for (let i = 0; i < 96; i++) {
      const hour = i * 0.25;
      const s = sampleDayNightLighting(hour);

      expect(s.hour).toBeCloseTo(hour, 6);
      expect(isValidHexColor(s.skyHex)).toBe(true);
      expect(isValidHexColor(s.sunColorHex)).toBe(true);
      expect(isValidHexColor(s.hemiSkyHex)).toBe(true);
      expect(isValidHexColor(s.hemiGroundHex)).toBe(true);
      expect(isValidHexColor(s.fillColorHex)).toBe(true);

      expect(Number.isFinite(s.nightFactor)).toBe(true);
      expect(s.nightFactor).toBeGreaterThanOrEqual(0);
      expect(s.nightFactor).toBeLessThanOrEqual(1);
      expect(s.isNightLike).toBe(s.nightFactor >= 0.6);

      expect(Number.isFinite(s.sunIntensity)).toBe(true);
      expect(s.sunIntensity).toBeGreaterThan(0);
      expect(Number.isFinite(s.hemiIntensity)).toBe(true);
      expect(s.hemiIntensity).toBeGreaterThan(0);
      expect(Number.isFinite(s.fillIntensity)).toBe(true);
      expect(s.fillIntensity).toBeGreaterThan(0);
      expect(Number.isFinite(s.fogDensity)).toBe(true);
      expect(s.fogDensity).toBeGreaterThan(0.01);
      expect(s.fogDensity).toBeLessThan(0.03);

      for (const op of [s.lanternGlow, s.starOpacity, s.fireflyOpacity]) {
        expect(Number.isFinite(op)).toBe(true);
        expect(op).toBeGreaterThanOrEqual(0);
        expect(op).toBeLessThanOrEqual(1);
      }

      // Celestial shadow light stays cozy & overhead
      expect(Number.isFinite(s.celestialPos.x)).toBe(true);
      expect(Number.isFinite(s.celestialPos.y)).toBe(true);
      expect(Number.isFinite(s.celestialPos.z)).toBe(true);
      expect(s.celestialPos.y).toBeGreaterThan(9);

      // Sun & moon disc state consistency
      expect(s.sunDiscPos.opacity).toBeGreaterThanOrEqual(0);
      expect(s.sunDiscPos.opacity).toBeLessThanOrEqual(1);
      expect(s.sunDiscPos.visible).toBe(s.sunDiscPos.opacity > 0.01);
      expect(s.moonDiscPos.opacity).toBeGreaterThanOrEqual(0);
      expect(s.moonDiscPos.opacity).toBeLessThanOrEqual(1);
      expect(s.moonDiscPos.visible).toBe(s.moonDiscPos.opacity > 0.01);
    }

    // Noon has sun visible & moon hidden; midnight has moon visible & sun hidden
    const noon = sampleDayNightLighting(12);
    expect(noon.sunDiscPos.visible).toBe(true);
    expect(noon.sunDiscPos.opacity).toBeCloseTo(1, 5);
    expect(noon.moonDiscPos.visible).toBe(false);

    const midnight = sampleDayNightLighting(0);
    expect(midnight.moonDiscPos.visible).toBe(true);
    expect(midnight.moonDiscPos.opacity).toBeCloseTo(1, 5);
    expect(midnight.sunDiscPos.visible).toBe(false);
  });

  it('enforces the isNightLike threshold (nightFactor >= 0.6) accurately', () => {
    expect(sampleDayNightLighting(9.5).isNightLike).toBe(false);
    expect(sampleDayNightLighting(17.5).isNightLike).toBe(false); // 0.45
    expect(sampleDayNightLighting(19.5).isNightLike).toBe(true); // 0.85
    expect(sampleDayNightLighting(5.2).isNightLike).toBe(true); // 0.72
    expect(sampleDayNightLighting(6.5).isNightLike).toBe(false); // 0.25

    // Scan finely across twilight and dawn transitions to verify exact threshold
    for (let h = 0; h < 24; h += 0.05) {
      const s = sampleDayNightLighting(h);
      expect(s.isNightLike).toBe(s.nightFactor >= 0.6);
    }
  });
});
