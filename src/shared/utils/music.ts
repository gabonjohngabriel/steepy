import type { DayCyclePhase } from '@/shared/types';

export type MusicMood = 'day' | 'twilight' | 'night' | 'shift';

export interface MusicTrackMeta {
  src: string;
  title: string;
  author: string;
  license: string;
  moodLabel: string;
}

export interface MusicContextInput {
  phase: DayCyclePhase;
  activeView: 'health' | 'cafe' | 'tower';
  cafeMode: 'idle' | 'review' | 'relax';
  isBedtimeLocked: boolean;
  isBreathingOpen: boolean;
  isEveningWindDown: boolean;
}

export interface MusicDirective {
  mood: MusicMood;
  duckFactor: number;
}

export interface SyncMusicOptions {
  enabled: boolean;
  volume: number;
  mood: MusicMood;
  duckFactor?: number;
}

export interface MusicEngineState {
  mood: MusicMood | null;
  playing: boolean;
  awaitingUnlock: boolean;
  effectiveVolume: number;
}

export const DEFAULT_MUSIC_VOLUME = 0.35;
export const MUSIC_CROSSFADE_MS = 2000;

const VOLUME_RAMP_MS = 400;
const FADE_TICK_MS = 50;

/**
 * Curated CC0 1.0 local pastoral acoustic soundtrack metadata.
 * Kept in sync with `.licenses/ASSETS.md`.
 */
export const MUSIC_TRACKS: Record<MusicMood, MusicTrackMeta> = {
  day: {
    src: '/audio/day.mp3',
    title: 'Meadow Thoughts',
    author: 'Écrivain',
    license: 'CC0 1.0',
    moodLabel: 'Daytime Pastoral',
  },
  shift: {
    src: '/audio/shift.mp3',
    title: 'Town Theme RPG',
    author: 'cynicmusic',
    license: 'CC0 1.0',
    moodLabel: 'Café Shift',
  },
  twilight: {
    src: '/audio/twilight.mp3',
    title: 'Etirwer',
    author: 'Kistol',
    license: 'CC0 1.0',
    moodLabel: 'Golden Twilight',
  },
  night: {
    src: '/audio/night.mp3',
    title: 'Forget Me Not',
    author: 'Kistol',
    license: 'CC0 1.0',
    moodLabel: 'Starry Night',
  },
};

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function normalizeMusicVolume(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_MUSIC_VOLUME;
  }
  return clamp01(raw);
}

function moodForPhase(phase: DayCyclePhase): MusicMood {
  if (phase === 'sunset' || phase === 'twilight') return 'twilight';
  if (phase === 'night') return 'night';
  return 'day';
}

export function resolveMusicDirective(input: MusicContextInput): MusicDirective {
  if (input.isBedtimeLocked) {
    return { mood: 'night', duckFactor: 0.45 };
  }
  if (input.isBreathingOpen) {
    return {
      mood: input.isEveningWindDown ? 'night' : moodForPhase(input.phase),
      duckFactor: 0.35,
    };
  }
  if (input.activeView === 'cafe' && input.cafeMode !== 'idle') {
    return { mood: 'shift', duckFactor: 1 };
  }
  return { mood: moodForPhase(input.phase), duckFactor: 1 };
}

/* ============================================================================
 * Dual-Mood HTMLAudioElement Crossfader (Lazy Per-Mood Decks)
 * ========================================================================== */

const decks = new Map<MusicMood, HTMLAudioElement>();
const savedPositions = new Map<MusicMood, number>();
const warnedMoods = new Set<MusicMood>();
const failedMoods = new Set<MusicMood>();

let activeMood: MusicMood | null = null;
let isEnabled = false;
let targetUserVolume = DEFAULT_MUSIC_VOLUME;
let targetDuckFactor = 1;
let awaitingUnlock = false;
let fadeTimerId: number | null = null;
let unlockBound = false;

