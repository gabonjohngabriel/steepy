import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_MUSIC_VOLUME,
  MUSIC_CROSSFADE_MS,
  MUSIC_TRACKS,
  disposeBackgroundMusic,
  getMusicEngineState,
  normalizeMusicVolume,
  resolveMusicDirective,
  syncBackgroundMusic,
  unlockBackgroundMusic,
} from '../utils/music';

interface FakeAudioInstance {
  src: string;
  loop: boolean;
  preload: string;
  volume: number;
  currentTime: number;
  paused: boolean;
  playCalls: number;
  pauseCalls: number;
  play: () => Promise<void>;
  pause: () => void;
  addEventListener: (type: string, cb: () => void) => void;
  removeEventListener: (type: string, cb: () => void) => void;
  emit: (type: string) => void;
}

function installFakeAudio(options?: { rejectPlay?: () => Error | null }) {
  const instances: FakeAudioInstance[] = [];

  class FakeAudio implements FakeAudioInstance {
    src = '';
    loop = false;
    preload = '';
    volume = 1;
    currentTime = 0;
    paused = true;
    playCalls = 0;
    pauseCalls = 0;
    private listeners = new Map<string, Set<() => void>>();

    constructor() {
      instances.push(this);
    }

    play(): Promise<void> {
      this.playCalls += 1;
      const err = options?.rejectPlay?.() ?? null;
      if (err) {
        this.paused = true;
        return Promise.reject(err);
      }
      this.paused = false;
      return Promise.resolve();
    }

    pause(): void {
      this.pauseCalls += 1;
      this.paused = true;
    }

    addEventListener(type: string, cb: () => void): void {
      const set = this.listeners.get(type) ?? new Set();
      set.add(cb);
      this.listeners.set(type, set);
    }

    removeEventListener(type: string, cb: () => void): void {
      this.listeners.get(type)?.delete(cb);
    }

    emit(type: string): void {
      for (const cb of this.listeners.get(type) ?? []) cb();
    }
  }

  vi.stubGlobal('Audio', FakeAudio);
  return instances;
}

