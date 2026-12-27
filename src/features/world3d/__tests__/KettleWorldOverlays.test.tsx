import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KettleWorldOverlays } from '../components/world/KettleWorldOverlays';
import {
  createInitialKitchenState,
  ensureKitchenKettlesForWing,
} from '@/features/kitchen/engine';
import type { KitchenState } from '@/features/kitchen/types';

function renderKettleOverlays(
  kitchen: KitchenState,
  onInteractKettle = vi.fn()
) {
  const ref = { current: new Map<number, HTMLButtonElement>() };
  render(
    <KettleWorldOverlays
      kitchen={kitchen}
      soundEnabled={false}
      kettleBadgeElMapRef={ref}
      onInteractKettle={onInteractKettle}
    />
  );
  return { onInteractKettle };
}

describe('KettleWorldOverlays', () => {
  afterEach(() => {
    cleanup();
  });

  it('scales cleanly from 3 to 5 kettles (K1–K3, K1–K4, K1–K5)', () => {
    renderKettleOverlays(
      ensureKitchenKettlesForWing(createInitialKitchenState(), 3)
    );
    expect(screen.getByText('K1')).toBeDefined();
    expect(screen.getByText('K3')).toBeDefined();
    expect(screen.queryByText('K4')).toBeNull();
    cleanup();

    renderKettleOverlays(
      ensureKitchenKettlesForWing(createInitialKitchenState(), 4)
    );
    expect(screen.getByText('K4')).toBeDefined();
    expect(screen.queryByText('K5')).toBeNull();
    cleanup();

    renderKettleOverlays(
      ensureKitchenKettlesForWing(createInitialKitchenState(), 5)
    );
    for (const label of ['K1', 'K2', 'K3', 'K4', 'K5']) {
      expect(screen.getByText(label)).toBeDefined();
    }
  });

  it('highlights empty kettles with +K1 when holding raw leaves', () => {
    const kitchen = createInitialKitchenState();
    kitchen.held = { kind: 'raw_base', base: 'matcha' };
    renderKettleOverlays(kitchen);

    expect(screen.getByText('+K1')).toBeDefined();
    expect(screen.getByText('+K2')).toBeDefined();
    expect(screen.getByText('+K3')).toBeDefined();
  });

  it('renders brewing, Ready!, and Over states accurately', () => {
    const kitchen = createInitialKitchenState();
    kitchen.kettles[0] = {
      ...kitchen.kettles[0],
      status: 'brewing',
      base: 'matcha',
      elapsedSec: 3,
      targetSec: 6,
    };
    kitchen.kettles[1] = {
      ...kitchen.kettles[1],
      status: 'perfect',
      base: 'hibiscus',
      elapsedSec: 6.2,
      targetSec: 6,
    };
    kitchen.kettles[2] = {
      ...kitchen.kettles[2],
      status: 'oversteeped',
      base: 'lavender',
      elapsedSec: 16,
      targetSec: 6,
    };
    renderKettleOverlays(kitchen);

    expect(
      screen.getByRole('button', { name: /Kettle K1: Matcha, Brewing/i })
    ).toBeDefined();
    expect(screen.getByText('Ready!')).toBeDefined();
    expect(screen.getByText('Over')).toBeDefined();
  });

  it('invokes onInteractKettle with 3 and 4 when clicking K4 and K5', () => {
    const kitchen = ensureKitchenKettlesForWing(createInitialKitchenState(), 5);
    const { onInteractKettle } = renderKettleOverlays(kitchen);

    fireEvent.click(screen.getByRole('button', { name: /Kettle K4/i }));
    fireEvent.click(screen.getByRole('button', { name: /Kettle K5/i }));

    expect(onInteractKettle).toHaveBeenNthCalledWith(1, 3);
    expect(onInteractKettle).toHaveBeenNthCalledWith(2, 4);
  });
});
