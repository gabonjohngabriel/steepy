import type {
  WearableDailyReading,
  WearableProviderId,
  WearableSummary,
} from '../types/clinical';

export interface WearableProviderMeta {
  id: WearableProviderId;
  name: string;
  shortName: string;
  tagline: string;
  accentHex: string;
  badgeBg: string;
  apiNote: string;
}

export const WEARABLE_PROVIDERS: readonly WearableProviderMeta[] = [
  {
    id: 'garmin',
    name: 'Garmin',
    shortName: 'Garmin',
    tagline: 'Steps, sleep & resting HR',
    accentHex: '#2B6FA3',
    badgeBg: '#DCEBFA',
    apiNote: 'Simulated feed · Wearable API-ready adapter',
  },
  {
    id: 'apple_health',
    name: 'Apple Health',
    shortName: 'Apple Health',
    tagline: 'iPhone & Watch daily rings',
    accentHex: '#C95A6F',
    badgeBg: '#FDE4E9',
    apiNote: 'Simulated feed · Wearable API-ready adapter',
  },
  {
    id: 'health_connect',
    name: 'Health Connect',
    shortName: 'Health Connect',
    tagline: 'Android unified wellness sync',
    accentHex: '#3B8249',
    badgeBg: '#DFF2E3',
    apiNote: 'Simulated feed · Wearable API-ready adapter',
  },
] as const;

export function getWearableProviderMeta(
  id: WearableProviderId
): WearableProviderMeta {
  return (
    WEARABLE_PROVIDERS.find((p) => p.id === id) ?? WEARABLE_PROVIDERS[0]
  );
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export type WearableSimPreset = 'balanced' | 'rested' | 'low_sleep';

const PRESET_PROFILES: Record<
  WearableSimPreset,
  { steps: number[]; sleep: number[]; restingHr: number[] }
> = {
  balanced: {
    steps: [5420, 6810, 4950, 7340, 6120, 8180, 6480],
    sleep: [6.8, 7.2, 6.4, 7.5, 6.9, 7.8, 7.1],
    restingHr: [66, 65, 68, 64, 65, 63, 64],
  },
  rested: {
    steps: [6900, 7850, 8120, 7450, 8640, 9120, 8350],
    sleep: [7.6, 7.9, 7.5, 8.1, 7.8, 8.2, 7.9],
    restingHr: [62, 61, 61, 60, 60, 59, 60],
  },
  low_sleep: {
    steps: [4100, 3650, 3280, 4420, 3190, 2940, 3380],
    sleep: [5.9, 5.4, 5.1, 5.6, 4.9, 5.2, 5.0],
    restingHr: [72, 73, 75, 72, 76, 74, 75],
  },
};

const PROVIDER_OFFSET: Record<WearableProviderId, { steps: number; sleep: number }> = {
  garmin: { steps: 140, sleep: 0.1 },
  apple_health: { steps: 0, sleep: 0 },
  health_connect: { steps: -90, sleep: -0.1 },
};

/**
 * Generates 7 deterministic simulated daily Steps + Sleep readings for the chosen
 * wearable provider (Garmin, Apple Health, or Health Connect).
 */
export function generateSimulatedWearableWeek(
  provider: WearableProviderId,
  anchorDate: Date = new Date(),
  preset: WearableSimPreset = 'balanced'
): WearableDailyReading[] {
  const profile = PRESET_PROFILES[preset];
  const offset = PROVIDER_OFFSET[provider];
  const syncedAt = anchorDate.toISOString();
  const readings: WearableDailyReading[] = [];

  for (let i = 6; i >= 0; i--) {
    const day = new Date(anchorDate);
    day.setDate(anchorDate.getDate() - i);
    const idx = 6 - i;
    const steps = Math.max(1200, profile.steps[idx] + offset.steps);
    const sleepHours = Number(
      Math.max(3.5, Math.min(10.5, profile.sleep[idx] + offset.sleep)).toFixed(1)
    );
    const deepSleepHours = Number(Math.max(0.6, sleepHours * 0.22).toFixed(1));

    readings.push({
      dateKey: toLocalDateKey(day),
      provider,
      steps,
      stepGoal: 8000,
      sleepHours,
      deepSleepHours,
      restingHr: profile.restingHr[idx],
      syncedAt,
      simulated: true,
    });
  }

  return readings;
}

export function computeWearableSummary(
  readings: readonly WearableDailyReading[],
  provider: WearableProviderId,
  todayKey: string
): WearableSummary {
  const sorted = [...readings].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const recent = sorted.slice(-7);
  const today = sorted.find((r) => r.dateKey === todayKey) ?? recent[recent.length - 1] ?? null;

  if (recent.length === 0) {
    return {
      provider,
      today: null,
      avgSteps7d: 0,
      avgSleepHours7d: 0,
      avgRestingHr7d: 0,
      daysCount: 0,
      lastSyncedAt: null,
    };
  }

  const avgSteps7d = Math.round(
    recent.reduce((sum, r) => sum + r.steps, 0) / recent.length
  );
  const avgSleepHours7d = Number(
    (recent.reduce((sum, r) => sum + r.sleepHours, 0) / recent.length).toFixed(1)
  );
  const avgRestingHr7d = Math.round(
    recent.reduce((sum, r) => sum + r.restingHr, 0) / recent.length
  );
  const lastSyncedAt = recent[recent.length - 1]?.syncedAt ?? null;

  return {
    provider,
    today,
    avgSteps7d,
    avgSleepHours7d,
    avgRestingHr7d,
    daysCount: recent.length,
    lastSyncedAt,
  };
}
