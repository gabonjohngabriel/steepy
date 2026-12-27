import type { BurnoutSnapshot, CalendarEvent } from '@/features/wellness/types';
import type {
  BpBand,
  CareAlertState,
  ClinicalAttentionFlag,
  ClinicalBpMean,
  ClinicalGlucoseMean,
  ClinicalLanguage,
  ClinicalReportSummary,
  ClinicalVitalLog,
  CycleCheckIn,
  DailyHealthPulse,
  GlucoseBand,
  HealthTrackerId,
  MedicationLog,
} from '../types/clinical';
import type { HotelState } from '../types/hotel';
import type  { DailySleepHoursBucket } from '@/features/wellness/types';
import type  { PdfStudyCard } from '@/features/study/types';
import type  { BreathingSession, DailyCheckIn, GratitudeNote, SleepCheckIn, SleepSettings } from '@/features/wellness/types';
import type  { PlacedGridDecor } from '@/features/decor/types';
import type  { StudyNote } from '@/features/study/types';
import { BURNOUT_RESEARCH_CITATIONS, computeBurnoutSnapshot } from '@/features/wellness/engine';
import { generateFinalsWeekDemoSchedule } from '@/features/wellness/engine';
import {
  computeHotelStars,
  createInitialHotelState,
  migrateHotelState,
} from './hotelEngine';
import type { QuizStat } from '@/features/study/engine';
import { DEFAULT_SLEEP_SETTINGS } from '@/features/wellness/engine';

export const CLINICAL_DISCLAIMER: Record<ClinicalLanguage, string> = {
  en: 'FOR LICENSED HEALTHCARE PROFESSIONAL ANALYSIS & CLINICAL REFERENCE ONLY — Patient-Generated Summary; Not a Standalone Personal Self-Diagnosis or Prescription.',
  taglish:
    'PARA SA LISENSYADONG DOKTOR O HEALTHCARE PROFESSIONAL LAMANG — Patient Self-Monitoring Summary; Hindi pang-personal na self-diagnosis.',
};

export interface ClinicalResearchCitation {
  id: string;
  pmid?: string;
  doiUrl?: string;
  pubmedUrl?: string;
  year: number;
  source: string;
  title: string;
  finding: string;
  howApplied: string;
  category: 'clinical_pgd' | 'burnout_recovery' | 'adherence_design';
}

