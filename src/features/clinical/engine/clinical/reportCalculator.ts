import type {
  ClinicalAttentionFlag,
  ClinicalLanguage,
  ClinicalReportSummary,
  ClinicalVitalLog,
  MedicationLog,
} from '../../types';
import type {
  BreathingSession,
  BurnoutSnapshot,
  CalendarEvent,
  DailyCheckIn,
  GratitudeNote,
  SleepCheckIn,
  SleepSettings,
} from '@/features/wellness/types';
import { computeBurnoutSnapshot } from '@/features/wellness/engine';
import type { QuizStat } from '@/features/study/engine';
import { CLINICAL_DISCLAIMER } from './constants';
import { addDays, classifyBloodPressure, computeBmi, isFinitePositive, round1, sleepBucketToHours, summarizeBp, summarizeGlucose, toLocalDateKey } from './classifiers';

export interface ClinicalEngineInput {
  language?: ClinicalLanguage;
  vitals?: readonly ClinicalVitalLog[];
  medicationLogs?: readonly MedicationLog[];
  sleepCheckIns?: readonly SleepCheckIn[];
  dailyCheckIns?: readonly DailyCheckIn[];
  sleepSettings?: SleepSettings;
  burnout?: BurnoutSnapshot | null;
  calendarEvents?: readonly CalendarEvent[];
  breathingSessions?: readonly BreathingSession[];
  gratitudeNotes?: readonly GratitudeNote[];
  totalCupsServed?: number;
  quizStats?: Record<string, QuizStat>;
  now?: Date;
}

/**
 * Pure 7-day PGD clinical summary aggregator.
 * Always produces finite values or nulls (never NaN), even with completely empty inputs.
 */
