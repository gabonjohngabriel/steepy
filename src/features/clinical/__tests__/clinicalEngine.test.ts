import { describe, expect, it, beforeEach } from 'vitest';
import {
  CLINICAL_COPY,
  CLINICAL_DISCLAIMER,
  CLINICAL_RESEARCH_CITATIONS,
  DEFAULT_ENABLED_HEALTH_TRACKERS,
  buildJudgeDemoData,
  classifyBloodPressure,
  classifyGlucose,
  computeBmi,
  computeClinicalReport,
  computeDailyHealthPulse,
  evaluateCriticalCareAlert,
  getApothecaryCheckInInsight,
  getMedicationSafetyGuidance,
} from '../engine/clinical';
import {
  getActiveHealthDaysCount,
  migrateSteepState,
  useSteepStore,
} from '@/store/useSteepStore';
import { parseVitalsFromOcrText } from '../engine/vitalsOcr';
import { validateGridPlacement } from '@/features/decor/engine';

const EXPECTED_PMIDS = [
  '35612886',
  '43084300',
  '41496067',
  '35142627',
  '34855154',
  '32347811',
  '30552080',
  '38133907',
  '41328457',
  '41918965',
] as const;

describe('clinicalEngine', () => {
  it('classifies blood pressure across all 5 AHA/ACC bands including isolated crisis values', () => {
    expect(classifyBloodPressure(115, 75)).toBe('normal');
    expect(classifyBloodPressure(125, 78)).toBe('elevated');
    expect(classifyBloodPressure(132, 79)).toBe('stage1');
    expect(classifyBloodPressure(122, 84)).toBe('stage1');
    expect(classifyBloodPressure(145, 85)).toBe('stage2');
    expect(classifyBloodPressure(130, 92)).toBe('stage2');
    expect(classifyBloodPressure(180, 115)).toBe('crisis');
    expect(classifyBloodPressure(135, 120)).toBe('crisis');
  });

  it('classifies glucose across fasting, post_meal, random, and hypoglycemia', () => {
    expect(classifyGlucose(62, 'fasting')).toBe('low');
    expect(classifyGlucose(62, 'random')).toBe('low');

    expect(classifyGlucose(92, 'fasting')).toBe('normal');
    expect(classifyGlucose(100, 'fasting')).toBe('prediabetes');
    expect(classifyGlucose(125, 'fasting')).toBe('prediabetes');
    expect(classifyGlucose(126, 'fasting')).toBe('diabetes_range');

    expect(classifyGlucose(120, 'post_meal')).toBe('normal');
    expect(classifyGlucose(140, 'post_meal')).toBe('prediabetes');
    expect(classifyGlucose(199, 'post_meal')).toBe('prediabetes');
    expect(classifyGlucose(200, 'post_meal')).toBe('diabetes_range');

    expect(classifyGlucose(110, 'random')).toBe('normal');
    expect(classifyGlucose(165, 'random')).toBe('prediabetes');
    expect(classifyGlucose(230, 'random')).toBe('diabetes_range');
  });

  it('computes BMI cleanly and returns null on invalid inputs', () => {
    expect(computeBmi(64.5, 168)).toBe(22.9);
    expect(computeBmi(0, 168)).toBeNull();
    expect(computeBmi(64.5, 0)).toBeNull();
    expect(computeBmi(undefined, 168)).toBeNull();
    expect(computeBmi(Number.NaN, 168)).toBeNull();
  });

  it('produces zero NaN values and valid disclaimer when given empty logs', () => {
    const report = computeClinicalReport({
      language: 'en',
      vitals: [],
      medicationLogs: [],
      sleepCheckIns: [],
      breathingSessions: [],
      now: new Date('2026-12-26T10:00:00Z'),
    });

    expect(report.disclaimer).toBe(CLINICAL_DISCLAIMER.en);
    expect(report.totalVitalsCount).toBe(0);
    expect(report.bpAmMean).toBeNull();
    expect(report.bpPmMean).toBeNull();
    expect(report.bpOverallMean).toBeNull();
    expect(report.bpControlPercent).toBeNull();
    expect(report.glucoseFastingMean).toBeNull();
    expect(report.glucosePostMealMean).toBeNull();
    expect(report.glucoseRandomMean).toBeNull();
    expect(report.bmi).toBeNull();
    expect(report.medAdherencePercent).toBeNull();
    expect(report.sleepMeanHours).toBeNull();
    expect(report.sleepCurfewAdherencePercent).toBeNull();
    expect(report.quizAccuracyPercent).toBeNull();
    expect(Number.isNaN(report.burnoutScore)).toBe(false);
    expect(Number.isNaN(report.breathworkTotalMinutes)).toBe(false);
    expect(JSON.stringify(report)).not.toContain('NaN');
  });

  it('raises an urgent attention flag when crisis BP is present', () => {
    const now = new Date('2026-12-26T09:00:00');
    const dateKey = '2026-12-26';
    const report = computeClinicalReport({
      language: 'en',
      vitals: [
        {
          id: 'v-crisis',
          timestamp: now.toISOString(),
          dateKey,
          slot: 'am',
          systolic: 184,
          diastolic: 112,
          pulse: 88,
          source: 'manual',
        },
      ],
      now,
    });

    const urgent = report.flags.find((f) => f.severity === 'urgent');
    expect(urgent).toBeDefined();
    expect(urgent?.title.toLowerCase()).toContain('urgent');
  });

  it('parses offline OCR text formats including mmol/L conversion', () => {
    expect(parseVitalsFromOcrText('132 / 84 PUL 72')).toMatchObject({
      systolic: 132,
      diastolic: 84,
      pulse: 72,
    });

    expect(parseVitalsFromOcrText('SYS 128 DIA 82 HR 68')).toMatchObject({
      systolic: 128,
      diastolic: 82,
      pulse: 68,
    });

    expect(parseVitalsFromOcrText('108 mg/dL')).toMatchObject({
      glucoseMgDl: 108,
    });

    expect(parseVitalsFromOcrText('6.0 mmol/L')).toMatchObject({
      glucoseMgDl: Math.round(6.0 * 18.0182),
    });

    expect(parseVitalsFromOcrText('120/78')).toMatchObject({
      systolic: 120,
      diastolic: 78,
    });
  });

  it('keeps matching top-level and nested keys in CLINICAL_COPY.en and CLINICAL_COPY.taglish', () => {
    expect(Object.keys(CLINICAL_COPY.taglish).sort()).toEqual(
      Object.keys(CLINICAL_COPY.en).sort()
    );
    expect(Object.keys(CLINICAL_COPY.taglish.bpBands).sort()).toEqual(
      Object.keys(CLINICAL_COPY.en.bpBands).sort()
    );
    expect(Object.keys(CLINICAL_COPY.taglish.glucoseBands).sort()).toEqual(
      Object.keys(CLINICAL_COPY.en.glucoseBands).sort()
    );
    expect(Object.keys(CLINICAL_COPY.taglish.severityLabels).sort()).toEqual(
      Object.keys(CLINICAL_COPY.en.severityLabels).sort()
    );
  });

  it('includes all 10 local PubMed PMIDs in CLINICAL_RESEARCH_CITATIONS', () => {
    const pmids = CLINICAL_RESEARCH_CITATIONS.map((c) => c.pmid).filter(Boolean);
    for (const pmid of EXPECTED_PMIDS) {
      expect(pmids).toContain(pmid);
    }
    expect(CLINICAL_RESEARCH_CITATIONS.length).toBeGreaterThanOrEqual(16);
  });

  it('buildJudgeDemoData returns rich valid 7-day data compatible with computeClinicalReport', () => {
    const now = new Date('2026-12-26T10:00:00');
    const demo = buildJudgeDemoData(now);

    expect(demo.clinicalVitals.length).toBe(14);
    expect(demo.medicationLogs.length).toBe(14);
    expect(demo.sleepCheckIns.length).toBe(7);
    expect(demo.pdfStudyCards.length).toBeGreaterThanOrEqual(4);
    expect(demo.breathingSessions.length).toBeGreaterThanOrEqual(3);
    expect(demo.calendarEvents.length).toBeGreaterThan(0);
    expect(demo.hotel.rooms.length).toBeGreaterThan(0);
    expect(demo.hotel.guests.length).toBeGreaterThan(0);

    for (const item of demo.placedGridDecor) {
      const check = validateGridPlacement(
        item.decorId,
        { col: item.col, row: item.row },
        item.rotation,
        demo.placedGridDecor.filter((d) => d.id !== item.id)
      );
      expect(check.ok).toBe(true);
    }

    const report = computeClinicalReport({
      language: 'en',
      vitals: demo.clinicalVitals,
      medicationLogs: demo.medicationLogs,
      sleepCheckIns: demo.sleepCheckIns,
      sleepSettings: demo.sleepSettings,
      calendarEvents: demo.calendarEvents,
      breathingSessions: demo.breathingSessions,
      gratitudeNotes: demo.gratitudeNotes,
      quizStats: demo.quizStats,
      now,
    });

    expect(report.bpAmMean).not.toBeNull();
    expect(report.bpPmMean).not.toBeNull();
    expect(report.glucoseFastingMean).not.toBeNull();
    expect(report.bmi).toBe(22.9);
    expect(report.medAdherencePercent).toBeGreaterThan(70);
    expect(JSON.stringify(report)).not.toContain('NaN');
    expect(demo.clinicalLanguage).toBe('en');
    expect(demo.medicationLogs.some((m) => m.withFood !== undefined && m.safetyNote)).toBe(true);
  });

  it('evaluates critical care alerts for high/low BP and low/high glucose, returning null when normal', () => {
    const base = {
      id: 'v-1',
      timestamp: '2026-12-26T08:00:00.000Z',
      dateKey: '2026-12-26',
      slot: 'am' as const,
      source: 'manual' as const,
    };

    const bpHigh = evaluateCriticalCareAlert({ ...base, systolic: 186, diastolic: 122 });
    expect(bpHigh).toMatchObject({ metric: 'bp_high', severity: 'urgent', citationPmid: '34855154' });
    expect(bpHigh?.calmSummary).toContain('+15 Beans');
    expect(bpHigh?.calmSummary).toContain('+6 Calm');

    const bpLow = evaluateCriticalCareAlert({ ...base, systolic: 86, diastolic: 56 });
    expect(bpLow).toMatchObject({ metric: 'bp_low', severity: 'urgent', citationPmid: '34855154' });

    const gluLow = evaluateCriticalCareAlert({ ...base, glucoseMgDl: 64, glucoseContext: 'fasting' });
    expect(gluLow).toMatchObject({ metric: 'glucose_low', severity: 'urgent', citationPmid: '30552080' });

    const gluHigh = evaluateCriticalCareAlert({ ...base, glucoseMgDl: 315, glucoseContext: 'random' });
    expect(gluHigh).toMatchObject({ metric: 'glucose_high', severity: 'urgent', citationPmid: '30552080' });

    expect(evaluateCriticalCareAlert({ ...base, systolic: 122, diastolic: 78, glucoseMgDl: 98 })).toBeNull();
  });

  it('computes DailyHealthPulse across 7 days with AM/PM split and medsDueNowCount', () => {
    const now = new Date('2026-12-26T10:30:00');
    const pulse = computeDailyHealthPulse({
      vitals: [
        { id: 'v1', timestamp: now.toISOString(), dateKey: '2026-12-26', slot: 'am', systolic: 124, diastolic: 80, source: 'manual' },
        { id: 'v2', timestamp: '2026-12-24T20:00:00.000Z', dateKey: '2026-12-24', slot: 'pm', systolic: 126, diastolic: 82, source: 'manual' },
        // Outside 7-day window
        { id: 'v3', timestamp: '2026-12-10T08:00:00.000Z', dateKey: '2026-12-10', slot: 'am', systolic: 120, diastolic: 78, source: 'manual' },
      ],
      medicationLogs: [
        { id: 'm1', dateKey: '2026-12-26', name: 'Losartan', scheduledTime: '08:00', taken: false },
        { id: 'm2', dateKey: '2026-12-26', name: 'Vitamin D3', scheduledTime: '12:00', taken: false },
        { id: 'm3', dateKey: '2026-12-25', name: 'Losartan', scheduledTime: '08:00', taken: true },
      ],
      sleepCheckIns: [
        { dateKey: '2026-12-23', quality: 'rested', at: '2026-12-23T07:00:00.000Z' },
      ],
      cycleCheckIns: [
        { id: 'c1', dateKey: '2026-12-22', timestamp: '2026-12-22T09:00:00.000Z', phase: 'follicular', energyLevel: 'steady' },
      ],
      now,
    });

    expect(pulse.dateKey).toBe('2026-12-26');
    expect(pulse.amBpLogged).toBe(true);
    expect(pulse.pmBpLogged).toBe(false);
    expect(pulse.medsTakenToday).toBe(0);
    expect(pulse.medsScheduledToday).toBe(2);
    expect(pulse.medsDueNowCount).toBe(1);
    expect(pulse.readinessDays).toBe(5);
    expect(pulse.hasLoggedToday).toBe(true);
    expect(pulse.activeUrgentFlag).toBe(false);
    expect(pulse.gentleNudge.length).toBeGreaterThan(20);
  });

  it('returns adult medication safety guidance and warm SDT check-in insights', () => {
    const tips = getMedicationSafetyGuidance([
      {
        id: 'm1',
        dateKey: '2026-12-25',
        name: 'Losartan',
        scheduledTime: '08:00',
        taken: false,
        withFood: false,
        safetyNote: 'Avoid double dosing',
      },
    ], new Date('2026-12-26T10:00:00'));

    expect(tips.length).toBeGreaterThanOrEqual(3);
    expect(tips.join(' ')).toContain('32347811');
    expect(tips.join(' ').toLowerCase()).toContain('never double-dose');

    for (const kind of ['bp', 'glucose', 'weight', 'medication', 'cycle'] as const) {
      const insight = getApothecaryCheckInInsight(kind);
      expect(insight.length).toBeGreaterThan(20);
    }
  });
});

