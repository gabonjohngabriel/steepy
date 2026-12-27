export type DayCycleMode = 'auto' | 'realtime';

export type DayCyclePhase =
  | 'dawn'
  | 'morning'
  | 'afternoon'
  | 'sunset'
  | 'twilight'
  | 'night';

export const DEFAULT_DAY_CYCLE_DURATION_SEC = 360;

export interface DayNightSample {
  hour: number;
  phase: DayCyclePhase;
  phaseLabel: string;
  isNightLike: boolean;
  nightFactor: number;
  skyHex: number;
  sunColorHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  fillColorHex: number;
  sunIntensity: number;
  hemiIntensity: number;
  fillIntensity: number;
  fogDensity: number;
  lanternGlow: number;
  starOpacity: number;
  fireflyOpacity: number;
  celestialPos: { x: number; y: number; z: number };
  sunDiscPos: { x: number; y: number; z: number; visible: boolean; opacity: number };
  moonDiscPos: { x: number; y: number; z: number; visible: boolean; opacity: number };
}

interface CycleKeyframe {
  hour: number;
  skyHex: number;
  sunColorHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  fillColorHex: number;
  sunIntensity: number;
  hemiIntensity: number;
  fillIntensity: number;
  fogDensity: number;
  nightFactor: number;
  lanternGlow: number;
  starOpacity: number;
  fireflyOpacity: number;
}

const STARRY_NIGHT_VALUES = {
  skyHex: 0x1b203d,
  sunColorHex: 0x8ea9e6,
  hemiSkyHex: 0x50629e,
  hemiGroundHex: 0x1f1c2e,
  fillColorHex: 0x6c7db5,
  sunIntensity: 0.57,
  hemiIntensity: 0.74,
  fillIntensity: 0.27,
  fogDensity: 0.023,
  nightFactor: 1.0,
  lanternGlow: 1.0,
  starOpacity: 0.92,
  fireflyOpacity: 0.9,
} as const;

const KEYFRAMES: readonly CycleKeyframe[] = [
  { hour: 0.0, ...STARRY_NIGHT_VALUES },
  {
    hour: 5.2,
    skyHex: 0x3b4372,
    sunColorHex: 0xaab4e0,
    hemiSkyHex: 0x7078b0,
    hemiGroundHex: 0x343248,
    fillColorHex: 0x8e92bd,
    sunIntensity: 0.76,
    hemiIntensity: 0.85,
    fillIntensity: 0.31,
    fogDensity: 0.021,
    nightFactor: 0.72,
    lanternGlow: 0.78,
    starOpacity: 0.55,
    fireflyOpacity: 0.68,
  },
  {
    hour: 6.5,
    skyHex: 0xf4b99d,
    sunColorHex: 0xffd0a1,
    hemiSkyHex: 0xffdfc8,
    hemiGroundHex: 0x768566,
    fillColorHex: 0xf7cbb0,
    sunIntensity: 1.18,
    hemiIntensity: 1.06,
    fillIntensity: 0.4,
    fogDensity: 0.0175,
    nightFactor: 0.25,
    lanternGlow: 0.35,
    starOpacity: 0.08,
    fireflyOpacity: 0.35,
  },
  {
    hour: 9.5,
    skyHex: 0xdbeec9,
    sunColorHex: 0xfff4d9,
    hemiSkyHex: 0xfff9ea,
    hemiGroundHex: 0x7c9c6b,
    fillColorHex: 0xffdfc2,
    sunIntensity: 1.45,
    hemiIntensity: 1.18,
    fillIntensity: 0.45,
    fogDensity: 0.015,
    nightFactor: 0.0,
    lanternGlow: 0.0,
    starOpacity: 0.0,
    fireflyOpacity: 0.12,
  },
  {
    hour: 14.0,
    skyHex: 0xd2ebd2,
    sunColorHex: 0xfff7e2,
    hemiSkyHex: 0xfffaf0,
    hemiGroundHex: 0x7c9c6b,
    fillColorHex: 0xffe4c8,
    sunIntensity: 1.48,
    hemiIntensity: 1.18,
    fillIntensity: 0.45,
    fogDensity: 0.015,
    nightFactor: 0.0,
    lanternGlow: 0.0,
    starOpacity: 0.0,
    fireflyOpacity: 0.12,
  },
  {
    hour: 17.5,
    skyHex: 0xe89c78,
    sunColorHex: 0xffb06e,
    hemiSkyHex: 0xf2b994,
    hemiGroundHex: 0x6b604e,
    fillColorHex: 0xf0ad84,
    sunIntensity: 1.16,
    hemiIntensity: 0.98,
    fillIntensity: 0.38,
    fogDensity: 0.018,
    nightFactor: 0.45,
    lanternGlow: 0.55,
    starOpacity: 0.12,
    fireflyOpacity: 0.55,
  },
  {
    hour: 19.5,
    skyHex: 0x3d3a68,
    sunColorHex: 0x9ca4df,
    hemiSkyHex: 0x6f73b0,
    hemiGroundHex: 0x2f2942,
    fillColorHex: 0x7e80b8,
    sunIntensity: 0.72,
    hemiIntensity: 0.8,
    fillIntensity: 0.3,
    fogDensity: 0.0215,
    nightFactor: 0.85,
    lanternGlow: 0.9,
    starOpacity: 0.65,
    fireflyOpacity: 0.88,
  },
  { hour: 21.5, ...STARRY_NIGHT_VALUES },
];

