import type { AmbienceMode, SoundCueId } from './types';
import { getAudioContext, getAmbienceBus, getSfxBus } from './audioContext';

function playWarmTone(
  freq: number,
  durationSec: number,
  startOffsetSec = 0,
  type: OscillatorType = 'sine',
  peakGain = 0.08,
  endFreq?: number,
  destination?: AudioNode | null
): void {
  const ctx = getAudioContext();
  const target = destination ?? getSfxBus();
  if (!ctx || !target) return;

  try {
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        now + durationSec
      );
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'triangle' ? 2200 : 3200, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  } catch {
    // ignore Web Audio failures so SFX fallbacks never interrupt gameplay
  }
}

export function createSoftNoiseBuffer(
  ctx: AudioContext,
  seconds = 2.5
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    data[i] = last * 3.1;
  }
  return buffer;
}

function playNoiseBurst(
  durationSec: number,
  centerFreq: number,
  q: number,
  peakGain: number,
  startOffsetSec = 0
): void {
  const ctx = getAudioContext();
  const bus = getSfxBus();
  if (!ctx || !bus) return;

  try {
    const now = ctx.currentTime + startOffsetSec;
    const source = ctx.createBufferSource();
    source.buffer = createSoftNoiseBuffer(ctx, Math.max(0.25, durationSec + 0.1));

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    source.start(now);
    source.stop(now + durationSec + 0.03);
  } catch {
    // ignore Web Audio failures so SFX fallbacks never interrupt gameplay
  }
}

export function playProceduralFallback(
  cueId: SoundCueId,
  options?: { fillProgress01?: number }
): void {
  switch (cueId) {
    case 'tap':
      playWarmTone(340, 0.07, 0, 'triangle', 0.048, 280);
      return;
    case 'pour': {
      const clamped = Math.max(0, Math.min(1, options?.fillProgress01 ?? 0.5));
      const baseFreq = 260 + clamped * 320;
      playWarmTone(baseFreq, 0.11, 0, 'sine', 0.045, baseFreq * 1.18);
      playWarmTone(baseFreq * 1.5, 0.07, 0.03, 'triangle', 0.028, baseFreq * 1.65);
      return;
    }
    case 'steep_shimmer':
      playWarmTone(659.25, 0.24, 0, 'sine', 0.055);
      playWarmTone(783.99, 0.28, 0.07, 'sine', 0.055);
      playWarmTone(1046.5, 0.36, 0.14, 'triangle', 0.045);
      return;
    case 'cup_clink':
      playWarmTone(1320, 0.11, 0, 'sine', 0.045, 1280);
      playWarmTone(1760, 0.15, 0.02, 'triangle', 0.028, 1700);
      return;
    case 'breath_inhale':
      playWarmTone(329.63, 0.65, 0, 'sine', 0.05, 392.0);
      return;
    case 'breath_hold':
      playWarmTone(392.0, 0.45, 0, 'sine', 0.04);
      return;
    case 'breath_exhale':
      playWarmTone(392.0, 0.72, 0, 'sine', 0.05, 293.66);
      return;
    case 'breath_rest':
      playWarmTone(261.63, 0.52, 0, 'sine', 0.035);
      return;
    case 'order_delight':
      playWarmTone(523.25, 0.24, 0, 'triangle', 0.06);
      playWarmTone(659.25, 0.28, 0.08, 'triangle', 0.06);
      playWarmTone(783.99, 0.36, 0.16, 'sine', 0.065);
      playWarmTone(1046.5, 0.44, 0.25, 'sine', 0.05);
      return;
    case 'quiz_success':
      playWarmTone(587.33, 0.18, 0, 'triangle', 0.055);
      playWarmTone(739.99, 0.2, 0.08, 'triangle', 0.055);
      playWarmTone(880.0, 0.28, 0.16, 'sine', 0.06);
      playWarmTone(1174.66, 0.34, 0.24, 'sine', 0.05);
      return;
    case 'room_bell':
      playWarmTone(1567.98, 0.38, 0, 'sine', 0.05);
      playWarmTone(2349.32, 0.28, 0.02, 'triangle', 0.024);
      return;
    case 'fluff_chime':
      playWarmTone(440, 0.14, 0, 'triangle', 0.045, 523.25);
      playWarmTone(659.25, 0.2, 0.08, 'sine', 0.048);
      return;
    case 'decor_place':
      playWarmTone(240, 0.09, 0, 'triangle', 0.055, 190);
      playWarmTone(587.33, 0.22, 0.05, 'sine', 0.05);
      playWarmTone(880.0, 0.32, 0.12, 'sine', 0.055);
      return;
    case 'care_chime':
      playWarmTone(440, 0.34, 0, 'sine', 0.052);
      playWarmTone(392, 0.44, 0.18, 'sine', 0.042);
      return;
    case 'footstep':
      playNoiseBurst(0.065, 360 + Math.random() * 90, 1.4, 0.05);
      playWarmTone(140 + Math.random() * 25, 0.055, 0, 'triangle', 0.03, 95);
      return;
    case 'door_transition':
      playWarmTone(280, 0.14, 0, 'triangle', 0.04, 210);
      playWarmTone(880, 0.28, 0.06, 'sine', 0.038);
      playWarmTone(1174.66, 0.34, 0.13, 'sine', 0.03);
      return;
    case 'kettle_load':
      playWarmTone(260, 0.11, 0, 'triangle', 0.05, 195);
      playNoiseBurst(0.14, 1600, 1.1, 0.025, 0.03);
      return;
    case 'kettle_ready':
      playWarmTone(783.99, 0.24, 0, 'sine', 0.048, 987.77);
      playWarmTone(1174.66, 0.34, 0.12, 'sine', 0.045);
      return;
    case 'water_wash':
      playNoiseBurst(0.28, 1250, 0.85, 0.055);
      playWarmTone(520, 0.14, 0.06, 'sine', 0.025, 690);
      return;
    case 'trash_soft':
      playNoiseBurst(0.14, 520, 0.9, 0.04);
      playWarmTone(190, 0.1, 0, 'triangle', 0.035, 130);
      return;
    case 'coin_gain':
      playWarmTone(987.77, 0.12, 0, 'sine', 0.05);
      playWarmTone(1318.51, 0.22, 0.06, 'sine', 0.055);
      return;
    case 'milestone_fanfare':
      playWarmTone(523.25, 0.18, 0, 'triangle', 0.055);
      playWarmTone(659.25, 0.18, 0.08, 'triangle', 0.055);
      playWarmTone(783.99, 0.22, 0.16, 'triangle', 0.055);
      playWarmTone(1046.5, 0.42, 0.24, 'sine', 0.06);
      return;
    case 'hotel_upgrade':
      playWarmTone(220, 0.08, 0, 'triangle', 0.05, 180);
      playWarmTone(440, 0.18, 0.06, 'triangle', 0.05);
      playWarmTone(659.25, 0.26, 0.14, 'sine', 0.055);
      playWarmTone(880, 0.34, 0.22, 'sine', 0.05);
      return;
    case 'soft_error':
      playWarmTone(210, 0.12, 0, 'triangle', 0.048, 155);
      return;
    case 'modal_open':
      playWarmTone(340, 0.1, 0, 'sine', 0.03, 520);
      return;
    case 'modal_close':
      playWarmTone(420, 0.09, 0, 'sine', 0.025, 290);
      return;
    case 'greeting_owl':
      playWarmTone(440, 0.13, 0, 'sine', 0.045, 370);
      playWarmTone(392, 0.18, 0.11, 'sine', 0.038, 349.23);
      return;
    case 'greeting_guest':
      playWarmTone(660, 0.08, 0, 'sine', 0.038, 790);
      playWarmTone(760, 0.11, 0.07, 'sine', 0.035, 860);
      return;
  }
}