function hasAudioSupport(): boolean {
  return typeof window !== 'undefined' && typeof Audio !== 'undefined';
}

function computeTargetDeckVolume(): number {
  if (!isEnabled) return 0;
  return clamp01(normalizeMusicVolume(targetUserVolume) * clamp01(targetDuckFactor));
}

function clearFadeTimer(): void {
  if (fadeTimerId !== null && typeof window !== 'undefined') {
    window.clearInterval(fadeTimerId);
    fadeTimerId = null;
  }
}

function handleGestureUnlock(): void {
  if (!awaitingUnlock || !isEnabled || !activeMood) return;
  unbindUnlockListeners();
  awaitingUnlock = false;
  attemptPlayActiveMood(MUSIC_CROSSFADE_MS);
}

function bindUnlockListeners(): void {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  window.addEventListener('pointerdown', handleGestureUnlock, { passive: true });
  window.addEventListener('keydown', handleGestureUnlock, { passive: true });
}

function unbindUnlockListeners(): void {
  if (!unlockBound || typeof window === 'undefined') return;
  unlockBound = false;
  window.removeEventListener('pointerdown', handleGestureUnlock);
  window.removeEventListener('keydown', handleGestureUnlock);
}

function getOrCreateDeck(mood: MusicMood): HTMLAudioElement | null {
  if (!hasAudioSupport()) return null;
  const existing = decks.get(mood);
  if (existing) return existing;

  const meta = MUSIC_TRACKS[mood];
  let audio: HTMLAudioElement;
  try {
    audio = new Audio();
    audio.src = meta.src;
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0;

    audio.addEventListener('error', () => {
      failedMoods.add(mood);
      if (!warnedMoods.has(mood)) {
        warnedMoods.add(mood);
        console.warn(`[Steepy Music] Failed to load track "${meta.title}" (${meta.src}).`);
      }
    });
  } catch {
    failedMoods.add(mood);
    return null;
  }

  decks.set(mood, audio);
  return audio;
}

function saveAndPauseDeck(mood: MusicMood, deck: HTMLAudioElement): void {
  if (Number.isFinite(deck.currentTime) && deck.currentTime > 0) {
    savedPositions.set(mood, deck.currentTime);
  }
  if (!deck.paused) {
    deck.pause();
  }
}

function startRamp(durationMs: number): void {
  if (typeof window === 'undefined') return;
  clearFadeTimer();

  const snapshot = new Map<MusicMood, { deck: HTMLAudioElement; start: number; end: number }>();
  const activeTarget = computeTargetDeckVolume();

  for (const [mood, deck] of decks.entries()) {
    const end = isEnabled && mood === activeMood && !deck.paused ? activeTarget : 0;
    const start = clamp01(Number.isFinite(deck.volume) ? deck.volume : 0);
    if (start !== end || (end === 0 && !deck.paused)) {
      snapshot.set(mood, { deck, start, end });
    }
  }

  if (snapshot.size === 0) return;

  const steps = Math.max(1, Math.round(durationMs / FADE_TICK_MS));
  let step = 0;

  fadeTimerId = window.setInterval(() => {
    step += 1;
    const progress = Math.min(1, step / steps);
    // Smooth cubic ease-in-out
    const eased =
      progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;

    for (const [mood, entry] of snapshot.entries()) {
      const nextVol = clamp01(entry.start + (entry.end - entry.start) * eased);
      entry.deck.volume = nextVol;
      if (progress >= 1 && entry.end === 0 && !entry.deck.paused) {
        saveAndPauseDeck(mood, entry.deck);
      }
    }

    if (progress >= 1) {
      clearFadeTimer();
    }
  }, FADE_TICK_MS);
}

