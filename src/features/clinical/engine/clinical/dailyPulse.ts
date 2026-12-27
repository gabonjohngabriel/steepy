import type { CareAlertState, ClinicalVitalLog, CycleCheckIn, DailyHealthPulse, HealthTrackerId, MedicationLog } from '../../types';
import type { SleepCheckIn } from '@/features/wellness/types';
import { addDays, isFinitePositive, toLocalDateKey } from './classifiers';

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

