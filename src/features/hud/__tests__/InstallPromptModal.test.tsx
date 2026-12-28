import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  A2HS_DISMISSED_STORAGE_KEY,
  InstallPromptModal,
  type BeforeInstallPromptEvent,
} from '../components/InstallPromptModal';

const IOS_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36';
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';

function setNavigatorProp<K extends keyof Navigator>(
  key: K | 'standalone',
  value: unknown
) {
  Object.defineProperty(window.navigator, key, {
    value,
    configurable: true,
  });
}

function mockMatchMedia(matchesMap: Record<string, boolean> = {}) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: Boolean(matchesMap[query]),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('InstallPromptModal', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    setNavigatorProp('userAgent', DESKTOP_UA);
    setNavigatorProp('platform', 'Win32');
    setNavigatorProp('maxTouchPoints', 0);
    setNavigatorProp('standalone', undefined);
    mockMatchMedia({});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('stays hidden in standalone display mode and when navigator.standalone is true', () => {
    setNavigatorProp('userAgent', IOS_SAFARI_UA);
    mockMatchMedia({ '(display-mode: standalone)': true });
    render(<InstallPromptModal />);
    expect(screen.queryByRole('dialog')).toBeNull();

    cleanup();
    mockMatchMedia({});
    setNavigatorProp('standalone', true);
    render(<InstallPromptModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays hidden when dismissed in localStorage', () => {
    setNavigatorProp('userAgent', IOS_SAFARI_UA);
    window.localStorage.setItem(A2HS_DISMISSED_STORAGE_KEY, '1');
    render(<InstallPromptModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays hidden on desktop when no beforeinstallprompt event fires', () => {
    render(<InstallPromptModal />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows concise 3-step Share instructions on mobile iOS Safari', () => {
    setNavigatorProp('userAgent', IOS_SAFARI_UA);
    render(<InstallPromptModal />);

    expect(screen.getByRole('dialog')).toBeDefined();
    expect(
      screen.getByText('Add Steepy to Home Screen')
    ).toBeDefined();
    const steps = screen.getByLabelText('iOS Add to Home Screen steps');
    expect(steps.textContent).toContain('Share');
    expect(steps.textContent).toContain('Add to Home Screen');
    expect(steps.textContent).toContain('Open as Web App');
    expect(
      screen.getByRole('button', { name: 'Play in browser anyway' })
    ).toBeDefined();
  });

  it('saves dismissal key to localStorage when clicking Play in browser anyway', async () => {
    setNavigatorProp('userAgent', IOS_SAFARI_UA);
    render(<InstallPromptModal />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Play in browser anyway' })
    );
    expect(window.localStorage.getItem(A2HS_DISMISSED_STORAGE_KEY)).toBe('1');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('captures beforeinstallprompt on Android and triggers prompt() from primary CTA', async () => {
    setNavigatorProp('userAgent', ANDROID_CHROME_UA);
    render(<InstallPromptModal />);

    const promptSpy = vi.fn().mockResolvedValue(undefined);
    const installEvent = new Event(
      'beforeinstallprompt'
    ) as BeforeInstallPromptEvent;
    Object.defineProperty(installEvent, 'prompt', { value: promptSpy });
    Object.defineProperty(installEvent, 'userChoice', {
      value: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    });

    const preventDefaultSpy = vi.spyOn(installEvent, 'preventDefault');
    act(() => {
      window.dispatchEvent(installEvent);
    });

    expect(preventDefaultSpy).toHaveBeenCalledTimes(1);
    const cta = await screen.findByRole('button', {
      name: 'Add to Home Screen',
    });
    fireEvent.click(cta);

    await waitFor(() => {
      expect(promptSpy).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(window.localStorage.getItem(A2HS_DISMISSED_STORAGE_KEY)).toBe('1');
    });
  });
});