const PHASE_LABELS: Record<DayCyclePhase, string> = {
  dawn: 'Dawn',
  morning: 'Morning',
  afternoon: 'Afternoon',
  sunset: 'Golden Hour',
  twilight: 'Twilight',
  night: 'Starry Night',
};

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHexColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;

  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;

  const r = Math.min(255, Math.max(0, Math.round(lerp(ar, br, t))));
  const g = Math.min(255, Math.max(0, Math.round(lerp(ag, bg, t))));
  const bl = Math.min(255, Math.max(0, Math.round(lerp(ab, bb, t))));

  return (r << 16) | (g << 8) | bl;
}

function smoothRange(value: number, edge0: number, edge1: number): number {
  if (edge1 === edge0) return value >= edge1 ? 1 : 0;
  return smoothstep((value - edge0) / (edge1 - edge0));
}

function getPhase(hour: number): DayCyclePhase {
  if (hour >= 5.0 && hour < 7.5) return 'dawn';
  if (hour >= 7.5 && hour < 12.0) return 'morning';
  if (hour >= 12.0 && hour < 16.5) return 'afternoon';
  if (hour >= 16.5 && hour < 18.75) return 'sunset';
  if (hour >= 18.75 && hour < 21.0) return 'twilight';
  return 'night';
}

function findKeyframePair(hour: number): {
  a: CycleKeyframe;
  b: CycleKeyframe;
  t: number;
} {
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    const a = KEYFRAMES[i];
    const b = KEYFRAMES[i + 1];
    if (hour >= a.hour && hour <= b.hour) {
      const span = b.hour - a.hour;
      const rawT = span > 0 ? (hour - a.hour) / span : 0;
      return { a, b, t: smoothstep(rawT) };
    }
  }

  // Wrap-around interval from last keyframe (21.5) across midnight to first (0.0)
  const a = KEYFRAMES[KEYFRAMES.length - 1];
  const b = KEYFRAMES[0];
  const span = 24 - a.hour + b.hour;
  const elapsed = hour >= a.hour ? hour - a.hour : 24 - a.hour + hour;
  const rawT = span > 0 ? elapsed / span : 0;
  return { a, b, t: smoothstep(rawT) };
}

function computeSunArc(hour: number): { x: number; y: number; z: number } {
  const t = clamp01((hour - 6) / 12);
  const arc = Math.sin(t * Math.PI);
  return {
    x: -13 + 26 * t,
    y: 10.5 + arc * 7.5,
    z: 9 + arc * 3,
  };
}

function computeMoonArc(hour: number): { x: number; y: number; z: number } {
  const nightHours = hour >= 18 ? hour - 18 : hour + 6;
  const t = clamp01(nightHours / 12);
  const arc = Math.sin(t * Math.PI);
  return {
    x: -10 + 20 * t,
    y: 12.5 + arc * 5.5,
    z: 10 + arc * 2,
  };
}

function computeCelestialPos(hour: number): { x: number; y: number; z: number } {
  const sunPos = computeSunArc(hour);
  const moonPos = computeMoonArc(hour);

  // Smoothly blend across dawn (5.75..6.25) and dusk (17.75..18.25) to avoid shadow snaps
  let sunWeight: number;
  if (hour >= 6.25 && hour <= 17.75) {
    sunWeight = 1;
  } else if (hour > 5.75 && hour < 6.25) {
    sunWeight = smoothRange(hour, 5.75, 6.25);
  } else if (hour > 17.75 && hour < 18.25) {
    sunWeight = 1 - smoothRange(hour, 17.75, 18.25);
  } else {
    sunWeight = 0;
  }

  return {
    x: lerp(moonPos.x, sunPos.x, sunWeight),
    y: lerp(moonPos.y, sunPos.y, sunWeight),
    z: lerp(moonPos.z, sunPos.z, sunWeight),
  };
}

