import type { RecoveryComfortLevel, RecoveryDifficultyTag } from '../../types';

export type HealthHubTab = 'today' | 'visit';
export type VitalMetricId = 'bp' | 'glucose' | 'weight';

export const COMFORT_OPTIONS: readonly {
  id: RecoveryComfortLevel;
  label: string;
  emoji: string;
  bg: string;
}[] = [
  { id: 'rested', label: 'Rested', emoji: '☀️', bg: '#DCF0E0' },
  { id: 'steady', label: 'Steady', emoji: '🌤️', bg: '#FFF1B8' },
  { id: 'low_energy', label: 'Low Energy', emoji: '🌙', bg: '#DCE3F9' },
  { id: 'sore', label: 'Sore / Tough', emoji: '🫂', bg: '#FBE4D8' },
];

export const DIFFICULTY_TAGS: readonly {
  id: RecoveryDifficultyTag;
  label: string;
}[] = [
  { id: 'fatigue', label: 'Fatigue' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'brain_fog', label: 'Brain fog' },
  { id: 'mobility', label: 'Mobility' },
  { id: 'stress', label: 'Stress' },
  { id: 'pain', label: 'Pain' },
];

export const METRIC_META: Record<
  VitalMetricId,
  {
    label: string;
    unit: string;
    refLabel: string;
    refMin: number;
    refMax: number;
    yDomain: [number, number];
  }
> = {
  bp: {
    label: 'Blood Pressure',
    unit: 'mm Hg',
    refLabel: 'Normal target < 120/80',
    refMin: 70,
    refMax: 120,
    yDomain: [55, 195],
  },
  glucose: {
    label: 'Blood Glucose',
    unit: 'mg/dL',
    refLabel: 'Fasting target 70–100',
    refMin: 70,
    refMax: 100,
    yDomain: [55, 240],
  },
  weight: {
    label: 'Weight',
    unit: 'kg',
    refLabel: 'Gentle 7-day trend',
    refMin: 0,
    refMax: 0,
    yDomain: [40, 110],
  },
};
