import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
    expect(screen.getByText('Café Sound Effects')).toBeDefined();
    expect(screen.getByText('Gentle Rain')).toBeDefined();
    expect(screen.getByText('Café Hearth')).toBeDefined();
    expect(screen.getByText('Night Crickets')).toBeDefined();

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

  it('renders leftRailKitchenSlot inside the café left rail and hides it outside café view', () => {
    renderHud({
      activeView: 'cafe',
      leftRailKitchenSlot: <div data-testid="kitchen-slot">Hands Card</div>,
    });
    expect(screen.getByTestId('kitchen-slot')).toBeDefined();
    cleanup();

    renderHud({
      activeView: 'tower',
      cameraViewMode: 'tower',
      leftRailKitchenSlot: <div data-testid="kitchen-slot">Hands Card</div>,
    });
    expect(screen.queryByTestId('kitchen-slot')).toBeNull();
  });
});
