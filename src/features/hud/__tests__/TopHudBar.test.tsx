import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useSteepStore } from '@/store/useSteepStore';
import { SteepHudOverlay } from '../components/hud/SteepHudOverlay';

function renderHud(overrides: Partial<Parameters<typeof SteepHudOverlay>[0]> = {}) {
  const callbacks = {
    onDismissOwlToast: vi.fn(),
    onOpenPhone: vi.fn(),
    onOpenRadialWheel: vi.fn(),
    onOpenBrewStation: vi.fn(),
    onOpenBrewGuest: vi.fn(),
    onClickSeatedGuest: vi.fn(),
    onOpenNotes: vi.fn(),
    onOpenBreathe: vi.fn(),
    onOpenSleep: vi.fn(),
    onOpenDemo: vi.fn(),
    onResumeStudy: vi.fn(),
    onChangeView: vi.fn(),
    onToggleCameraView: vi.fn(),
    onOpenNotifications: vi.fn(),
    onOpenShortcuts: vi.fn(),
    onOpenCertification: vi.fn(),
  };

  render(
    <SteepHudOverlay
      owlToast={null}
      activeView="cafe"
      cameraViewMode="cafe"
      unreadNotificationsCount={2}
      {...callbacks}
      {...overrides}
    />
  );

  return callbacks;
}

describe('TopHudBar & SteepHudOverlay (no bottom dock)', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders relocated Beans pill in top HUD and removes bottom Pour & Garnish button', () => {
    renderHud();

    expect(screen.getByTestId('beans')).toBeDefined();
    expect(screen.getByTestId('day-cycle-pill')).toBeDefined();
    expect(screen.getByRole('button', { name: /Health Hub/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Café Lobby/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Hotel Tower/i })).toBeDefined();
    expect(screen.queryByRole('button', { name: /Pour & Garnish/i })).toBeNull();
  });

  it('opens the consolidated System Menu with Day/Night, Audio/Ambience, Notes, Quick Wheel, Shortcuts, and Demo', () => {
    const cbs = renderHud();

    fireEvent.click(screen.getByRole('button', { name: 'Open System Menu' }));

    expect(screen.getByTestId('day-night-cycle-card')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Background Music' })).toBeDefined();
    expect(screen.getByRole('slider', { name: 'Music volume' })).toBeDefined();
    expect(screen.getByText('Café Sound Effects')).toBeDefined();
    expect(screen.getByLabelText('SFX volume')).toBeDefined();
    expect(screen.getByLabelText('Ambience volume')).toBeDefined();
    expect(screen.getByText('Gentle Rain')).toBeDefined();
    expect(screen.getByText('Café Hearth')).toBeDefined();
    expect(screen.getByText('Night Crickets')).toBeDefined();

    // Toggling Background Music & volume updates store independently of soundEnabled
    const prevSound = useSteepStore.getState().soundEnabled;
    fireEvent.click(screen.getByRole('button', { name: 'Background Music' }));
    expect(useSteepStore.getState().musicEnabled).toBe(false);
    expect(useSteepStore.getState().soundEnabled).toBe(prevSound);
    fireEvent.change(screen.getByRole('slider', { name: 'Music volume' }), {
      target: { value: '60' },
    });
    expect(useSteepStore.getState().musicVolume).toBeCloseTo(0.6, 5);
    useSteepStore.getState().toggleMusic();
    useSteepStore.getState().setMusicVolume(0.35);

    fireEvent.click(screen.getByRole('button', { name: /Quick Wheel/i }));
    expect(cbs.onOpenRadialWheel).toHaveBeenCalledTimes(1);

    // Re-open and test Shortcuts + Notes + Demo callbacks
    fireEvent.click(screen.getByRole('button', { name: 'Open System Menu' }));
    fireEvent.click(screen.getByRole('button', { name: /Keyboard Shortcuts/i }));
    expect(cbs.onOpenShortcuts).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Open System Menu' }));
    fireEvent.click(screen.getByRole('button', { name: /Study & Calm Notes/i }));
    expect(cbs.onOpenNotes).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Open System Menu' }));
    fireEvent.click(screen.getByRole('button', { name: /Demo Controls/i }));
    expect(cbs.onOpenDemo).toHaveBeenCalledTimes(1);
  });

  it('renders topCenterKitchenSlot in café view as an absolute overlay without shifting the left rail', () => {
    renderHud({
      activeView: 'cafe',
      topCenterKitchenSlot: <div data-testid="kitchen-slot">Hands Card</div>,
    });
    const kitchenSlot = screen.getByTestId('kitchen-slot');
    const slotWrapper = kitchenSlot.parentElement;
    expect(slotWrapper).not.toBeNull();
    expect(slotWrapper?.className).toContain('absolute');
    expect(slotWrapper?.className).toContain('left-1/2');
    expect(slotWrapper?.className).toContain('-translate-x-1/2');
    expect(slotWrapper?.className).toContain('pointer-events-none');
    expect(slotWrapper?.className).not.toContain('mt-1.5');

    const railWithSlot = screen.getByLabelText('Café status rail').className;
    cleanup();

    renderHud({
      activeView: 'cafe',
      topCenterKitchenSlot: null,
    });
    expect(screen.queryByTestId('kitchen-slot')).toBeNull();
    const railWithoutSlot = screen.getByLabelText('Café status rail').className;
    expect(railWithoutSlot).toBe(railWithSlot);
    cleanup();

    renderHud({
      activeView: 'tower',
      cameraViewMode: 'tower',
      topCenterKitchenSlot: <div data-testid="kitchen-slot">Hands Card</div>,
    });
    expect(screen.queryByTestId('kitchen-slot')).toBeNull();
  });
});
