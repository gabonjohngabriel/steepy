import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';

export const A2HS_DISMISSED_STORAGE_KEY = 'steepy-a2hs-dismissed-v1';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt: () => Promise<void>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

function readIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as NavigatorWithStandalone;
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(display-mode: standalone)').matches;
    } catch {
      return false;
    }
  }
  return false;
}

function readIsDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(A2HS_DISMISSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function persistDismissed(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(A2HS_DISMISSED_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function detectIos(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  // iPadOS 13+ reports a MacIntel platform with touch points.
  return (
    window.navigator.platform === 'MacIntel' &&
    typeof window.navigator.maxTouchPoints === 'number' &&
    window.navigator.maxTouchPoints > 1
  );
}

function detectMobile(): boolean {
  if (typeof window === 'undefined') return false;
  if (detectIos()) return true;
  const ua = window.navigator.userAgent || '';
  if (/android|webos|blackberry|iemobile|opera mini|mobile/i.test(ua)) {
    return true;
  }
  if (typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(pointer: coarse)').matches;
    } catch {
      return false;
    }
  }
  return false;
}

export function useInstallPrompt() {
  const [isStandalone, setIsStandalone] = useState<boolean>(readIsStandalone);
  const [isDismissed, setIsDismissed] = useState<boolean>(readIsDismissed);
  const [isIos, setIsIos] = useState<boolean>(detectIos);
  const [isMobile, setIsMobile] = useState<boolean>(detectMobile);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsStandalone(readIsStandalone());
    setIsDismissed(readIsDismissed());
    setIsIos(detectIos());
    setIsMobile(detectMobile());

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    let mql: MediaQueryList | null = null;
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsStandalone(true);
      }
    };
    if (typeof window.matchMedia === 'function') {
      try {
        mql = window.matchMedia('(display-mode: standalone)');
        mql.addEventListener?.('change', handleDisplayModeChange);
      } catch {
        mql = null;
      }
    }

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
      mql?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const dismiss = useCallback(() => {
    persistDismissed();
    setIsDismissed(true);
  }, []);

  const triggerInstall = useCallback(async () => {
    if (!deferredPrompt || isInstalling) return false;
    setIsInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === 'accepted') {
        persistDismissed();
        setIsDismissed(true);
        return true;
      }
      persistDismissed();
      setIsDismissed(true);
      return false;
    } catch {
      setDeferredPrompt(null);
      return false;
    } finally {
      setIsInstalling(false);
    }
  }, [deferredPrompt, isInstalling]);

  const canPrompt = Boolean(deferredPrompt);
  const shouldShow =
    !isStandalone && !isDismissed && (isMobile || canPrompt);

  return {
    shouldShow,
    isStandalone,
    isDismissed,
    isIos,
    isMobile,
    canPrompt,
    isInstalling,
    deferredPrompt,
    triggerInstall,
    dismiss,
  };
}

export interface InstallPromptModalProps {
  /** Suppress modal visibility temporarily (e.g. while bedtime lock is active). */
  suppressed?: boolean;
}

