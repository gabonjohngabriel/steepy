import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Coffee, Sparkles, X } from 'lucide-react';
import { calmBand } from '@/shared/utils/calm';
import { getVisitorInfo } from '../../engine/cafeEngine';
import {
  DRINK_BASES,
  getDrinkBaseMeta,
  getDrinkModifierMeta,
  getRecipeById,
} from '../../engine/recipes';
import {
  playCupClink,
  playOrderDelight,
  playPourSound,
  playSteepShimmer,
  playTapSound,
} from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';
import type { DrinkBaseId, DrinkModifierId } from '../../types/cafe.types';
import { GuestPortraitSvg } from '@/shared/ui/icons';
import { LiveCupPreview } from './LiveCupPreview';
import { KeybindPill } from '@/shared/ui/KeybindPill';
import { SteepMeter } from './SteepMeter';
import { ModifierTray } from './ModifierTray';
import { FIGMA_SPRING } from '@/shared/ui/MotionPrimitives';
import {
  FIGMA_ASSETS,
  FIGMA_COLORS,
  FIGMA_PATTERNS,
  FIGMA_RADII,
  FIGMA_SHADOWS,
} from '@/shared/ui/figmaTokens';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';

export interface TactileBrewModalProps {
  open: boolean;
  guestId: string | null;
  onClose: () => void;
  onSelectAnotherGuest: (nextId: string) => void;
  onOpenNotes?: () => void;
}

/**
 * Clean, zero-clutter Garnish Station Cup-Filling Modal.
 * Intentionally contains NO inline study notes — pure tactile brewing with
 * Figma Animal Crossing Recipe Menu (756:21095) & striped parchment (568:16933).
 */
