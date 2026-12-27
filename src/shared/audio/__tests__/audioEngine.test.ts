import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_AMBIENCE_VOLUME,
  DEFAULT_SFX_VOLUME,
  getAmbienceMode,
  getAudioSettings,
  installAudioUnlock,
  playCoinGain,
  playDoorTransition,
  playFootstep,
  playGreetingChirp,
  playHotelUpgrade,
  playKettleLoad,
  playKettleReady,
  playMilestoneFanfare,
  playModalClose,
  playModalOpen,
  playSoftError,
  playTapSound,
  playTrashSoft,
  playWaterWash,
  setAmbienceMode,
  syncAudioSettings,
} from '@/shared/utils/sound';
import { getAudioContext, resetAudioContextForTests } from '../audioContext';
import { playProceduralFallback } from '../proceduralFallback';
import {
  getActiveVoiceCountForTests,
  loadAudioBuffer,
  playSampleCue,
  resetSamplePlayerForTests,
} from '../samplePlayer';
import { resetAmbienceForTests } from '../ambience';

class FakeParam {
  value = 1;
  setValueAtTime = vi.fn((v: number) => {
    this.value = v;
  });
  linearRampToValueAtTime = vi.fn((v: number) => {
    this.value = v;
  });
  exponentialRampToValueAtTime = vi.fn((v: number) => {
    this.value = v;
  });
  cancelScheduledValues = vi.fn();
}

class FakeNode {
  connect = vi.fn();
  disconnect = vi.fn();
}

class FakeGainNode extends FakeNode {
  gain = new FakeParam();
}

class FakeFilterNode extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakeOscillatorNode extends FakeNode {
  type = 'sine';
  frequency = new FakeParam();
  start = vi.fn();
  stop = vi.fn();
}

class FakeBufferSourceNode extends FakeNode {
  buffer: AudioBuffer | null = null;
  loop = false;
  playbackRate = new FakeParam();
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  state: AudioContextState = 'suspended';
  currentTime = 0;
  sampleRate = 44100;
  destination = new FakeNode();
  gainNodes: FakeGainNode[] = [];
  bufferSources: FakeBufferSourceNode[] = [];
  oscillators: FakeOscillatorNode[] = [];

  resume = vi.fn(async () => {
    this.state = 'running';
  });
  createGain = vi.fn(() => {
    const g = new FakeGainNode();
    this.gainNodes.push(g);
    return g;
  });
  createBiquadFilter = vi.fn(() => new FakeFilterNode());
  createOscillator = vi.fn(() => {
    const o = new FakeOscillatorNode();
    this.oscillators.push(o);
    return o;
  });
  createBufferSource = vi.fn(() => {
    const s = new FakeBufferSourceNode();
    this.bufferSources.push(s);
    return s;
  });
  createBuffer = vi.fn((_ch: number, len: number) => ({
    length: len,
    getChannelData: () => new Float32Array(len),
  }));
  decodeAudioData = vi.fn(async () => ({ duration: 0.4 }) as AudioBuffer);

  constructor() {
    FakeAudioContext.instances.push(this);
  }
}

