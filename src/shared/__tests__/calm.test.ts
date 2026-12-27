import { describe, expect, it } from 'vitest';
import {
  BREATHING_CALM_THRESHOLD,
  calmBand,
  computeCalmTarget,
  computeReward,
  driftCalm,
  rewardMultiplier,
} from '../utils/calm';

describe('computeCalmTarget', () => {
  it('is high with low burnout and no deadlines', () => {
    expect(computeCalmTarget(5, 0)).toBeGreaterThan(90);
  });

  it('drops as burnout score and deadline clusters rise, but stays within 10..100', () => {
    const relaxed = computeCalmTarget(10, 0);
    const stressed = computeCalmTarget(80, 3);
    expect(stressed).toBeLessThan(relaxed);
    expect(computeCalmTarget(100, 20)).toBeGreaterThanOrEqual(10);
    expect(computeCalmTarget(-50, 0)).toBeLessThanOrEqual(100);
  });
});

describe('calmBand', () => {
  it('classifies calm values', () => {
    expect(calmBand(90)).toBe('bright');
    expect(calmBand(50)).toBe('dim');
    expect(calmBand(BREATHING_CALM_THRESHOLD - 1)).toBe('low');
  });
});

describe('reward modifiers are multiplicative and never zero or negative', () => {
  it('rewardMultiplier is 1 when calm and shrinks to a floor, never 0', () => {
    expect(rewardMultiplier(100)).toBe(1);
    expect(rewardMultiplier(0)).toBeGreaterThan(0.5);
    expect(rewardMultiplier(0)).toBeLessThan(1);
    expect(rewardMultiplier(30)).toBeLessThan(rewardMultiplier(70));
  });
});

describe('computeReward', () => {
  it('gives more beans for a longer Focus Sip', () => {
    const short = computeReward('focus_sip', 100, { minutes: 10 });
    const long = computeReward('focus_sip', 100, { minutes: 25 });
    expect(long.beans).toBeGreaterThan(short.beans);
  });

  it('scales beans down at low calm but always awards at least 1', () => {
    const full = computeReward('breathing', 100);
    const low = computeReward('breathing', 0);
    expect(low.beans).toBeLessThanOrEqual(full.beans);
    expect(low.beans).toBeGreaterThanOrEqual(1);
  });

  it('breathing restores more calm than a brew', () => {
    expect(computeReward('breathing', 50).calmDelta).toBeGreaterThan(
      computeReward('brew', 50).calmDelta
    );
  });

  it('never returns negative deltas', () => {
    for (const kind of ['brew', 'focus_sip', 'breathing', 'task_done'] as const) {
      const r = computeReward(kind, 0, { minutes: 10 });
      expect(r.beans).toBeGreaterThanOrEqual(1);
      expect(r.calmDelta).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('driftCalm', () => {
  it('moves toward target without overshooting', () => {
    expect(driftCalm(40, 80, 10)).toBeGreaterThan(40);
    expect(driftCalm(40, 80, 10000)).toBe(80);
    expect(driftCalm(95, 60, 10000)).toBe(60);
    expect(driftCalm(50, 50, 5)).toBe(50);
  });
});
