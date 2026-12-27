import type { ReactNode } from 'react';
import type { AmbienceMode } from '@/shared/utils/sound';

export const CALM_STYLE = {
  bright: { bar: 'bg-[#6FB07B]', label: 'Calm' },
  dim: { bar: 'bg-[#F6C453]', label: 'Dimming' },
  low: { bar: 'bg-[#D47452]', label: 'Low' },
} as const;

export const AMBIENCE_OPTIONS: readonly {
  mode: AmbienceMode;
  label: string;
  emoji: string;
}[] = [
  { mode: 'off', label: 'Off', emoji: '🔇' },
  { mode: 'rain', label: 'Gentle Rain', emoji: '🌧️' },
  { mode: 'hearth', label: 'Café Hearth', emoji: '🔥' },
  { mode: 'crickets', label: 'Night Crickets', emoji: '🌙' },
];

export const HORIZON_GRADIENT =
  'linear-gradient(90deg, #1E2448 0%, #3E3A6E 18%, #F4A576 26%, #9AD0EC 38%, #77C4EA 54%, #F4B46A 72%, #DF6F63 79%, #3D3566 86%, #1E2448 100%)';

export interface SteepHudOverlayProps {
  owlToast: string | null;
  onDismissOwlToast: () => void;
  onOpenPhone: () => void;
  onOpenRadialWheel: () => void;
  onOpenBrewStation: () => void;
  onOpenBrewGuest: (guestId: string) => void;
  onClickSeatedGuest: (guestId: string) => void;
  onOpenNotes: () => void;
  onOpenBreathe: () => void;
  onOpenSleep: () => void;
  onOpenDemo: () => void;
  onResumeStudy: () => void;
  activeView?: 'health' | 'cafe' | 'tower';
  cameraViewMode: 'cafe' | 'tower';
  onChangeView?: (view: 'health' | 'cafe' | 'tower') => void;
  onToggleCameraView: (mode: 'cafe' | 'tower') => void;
  onOpenNotifications?: () => void;
  onOpenShortcuts?: () => void;
  unreadNotificationsCount?: number;
  onOpenCertification?: () => void;
  onTriggerScholarQuiz?: (guestId: string) => void;
  onOpenClinical?: (tab?: 'brief' | 'vitals' | 'evidence') => void;
  onSwitchCafeMode?: (mode: 'review' | 'relax') => void;
  comboStreak?: number;
  isBedtimeLocked?: boolean;
  topCenterKitchenSlot?: ReactNode;
}
