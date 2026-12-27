import type { ClinicalLanguage, HealthTrackerId } from '../../types';

export const CLINICAL_DISCLAIMER: Record<ClinicalLanguage, string> = {
  en: 'FOR LICENSED HEALTHCARE PROFESSIONAL ANALYSIS & CLINICAL REFERENCE ONLY — Patient-Generated Summary; Not a Standalone Personal Self-Diagnosis or Prescription.',
  taglish:
    'PARA SA LISENSYADONG DOKTOR O HEALTHCARE PROFESSIONAL LAMANG — Patient Self-Monitoring Summary; Hindi pang-personal na self-diagnosis.',
};

export const DEFAULT_ENABLED_HEALTH_TRACKERS: readonly HealthTrackerId[] = [
  'bp',
  'glucose',
  'weight',
  'medications',
  'sleep',
  'cycle',
];

export const CHECKIN_REWARD_BEANS = 15;
export const VITAL_REWARD_CALM = 6;
export const MED_REWARD_CALM = 4;

export const DEFAULT_RECOVERY_MILESTONE_LABELS: readonly string[] = [
  'Got out of bed & drank water',
  '5-minute gentle stretch or walk',
  'Ate a warm, nourishing meal',
  'Took a guilt-free rest break',
];