export function InstallPromptModal({
  suppressed = false,
}: InstallPromptModalProps) {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const { shouldShow, isIos, canPrompt, isInstalling, triggerInstall, dismiss } =
    useInstallPrompt();

  const open = shouldShow && !suppressed;

  const handleDismiss = useCallback(() => {
    playTapSound(soundEnabled);
    dismiss();
  }, [dismiss, soundEnabled]);

  const handleInstall = useCallback(() => {
    playTapSound(soundEnabled);
    void triggerInstall();
  }, [soundEnabled, triggerInstall]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [dismiss, open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="install-prompt-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleDismiss}
          className="hud-safe-pad fixed inset-0 z-[70] flex items-center justify-center bg-[#3B291C]/48 backdrop-blur-[2px]"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="steepy-a2hs-title"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="ac-panel pattern-cafe-beans relative max-h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-1rem)] w-full max-w-md overflow-y-auto bg-[#FFFBF0] p-4 sm:p-5 [@media(max-height:500px)]:max-w-xl [@media(max-height:500px)]:p-3.5"
          >
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install prompt"
              className="ac-pill-btn absolute top-3 right-3 inline-flex h-8 w-8 cursor-pointer items-center justify-center bg-[#FFFDF7] text-[#4A3525] hover:bg-[#FFF1B8]"
            >
              <X className="h-4 w-4" strokeWidth={2.5} />
            </button>

            <div className="grid gap-3.5 [@media(max-height:500px)]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.25fr)] [@media(max-height:500px)]:items-center [@media(max-height:500px)]:gap-4">
              {/* Brand Badge & Copy */}
              <div className="flex flex-col items-center pr-6 text-center [@media(max-height:500px)]:items-start [@media(max-height:500px)]:pr-0 [@media(max-height:500px)]:text-left">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-[20px] border-[3px] border-[#4A3525] bg-[#FFFBF0] shadow-[0_4px_0_rgba(74,53,37,0.22)] [@media(max-height:500px)]:h-12 [@media(max-height:500px)]:w-12 [@media(max-height:500px)]:rounded-2xl">
                  <img
                    src="/icons/icon-180.png"
                    alt="Steepy app icon"
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="mt-2.5 inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525]/30 bg-[#FFF1B8] px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-[#4A3525] uppercase [@media(max-height:500px)]:mt-2">
                  <Smartphone className="h-3 w-3 shrink-0" />
                  <span>Full-Screen App</span>
                </span>
                <h2
                  id="steepy-a2hs-title"
                  className="font-display mt-1.5 text-xl leading-tight font-bold text-[#4A3525] [@media(max-height:500px)]:text-lg"
                >
                  Add Steepy to Home Screen
                </h2>
                <p className="mt-1 text-xs leading-relaxed font-semibold text-[#7D6452] [@media(max-height:500px)]:text-[11px] [@media(max-height:500px)]:leading-snug">
                  Enjoy more room for the café, 3D hotel tower, and gentle
                  check-ins without browser bars.
                </p>
              </div>

              {/* Action / Platform Instructions */}
              <div className="flex flex-col gap-2.5">
                {canPrompt ? (
                  <button
                    type="button"
                    disabled={isInstalling}
                    onClick={handleInstall}
                    className="ac-pill-btn flex w-full cursor-pointer items-center justify-center gap-2 bg-[#6FB07B] px-5 py-3 text-sm font-bold text-[#FFFBF0] hover:bg-[#7BC088] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    <Download className="h-4 w-4 shrink-0" strokeWidth={2.5} />
                    <span>
                      {isInstalling ? 'Opening prompt…' : 'Add to Home Screen'}
                    </span>
                  </button>
                ) : isIos ? (
                  <ol
                    aria-label="iOS Add to Home Screen steps"
                    className="space-y-1.5 rounded-2xl border-2 border-[#4A3525]/25 bg-[#FFFDF7] p-3 text-left [@media(max-height:500px)]:p-2.5"
                  >
                    <li className="flex items-center gap-2.5 text-xs font-bold text-[#4A3525]">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#DCEBFA] text-[#2F4E72]">
                        <Share className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </span>
                      <span>
                        1. Tap the <strong>Share</strong> icon in Safari.
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5 text-xs font-bold text-[#4A3525]">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#FFF1B8] text-[#4A3525]">
                        <PlusSquare className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </span>
                      <span>
                        2. Choose <strong>Add to Home Screen</strong>.
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5 text-xs font-bold text-[#4A3525]">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#DFF2E3] text-[#245130]">
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          strokeWidth={2.5}
                        />
                      </span>
                      <span>
                        3. Keep <strong>Open as Web App</strong> on and tap{' '}
                        <strong>Add</strong>.
                      </span>
                    </li>
                  </ol>
                ) : (
                  <ol
                    aria-label="Mobile browser Add to Home Screen steps"
                    className="space-y-1.5 rounded-2xl border-2 border-[#4A3525]/25 bg-[#FFFDF7] p-3 text-left [@media(max-height:500px)]:p-2.5"
                  >
                    <li className="flex items-center gap-2.5 text-xs font-bold text-[#4A3525]">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#DCEBFA] text-[#2F4E72]">
                        <MoreVertical
                          className="h-3.5 w-3.5"
                          strokeWidth={2.5}
                        />
                      </span>
                      <span>
                        1. Open your browser menu.
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5 text-xs font-bold text-[#4A3525]">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#FFF1B8] text-[#4A3525]">
                        <PlusSquare className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </span>
                      <span>
                        2. Tap <strong>Add to Home screen</strong> or{' '}
                        <strong>Install app</strong>.
                      </span>
                    </li>
                  </ol>
                )}

                <button
                  type="button"
                  onClick={handleDismiss}
                  className="ac-pill-btn w-full cursor-pointer bg-[#FFFDF7] px-4 py-2.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8] sm:text-sm"
                >
                  Play in browser anyway
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
