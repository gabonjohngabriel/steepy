import { BURNOUT_RESEARCH_CITATIONS } from '@/features/wellness/engine';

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

export const KEY_EVIDENCE_CITATIONS: readonly ClinicalResearchCitation[] = [
  CLINICAL_RESEARCH_CITATIONS.find((c) => c.id === 'pmid-43084300')!,
  CLINICAL_RESEARCH_CITATIONS.find((c) => c.id === 'pmid-35612886')!,
  CLINICAL_RESEARCH_CITATIONS.find((c) => c.id === 'pmid-30552080')!,
  CLINICAL_RESEARCH_CITATIONS.find((c) => c.id === 'fincham2023')!,
].filter(Boolean);