export function computeClinicalReport(
  input: ClinicalEngineInput = {}
): ClinicalReportSummary {
  const language: ClinicalLanguage = input.language === 'taglish' ? 'taglish' : 'en';
  const now = input.now ?? new Date();
  const periodEndKey = toLocalDateKey(now);
  const periodStartKey = toLocalDateKey(addDays(now, -6));
  const sevenDaysAgoMs =
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0).getTime();
  const endOfTodayMs =
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0).getTime();

  const inPeriodKey = (dateKey: string): boolean =>
    dateKey >= periodStartKey && dateKey <= periodEndKey;

  const allVitals = input.vitals ?? [];
  const periodVitals = allVitals.filter((v) => inPeriodKey(v.dateKey));

  // Blood pressure
  const bpValidPeriod = periodVitals.filter(
    (v) => isFinitePositive(v.systolic) && isFinitePositive(v.diastolic)
  );
  const bpAmMean = summarizeBp(bpValidPeriod.filter((v) => v.slot === 'am'));
  const bpPmMean = summarizeBp(bpValidPeriod.filter((v) => v.slot === 'pm'));
  const bpOverallMean = summarizeBp(bpValidPeriod);
  const bpControlledCount = bpValidPeriod.filter(
    (v) => (v.systolic as number) < 130 && (v.diastolic as number) < 80
  ).length;
  const bpControlPercent =
    bpValidPeriod.length > 0
      ? Math.round((bpControlledCount / bpValidPeriod.length) * 100)
      : null;

  // Glucose by context
  const glucoseFastingMean = summarizeGlucose(periodVitals, 'fasting');
  const glucosePostMealMean = summarizeGlucose(periodVitals, 'post_meal');
  const glucoseRandomMean = summarizeGlucose(periodVitals, 'random');

  // Anthropometrics (latest valid weight/height; falls back to overall history if missing in window)
  const sortNewestFirst = (list: readonly ClinicalVitalLog[]) =>
    [...list].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const sortedPeriod = sortNewestFirst(periodVitals);
  const sortedAll = sortNewestFirst(allVitals);
  const latestWeightEntry =
    sortedPeriod.find((v) => isFinitePositive(v.weightKg)) ??
    sortedAll.find((v) => isFinitePositive(v.weightKg));
  const latestHeightEntry =
    sortedPeriod.find((v) => isFinitePositive(v.heightCm)) ??
    sortedAll.find((v) => isFinitePositive(v.heightCm));

  const latestWeightKg = latestWeightEntry
    ? round1(latestWeightEntry.weightKg as number)
    : null;
  const latestHeightCm = latestHeightEntry
    ? round1(latestHeightEntry.heightCm as number)
    : null;
  const bmi = computeBmi(latestWeightKg ?? undefined, latestHeightCm ?? undefined);

  // Medication adherence (7-day)
  const periodMeds = (input.medicationLogs ?? []).filter((m) =>
    inPeriodKey(m.dateKey)
  );
  const medsScheduledCount = periodMeds.length;
  const medsTakenCount = periodMeds.filter((m) => m.taken).length;
  const medAdherencePercent =
    medsScheduledCount > 0
      ? Math.round((medsTakenCount / medsScheduledCount) * 100)
      : null;

  // Sleep metrics (7-day)
  const periodSleep = (input.sleepCheckIns ?? []).filter((s) =>
    inPeriodKey(s.dateKey)
  );
  const periodDailyCheckIns = (input.dailyCheckIns ?? []).filter((d) =>
    inPeriodKey(d.dateKey)
  );

  const sleepHourSamples: number[] = [];
  let lowSleepNights = 0;
  let tiredNights = 0;
  let curfewAlignedNights = 0;
  const sleepDaysSeen = new Set<string>();

  for (const s of periodSleep) {
    sleepDaysSeen.add(s.dateKey);
    if (s.quality === 'tired') tiredNights += 1;
    const h = sleepBucketToHours(s.hoursBucket);
    if (h !== null) {
      sleepHourSamples.push(h);
      if (h < 6) lowSleepNights += 1;
      if (h >= 6) curfewAlignedNights += 1;
    } else if (s.quality !== 'tired') {
      curfewAlignedNights += 1;
    }
  }

  for (const d of periodDailyCheckIns) {
    if (sleepDaysSeen.has(d.dateKey)) continue;
    sleepDaysSeen.add(d.dateKey);
    if (isFinitePositive(d.sleepHours)) {
      sleepHourSamples.push(d.sleepHours);
      if (d.sleepHours < 6) lowSleepNights += 1;
      if (d.sleepHours >= 6) curfewAlignedNights += 1;
    }
  }

  const sleepDaysLogged = sleepDaysSeen.size;
  const sleepMeanHours =
    sleepHourSamples.length > 0
      ? round1(
          sleepHourSamples.reduce((sum, h) => sum + h, 0) / sleepHourSamples.length
        )
      : null;

  const curfewEnabled = input.sleepSettings?.curfewEnabled ?? false;
  const sleepCurfewAdherencePercent =
    sleepDaysLogged === 0
      ? null
      : curfewEnabled
        ? Math.round((curfewAlignedNights / sleepDaysLogged) * 100)
        : 0;

  // Breathwork sessions (7-day)
  const periodBreathwork = (input.breathingSessions ?? []).filter((b) => {
    const ts = new Date(b.timestamp).getTime();
    return Number.isFinite(ts) && ts >= sevenDaysAgoMs && ts <= endOfTodayMs;
  });
  const breathworkSessionsCount = periodBreathwork.length;
  const breathworkTotalSeconds = periodBreathwork.reduce(
    (sum, b) => sum + (Number.isFinite(b.durationSec) ? Math.max(0, b.durationSec) : 0),
    0
  );
  const breathworkTotalMinutes = round1(breathworkTotalSeconds / 60);

  // Burnout snapshot (use supplied snapshot or compute from raw schedule/recovery inputs)
  const burnout =
    input.burnout ??
    computeBurnoutSnapshot({
      events: input.calendarEvents ?? [],
      breathingSessions: input.breathingSessions ?? [],
      gratitudeNotes: input.gratitudeNotes ?? [],
      totalCupsServed: input.totalCupsServed ?? 0,
      calibration: null,
      now,
    });
  const burnoutScore = Number.isFinite(burnout.score) ? burnout.score : 0;
  const burnoutZone = burnout.zone || 'Steady';
  const burnoutDrivers = burnout.drivers
    .filter((d) => d.id !== 'steady-pace')
    .slice(0, 3)
    .map((d) => d.label);

  // Quiz recall stats (overall available Leitner stats)
  const statValues = Object.values(input.quizStats ?? {});
  const quizAttemptsCount = statValues.reduce(
    (sum, s) => sum + Math.max(0, Number.isFinite(s.seen) ? s.seen : 0),
    0
  );
  const quizWrongCount = statValues.reduce(
    (sum, s) => sum + Math.max(0, Number.isFinite(s.wrong) ? s.wrong : 0),
    0
  );
  const quizAccuracyPercent =
    quizAttemptsCount > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((quizAttemptsCount - quizWrongCount) / quizAttemptsCount) * 100
            )
          )
        )
      : null;

  // Non-diagnostic clinical attention flags
  const flags: ClinicalAttentionFlag[] = [];
  const isTaglish = language === 'taglish';

  const crisisBp = bpValidPeriod.find(
    (v) =>
      classifyBloodPressure(v.systolic as number, v.diastolic as number) === 'crisis'
  );
  if (crisisBp) {
    flags.push({
      id: 'urgent-bp-crisis',
      severity: 'urgent',
      title: isTaglish
        ? 'Urgent Care Alert: Napakataas na Blood Pressure'
        : 'Urgent Care Alert: Hypertensive Crisis-Range Reading',
      detail: isTaglish
        ? `May naitalang ${crisisBp.systolic}/${crisisBp.diastolic} mm Hg. Magpahinga nang 5 minuto, ulitin ang pagsukat, at agad makipag-ugnayan sa lisensyadong doktor o emergency care.`
        : `A reading of ${crisisBp.systolic}/${crisisBp.diastolic} mm Hg (≥180/120) was logged. Rest for 5 minutes, recheck, and seek prompt evaluation from a licensed healthcare professional.`,
      citationPmid: '34855154',
    });
  }

  const lowGlucose = periodVitals.find(
    (v) => isFinitePositive(v.glucoseMgDl) && (v.glucoseMgDl as number) < 70
  );
  if (lowGlucose) {
    flags.push({
      id: 'urgent-glucose-low',
      severity: 'urgent',
      title: isTaglish
        ? 'Urgent Care Alert: Mababang Blood Glucose'
        : 'Urgent Care Alert: Low Blood Glucose Reading',
      detail: isTaglish
        ? `May naitalang ${lowGlucose.glucoseMgDl} mg/dL (<70 mg/dL). Kumonsulta agad sa doktor o emergency care lalo na kung may pagkahilo o panghihina.`
        : `A glucose reading of ${lowGlucose.glucoseMgDl} mg/dL (<70 mg/dL) was logged. Confirm promptly and follow your clinician’s care plan or seek urgent guidance.`,
    });
  }

  if (
    bpOverallMean &&
    (bpOverallMean.systolic >= 130 || bpOverallMean.diastolic >= 80)
  ) {
    flags.push({
      id: 'attention-bp-mean',
      severity: 'attention',
      title: isTaglish
        ? 'Elevated 7-Araw Average Blood Pressure'
        : 'Elevated 7-Day Mean Blood Pressure',
      detail: isTaglish
        ? `7-araw average ay ${bpOverallMean.systolic}/${bpOverallMean.diastolic} mm Hg (${bpOverallMean.count} readings). Ipakita sa doktor para sa individualized e-Consulta review.`
        : `7-day mean is ${bpOverallMean.systolic}/${bpOverallMean.diastolic} mm Hg across ${bpOverallMean.count} readings (≥130/80). Share with your clinician during teleconsult review.`,
      citationPmid: '43084300',
    });
  }

  if (
    (glucoseFastingMean && glucoseFastingMean.band === 'diabetes_range') ||
    (glucosePostMealMean && glucosePostMealMean.band === 'diabetes_range') ||
    (glucoseRandomMean && glucoseRandomMean.band === 'diabetes_range')
  ) {
    flags.push({
      id: 'attention-glucose-high',
      severity: 'attention',
      title: isTaglish
        ? 'Mataas na 7-Araw Glucose Average'
        : 'Elevated 7-Day Glucose Mean',
      detail: isTaglish
        ? 'May glucose average na nasa mataas na reference range. Mainam itong talakayin sa susunod na check-up.'
        : 'One or more 7-day glucose context averages fall above standard ADA target ranges; review with a licensed clinician.',
      citationPmid: '35142627',
    });
  }

  if (lowSleepNights >= 3 || tiredNights >= 3) {
    flags.push({
      id: 'attention-sleep-debt',
      severity: 'attention',
      title: isTaglish
        ? 'Paulit-ulit na Kakulangan sa Tulog'
        : 'Sustained Sleep Debt Pattern',
      detail: isTaglish
        ? `${Math.max(lowSleepNights, tiredNights)} gabi ang may kulang sa 6 oras na tulog o pakiramdam na pagod sa nakaraang 7 araw.`
        : `${Math.max(lowSleepNights, tiredNights)} nights showed <6h sleep or feeling tired in the past 7 days.`,
    });
  }

  if (burnoutScore >= 70) {
    flags.push({
      id: 'attention-burnout-high',
      severity: 'attention',
      title: isTaglish
        ? 'Mataas na Burnout Load'
        : 'Elevated Schedule Burnout Load',
      detail: isTaglish
        ? `Burnout score ay ${burnoutScore}/100 (${burnoutZone}). Makakatulong ang maikling breathing breaks at mas magaan na wind-down.`
        : `Burnout load reached ${burnoutScore}/100 (${burnoutZone}). Consider micro-breaks and protective sleep boundaries.`,
    });
  }

  if (medAdherencePercent !== null && medAdherencePercent < 80) {
    flags.push({
      id: 'attention-med-adherence',
      severity: 'attention',
      title: isTaglish
        ? 'Mababang Medication Adherence (<80%)'
        : 'Medication Adherence Below 80%',
      detail: isTaglish
        ? `${medsTakenCount}/${medsScheduledCount} (${medAdherencePercent}%) ang nainom sa nakaraang 7 araw. Pag-usapan sa doktor kung may side effects o hirap sa schedule.`
        : `${medsTakenCount}/${medsScheduledCount} doses (${medAdherencePercent}%) marked taken over 7 days. Discuss timing barriers or side effects with your clinician.`,
      citationPmid: '35612886',
    });
  }

  if (flags.length === 0) {
    flags.push({
      id: 'info-steady-summary',
      severity: 'info',
      title: isTaglish
        ? 'Maayos na 7-Araw Self-Monitoring Summary'
        : 'Steady 7-Day Self-Monitoring Baseline',
      detail:
        periodVitals.length === 0
          ? isTaglish
            ? 'Wala pang vital readings ngayong linggo. Mag-log ng AM/PM BP o glucose bago ang e-Consulta.'
            : 'No vital readings recorded in this window yet. Log AM/PM BP or glucose ahead of your visit.'
          : isTaglish
            ? 'Walang urgent flags sa nakaraang 7 araw. Dalhin pa rin ang summary sa lisensyadong doktor.'
            : 'No urgent flags detected in the past 7 days. Continue sharing structured logs with your licensed clinician.',
      citationPmid: '35142627',
    });
  }

  return {
    language,
    generatedAt: now.toISOString(),
    periodStartKey,
    periodEndKey,
    disclaimer: CLINICAL_DISCLAIMER[language],
    totalVitalsCount: periodVitals.length,
    bpAmMean,
    bpPmMean,
    bpOverallMean,
    bpControlPercent,
    glucoseFastingMean,
    glucosePostMealMean,
    glucoseRandomMean,
    latestWeightKg,
    latestHeightCm,
    bmi,
    medAdherencePercent,
    medsTakenCount,
    medsScheduledCount,
    sleepMeanHours,
    sleepCurfewAdherencePercent,
    sleepDaysLogged,
    burnoutScore,
    burnoutZone,
    burnoutDrivers,
    breathworkSessionsCount,
    breathworkTotalMinutes,
    quizAttemptsCount,
    quizAccuracyPercent,
    flags,
  };
}