describe('Living Apothecary store integration', () => {
  beforeEach(() => {
    useSteepStore.getState().resetFresh();
    useSteepStore.setState({ calm: 70 });
  });

  it('rewards addClinicalVital unconditionally and triggers activeCareAlert on critical BP', () => {
    const beans0 = useSteepStore.getState().beans;
    const vital = useSteepStore.getState().simulateCriticalBpDemo();

    expect(vital.systolic).toBe(186);
    expect(vital.diastolic).toBe(122);
    expect(vital.pulse).toBe(88);
    expect(useSteepStore.getState().beans).toBe(beans0 + 15);
    expect(useSteepStore.getState().calm).toBe(76);
    expect(useSteepStore.getState().activeCareAlert?.metric).toBe('bp_high');
    expect(useSteepStore.getState().lastHealthInsight).toContain('+15 Beans');

    useSteepStore.getState().dismissCareAlert();
    expect(useSteepStore.getState().activeCareAlert).toBeNull();
  });

  it('rewards toggleMedicationLog once per dose ID with zero penalty when untoggling', () => {
    const med = useSteepStore.getState().addMedicationSchedule({
      name: 'Losartan',
      dose: '50 mg',
      scheduledTime: '08:00',
      dateKey: '2026-12-26',
      withFood: false,
      safetyNote: 'Take at the same time daily.',
    });
    expect(med?.withFood).toBe(false);
    expect(med?.safetyNote).toBe('Take at the same time daily.');

    const beans0 = useSteepStore.getState().beans;
    useSteepStore.getState().toggleMedicationLog(med!.id);
    expect(useSteepStore.getState().beans).toBe(beans0 + 15);
    expect(useSteepStore.getState().calm).toBe(74);
    expect(useSteepStore.getState().rewardedMedLogIds).toContain(med!.id);

    // Untoggle does not deduct Beans or Calm
    useSteepStore.getState().toggleMedicationLog(med!.id);
    expect(useSteepStore.getState().beans).toBe(beans0 + 15);
    expect(useSteepStore.getState().calm).toBe(74);

    // Re-toggling same dose ID does not double-farm
    useSteepStore.getState().toggleMedicationLog(med!.id);
    expect(useSteepStore.getState().beans).toBe(beans0 + 15);
    expect(useSteepStore.getState().calm).toBe(74);
  });

  it('rewards addCycleCheckIn, protects last enabled health tracker, and forces clinicalLanguage to en', () => {
    const beans0 = useSteepStore.getState().beans;
    const cycle = useSteepStore.getState().addCycleCheckIn({
      dateKey: '2026-12-26',
      timestamp: '2026-12-26T09:00:00.000Z',
      phase: 'luteal',
      energyLevel: 'low',
      symptomNote: 'Extra rest day',
    });
    expect(cycle.id).toBeTruthy();
    expect(useSteepStore.getState().beans).toBe(beans0 + 15);
    expect(useSteepStore.getState().calm).toBe(76);
    expect(useSteepStore.getState().lastHealthInsight).toContain('+15 Beans');

    // Try disabling every tracker; last one must stay active
    for (const id of DEFAULT_ENABLED_HEALTH_TRACKERS) {
      useSteepStore.getState().toggleHealthTracker(id);
    }
    expect(useSteepStore.getState().enabledHealthTrackers).toHaveLength(1);

    // Re-enabling works cleanly
    useSteepStore.getState().toggleHealthTracker('bp');
    expect(useSteepStore.getState().enabledHealthTrackers).toContain('bp');

    // Language is strictly English everywhere
    expect(useSteepStore.getState().clinicalLanguage).toBe('en');
    useSteepStore.getState().setClinicalLanguage('taglish');
    expect(useSteepStore.getState().clinicalLanguage).toBe('en');
    expect(migrateSteepState({ clinicalLanguage: 'taglish' }).clinicalLanguage).toBe('en');
    useSteepStore.getState().importBackupJson(JSON.stringify({ clinicalLanguage: 'taglish' }));
    expect(useSteepStore.getState().clinicalLanguage).toBe('en');
  });

  it('unions distinct local dateKeys across all 4 health sources in getActiveHealthDaysCount', () => {
    const count = getActiveHealthDaysCount(
      [
        { id: 'd1', dateKey: '2026-12-20', slot: 'am', timestamp: '', mood: 'sunny', stress: 1, energy: 4, sleepHours: 7, sleepQuality: 4, habits: [] },
      ],
      [
        { id: 'v1', dateKey: '2026-12-21', timestamp: '', slot: 'am', systolic: 120, diastolic: 78, source: 'manual' },
        { id: 'v2', dateKey: '2026-12-20', timestamp: '', slot: 'pm', systolic: 122, diastolic: 79, source: 'manual' },
      ],
      [
        { id: 'm1', dateKey: '2026-12-22', name: 'Losartan', scheduledTime: '08:00', taken: true },
        { id: 'm2', dateKey: '2026-12-23', name: 'Losartan', scheduledTime: '08:00', taken: false },
      ],
      [
        { id: 'c1', dateKey: '2026-12-24', timestamp: '', phase: 'tracking', energyLevel: 'steady' },
      ]
    );

    expect(count).toBe(4);
  });
});
