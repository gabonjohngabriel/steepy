import type { ReactNode } from 'react';
import { Building2 } from 'lucide-react';
import type { DailySleepHoursBucket, SleepQuality, WellnessMilestoneId } from '../../types';
import { SLEEP_CHECKIN_CALM_DELTA } from '../../engine/sleepEngine';
import {
  BeanIcon,
  BreatheWindIcon,
  CalmLeafIcon,
  DrinkCupSvg,
  NotesBookIcon,
  SleepMoonIcon,
  StarBadgeIcon,
  StopwatchIcon,
} from '@/shared/ui/icons';

export type MilestoneFilter = 'all' | 'wellness' | 'hotel';

export const SLEEP_QUALITY_OPTIONS: readonly {
  id: SleepQuality;
  label: string;
  emoji: string;
  bg: string;
  hint: string;
}[] = [
  {
    id: 'rested',
    label: 'Rested',
    emoji: '☀️',
    bg: '#DCF0E0',
    hint: `+${SLEEP_CHECKIN_CALM_DELTA.rested} Calm`,
  },
  {
    id: 'okay',
    label: 'Okay',
    emoji: '🌤️',
    bg: '#FFF1B8',
    hint: `+${SLEEP_CHECKIN_CALM_DELTA.okay} Calm`,
  },
  {
    id: 'tired',
    label: 'Tired',
    emoji: '🌙',
    bg: '#DCE3F9',
    hint: `+${SLEEP_CHECKIN_CALM_DELTA.tired} Calm`,
  },
];

export const HOURS_BUCKET_NUM: Record<DailySleepHoursBucket, number> = {
  '<5h': 4.5,
  '5-6h': 5.5,
  '7-8h': 7.5,
  '8h+': 8.5,
};

export const MILESTONE_VISUALS: Record<
  WellnessMilestoneId,
  { icon: ReactNode; accentHex: string }
> = {
  first_shift: {
    icon: <StopwatchIcon size={30} />,
    accentHex: '#F6C453',
  },
  calm_breather: {
    icon: <BreatheWindIcon size={30} />,
    accentHex: '#6FB07B',
  },
  note_reader: {
    icon: <NotesBookIcon size={30} />,
    accentHex: '#D47452',
  },
  bedtime_keeper: {
    icon: <SleepMoonIcon size={30} />,
    accentHex: '#5B6FA8',
  },
  morning_check: {
    icon: <CalmLeafIcon size={30} />,
    accentHex: '#6FB07B',
  },
  relax_ritual: {
    icon: <DrinkCupSvg base="lavender" size={32} />,
    accentHex: '#8E75B0',
  },
  decor_cozy: {
    icon: <StarBadgeIcon size={30} />,
    accentHex: '#E0913F',
  },
  steady_barista: {
    icon: <BeanIcon size={28} />,
    accentHex: '#C87B3C',
  },
  innkeeper_first_floor: {
    icon: <Building2 className="h-7 w-7 text-[#D47452]" />,
    accentHex: '#D47452',
  },
  room_service_scholar: {
    icon: <NotesBookIcon size={30} />,
    accentHex: '#6FB07B',
  },
  sanctuary_architect: {
    icon: <BreatheWindIcon size={30} />,
    accentHex: '#5B8FB9',
  },
  five_star_inn: {
    icon: <StarBadgeIcon size={32} />,
    accentHex: '#F6C453',
  },
};

export function toTimeInputValue(hour: number, minute: number): string {
  const hh = String(Math.max(0, Math.min(23, Math.floor(hour)))).padStart(
    2,
    '0'
  );
  const mm = String(Math.max(0, Math.min(59, Math.floor(minute)))).padStart(
    2,
    '0'
  );
  return `${hh}:${mm}`;
}

export function parseTimeInput(value: string): { hour: number; minute: number } | null {
  const parts = value.split(':');
  if (parts.length !== 2) return null;
  const hour = Number(parts[0]);
  const minute = Number(parts[1]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  return {
    hour: Math.max(0, Math.min(23, Math.floor(hour))),
    minute: Math.max(0, Math.min(59, Math.floor(minute))),
  };
}
