import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Eraser, Grid3x3, Hammer, Moon, RotateCw, Store, Trash2, X } from 'lucide-react';
import {
  DECOR_CATALOG,
  getDecorById,
} from '../../lib/decorCatalog';
import {
  getCafePlotExpansionCost,
  getCafePlotSpec,
} from '../../lib/world25d';
import { playDecorPlace, playOrderDelight, playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '../../store/useSteepStore';
import type {
  BuildRotationMode,
  DecorCategory,
  DecorItem,
  DecorItemId,
} from '../../types/wellness';
import { BeanIcon } from '@/shared/ui/icons';
import {
  FIGMA_ASSETS,
  FIGMA_COLORS,
  FIGMA_PATTERNS,
  FIGMA_RADII,
  FIGMA_SHADOWS,
} from '@/shared/ui/figmaTokens';
import { UI_ASSETS, UiAssetImg } from '@/shared/ui/UiAssetImg';
import {
  AcDialogueBox,
  type AcDialogueChoice,
} from '@/shared/ui/primitives';

const CATEGORY_LABEL: Record<DecorCategory, string> = {
  hanging: 'Hanging',
  tabletop: 'Tabletop',
  ground: 'Ground',
  arch: 'Arch',
};

const CATEGORY_COLOR: Record<DecorCategory, string> = {
  hanging: 'bg-[#FFF1B8] text-[#5C3D12]',
  tabletop: 'bg-[#FBE4D8] text-[#7D3A22]',
  ground: 'bg-[#E1F2E4] text-[#285433]',
  arch: 'bg-[#ECE7FA] text-[#4C3B78]',
};

function getTierFrameForCost(cost: number): {
  src: string;
  tierClass: string;
} {
  if (cost >= 60) return { src: UI_ASSETS.tierBerry, tierClass: 'cr-tier-berry' };
  if (cost >= 45) return { src: UI_ASSETS.tierButter, tierClass: 'cr-tier-butter' };
  if (cost >= 30) return { src: UI_ASSETS.tierCaramel, tierClass: 'cr-tier-caramel' };
  return { src: UI_ASSETS.tierPancake, tierClass: 'cr-tier-pancake' };
}

/* ==========================================================================
   1. Live Hotel Terrace Build Mode Bottom Bar
   ========================================================================== */

export interface BuildModeBarProps {
  selectedDecorId: DecorItemId | null;
  buildRotationDeg: number;
  buildRotationMode: BuildRotationMode;
  onToggleRotationMode: () => void;
  onChangeRotationDeg: (deg: number) => void;
  onRotate: (direction?: 1 | -1) => void;
  onSelectDecor: (decorId: DecorItemId | null) => void;
  onExitBuildMode: () => void;
  onOpenShop: () => void;
}

export function BuildModeBar({
  selectedDecorId,
  buildRotationDeg,
  buildRotationMode,
  onToggleRotationMode,
  onChangeRotationDeg,
  onRotate,
  onSelectDecor,
  onExitBuildMode,
  onOpenShop,
}: BuildModeBarProps) {
  const beans = useSteepStore((s) => s.beans);
  const ownedDecorIds = useSteepStore((s) => s.ownedDecorIds);
  const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const cafePlotTier = useSteepStore((s) => s.cafePlotTier);
  const expandCafePlot = useSteepStore((s) => s.expandCafePlot);
  const clearGridDecor = useSteepStore((s) => s.clearGridDecor);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);

  const [plotNotice, setPlotNotice] = useState<string | null>(null);

  const plotSpec = getCafePlotSpec(cafePlotTier);
  const nextPlotSpec = getCafePlotSpec(cafePlotTier + 1);
  const nextPlotCost = getCafePlotExpansionCost(cafePlotTier + 1);

  const placedCountByItem = new Map<DecorItemId, number>();
  for (const entry of placedGridDecor) {
    placedCountByItem.set(
      entry.decorId,
      (placedCountByItem.get(entry.decorId) ?? 0) + 1
    );
  }
  let placedAnchorCount = 0;
  for (const decorId of Object.values(placedDecor)) {
    if (!decorId) continue;
    placedAnchorCount += 1;
    placedCountByItem.set(
      decorId,
      (placedCountByItem.get(decorId) ?? 0) + 1
    );
  }
  const totalPlacedCount = placedGridDecor.length + placedAnchorCount;

  const ownedItems = ownedDecorIds
    .map((id) => getDecorById(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const selectedItem = selectedDecorId ? getDecorById(selectedDecorId) : null;
  const displayDeg = ((Math.round(buildRotationDeg) % 360) + 360) % 360;

  const handleExpandPlot = () => {
    const res = expandCafePlot();
    if (res.ok) {
      playOrderDelight(soundEnabled);
      setPlotNotice(`Expanded to ${res.gridLabel} Plot (${res.tableCount} Tables)!`);
    } else {
      playTapSound(soundEnabled);
      setPlotNotice(res.reason ?? `Need ${res.cost} Beans to expand plot.`);
    }
    window.setTimeout(() => {
      setPlotNotice(null);
    }, 2600);
  };

  const helperText = !selectedItem
    ? 'Remove Mode — Click any placed decor on the terrace or glowing anchor to remove it.'
    : selectedItem.category === 'hanging'
      ? `Hanging ${selectedItem.name} — Click any glowing overhead hook above the café!`
      : selectedItem.category === 'tabletop'
        ? `Placing ${selectedItem.name} — Click any glowing table/counter spot or green grid tile!`
        : buildRotationMode === 'free'
          ? `Placing ${selectedItem.emoji} ${selectedItem.name} (${selectedItem.gridSize.cols}×${selectedItem.gridSize.rows} tiles) — Hold [R] or Shift+Scroll to spin · [F] Snap 45°`
          : `Placing ${selectedItem.emoji} ${selectedItem.name} (${selectedItem.gridSize.cols}×${selectedItem.gridSize.rows} tiles) — Click any green tile · [R] Rotate 45° · [F] Free`;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2.5 p-3 sm:p-4">
      {plotNotice && (
        <div className="pointer-events-none rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] px-3.5 py-1 text-xs font-extrabold text-[#4A3525] shadow-[0_3px_0_rgba(74,53,37,0.22)]">
          {plotNotice}
        </div>
      )}

      <div className="pointer-events-auto flex items-center gap-2 rounded-full border-[2.5px] border-[#4A3525] bg-[#4A3525] px-4 py-2 text-xs font-extrabold text-[#FFFBF0] shadow-[0_4px_0_rgba(74,53,37,0.3)]">
        <Hammer className="h-4 w-4 text-[#F6C453]" />
        <span>{helperText}</span>
      </div>

      <div className="ac-panel pattern-cafe-beans pointer-events-auto flex w-full max-w-4xl flex-col gap-2.5 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-bold text-[#4A3525]">
              Hotel Terrace Build Mode
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525]/35 bg-[#E1F2E4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#245130]">
              <Grid3x3 className="h-3 w-3" />
              {plotSpec.label} Plot · {plotSpec.tableCount} Tables
            </span>
            <button
              type="button"
              disabled={beans < nextPlotCost}
              onClick={handleExpandPlot}
              className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFF1B8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#4A3525] hover:bg-[#FFE693] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>
                + Expand Plot ({nextPlotSpec.label} · {nextPlotCost} Beans)
              </span>
            </button>
            <span className="rounded-full border-2 border-[#4A3525]/35 bg-[#F8EFE0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#7D6452]">
              {ownedItems.length} owned · {totalPlacedCount} placed
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onToggleRotationMode();
              }}
              className={`ac-pill-btn flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold text-[#4A3525] ${
                buildRotationMode === 'free' ? 'bg-[#F6C453]' : 'bg-[#FFFDF7]'
              }`}
            >
              <span>
                {buildRotationMode === 'free'
                  ? 'Free Angle [F]'
                  : '45° Snap [F]'}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                playTapSound(soundEnabled);
                onRotate(e.shiftKey ? -1 : 1);
              }}
              className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-3 py-1.5 text-xs font-extrabold text-[#4A3525]"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>Rotate [R] · {displayDeg}°</span>
            </button>

            <button
              type="button"
              disabled={placedGridDecor.length === 0}
              onClick={() => {
                playTapSound(soundEnabled);
                clearGridDecor();
              }}
              className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#FCE4DF] px-3 py-1.5 text-xs font-extrabold text-[#8E2A1B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Grid</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onOpenShop();
              }}
              className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#F6C453] px-3.5 py-1.5 text-xs font-extrabold text-[#4A3525]"
            >
              <Store className="h-3.5 w-3.5" />
              <span>Decor Shop</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onExitBuildMode();
              }}
              className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-4 py-1.5 text-xs font-extrabold text-[#FFFBF0]"
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
              <span>Done</span>
            </button>
          </div>
        </div>

        {buildRotationMode === 'free' && (
          <div className="flex items-center gap-3 rounded-2xl border-2 border-[#4A3525]/35 bg-[#FFFDF7]/90 px-3 py-1.5">
            <span className="text-[11px] font-extrabold text-[#4A3525]">
              Angle
            </span>
            <input
              type="range"
              min={0}
              max={359}
              step={1}
              value={displayDeg}
              aria-label="Free rotation angle"
              onChange={(e) => onChangeRotationDeg(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer appearance-none rounded-full border border-[#4A3525]/40 bg-[#FFF1B8] accent-[#F6C453]"
            />
            <span className="min-w-[3.25rem] rounded-full border-2 border-[#4A3525]/35 bg-[#FFF1B8] px-2 py-0.5 text-center text-[11px] font-extrabold text-[#4A3525] tabular-nums">
              {displayDeg}°
            </span>
          </div>
        )}

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onSelectDecor(null);
            }}
            className={`ac-card flex shrink-0 cursor-pointer flex-col items-center justify-center px-3.5 py-2 text-center transition-transform hover:-translate-y-0.5 ${
              selectedDecorId === null
                ? 'bg-[#C96778] text-[#FFFBF0]'
                : 'bg-[#FFFDF7] text-[#4A3525]'
            }`}
          >
            <Eraser className="h-4.5 w-4.5" />
            <span className="mt-1 text-[11px] font-extrabold">Remove</span>
            <span className="text-[9px] opacity-85">Click Item</span>
          </button>

          {ownedItems.map((item) => {
            const isSelected = selectedDecorId === item.id;
            const placedCount = placedCountByItem.get(item.id) ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onSelectDecor(item.id);
                }}
                className={`ac-card relative flex shrink-0 cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left transition-transform hover:-translate-y-0.5 ${
                  isSelected
                    ? 'bg-[#FFF1B8] ring-2 ring-[#F6C453]'
                    : 'bg-[#FFFDF7]'
                }`}
              >
                <span className="text-xl" aria-hidden="true">
                  {item.emoji}
                </span>
                <div>
                  <div className="text-xs font-extrabold text-[#4A3525]">
                    {item.name}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1">
                    <span
                      className={`rounded-full border border-[#4A3525]/35 px-1.5 py-0.2 text-[9px] font-extrabold ${CATEGORY_COLOR[item.category]}`}
                    >
                      {CATEGORY_LABEL[item.category]}
                    </span>
                    {placedCount > 0 && (
                      <span className="rounded-full bg-[#6FB07B] px-1.5 py-0.2 text-[9px] font-extrabold text-[#FFFBF0]">
                        {placedCount > 1 ? `×${placedCount}` : 'Placed'}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   2. Cat Cart Decor Shop Modal (AC Shopping Cabinet + Cloud Dialogue)
   ========================================================================== */

export interface DecorShopModalProps {
  open: boolean;
  onClose: () => void;
  onPlaceInBuildMode: (decorId: DecorItemId) => void;
}

export function DecorShopModal({
  open,
  onClose,
  onPlaceInBuildMode,
}: DecorShopModalProps) {
  const beans = useSteepStore((s) => s.beans);
  const ownedDecorIds = useSteepStore((s) => s.ownedDecorIds);
  const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const buyDecor = useSteepStore((s) => s.buyDecor);

  const [categoryFilter, setCategoryFilter] = useState<'all' | DecorCategory>(
    'all'
  );
  const [selectedItemId, setSelectedItemId] = useState<DecorItemId | null>(
    null
  );
  const [shopNotice, setShopNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSelectedItemId(null);
      setShopNotice(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (selectedItemId) {
          setSelectedItemId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, selectedItemId, onClose]);

  const placedItemIds = new Set<DecorItemId>(
    placedGridDecor.map((entry) => entry.decorId)
  );
  for (const decorId of Object.values(placedDecor)) {
    if (decorId) placedItemIds.add(decorId);
  }

  const filteredItems =
    categoryFilter === 'all'
      ? DECOR_CATALOG
      : DECOR_CATALOG.filter((item) => item.category === categoryFilter);

  const selectedItem: DecorItem | null = selectedItemId
    ? (getDecorById(selectedItemId) ?? null)
    : null;
  const selectedOwned = selectedItem
    ? ownedDecorIds.includes(selectedItem.id)
    : false;
  const selectedPlaced = selectedItem
    ? placedItemIds.has(selectedItem.id)
    : false;
  const selectedCanAfford = selectedItem ? beans >= selectedItem.cost : false;

  const handleBuyOnly = (decorId: DecorItemId, name: string) => {
    const ok = buyDecor(decorId);
    if (ok) {
      playDecorPlace(soundEnabled);
      setShopNotice(`Tucked ${name} into your Hotel Decor inventory!`);
      setSelectedItemId(null);
    }
  };

  const handleBuyAndPlace = (decorId: DecorItemId) => {
    const ok = buyDecor(decorId);
    if (ok) {
      playDecorPlace(soundEnabled);
      setSelectedItemId(null);
      onPlaceInBuildMode(decorId);
    }
  };

  const dialogueChoices: AcDialogueChoice[] = selectedItem
    ? selectedOwned
      ? [
          {
            id: 'place-owned',
            label: selectedPlaced ? 'Move on Terrace!' : 'Place on Terrace!',
            accent: 'sage',
            icon: <Hammer className="h-4 w-4 text-[#285433]" />,
            onSelect: () => {
              playTapSound(soundEnabled);
              setSelectedItemId(null);
              onPlaceInBuildMode(selectedItem.id);
            },
          },
          {
            id: 'maybe-later',
            label: 'Keep browsing',
            accent: 'honey',
            onSelect: () => {
              playTapSound(soundEnabled);
              setSelectedItemId(null);
            },
          },
        ]
      : [
          {
            id: 'buy-place',
            label: `Buy & Place! (${selectedItem.cost})`,
            badge: selectedCanAfford ? 'Terrace' : 'Need Beans',
            accent: 'sage',
            disabled: !selectedCanAfford,
            icon: <BeanIcon size={18} />,
            onSelect: () => handleBuyAndPlace(selectedItem.id),
          },
          {
            id: 'buy-inv',
            label: 'Buy for Inventory',
            accent: 'honey',
            disabled: !selectedCanAfford,
            onSelect: () => handleBuyOnly(selectedItem.id, selectedItem.name),
          },
          {
            id: 'later',
            label: 'Maybe later',
            accent: 'terracotta',
            onSelect: () => {
              playTapSound(soundEnabled);
              setSelectedItemId(null);
            },
          },
        ]
    : [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="decor-shop-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
        >
          {/* Warm cocoa scrim */}
          <motion.div
            aria-hidden="true"
            onClick={() => {
              playTapSound(soundEnabled);
              onClose();
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#2A1C12]/55 backdrop-blur-[2px]"
          />

          {/* AC Shopping Cabinet Drawer (Figma Shopping Palette) */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Cat Cart Decor Shop"
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: FIGMA_COLORS.warmCreamYellow,
              boxShadow: FIGMA_SHADOWS.softFloat,
            }}
            className="relative z-10 flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border-[3.5px] border-[#4A3525] text-[#4A3525]"
          >
            {/* Scalloped top trim from Figma kit */}
            <UiAssetImg
              src={FIGMA_ASSETS.decorative.scallopTopDark}
              alt=""
              fallback={null}
              className="pointer-events-none absolute top-0 right-0 left-0 z-10 h-3 w-full object-cover opacity-75"
            />

            {/* Top Shopping Header + Bell Gold Wallet Pill */}
            <div
              style={{
                backgroundColor: FIGMA_COLORS.eggshell,
                borderColor: FIGMA_COLORS.parchment,
              }}
              className="relative border-b-[3px] px-5 pt-5 pb-3.5 sm:px-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    style={{
                      backgroundColor: FIGMA_COLORS.warmYellow,
                      boxShadow: FIGMA_SHADOWS.cardBacking,
                    }}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525]"
                  >
                    <UiAssetImg
                      src={FIGMA_ASSETS.decorative.leafDeco}
                      alt=""
                      className="h-7 w-7 object-contain"
                      fallback={<span aria-hidden="true" className="text-2xl">🐱</span>}
                    />
                  </div>
                  <div>
                    <div
                      style={{
                        backgroundColor: FIGMA_COLORS.bellGold,
                        color: FIGMA_COLORS.offWhite,
                      }}
                      className="inline-flex items-center gap-2 rounded-full border-2 border-[#4A3525] px-3.5 py-0.5 shadow-[0_2px_0_#4A3525]"
                    >
                      <h2 className="font-display text-base font-bold sm:text-lg">
                        Cat Cart Decor Shop
                      </h2>
                    </div>
                    <p
                      style={{ color: FIGMA_COLORS.dialogTextBrown }}
                      className="mt-1 text-xs font-semibold"
                    >
                      Tap any shelf piece to inspect &amp; place on Steepy
                      Hotel&apos;s terrace.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div
                    style={{
                      backgroundColor: FIGMA_COLORS.bellGold,
                      color: FIGMA_COLORS.offWhite,
                      borderColor: FIGMA_COLORS.eggshell,
                      boxShadow: FIGMA_SHADOWS.cardBacking,
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-extrabold"
                  >
                    <UiAssetImg
                      src={FIGMA_ASSETS.currency.bellBagLight}
                      alt="Beans"
                      className="h-4 w-4 object-contain"
                      fallback={<BeanIcon size={16} />}
                    />
                    <span className="font-display text-sm font-bold tabular-nums">
                      {Math.max(0, Math.round(beans)).toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound(soundEnabled);
                      onClose();
                    }}
                    aria-label="Close Cat Cart Decor Shop"
                    className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
                  >
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#D47452] text-[10px] font-extrabold text-[#FFFBF0]">
                      <X className="h-3 w-3 stroke-[3]" />
                    </span>
                    <span>Close</span>
                  </button>
                </div>
              </div>

              {/* Scalloped Category Tabs */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                <div
                  style={{ backgroundColor: FIGMA_COLORS.parchment }}
                  className="ac-scalloped-tabs"
                >
                  {(
                    ['all', 'hanging', 'tabletop', 'ground', 'arch'] as const
                  ).map((cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          setCategoryFilter(cat);
                        }}
                        style={
                          active
                            ? {
                                backgroundImage:
                                  FIGMA_PATTERNS.selectedRowStripes,
                                color: FIGMA_COLORS.selectedTextCharcoal,
                              }
                            : undefined
                        }
                        className={`cursor-pointer rounded-2xl px-3 py-1 text-xs font-extrabold transition-all ${
                          active
                            ? 'border-2 border-[#4A3525] shadow-[0_2px_0_#4A3525]'
                            : 'text-[#725C4E] hover:text-[#44373C]'
                        }`}
                      >
                        {cat === 'all'
                          ? `All (${DECOR_CATALOG.length})`
                          : CATEGORY_LABEL[cat]}
                      </button>
                    );
                  })}
                </div>

                {shopNotice && (
                  <span className="rounded-full border-2 border-[#4A3525] bg-[#6FB07B] px-3 py-1 text-xs font-extrabold text-[#FFFBF0]">
                    ✓ {shopNotice}
                  </span>
                )}
              </div>
            </div>

            {/* Shopping Shelves Grid (zero horizontal overflow clipping) */}
            <div className="flex-1 overflow-x-hidden overflow-y-auto px-5 pt-4 pb-3 sm:px-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredItems.map((item) => {
                  const isOwned = ownedDecorIds.includes(item.id);
                  const isPlaced = placedItemIds.has(item.id);
                  const isSelected = selectedItemId === item.id;
                  const tier = getTierFrameForCost(item.cost);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setSelectedItemId(item.id);
                        setShopNotice(null);
                      }}
                      style={{
                        borderRadius: FIGMA_RADII.selectedListRow,
                        backgroundColor: isSelected
                          ? FIGMA_COLORS.highlightYellow
                          : FIGMA_COLORS.eggshell,
                        backgroundImage: isSelected
                          ? FIGMA_PATTERNS.selectedRowStripes
                          : undefined,
                        boxShadow: FIGMA_SHADOWS.cardBacking,
                      }}
                      className={`group relative flex cursor-pointer flex-col justify-between border-[2.5px] p-3.5 text-left transition-all hover:-translate-y-0.5 ${
                        isSelected
                          ? 'border-[#44373C] ring-2 ring-[#FFB400]'
                          : 'border-[#4A3525]/70 hover:border-[#4A3525]'
                      } text-[#44373C]`}
                    >
                      {/* Wood shelf rail shadow accent under card */}
                      <div className="flex items-start gap-3">
                        <div
                          className={`cr-tier-frame ${tier.tierClass} relative flex h-14 w-14 shrink-0 items-center justify-center`}
                        >
                          <UiAssetImg
                            src={tier.src}
                            alt=""
                            fallback={null}
                            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                          />
                          <span
                            className="relative z-10 text-2xl"
                            aria-hidden="true"
                          >
                            {item.emoji}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`rounded-full border border-[#4A3525]/35 px-2 py-0.2 text-[9px] font-extrabold uppercase ${CATEGORY_COLOR[item.category]}`}
                            >
                              {CATEGORY_LABEL[item.category]}
                            </span>
                            {item.seasonal === 'night' && (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525]/35 bg-[#DCE3F9] px-1.5 py-0.2 text-[9px] font-extrabold text-[#344575]">
                                <Moon className="h-2.5 w-2.5" /> Evening
                              </span>
                            )}
                          </div>
                          <h3 className="font-display mt-1 truncate text-sm font-bold text-[#4A3525]">
                            {item.name}
                          </h3>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug font-semibold text-[#7D6452]">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      {/* Price tag & status footer */}
                      <div className="mt-3 flex items-center justify-between border-t-2 border-dashed border-[#4A3525]/20 pt-2">
                        {isOwned ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525]/40 bg-[#DCF0E0] px-2.5 py-0.5 text-[10px] font-extrabold text-[#245130]">
                            <Check className="h-3 w-3" />
                            {isPlaced ? 'Placed' : 'Owned'}
                          </span>
                        ) : (
                          <span
                            style={{
                              backgroundColor: FIGMA_COLORS.bellGold,
                              color: FIGMA_COLORS.offWhite,
                            }}
                            className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525] px-2.5 py-0.5 text-xs font-extrabold"
                          >
                            <UiAssetImg
                              src={FIGMA_ASSETS.currency.bellBagLight}
                              alt=""
                              className="h-3.5 w-3.5 object-contain"
                              fallback={<span aria-hidden="true">☕</span>}
                            />
                            <span>{item.cost}</span>
                          </span>
                        )}

                        <span className="text-[10px] font-extrabold text-[#D47452] group-hover:underline">
                          {isOwned ? 'Move / Place ▸' : 'Inspect ▸'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Cat Cart Shopkeeper Animal Crossing Cloud Dialogue */}
            <div className="shrink-0 border-t-[3px] border-[#382619] bg-[#3B281B]">
              <AnimatePresence initial={false}>
                {selectedItem ? (
                  <motion.div
                    key="shop-dialogue"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pt-6 pb-4 sm:px-6">
                      <AcDialogueBox
                        align="stretch"
                        compactChoices
                        speaker="Miso the Cat Cart Keeper"
                        speakerColor="linear-gradient(180deg, #F6C453 0%, #D99B30 100%)"
                        portrait={
                          <div className="flex h-13 w-13 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] bg-[#FFF1B8] text-3xl shadow-[0_3px_0_rgba(74,53,37,0.22)]">
                            🐱
                          </div>
                        }
                        choices={dialogueChoices}
                      >
                        {selectedOwned ? (
                          <p>
                            Aha, you already own the{' '}
                            <strong className="text-[#D47452]">
                              {selectedItem.emoji} {selectedItem.name}
                            </strong>
                            ! Want to head out and{' '}
                            {selectedPlaced ? 'move it on' : 'place it on'} your
                            Hotel terrace?
                          </p>
                        ) : selectedCanAfford ? (
                          <p>
                            <strong className="text-[#D47452]">
                              {selectedItem.emoji} {selectedItem.name}
                            </strong>
                            ? That’ll be{' '}
                            <strong className="text-[#4A3525]">
                              {selectedItem.cost} Beans
                            </strong>{' '}
                            — want to place it on your Hotel terrace right away?
                          </p>
                        ) : (
                          <p>
                            <strong className="text-[#D47452]">
                              {selectedItem.emoji} {selectedItem.name}
                            </strong>{' '}
                            is <strong>{selectedItem.cost} Beans</strong>, and
                            you have <strong>{beans} Beans</strong> right now.
                            Serve a warm cup or read a note and come right back!
                          </p>
                        )}
                      </AcDialogueBox>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="shop-idle"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-[11px] font-bold text-[#EAD9C3] sm:px-6">
                      <span>
                        🐱 “Purr-use the shelves! Tap any decor item to talk with me.”
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-[#EAD9C3]/40 bg-[#4B3524] px-2.5 py-0.5 text-[10px] font-extrabold">
                          Tap Item · Inspect
                        </span>
                        <span className="rounded-full border border-[#EAD9C3]/40 bg-[#4B3524] px-2.5 py-0.5 text-[10px] font-extrabold">
                          Esc · Close
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
