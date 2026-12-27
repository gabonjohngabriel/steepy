import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KitchenHandsPanel } from '../components/KitchenHandsPanel';
import {
  createInitialKitchenState,
  ensureKitchenKettlesForWing,
} from '../engine';
import type { KitchenState } from '../types/kitchen.types';
import type { CarryingCupState } from '@/features/cafe';

function renderPanel(opts: {
  kitchen?: KitchenState;
  slotsPerFloor?: number;
  nearestStation?: string | null;
  forceShowPantry?: boolean;
  carryingCup?: CarryingCupState | null;
  onPickBase?: ReturnType<typeof vi.fn>;
  onToggleGarnish?: ReturnType<typeof vi.fn>;
  onOpenGarnishModal?: ReturnType<typeof vi.fn>;
  onDeliverCarrying?: ReturnType<typeof vi.fn>;
  onClearTrash?: ReturnType<typeof vi.fn>;
  onTogglePrepSlot?: ReturnType<typeof vi.fn>;
  onInteractKettle?: ReturnType<typeof vi.fn>;
  onWalkToStation?: ReturnType<typeof vi.fn>;
} = {}) {
  const kitchen =
    opts.kitchen ??
    ensureKitchenKettlesForWing(
      createInitialKitchenState(),
      opts.slotsPerFloor ?? 3
    );
  const onPickBase = opts.onPickBase ?? vi.fn();
  const onToggleGarnish = opts.onToggleGarnish ?? vi.fn();
  const onOpenGarnishModal = opts.onOpenGarnishModal ?? vi.fn();
  const onDeliverCarrying = opts.onDeliverCarrying ?? vi.fn();

  render(
    <KitchenHandsPanel
      kitchen={kitchen}
      activeGuests={[]}
      nearestStation={opts.nearestStation ?? null}
      soundEnabled={false}
      slotsPerFloor={opts.slotsPerFloor}
      forceShowPantry={opts.forceShowPantry}
      carryingCup={opts.carryingCup ?? null}
      onPickBase={onPickBase}
      onToggleGarnish={onToggleGarnish}
      onOpenGarnishModal={onOpenGarnishModal}
      onDeliverCarrying={onDeliverCarrying}
      onClearTrash={opts.onClearTrash ?? vi.fn()}
      onTogglePrepSlot={opts.onTogglePrepSlot ?? vi.fn()}
      onInteractKettle={opts.onInteractKettle ?? vi.fn()}
      onWalkToStation={opts.onWalkToStation ?? vi.fn()}
    />
  );

  return {
    onPickBase,
    onToggleGarnish,
    onOpenGarnishModal,
    onDeliverCarrying,
  };
}

describe('KitchenHandsPanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Hands Empty and walks to Pantry on click (no kettle strip)', () => {
    const onWalkToStation = vi.fn();
    renderPanel({ onWalkToStation });

    expect(screen.getByText('Hands Empty')).toBeDefined();
    expect(screen.getByText('1. Pantry')).toBeDefined();
    expect(screen.queryByText('K1')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Hands Empty/i }));
    expect(onWalkToStation).toHaveBeenCalledWith('pantry');
  });

  it('renders raw tea leaves state and walks to first empty kettle', () => {
    const onInteractKettle = vi.fn();
    const kitchen = createInitialKitchenState();
    kitchen.held = { kind: 'raw_base', base: 'matcha' };
    renderPanel({ kitchen, onInteractKettle });

    expect(screen.getByText('Matcha Leaves')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Matcha Leaves/i }));
    expect(onInteractKettle).toHaveBeenCalledWith(0);
  });

  it('renders steeped cup state with contextual Garnish button', () => {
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

  it('shows inline Pantry drawer only when at pantry and supports keys 1–6', () => {
    renderPanel({ nearestStation: null });
    expect(screen.queryByLabelText('Pantry base picker')).toBeNull();
    cleanup();

    const { onPickBase } = renderPanel({ nearestStation: 'pantry' });
    expect(screen.getByLabelText('Pantry base picker')).toBeDefined();
    fireEvent.keyDown(window, { key: '1' });
    expect(onPickBase).toHaveBeenCalledTimes(1);
  });

  it('shows inline Garnish drawer only at garnish counter with a cup and supports keys 1–6', () => {
    const kitchen = createInitialKitchenState();
    kitchen.held = {
      kind: 'cup',
      base: 'hibiscus',
      steep01: 0.9,
      steepStatus: 'perfect',
      modifiers: [],
      recipeId: null,
    };
    const { onToggleGarnish } = renderPanel({
      kitchen,
      nearestStation: 'garnish_counter',
    });

    expect(screen.getByLabelText('Garnish counter toppings')).toBeDefined();
    fireEvent.keyDown(window, { key: '2' });
    expect(onToggleGarnish).toHaveBeenCalledTimes(1);
  });
});
