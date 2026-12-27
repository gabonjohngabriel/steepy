import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { BuildModeBar, DecorShopModal } from '../DecorShopBuildBar';
import { AcDialogueBox } from '@/shared/ui/primitives';
import { DECOR_CATALOG } from '../../../lib/decorCatalog';
import { useSteepStore } from '../../../store/useSteepStore';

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

  it('renders all 22 decor items in the Cat Cart Decor Shop', () => {
    expect(DECOR_CATALOG).toHaveLength(22);

    render(
      <DecorShopModal
        open={true}
        onClose={vi.fn()}
        onPlaceInBuildMode={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /All \(22\)/i })).toBeDefined();
    for (const item of DECOR_CATALOG) {
      expect(
        screen.getByRole('button', { name: new RegExp(item.name, 'i') })
      ).toBeDefined();
    }
  });

  it('expands cafe plot from 7×7 to 12×12 in BuildModeBar and shows Hanging helper & Placed count', () => {
    const hangingItem = DECOR_CATALOG.find((d) => d.category === 'hanging')!;
    useSteepStore.setState({
      beans: 300,
      cafePlotTier: 0,
      ownedDecorIds: [hangingItem.id],
      placedDecor: { 'arch_hook_0': hangingItem.id },
      placedGridDecor: [],
    });

    render(
      <BuildModeBar
        selectedDecorId={hangingItem.id}
        buildRotationDeg={0}
        buildRotationMode="snap45"
        onToggleRotationMode={vi.fn()}
        onChangeRotationDeg={vi.fn()}
        onRotate={vi.fn()}
        onSelectDecor={vi.fn()}
        onExitBuildMode={vi.fn()}
        onOpenShop={vi.fn()}
      />
    );

    // Hanging helper pill & Placed badge from placedDecor
    expect(
      screen.getByText(
        new RegExp(`Hanging ${hangingItem.name} — Click any glowing overhead hook above the café!`, 'i')
      )
    ).toBeDefined();
    expect(screen.getByText('1 owned · 1 placed')).toBeDefined();
    expect(screen.getByText('Placed')).toBeDefined();

    // Initial 7x7 plot badge & Expand Plot button
    expect(screen.getByText('7×7 Plot · 3 Tables')).toBeDefined();
    const expandBtn = screen.getByRole('button', {
      name: /\+ Expand Plot \(12×12 · 95 Beans\)/i,
    });
    fireEvent.click(expandBtn);

    expect(useSteepStore.getState().cafePlotTier).toBe(1);
    expect(screen.getByText('12×12 Plot · 5 Tables')).toBeDefined();
  });
});
