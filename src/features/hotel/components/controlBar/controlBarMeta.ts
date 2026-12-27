import type { HotelBuildCategory, HotelRoomStatusLight } from '../../types';

export type HotelToolMode = 'select' | 'build' | 'demolish';

export const BUILD_CATEGORIES: readonly {
  id: HotelBuildCategory;
  label: string;
  emoji: string;
}[] = [
  { id: 'rooms', label: 'Rooms', emoji: '🛏️' },
  { id: 'service', label: 'Service', emoji: '🧺' },
  { id: 'lounges', label: 'Lounges', emoji: '🫖' },
  { id: 'elevators', label: 'Elevators', emoji: '🛗' },
  { id: 'wellness', label: 'Wellness', emoji: '♨️' },
  { id: 'entertainment', label: 'Fun', emoji: '🔭' },
];

export const STATUS_ORB_STYLE: Record<
  HotelRoomStatusLight,
  { dot: string; label: string; pill: string }
> = {
  green: {
    dot: 'bg-[#4CAF6E]',
    label: 'Ready',
    pill: 'border-[#6FB07B] bg-[#EAF6EC] text-[#245130]',
  },
  yellow: {
    dot: 'bg-[#F6C453]',
    label: 'Needs Care',
    pill: 'border-[#E5B84B] bg-[#FFF5CC] text-[#7D4F12]',
  },
  red: {
    dot: 'bg-[#D9534F]',
    label: 'Urgent',
    pill: 'border-[#D9534F] bg-[#FCE4E4] text-[#8E2A2A]',
  },
};
