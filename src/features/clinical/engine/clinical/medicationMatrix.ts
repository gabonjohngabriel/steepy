import type { MedicationLog } from '../../types';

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