export const CLINICAL_RESEARCH_CITATIONS: readonly ClinicalResearchCitation[] = [
  // 10 Local PubMed Open-Access Studies (verified against research/*/logs.json & RESEARCH_AND_PRIOR_ART.md)
  {
    id: 'pmid-35612886',
    pmid: '35612886',
    doiUrl: 'https://doi.org/10.2196/35371',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/35612886/',
    year: 2022,
    source: 'JMIR',
    title:
      'Factors Influencing Adherence to mHealth Apps for Prevention or Management of Noncommunicable Diseases: Systematic Review',
    finding:
      'Average adherence across 99 NCD mHealth apps is only 56.0% (SD 24.4%); personalization, stability, reminders, and gamification drive sustained adherence.',
    howApplied:
      'Replaces cold medical forms with a warm, personalized apothecary tea-brewing loop and gentle medication reminders to sustain check-in adherence.',
    category: 'adherence_design',
  },
  {
    id: 'pmid-43084300',
    pmid: '43084300',
    doiUrl: 'https://doi.org/10.1001/jamanetworkopen.2026.45941',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/43084300/',
    year: 2026,
    source: 'JAMA Network Open',
    title:
      'Simplified Regimen for Hypertension Management With Telemedicine and Blood Pressure Self-Monitoring: A Randomized Clinical Trial',
    finding:
      'Multicenter RCT (n=364) showed home BP self-monitoring plus telemedicine reduced systolic BP by -9.7 mm Hg vs -5.8 mm Hg usual care (-3.9 mm Hg difference, P=.03) and diastolic BP by -3.1 mm Hg (P=.02) at 6 months.',
    howApplied:
      'Aggregates 7-day home AM/PM blood pressure logs into a 1-page e-Consulta Visit Report ready for rapid telemedicine review.',
    category: 'clinical_pgd',
  },
  {
    id: 'pmid-41496067',
    pmid: '41496067',
    doiUrl: 'https://doi.org/10.1097/MD.0000000000046766',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/41496067/',
    year: 2026,
    source: 'Medicine',
    title:
      'Effectiveness of mHealth intervention to support patients’ self-care management of hypertension: A scoping review',
    finding:
      'Identified privacy concerns, language barriers, cost, and tech friction as top barriers in LMICs—and user-friendly design, patient-provider communication, personalization, and gamification as top facilitators.',
    howApplied:
      'Ships 100% free, offline-first with zero-login on-device privacy, 1-tap English/Taglish toggle, and offline camera OCR for home monitors.',
    category: 'clinical_pgd',
  },
  {
    id: 'pmid-35142627',
    pmid: '35142627',
    doiUrl: 'https://doi.org/10.2196/31048',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/35142627/',
    year: 2022,
    source: 'JMIR mHealth uHealth',
    title:
      'Standardized Integration of Person-Generated Data Into Routine Clinical Care',
    finding:
      'Defines the 3-stage PGD Integration Pipeline: Acquisition (low-friction capture + consent) → Aggregation (standardized ranges/trends) → Consumption (clinician-ready view).',
    howApplied:
      'Separates Cozy Patient Mode (acquisition) from the crisp Clinical Report Mode (aggregation and clinician-ready PDF/PNG/JSON consumption).',
    category: 'clinical_pgd',
  },
  {
    id: 'pmid-34855154',
    pmid: '34855154',
    doiUrl: 'https://doi.org/10.1007/s40292-021-00492-4',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/34855154/',
    year: 2022,
    source: 'High Blood Press Cardiovasc Prev',
    title:
      'Home Blood Pressure and Telemedicine: A Modern Approach for Managing Hypertension During and After COVID-19 Pandemic',
    finding:
      'About one-third of hypertension is undiagnosed and only 35–40% of treated patients reach target BP; structured home logs enable personalized teleconsult care.',
    howApplied:
      'Tracks BP control percentage (<130/80 mm Hg) across AM/PM slots and surfaces non-diagnostic AHA/ACC bands for licensed clinician review.',
    category: 'clinical_pgd',
  },
  {
    id: 'pmid-32347811',
    pmid: '32347811',
    doiUrl: 'https://doi.org/10.2196/16096',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/32347811/',
    year: 2020,
    source: 'JMIR Serious Games',
    title:
      'Investigating Serious Games That Incorporate Medication Use for Patients: Systematic Literature Review',
    finding:
      'Among 12 medication serious games reviewed, only 1 targeted adults and almost none addressed medication safety.',
    howApplied:
      'Designs an age-inclusive adult and caregiver Apothecary Shelf combining daily medication tracking, BP, glucose, weight, and sleep logs.',
    category: 'adherence_design',
  },
  {
    id: 'pmid-30552080',
    pmid: '30552080',
    doiUrl: 'https://doi.org/10.2196/11579',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/30552080/',
    year: 2018,
    source: 'JMIR mHealth uHealth',
    title:
      'Creating Gameful Design in mHealth: A Participatory Co-Design Approach',
    finding:
      'Participatory co-design (n=22 chronic patients) showed users strongly prefer uplifting, non-punitive positive feedback without visibly losing, customization, and standalone clinical utility.',
    howApplied:
      'Rewards check-in behavior with Tea Beans regardless of elevated readings or missed days—never deleting streaks or punishing health outcomes.',
    category: 'adherence_design',
  },
  {
    id: 'pmid-38133907',
    pmid: '38133907',
    doiUrl: 'https://doi.org/10.2196/39019',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/38133907/',
    year: 2023,
    source: 'JMIR Serious Games',
    title:
      'The Use of Gamification in the Self-Management of Patients With Chronic Diseases: Scoping Review',
    finding:
      'Scoping review of 70 chronic-disease gamification studies found 56% lack explicit behavioral theory grounding.',
    howApplied:
      'Explicitly grounds café rituals in positive reinforcement and Self-Determination Theory (autonomy, competence, and warmth).',
    category: 'adherence_design',
  },
  {
    id: 'pmid-41328457',
    pmid: '41328457',
    doiUrl: 'https://doi.org/10.2196/78376',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/41328457/',
    year: 2025,
    source: 'JMIR',
    title:
      'Effect of a Digital Health Physical Activity Program Integrating Gamification for Obesity Management in Comparison With Usual Care: Randomized Controlled Trial With an Ideographic Approach',
    finding:
      'RCT (n=50, Kiplin) showed gamified digital health sustained +1,775 steps/day over face-to-face usual care and underscored personalized pacing.',
    howApplied:
      'Supports customizable daily routines, optional trackers, and gentle pacing without rigid one-size-fits-all targets.',
    category: 'adherence_design',
  },
  {
    id: 'pmid-41918965',
    pmid: '41918965',
    doiUrl: 'https://doi.org/10.1145/3663547.3746321',
    pubmedUrl: 'https://pubmed.ncbi.nlm.nih.gov/41918965/',
    year: 2025,
    source: 'ACM ASSETS',
    title:
      'Co-Designing Culturally Grounded Mobile Health Games for Hypertension Management in Indigenous Communities',
    finding:
      'Participatory co-design demonstrated that culturally grounded storytelling and familiar local aesthetics boost engagement and trust.',
    howApplied:
      'Includes Taglish clinical copy, Pasko/warm parol seasonal lighting, and familiar soothing herbal apothecary motifs tailored for Filipino users.',
    category: 'adherence_design',
  },

  // 6 Core Student Burnout & Breathwork Evidence Studies
  {
    id: BURNOUT_RESEARCH_CITATIONS.madigan2020.id,
    doiUrl: BURNOUT_RESEARCH_CITATIONS.madigan2020.doiUrl,
    year: BURNOUT_RESEARCH_CITATIONS.madigan2020.year,
    source: 'Madigan & Curran (2020)',
    title: BURNOUT_RESEARCH_CITATIONS.madigan2020.title,
    finding: BURNOUT_RESEARCH_CITATIONS.madigan2020.takeaway,
    howApplied:
      'Surfaces schedule overload alongside health logs so clinicians see contextual academic or work stress load.',
    category: 'burnout_recovery',
  },
  {
    id: BURNOUT_RESEARCH_CITATIONS.liu2023.id,
    doiUrl: BURNOUT_RESEARCH_CITATIONS.liu2023.doiUrl,
    year: BURNOUT_RESEARCH_CITATIONS.liu2023.year,
    source: 'Liu et al. (2023)',
    title: BURNOUT_RESEARCH_CITATIONS.liu2023.title,
    finding: BURNOUT_RESEARCH_CITATIONS.liu2023.takeaway,
    howApplied:
      'Tracks late-night blocks and sleep curfew adherence as primary modifiable drivers in the 7-day summary.',
    category: 'burnout_recovery',
  },
  {
    id: BURNOUT_RESEARCH_CITATIONS.barbayannis2022.id,
    doiUrl: BURNOUT_RESEARCH_CITATIONS.barbayannis2022.doiUrl,
    year: BURNOUT_RESEARCH_CITATIONS.barbayannis2022.year,
    source: 'Barbayannis et al. (2022)',
    title: BURNOUT_RESEARCH_CITATIONS.barbayannis2022.title,
    finding: BURNOUT_RESEARCH_CITATIONS.barbayannis2022.takeaway,
    howApplied:
      'Flags high-stakes exam and deadline clusters within 48 hours and recommends gentle recovery pauses.',
    category: 'burnout_recovery',
  },
  {
    id: BURNOUT_RESEARCH_CITATIONS.albulescu2022.id,
    doiUrl: BURNOUT_RESEARCH_CITATIONS.albulescu2022.doiUrl,
    year: BURNOUT_RESEARCH_CITATIONS.albulescu2022.year,
    source: 'Albulescu et al. (2022)',
    title: BURNOUT_RESEARCH_CITATIONS.albulescu2022.title,
    finding: BURNOUT_RESEARCH_CITATIONS.albulescu2022.takeaway,
    howApplied:
      'Embeds 2–5 minute tea micro-breaks between back-to-back calendar transitions to reduce cognitive fatigue.',
    category: 'burnout_recovery',
  },
  {
    id: BURNOUT_RESEARCH_CITATIONS.fincham2023.id,
    doiUrl: BURNOUT_RESEARCH_CITATIONS.fincham2023.doiUrl,
    year: BURNOUT_RESEARCH_CITATIONS.fincham2023.year,
    source: 'Fincham et al. (2023)',
    title: BURNOUT_RESEARCH_CITATIONS.fincham2023.title,
    finding: BURNOUT_RESEARCH_CITATIONS.fincham2023.takeaway,
    howApplied:
      'Logs guided breathwork sessions and total recovery minutes directly into the 7-day clinician report.',
    category: 'burnout_recovery',
  },
  {
    id: BURNOUT_RESEARCH_CITATIONS.sighing2026.id,
    doiUrl: BURNOUT_RESEARCH_CITATIONS.sighing2026.doiUrl,
    year: BURNOUT_RESEARCH_CITATIONS.sighing2026.year,
    source: 'Cyclic Sighing EMI Study (2026)',
    title: BURNOUT_RESEARCH_CITATIONS.sighing2026.title,
    finding: BURNOUT_RESEARCH_CITATIONS.sighing2026.takeaway,
    howApplied:
      'Triggers a 1-minute Cyclic Sighing reset before imminent high-stakes tasks or elevated stress moments.',
    category: 'burnout_recovery',
  },
];