describe('music utility (pure directive & volume helpers)', () => {
  it('exposes the 4 local /audio/*.mp3 mood tracks with attribution metadata', () => {
    expect(MUSIC_TRACKS.day.src).toBe('/audio/day.mp3');
    expect(MUSIC_TRACKS.shift.src).toBe('/audio/shift.mp3');
    expect(MUSIC_TRACKS.twilight.src).toBe('/audio/twilight.mp3');
    expect(MUSIC_TRACKS.night.src).toBe('/audio/night.mp3');
    for (const meta of Object.values(MUSIC_TRACKS)) {
      expect(meta.title.length).toBeGreaterThan(0);
      expect(meta.author.length).toBeGreaterThan(0);
      expect(meta.license).toMatch(/CC0|CC BY 4\.0/i);
    }
  });

  it('normalizes music volume safely with default 0.35', () => {
    expect(DEFAULT_MUSIC_VOLUME).toBe(0.35);
    expect(normalizeMusicVolume(undefined)).toBe(0.35);
    expect(normalizeMusicVolume(NaN)).toBe(0.35);
    expect(normalizeMusicVolume('0.5')).toBe(0.35);
    expect(normalizeMusicVolume(-2)).toBe(0);
    expect(normalizeMusicVolume(5)).toBe(1);
    expect(normalizeMusicVolume(0.62)).toBeCloseTo(0.62, 5);
  });

  it('maps day/night phases and keeps relax cafe mode on day/night music outside cafe view', () => {
    const base = {
      activeView: 'health' as const,
      cafeMode: 'relax' as const,
      isBedtimeLocked: false,
      isBreathingOpen: false,
      isEveningWindDown: false,
    };

    expect(resolveMusicDirective({ ...base, phase: 'dawn' })).toEqual({
      mood: 'day',
      duckFactor: 1,
    });
    expect(resolveMusicDirective({ ...base, phase: 'morning' })).toEqual({
      mood: 'day',
      duckFactor: 1,
    });
    expect(resolveMusicDirective({ ...base, phase: 'afternoon' })).toEqual({
      mood: 'day',
      duckFactor: 1,
    });
    expect(resolveMusicDirective({ ...base, phase: 'sunset' })).toEqual({
      mood: 'twilight',
      duckFactor: 1,
    });
    expect(resolveMusicDirective({ ...base, phase: 'twilight' })).toEqual({
      mood: 'twilight',
      duckFactor: 1,
    });
    expect(resolveMusicDirective({ ...base, phase: 'night' })).toEqual({
      mood: 'night',
      duckFactor: 1,
    });
    expect(
      resolveMusicDirective({ ...base, activeView: 'tower', phase: 'morning' })
    ).toEqual({
      mood: 'day',
      duckFactor: 1,
    });
  });

  it('plays shift mood only inside cafe view when cafeMode is not idle', () => {
    expect(
      resolveMusicDirective({
        phase: 'morning',
        activeView: 'cafe',
        cafeMode: 'relax',
        isBedtimeLocked: false,
        isBreathingOpen: false,
        isEveningWindDown: false,
      })
    ).toEqual({ mood: 'shift', duckFactor: 1 });

    expect(
      resolveMusicDirective({
        phase: 'night',
        activeView: 'cafe',
        cafeMode: 'review',
        isBedtimeLocked: false,
        isBreathingOpen: false,
        isEveningWindDown: false,
      })
    ).toEqual({ mood: 'shift', duckFactor: 1 });

    expect(
      resolveMusicDirective({
        phase: 'sunset',
        activeView: 'cafe',
        cafeMode: 'idle',
        isBedtimeLocked: false,
        isBreathingOpen: false,
        isEveningWindDown: false,
      })
    ).toEqual({ mood: 'twilight', duckFactor: 1 });
  });

  it('ducks during breathing ritual and overrides to softened night lullaby on bedtime lock', () => {
    expect(
      resolveMusicDirective({
        phase: 'morning',
        activeView: 'cafe',
        cafeMode: 'review',
        isBedtimeLocked: false,
        isBreathingOpen: true,
        isEveningWindDown: false,
      })
    ).toEqual({ mood: 'day', duckFactor: 0.35 });

    expect(
      resolveMusicDirective({
        phase: 'sunset',
        activeView: 'health',
        cafeMode: 'relax',
        isBedtimeLocked: false,
        isBreathingOpen: true,
        isEveningWindDown: true,
      })
    ).toEqual({ mood: 'night', duckFactor: 0.35 });

    expect(
      resolveMusicDirective({
        phase: 'morning',
        activeView: 'cafe',
        cafeMode: 'review',
        isBedtimeLocked: true,
        isBreathingOpen: false,
        isEveningWindDown: false,
      })
    ).toEqual({ mood: 'night', duckFactor: 0.45 });
  });
});

