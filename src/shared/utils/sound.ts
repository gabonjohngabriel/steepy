export type AmbienceMode = 'off' | 'rain' | 'hearth' | 'crickets';

let audioCtx: AudioContext | null = null;
let currentAmbienceMode: AmbienceMode = 'off';
let activeAmbienceCleanup: (() => void) | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  startOffsetSec = 0,
  type: OscillatorType = 'sine',
  peakGain = 0.08,
  endFreq?: number
): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, endFreq),
      now + durationSec
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.03);
}

/* ============================================================================
 * 100% Offline Web Audio Cozy Ambience Controller
 * ========================================================================== */

function createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // Soft brown/pinkish noise smoothing
    last = (last + 0.04 * white) / 1.04;
    data[i] = last * 3.2;
  }
  return buffer;
}

function stopActiveAmbience(): void {
  if (activeAmbienceCleanup) {
    try {
      activeAmbienceCleanup();
    } catch {
      // ignore teardown errors
    }
    activeAmbienceCleanup = null;
  }
}

export function getAmbienceMode(): AmbienceMode {
  return currentAmbienceMode;
}

/**
 * Starts or switches the 100% offline procedural Web Audio cozy soundscape:
 * - 'rain': soft filtered gentle rain patter
 * - 'hearth': warm low café hearth rumble + subtle crackle
 * - 'crickets': soft twilight woodland drone + gentle periodic cricket shimmer
 * - 'off': cleanly disconnects and stops all ambience nodes
 */
export function setAmbienceMode(mode: AmbienceMode, soundEnabled: boolean): void {
  currentAmbienceMode = mode;
  stopActiveAmbience();

  if (!soundEnabled || mode === 'off') return;
  const ctx = getCtx();
  if (!ctx) return;

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  masterGain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 0.6);
  masterGain.connect(ctx.destination);

  const stoppers: Array<() => void> = [];

  if (mode === 'rain') {
    const source = ctx.createBufferSource();
    source.buffer = createNoiseBuffer(ctx, 3);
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
    source.buffer = createNoiseBuffer(ctx, 3);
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
    drone.frequency.value = 196; // G3 soft night hum
    droneGain.gain.value = 0.18;
    drone.connect(droneGain);
    droneGain.connect(masterGain);
    drone.start();

    const intervalId = window.setInterval(() => {
      if (currentAmbienceMode !== 'crickets') return;
      playTone(3950, 0.08, 0, 'sine', 0.008);
      playTone(4020, 0.08, 0.11, 'sine', 0.008);
    }, 2800);

    stoppers.push(() => {
      window.clearInterval(intervalId);
      drone.stop();
      drone.disconnect();
      droneGain.disconnect();
    });
  }

  activeAmbienceCleanup = () => {
    for (const stop of stoppers) stop();
    masterGain.disconnect();
  };
}

/* ============================================================================
 * Tactile Café & Steepy Hotel Sound Effects
 * ========================================================================== */

/** Gentle soft wooden tap */
export function playTapSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(340, 0.08, 0, 'triangle', 0.045, 290);
}

/** Soft rising liquid pour droplet cue during hold-to-pour */
export function playPourSound(enabled: boolean, fillProgress01 = 0.5): void {
  if (!enabled) return;
  const clamped = Math.max(0, Math.min(1, fillProgress01));
  const baseFreq = 260 + clamped * 320;
  playTone(baseFreq, 0.11, 0, 'sine', 0.04, baseFreq * 1.18);
  playTone(baseFreq * 1.5, 0.07, 0.03, 'triangle', 0.025, baseFreq * 1.65);
}

/** Warm golden shimmer when pour hits the glowing steep sweet spot */
export function playSteepShimmer(enabled: boolean): void {
  if (!enabled) return;
  playTone(659.25, 0.22, 0, 'sine', 0.055); // E5
  playTone(783.99, 0.26, 0.07, 'sine', 0.055); // G5
  playTone(1046.5, 0.34, 0.14, 'triangle', 0.05); // C6
}

/** Crisp ceramic teacup clink when adding garnish or setting cup down */
export function playCupClink(enabled: boolean): void {
  if (!enabled) return;
  playTone(1320, 0.12, 0, 'sine', 0.045, 1280);
  playTone(1760, 0.16, 0.025, 'triangle', 0.03, 1700);
}

/** Calm harmonic tone cue for Cyclic Sigh / 4-7-8 / Box breathing phases */
export function playBreathTone(
  enabled: boolean,
  phase: 'inhale' | 'hold' | 'exhale' | 'rest' = 'inhale'
): void {
  if (!enabled) return;
  switch (phase) {
    case 'inhale':
      playTone(329.63, 0.65, 0, 'sine', 0.05, 392.0); // E4 -> G4
      break;
    case 'hold':
      playTone(392.0, 0.45, 0, 'sine', 0.04); // G4
      break;
    case 'exhale':
      playTone(392.0, 0.7, 0, 'sine', 0.05, 293.66); // G4 -> D4
      break;
    case 'rest':
      playTone(261.63, 0.5, 0, 'sine', 0.035); // C4
      break;
  }
}

/** Resonant singing-bowl breath cue alias */
export const playBreathCue = playBreathTone;

/** Joyful cozy chord when a woodland visitor receives their drink */
export function playOrderDelight(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.24, 0, 'triangle', 0.065); // C5
  playTone(659.25, 0.28, 0.09, 'triangle', 0.065); // E5
  playTone(783.99, 0.36, 0.18, 'sine', 0.07); // G5
  playTone(1046.5, 0.44, 0.27, 'sine', 0.055); // C6
}

/** Bright encouraging chime when answering a Note/Schedule quiz correctly */
export function playQuizSuccess(enabled: boolean): void {
  if (!enabled) return;
  playTone(587.33, 0.18, 0, 'triangle', 0.06); // D5
  playTone(739.99, 0.2, 0.08, 'triangle', 0.06); // F#5
  playTone(880.0, 0.28, 0.16, 'sine', 0.065); // A5
  playTone(1174.66, 0.34, 0.24, 'sine', 0.055); // D6
}

/** Gentle golden brass hotel service bell for Steepy Hotel Room Bells */
export function playRoomBell(enabled: boolean): void {
  if (!enabled) return;
  playTone(1567.98, 0.35, 0, 'sine', 0.05); // G6
  playTone(2349.32, 0.28, 0.02, 'triangle', 0.025); // D7 overtone
}

/** Soft pillow-fluff puff + sparkle chime (+4 Beans) */
export function playFluffChime(enabled: boolean): void {
  if (!enabled) return;
  playTone(440, 0.14, 0, 'triangle', 0.045, 523.25);
  playTone(659.25, 0.2, 0.08, 'sine', 0.05);
}

/** Tactile wooden thock + sparkle when placing decor on a 3D anchor */
export function playDecorPlace(enabled: boolean): void {
  if (!enabled) return;
  playTone(240, 0.09, 0, 'triangle', 0.055, 190);
  playTone(587.33, 0.22, 0.05, 'sine', 0.055); // D5
  playTone(880.0, 0.32, 0.12, 'sine', 0.06); // A5
}

/** Calm, non-jarring two-note care chime */
export function playCareChime(enabled: boolean): void {
  if (!enabled) return;
  playTone(440, 0.32, 0, 'sine', 0.055);
  playTone(392, 0.42, 0.18, 'sine', 0.045);
}

/** Legacy-friendly aliases */
export const playBrewChime = playOrderDelight;
export const playDecorChime = playDecorPlace;