function attemptPlayActiveMood(rampDurationMs: number): void {
  if (!isEnabled || !activeMood || failedMoods.has(activeMood)) {
    startRamp(VOLUME_RAMP_MS);
    return;
  }

  const moodToPlay = activeMood;
  const deck = getOrCreateDeck(moodToPlay);
  if (!deck) return;

  const saved = savedPositions.get(moodToPlay);
  if (deck.paused && saved !== undefined && Math.abs(deck.currentTime - saved) > 0.25) {
    try {
      deck.currentTime = saved;
    } catch {
      // ignore seeking before metadata loads
    }
  }

  const playPromise = deck.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise
      .then(() => {
        if (!isEnabled || activeMood !== moodToPlay) {
          deck.volume = 0;
          saveAndPauseDeck(moodToPlay, deck);
          return;
        }
        awaitingUnlock = false;
        unbindUnlockListeners();
        startRamp(rampDurationMs);
      })
      .catch((err: unknown) => {
        const name = (err as { name?: string } | null)?.name;
        if (name === 'NotAllowedError') {
          awaitingUnlock = true;
          bindUnlockListeners();
          return;
        }
        if (!warnedMoods.has(moodToPlay)) {
          warnedMoods.add(moodToPlay);
          console.warn(
            `[Steepy Music] Playback rejected for "${MUSIC_TRACKS[moodToPlay].title}":`,
            err
          );
        }
      });
  } else {
    awaitingUnlock = false;
    unbindUnlockListeners();
    startRamp(rampDurationMs);
  }
}

export function syncBackgroundMusic(options: SyncMusicOptions): void {
  const prevEnabled = isEnabled;
  const prevMood = activeMood;

  isEnabled = options.enabled;
  targetUserVolume = normalizeMusicVolume(options.volume);
  targetDuckFactor = clamp01(
    typeof options.duckFactor === 'number' && Number.isFinite(options.duckFactor)
      ? options.duckFactor
      : 1
  );
  activeMood = options.mood;

  if (!isEnabled) {
    awaitingUnlock = false;
    unbindUnlockListeners();
    startRamp(VOLUME_RAMP_MS);
    return;
  }

  const moodChanged = prevMood !== activeMood;
  const justEnabled = !prevEnabled;
  const activeDeck = decks.get(activeMood);
  const needsPlay =
    moodChanged || justEnabled || !activeDeck || (activeDeck.paused && !awaitingUnlock);

  if (needsPlay) {
    const rampMs = moodChanged || justEnabled ? MUSIC_CROSSFADE_MS : VOLUME_RAMP_MS;
    attemptPlayActiveMood(rampMs);
  } else if (!awaitingUnlock) {
    startRamp(VOLUME_RAMP_MS);
  }
}

export function unlockBackgroundMusic(): void {
  if (!isEnabled || !activeMood) return;
  const deck = decks.get(activeMood);
  if (awaitingUnlock || !deck || deck.paused) {
    awaitingUnlock = false;
    unbindUnlockListeners();
    attemptPlayActiveMood(MUSIC_CROSSFADE_MS);
  }
}

export function getMusicEngineState(): MusicEngineState {
  const activeDeck = activeMood ? decks.get(activeMood) : undefined;
  const playing = Boolean(isEnabled && activeDeck && !activeDeck.paused);
  const effectiveVolume =
    playing && activeDeck && Number.isFinite(activeDeck.volume)
      ? clamp01(activeDeck.volume)
      : 0;
  return {
    mood: activeMood,
    playing,
    awaitingUnlock,
    effectiveVolume,
  };
}

export function disposeBackgroundMusic(): void {
  clearFadeTimer();
  unbindUnlockListeners();
  for (const [, deck] of decks.entries()) {
    try {
      deck.pause();
      deck.volume = 0;
    } catch {
      // ignore teardown errors
    }
  }
  decks.clear();
  savedPositions.clear();
  warnedMoods.clear();
  failedMoods.clear();
  activeMood = null;
  isEnabled = false;
  targetUserVolume = DEFAULT_MUSIC_VOLUME;
  targetDuckFactor = 1;
  awaitingUnlock = false;
}
