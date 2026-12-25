import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Coffee,
  Droplets,
  HelpCircle,
  Pin,
  RotateCcw,
} from 'lucide-react';
import { calmBand } from '../../lib/calm';
import { getVisitorInfo } from '../../lib/cafeEngine';
import {
  DRINK_BASES,
  DRINK_MODIFIERS,
  getDrinkBaseMeta,
  getDrinkModifierMeta,
  getRecipeById,
} from '../../lib/recipes';
import {
  playCupClink,
  playOrderDelight,
  playPourSound,
  playSteepShimmer,
  playTapSound,
} from '../../lib/sound';
import { useSteepStore } from '../../store/useSteepStore';
import type { DrinkBaseId, DrinkModifierId } from '../../types/wellness';
import {
  DrinkCupSvg,
  GuestPortraitSvg,
  NotesBookIcon,
  SleepMoonIcon,
} from './CafeIcons';
import { LiveCupPreview } from './LiveCupPreview';
import { FIGMA_SPRING } from './MotionPrimitives';
import {
  FIGMA_ASSETS,
  FIGMA_COLORS,
  FIGMA_PATTERNS,
  FIGMA_RADII,
  FIGMA_SHADOWS,
} from './figmaTokens';
import { UiAssetImg } from './UiAssetImg';

