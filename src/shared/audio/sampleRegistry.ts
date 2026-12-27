import type { AmbienceMode, SampleCueSpec, SoundCueId } from './types';

export const SAMPLE_REGISTRY: Record<SoundCueId, SampleCueSpec> = {
  tap: {
    urls: ['/audio/ui/tap-1.mp3', '/audio/ui/tap-2.mp3'],
    baseGain: 0.42,
    cooldownMs: 45,
    pitchJitter: 0.04,
    gainJitter: 0.06,
  },
  soft_error: {
    urls: ['/audio/ui/soft-error.mp3'],
    baseGain: 0.36,
    cooldownMs: 160,
    pitchJitter: 0.03,
  },
  modal_open: {
    urls: ['/audio/ui/modal-open.mp3'],
    baseGain: 0.3,
    cooldownMs: 120,
    pitchJitter: 0.02,
  },
  modal_close: {
    urls: ['/audio/ui/modal-close.mp3'],
    baseGain: 0.28,
    cooldownMs: 120,
    pitchJitter: 0.02,
  },
  footstep: {
    urls: [
      '/audio/world/step-1.mp3',
      '/audio/world/step-2.mp3',
      '/audio/world/step-3.mp3',
    ],
    baseGain: 0.28,
    cooldownMs: 210,
    pitchJitter: 0.08,
    gainJitter: 0.1,
  },
  door_transition: {
    urls: ['/audio/world/door-chime.mp3'],
    baseGain: 0.42,
    cooldownMs: 320,
    pitchJitter: 0.02,
  },
  greeting_owl: {
    urls: ['/audio/world/greeting-owl.mp3'],
    baseGain: 0.42,
    cooldownMs: 450,
    pitchJitter: 0.04,
  },
  greeting_guest: {
    urls: ['/audio/world/greeting-guest.mp3'],
    baseGain: 0.4,
    cooldownMs: 400,
    pitchJitter: 0.05,
  },
  pour: {
    urls: ['/audio/cafe/pour-1.mp3', '/audio/cafe/pour-2.mp3'],
    baseGain: 0.42,
    cooldownMs: 110,
    pitchJitter: 0.04,
  },
  steep_shimmer: {
    urls: ['/audio/cafe/steep-shimmer.mp3'],
    baseGain: 0.48,
    cooldownMs: 260,
  },
  cup_clink: {
    urls: ['/audio/cafe/cup-clink-1.mp3', '/audio/cafe/cup-clink-2.mp3'],
    baseGain: 0.44,
    cooldownMs: 90,
    pitchJitter: 0.05,
  },
  kettle_load: {
    urls: ['/audio/cafe/kettle-load.mp3'],
    baseGain: 0.44,
    cooldownMs: 140,
    pitchJitter: 0.04,
  },
  kettle_ready: {
    urls: ['/audio/cafe/kettle-ready.mp3'],
    baseGain: 0.46,
    cooldownMs: 200,
  },
  water_wash: {
    urls: ['/audio/cafe/water-wash.mp3'],
    baseGain: 0.44,
    cooldownMs: 260,
  },
  trash_soft: {
    urls: ['/audio/cafe/trash-soft.mp3'],
    baseGain: 0.36,
    cooldownMs: 150,
  },
  order_delight: {
    urls: ['/audio/cafe/order-delight.mp3'],
    baseGain: 0.52,
    cooldownMs: 180,
  },
  quiz_success: {
    urls: ['/audio/hotel/quiz-success.mp3'],
    baseGain: 0.5,
    cooldownMs: 180,
  },
  room_bell: {
    urls: ['/audio/hotel/room-bell.mp3'],
    baseGain: 0.48,
    cooldownMs: 240,
  },
  fluff_chime: {
    urls: ['/audio/hotel/fluff-chime.mp3'],
    baseGain: 0.44,
    cooldownMs: 160,
  },
  decor_place: {
    urls: ['/audio/hotel/decor-place.mp3'],
    baseGain: 0.48,
    cooldownMs: 140,
    pitchJitter: 0.04,
  },
  coin_gain: {
    urls: ['/audio/hotel/coin-gain.mp3'],
    baseGain: 0.46,
    cooldownMs: 110,
    pitchJitter: 0.04,
  },
  hotel_upgrade: {
    urls: ['/audio/hotel/hotel-upgrade.mp3'],
    baseGain: 0.52,
    cooldownMs: 260,
  },
  milestone_fanfare: {
    urls: ['/audio/hotel/milestone-fanfare.mp3'],
    baseGain: 0.56,
    cooldownMs: 400,
  },
  care_chime: {
    urls: ['/audio/wellness/care-chime.mp3'],
    baseGain: 0.44,
    cooldownMs: 320,
  },
  breath_inhale: {
    urls: ['/audio/wellness/breath-inhale.mp3'],
    baseGain: 0.44,
    cooldownMs: 350,
  },
  breath_hold: {
    urls: ['/audio/wellness/breath-hold.mp3'],
    baseGain: 0.36,
    cooldownMs: 350,
  },
  breath_exhale: {
    urls: ['/audio/wellness/breath-exhale.mp3'],
    baseGain: 0.42,
    cooldownMs: 350,
  },
  breath_rest: {
    urls: ['/audio/wellness/breath-rest.mp3'],
    baseGain: 0.34,
    cooldownMs: 350,
  },
};

export const AMBIENCE_REGISTRY: Record<
  Exclude<AmbienceMode, 'off'>,
  { readonly url: string; readonly baseGain: number }
> = {
  rain: { url: '/audio/ambience/rain.mp3', baseGain: 0.55 },
  hearth: { url: '/audio/ambience/hearth.mp3', baseGain: 0.58 },
  crickets: { url: '/audio/ambience/crickets.mp3', baseGain: 0.45 },
};

export const PRELOAD_CUES: readonly SoundCueId[] = [
  'tap',
  'cup_clink',
  'footstep',
  'modal_open',
  'modal_close',
  'soft_error',
];
