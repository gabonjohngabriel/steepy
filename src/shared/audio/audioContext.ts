import type { AudioSettingsSnapshot } from './types';

export const DEFAULT_SFX_VOLUME = 0.8;
export const DEFAULT_AMBIENCE_VOLUME = 0.45;

export function clampVolume01(value: number, fallback = 1): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

let audioCtx: AudioContext | null = null;
let sfxBus: GainNode | null = null;
let ambienceBus: GainNode | null = null;
let unlockInstalled = false;
let onFirstUnlock: (() => void) | null = null;
let unlockedOnce = false;

let settings: AudioSettingsSnapshot = {
  soundEnabled: true,
  sfxVolume: DEFAULT_SFX_VOLUME,
  ambienceVolume: DEFAULT_AMBIENCE_VOLUME,
  ambienceMode: 'off',
};

function resolveAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  return ctor ?? null;
}

function applyBusGains(): void {
  if (!audioCtx || !sfxBus || !ambienceBus) return;
  const now = audioCtx.currentTime;
  const sfxTarget = settings.soundEnabled ? settings.sfxVolume : 0;
  const ambTarget = settings.soundEnabled ? settings.ambienceVolume : 0;

  try {
    sfxBus.gain.cancelScheduledValues(now);
    sfxBus.gain.setValueAtTime(sfxBus.gain.value, now);
    sfxBus.gain.linearRampToValueAtTime(sfxTarget, now + 0.03);
  } catch {
    sfxBus.gain.value = sfxTarget;
  }

  try {
    ambienceBus.gain.cancelScheduledValues(now);
    ambienceBus.gain.setValueAtTime(ambienceBus.gain.value, now);
    ambienceBus.gain.linearRampToValueAtTime(ambTarget, now + 0.16);
  } catch {
    ambienceBus.gain.value = ambTarget;
  }
}

export function getAudioContext(): AudioContext | null {
  const Ctx = resolveAudioContextCtor();
  if (!Ctx) return null;

  if (!audioCtx) {
    try {
      const ctx = new Ctx();
      const nextSfxBus = ctx.createGain();
      const nextAmbienceBus = ctx.createGain();
      nextSfxBus.gain.value = settings.soundEnabled ? settings.sfxVolume : 0;
      nextAmbienceBus.gain.value = settings.soundEnabled
        ? settings.ambienceVolume
        : 0;
      nextSfxBus.connect(ctx.destination);
      nextAmbienceBus.connect(ctx.destination);
      audioCtx = ctx;
      sfxBus = nextSfxBus;
      ambienceBus = nextAmbienceBus;
    } catch {
      audioCtx = null;
      sfxBus = null;
      ambienceBus = null;
      return null;
    }
  }

  if (audioCtx.state === 'suspended') {
    try {
      const res = audioCtx.resume();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      return null;
    }
  }
  return audioCtx;
}

export function getSfxBus(): GainNode | null {
  const ctx = getAudioContext();
  if (!ctx) return null;
  return sfxBus;
}

export function getAmbienceBus(): GainNode | null {
  const ctx = getAudioContext();
  if (!ctx) return null;
  return ambienceBus;
}

export function getAudioSettings(): AudioSettingsSnapshot {
  return { ...settings };
}

export function isSoundEnabled(): boolean {
  return settings.soundEnabled;
}

export function syncAudioSettings(
  patch: Partial<AudioSettingsSnapshot>
): AudioSettingsSnapshot {
  settings = {
    soundEnabled:
      typeof patch.soundEnabled === 'boolean'
        ? patch.soundEnabled
        : settings.soundEnabled,
    sfxVolume:
      typeof patch.sfxVolume === 'number'
        ? clampVolume01(patch.sfxVolume, settings.sfxVolume)
        : settings.sfxVolume,
    ambienceVolume:
      typeof patch.ambienceVolume === 'number'
        ? clampVolume01(patch.ambienceVolume, settings.ambienceVolume)
        : settings.ambienceVolume,
    ambienceMode: patch.ambienceMode ?? settings.ambienceMode,
  };
  applyBusGains();
  return { ...settings };
}

export function registerFirstUnlockCallback(cb: () => void): void {
  onFirstUnlock = cb;
  if (unlockedOnce) {
    cb();
  }
}

function handleUserGestureUnlock(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    try {
      const res = ctx.resume();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // ignore resume errors from restricted Web Audio environments
    }
  }
  applyBusGains();
  if (!unlockedOnce) {
    unlockedOnce = true;
    onFirstUnlock?.();
  }
  if (typeof window !== 'undefined' && (!ctx || ctx.state === 'running')) {
    window.removeEventListener('pointerdown', handleUserGestureUnlock);
    window.removeEventListener('keydown', handleUserGestureUnlock);
    window.removeEventListener('touchstart', handleUserGestureUnlock);
    unlockInstalled = false;
  }
}

/**
 * Installs a one-time passive user-gesture listener so Web Audio unlocks
 * cleanly on the player's first click, tap, or keypress (including ambience).
 */
export function installAudioUnlock(): void {
  if (typeof window === 'undefined' || unlockInstalled) return;
  unlockInstalled = true;
  window.addEventListener('pointerdown', handleUserGestureUnlock, {
    passive: true,
  });
  window.addEventListener('keydown', handleUserGestureUnlock, {
    passive: true,
  });
  window.addEventListener('touchstart', handleUserGestureUnlock, {
    passive: true,
  });
}

/** Reset internal singleton state — intended strictly for unit tests. */
export function resetAudioContextForTests(): void {
  if (typeof window !== 'undefined' && unlockInstalled) {
    window.removeEventListener('pointerdown', handleUserGestureUnlock);
    window.removeEventListener('keydown', handleUserGestureUnlock);
    window.removeEventListener('touchstart', handleUserGestureUnlock);
  }
  audioCtx = null;
  sfxBus = null;
  ambienceBus = null;
  unlockInstalled = false;
  unlockedOnce = false;
  onFirstUnlock = null;
  settings = {
    soundEnabled: true,
    sfxVolume: DEFAULT_SFX_VOLUME,
    ambienceVolume: DEFAULT_AMBIENCE_VOLUME,
    ambienceMode: 'off',
  };
}