function formatSecShort(totalSec: number): string {
  const safe = Math.max(0, Math.ceil(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface TactileBrewModalProps {
  open: boolean;
  guestId: string | null;
  onClose: () => void;
  onSelectAnotherGuest: (nextId: string) => void;
  onOpenNotes: () => void;
}

export function TactileBrewModal({
  open,
  guestId,
  onClose,
  onSelectAnotherGuest,
  onOpenNotes,
}: TactileBrewModalProps) {
  const cafeFlow = useSteepStore((s) => s.cafeFlow);
  const studyNotes = useSteepStore((s) => s.studyNotes);
  const pinnedNoteId = useSteepStore((s) => s.pinnedNoteId);
  const calm = useSteepStore((s) => s.calm);
  const unlockedRecipeIds = useSteepStore((s) => s.unlockedRecipeIds);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const pickUpBrewedCup = useSteepStore((s) => s.pickUpBrewedCup);

  const isJittery = calmBand(calm) !== 'bright';

  const orderedGuests = useMemo(
    () => cafeFlow.guests.filter((g) => g.phase === 'seated_ordered'),
    [cafeFlow.guests]
  );

  const guest = useMemo(() => {
    if (guestId) {
      const exact = orderedGuests.find((g) => g.id === guestId);
      if (exact) return exact;
    }
    return orderedGuests[0] ?? null;
  }, [guestId, orderedGuests]);

  const recipe = guest ? getRecipeById(guest.recipeId) : undefined;
  const visitor = guest ? getVisitorInfo(guest.visitorId) : undefined;

  const unlockedBases = useMemo(() => {
    const baseIds = new Set<DrinkBaseId>();
    for (const rId of unlockedRecipeIds) {
      const r = getRecipeById(rId);
      if (r) baseIds.add(r.base);
    }
    if (recipe) baseIds.add(recipe.base);
    return DRINK_BASES.filter((b) => baseIds.has(b.id));
  }, [unlockedRecipeIds, recipe]);

  const [chosenBase, setChosenBase] = useState<DrinkBaseId | null>(null);
  const [fill01, setFill01] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const [chosenModifiers, setChosenModifiers] = useState<DrinkModifierId[]>([]);
  const [noteIndex, setNoteIndex] = useState(0);

  const shimmerPlayedRef = useRef(false);
  const lastPourSfxRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  // Escape key close
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  // Reset crafting state & sync pinned note whenever modal opens or target guest changes
  useEffect(() => {
    if (open) {
      setChosenBase(null);
      setFill01(0);
      setIsPouring(false);
      setChosenModifiers([]);
      shimmerPlayedRef.current = false;

      if (pinnedNoteId) {
        const pinnedIdx = studyNotes.findIndex((n) => n.id === pinnedNoteId);
        setNoteIndex(pinnedIdx >= 0 ? pinnedIdx : 0);
      } else {
        setNoteIndex(0);
      }
    }
  }, [open, guestId, guest?.id, pinnedNoteId, studyNotes]);

  // Smooth requestAnimationFrame fill loop while holding the Pour Kettle
  useEffect(() => {
    if (!isPouring || !open || !chosenBase) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      setFill01((prev) => {
        const jitterFactor = isJittery ? 1 + Math.sin(now * 0.024) * 0.35 : 1;
        const next = Math.min(1, prev + dt * 0.42 * jitterFactor);
        if (now - lastPourSfxRef.current > 135 && next < 0.995) {
          lastPourSfxRef.current = now;
          playPourSound(soundEnabled, next);
        }
        if (
          recipe &&
          !shimmerPlayedRef.current &&
          next >= recipe.sweetSpotRange[0] &&
          next <= recipe.sweetSpotRange[1]
        ) {
          shimmerPlayedRef.current = true;
          playSteepShimmer(soundEnabled);
        }
        if (next >= 1) {
          setIsPouring(false);
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPouring, open, chosenBase, recipe, soundEnabled, isJittery]);

  // Spacebar hold-to-pour support
  useEffect(() => {
    if (!open || !chosenBase) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setIsPouring(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPouring(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [open, chosenBase]);

  const toggleModifier = useCallback(
    (modId: DrinkModifierId) => {
      playCupClink(soundEnabled);
      setChosenModifiers((prev) =>
        prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId]
      );
    },
    [soundEnabled]
  );

  const handleOpenNotes = () => {
    playTapSound(soundEnabled);
    onOpenNotes();
  };

  const activeNote =
    studyNotes.length > 0
      ? studyNotes[Math.min(noteIndex, studyNotes.length - 1)]
      : null;

  const targetBaseMeta = recipe ? getDrinkBaseMeta(recipe.base) : null;
  const chosenBaseMeta = chosenBase ? getDrinkBaseMeta(chosenBase) : null;
  const inSweetSpot = recipe
    ? fill01 >= recipe.sweetSpotRange[0] && fill01 <= recipe.sweetSpotRange[1]
    : false;
  const overSweetSpot = recipe ? fill01 > recipe.sweetSpotRange[1] : false;

  const isReviewMode = cafeFlow.mode === 'review';
  const remainingSec = guest ? Math.max(0, guest.maxSec - guest.elapsedSec) : 0;
  const remainingRatio =
    guest && guest.maxSec > 0
      ? Math.max(0, Math.min(1, remainingSec / guest.maxSec))
      : 1;
  const inFullBeansWindow = guest
    ? !isReviewMode || guest.elapsedSec <= guest.fullRewardSec
    : true;
  const fullCutoffMarkerPct =
    guest && guest.maxSec > 0
      ? Math.round(((guest.maxSec - guest.fullRewardSec) / guest.maxSec) * 100)
      : 25;
  const patienceBarColor =
    remainingRatio < 0.2
      ? 'bg-[#D47452]'
      : !inFullBeansWindow || remainingRatio <= 0.5
        ? 'bg-[#F6C453]'
        : 'bg-[#6FB07B]';

  const handlePickUpCup = () => {
    if (!guest || !chosenBase || fill01 < 0.08) return;
    const carried = pickUpBrewedCup(
      guest.id,
      chosenBase,
      fill01,
      chosenModifiers
    );
    if (carried) {
      playOrderDelight(soundEnabled);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4">
          {/* Warm cocoa scrim */}
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed inset-0 bg-[#3B291C]/42 backdrop-blur-[2px]"
          />

          {/* Compact AC DIY Bench Modal — fits cleanly inside 1280×800 with zero outer vertical scroll */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={
              visitor ? `Brewing for ${visitor.name}` : 'Tactile Brew Counter'
            }
            initial={{ opacity: 0, scale: 0.93, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={FIGMA_SPRING}
            onClick={(e) => e.stopPropagation()}
            className="ac-panel pattern-cafe-beans relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden"
          >
            {/* Compact Header Bar */}
            <div className="flex shrink-0 items-center justify-between gap-2.5 px-4 pt-3.5 pb-2.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] bg-[#FFFDF7] shadow-[0_2.5px_0_rgba(74,53,37,0.22)]">
                  {guest ? (
                    <GuestPortraitSvg visitorId={guest.visitorId} size={34} />
                  ) : (
                    <DrinkCupSvg base="chamomile" size={32} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex max-w-full items-center rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] px-3 py-0.5 shadow-[0_2px_0_rgba(74,53,37,0.2)]">
                      <h2 className="font-display truncate text-base font-bold text-[#4A3525] sm:text-lg">
                        {visitor
                          ? `Brewing for ${visitor.name}`
                          : 'Tactile Brew Counter'}
                      </h2>
                    </div>
                    {guest?.patienceTier === 'patient' && (
                      <span className="inline-flex items-center rounded-full border-[1.6px] border-[#4A3525] bg-[#FFF1B8] px-2 py-0.5 text-[10px] font-black text-[#4A3525]">
                        +1m Patient
                      </span>
                    )}
                    {orderedGuests.length > 1 && guest && (
                      <div className="flex items-center gap-1">
                        {orderedGuests.map((other) => {
                          const isCurrent = other.id === guest.id;
                          return (
                            <button
                              key={other.id}
                              type="button"
                              onClick={() => {
                                if (!isCurrent) {
                                  playTapSound(soundEnabled);
                                  onSelectAnotherGuest(other.id);
                                }
                              }}
                              className={`cursor-pointer rounded-full border-[1.6px] px-2 py-0.5 text-[10px] font-extrabold transition-colors ${
                                isCurrent
                                  ? 'border-[#4A3525] bg-[#4A3525] text-[#FFFBF0]'
                                  : 'border-[#4A3525]/40 bg-[#FFFBF0] text-[#7D6452] hover:border-[#4A3525]'
                              }`}
                            >
                              {other.visitorName.split(' ')[0]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenNotes}
                  title="Pause shift timers and open your full Study & Calm Notes"
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-3 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FDE692]"
                >
                  <NotesBookIcon size={16} />
                  <span className="hidden sm:inline">Pause &amp; Expand Notes</span>
                  <span className="sm:hidden">Notes</span>
                  {studyNotes.length > 0 && (
                    <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#FFFDF7] px-1 text-[10px] font-black">
                      {studyNotes.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onClose();
                  }}
                  aria-label="Close Brew Counter"
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
                >
                  <span className="inline-flex h-4.5 w-4.5 items-center justify-center rounded-full border-[1.8px] border-[#4A3525] bg-[#D47452] text-[10px] font-extrabold text-[#FFFBF0]">
                    B
                  </span>
                  <span>Close</span>
                </button>
              </div>
            </div>

            <div className="shrink-0 px-4 sm:px-5">
              <hr className="ac-dashed-divider" />
            </div>

            {/* Body: Zero outer scroll on desktop 1280×800; clean compact 2-col grid */}
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3 sm:px-5 lg:overflow-hidden">
              {!guest || !recipe || !visitor || !targetBaseMeta ? (
                <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] bg-[#FFF1B8] shadow-[0_4px_0_rgba(74,53,37,0.25)]">
                    <DrinkCupSvg base="chamomile" size={44} />
                  </div>
                  <p className="font-display mt-4 text-xl font-bold text-[#4A3525]">
                    No active drink order at the counter!
                  </p>
                  <p className="mt-2 max-w-sm text-xs font-semibold text-[#7D6452]">
                    Click a waiting woodland guest with a golden “?” bubble at
                    their table to take their order first, or open your notes
                    while you wait.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleOpenNotes}
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-4 py-2 text-xs font-bold text-[#4A3525]"
                    >
                      <NotesBookIcon size={18} />
                      <span>Pause &amp; Expand Notes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        onClose();
                      }}
                      className="ac-pill-btn cursor-pointer bg-[#6FB07B] px-5 py-2 text-xs font-bold text-[#FFFBF0]"
                    >
                      Back to Lobby
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col gap-2.5">
                  {/* Compact Patience Strip */}
                  <div className="flex shrink-0 items-center justify-between gap-3 rounded-2xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3 py-1.5">
                    {isReviewMode ? (
                      <>
                        <span
                          className={`shrink-0 text-[11px] font-extrabold ${
                            inFullBeansWindow
                              ? 'text-[#245130]'
                              : 'text-[#9C5623]'
                          }`}
                        >
                          {inFullBeansWindow
                            ? 'Full Beans Window'
                            : 'Extra-Minute Bonus (50% Beans)'}
                        </span>
                        <div className="relative h-2.5 flex-1 overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#EDE2CE]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${patienceBarColor}`}
                            style={{
                              width: `${Math.round(remainingRatio * 100)}%`,
                            }}
                          />
                          <div
                            aria-hidden="true"
                            className="absolute top-0 bottom-0 w-0.5 bg-[#4A3525]/70"
                            style={{ left: `${fullCutoffMarkerPct}%` }}
                          />
                        </div>
                        <span className="font-display shrink-0 text-xs font-bold text-[#4A3525] tabular-nums">
                          {formatSecShort(remainingSec)} left
                        </span>
                      </>
                    ) : (
                      <div className="flex w-full items-center justify-between gap-2 text-[11px] font-extrabold text-[#4A3525]">
                        <span className="inline-flex items-center gap-1.5">
                          <SleepMoonIcon size={16} />
                          <span>Relax Mode · Untimed &amp; Full Beans</span>
                        </span>
                        <span className="h-2 w-24 overflow-hidden rounded-full border border-[#4A3525]/60 bg-[#EDE2CE]">
                          <span
                            className="animate-cozy-flow block h-full w-full"
                            style={{
                              backgroundImage:
                                'linear-gradient(90deg, #6FB07B, #F6C453, #6FB07B)',
                            }}
                          />
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 2-COLUMN AC DIY BENCH */}
                  <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2">
                    {/* LEFT COLUMN: Illustrated Wooden Countertop + LiveCupPreview + Pour Button + Full Scrollable Inline Study Note */}
                    <div className="flex min-h-0 flex-col gap-2.5">
                      {/* Wooden Countertop & Ceramic Coaster Cup Stage */}
                      <div className="ac-card shrink-0 bg-[#FFFDF7] p-3">
                        {isJittery && (
                          <p className="mb-2 rounded-xl border border-[#D47452]/40 bg-[#FCE8DF] px-2.5 py-1 text-[10px] font-bold text-[#7C3720]">
                            Calm is low — pour feels slightly jittery. A quick
                            breath steadies your hands.
                          </p>
                        )}

                        <div className="flex items-center justify-between">
                          <span className="font-display text-[11px] font-bold tracking-wide text-[#4A3525] uppercase">
                            Pour &amp; Steep Counter
                          </span>
                          {fill01 > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                playTapSound(soundEnabled);
                                setFill01(0);
                                shimmerPlayedRef.current = false;
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#7D6452] hover:text-[#4A3525]"
                            >
                              <RotateCcw className="h-3 w-3" /> Reset Pour
                            </button>
                          )}
                        </div>

                        {/* Illustrated Warm Wooden Countertop Backdrop */}
                        <div className="relative mt-2 overflow-hidden rounded-2xl border-2 border-[#4A3525] bg-gradient-to-b from-[#FBF4E4] via-[#F3E4CB] to-[#D8AE7E] px-3 pt-2 pb-3 shadow-[inset_0_2px_0_rgba(255,255,255,0.75)]">
                          {/* Wood grain countertop ledge */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute right-0 bottom-0 left-0 h-11 border-t-2 border-[#4A3525]/35 bg-gradient-to-b from-[#C99663] to-[#B07B4A]"
                            style={{
                              backgroundImage:
                                'repeating-linear-gradient(0deg, rgba(74,53,37,0.08) 0px, rgba(74,53,37,0.08) 2px, transparent 2px, transparent 8px)',
                            }}
                          />
                          <div className="relative z-10">
                            <LiveCupPreview
                              fill01={fill01}
                              liquidHex={chosenBaseMeta?.colorHex ?? '#D8C7AE'}
                              sweetSpotRange={recipe.sweetSpotRange}
                              isPouring={isPouring}
                              chosenBaseLabel={
                                chosenBaseMeta ? chosenBaseMeta.label : null
                              }
                              modifiers={chosenModifiers}
                              inSweetSpot={inSweetSpot}
                              overSweetSpot={overSweetSpot}
                            />
                          </div>
                        </div>

                        <div className="mt-2.5">
                          <motion.button
                            type="button"
                            whileTap={
                              chosenBase && fill01 < 1
                                ? { scale: 0.98 }
                                : undefined
                            }
                            transition={FIGMA_SPRING}
                            disabled={!chosenBase || fill01 >= 1}
                            onPointerDown={() =>
                              chosenBase && setIsPouring(true)
                            }
                            onPointerUp={() => setIsPouring(false)}
                            onPointerLeave={() => setIsPouring(false)}
                            onPointerCancel={() => setIsPouring(false)}
                            className={`ac-pill-btn flex w-full cursor-pointer select-none items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold sm:text-sm disabled:cursor-not-allowed disabled:opacity-50 ${
                              isPouring
                                ? 'bg-[#D47452] text-[#FFFBF0]'
                                : inSweetSpot
                                  ? 'bg-[#6FB07B] text-[#FFFBF0]'
                                  : 'bg-[#F6C453] text-[#4A3525]'
                            }`}
                          >
                            <Droplets className="h-4 w-4 shrink-0" />
                            <span>
                              {!chosenBase
                                ? 'Pick a Base First (Right →)'
                                : isPouring
                                  ? 'Pouring… Release in the Sweet Spot!'
                                  : 'Hold to Pour Kettle (or Hold Space)'}
                            </span>
                          </motion.button>
                        </div>
                      </div>

                      {/* FULL SCROLLABLE Inline Study Note + Q&A Flashcard Preview */}
                      <div className="ac-card flex min-h-[150px] flex-1 flex-col overflow-hidden bg-[#FFFDF7] p-3">
                        <div className="flex shrink-0 items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Pin className="h-3.5 w-3.5 text-[#D47452]" />
                            <span className="font-display text-[11px] font-bold tracking-wide text-[#4A3525] uppercase">
                              Inline Study Note
                            </span>
                            {activeNote && pinnedNoteId === activeNote.id && (
                              <span className="rounded-full border border-[#4A3525]/40 bg-[#FFF1B8] px-1.5 py-0.2 text-[9px] font-black text-[#6A4A0B] uppercase">
                                Pinned
                              </span>
                            )}
                          </div>

                          {studyNotes.length > 1 && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-label="Previous note"
                                onClick={() => {
                                  playTapSound(soundEnabled);
                                  setNoteIndex((i) =>
                                    i <= 0 ? studyNotes.length - 1 : i - 1
                                  );
                                }}
                                className="flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#FFFBF0] text-[#4A3525] hover:bg-[#FFF1B8]"
                              >
                                <ChevronLeft className="h-3 w-3" />
                              </button>
                              <span className="px-0.5 text-[10px] font-extrabold text-[#7D6452] tabular-nums">
                                {Math.min(noteIndex + 1, studyNotes.length)}/
                                {studyNotes.length}
                              </span>
                              <button
                                type="button"
                                aria-label="Next note"
                                onClick={() => {
                                  playTapSound(soundEnabled);
                                  setNoteIndex((i) =>
                                    i >= studyNotes.length - 1 ? 0 : i + 1
                                  );
                                }}
                                className="flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#FFFBF0] text-[#4A3525] hover:bg-[#FFF1B8]"
                              >
                                <ChevronRight className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>

                        <hr className="ac-dashed-divider my-1.5 shrink-0" />

                        {activeNote ? (
                          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-display text-xs font-bold text-[#4A3525] sm:text-sm">
                                {activeNote.title}
                              </h4>
                              <span className="shrink-0 rounded-full border border-[#4A3525]/35 bg-[#F7EFE0] px-2 py-0.2 text-[9px] font-extrabold text-[#7D6452] capitalize">
                                {activeNote.category}
                              </span>
                            </div>

                            {/* Full scrollable note content — never truncated with ellipsis */}
                            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed font-semibold text-[#5E4738]">
                              {activeNote.content}
                            </p>

                            {/* Q&A Flashcard Preview (if note has qaCards) */}
                            {activeNote.qaCards &&
                              activeNote.qaCards.length > 0 && (
                                <div className="mt-2.5 flex flex-col gap-1.5 border-t border-dashed border-[#4A3525]/25 pt-2">
                                  <div className="flex items-center gap-1 text-[10px] font-black tracking-wide text-[#5B6FA8] uppercase">
                                    <HelpCircle className="h-3 w-3" />
                                    <span>
                                      Q&amp;A Flashcards (
                                      {activeNote.qaCards.length})
                                    </span>
                                  </div>
                                  {activeNote.qaCards.map((qa) => (
                                    <div
                                      key={qa.id}
                                      className="rounded-xl border border-[#4A3525]/25 bg-[#FFFBF0] px-2.5 py-1.5 text-[11px]"
                                    >
                                      <div className="font-extrabold text-[#4A3525]">
                                        Q: {qa.prompt}
                                      </div>
                                      <div className="mt-0.5 font-bold text-[#2F7240]">
                                        A: {qa.answer}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                          </div>
                        ) : (
                          <div className="flex flex-1 flex-col items-center justify-center py-2 text-center">
                            <p className="text-xs font-semibold text-[#7D6452]">
                              No study notes yet — add or pin a note to review
                              it right here while steeping!
                            </p>
                            <button
                              type="button"
                              onClick={handleOpenNotes}
                              className="mt-2 cursor-pointer rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] px-3 py-1 text-[11px] font-extrabold text-[#4A3525]"
                            >
                              Open Notes Shelf
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* RIGHT COLUMN: Target Order Card + Dashed-Line Base & Modifiers Checklist + Pick Up CTA */}
                    <div className="flex min-h-0 flex-col gap-2.5">
                      {/* Target Order Ticket */}
                      <div className="ac-card shrink-0 bg-[#FFFDF7] p-3">
                        <p className="text-[11px] leading-snug font-semibold text-[#7D6452]">
                          “{guest.storyLine}”
                        </p>

                        <div className="mt-2 flex items-center gap-2.5 rounded-2xl border-2 border-[#4A3525] bg-[#FFFBF0] px-2.5 py-1.5">
                          <DrinkCupSvg
                            base={recipe.base}
                            size={34}
                            className="shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-display truncate text-sm font-bold text-[#4A3525]">
                              {recipe.name}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525]/50 bg-[#FFFDF7] px-2 py-0.2">
                                <span
                                  className="h-2 w-2 rounded-full border border-[#4A3525]"
                                  style={{
                                    backgroundColor: targetBaseMeta.colorHex,
                                  }}
                                />
                                {targetBaseMeta.label}
                              </span>
                              <span className="rounded-full border border-[#4A3525]/50 bg-[#FFF1B8] px-2 py-0.2 text-[#6A4A0B]">
                                Steep{' '}
                                {Math.round(recipe.sweetSpotRange[0] * 100)}–
                                {Math.round(recipe.sweetSpotRange[1] * 100)}%
                              </span>
                              {recipe.modifiers.map((mId) => {
                                const m = getDrinkModifierMeta(mId);
                                return (
                                  <span
                                    key={mId}
                                    className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525]/50 bg-[#FFFDF7] px-2 py-0.2"
                                  >
                                    <span>{m.emoji}</span>
                                    <span>{m.label}</span>
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Figma Inventory-styled Ingredient Crafting Panel */}
                      <div
                        style={{
                          backgroundColor: FIGMA_COLORS.eggshell,
                          boxShadow: FIGMA_SHADOWS.cardBacking,
                        }}
                        className="ac-card flex min-h-0 flex-1 flex-col justify-between p-3"
                      >
                        <div className="min-h-0 overflow-y-auto pr-0.5">
                          {/* Step 1: Pick Base */}
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-display inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#4A3525] uppercase">
                                <UiAssetImg
                                  src={FIGMA_ASSETS.hud.bagIcon}
                                  alt=""
                                  fallback={null}
                                  className="h-3.5 w-3.5 object-contain"
                                />
                                Step 1 · Pick Tea / Coffee Base
                              </span>
                              {chosenBase && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#2F7240]">
                                  <UiAssetImg
                                    src={FIGMA_ASSETS.hud.checkBrown}
                                    alt=""
                                    fallback={<span>✓</span>}
                                    className="h-3 w-3 object-contain"
                                  />
                                  {chosenBaseMeta?.label}
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                              {unlockedBases.map((base) => {
                                const selected = chosenBase === base.id;
                                return (
                                  <motion.button
                                    key={base.id}
                                    type="button"
                                    whileTap={{ scale: 0.96 }}
                                    transition={FIGMA_SPRING}
                                    onClick={() => {
                                      playTapSound(soundEnabled);
                                      setChosenBase(base.id);
                                    }}
                                    style={{
                                      borderRadius: FIGMA_RADII.cardBacking,
                                      backgroundColor: selected
                                        ? FIGMA_COLORS.highlightYellow
                                        : FIGMA_COLORS.lightOffWhite,
                                      backgroundImage: selected
                                        ? FIGMA_PATTERNS.selectedRowStripes
                                        : undefined,
                                      boxShadow: FIGMA_SHADOWS.cardBacking,
                                    }}
                                    className={`relative flex cursor-pointer items-center gap-1.5 border-2 px-2.5 py-1.5 text-left text-xs font-extrabold transition-colors ${
                                      selected
                                        ? 'border-[#44373C] text-[#44373C]'
                                        : 'border-[#E7DDB9] text-[#4A3525] hover:border-[#725C4E]'
                                    }`}
                                  >
                                    <DrinkCupSvg base={base.id} size={20} />
                                    <span className="truncate">{base.label}</span>
                                    {selected && (
                                      <UiAssetImg
                                        src={FIGMA_ASSETS.hud.starBadge}
                                        alt=""
                                        fallback={null}
                                        className="ml-auto h-3.5 w-3.5 shrink-0 object-contain"
                                      />
                                    )}
                                  </motion.button>
                                );
                              })}
                            </div>
                          </div>

                          <hr className="ac-dashed-divider my-2.5" />

                          {/* Step 2: Modifiers & Garnishes */}
                          <div>
                            <span className="font-display inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#4A3525] uppercase">
                              <UiAssetImg
                                src={FIGMA_ASSETS.hud.starBadge}
                                alt=""
                                fallback={null}
                                className="h-3.5 w-3.5 object-contain"
                              />
                              Step 2 · Add Modifiers &amp; Garnishes
                            </span>
                            <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                              {DRINK_MODIFIERS.map((mod) => {
                                const active = chosenModifiers.includes(mod.id);
                                return (
                                  <motion.button
                                    key={mod.id}
                                    type="button"
                                    whileTap={{ scale: 0.95 }}
                                    transition={FIGMA_SPRING}
                                    onClick={() => toggleModifier(mod.id)}
                                    style={{
                                      borderRadius: FIGMA_RADII.cardBacking,
                                      backgroundColor: active
                                        ? FIGMA_COLORS.appTeal
                                        : FIGMA_COLORS.lightOffWhite,
                                      boxShadow: FIGMA_SHADOWS.cardBacking,
                                    }}
                                    className={`flex cursor-pointer items-center gap-1.5 border-2 px-2 py-1.5 text-left text-[11px] font-extrabold transition-colors ${
                                      active
                                        ? 'border-[#44373C] text-[#44211D]'
                                        : 'border-[#E7DDB9] text-[#4A3525] hover:border-[#725C4E]'
                                    }`}
                                  >
                                    <span className="shrink-0">{mod.emoji}</span>
                                    <span className="leading-tight">{mod.label}</span>
                                    {active && (
                                      <UiAssetImg
                                        src={FIGMA_ASSETS.hud.checkBrown}
                                        alt=""
                                        fallback={null}
                                        className="ml-auto h-3 w-3 shrink-0 object-contain"
                                      />
                                    )}
                                  </motion.button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Pick Up Cup CTA */}
                        <div className="mt-2.5 shrink-0">
                          <hr className="ac-dashed-divider mb-2.5" />
                          <motion.button
                            type="button"
                            whileTap={
                              chosenBase && fill01 >= 0.08
                                ? { scale: 0.97 }
                                : undefined
                            }
                            transition={FIGMA_SPRING}
                            disabled={!chosenBase || fill01 < 0.08}
                            onClick={handlePickUpCup}
                            className="ac-pill-btn flex w-full cursor-pointer items-center justify-center gap-2 bg-[#D47452] px-5 py-2.5 text-sm font-bold text-[#FFFBF0] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Coffee className="h-4.5 w-4.5" strokeWidth={2.6} />
                            <span>Pick Up Cup to Deliver!</span>
                          </motion.button>
                          <p className="mt-1 text-center text-[10px] font-semibold text-[#7D6452]">
                            Owl will carry the cup — walk or click{' '}
                            {visitor.name}&apos;s table to deliver it!
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
