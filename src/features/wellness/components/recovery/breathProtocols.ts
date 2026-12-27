export type RecoveryTab = 'breathe' | 'sleep_breathe' | 'jar';

export interface BreathStep {
  id: string;
  label: string;
  hint: string;
  durationSec: number;
  orbScale: number;
  orbCoreHex: string;
  orbGlowHex: string;
  tone: 'inhale' | 'hold' | 'exhale' | 'rest';
}

export interface BreathProtocol {
  name: string;
  shortLabel: string;
  patternText: string;
  targetCycles: number;
  cycleSeconds: number;
  accentBg: string;
  accentText: string;
  buttonBg: string;
  buttonText: string;
  scienceTitle: string;
  scienceBody: string;
  steps: readonly BreathStep[];
}

export const PROTOCOLS: Record<'breathe' | 'sleep_breathe', BreathProtocol> = {
  breathe: {
    name: '60s Cyclic Sigh',
    shortLabel: 'Cyclic Sigh',
    patternText: 'Inhale 3s → Top-Up 1s → Long Exhale 6s',
    targetCycles: 6,
    cycleSeconds: 10,
    accentBg: '#EAF6EC',
    accentText: '#245130',
    buttonBg: '#6FB07B',
    buttonText: '#FFFBF0',
    scienceTitle: 'Fincham et al. (2023) & 2026 Cyclic Sighing Study:',
    scienceBody:
      'A double nasal inhale followed by a slow, extended exhale rapidly activates vagal calming and reduces acute stress in just 60 seconds.',
    steps: [
      {
        id: 'inhale_1',
        label: 'Inhale...',
        hint: 'Fill your lungs gently through your nose…',
        durationSec: 3,
        orbScale: 1.14,
        orbCoreHex: '#84C991',
        orbGlowHex: '#6FB07B',
        tone: 'inhale',
      },
      {
        id: 'inhale_2',
        label: 'Top-Up...',
        hint: 'One quick extra sip of air right at the top!',
        durationSec: 1,
        orbScale: 1.28,
        orbCoreHex: '#F9D36B',
        orbGlowHex: '#F6C453',
        tone: 'hold',
      },
      {
        id: 'exhale_long',
        label: 'Long Exhale...',
        hint: 'Sigh it out smoothly and completely through your mouth…',
        durationSec: 6,
        orbScale: 0.82,
        orbCoreHex: '#8BBAD8',
        orbGlowHex: '#6B9FC4',
        tone: 'exhale',
      },
    ],
  },
  sleep_breathe: {
    name: '4-7-8 Sleep Breath',
    shortLabel: '4-7-8 Sleep',
    patternText: 'Inhale 4s → Hold 7s → Long Exhale 8s',
    targetCycles: 4,
    cycleSeconds: 19,
    accentBg: '#E6EBFA',
    accentText: '#2F3F72',
    buttonBg: '#5B6FA8',
    buttonText: '#FFFBF0',
    scienceTitle: 'Bedtime Twilight Wind-Down:',
    scienceBody:
      'A 7-second gentle hold and 8-second exhale slows your pulse and quiets racing thoughts before sleep. All café & hotel timers pause while you breathe.',
    steps: [
      {
        id: 'sleep_inhale',
        label: 'Inhale...',
        hint: 'Breathe in softly through your nose for 4 seconds…',
        durationSec: 4,
        orbScale: 1.16,
        orbCoreHex: '#8FA5DE',
        orbGlowHex: '#6B82C4',
        tone: 'inhale',
      },
      {
        id: 'sleep_hold',
        label: 'Hold...',
        hint: 'Rest softly at the top — let your jaw and shoulders melt…',
        durationSec: 7,
        orbScale: 1.24,
        orbCoreHex: '#B19CD9',
        orbGlowHex: '#8D78BA',
        tone: 'hold',
      },
      {
        id: 'sleep_exhale',
        label: 'Long Exhale...',
        hint: 'Exhale in a long, soothing twilight stream for 8 seconds…',
        durationSec: 8,
        orbScale: 0.78,
        orbCoreHex: '#667BB8',
        orbGlowHex: '#4E629E',
        tone: 'exhale',
      },
    ],
  },
};
