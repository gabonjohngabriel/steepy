import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { OwlPhoneDrawer } from '../components/OwlPhoneDrawer';

describe('OwlPhoneDrawer', () => {
  afterEach(() => {
    cleanup();
  });

  it('does not show Steepy SVG or phone when closed', () => {
    render(
      <OwlPhoneDrawer
        open={false}
        onClose={vi.fn()}
        onSelectApp={vi.fn()}
        calm={75}
        isEveningWindDown={false}
        notesCount={0}
        claimableMilestonesCount={0}
      />
    );
    expect(screen.queryByRole('img', { name: 'Steepy' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'OwlPhone App Drawer' })).toBeNull();
  });

  it('centers Steepy SVG wordmark and OwlPhone together and closes on outside clicks only', () => {
    const onClose = vi.fn();
    render(
      <OwlPhoneDrawer
        open
        onClose={onClose}
        onSelectApp={vi.fn()}
        calm={75}
        isEveningWindDown={false}
        notesCount={0}
        claimableMilestonesCount={0}
      />
    );

    const dialog = screen.getByRole('dialog', { name: 'OwlPhone App Drawer' });
    const logo = screen.getByRole('img', { name: 'Steepy' });
    expect(dialog).toBeDefined();
    expect(logo).toBeDefined();

    // Shared centered horizontal flex container (logo left, phone right)
    const logoWrapper = logo.parentElement;
    expect(logoWrapper).not.toBeNull();
    expect(logoWrapper?.className).toContain('pointer-events-none');
    expect(logoWrapper?.className).toContain('shrink-0');
    expect(logoWrapper?.className).toContain('hidden');
    expect(logoWrapper?.className).toContain('sm:block');
    expect(logoWrapper?.className).not.toContain('right-[372px]');
    expect(logo.getAttribute('class')).toContain('text-[#FFFBF0]');

    const centerRow = dialog.parentElement;
    expect(centerRow).not.toBeNull();
    expect(centerRow).toBe(logoWrapper?.parentElement);
    expect(centerRow?.className).toContain('flex');
    expect(centerRow?.className).toContain('items-center');
    expect(centerRow?.className).toContain('justify-center');
    expect(
      logo.compareDocumentPosition(dialog) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    const outerRoot = centerRow?.parentElement;
    expect(outerRoot?.className).toContain('items-center');
    expect(outerRoot?.className).toContain('justify-center');
    expect(outerRoot?.className).not.toContain('sm:justify-end');

    // Clicking inside the OwlPhone card does NOT close it
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(0);

    // Clicking the backdrop scrim closes OwlPhone
    const scrim = document.querySelector('[aria-hidden="true"]');
    expect(scrim).not.toBeNull();
    if (scrim) {
      fireEvent.click(scrim);
    }
    expect(onClose).toHaveBeenCalledTimes(1);

    // Clicking the centering row around the logo also closes OwlPhone
    if (centerRow) {
      fireEvent.click(centerRow);
    }
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
