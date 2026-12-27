import type { BpBand, ClinicalAttentionFlag, ClinicalLanguage, GlucoseBand } from '../../types';
import { CLINICAL_DISCLAIMER } from './constants';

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