describe('syncBackgroundMusic (dual-deck crossfade engine)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    disposeBackgroundMusic();
  });

  afterEach(() => {
    disposeBackgroundMusic();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('waits safely when autoplay is blocked and resumes softly on user gesture', async () => {
    let blocked = true;
    installFakeAudio({
      rejectPlay: () =>
        blocked ? Object.assign(new Error('blocked'), { name: 'NotAllowedError' }) : null,
    });

    syncBackgroundMusic({ enabled: true, volume: 0.4, mood: 'day', duckFactor: 1 });
    await Promise.resolve();
    await Promise.resolve();

    expect(getMusicEngineState().awaitingUnlock).toBe(true);
    expect(getMusicEngineState().playing).toBe(false);

    blocked = false;
    window.dispatchEvent(new Event('pointerdown'));
    await Promise.resolve();
    await Promise.resolve();

    expect(getMusicEngineState().awaitingUnlock).toBe(false);
    expect(getMusicEngineState().playing).toBe(true);

    vi.advanceTimersByTime(MUSIC_CROSSFADE_MS + 100);
    expect(getMusicEngineState().effectiveVolume).toBeCloseTo(0.4, 2);
  });

  it('crossfades across rapid mood switches, pauses old deck, and resumes saved currentTime', async () => {
    const instances = installFakeAudio();

    syncBackgroundMusic({ enabled: true, volume: 0.5, mood: 'day', duckFactor: 1 });
    await Promise.resolve();
    vi.advanceTimersByTime(MUSIC_CROSSFADE_MS + 100);

    const dayDeck = instances.find((a) => a.src === '/audio/day.mp3')!;
    expect(dayDeck).toBeDefined();
    expect(dayDeck.loop).toBe(true);
    expect(dayDeck.paused).toBe(false);
    expect(dayDeck.volume).toBeCloseTo(0.5, 2);

    // Advance playback position and switch day -> shift -> health(day) rapidly
    dayDeck.currentTime = 42.5;
    syncBackgroundMusic({ enabled: true, volume: 0.5, mood: 'shift', duckFactor: 1 });
    await Promise.resolve();
    vi.advanceTimersByTime(400);

    syncBackgroundMusic({ enabled: true, volume: 0.5, mood: 'day', duckFactor: 1 });
    await Promise.resolve();
    vi.advanceTimersByTime(MUSIC_CROSSFADE_MS + 150);

    const activeDayDecks = instances.filter((a) => !a.paused && a.src === '/audio/day.mp3');
    const playingShiftDecks = instances.filter((a) => !a.paused && a.src === '/audio/shift.mp3');
    expect(activeDayDecks).toHaveLength(1);
    expect(playingShiftDecks).toHaveLength(0);
    expect(activeDayDecks[0].currentTime).toBeCloseTo(42.5, 1);
    expect(activeDayDecks[0].volume).toBeCloseTo(0.5, 2);
  });

  it('applies ducking and fades out cleanly when disabled', async () => {
    const instances = installFakeAudio();

    syncBackgroundMusic({ enabled: true, volume: 0.4, mood: 'day', duckFactor: 1 });
    await Promise.resolve();
    vi.advanceTimersByTime(MUSIC_CROSSFADE_MS + 100);

    syncBackgroundMusic({ enabled: true, volume: 0.4, mood: 'day', duckFactor: 0.35 });
    vi.advanceTimersByTime(600);
    expect(getMusicEngineState().effectiveVolume).toBeCloseTo(0.14, 2);

    syncBackgroundMusic({ enabled: false, volume: 0.4, mood: 'day', duckFactor: 1 });
    vi.advanceTimersByTime(600);
    expect(instances.every((a) => a.paused)).toBe(true);
    expect(getMusicEngineState().playing).toBe(false);
  });

  it('warns once on asset load error without throwing and supports explicit unlock', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const instances = installFakeAudio();

    syncBackgroundMusic({ enabled: true, volume: 0.35, mood: 'twilight', duckFactor: 1 });
    await Promise.resolve();
    const deck = instances[0];
    deck.emit('error');
    deck.emit('error');

    expect(warnSpy).toHaveBeenCalledTimes(1);
    unlockBackgroundMusic();
    warnSpy.mockRestore();
  });

  it('degrades gracefully without throwing when Audio constructor throws', () => {
    vi.stubGlobal(
      'Audio',
      class ThrowingAudio {
        constructor() {
          throw new Error('Audio unavailable');
        }
      }
    );

    expect(() =>
      syncBackgroundMusic({ enabled: true, volume: 0.4, mood: 'day', duckFactor: 1 })
    ).not.toThrow();
    expect(() => unlockBackgroundMusic()).not.toThrow();
    expect(getMusicEngineState().playing).toBe(false);
  });
});
