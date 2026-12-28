import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  NotesBookIcon,
  SleepMoonIcon,
  StopwatchIcon,
} from '@/shared/ui/icons';
import { UI_ASSETS, UiAssetImg } from '@/shared/ui/UiAssetImg';
import { AcDialogueBox, type AcDialogueChoice } from '@/shared/ui/primitives';

export interface BrewStationStartModalProps {
  open: boolean;
  onClose: () => void;
  onStartShift: (mode: 'review' | 'relax') => void;
  isEveningWindDown: boolean;
  notesCount: number;
  onOpenNotes: () => void;
}

function OwlHerbalistPortrait() {
  return (
    <svg
      width={56}
      height={56}
      viewBox="0 0 56 56"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="28" cy="28" r="25.5" fill="#F7EFE0" stroke="#4A3525" strokeWidth="2.8" />
      <path d="M13 20L11 10L21 15Z" fill="#A97B55" stroke="#4A3525" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M43 20L45 10L35 15Z" fill="#A97B55" stroke="#4A3525" strokeWidth="2.4" strokeLinejoin="round" />
      <ellipse cx="28" cy="29" rx="14.5" ry="12.5" fill="#B88961" stroke="#4A3525" strokeWidth="2.5" />
      <circle cx="22.5" cy="27.5" r="5.5" fill="#FFFBF0" stroke="#4A3525" strokeWidth="2" />
      <circle cx="33.5" cy="27.5" r="5.5" fill="#FFFBF0" stroke="#4A3525" strokeWidth="2" />
      <circle cx="22.5" cy="27.5" r="2.2" fill="#4A3525" />
      <circle cx="33.5" cy="27.5" r="2.2" fill="#4A3525" />
      <circle cx="23.2" cy="26.7" r="0.8" fill="#FFFBF0" />
      <circle cx="34.2" cy="26.7" r="0.8" fill="#FFFBF0" />
      <path d="M25.5 31L28 34.5L30.5 31Z" fill="#F6C453" stroke="#4A3525" strokeWidth="1.8" strokeLinejoin="round" />
      <path
        d="M16 42.5C19.5 39.5 36.5 39.5 40 42.5C37.5 47.5 33 50.5 28 50.5C23 50.5 18.5 47.5 16 42.5Z"
        fill="#6FB07B"
        stroke="#4A3525"
        strokeWidth="2.4"
      />
    </svg>
  );
}

