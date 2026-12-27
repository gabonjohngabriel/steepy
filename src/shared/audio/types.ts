export type AmbienceMode = 'off' | 'rain' | 'hearth' | 'crickets';

export type SoundCueId =
  | 'tap'
  | 'pour'
  | 'steep_shimmer'
  | 'cup_clink'
  | 'breath_inhale'
  | 'breath_hold'
  | 'breath_exhale'
  | 'breath_rest'
  | 'order_delight'
  | 'quiz_success'
  | 'room_bell'
  | 'fluff_chime'
  | 'decor_place'
  | 'care_chime'
  | 'footstep'
  | 'door_transition'
  | 'kettle_load'
  | 'kettle_ready'
  | 'water_wash'
  | 'trash_soft'
  | 'coin_gain'
  | 'milestone_fanfare'
  | 'hotel_upgrade'
  | 'soft_error'
  | 'modal_open'
  | 'modal_close'
  | 'greeting_owl'
  | 'greeting_guest';

export type BreathPhase = 'inhale' | 'hold' | 'exhale' | 'rest';
export type GreetingVoice = 'owl' | 'guest';

export interface AudioSettingsSnapshot {
  soundEnabled: boolean;
  sfxVolume: number;
  ambienceVolume: number;
  ambienceMode: AmbienceMode;
}

export interface SampleCueSpec {
  readonly urls: readonly string[];
  readonly baseGain: number;
  readonly cooldownMs: number;
  readonly pitchJitter?: number;
  readonly gainJitter?: number;
}