export function TactileBrewModal({
  open,
  guestId,
  onClose,
  onSelectAnotherGuest,
}: TactileBrewModalProps) {
  const cafeFlow = useSteepStore((s) => s.cafeFlow);
  const kitchen = useSteepStore((s) => s.kitchen);
  const calm = useSteepStore((s) => s.calm);
  const unlockedRecipeIds = useSteepStore((s) => s.unlockedRecipeIds);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const pickUpBrewedCup = useSteepStore((s) => s.pickUpBrewedCup);
  const addDemoBeans = useSteepStore((s) => s.addDemoBeans);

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

  const steepedCup = useMemo(
    () =>
      kitchen.held?.kind === 'cup'
        ? kitchen.held
        : kitchen.prepCounter.item?.kind === 'cup'
          ? kitchen.prepCounter.item
          : null,
    [kitchen.held, kitchen.prepCounter.item]
  );

  const unlockedBases = useMemo(() => {
    const baseIds = new Set<DrinkBaseId>();
    for (const rId of unlockedRecipeIds) {
      const r = getRecipeById(rId);
      if (r) baseIds.add(r.base);
    }
    if (recipe) baseIds.add(recipe.base);
    if (steepedCup) baseIds.add(steepedCup.base);
    return baseIds.size > 0
      ? DRINK_BASES.filter((b) => baseIds.has(b.id))
      : DRINK_BASES;
  }, [unlockedRecipeIds, recipe, steepedCup]);

  const [chosenBase, setChosenBase] = useState<DrinkBaseId | null>(
    unlockedBases[0]?.id ?? 'chamomile'
  );
  const [fill01, setFill01] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const [chosenModifiers, setChosenModifiers] = useState<DrinkModifierId[]>([]);
  const [brewToast, setBrewToast] = useState<string | null>(null);

  const shimmerPlayedRef = useRef(false);
  const lastPourSfxRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  const sweetSpot: [number, number] = recipe?.sweetSpotRange ?? [0.68, 0.86];
  const inSweetSpot = fill01 >= sweetSpot[0] && fill01 <= sweetSpot[1];

  // Reset crafting state cleanly whenever modal opens or guest changes
  useEffect(() => {
    if (open) {
      const liveKitchen = useSteepStore.getState().kitchen;
      const liveSteeped =
        liveKitchen.held?.kind === 'cup'
          ? liveKitchen.held
          : liveKitchen.prepCounter.item?.kind === 'cup'
            ? liveKitchen.prepCounter.item
            : null;
      setChosenBase(
        liveSteeped?.base ?? recipe?.base ?? unlockedBases[0]?.id ?? 'chamomile'
      );
      setFill01(0);
      setIsPouring(false);
      setChosenModifiers(liveSteeped ? [...liveSteeped.modifiers] : []);
      setBrewToast(null);
      shimmerPlayedRef.current = false;
    } else {
      setIsPouring(false);
    }
  }, [open, guestId, guest?.id]);

  // Smooth RAF fill loop while holding the Pour Kettle or [Space]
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
        const jitterFactor = isJittery ? 1 + Math.sin(now * 0.022) * 0.28 : 1;
        const next = Math.min(1, prev + dt * 0.44 * jitterFactor);
        if (now - lastPourSfxRef.current > 130 && next < 0.995) {
          lastPourSfxRef.current = now;
          playPourSound(soundEnabled, next);
        }
        if (
          !shimmerPlayedRef.current &&
          next >= sweetSpot[0] &&
          next <= sweetSpot[1]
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
  }, [isPouring, open, chosenBase, soundEnabled, isJittery, sweetSpot[0], sweetSpot[1]]);

  const toggleModifier = useCallback(
    (modId: DrinkModifierId) => {
      playCupClink(soundEnabled);
      setChosenModifiers((prev) =>
        prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId]
      );
    },
    [soundEnabled]
  );

  const handleServeOrFinish = useCallback(() => {
    if (!chosenBase || fill01 < 0.15) return;
    playOrderDelight(soundEnabled);

    if (guest) {
      pickUpBrewedCup(guest.id, chosenBase, fill01, chosenModifiers);
      onClose();
      return;
    }

    // Cozy free-pour reward (+6 Beans) when no guest is waiting
    const bonus = inSweetSpot ? 8 : 4;
    addDemoBeans(bonus);
    setBrewToast(
      inSweetSpot
        ? `Perfect cozy pour! +${bonus} Beans.`
        : `Warm cup finished! +${bonus} Beans.`
    );
    setFill01(0);
    setChosenModifiers([]);
    shimmerPlayedRef.current = false;
  }, [
    chosenBase,
    fill01,
    guest,
    chosenModifiers,
    soundEnabled,
    pickUpBrewedCup,
    onClose,
    inSweetSpot,
    addDemoBeans,
  ]);

  // Keyboard shortcuts: [Esc] close, [Space] hold-to-pour, [1-6] base (when unsteeped)
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.code === 'Space' && !e.repeat && chosenBase) {
        e.preventDefault();
        setIsPouring(true);
        return;
      }
      if (steepedCup) return;
      const num = Number.parseInt(e.key, 10);
      if (num >= 1 && num <= unlockedBases.length) {
        const picked = unlockedBases[num - 1];
        if (picked) {
          playCupClink(soundEnabled);
          setChosenBase(picked.id);
        }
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
  }, [
    open,
    onClose,
    chosenBase,
    steepedCup,
    unlockedBases,
    soundEnabled,
  ]);

  const activeBaseMeta = chosenBase ? getDrinkBaseMeta(chosenBase) : null;
  const fillPct = Math.round(fill01 * 100);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="garnish-pour-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2E1E14]/52 pt-[max(0.75rem,var(--safe-top))] pr-[max(0.75rem,var(--safe-right))] pb-[max(0.75rem,var(--safe-bottom))] pl-[max(0.75rem,var(--safe-left))] backdrop-blur-[3px] sm:p-5 [@media(max-height:500px)]:py-2"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Garnish Station Cup Filling"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={FIGMA_SPRING}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: FIGMA_COLORS.eggshell,
              boxShadow: FIGMA_SHADOWS.softFloat,
            }}
            className="ac-panel relative flex max-h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-1rem)] w-full max-w-3xl flex-col overflow-hidden sm:max-h-[90dvh] [@media(pointer:coarse)]:[&_kbd]:hidden"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 pt-4 pb-3 [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:px-3.5 [@media(max-height:500px)]:pt-2 [@media(max-height:500px)]:pb-1.5">
              <div className="flex min-w-0 items-center gap-3 [@media(max-height:500px)]:gap-2">
                {guest && visitor ? (
                  <GuestPortraitSvg
                    visitorId={guest.visitorId}
                    size={42}
                    className="shrink-0 [@media(max-height:500px)]:h-8 [@media(max-height:500px)]:w-8"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#4A3525] bg-[#FFF1B8] [@media(max-height:500px)]:h-8 [@media(max-height:500px)]:w-8">
                    <Coffee className="h-5 w-5 text-[#4A3525] [@media(max-height:500px)]:h-4 [@media(max-height:500px)]:w-4" />
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="font-display text-lg font-bold text-[#4A3525] [@media(max-height:500px)]:text-base">
                      Garnish &amp; Pour Station
                    </h2>
                    <span className="rounded-full border border-[#4A3525]/35 bg-[#FFF1B8] px-2.5 py-0.5 text-[10px] font-black text-[#4A3525]">
                      {guest && recipe
                        ? `${visitor?.name ?? 'Guest'}: ${recipe.name}`
                        : 'Cozy Free Pour'}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#7D6452] [@media(max-height:500px)]:hidden">
                    {guest && recipe
                      ? `Target: ${getDrinkBaseMeta(recipe.base).label} + ${
                          recipe.modifiers.length > 0
                            ? recipe.modifiers
                                .map((m) => getDrinkModifierMeta(m).label)
                                .join(', ')
                            : 'plain'
                        }`
                      : 'Hold to pour into the golden band & add cozy toppings.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {orderedGuests.length > 1 && guest && (
                  <button
                    type="button"
                    onClick={() => {
                      const idx = orderedGuests.findIndex(
                        (g) => g.id === guest.id
                      );
                      const next =
                        orderedGuests[(idx + 1) % orderedGuests.length];
                      if (next) onSelectAnotherGuest(next.id);
                    }}
                    className="ac-pill-btn cursor-pointer bg-[#FFFDF7] px-2.5 py-1 text-[10.5px] font-extrabold text-[#4A3525]"
                  >
                    Next Guest ({orderedGuests.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Garnish Station"
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFFDF7] px-2.5 py-1 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
                >
                  <span className="touch-hide-kbd">
                    <KeybindPill keys="Esc" subtle />
                  </span>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="px-5 [@media(max-height:500px)]:px-3.5">
              <hr className="ac-dashed-divider" />
            </div>

            {/* Clean 2-Column Figma Recipe Layout (Zero inline study notes!) */}
            <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-5 sm:grid-cols-12 [@media(max-height:500px)]:gap-2.5 [@media(max-height:500px)]:p-2.5">
              {/* LEFT: Animated Live Cup Preview & Hold-to-Pour Gauge */}
              <div className="flex flex-col items-center justify-between gap-3 rounded-[26px] border-2 border-[#4A3525]/25 bg-[#FFFDF7] p-4 sm:col-span-5 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:rounded-[20px] [@media(max-height:500px)]:p-2.5">
                <div className="relative flex w-full flex-1 flex-col items-center justify-center py-2 [@media(max-height:500px)]:py-0">
                  <UiAssetImg
                    src={FIGMA_ASSETS.decorative.leafDeco}
                    alt=""
                    fallback={null}
                    className="pointer-events-none absolute top-0 right-1 h-12 w-12 opacity-20 [@media(max-height:500px)]:h-8 [@media(max-height:500px)]:w-8"
                  />
                  <div className="w-full [@media(max-height:500px)]:max-w-[165px]">
                    <LiveCupPreview
                      fill01={fill01}
                      liquidHex={activeBaseMeta?.colorHex ?? '#D47452'}
                      sweetSpotRange={sweetSpot}
                      isPouring={isPouring}
                      chosenBaseLabel={activeBaseMeta?.label ?? null}
                      modifiers={chosenModifiers}
                      inSweetSpot={inSweetSpot}
                      overSweetSpot={fill01 > sweetSpot[1]}
                    />
                  </div>
                </div>

                <SteepMeter
                  fill01={fill01}
                  fillPct={fillPct}
                  sweetSpot={sweetSpot}
                  inSweetSpot={inSweetSpot}
                  isPouring={isPouring}
                  canPour={Boolean(chosenBase) && fill01 < 1}
                  liquidHex={activeBaseMeta?.colorHex ?? '#D47452'}
                  onStartPour={() => setIsPouring(true)}
                  onStopPour={() => setIsPouring(false)}
                  onReset={() => {
                    playTapSound(soundEnabled);
                    setFill01(0);
                    shimmerPlayedRef.current = false;
                  }}
                />
              </div>

              {/* RIGHT: Figma Striped Parchment Recipe Info Card (568:16933) */}
              <div
                style={{
                  backgroundImage: FIGMA_PATTERNS.recipePanelStripes,
                  borderRadius: FIGMA_RADII.recipeInfoPanel,
                }}
                className="flex min-h-0 flex-col justify-between gap-4 border-2 border-[#4A3525]/25 p-4 sm:col-span-7 [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:overflow-hidden [@media(max-height:500px)]:p-2.5"
              >
                <div className="[@media(max-height:500px)]:min-h-0 [@media(max-height:500px)]:flex-1 [@media(max-height:500px)]:overflow-y-auto [@media(max-height:500px)]:pr-0.5">
                  <ModifierTray
                    unlockedBases={unlockedBases}
                    chosenBase={chosenBase}
                    steepedBase={steepedCup?.base ?? null}
                    recipe={recipe}
                    chosenModifiers={chosenModifiers}
                    onSelectBase={(baseId) => {
                      playCupClink(soundEnabled);
                      setChosenBase(baseId);
                    }}
                    onToggleModifier={toggleModifier}
                  />
                </div>

                <div className="shrink-0 space-y-2 [@media(max-height:500px)]:space-y-1">
                  {brewToast && (
                    <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#6FB07B] bg-[#E8F6EA] px-3 py-1.5 text-xs font-extrabold text-[#245130]">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      <span>{brewToast}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!chosenBase || fill01 < 0.15}
                    onClick={handleServeOrFinish}
                    className="ac-pill-btn inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-[#6FB07B] px-5 py-3 text-sm font-extrabold text-[#FFFBF0] hover:bg-[#7BC088] disabled:cursor-not-allowed disabled:opacity-45 [@media(max-height:500px)]:py-2"
                  >
                    <span>
                      {guest
                        ? `Serve Cup to ${visitor?.name ?? 'Guest'}`
                        : 'Finish Cozy Cup'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
