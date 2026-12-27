import { describe, expect, it } from 'vitest';
import {
  WEARABLE_PROVIDERS,
  computeWearableSummary,
  generateSimulatedWearableWeek,
} from '../engine/wearableSim';

describe('wearableSim', () => {
  it('generates 7 simulated daily Steps + Sleep readings per provider', () => {
    const anchor = new Date('2026-12-27T10:00:00');
    for (const provider of WEARABLE_PROVIDERS) {
      const week = generateSimulatedWearableWeek(provider.id, anchor, 'balanced');
      expect(week).toHaveLength(7);
      for (const row of week) {
        expect(row.provider).toBe(provider.id);
        expect(row.simulated).toBe(true);
        expect(row.steps).toBeGreaterThan(1000);
        expect(row.sleepHours).toBeGreaterThanOrEqual(3.5);
        expect(row.sleepHours).toBeLessThanOrEqual(10.5);
      }

      const summary = computeWearableSummary(week, provider.id, '2026-12-27');
      expect(summary.daysCount).toBe(7);
      expect(summary.today?.dateKey).toBe('2026-12-27');
      expect(summary.avgSteps7d).toBeGreaterThan(3000);
      expect(summary.avgSleepHours7d).toBeGreaterThan(5);
    }
  });

  it('produces lower sleep and steps for low_sleep preset vs rested preset', () => {
    const anchor = new Date('2026-12-27T10:00:00');
    const low = computeWearableSummary(
      generateSimulatedWearableWeek('garmin', anchor, 'low_sleep'),
      'garmin',
      '2026-12-27'
    );
    const rested = computeWearableSummary(
      generateSimulatedWearableWeek('garmin', anchor, 'rested'),
      'garmin',
      '2026-12-27'
    );
    expect(low.avgSleepHours7d).toBeLessThan(rested.avgSleepHours7d);
    expect(low.avgSteps7d).toBeLessThan(rested.avgSteps7d);
  });
});