export interface ClinicalCopy {
  reportTitle: string;
  reportSubtitle: string;
  disclaimerLabel: string;
  disclaimerText: string;
  tabOverview: string;
  tabVitalsLog: string;
  tabMeds: string;
  tabResearch: string;
  sectionPatientPeriod: string;
  sectionBloodPressure: string;
  sectionGlucose: string;
  sectionAnthropometrics: string;
  sectionMedications: string;
  sectionSleepBurnout: string;
  sectionAttentionFlags: string;
  sectionReferences: string;
  btnExportPdf: string;
  btnExportPng: string;
  btnExportJson: string;
  btnScanOcr: string;
  btnAddVital: string;
  btnAddMed: string;
  btnLoadDemo: string;
  labelAmMean: string;
  labelPmMean: string;
  labelOverallMean: string;
  labelControlRate: string;
  labelFasting: string;
  labelPostMeal: string;
  labelRandom: string;
  labelWeight: string;
  labelHeight: string;
  labelBmi: string;
  labelAdherence: string;
  labelSleepMean: string;
  labelBurnoutScore: string;
  labelRecoveryMins: string;
  labelQuizAccuracy: string;
  emptyVitals: string;
  emptyMeds: string;
  noDataDash: string;
  bpBands: Record<BpBand, string>;
  glucoseBands: Record<GlucoseBand, string>;
  severityLabels: Record<ClinicalAttentionFlag['severity'], string>;
}

