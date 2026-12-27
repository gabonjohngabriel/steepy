import type { CyclePhase, HealthTrackerId } from '../../types';
import type { ClinicalResearchCitation } from '../../engine/clinical';

export type ClinicalTab = 'brief' | 'vitals' | 'evidence';

export const EVIDENCE_FILTERS: readonly {
  id: 'all' | ClinicalResearchCitation['category'];
  label: string;
}[] = [
  { id: 'all', label: 'All (16)' },
  { id: 'clinical_pgd', label: 'Clinical PGD' },
  { id: 'adherence_design', label: 'Adherence & Design' },
  { id: 'burnout_recovery', label: 'Burnout & Breathwork' },
] as const;

export const EVIDENCE_CATEGORY_META: Record<
  ClinicalResearchCitation['category'],
  { label: string; className: string }
> = {
  clinical_pgd: {
    label: 'Clinical PGD',
    className: 'border-[#6FB07B] bg-[#E1F2E4] text-[#245130]',
  },
  adherence_design: {
    label: 'Adherence',
    className: 'border-[#9C7AB8]/60 bg-[#ECE7FA] text-[#4C3B78]',
  },
  burnout_recovery: {
    label: 'Burnout & Recovery',
    className: 'border-[#D99B30] bg-[#FFF1B8] text-[#5C3D12]',
  },
};


export function bandBadgeClass(band: string): string {
  if (band === 'crisis' || band === 'low') {
    return 'border-[#C95647] bg-[#FCE4DF] text-[#7D2418]';
  }
  if (band === 'stage2' || band === 'diabetes_range') {
    return 'border-[#D47452] bg-[#F9DDD0] text-[#7D3A22]';
  }
  if (band === 'stage1' || band === 'elevated' || band === 'prediabetes') {
    return 'border-[#D99B30] bg-[#FFF1B8] text-[#5C3D12]';
  }
  return 'border-[#6FB07B] bg-[#E1F2E4] text-[#245130]';
}

export const TRACKER_SHELF_ITEMS: readonly {
  id: HealthTrackerId;
  label: string;
}[] = [
  { id: 'bp', label: 'BP' },
  { id: 'glucose', label: 'Glucose' },
  { id: 'weight', label: 'Weight' },
  { id: 'medications', label: 'Meds' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'cycle', label: 'Cycle' },
] as const;

export const CYCLE_PHASE_OPTIONS: readonly { id: CyclePhase; label: string }[] = [
  { id: 'menstrual', label: 'Menstrual' },
  { id: 'follicular', label: 'Follicular' },
  { id: 'ovulation', label: 'Ovulation' },
  { id: 'luteal', label: 'Luteal' },
  { id: 'tracking', label: 'Tracking' },
] as const;

export const CYCLE_ENERGY_OPTIONS: readonly {
  id: 'low' | 'steady' | 'high';
  label: string;
}[] = [
  { id: 'low', label: 'Low' },
  { id: 'steady', label: 'Steady' },
  { id: 'high', label: 'High' },
] as const;

export async function buildSampleBpMonitorBlob(): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#E8EFE6';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#2A3A2E';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
    ctx.fillStyle = '#18241B';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('SYS / DIA  (mm Hg)', 34, 58);
    ctx.font = 'bold 64px monospace';
    ctx.fillText('128 / 82', 34, 132);
    ctx.font = 'bold 34px monospace';
    ctx.fillText('PUL 72', 34, 196);
    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    );
  } catch {
    return null;
  }
}
