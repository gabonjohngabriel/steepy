import type { CareAlertState, ClinicalVitalLog, MedicationLog } from '../../types';
import { isFinitePositive, toLocalDateKey } from './classifiers';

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