function computeSunDisc(hour: number): {
  x: number;
  y: number;
  z: number;
  visible: boolean;
  opacity: number;
} {
  const start = 5.25;
  const end = 18.75;
  if (hour <= start || hour >= end) {
    return { x: -15.5, y: 6.5, z: -18.5, visible: false, opacity: 0 };
  }

  const t = clamp01((hour - start) / (end - start));
  const fadeIn = smoothRange(hour, start, 6.6);
  const fadeOut = 1 - smoothRange(hour, 17.3, end);
  const opacity = clamp01(Math.min(fadeIn, fadeOut));

  return {
    x: -15.5 + 31 * t,
    y: 6.5 + Math.sin(t * Math.PI) * 9.8,
    z: -18.5,
    visible: opacity > 0.01,
    opacity,
  };
}

function computeMoonDisc(hour: number): {
  x: number;
  y: number;
  z: number;
  visible: boolean;
  opacity: number;
} {
  const start = 17.75;
  const end = 6.25;
  const span = 24 - start + end; // 12.5 hours
  const inNightWindow = hour >= start || hour <= end;
  if (!inNightWindow) {
    return { x: -14, y: 7.5, z: -18.8, visible: false, opacity: 0 };
  }

  const moonHours = hour >= start ? hour - start : 24 - start + hour;
  const t = clamp01(moonHours / span);
  const fadeIn = smoothRange(moonHours, 0, 1.6);
  const fadeOut = 1 - smoothRange(moonHours, span - 1.4, span);
  const opacity = clamp01(Math.min(fadeIn, fadeOut));

  return {
    x: -14 + 28 * t,
    y: 7.5 + Math.sin(t * Math.PI) * 8.6,
    z: -18.8,
    visible: opacity > 0.01,
    opacity,
  };
}

export function normalizeCycleHour(hour: number): number {
  if (!Number.isFinite(hour)) return 0;
  const wrapped = ((hour % 24) + 24) % 24;
  return wrapped >= 24 ? 0 : wrapped;
}

export function getRealtimeHour(now: Date = new Date()): number {
  const raw =
    now.getHours() +
    now.getMinutes() / 60 +
    now.getSeconds() / 3600 +
    now.getMilliseconds() / 3_600_000;
  return normalizeCycleHour(raw);
}

export function getInitialCycleHour(now?: Date): number {
  return getRealtimeHour(now);
}

export function advanceCycleHour(
  currentHour: number,
  dtSec: number,
  durationSec: number = DEFAULT_DAY_CYCLE_DURATION_SEC
): number {
  const base = normalizeCycleHour(currentHour);
  if (!Number.isFinite(dtSec) || dtSec <= 0) return base;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return base;
  return normalizeCycleHour(base + (dtSec / durationSec) * 24);
}

export function formatCycleClock(hour: number): string {
  const normalized = normalizeCycleHour(hour);
  const totalMinutes = Math.round(normalized * 60) % (24 * 60);
  const h24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const period = h24 < 12 ? 'AM' : 'PM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function sampleDayNightLighting(hour: number): DayNightSample {
  const normalized = normalizeCycleHour(hour);
  const { a, b, t } = findKeyframePair(normalized);
  const phase = getPhase(normalized);
  const nightFactor = clamp01(lerp(a.nightFactor, b.nightFactor, t));

  return {
    hour: normalized,
    phase,
    phaseLabel: PHASE_LABELS[phase],
    isNightLike: nightFactor >= 0.6,
    nightFactor,
    skyHex: lerpHexColor(a.skyHex, b.skyHex, t),
    sunColorHex: lerpHexColor(a.sunColorHex, b.sunColorHex, t),
    hemiSkyHex: lerpHexColor(a.hemiSkyHex, b.hemiSkyHex, t),
    hemiGroundHex: lerpHexColor(a.hemiGroundHex, b.hemiGroundHex, t),
    fillColorHex: lerpHexColor(a.fillColorHex, b.fillColorHex, t),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, t),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, t),
    fillIntensity: lerp(a.fillIntensity, b.fillIntensity, t),
    fogDensity: lerp(a.fogDensity, b.fogDensity, t),
    lanternGlow: clamp01(lerp(a.lanternGlow, b.lanternGlow, t)),
    starOpacity: clamp01(lerp(a.starOpacity, b.starOpacity, t)),
    fireflyOpacity: clamp01(lerp(a.fireflyOpacity, b.fireflyOpacity, t)),
    celestialPos: computeCelestialPos(normalized),
    sunDiscPos: computeSunDisc(normalized),
    moonDiscPos: computeMoonDisc(normalized),
  };
}
