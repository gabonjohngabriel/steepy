import { getAudioContext, getSfxBus } from './audioContext';
import { playProceduralFallback } from './proceduralFallback';
import { PRELOAD_CUES, SAMPLE_REGISTRY } from './sampleRegistry';
import type { SoundCueId } from './types';

const MAX_ACTIVE_VOICES = 16;

const bufferCache = new Map<string, AudioBuffer>();
const inflightLoads = new Map<string, Promise<AudioBuffer | null>>();
const failedUrls = new Set<string>();
const lastPlayedAtMs = new Map<SoundCueId, number>();
const lastVariantIndex = new Map<SoundCueId, number>();

interface ActiveVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  startedAtMs: number;
}

const activeVoices: ActiveVoice[] = [];

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function loadAudioBuffer(url: string): Promise<AudioBuffer | null> {
  const cached = bufferCache.get(url);
  if (cached) return Promise.resolve(cached);
  if (failedUrls.has(url)) return Promise.resolve(null);

  const pending = inflightLoads.get(url);
  if (pending) return pending;

  const ctx = getAudioContext();
  if (!ctx || typeof fetch !== 'function') {
    failedUrls.add(url);
    return Promise.resolve(null);
  }

  const promise = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((raw) => ctx.decodeAudioData(raw))
    .then((decoded) => {
      bufferCache.set(url, decoded);
      inflightLoads.delete(url);
      return decoded;
    })
    .catch(() => {
      failedUrls.add(url);
      inflightLoads.delete(url);
      return null;
    });

  inflightLoads.set(url, promise);
  return promise;
}

function pickVariantUrl(cueId: SoundCueId, urls: readonly string[]): string {
  if (urls.length === 1) return urls[0];
  const prev = lastVariantIndex.get(cueId) ?? -1;
  let next = Math.floor(Math.random() * urls.length);
  if (next === prev) {
    next = (next + 1) % urls.length;
  }
  lastVariantIndex.set(cueId, next);
  return urls[next];
}

function enforceVoiceCap(): void {
  while (activeVoices.length >= MAX_ACTIVE_VOICES) {
    const oldest = activeVoices.shift();
    if (!oldest) break;
    try {
      oldest.source.stop();
      oldest.source.disconnect();
      oldest.gain.disconnect();
    } catch {
      // ignore already-stopped node
    }
  }
}

export function preloadPriorityCues(): void {
  for (const cueId of PRELOAD_CUES) {
    const spec = SAMPLE_REGISTRY[cueId];
    for (const url of spec.urls) {
      void loadAudioBuffer(url);
    }
  }
}

export function playSampleCue(
  cueId: SoundCueId,
  options?: { playbackRateOverride?: number; fillProgress01?: number }
): boolean {
  const spec = SAMPLE_REGISTRY[cueId];
  if (!spec) return false;

  const ts = nowMs();
  const prevTs = lastPlayedAtMs.get(cueId);
  if (prevTs !== undefined && ts - prevTs < spec.cooldownMs) {
    return false;
  }
  lastPlayedAtMs.set(cueId, ts);

  const ctx = getAudioContext();
  const bus = getSfxBus();
  if (!ctx || !bus) return false;

  const preferredUrl = pickVariantUrl(cueId, spec.urls);
  const cached =
    bufferCache.get(preferredUrl) ??
    spec.urls.map((u) => bufferCache.get(u)).find((b): b is AudioBuffer => Boolean(b));

  if (!cached) {
    // Kick off lazy fetch for next playback and play warm procedural fallback immediately.
    void loadAudioBuffer(preferredUrl);
    playProceduralFallback(cueId, { fillProgress01: options?.fillProgress01 });
    return true;
  }

  enforceVoiceCap();

  let source: AudioBufferSourceNode | null = null;
  let gain: GainNode | null = null;
  let voice: ActiveVoice | null = null;
  try {
    source = ctx.createBufferSource();
    source.buffer = cached;

    const pitchJitter = spec.pitchJitter ?? 0;
    const rateBase = options?.playbackRateOverride ?? 1;
    const jitteredRate =
      pitchJitter > 0
        ? rateBase * (1 + (Math.random() * 2 - 1) * pitchJitter)
        : rateBase;
    source.playbackRate.value = Math.max(0.5, Math.min(2.0, jitteredRate));

    gain = ctx.createGain();
    const gainJitter = spec.gainJitter ?? 0;
    const finalGain =
      gainJitter > 0
        ? spec.baseGain * (1 + (Math.random() * 2 - 1) * gainJitter)
        : spec.baseGain;
    gain.gain.value = Math.max(0.01, Math.min(1, finalGain));

    source.connect(gain);
    gain.connect(bus);

    voice = { source, gain, startedAtMs: ts };
    activeVoices.push(voice);

    const activeVoice = voice;
    const activeSource = source;
    const activeGain = gain;
    source.onended = () => {
      const idx = activeVoices.indexOf(activeVoice);
      if (idx >= 0) activeVoices.splice(idx, 1);
      try {
        activeSource.disconnect();
        activeGain.disconnect();
      } catch {
        // ignore teardown errors
      }
    };

    source.start(ctx.currentTime);
    return true;
  } catch {
    if (voice) {
      const idx = activeVoices.indexOf(voice);
      if (idx >= 0) activeVoices.splice(idx, 1);
    }
    try {
      source?.disconnect();
      gain?.disconnect();
    } catch {
      // ignore teardown errors
    }
    return false;
  }
}

export function getActiveVoiceCountForTests(): number {
  return activeVoices.length;
}

export function resetSamplePlayerForTests(): void {
  for (const voice of activeVoices.splice(0, activeVoices.length)) {
    try {
      voice.source.stop();
      voice.source.disconnect();
      voice.gain.disconnect();
    } catch {
      // ignore
    }
  }
  bufferCache.clear();
  inflightLoads.clear();
  failedUrls.clear();
  lastPlayedAtMs.clear();
  lastVariantIndex.clear();
}
