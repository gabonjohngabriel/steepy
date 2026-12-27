import type { BpBand, ClinicalBpMean, ClinicalGlucoseMean, ClinicalVitalLog, GlucoseBand } from '../../types';
import type { DailySleepHoursBucket } from '@/features/wellness/types';

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(base: Date, deltaDays: number): Date {
  return new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + deltaDays,
    base.getHours(),
    base.getMinutes(),
    0,
    0
  );
}

export function isFinitePositive(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Classifies systolic/diastolic blood pressure using AHA/ACC reference bands.
 * Evaluated highest-severity first so crisis readings (e.g. 180/115 or 135/120) always escalate.
 */
export function classifyBloodPressure(systolic: number, diastolic: number): BpBand {
  if (systolic >= 180 || diastolic >= 120) return 'crisis';
  if (systolic >= 140 || diastolic >= 90) return 'stage2';
  if (systolic >= 130 || diastolic >= 80) return 'stage1';
  if (systolic >= 120 && diastolic < 80) return 'elevated';
  return 'normal';
}

/**
 * Classifies blood glucose (mg/dL) using ADA reference bands.
 */
export function classifyGlucose(
  mgDl: number,
  context: 'fasting' | 'post_meal' | 'random' = 'random'
): GlucoseBand {
  if (mgDl < 70) return 'low';
  if (context === 'fasting') {
    if (mgDl < 100) return 'normal';
    if (mgDl <= 125) return 'prediabetes';
    return 'diabetes_range';
  }
  // post_meal and random share standard ADA screening reference ranges
  if (mgDl < 140) return 'normal';
  if (mgDl <= 199) return 'prediabetes';
  return 'diabetes_range';
}

/**
 * Computes BMI rounded to 1 decimal place; returns null for missing, zero, or invalid inputs.
 */
export function computeBmi(weightKg?: number, heightCm?: number): number | null {
  if (!isFinitePositive(weightKg) || !isFinitePositive(heightCm)) return null;
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  if (!Number.isFinite(bmi) || bmi <= 0) return null;
  return round1(bmi);
}

export function summarizeBp(entries: readonly ClinicalVitalLog[]): ClinicalBpMean | null {
  const valid = entries.filter(
    (v) => isFinitePositive(v.systolic) && isFinitePositive(v.diastolic)
  );
  if (valid.length === 0) return null;

  const sysMean = Math.round(
    valid.reduce((sum, v) => sum + (v.systolic as number), 0) / valid.length
  );
  const diaMean = Math.round(
    valid.reduce((sum, v) => sum + (v.diastolic as number), 0) / valid.length
  );
  const pulseValid = valid.filter((v) => isFinitePositive(v.pulse));
  const pulseMean =
    pulseValid.length > 0
      ? Math.round(
          pulseValid.reduce((sum, v) => sum + (v.pulse as number), 0) /
            pulseValid.length
        )
      : undefined;

  return {
    systolic: sysMean,
    diastolic: diaMean,
    ...(pulseMean !== undefined ? { pulse: pulseMean } : {}),
    count: valid.length,
    band: classifyBloodPressure(sysMean, diaMean),
  };
}

export function summarizeGlucose(
  entries: readonly ClinicalVitalLog[],
  context: 'fasting' | 'post_meal' | 'random'
): ClinicalGlucoseMean | null {
  const valid = entries.filter((v) => {
    if (!isFinitePositive(v.glucoseMgDl)) return false;
    const entryCtx = v.glucoseContext ?? 'random';
    return entryCtx === context;
  });
  if (valid.length === 0) return null;

  const meanMgDl = Math.round(
    valid.reduce((sum, v) => sum + (v.glucoseMgDl as number), 0) / valid.length
  );
  return {
    meanMgDl,
    count: valid.length,
    band: classifyGlucose(meanMgDl, context),
  };
}

export function sleepBucketToHours(bucket: DailySleepHoursBucket | undefined): number | null {
  switch (bucket) {
    case '<5h':
      return 4.5;
    case '5-6h':
      return 5.5;
    case '7-8h':
      return 7.5;
    case '8h+':
      return 8.5;
    default:
      return null;
  }
}
