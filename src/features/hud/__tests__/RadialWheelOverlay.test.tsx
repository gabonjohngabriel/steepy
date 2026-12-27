import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RadialWheelOverlay } from '../components/RadialWheelOverlay';

describe('RadialWheelOverlay', () => {
  it('keeps hovered slice selected instead of snapping back to the first item', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();

    render(
      <RadialWheelOverlay
        open
        soundEnabled={false}
        onClose={onClose}
        onSelect={onSelect}
      />
    );

    const hub = screen.getByTestId('radial-hub-label');
    expect(hub.textContent).toBe('Health');

    const scheduleBtn = screen.getByRole('button', { name: /Schedule/i });
    fireEvent.mouseEnter(scheduleBtn);
    expect(hub.textContent).toBe('Schedule');

    const modulesBtn = screen.getByRole('button', { name: /Modules/i });
    fireEvent.mouseEnter(modulesBtn);
    expect(hub.textContent).toBe('Modules');

    const breatheBtn = screen.getByRole('button', { name: /Breathe/i });
    fireEvent.mouseEnter(breatheBtn);
    expect(hub.textContent).toBe('Breathe');

    // Back to Schedule and click triggers the right action
    fireEvent.mouseEnter(scheduleBtn);
    expect(hub.textContent).toBe('Schedule');
    fireEvent.click(scheduleBtn);
    expect(onSelect).toHaveBeenCalledWith('schedule');
  });
});
