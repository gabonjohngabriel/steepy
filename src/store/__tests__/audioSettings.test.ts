import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_AMBIENCE_VOLUME,
  DEFAULT_SFX_VOLUME,
} from '@/shared/utils/sound';
import { useSteepStore } from '../useSteepStore';
import { mergeSteepState } from '../persistence/merge';

describe('Audio volume store settings & persistence', () => {
  beforeEach(() => {
    useSteepStore.getState().resetFresh();
  });

  it('initializes, clamps, and round-trips sfxVolume & ambienceVolume in backup JSON', () => {
    const store = useSteepStore.getState();
    expect(store.sfxVolume).toBeCloseTo(DEFAULT_SFX_VOLUME, 5);
    expect(store.ambienceVolume).toBeCloseTo(DEFAULT_AMBIENCE_VOLUME, 5);

    store.setSfxVolume(-0.4);
    expect(useSteepStore.getState().sfxVolume).toBe(0);
    store.setSfxVolume(1.9);
    expect(useSteepStore.getState().sfxVolume).toBe(1);
    store.setSfxVolume(Number.NaN);
    expect(useSteepStore.getState().sfxVolume).toBeCloseTo(
      DEFAULT_SFX_VOLUME,
      5
    );
    store.setSfxVolume(0.55);

    store.setAmbienceVolume(-1);
    expect(useSteepStore.getState().ambienceVolume).toBe(0);
    store.setAmbienceVolume(2);
    expect(useSteepStore.getState().ambienceVolume).toBe(1);
    store.setAmbienceVolume(0.35);

    const backup = useSteepStore.getState().exportBackupJson();
    useSteepStore.getState().resetFresh();
    expect(useSteepStore.getState().sfxVolume).toBeCloseTo(
      DEFAULT_SFX_VOLUME,
      5
    );
    expect(useSteepStore.getState().ambienceVolume).toBeCloseTo(
      DEFAULT_AMBIENCE_VOLUME,
      5
    );

    expect(useSteepStore.getState().importBackupJson(backup)).toBe(true);
    expect(useSteepStore.getState().sfxVolume).toBeCloseTo(0.55, 5);
    expect(useSteepStore.getState().ambienceVolume).toBeCloseTo(0.35, 5);
  });

  it('defaults missing or invalid volumes safely when merging older saves', () => {
    const current = useSteepStore.getState();
    const mergedMissing = mergeSteepState({ beans: 40 }, current);
    expect(mergedMissing.sfxVolume).toBeCloseTo(DEFAULT_SFX_VOLUME, 5);
    expect(mergedMissing.ambienceVolume).toBeCloseTo(
      DEFAULT_AMBIENCE_VOLUME,
      5
    );

    const mergedBad = mergeSteepState(
      { sfxVolume: 'loud', ambienceVolume: 4.2 },
      current
    );
    expect(mergedBad.sfxVolume).toBeCloseTo(DEFAULT_SFX_VOLUME, 5);
    expect(mergedBad.ambienceVolume).toBe(1);
  });
});
