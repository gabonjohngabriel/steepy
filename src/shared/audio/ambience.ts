import {
  getAmbienceBus,
  getAudioContext,
  syncAudioSettings,
} from './audioContext';
import { startProceduralAmbience } from './proceduralFallback';
import { loadAudioBuffer } from './samplePlayer';
import { AMBIENCE_REGISTRY } from './sampleRegistry';
import type { AmbienceMode } from './types';

let currentAmbienceMode: AmbienceMode = 'off';
let switchToken = 0;
let activeCleanup: (() => void) | null = null;

const CROSSFADE_SEC = 0.65;

function fadeOutAndStop(cleanup: () => void): void {
  try {
    cleanup();
  } catch {
    // ignore teardown errors
  }
}

export function getAmbienceMode(): AmbienceMode {
  return currentAmbienceMode;
}

/**
 * Starts, crossfades, or stops the 100% offline cozy soundscape (`rain`, `hearth`, `crickets`).
 * Uses bundled CC0 .mp3 loops with seamless Web Audio fade transitions and automatic
 * procedural fallback if a file is still decoding or fails to load.
 */
export function setAmbienceMode(
  mode: AmbienceMode,
  soundEnabled: boolean
): void {
  syncAudioSettings({ ambienceMode: mode, soundEnabled });
  const token = ++switchToken;
  currentAmbienceMode = mode;

  if (activeCleanup) {
    fadeOutAndStop(activeCleanup);
    activeCleanup = null;
  }

  if (!soundEnabled || mode === 'off') return;

  const entry = AMBIENCE_REGISTRY[mode];
  const ctx = getAudioContext();
  const bus = getAmbienceBus();
  if (!ctx || !bus) return;

  void loadAudioBuffer(entry.url)
    .then((decoded) => {
      if (token !== switchToken || currentAmbienceMode !== mode) return;

      if (!decoded) {
        const procCleanup = startProceduralAmbience(
          mode,
          () => token === switchToken && currentAmbienceMode === mode
        );
        if (procCleanup) activeCleanup = procCleanup;
        return;
      }

      const activeCtx = getAudioContext();
      const activeBus = getAmbienceBus();
      if (!activeCtx || !activeBus) return;

      let source: AudioBufferSourceNode | null = null;
      let loopGain: GainNode | null = null;
      try {
        source = activeCtx.createBufferSource();
        source.buffer = decoded;
        source.loop = true;

        loopGain = activeCtx.createGain();
        loopGain.gain.setValueAtTime(0.0001, activeCtx.currentTime);
        loopGain.gain.linearRampToValueAtTime(
          entry.baseGain,
          activeCtx.currentTime + CROSSFADE_SEC
        );

        source.connect(loopGain);
        loopGain.connect(activeBus);
        source.start();
      } catch {
        try {
          source?.disconnect();
          loopGain?.disconnect();
        } catch {
          // ignore teardown errors
        }
        return;
      }

      const activeSource = source;
      const activeLoopGain = loopGain;
      let stopped = false;
      activeCleanup = () => {
        if (stopped) return;
        stopped = true;
        const now = activeCtx.currentTime;
        try {
          activeLoopGain.gain.cancelScheduledValues(now);
          activeLoopGain.gain.setValueAtTime(activeLoopGain.gain.value, now);
          activeLoopGain.gain.linearRampToValueAtTime(0.0001, now + CROSSFADE_SEC);
          activeSource.stop(now + CROSSFADE_SEC + 0.05);
        } catch {
          try {
            activeSource.stop();
          } catch {
            // ignore
          }
        }
        window.setTimeout(() => {
          try {
            activeSource.disconnect();
            activeLoopGain.disconnect();
          } catch {
            // ignore
          }
        }, Math.ceil((CROSSFADE_SEC + 0.12) * 1000));
      };
    })
    .catch(() => {});
}

export function resetAmbienceForTests(): void {
  switchToken += 1;
  currentAmbienceMode = 'off';
  if (activeCleanup) {
    fadeOutAndStop(activeCleanup);
    activeCleanup = null;
  }
}