export function BrewStationStartModal({
  open,
  onClose,
  onStartShift,
  isEveningWindDown,
  notesCount,
  onOpenNotes,
}: BrewStationStartModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const choices: AcDialogueChoice[] = [
    {
      id: 'review',
      label: 'Review Mode (4:00 Shift)',
      badge: '4:00 Timed',
      description:
        'Woodland guests walk in (2m regular / 3m patient). Reading notes pauses all timers, and every shift ends with a Paper Receipt.',
      icon: <StopwatchIcon size={22} />,
      accent: 'terracotta',
      onSelect: () => onStartShift('review'),
    },
    {
      id: 'relax',
      label: 'Relax Mode (Untimed)',
      badge: isEveningWindDown ? 'Recommended tonight' : 'Untimed',
      description:
        'Zero walk-out timers. Steep soothing herbal & decaf cups, take calm breaths, and wind down at your own pace.',
      icon: <SleepMoonIcon size={22} />,
      accent: isEveningWindDown ? 'indigo' : 'sage',
      onSelect: () => onStartShift('relax'),
    },
  ];

  if (notesCount > 0) {
    choices.push({
      id: 'notes',
      label: 'Read My Notes First',
      badge: `${notesCount} saved`,
      description: 'Review your Study or Calm & Sleep notes before opening.',
      icon: <NotesBookIcon size={22} />,
      accent: 'honey',
      onSelect: onOpenNotes,
    });
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 pb-6 sm:p-6 sm:pb-10">
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-[#3B291C]/32 backdrop-blur-[1.5px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Open Café at Brew Station"
            initial={{ opacity: 0, y: 36, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-3xl"
          >
            <AcDialogueBox
              speaker="Owl Herbalist"
              portrait={<OwlHerbalistPortrait />}
              choices={choices}
              footer={
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#7D6452]">
                    Zero penalties — guests never deduct your Beans or stars.
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3 py-1 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
                  >
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#D47452] text-[9px] font-extrabold text-[#FFFBF0]">
                      B
                    </span>
                    <span>Not yet</span>
                  </button>
                </div>
              }
            >
              {isEveningWindDown ? (
                <p>
                  Hoo-hoo, it&apos;s getting close to bedtime! The kettle is warm
                  with chamomile and lavender. Would you like an untimed{' '}
                  <strong className="text-[#5B6FA8]">Relax Mode</strong> wind-down,
                  or a quick{' '}
                  <strong className="text-[#D47452]">
                    4-minute Review Shift
                  </strong>
                  ?
                </p>
              ) : (
                <p>
                  Welcome behind the counter! The kettle is singing and our
                  woodland regulars are strolling up the path. How would you like
                  to open Steepy today?
                </p>
              )}
            </AcDialogueBox>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ============================================================================
 * ShiftOpenSplash
 * - Snappy Overcooked-inspired "OPEN!" (Review) or "RELAX!" (Relax) banner
 *   backed by editable `UI_ASSETS.openBanner` PNG with graceful CSS fallback.
 * ========================================================================== */

export interface ShiftOpenSplashProps {
  mode: 'review' | 'relax' | null;
  tick: number;
}

export function ShiftOpenSplash({ mode, tick }: ShiftOpenSplashProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!mode || tick <= 0) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 1550);
    return () => window.clearTimeout(timer);
  }, [mode, tick]);

  if (!visible || !mode) return null;

  const isReview = mode === 'review';

  return (
    <div
      key={tick}
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center px-4"
    >
      <div className="animate-open-splash relative flex min-w-[200px] flex-col items-center justify-center px-6 py-3 text-center sm:min-w-[320px] sm:px-10 sm:py-6 [@media(max-height:500px)]:min-w-[200px] [@media(max-height:500px)]:px-6 [@media(max-height:500px)]:py-3">
        {/* Editable Overcooked comic ribbon PNG with fallback card */}
        <UiAssetImg
          src={UI_ASSETS.openBanner}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-contain drop-shadow-[0_10px_24px_rgba(74,53,37,0.34)]"
          fallback={
            <div
              className={`absolute inset-0 rounded-[24px] border-[3px] border-[#4A3525] shadow-[0_6px_0_#4A3525,0_16px_32px_rgba(74,53,37,0.3)] sm:rounded-[32px] sm:border-[3.5px] sm:shadow-[0_8px_0_#4A3525,0_20px_40px_rgba(74,53,37,0.3)] ${
                isReview
                  ? 'bg-gradient-to-b from-[#FFE38A] via-[#F6C453] to-[#E5A734]'
                  : 'bg-gradient-to-b from-[#B9E2C0] via-[#7CC08A] to-[#5EA06C]'
              }`}
            />
          }
        />

        <span className="font-display relative z-10 text-2xl font-extrabold tracking-wide text-[#4A3525] drop-shadow-[0_2px_0_rgba(255,255,255,0.85)] sm:text-5xl [@media(max-height:500px)]:text-2xl">
          {isReview ? 'OPEN!' : 'RELAX!'}
        </span>
        <span className="relative z-10 mt-0.5 rounded-full border-2 border-[#4A3525] bg-[#FFFBF0] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-[#4A3525] uppercase shadow-[0_2px_0_rgba(74,53,37,0.22)] sm:mt-1 sm:px-3.5 sm:text-xs [@media(max-height:500px)]:text-[10px]">
          {isReview ? '4:00 Review Shift' : 'Untimed Wind-Down'}
        </span>
      </div>
    </div>
  );
}
