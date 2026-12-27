import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useSteepStore } from '@/store/useSteepStore';
import { SteepHudOverlay } from '../components/hud/SteepHudOverlay';

function renderOverlay(
  overrides: Partial<Parameters<typeof SteepHudOverlay>[0]> = {}
) {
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
    onSwitchCafeMode: vi.fn(),
  };

  render(
    <SteepHudOverlay
      owlToast={null}
      activeView="cafe"
      cameraViewMode="cafe"
      {...callbacks}
      {...overrides}
    />
  );

  return callbacks;
}

describe('SteepHudOverlay café shift mode toggle', () => {
  const initialCafeFlow = useSteepStore.getState().cafeFlow;

  beforeEach(() => {
    useSteepStore.setState({ cafeFlow: { ...initialCafeFlow, mode: 'idle', guests: [] } });
  });

  afterEach(() => {
    cleanup();
    useSteepStore.setState({ cafeFlow: initialCafeFlow });
  });

  it('does not render the shift mode toggle when cafeFlow.mode is idle', () => {
    renderOverlay();

    expect(screen.queryByRole('group', { name: 'Café shift mode' })).toBeNull();
  });

  it('renders the toggle in relax mode and switches only when clicking Review', () => {
    useSteepStore.setState({
      cafeFlow: { ...initialCafeFlow, mode: 'relax', guests: [] },
    });
    const cbs = renderOverlay();

    const group = screen.getByRole('group', { name: 'Café shift mode' });
    expect(group).toBeDefined();

    const relaxBtn = screen.getByRole('button', { name: 'Relax' });
    const reviewBtn = screen.getByRole('button', { name: 'Review 4:00' });

    expect(relaxBtn.getAttribute('aria-pressed')).toBe('true');
    expect(reviewBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(relaxBtn);
    expect(cbs.onSwitchCafeMode).not.toHaveBeenCalled();

    fireEvent.click(reviewBtn);
    expect(cbs.onSwitchCafeMode).toHaveBeenCalledTimes(1);
    expect(cbs.onSwitchCafeMode).toHaveBeenCalledWith('review');
  });

  it('renders the toggle in review mode and switches only when clicking Relax', () => {
    useSteepStore.setState({
      cafeFlow: { ...initialCafeFlow, mode: 'review', guests: [] },
    });
    const cbs = renderOverlay();

    const relaxBtn = screen.getByRole('button', { name: 'Relax' });
    const reviewBtn = screen.getByRole('button', { name: 'Review 4:00' });

    expect(relaxBtn.getAttribute('aria-pressed')).toBe('false');
    expect(reviewBtn.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(reviewBtn);
    expect(cbs.onSwitchCafeMode).not.toHaveBeenCalled();

    fireEvent.click(relaxBtn);
    expect(cbs.onSwitchCafeMode).toHaveBeenCalledTimes(1);
    expect(cbs.onSwitchCafeMode).toHaveBeenCalledWith('relax');
  });

  it('forwards isBedtimeLocked into the resolved music mood shown in System Menu', () => {
    useSteepStore.setState({
      cycleHour: 12,
      cafeFlow: { ...initialCafeFlow, mode: 'relax', guests: [] },
    });
    renderOverlay({ isBedtimeLocked: true });

    fireEvent.click(screen.getByRole('button', { name: 'Open System Menu' }));
    expect(screen.getByText(/Starry Night · Forget Me Not/)).toBeDefined();
  });
});