export function startProceduralAmbience(
  mode: Exclude<AmbienceMode, 'off'>,
  isStillActive: () => boolean
): (() => void) | null {
  const ctx = getAudioContext();
  const bus = getAmbienceBus();
  if (!ctx || !bus) return null;

  let masterGain: GainNode;
  const stoppers: Array<() => void> = [];

  try {
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 0.6);
    masterGain.connect(bus);

    if (mode === 'rain') {
      const source = ctx.createBufferSource();
      source.buffer = createSoftNoiseBuffer(ctx, 3);
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.65;

      source.connect(filter);
      filter.connect(masterGain);
      source.start();
      stoppers.push(() => {
        source.stop();
        source.disconnect();
        filter.disconnect();
      });
    } else if (mode === 'hearth') {
      const source = ctx.createBufferSource();
      source.buffer = createSoftNoiseBuffer(ctx, 3);
      source.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 260;

      source.connect(lowpass);
      lowpass.connect(masterGain);
      source.start();
      stoppers.push(() => {
        source.stop();
        source.disconnect();
        lowpass.disconnect();
      });
    } else if (mode === 'crickets') {
      const drone = ctx.createOscillator();
      const droneGain = ctx.createGain();
      drone.type = 'sine';
      drone.frequency.value = 196;
      droneGain.gain.value = 0.16;
      drone.connect(droneGain);
      droneGain.connect(masterGain);
      drone.start();

      const intervalId = window.setInterval(() => {
        if (!isStillActive()) return;
        playWarmTone(3950, 0.08, 0, 'sine', 0.016, undefined, masterGain);
        playWarmTone(4020, 0.08, 0.11, 'sine', 0.016, undefined, masterGain);
      }, 2800);

      stoppers.push(() => {
        window.clearInterval(intervalId);
        drone.stop();
        drone.disconnect();
        droneGain.disconnect();
      });
    }
  } catch {
    for (const stop of stoppers) {
      try {
        stop();
      } catch {
        // ignore teardown errors
      }
    }
    return null;
  }

  return () => {
    for (const stop of stoppers) {
      try {
        stop();
      } catch {
        // ignore teardown errors
      }
    }
    try {
      masterGain.disconnect();
    } catch {
      // ignore teardown errors
    }
  };
}