export const CLINICAL_COPY: Record<ClinicalLanguage, ClinicalCopy> = {
  en: {
    reportTitle: 'e-Consulta 7-Day Health & Burnout Summary',
    reportSubtitle: 'Standardized Person-Generated Data (PGD) for Clinician Review',
    disclaimerLabel: 'CLINICAL REFERENCE NOTICE',
    disclaimerText: CLINICAL_DISCLAIMER.en,
    tabOverview: '7-Day Report',
    tabVitalsLog: 'Log Vitals',
    tabMeds: 'Medications',
    tabResearch: 'Evidence',
    sectionPatientPeriod: 'Patient & Reporting Period',
    sectionBloodPressure: 'Home Blood Pressure (AM vs PM)',
    sectionGlucose: 'Blood Glucose by Context',
    sectionAnthropometrics: 'Anthropometrics',
    sectionMedications: 'Medication Adherence',
    sectionSleepBurnout: 'Sleep, Burnout Load & Recovery',
    sectionAttentionFlags: 'Non-Diagnostic Clinical Attention Flags',
    sectionReferences: 'Peer-Reviewed Evidence Base',
    btnExportPdf: 'Export 1-Page PDF',
    btnExportPng: 'Share Card (PNG)',
    btnExportJson: 'Export JSON',
    btnScanOcr: 'Scan Monitor (Offline OCR)',
    btnAddVital: 'Save Vital Entry',
    btnAddMed: 'Add Medication',
    btnLoadDemo: 'Load 7-Day Demo Data',
    labelAmMean: 'AM Mean',
    labelPmMean: 'PM Mean',
    labelOverallMean: '7-Day Mean',
    labelControlRate: 'Readings <130/80',
    labelFasting: 'Fasting',
    labelPostMeal: 'Post-Meal',
    labelRandom: 'Random',
    labelWeight: 'Weight',
    labelHeight: 'Height',
    labelBmi: 'BMI',
    labelAdherence: '7-Day Adherence',
    labelSleepMean: 'Avg Sleep',
    labelBurnoutScore: 'Burnout Load',
    labelRecoveryMins: 'Breathwork',
    labelQuizAccuracy: 'Study Recall',
    emptyVitals: 'No vital readings logged yet in this 7-day window.',
    emptyMeds: 'No scheduled medications logged yet.',
    noDataDash: '—',
    bpBands: {
      normal: 'Normal (<120/80)',
      elevated: 'Elevated (120–129/<80)',
      stage1: 'Stage 1 Range (130–139/80–89)',
      stage2: 'Stage 2 Range (≥140/≥90)',
      crisis: 'Urgent High Range (≥180/≥120)',
    },
    glucoseBands: {
      low: 'Low Range (<70 mg/dL)',
      normal: 'In Reference Range',
      prediabetes: 'Borderline Elevated Range',
      diabetes_range: 'High Range — Clinician Review',
    },
    severityLabels: {
      info: 'Note',
      attention: 'Discuss at Visit',
      urgent: 'Urgent Care Alert',
    },
  },
  taglish: {
    reportTitle: 'e-Consulta 7-Araw na Health at Burnout Summary',
    reportSubtitle: 'Standardized na Patient-Generated Data (PGD) para sa Doktor',
    disclaimerLabel: 'PAALALA PARA SA DOKTOR',
    disclaimerText: CLINICAL_DISCLAIMER.taglish,
    tabOverview: '7-Araw Report',
    tabVitalsLog: 'Mag-log ng Vitals',
    tabMeds: 'Mga Gamot',
    tabResearch: 'Mga Pag-aaral',
    sectionPatientPeriod: 'Pasyente at 7-Araw na Sakop',
    sectionBloodPressure: 'Home Blood Pressure (Umaga vs Gabi)',
    sectionGlucose: 'Blood Glucose ayon sa Oras',
    sectionAnthropometrics: 'Timbang at Taas',
    sectionMedications: 'Pagsunod sa Gamot (Adherence)',
    sectionSleepBurnout: 'Tulog, Stress/Burnout at Pahinga',
    sectionAttentionFlags: 'Mga Punto para sa Check-up (Hindi Diagnosis)',
    sectionReferences: 'Mga Basehang Peer-Reviewed Studies',
    btnExportPdf: 'I-export ang PDF (1-Page)',
    btnExportPng: 'I-share Card (PNG)',
    btnExportJson: 'I-export JSON',
    btnScanOcr: 'I-scan ang Monitor (Offline OCR)',
    btnAddVital: 'I-save ang Vital',
    btnAddMed: 'Magdagdag ng Gamot',
    btnLoadDemo: 'I-load ang 7-Araw Demo',
    labelAmMean: 'Average Umaga (AM)',
    labelPmMean: 'Average Gabi (PM)',
    labelOverallMean: '7-Araw Average',
    labelControlRate: 'Readings <130/80',
    labelFasting: 'Fasting (Walang Kain)',
    labelPostMeal: 'Pagkatapos Kumain',
    labelRandom: 'Random',
    labelWeight: 'Timbang',
    labelHeight: 'Taas',
    labelBmi: 'BMI',
    labelAdherence: '7-Araw Pagsunod',
    labelSleepMean: 'Avg Tulog',
    labelBurnoutScore: 'Burnout Load',
    labelRecoveryMins: 'Breathing Break',
    labelQuizAccuracy: 'Study Recall',
    emptyVitals: 'Wala pang naka-log na vital readings sa nakaraang 7 araw.',
    emptyMeds: 'Wala pang naka-schedule na gamot.',
    noDataDash: '—',
    bpBands: {
      normal: 'Normal (<120/80)',
      elevated: 'Medyo Mataas (120–129/<80)',
      stage1: 'Stage 1 Range (130–139/80–89)',
      stage2: 'Stage 2 Range (≥140/≥90)',
      crisis: 'Urgent na Mataas (≥180/≥120)',
    },
    glucoseBands: {
      low: 'Mababa (<70 mg/dL)',
      normal: 'Nasa Normal na Range',
      prediabetes: 'Borderline na Mataas',
      diabetes_range: 'Mataas — Ipakonsulta sa Doktor',
    },
    severityLabels: {
      info: 'Tala',
      attention: 'Pag-usapan sa Check-up',
      urgent: 'Urgent Care Alert',
    },
  },
};

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(base: Date, deltaDays: number): Date {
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

function isFinitePositive(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

function round1(val: number): number {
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

function summarizeBp(entries: readonly ClinicalVitalLog[]): ClinicalBpMean | null {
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

function summarizeGlucose(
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

function sleepBucketToHours(bucket: DailySleepHoursBucket | undefined): number | null {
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

export interface JudgeDemoBundle {
  profile: { name: string };
  beans: number;
  clinicalLanguage: ClinicalLanguage;
  clinicalVitals: ClinicalVitalLog[];
  medicationLogs: MedicationLog[];
  sleepCheckIns: SleepCheckIn[];
  sleepSettings: SleepSettings;
  breathingSessions: BreathingSession[];
  gratitudeNotes: GratitudeNote[];
  calendarEvents: CalendarEvent[];
  pdfStudyCards: PdfStudyCard[];
  studyNotes: StudyNote[];
  quizStats: Record<string, QuizStat>;
  placedGridDecor: PlacedGridDecor[];
  hotel: HotelState;
}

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

/**
 * Evaluates a single vital entry for critical, urgent-care-range values.
 * Always responds in calm, non-punitive English confirming the check-in reward
 * was still earned for honest self-monitoring (PMID 30552080).
 */
export function evaluateCriticalCareAlert(
  vital: ClinicalVitalLog
): CareAlertState | null {
  const triggeredAt = vital.timestamp || new Date().toISOString();

  if (isFinitePositive(vital.systolic) && isFinitePositive(vital.diastolic)) {
    const sys = vital.systolic;
    const dia = vital.diastolic;

    if (sys >= 180 || dia >= 120) {
      return {
        id: `alert-bp-high-${vital.id}`,
        severity: 'urgent',
        metric: 'bp_high',
        readingLabel: `${sys} / ${dia} mm Hg`,
        title: 'Urgent High Blood Pressure Reading',
        calmSummary:
          'You still earned +15 Beans and +6 Calm for logging honestly. This reading is in the urgent high range (180/120 mm Hg or higher). Pause in a quiet seat — you do not have to handle this alone.',
        nextSteps: [
          'Sit comfortably with your back supported, feet flat on the floor, and rest quietly for 5 minutes.',
          'Recheck your blood pressure once calm and log the second reading without worry.',
          'Contact a licensed clinician, urgent care, or emergency services right away — especially if you notice chest pain, shortness of breath, vision changes, or severe headache.',
        ],
        citationPmid: '34855154',
        triggeredAt,
      };
    }

    if (sys < 90 || dia < 60) {
      return {
        id: `alert-bp-low-${vital.id}`,
        severity: 'urgent',
        metric: 'bp_low',
        readingLabel: `${sys} / ${dia} mm Hg`,
        title: 'Low Blood Pressure Reading',
        calmSummary:
          'You still earned +15 Beans and +6 Calm for checking in honestly. This reading is below the typical range (under 90/60 mm Hg). Take a gentle breath and avoid standing up quickly.',
        nextSteps: [
          'Remain seated or lie down safely for a few minutes and sip a little water if comfortable.',
          'Recheck your blood pressure after 5 minutes to confirm the reading.',
          'Reach out to a licensed clinician or urgent care promptly if you feel dizzy, faint, confused, or unusually weak.',
        ],
        citationPmid: '34855154',
        triggeredAt,
      };
    }
  }

  if (isFinitePositive(vital.glucoseMgDl)) {
    const glu = vital.glucoseMgDl;

    if (glu < 70) {
      return {
        id: `alert-glucose-low-${vital.id}`,
        severity: 'urgent',
        metric: 'glucose_low',
        readingLabel: `${glu} mg/dL`,
        title: 'Low Blood Glucose Reading',
        calmSummary:
          'You still earned +15 Beans and +6 Calm for logging honestly. A reading under 70 mg/dL is in the low blood glucose range and deserves prompt, gentle attention.',
        nextSteps: [
          'Follow your clinician’s hypoglycemia action plan right away (such as a fast-acting carbohydrate if safe to swallow).',
          'Wait 15 minutes, then recheck your glucose reading.',
          'Seek urgent medical guidance if the reading stays below 70 mg/dL or you feel shaky, sweaty, confused, or drowsy.',
        ],
        citationPmid: '30552080',
        triggeredAt,
      };
    }

    if (glu >= 300) {
      return {
        id: `alert-glucose-high-${vital.id}`,
        severity: 'urgent',
        metric: 'glucose_high',
        readingLabel: `${glu} mg/dL`,
        title: 'Very High Blood Glucose Reading',
        calmSummary:
          'You still earned +15 Beans and +6 Calm for logging honestly. A reading of 300 mg/dL or higher is well above the standard target range and should be reviewed promptly.',
        nextSteps: [
          'Sip water to stay hydrated and pause strenuous activity until you have checked in with a clinician.',
          'Recheck your glucose meter reading to verify accuracy and note any recent meals or missed doses.',
          'Contact a licensed healthcare professional or urgent care right away, especially if you notice nausea, abdominal pain, or rapid breathing.',
        ],
        citationPmid: '30552080',
        triggeredAt,
      };
    }
  }

  return null;
}

export interface DailyHealthPulseInput {
  vitals: readonly ClinicalVitalLog[];
  medicationLogs: readonly MedicationLog[];
  sleepCheckIns: readonly SleepCheckIn[];
  cycleCheckIns?: readonly CycleCheckIn[];
  enabledTrackers?: readonly HealthTrackerId[];
  activeCareAlert?: CareAlertState | null;
  now?: Date;
}

/**
 * Computes the compact, non-punitive Daily Health Pulse used by the HUD and
 * e-Consulta readiness tracker. Grounded in Self-Determination Theory
 * (PMID 38133907) and home BP self-monitoring rhythm (PMID 43084300).
 */
export function computeDailyHealthPulse(
  input: DailyHealthPulseInput
): DailyHealthPulse {
  const now = input.now ?? new Date();
  const dateKey = toLocalDateKey(now);
  const periodStartKey = toLocalDateKey(addDays(now, -6));
  const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const inLast7Days = (key: string): boolean =>
    key >= periodStartKey && key <= dateKey;

  const activeDayKeys = new Set<string>();
  let amBpLogged = false;
  let pmBpLogged = false;
  let hasVitalToday = false;

  for (const v of input.vitals) {
    if (inLast7Days(v.dateKey)) {
      activeDayKeys.add(v.dateKey);
    }
    if (v.dateKey === dateKey) {
      hasVitalToday = true;
      if (isFinitePositive(v.systolic) && isFinitePositive(v.diastolic)) {
        if (v.slot === 'am') amBpLogged = true;
        if (v.slot === 'pm') pmBpLogged = true;
      }
    }
  }

  let medsScheduledToday = 0;
  let medsTakenToday = 0;
  let medsDueNowCount = 0;

  for (const m of input.medicationLogs) {
    if (m.taken && inLast7Days(m.dateKey)) {
      activeDayKeys.add(m.dateKey);
    }
    if (m.dateKey === dateKey) {
      medsScheduledToday += 1;
      if (m.taken) {
        medsTakenToday += 1;
      } else if (m.scheduledTime <= currentHHMM) {
        medsDueNowCount += 1;
      }
    }
  }

  let hasSleepToday = false;
  for (const s of input.sleepCheckIns) {
    if (inLast7Days(s.dateKey)) {
      activeDayKeys.add(s.dateKey);
    }
    if (s.dateKey === dateKey) {
      hasSleepToday = true;
    }
  }

  let hasCycleToday = false;
  for (const c of input.cycleCheckIns ?? []) {
    if (inLast7Days(c.dateKey)) {
      activeDayKeys.add(c.dateKey);
    }
    if (c.dateKey === dateKey) {
      hasCycleToday = true;
    }
  }

  const readinessDays = Math.max(0, Math.min(7, activeDayKeys.size));
  const hasLoggedToday =
    hasVitalToday || medsTakenToday > 0 || hasSleepToday || hasCycleToday;
  const activeUrgentFlag = input.activeCareAlert?.severity === 'urgent';

  let gentleNudge: string;
  if (activeUrgentFlag) {
    gentleNudge =
      'One reading needs calm attention. Rest 5 minutes, recheck, and review your e-Consulta summary with a clinician (PMID 34855154).';
  } else if (medsDueNowCount > 0) {
    gentleNudge = `${medsDueNowCount} scheduled ${
      medsDueNowCount === 1 ? 'dose is' : 'doses are'
    } ready when you are — steady rhythm matters more than perfection (PMID 38133907).`;
  } else if (!hasLoggedToday) {
    gentleNudge =
      'A gentle check-in builds your 7-day e-Consulta rhythm at your own pace, with zero penalties (PMID 43084300).';
  } else if (readinessDays >= 7) {
    gentleNudge =
      'Your 7-day e-Consulta summary is full and ready to share whenever you choose to meet your clinician (PMID 43084300).';
  } else if (!amBpLogged || !pmBpLogged) {
    const nextSlot = !amBpLogged ? 'AM' : 'PM';
    gentleNudge = `Lovely momentum — ${readinessDays}/7 days logged. Add a calm ${nextSlot} BP reading whenever it fits your day (PMID 43084300).`;
  } else {
    gentleNudge = `Steady rhythm today (${readinessDays}/7 days ready). Every honest check-in supports your autonomy and care (PMID 38133907).`;
  }

  return {
    dateKey,
    amBpLogged,
    pmBpLogged,
    medsTakenToday,
    medsScheduledToday,
    medsDueNowCount,
    readinessDays,
    hasLoggedToday,
    gentleNudge,
    activeUrgentFlag,
  };
}

/**
 * Adult medication safety guidance grounded in PMID 32347811 (adult-inclusive
 * medication safety in health apps).
 */
export function getMedicationSafetyGuidance(
  meds: readonly MedicationLog[],
  now: Date = new Date()
): string[] {
  const todayKey = toLocalDateKey(now);
  const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const withFoodCount = meds.filter((m) => m.withFood).length;
  const notedCount = meds.filter((m) => Boolean(m.safetyNote?.trim())).length;
  const missedOrOverdue = meds.filter(
    (m) =>
      !m.taken &&
      (m.dateKey < todayKey ||
        (m.dateKey === todayKey && m.scheduledTime <= currentHHMM))
  ).length;

  const tips: string[] = [
    'Never double-dose after a missed dose — ask your pharmacist or clinician what to do if you are unsure (PMID 32347811).',
    'Log honestly with zero streak penalty: an accurate timeline helps your doctor tailor safer care.',
    withFoodCount > 0 || notedCount > 0
      ? `Check food & timing notes on your shelf (${withFoodCount} marked with food, ${notedCount} with safety notes).`
      : 'Add food and timing notes (for example, "Take with breakfast") to make adult routines safer and easier.',
    missedOrOverdue > 0
      ? `You have ${missedOrOverdue} untaken scheduled ${
          missedOrOverdue === 1 ? 'dose' : 'doses'
        } in your history — review recurring timing hurdles with your clinician at your next visit.`
      : 'If side effects or schedule friction ever come up, note them for your clinician before changing any dose.',
  ];

  return tips;
}

/**
 * Warm, non-punitive English Self-Determination Theory (SDT) insights shown
 * right after logging a vital, medication dose, or cycle check-in.
 */
export function getApothecaryCheckInInsight(
  kind: 'bp' | 'glucose' | 'weight' | 'medication' | 'cycle'
): string {
  switch (kind) {
    case 'bp':
      return 'Thank you for checking in — steady AM/PM BP logs build real clarity for your clinician (+15 Beans, +6 Calm).';
    case 'glucose':
      return 'Honest glucose check-in saved. Seeing context patterns beats chasing perfection (+15 Beans, +6 Calm).';
    case 'weight':
      return 'Gentle baseline noted. Your body trends belong in your care story without judgment (+15 Beans, +6 Calm).';
    case 'medication':
      return 'Dose logged on your apothecary shelf. Consistent routines grow stronger one honest step at a time (+15 Beans, +4 Calm).';
    case 'cycle':
      return 'Cycle rhythm logged. Honoring your natural energy pace supports calm, sustainable self-care (+15 Beans, +6 Calm).';
  }
}

/**
 * Generates a realistic 7-day Filipino student/working-adult demo dataset
 * compatible with `useSteepStore`, ready for instant hackathon judging.
 */
export function buildJudgeDemoData(now: Date = new Date()): JudgeDemoBundle {
  const clinicalVitals: ClinicalVitalLog[] = [];
  const medicationLogs: MedicationLog[] = [];
  const sleepCheckIns: SleepCheckIn[] = [];

  // Gentle 7-day downward BP trend (~134/86 → ~124/80) & fasting glucose (~106 → ~94)
  const bpTrend: Array<{
    amSys: number;
    amDia: number;
    amPul: number;
    pmSys: number;
    pmDia: number;
    pmPul: number;
    fastingGlu: number;
    sleepQuality: SleepCheckIn['quality'];
    hoursBucket: DailySleepHoursBucket;
    vitDTaken: boolean;
    losartanTaken: boolean;
  }> = [
    { amSys: 135, amDia: 86, amPul: 76, pmSys: 133, pmDia: 85, pmPul: 74, fastingGlu: 106, sleepQuality: 'tired', hoursBucket: '5-6h', vitDTaken: true, losartanTaken: true },
    { amSys: 134, amDia: 85, amPul: 74, pmSys: 131, pmDia: 84, pmPul: 73, fastingGlu: 103, sleepQuality: 'tired', hoursBucket: '5-6h', vitDTaken: false, losartanTaken: true },
    { amSys: 131, amDia: 84, amPul: 72, pmSys: 129, pmDia: 82, pmPul: 72, fastingGlu: 101, sleepQuality: 'okay', hoursBucket: '5-6h', vitDTaken: true, losartanTaken: true },
    { amSys: 129, amDia: 83, amPul: 71, pmSys: 128, pmDia: 82, pmPul: 70, fastingGlu: 99, sleepQuality: 'okay', hoursBucket: '7-8h', vitDTaken: true, losartanTaken: true },
    { amSys: 128, amDia: 82, amPul: 70, pmSys: 126, pmDia: 81, pmPul: 69, fastingGlu: 97, sleepQuality: 'rested', hoursBucket: '7-8h', vitDTaken: true, losartanTaken: false },
    { amSys: 126, amDia: 81, amPul: 68, pmSys: 125, pmDia: 80, pmPul: 68, fastingGlu: 95, sleepQuality: 'rested', hoursBucket: '7-8h', vitDTaken: true, losartanTaken: true },
    { amSys: 124, amDia: 80, amPul: 67, pmSys: 123, pmDia: 79, pmPul: 67, fastingGlu: 94, sleepQuality: 'rested', hoursBucket: '7-8h', vitDTaken: true, losartanTaken: true },
  ];

  bpTrend.forEach((row, idx) => {
    const daysAgo = 6 - idx;
    const dayDate = addDays(now, -daysAgo);
    const dateKey = toLocalDateKey(dayDate);
    const amTime = new Date(
      dayDate.getFullYear(),
      dayDate.getMonth(),
      dayDate.getDate(),
      7,
      30,
      0,
      0
    ).toISOString();
    const pmTime = new Date(
      dayDate.getFullYear(),
      dayDate.getMonth(),
      dayDate.getDate(),
      20,
      15,
      0,
      0
    ).toISOString();

    clinicalVitals.push({
      id: `demo-vital-am-${dateKey}`,
      timestamp: amTime,
      dateKey,
      slot: 'am',
      systolic: row.amSys,
      diastolic: row.amDia,
      pulse: row.amPul,
      glucoseMgDl: row.fastingGlu,
      glucoseContext: 'fasting',
      ...(idx === 6 ? { weightKg: 64.5, heightCm: 168 } : {}),
      source: 'demo',
      note: idx === 0 ? 'Post-review coffee skipped; rested 5 min.' : undefined,
    });

    clinicalVitals.push({
      id: `demo-vital-pm-${dateKey}`,
      timestamp: pmTime,
      dateKey,
      slot: 'pm',
      systolic: row.pmSys,
      diastolic: row.pmDia,
      pulse: row.pmPul,
      source: 'demo',
    });

    medicationLogs.push({
      id: `demo-med-losartan-${dateKey}`,
      dateKey,
      name: 'Losartan',
      dose: '50 mg',
      scheduledTime: '08:00',
      taken: row.losartanTaken,
      withFood: false,
      safetyNote: 'Take at the same time each morning; never double-dose if missed.',
      ...(row.losartanTaken ? { takenAt: amTime } : {}),
    });

    medicationLogs.push({
      id: `demo-med-vitd-${dateKey}`,
      dateKey,
      name: 'Vitamin D3',
      dose: '1000 IU',
      scheduledTime: '08:00',
      taken: row.vitDTaken,
      withFood: true,
      safetyNote: 'Take with a meal for gentler stomach comfort and absorption.',
      ...(row.vitDTaken ? { takenAt: amTime } : {}),
    });

    sleepCheckIns.push({
      dateKey,
      quality: row.sleepQuality,
      hoursBucket: row.hoursBucket,
      at: amTime,
    });
  });

  const breathingSessions: BreathingSession[] = [
    {
      id: 'demo-breath-1',
      timestamp: addDays(now, -5).toISOString(),
      cyclesCompleted: 4,
      durationSec: 60,
    },
    {
      id: 'demo-breath-2',
      timestamp: addDays(now, -3).toISOString(),
      cyclesCompleted: 6,
      durationSec: 120,
    },
    {
      id: 'demo-breath-3',
      timestamp: addDays(now, -1).toISOString(),
      cyclesCompleted: 5,
      durationSec: 90,
    },
    {
      id: 'demo-breath-4',
      timestamp: now.toISOString(),
      cyclesCompleted: 4,
      durationSec: 60,
    },
  ];

  const gratitudeNotes: GratitudeNote[] = [
    {
      id: 'demo-note-grat-1',
      timestamp: addDays(now, -2).toISOString(),
      kind: 'gratitude',
      text: 'Warm salabat tea with Nanay before starting finals prep.',
    },
    {
      id: 'demo-note-worry-1',
      timestamp: addDays(now, -1).toISOString(),
      kind: 'worry',
      text: 'Capstone defense timing — broke slides into 3 calm sections.',
    },
    {
      id: 'demo-note-grat-2',
      timestamp: now.toISOString(),
      kind: 'gratitude',
      text: 'Finished morning BP check-in and kept bedtime curfew last night.',
    },
  ];

  const pdfStudyCards: PdfStudyCard[] = [
    {
      id: 'oop-card-encapsulation',
      term: 'Encapsulation',
      summary:
        'Bundles state and behavior inside a class while restricting direct access to internal fields through well-defined methods.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 1,
    },
    {
      id: 'oop-card-inheritance',
      term: 'Inheritance',
      summary:
        'Allows a subclass to reuse and extend attributes and methods from a parent class using an is-a relationship.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 2,
    },
    {
      id: 'oop-card-polymorphism',
      term: 'Polymorphism',
      summary:
        'Lets different concrete classes share a common interface so callers can invoke the same method with type-specific behavior.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 3,
    },
    {
      id: 'oop-card-abstraction',
      term: 'Abstraction',
      summary:
        'Exposes essential operations while hiding lower-level implementation details behind interfaces or abstract classes.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 4,
    },
    {
      id: 'oop-card-composition',
      term: 'Composition over Inheritance',
      summary:
        'Builds flexible behavior by combining focused helper objects (has-a) instead of deep, brittle class hierarchies.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 5,
    },
    {
      id: 'oop-card-srp',
      term: 'Single Responsibility Principle',
      summary:
        'Each class or module should have one cohesive responsibility and one clear reason to change.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 6,
    },
  ];

  const studyNotes: StudyNote[] = [
    {
      id: 'demo-study-oop',
      title: 'OOP Foundations — Core Pillars',
      content:
        'Encapsulation protects internal state. Inheritance models is-a reuse. Polymorphism enables interchangeable interfaces. Abstraction hides implementation complexity. Prefer composition (has-a) for flexible modules.',
      category: 'study',
      tags: ['oop', 'finals', 'cs'],
      createdAt: addDays(now, -3).toISOString(),
      updatedAt: addDays(now, -1).toISOString(),
      readCount: 3,
    },
    {
      id: 'demo-study-sleep',
      title: 'Wind-Down Checklist for BP & Rest',
      content:
        'Switch screens to warm mode 90 minutes before bed, brew decaf chamomile or salabat, and rest seated 5 minutes with feet flat before evening BP readings.',
      category: 'sleep',
      tags: ['sleep', 'bp', 'e-consulta'],
      createdAt: addDays(now, -4).toISOString(),
      updatedAt: addDays(now, -1).toISOString(),
      readCount: 2,
    },
  ];

  const quizStats: Record<string, QuizStat> = {
    'oop-q1': { box: 3, seen: 4, wrong: 0 },
    'oop-q2': { box: 2, seen: 3, wrong: 1 },
    'oop-q3': { box: 3, seen: 3, wrong: 0 },
    'oop-q4': { box: 2, seen: 2, wrong: 0 },
  };

  const placedGridDecor: PlacedGridDecor[] = [
    { id: 'demo-grid-lantern', decorId: 'lantern_post', col: 4, row: 0, rotation: 0 },
    { id: 'demo-grid-poinsettia', decorId: 'poinsettia', col: 3, row: 4, rotation: 0 },
    { id: 'demo-grid-tea-sign', decorId: 'tea_sign', col: 9, row: 0, rotation: 0 },
  ];

  const baseHotel = createInitialHotelState();
  const seededHotel: HotelState = migrateHotelState({
    ...baseHotel,
    unlockedFloors: 3,
    slotsPerFloor: 4,
    elevatorMaxFloor: 3,
    elevatorTier: 1,
    reputation: 640,
    certifiedStars: 2,
    hotelDay: 7,
    hiredStaff: ['concierge', 'housekeeper', 'bellhop'],
    staffPositions: [
      {
        id: 'concierge',
        instanceId: 'staff-receptionist-1',
        name: 'Mochi',
        role: 'receptionist',
        salaryPerCycle: 22,
        state: 'idle',
        floor: 1,
        x: 0.16,
        targetRoomId: null,
        targetLitterId: null,
      },
      {
        id: 'housekeeper',
        instanceId: 'staff-maid-1',
        name: 'Pippa',
        role: 'maid',
        salaryPerCycle: 16,
        state: 'walking',
        floor: 2,
        x: 0.42,
        targetRoomId: null,
        targetLitterId: null,
      },
      {
        id: 'bellhop',
        instanceId: 'staff-engineer-1',
        name: 'Bramble',
        role: 'engineer',
        salaryPerCycle: 20,
        state: 'idle',
        floor: 3,
        x: 0.35,
        targetRoomId: null,
        targetLitterId: null,
      },
    ],
    rooms: [
      {
        id: 'f2-s0',
        floor: 2,
        slotIndex: 0,
        type: 'rest_room',
        level: 2,
        needsFluff: false,
        occupantGuestId: 'demo-guest-1',
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 94,
        messLevel: 10,
        upkeepPerCycle: 4,
        totalEarned: 88,
        visitsCount: 6,
        statusLight: 'green',
      },
      {
        id: 'f2-s1',
        floor: 2,
        slotIndex: 1,
        type: 'laundry_room',
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 88,
        messLevel: 15,
        upkeepPerCycle: 5,
        totalEarned: 42,
        visitsCount: 7,
        statusLight: 'green',
      },
      {
        id: 'f2-s2',
        floor: 2,
        slotIndex: 2,
        type: 'breathing_spa',
        level: 2,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 96,
        messLevel: 0,
        upkeepPerCycle: 7,
        totalEarned: 76,
        visitsCount: 5,
        statusLight: 'green',
      },
      {
        id: 'f2-s3',
        floor: 2,
        slotIndex: 3,
        type: null,
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 100,
        messLevel: 0,
        upkeepPerCycle: 0,
        totalEarned: 0,
        visitsCount: 0,
        statusLight: 'green',
      },
      {
        id: 'f3-s0',
        floor: 3,
        slotIndex: 0,
        type: 'study_lounge',
        level: 1,
        needsFluff: false,
        occupantGuestId: 'demo-guest-2',
        quizBellActive: true,
        quizBellElapsedSec: 6,
        condition: 91,
        messLevel: 8,
        upkeepPerCycle: 6,
        totalEarned: 58,
        visitsCount: 4,
        statusLight: 'green',
      },
      {
        id: 'f3-s1',
        floor: 3,
        slotIndex: 1,
        type: 'tea_lounge',
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 86,
        messLevel: 12,
        upkeepPerCycle: 7,
        totalEarned: 64,
        visitsCount: 4,
        statusLight: 'green',
      },
      {
        id: 'f3-s2',
        floor: 3,
        slotIndex: 2,
        type: null,
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 100,
        messLevel: 0,
        upkeepPerCycle: 0,
        totalEarned: 0,
        visitsCount: 0,
        statusLight: 'green',
      },
      {
        id: 'f3-s3',
        floor: 3,
        slotIndex: 3,
        type: null,
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 100,
        messLevel: 0,
        upkeepPerCycle: 0,
        totalEarned: 0,
        visitsCount: 0,
        statusLight: 'green',
      },
    ],
    guests: [
      {
        id: 'demo-guest-1',
        visitorId: 'capybara',
        name: 'Kapi',
        targetRoomId: 'f2-s0',
        floor: 2,
        x: 0.25,
        phase: 'staying',
        stayElapsedSec: 22,
        stayDurationSec: 60,
        hasTriggeredBell: false,
      },
      {
        id: 'demo-guest-2',
        visitorId: 'tarsier',
        name: 'Bituin',
        targetRoomId: 'f3-s0',
        floor: 3,
        x: 0.24,
        phase: 'staying',
        stayElapsedSec: 18,
        stayDurationSec: 60,
        hasTriggeredBell: true,
      },
    ],
    reviews: [
      {
        id: 'demo-rev-1',
        visitorId: 'capybara',
        guestName: 'Kapi',
        rating: 3,
        sentiment: 'positive',
        quote: 'Spotless cedar pillows and warm chamomile floating up from the lobby!',
        category: 'cleanliness',
        day: 6,
        createdAtMs: now.getTime() - 3600_000,
      },
      {
        id: 'demo-rev-2',
        visitorId: 'tarsier',
        guestName: 'Bituin',
        rating: 3,
        sentiment: 'positive',
        quote: 'Quiet Study Lounge helped me finish my OOP review without stress.',
        category: 'comfort',
        day: 5,
        createdAtMs: now.getTime() - 7200_000,
      },
      {
        id: 'demo-rev-3',
        visitorId: 'hedgehog',
        guestName: 'Pip',
        rating: 3,
        sentiment: 'positive',
        quote: 'Checked in right away and rode the brass lift straight upstairs!',
        category: 'speed',
        day: 4,
        createdAtMs: now.getTime() - 10800_000,
      },
      {
        id: 'demo-rev-4',
        visitorId: 'fox',
        guestName: 'Clover',
        rating: 2,
        sentiment: 'mixed',
        quote: 'Lovely tea downstairs — would love an Observatory on the top floor someday.',
        category: 'cafe',
        day: 3,
        createdAtMs: now.getTime() - 14400_000,
      },
    ],
    financialHistory: [
      {
        cycleNumber: 1,
        dayLabel: 'Day 1',
        roomIncome: 42,
        serviceIncome: 12,
        cafeIncome: 38,
        staffSalaries: 22,
        roomUpkeep: 14,
        loanInterest: 0,
        netProfit: 56,
        reputation: 495,
        occupancyPct: 50,
      },
      {
        cycleNumber: 2,
        dayLabel: 'Day 2',
        roomIncome: 58,
        serviceIncome: 20,
        cafeIncome: 46,
        staffSalaries: 38,
        roomUpkeep: 19,
        loanInterest: 0,
        netProfit: 67,
        reputation: 520,
        occupancyPct: 60,
      },
      {
        cycleNumber: 3,
        dayLabel: 'Day 3',
        roomIncome: 66,
        serviceIncome: 24,
        cafeIncome: 52,
        staffSalaries: 38,
        roomUpkeep: 24,
        loanInterest: 0,
        netProfit: 80,
        reputation: 548,
        occupancyPct: 65,
      },
      {
        cycleNumber: 4,
        dayLabel: 'Day 4',
        roomIncome: 74,
        serviceIncome: 31,
        cafeIncome: 55,
        staffSalaries: 58,
        roomUpkeep: 29,
        loanInterest: 0,
        netProfit: 73,
        reputation: 575,
        occupancyPct: 72,
      },
      {
        cycleNumber: 5,
        dayLabel: 'Day 5',
        roomIncome: 82,
        serviceIncome: 36,
        cafeIncome: 64,
        staffSalaries: 58,
        roomUpkeep: 29,
        loanInterest: 0,
        netProfit: 95,
        reputation: 612,
        occupancyPct: 80,
      },
      {
        cycleNumber: 6,
        dayLabel: 'Day 6',
        roomIncome: 90,
        serviceIncome: 44,
        cafeIncome: 72,
        staffSalaries: 58,
        roomUpkeep: 29,
        loanInterest: 0,
        netProfit: 119,
        reputation: 640,
        occupancyPct: 85,
      },
    ],
    totalCheckouts: 14,
    totalHotelQuizzes: 4,
  });
  seededHotel.stars = computeHotelStars(seededHotel);

  return {
    profile: { name: 'Gab (Demo)' },
    beans: 240,
    clinicalLanguage: 'en',
    clinicalVitals,
    medicationLogs,
    sleepCheckIns,
    sleepSettings: { ...DEFAULT_SLEEP_SETTINGS, curfewEnabled: true },
    breathingSessions,
    gratitudeNotes,
    calendarEvents: generateFinalsWeekDemoSchedule(now),
    pdfStudyCards,
    studyNotes,
    quizStats,
    placedGridDecor,
    hotel: seededHotel,
  };
}

/**
 * Focused 4-study evidence strip shown inside the Share for Visit popover
 * (sourced directly from research/RESEARCH_AND_PRIOR_ART.md).
 */
export const KEY_EVIDENCE_CITATIONS: readonly ClinicalResearchCitation[] = [
  CLINICAL_RESEARCH_CITATIONS.find((c) => c.id === 'pmid-43084300')!,
  CLINICAL_RESEARCH_CITATIONS.find((c) => c.id === 'pmid-35612886')!,
  CLINICAL_RESEARCH_CITATIONS.find((c) => c.id === 'pmid-30552080')!,
  CLINICAL_RESEARCH_CITATIONS.find((c) => c.id === 'fincham2023')!,
].filter(Boolean);

export const DEFAULT_RECOVERY_MILESTONE_LABELS: readonly string[] = [
  'Got out of bed & drank water',
  '5-minute gentle stretch or walk',
  'Ate a warm, nourishing meal',
  'Took a guilt-free rest break',
];

export interface LastTakenDoseInfo {
  name: string;
  dose?: string;
  takenAtIso: string;
  timeLabel: string;
  dateKey: string;
}

export function getLastTakenDose(
  medicationLogs: readonly MedicationLog[]
): LastTakenDoseInfo | null {
  const taken = medicationLogs.filter((m) => m.taken && m.takenAt);
  if (taken.length === 0) return null;
  const sorted = [...taken].sort((a, b) =>
    (b.takenAt ?? '').localeCompare(a.takenAt ?? '')
  );
  const latest = sorted[0];
  const dt = new Date(latest.takenAt!);
  const timeLabel = Number.isNaN(dt.getTime())
    ? latest.scheduledTime
    : dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return {
    name: latest.name,
    dose: latest.dose,
    takenAtIso: latest.takenAt!,
    timeLabel,
    dateKey: latest.dateKey,
  };
}

export type MedDayStatus = 'taken' | 'upcoming' | 'missed';

export interface MedicationWeekRow {
  key: string;
  name: string;
  dose?: string;
  scheduledTime: string;
  days: Array<{
    dateKey: string;
    label: string;
    status: MedDayStatus;
    isToday: boolean;
  }>;
}

function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildMedicationWeekMatrix(
  medicationLogs: readonly MedicationLog[],
  now: Date = new Date()
): MedicationWeekRow[] {
  const todayKey = localDateKey(now);
  const dayKeys: Array<{ dateKey: string; label: string; isToday: boolean }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const dk = localDateKey(d);
    dayKeys.push({
      dateKey: dk,
      label: d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2),
      isToday: dk === todayKey,
    });
  }

  const groups = new Map<
    string,
    {
      name: string;
      dose?: string;
      scheduledTime: string;
      byDate: Map<string, boolean>;
    }
  >();

  for (const log of medicationLogs) {
    const key = `${log.name.trim().toLowerCase()}|${log.scheduledTime}`;
    const existing = groups.get(key) ?? {
      name: log.name,
      dose: log.dose,
      scheduledTime: log.scheduledTime,
      byDate: new Map<string, boolean>(),
    };
    const prev = existing.byDate.get(log.dateKey) ?? false;
    existing.byDate.set(log.dateKey, prev || log.taken);
    if (!existing.dose && log.dose) existing.dose = log.dose;
    groups.set(key, existing);
  }

  return Array.from(groups.entries()).map(([key, g]) => ({
    key,
    name: g.name,
    dose: g.dose,
    scheduledTime: g.scheduledTime,
    days: dayKeys.map((dk) => {
      const hasEntry = g.byDate.has(dk.dateKey);
      const isTaken = g.byDate.get(dk.dateKey) === true;
      let status: MedDayStatus;
      if (isTaken) status = 'taken';
      else if (dk.isToday) status = 'upcoming';
      else status = hasEntry ? 'missed' : 'upcoming';
      return { ...dk, status };
    }),
  }));
}
