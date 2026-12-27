import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PantryBaseModal } from '../components/PantryBaseModal';
import type { CafeFlowGuest } from '@/features/cafe';

const sampleGuests: CafeFlowGuest[] = [
  {
    id: 'g-1',
    visitorId: 'rabbit',
    visitorName: 'Pip',
    recipeId: 'lavender-moon',
    phase: 'seated_ordered',
    tableIndex: 0,
    patience01: 0.9,
    arrivedAtMs: 0,
    seatedAtMs: 0,
    orderedAtMs: 0,
    quizOutcome: 'correct',
    isScholarVip: false,
    scholarQuizClaimed: false,
    orderPromptText: 'Lavender Moon Milk',
  } as unknown as CafeFlowGuest,
];

describe('PantryBaseModal', () => {
  afterEach(() => {
    cleanup();
  });

  it('does not render when closed', () => {
    render(
      <PantryBaseModal
        open={false}
        activeGuests={sampleGuests}
        heldBase={null}
        soundEnabled={false}
        onPickBase={vi.fn()}
        onClose={vi.fn()}
      />
    );
    expect(screen.queryByRole('dialog', { name: 'Pantry Base Station' })).toBeNull();
  });

  it('prioritizes waiting guests bases first with Ordered badge and picks + closes on click', () => {
    const onPickBase = vi.fn();
    const onClose = vi.fn();
    render(
      <PantryBaseModal
        open
        activeGuests={sampleGuests}
        heldBase={null}
        soundEnabled={false}
        onPickBase={onPickBase}
        onClose={onClose}
      />
    );

    expect(screen.getByRole('dialog', { name: 'Pantry Base Station' })).toBeDefined();
    expect(screen.getByText(/Waiting: Pip: Lavender/i)).toBeDefined();
    expect(screen.getByText('Ordered')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Lavender/i }));
    expect(onPickBase).toHaveBeenCalledWith('lavender');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('supports keys 1–6 to pick prioritized base and Escape to close without picking', () => {
    const onPickBase = vi.fn();
    const onClose = vi.fn();
    render(
      <PantryBaseModal
        open
        activeGuests={sampleGuests}
        heldBase={null}
        soundEnabled={false}
        onPickBase={onPickBase}
        onClose={onClose}
      />
    );

    fireEvent.keyDown(window, { key: '1' });
    expect(onPickBase).toHaveBeenCalledWith('lavender');
    expect(onClose).toHaveBeenCalledTimes(1);

    onPickBase.mockClear();
    onClose.mockClear();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onPickBase).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