describe('Modular hybrid Web Audio engine', () => {
  const originalAudioContext = window.AudioContext;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    FakeAudioContext.instances = [];
    resetAmbienceForTests();
    resetSamplePlayerForTests();
    resetAudioContextForTests();
    window.AudioContext = FakeAudioContext as unknown as typeof AudioContext;
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(16),
    })) as unknown as typeof fetch;
  });

  afterEach(() => {
    resetAmbienceForTests();
    resetSamplePlayerForTests();
    resetAudioContextForTests();
    window.AudioContext = originalAudioContext;
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('unlocks suspended AudioContext on first user gesture and mirrors volume buses', () => {
    installAudioUnlock();
    window.dispatchEvent(new Event('pointerdown'));

    expect(FakeAudioContext.instances).toHaveLength(1);
    const ctx = FakeAudioContext.instances[0];
    expect(ctx.resume).toHaveBeenCalledTimes(1);

    const [sfxBus, ambienceBus] = ctx.gainNodes;
    expect(sfxBus.gain.value).toBeCloseTo(DEFAULT_SFX_VOLUME, 5);
    expect(ambienceBus.gain.value).toBeCloseTo(DEFAULT_AMBIENCE_VOLUME, 5);

    syncAudioSettings({ sfxVolume: 0.3, ambienceVolume: 0.65 });
    expect(getAudioSettings().sfxVolume).toBeCloseTo(0.3, 5);
    expect(getAudioSettings().ambienceVolume).toBeCloseTo(0.65, 5);
    expect(sfxBus.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0.3,
      expect.any(Number)
    );
    expect(ambienceBus.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0.65,
      expect.any(Number)
    );

    syncAudioSettings({ soundEnabled: false });
    expect(sfxBus.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0,
      expect.any(Number)
    );
    expect(ambienceBus.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0,
      expect.any(Number)
    );
  });

  it('falls back to warm procedural synthesis when sample fetch fails', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 404,
    })) as unknown as typeof fetch;

    const ok = playSampleCue('tap');
    expect(ok).toBe(true);
    const ctx = FakeAudioContext.instances[0];
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(1);
    expect(ctx.oscillators[0].start).toHaveBeenCalledTimes(1);

    // Wait for failed promise to settle; subsequent call still uses fallback without throwing
    await Promise.resolve();
    await Promise.resolve();
    expect(await loadAudioBuffer('/audio/ui/tap-1.mp3')).toBeNull();
  });

  it('enforces per-cue cooldowns and caps concurrent active voices', async () => {
    vi.useFakeTimers();
    await loadAudioBuffer('/audio/world/step-1.mp3');
    await loadAudioBuffer('/audio/world/step-2.mp3');
    await loadAudioBuffer('/audio/world/step-3.mp3');

    expect(playSampleCue('footstep')).toBe(true);
    expect(playSampleCue('footstep')).toBe(false); // blocked by 210ms cooldown

    vi.advanceTimersByTime(250);
    expect(playSampleCue('footstep')).toBe(true);

    // Voice cap <= 16
    await loadAudioBuffer('/audio/hotel/coin-gain.mp3');
    for (let i = 0; i < 22; i++) {
      vi.advanceTimersByTime(200);
      playSampleCue('coin_gain');
    }
    expect(getActiveVoiceCountForTests()).toBeLessThanOrEqual(16);
  });

  it('cancels stale async ambience loads when switching modes rapidly', async () => {
    const resolvers: Array<(value: Response) => void> = [];
    globalThis.fetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolvers.push(resolve);
        })
    ) as unknown as typeof fetch;

    setAmbienceMode('rain', true);
    setAmbienceMode('hearth', true);
    expect(getAmbienceMode()).toBe('hearth');

    // Resolve stale rain request first, then current hearth request
    resolvers[0]({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    } as Response);
    await new Promise((r) => setTimeout(r, 0));

    const ctx = FakeAudioContext.instances[0];
    expect(ctx.bufferSources).toHaveLength(0);

    resolvers[1]({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    } as Response);
    await new Promise((r) => setTimeout(r, 0));

    expect(ctx.bufferSources).toHaveLength(1);
    expect(ctx.bufferSources[0].loop).toBe(true);
  });

  it('respects explicit enabled=false on all backward-compatible and new facade cues', () => {
    const cues = [
      () => playTapSound(false),
      () => playFootstep(false),
      () => playDoorTransition(false),
      () => playKettleLoad(false),
      () => playKettleReady(false),
      () => playWaterWash(false),
      () => playTrashSoft(false),
      () => playCoinGain(false),
      () => playMilestoneFanfare(false),
      () => playHotelUpgrade(false),
      () => playSoftError(false),
      () => playModalOpen(false),
      () => playModalClose(false),
      () => playGreetingChirp(false, 'owl'),
      () => playGreetingChirp(false, 'guest'),
    ];
    for (const run of cues) {
      expect(() => run()).not.toThrow();
    }
    expect(FakeAudioContext.instances).toHaveLength(0);
  });

  it('returns safely without throwing when AudioContext constructor throws', () => {
    class ThrowingAudioContext {
      constructor() {
        throw new Error('AudioContext limit exceeded');
      }
    }
    window.AudioContext =
      ThrowingAudioContext as unknown as typeof AudioContext;

    expect(() => getAudioContext()).not.toThrow();
    expect(getAudioContext()).toBeNull();
    expect(() => playTapSound(true)).not.toThrow();
    expect(() => setAmbienceMode('rain', true)).not.toThrow();
  });

  it('guards throwing source.start() in samplePlayer, proceduralFallback, and ambience', async () => {
    await loadAudioBuffer('/audio/ui/tap-1.mp3');
    await loadAudioBuffer('/audio/ambience/rain.mp3');
    const ctx = FakeAudioContext.instances[0];
    ctx.createBufferSource = vi.fn(() => {
      const s = new FakeBufferSourceNode();
      s.start = vi.fn(() => {
        throw new Error('InvalidStateError');
      });
      ctx.bufferSources.push(s);
      return s;
    });
    ctx.createOscillator = vi.fn(() => {
      const o = new FakeOscillatorNode();
      o.start = vi.fn(() => {
        throw new Error('InvalidStateError');
      });
      ctx.oscillators.push(o);
      return o;
    });

    vi.useFakeTimers();
    vi.advanceTimersByTime(100);
    expect(playSampleCue('tap')).toBe(false);
    expect(getActiveVoiceCountForTests()).toBe(0);
    expect(() => playProceduralFallback('tap')).not.toThrow();
    expect(() => setAmbienceMode('rain', true)).not.toThrow();
    vi.useRealTimers();
    await new Promise((r) => setTimeout(r, 0));
  });
});
