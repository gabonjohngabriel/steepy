export const BREATHING_CALM_THRESHOLD = 40;
const BRIGHT_CALM = 60;
const DRIFT_PER_MINUTE = 0.5;

export type CalmBand = 'bright' | 'dim' | 'low';
export type RewardKind = 'brew' | 'focus_sip' | 'breathing' | 'task_done';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Calm the player drifts toward, from burnout load and open deadlines in the next 48h. */
export function computeCalmTarget(burnoutScore: number, deadlinesSoon: number): number {
  const pressure =
    clamp(burnoutScore, 0, 100) * 0.8 + Math.min(3, Math.max(0, deadlinesSoon)) * 5;
  return clamp(100 - pressure, 10, 100);
}

export function calmBand(calm: number): CalmBand {
  if (calm >= BRIGHT_CALM) return 'bright';
  return calm >= BREATHING_CALM_THRESHOLD ? 'dim' : 'low';
}

/** Multiplies rewards (never subtracts stock). Floors at 0.6. */
export function rewardMultiplier(calm: number): number {
  if (calm >= BRIGHT_CALM) return 1;
  return 0.6 + 0.4 * (clamp(calm, 0, BRIGHT_CALM) / BRIGHT_CALM);
}

export interface RewardOptions {
  minutes?: number;
}

export function computeReward(
  kind: RewardKind,
  calm: number,
  options: RewardOptions = {}
): { beans: number; calmDelta: number } {
  const minutes = clamp(options.minutes ?? 10, 1, 60);
  const table: Record<RewardKind, { beans: number; calmDelta: number }> = {
    brew: { beans: 3, calmDelta: 1 },
    focus_sip: { beans: Math.round(minutes * 0.8), calmDelta: 6 },
    breathing: { beans: 6, calmDelta: 15 },
    task_done: { beans: 5, calmDelta: 3 },
  };
  const base = table[kind];
  return {
    beans: Math.max(1, Math.round(base.beans * rewardMultiplier(calm))),
    calmDelta: base.calmDelta,
  };
}

/** Moves calm toward its target at a gentle rate, without overshooting. */
export function driftCalm(calm: number, target: number, elapsedMinutes: number): number {
  const step = Math.max(0, elapsedMinutes) * DRIFT_PER_MINUTE;
  const diff = target - calm;
  if (Math.abs(diff) <= step) return target;
  return calm + Math.sign(diff) * step;
}
