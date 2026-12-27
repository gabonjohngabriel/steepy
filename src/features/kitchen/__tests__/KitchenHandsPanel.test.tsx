import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KitchenHandsPanel } from '../components/KitchenHandsPanel';
import {
  createInitialKitchenState,
  ensureKitchenKettlesForWing,
} from '../engine';
import type { KitchenState } from '../types/kitchen.types';
import type { CarryingCupState } from '@/features/cafe';

function renderPanel(
  opts: {
    kitchen?: KitchenState;
    slotsPerFloor?: number;
    carryingCup?: CarryingCupState | null;
    onOpenPantryModal?: ReturnType<typeof vi.fn>;
    onOpenGarnishModal?: ReturnType<typeof vi.fn>;
    onDeliverCarrying?: ReturnType<typeof vi.fn>;
    onClearTrash?: ReturnType<typeof vi.fn>;
    onTogglePrepSlot?: ReturnType<typeof vi.fn>;
    onInteractKettle?: ReturnType<typeof vi.fn>;
    onWalkToStation?: ReturnType<typeof vi.fn>;
  } = {}
) {
  const kitchen =
    opts.kitchen ??
    ensureKitchenKettlesForWing(
      createInitialKitchenState(),
      opts.slotsPerFloor ?? 3
    );
  const onOpenPantryModal = opts.onOpenPantryModal;
  const onOpenGarnishModal = opts.onOpenGarnishModal ?? vi.fn();
  const onDeliverCarrying = opts.onDeliverCarrying ?? vi.fn();

  render(
    <KitchenHandsPanel
      kitchen={kitchen}
      activeGuests={[]}
      soundEnabled={false}
      slotsPerFloor={opts.slotsPerFloor}
      carryingCup={opts.carryingCup ?? null}
      onOpenPantryModal={onOpenPantryModal}
      onOpenGarnishModal={onOpenGarnishModal}
      onDeliverCarrying={onDeliverCarrying}
      onClearTrash={opts.onClearTrash ?? vi.fn()}
      onTogglePrepSlot={opts.onTogglePrepSlot ?? vi.fn()}
      onInteractKettle={opts.onInteractKettle ?? vi.fn()}
      onWalkToStation={opts.onWalkToStation ?? vi.fn()}
    />
  );

  return {
    onOpenPantryModal,
    onOpenGarnishModal,
    onDeliverCarrying,
  };
}

describe('KitchenHandsPanel (compact top-center bar)', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Hands Empty and opens Pantry modal on click', () => {
    const onOpenPantryModal = vi.fn();
    const onWalkToStation = vi.fn();
    renderPanel({ onOpenPantryModal, onWalkToStation });

    expect(screen.getByText('Hands Empty')).toBeDefined();
    expect(screen.getByText('1. Pantry')).toBeDefined();
    expect(screen.queryByText('K1')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Hands Empty/i }));
    expect(onOpenPantryModal).toHaveBeenCalledTimes(1);
    expect(onWalkToStation).not.toHaveBeenCalled();
  });

  it('falls back to walking to Pantry when onOpenPantryModal is omitted', () => {
    const onWalkToStation = vi.fn();
    renderPanel({ onWalkToStation });

    fireEvent.click(screen.getByRole('button', { name: /Hands Empty/i }));
    expect(onWalkToStation).toHaveBeenCalledWith('pantry');
  });

  it('renders raw tea leaves state and walks to first empty kettle', () => {
    const onInteractKettle = vi.fn();
    const onClearTrash = vi.fn();
    const onTogglePrepSlot = vi.fn();
    const kitchen = createInitialKitchenState();
    kitchen.held = { kind: 'raw_base', base: 'matcha' };
    renderPanel({
      kitchen,
      onInteractKettle,
      onClearTrash,
      onTogglePrepSlot,
    });

    expect(screen.getByText('Matcha Leaves')).toBeDefined();
    expect(screen.getByText('2. Load Kettle')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Matcha Leaves/i }));
    expect(onInteractKettle).toHaveBeenCalledWith(0);

    fireEvent.click(screen.getByRole('button', { name: 'Prep' }));
    expect(onTogglePrepSlot).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Toss' }));
    expect(onClearTrash).toHaveBeenCalledTimes(1);
  });

  it('renders steeped cup state with contextual Garnish button and no inline garnish drawer', () => {
    const kitchen = createInitialKitchenState();
    kitchen.held = {
      kind: 'cup',
      base: 'chamomile',
      steep01: 0.9,
      steepStatus: 'perfect',
      modifiers: ['honey'],
      recipeId: 'chamomile_honey',
    };
    const { onOpenGarnishModal } = renderPanel({ kitchen });

    expect(screen.getByText('Chamomile Cup')).toBeDefined();
    expect(screen.getByText('Perfect!')).toBeDefined();
    expect(screen.queryByLabelText('Garnish counter toppings')).toBeNull();
    expect(screen.queryByLabelText('Pantry base picker')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Garnish' }));
    expect(onOpenGarnishModal).toHaveBeenCalledTimes(1);
  });

  it('renders Dirty Mug state and walks to Dish Sink', () => {
    const onWalkToStation = vi.fn();
    const kitchen = createInitialKitchenState();
    kitchen.held = { kind: 'dirty_mug', tableIndex: 0 };
    renderPanel({ kitchen, onWalkToStation });

    expect(screen.getByText('Dirty Mug')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Dirty Mug/i }));
    expect(onWalkToStation).toHaveBeenCalledWith('dish_sink');
  });

  it('renders carrying cup card with Deliver CTA', () => {
    const carryingCup: CarryingCupState = {
      guestId: 'guest-1',
      guestName: 'Clover',
      visitorId: 'rabbit',
      recipeId: 'matcha_oat_latte',
      recipeName: 'Matcha Oat Latte',
      brewResult: {
        quality: 'cozy_perfect',
        beansEarned: 12,
        starDelta: 0.1,
        heartDelta: 1,
        feedbackLine: 'Perfect cup!',
        baseMatched: true,
        steepInSweetSpot: true,
        modifiersMatched: true,
      },
      beansAwarded: 12,
      rewardTier: 'full',
    };
    const { onDeliverCarrying } = renderPanel({ carryingCup });

    expect(screen.getByText('Matcha Oat Latte')).toBeDefined();
    expect(screen.getByText(/Deliver to Clover/i)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Deliver' }));
    expect(onDeliverCarrying).toHaveBeenCalledWith('guest-1');
  });

  it('scales wing café perk pill accurately for 3–6 slots', () => {
    renderPanel({ slotsPerFloor: 3 });
    expect(screen.queryByLabelText('Wing cafe perk')).toBeNull();
    cleanup();

    renderPanel({ slotsPerFloor: 4 });
    expect(screen.getByLabelText('Wing cafe perk').textContent).toBe(
      'K4 + Reading Nook'
    );
    cleanup();

    renderPanel({ slotsPerFloor: 5 });
    expect(screen.getByLabelText('Wing cafe perk').textContent).toBe(
      '🥐 +15% Tips · K5'
    );
    cleanup();

    renderPanel({ slotsPerFloor: 6 });
    expect(screen.getByLabelText('Wing cafe perk').textContent).toBe(
      '🥐 +25% Tips · Grand Bar'
    );
  });
});
