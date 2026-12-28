import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Leaf, X } from 'lucide-react';
import {
  DRINK_BASES,
  getRecipeById,
  type CafeFlowGuest,
} from '@/features/cafe';
import { playTapSound } from '@/shared/utils/sound';
import type { DrinkBaseId } from '@/shared/types';
import { KeybindPill } from '@/shared/ui/KeybindPill';
import { FIGMA_SPRING } from '@/shared/ui/MotionPrimitives';
import {
  FIGMA_ASSETS,
  FIGMA_COLORS,
  FIGMA_PATTERNS,
  FIGMA_RADII,
  FIGMA_SHADOWS,
} from '@/shared/ui/figmaTokens';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';

export interface PantryBaseModalProps {
  open: boolean;
  activeGuests: readonly CafeFlowGuest[];
  heldBase: DrinkBaseId | null;
  soundEnabled: boolean;
  onPickBase: (base: DrinkBaseId) => void;
  onClose: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/**
 * Cozy Garnish-style centered modal for choosing a Pantry tea base.
 * Prioritizes bases needed by waiting guests so keys 1–6 always cover live orders,
 * and auto-closes immediately when a base is picked.
 */
export function PantryBaseModal({
  open,
  activeGuests,
  heldBase,
  soundEnabled,
  onPickBase,
  onClose,
}: PantryBaseModalProps) {
  const { neededBases, waitingSummary } = useMemo(() => {
    const bases = new Set<DrinkBaseId>();
    const entries: string[] = [];
    for (const guest of activeGuests) {
      if (guest.phase !== 'seated_ordered') continue;
      const recipe = getRecipeById(guest.recipeId);
      if (!recipe) continue;
      bases.add(recipe.base);
      const baseMeta = DRINK_BASES.find((b) => b.id === recipe.base);
      if (baseMeta && entries.length < 3) {
        entries.push(`${guest.visitorName}: ${baseMeta.label}`);
      }
    }
    return {
      neededBases: bases,
      waitingSummary: entries.join(' · '),
    };
  }, [activeGuests]);

  // Put active-order bases first so shortcuts 1–6 always map to live tickets.
  const orderedBases = useMemo(() => {
    const needed = DRINK_BASES.filter((b) => neededBases.has(b.id));
    const rest = DRINK_BASES.filter((b) => !neededBases.has(b.id));
    return [...needed, ...rest];
  }, [neededBases]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableElement(event.target)) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      const idx = Number.parseInt(event.key, 10) - 1;
      if (Number.isNaN(idx) || idx < 0 || idx > 5) return;
      const picked = orderedBases[idx];
      if (!picked) return;
      event.preventDefault();
      event.stopPropagation();
      playTapSound(soundEnabled);
      onPickBase(picked.id);
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, orderedBases, soundEnabled, onPickBase, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="pantry-base-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="hud-safe-pad fixed inset-0 z-50 flex items-center justify-center bg-[#2E1E14]/52 backdrop-blur-[3px] sm:p-5"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Pantry Base Station"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={FIGMA_SPRING}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: FIGMA_COLORS.eggshell,
              boxShadow: FIGMA_SHADOWS.softFloat,
            }}
            className="ac-panel relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#4A3525] bg-[#DFF2E3] text-[#2F5E39]">
                  <Leaf className="h-5 w-5" strokeWidth={2.5} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="font-display text-lg font-bold text-[#4A3525]">
                      Pantry Base Station
                    </h2>
                    <span className="rounded-full border border-[#4A3525]/35 bg-[#FFF1B8] px-2.5 py-0.5 text-[10px] font-black text-[#4A3525]">
                      Keys 1–6
                    </span>
                  </div>
                  <p
                    className="truncate text-xs font-semibold text-[#7D6452]"
                    title={
                      waitingSummary
                        ? `Waiting: ${waitingSummary}`
                        : 'Pick tea leaves to steep in Kettle 1–4.'
                    }
                  >
                    {waitingSummary
                      ? `Waiting: ${waitingSummary}`
                      : 'Pick tea leaves to steep in Kettle 1–4.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Pantry Base Station"
                className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center gap-1 bg-[#FFFDF7] px-2.5 py-1 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
              >
                <KeybindPill keys="Esc" subtle />
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="px-5">
              <hr className="ac-dashed-divider" />
            </div>

            {/* Body: Figma Striped Parchment Tea Base Grid */}
            <div className="relative overflow-y-auto p-5">
              <div
                style={{
                  backgroundImage: FIGMA_PATTERNS.recipePanelStripes,
                  borderRadius: FIGMA_RADII.recipeInfoPanel,
                }}
                className="relative overflow-hidden border-2 border-[#4A3525]/25 p-4"
              >
                <UiAssetImg
                  src={FIGMA_ASSETS.decorative.leafDeco}
                  alt=""
                  fallback={null}
                  className="pointer-events-none absolute -top-2 -right-2 h-16 w-16 opacity-15"
                />

                <div className="relative z-10 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {orderedBases.map((base, index) => {
                    const isNeeded = neededBases.has(base.id);
                    const isHeld = heldBase === base.id;
                    const shortcutKey = index < 6 ? index + 1 : null;

                    return (
                      <button
                        key={base.id}
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          onPickBase(base.id);
                          onClose();
                        }}
                        className={`group relative flex cursor-pointer items-center gap-2.5 rounded-2xl border-2 border-[#4A3525] px-3 py-2.5 text-left transition-transform hover:-translate-y-0.5 active:translate-y-[1px] ${
                          isHeld
                            ? 'bg-[#FFE79A] shadow-[0_2.5px_0_rgba(74,53,37,0.32)]'
                            : isNeeded
                              ? 'bg-[#FFF9E0] ring-2 ring-[#F6C453] ring-offset-1 shadow-[0_2.5px_0_rgba(74,53,37,0.28)] hover:bg-[#FFF3C4]'
                              : 'bg-[#FFFDF7] shadow-[0_2px_0_rgba(74,53,37,0.22)] hover:bg-[#FFF7DC]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[1.8px] border-[#4A3525]/40 text-lg"
                          style={{ backgroundColor: `${base.colorHex}26` }}
                        >
                          {base.emoji}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#4A3525]/50"
                              style={{ backgroundColor: base.colorHex }}
                            />
                            <span className="truncate text-xs font-extrabold text-[#4A3525]">
                              {base.label}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1">
                            {isHeld ? (
                              <span className="rounded-full border border-[#4A3525]/40 bg-[#F6C453] px-1.5 py-px text-[9px] font-black text-[#4A3525]">
                                In Hands
                              </span>
                            ) : isNeeded ? (
                              <span className="rounded-full border border-[#2F5E39]/40 bg-[#D6F0DA] px-1.5 py-px text-[9px] font-black text-[#245130]">
                                Ordered
                              </span>
                            ) : (
                              <span className="text-[9.5px] font-bold text-[#7D6452]">
                                Tea Base
                              </span>
                            )}
                          </div>
                        </div>

                        {shortcutKey !== null && (
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#4A3525]/60 bg-[#EDE2CE] text-[10px] font-black text-[#4A3525]">
                            {shortcutKey}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
