import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KitchenHudOverlay } from '../KitchenHudOverlay';
import {
  createInitialKitchenState,
  ensureKitchenKettlesForWing,
} from '../../../lib/kitchenEngine';

function renderOverlay(slotsPerFloor?: number, onInteractKettle = vi.fn()) {
  const kitchen = ensureKitchenKettlesForWing(
    createInitialKitchenState(),
    slotsPerFloor ?? 3
  );
  render(
    <KitchenHudOverlay
      kitchen={kitchen}
      activeGuests={[]}
      nearestStation={null}
      soundEnabled={false}
      slotsPerFloor={slotsPerFloor}
      onPickBase={vi.fn()}
      onToggleGarnish={vi.fn()}
      onClearTrash={vi.fn()}
      onTogglePrepSlot={vi.fn()}
      onInteractKettle={onInteractKettle}
    />
  );
  return { onInteractKettle };
}

describe('KitchenHudOverlay wing café kettle scaling & perk pill', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders 3 kettles (K1–K3) with no perk pill at 3 slots', () => {
    renderOverlay(3);

    expect(screen.getByText('K1')).toBeDefined();
    expect(screen.getByText('K2')).toBeDefined();
    expect(screen.getByText('K3')).toBeDefined();
    expect(screen.queryByText('K4')).toBeNull();
    expect(screen.queryByText('K5')).toBeNull();
    expect(screen.queryByLabelText('Wing cafe perk')).toBeNull();
  });

  it('renders 4 kettles and the K4 + Reading Nook perk pill at 4 slots', () => {
    renderOverlay(4);

    expect(screen.getByText('K1')).toBeDefined();
    expect(screen.getByText('K2')).toBeDefined();
    expect(screen.getByText('K3')).toBeDefined();
    expect(screen.getByText('K4')).toBeDefined();
    expect(screen.queryByText('K5')).toBeNull();
    expect(screen.getByLabelText('Wing cafe perk').textContent).toBe(
      'K4 + Reading Nook'
    );
  });

  it('renders 5 kettles and the 🥐 +15% Tips · K5 perk badge at 5 slots', () => {
    renderOverlay(5);

    for (const label of ['K1', 'K2', 'K3', 'K4', 'K5']) {
      expect(screen.getByText(label)).toBeDefined();
    }
    expect(screen.getByLabelText('Wing cafe perk').textContent).toBe(
      '🥐 +15% Tips · K5'
    );
  });

  it('renders 5 kettles and the 🥐 +25% Tips · Grand Bar perk badge at 6 slots', () => {
    renderOverlay(6);

    for (const label of ['K1', 'K2', 'K3', 'K4', 'K5']) {
      expect(screen.getByText(label)).toBeDefined();
    }
    expect(screen.getByLabelText('Wing cafe perk').textContent).toBe(
      '🥐 +25% Tips · Grand Bar'
    );
  });

  it('calls onInteractKettle with 3 and 4 when clicking K4 and K5', () => {
    const onInteractKettle = vi.fn();
    renderOverlay(5, onInteractKettle);

    fireEvent.click(screen.getByRole('button', { name: /K4/i }));
    fireEvent.click(screen.getByRole('button', { name: /K5/i }));

    expect(onInteractKettle).toHaveBeenNthCalledWith(1, 3);
    expect(onInteractKettle).toHaveBeenNthCalledWith(2, 4);
  });
});
