import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { BuildModeBar, DecorShopModal } from '../components';
import { AcDialogueBox } from '@/shared/ui/primitives';
import {
  DECOR_CATALOG,
  MAX_CUSTOMER_SEATS,
  SEATING_CATALOG,
} from '../engine';
import { useSteepStore } from '@/store/useSteepStore';

describe('DecorShopModal dialogue layout and footer stability', () => {
  beforeEach(() => {
    useSteepStore.getState().resetFresh();
    // Ensure plenty of Beans so unowned items show the "Buy & Place!" + "Terrace" badge
    useSteepStore.setState({ beans: 500, soundEnabled: false });
  });

  afterEach(() => {
    cleanup();
  });

  it('keeps AcDialogueBox default props backwards-compatible', () => {
    const onSelect = vi.fn();
    const { container } = render(
      <AcDialogueBox
        speaker="Owl Herbalist"
        choices={[
          {
            id: 'opt-1',
            label: 'Brew Tea',
            badge: 'Warm',
            icon: <span>🍵</span>,
            onSelect,
          },
        ]}
      >
        <p>Welcome back!</p>
      </AcDialogueBox>
    );

    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain('md:items-end');
    expect(root.className).not.toContain('md:items-stretch');

    const bubble = container.querySelector('.ac-dialogue') as HTMLElement;
    expect(bubble.className).not.toContain('justify-center');

    const choiceBtn = screen.getByRole('button', { name: /Brew Tea/i });
    expect(choiceBtn.className).toContain('px-4');
    expect(choiceBtn.className).toContain('py-3');
    expect(choiceBtn.parentElement?.className).toContain('md:w-72');
    expect(choiceBtn.parentElement?.className).toContain('gap-2.5');
  });

  it('renders Miso dialogue with stretched alignment and compact single-line choices for an unowned item', async () => {
    const owned = new Set(useSteepStore.getState().ownedDecorIds);
    const unownedItem = DECOR_CATALOG.find((item) => !owned.has(item.id));
    expect(unownedItem).toBeDefined();

    render(
      <DecorShopModal
        open={true}
        onClose={vi.fn()}
        onPlaceInBuildMode={vi.fn()}
      />
    );

    // Click the unowned item card
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(unownedItem!.name, 'i') })
    );

    const speaker = await screen.findByText('Miso the Cat Cart Keeper');
    const dialogueBubble = speaker.closest('.ac-dialogue') as HTMLElement;
    expect(dialogueBubble).not.toBeNull();
    expect(dialogueBubble.className).toContain('flex');
    expect(dialogueBubble.className).toContain('flex-col');
    expect(dialogueBubble.className).toContain('justify-center');

    const dialogueRoot = dialogueBubble.parentElement as HTMLElement;
    expect(dialogueRoot.className).toContain('md:items-stretch');
    expect(dialogueRoot.className).not.toContain('md:items-end');

    // Choice buttons should be compact and single-line so Buy & Place + TERRACE stay on one row
    const buyPlaceBtn = screen.getByRole('button', {
      name: new RegExp(`Buy & Place! \\(${unownedItem!.cost}\\)`, 'i'),
    });
    expect(buyPlaceBtn.className).toContain('px-3.5');
    expect(buyPlaceBtn.className).toContain('py-2');

    // Icon circle should be compact (h-7 w-7)
    const iconCircle = buyPlaceBtn.querySelector('.rounded-full') as HTMLElement;
    expect(iconCircle).not.toBeNull();
    expect(iconCircle.className).toContain('h-7');
    expect(iconCircle.className).toContain('w-7');

    // Label/badge row must prevent wrapping
    const labelText = screen.getByText(
      `Buy & Place! (${unownedItem!.cost})`
    );
    expect(labelText.className).toContain('whitespace-nowrap');
    expect(labelText.parentElement?.className).toContain('flex-nowrap');

    const terraceBadge = screen.getByText('Terrace');
    expect(terraceBadge.className).toContain('whitespace-nowrap');

    // Choices column uses compact width and gap
    expect(buyPlaceBtn.parentElement?.className).toContain('gap-2');
    expect(buyPlaceBtn.parentElement?.className).toContain('md:w-[19.5rem]');
  });

  it('keeps the dark-brown footer persistently mounted across idle -> select -> switch -> Maybe later', async () => {
    const owned = new Set(useSteepStore.getState().ownedDecorIds);
    const unownedItems = DECOR_CATALOG.filter((item) => !owned.has(item.id));
    expect(unownedItems.length).toBeGreaterThanOrEqual(2);
    const [itemA, itemB] = unownedItems;

    render(
      <DecorShopModal
        open={true}
        onClose={vi.fn()}
        onPlaceInBuildMode={vi.fn()}
      />
    );

    const dialog = screen.getByRole('dialog', { name: /Cat Cart Decor Shop/i });
    const idlePrompt = screen.getByText(/Purr-use the shelves!/i);
    const persistentFooter = idlePrompt.closest(
      '.bg-\\[\\#3B281B\\]'
    ) as HTMLElement;

    expect(persistentFooter).not.toBeNull();
    expect(dialog.contains(persistentFooter)).toBe(true);
    expect(persistentFooter.className).not.toContain('bg-[#3B281B]/95');

    // 1. Idle -> Select Item A
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(itemA.name, 'i') })
    );

    const speakerA = await screen.findByText('Miso the Cat Cart Keeper');
    const dialogueBubbleA = speakerA.closest('.ac-dialogue') as HTMLElement;
    const dialogueAnimContainerA = dialogueBubbleA.parentElement
      ?.parentElement?.parentElement as HTMLElement;

    expect(persistentFooter.isConnected).toBe(true);
    expect(persistentFooter.contains(dialogueBubbleA)).toBe(true);
    // Speaker pill must not be clipped by overflow-hidden (pt-6 wrapper inside overflow-hidden)
    const dialoguePaddingWrap = dialogueBubbleA.parentElement
      ?.parentElement as HTMLElement;
    expect(dialoguePaddingWrap.className).toContain('pt-6');
    expect(dialogueAnimContainerA.className).toContain('overflow-hidden');

    // 2. Switch Item A -> Item B (same dialogue container stays mounted, updates in place)
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(itemB.name, 'i') })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: new RegExp(`Buy & Place! \\(${itemB.cost}\\)`, 'i'),
        })
      ).toBeTruthy();
    });

    const speakerB = screen.getByText('Miso the Cat Cart Keeper');
    const dialogueBubbleB = speakerB.closest('.ac-dialogue') as HTMLElement;
    const dialogueAnimContainerB = dialogueBubbleB.parentElement
      ?.parentElement?.parentElement as HTMLElement;

    expect(persistentFooter.contains(dialogueBubbleB)).toBe(true);
    expect(dialogueAnimContainerB).toBe(dialogueAnimContainerA);

    // 3. Click "Maybe later" -> returns cleanly to idle prompt while footer never unmounts
    fireEvent.click(screen.getByRole('button', { name: /Maybe later/i }));

    await waitFor(() => {
      expect(screen.getByText(/Purr-use the shelves!/i)).toBeTruthy();
      expect(screen.queryByText('Miso the Cat Cart Keeper')).toBeNull();
    });

    const afterFooter = screen
      .getByText(/Purr-use the shelves!/i)
      .closest('.bg-\\[\\#3B281B\\]') as HTMLElement;
    expect(afterFooter).toBe(persistentFooter);
  });

  it('renders all 26 decor items in the Cat Cart Decor Shop', () => {
    expect(DECOR_CATALOG).toHaveLength(26);

    render(
      <DecorShopModal
        open={true}
        onClose={vi.fn()}
        onPlaceInBuildMode={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /All \(26\)/i })).toBeDefined();
    for (const item of DECOR_CATALOG) {
      const heading = screen.getByRole('heading', { name: item.name });
      expect(heading.closest('button')).not.toBeNull();
    }
  });

  it('filters to the Seating tab and renders all 4 seating items', () => {
    render(
      <DecorShopModal
        open={true}
        onClose={vi.fn()}
        onPlaceInBuildMode={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^Seating$/i }));

    expect(SEATING_CATALOG).toHaveLength(4);
    expect(
      screen.getByRole('button', { name: /Cozy Bistro Table/i })
    ).toBeDefined();
    expect(
      screen.getByRole('button', { name: /Scholar's Study Desk/i })
    ).toBeDefined();
    expect(
      screen.getByRole('button', { name: /Tea Lounge Low Table/i })
    ).toBeDefined();
    expect(
      screen.getByRole('button', { name: /Garden Booth Table/i })
    ).toBeDefined();
  });

  it('allows repeatable seating purchases and disables further buys at Max 16 Seats', async () => {
    useSteepStore.setState({
      beans: 2000,
      ownedSeatingCounts: { seating_bistro: 2 },
      placedGridDecor: [],
      soundEnabled: false,
    });

    render(
      <DecorShopModal
        open={true}
        onClose={vi.fn()}
        onPlaceInBuildMode={vi.fn()}
      />
    );

    expect(screen.getByText(`3 / ${MAX_CUSTOMER_SEATS} Seats`)).toBeDefined();

    // Buy Cozy Bistro Table twice in a row via Buy for Inventory
    fireEvent.click(
      screen
        .getByRole('heading', { name: 'Cozy Bistro Table' })
        .closest('button')!
    );
    fireEvent.click(
      await screen.findByRole('button', { name: /Buy for Inventory/i })
    );
    expect(useSteepStore.getState().ownedSeatingCounts.seating_bistro).toBe(3);

    fireEvent.click(
      screen
        .getByRole('heading', { name: 'Cozy Bistro Table' })
        .closest('button')!
    );
    fireEvent.click(
      await screen.findByRole('button', { name: /Buy for Inventory/i })
    );
    expect(useSteepStore.getState().ownedSeatingCounts.seating_bistro).toBe(4);
    expect(screen.getByText(`5 / ${MAX_CUSTOMER_SEATS} Seats`)).toBeDefined();

    // Hit the 16-seat cap (1 indoor + 15 outdoor)
    act(() => {
      useSteepStore.setState({
        ownedSeatingCounts: { seating_bistro: 15 },
      });
    });
    expect(screen.getByText(`16 / ${MAX_CUSTOMER_SEATS} Seats`)).toBeDefined();

    fireEvent.click(
      screen
        .getByRole('heading', { name: "Scholar's Study Desk" })
        .closest('button')!
    );
    const maxSeatsBtn = await screen.findByRole('button', {
      name: /Max 16 Seats Reached/i,
    });
    expect(maxSeatsBtn).toHaveProperty('disabled', true);
  });

  it('shows Open Terrace, seat pill, Select / Move tool, and PlacedItemInspector in BuildModeBar (no Expand Plot)', () => {
    const hangingItem = DECOR_CATALOG.find((d) => d.category === 'hanging')!;
    useSteepStore.setState({
      beans: 300,
      ownedDecorIds: [hangingItem.id],
      ownedSeatingCounts: { seating_bistro: 2 },
      placedDecor: { arch_hook_0: hangingItem.id },
      placedGridDecor: [
        {
          id: 'starter_table_west',
          decorId: 'seating_bistro',
          col: 6,
          row: 2,
          rotation: 0,
          rotationDeg: 0,
          finishId: 'honey_oak',
          seatIndex: 0,
        },
      ],
    });

    const onSelectDecor = vi.fn();
    const onSetSelectedFinish = vi.fn();

    render(
      <BuildModeBar
        selectedDecorId={hangingItem.id}
        buildToolMode="place"
        selectedPlacedId="starter_table_west"
        movingPlacedId={null}
        buildRotationDeg={0}
        buildRotationMode="snap45"
        onChangeToolMode={vi.fn()}
        onSelectPlacedId={vi.fn()}
        onToggleMoveSelected={vi.fn()}
        onRotateSelectedStep={vi.fn()}
        onSetSelectedRotationDeg={vi.fn()}
        onSetSelectedFinish={onSetSelectedFinish}
        onStashSelected={vi.fn()}
        onToggleRotationMode={vi.fn()}
        onChangeRotationDeg={vi.fn()}
        onRotate={vi.fn()}
        onSelectDecor={onSelectDecor}
        onExitBuildMode={vi.fn()}
        onOpenShop={vi.fn()}
      />
    );

    // No Expand Plot button anywhere
    expect(screen.queryByText(/Expand Plot/i)).toBeNull();
    expect(screen.getByText('Open Terrace')).toBeDefined();
    expect(screen.getByText(`2 / ${MAX_CUSTOMER_SEATS} Seats`)).toBeDefined();

    // Select / Move tool exists right next to Remove
    expect(screen.getByRole('button', { name: /Select \/ Move/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /^Remove/i })).toBeDefined();

    // Owned seating shows 1 left badge (2 owned, 1 placed)
    expect(screen.getByText('1 left')).toBeDefined();

    // Hanging helper pill & Placed count
    expect(
      screen.getByText(
        new RegExp(
          `Hanging ${hangingItem.name} — Click any glowing overhead hook above the café!`,
          'i'
        )
      )
    ).toBeDefined();
    expect(screen.getByText('Placed')).toBeDefined();

    // PlacedItemInspector renders for selected seating table with finish swatches
    expect(screen.getByLabelText(/Cozy Bistro Table Inspector/i)).toBeDefined();
    expect(screen.getByText('Ready for guests')).toBeDefined();
    fireEvent.click(
      screen.getByRole('button', { name: /Set finish to Matcha Cedar/i })
    );
    expect(onSetSelectedFinish).toHaveBeenCalledWith('matcha_cedar');
  });
});
