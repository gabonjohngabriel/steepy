import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Eraser, Hammer, Moon, Store, X } from 'lucide-react';
import {
  canPlaceDecor,
  DECOR_CATALOG,
  getAnchorById,
  getDecorById,
  getValidAnchorsForDecor,
} from '../../lib/decorCatalog';
import { playDecorPlace, playTapSound } from '../../lib/sound';
import { useSteepStore } from '../../store/useSteepStore';
import type {
  AnchorSlotId,
  DecorCategory,
  DecorItem,
  DecorItemId,
} from '../../types/wellness';
import { BeanIcon } from './CafeIcons';
import {
  FIGMA_ASSETS,
  FIGMA_COLORS,
  FIGMA_PATTERNS,
  FIGMA_RADII,
  FIGMA_SHADOWS,
} from './figmaTokens';
import { UI_ASSETS, UiAssetImg } from './UiAssetImg';
import {
  AcDialogueBox,
  type AcDialogueChoice,
} from './UiPrimitives';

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
  onSelectDecor: (decorId: DecorItemId | null) => void;
  onExitBuildMode: () => void;
  onOpenShop: () => void;
}

export function BuildModeBar({
  selectedDecorId,
  onSelectDecor,
  onExitBuildMode,
  onOpenShop,
}: BuildModeBarProps) {
  const ownedDecorIds = useSteepStore((s) => s.ownedDecorIds);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const placeDecorAtAnchor = useSteepStore((s) => s.placeDecorAtAnchor);

  const placedSet = new Set(Object.values(placedDecor).filter(Boolean));
  const ownedItems = ownedDecorIds
    .map((id) => getDecorById(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const selectedItem = selectedDecorId ? getDecorById(selectedDecorId) : null;
  const validAnchors = selectedItem
    ? getValidAnchorsForDecor(selectedItem.id)
    : [];

  const [hoveredAnchorId, setHoveredAnchorId] = useState<AnchorSlotId | null>(
    null
  );
  const [selectedAnchorId, setSelectedAnchorId] = useState<AnchorSlotId | null>(
    null
  );

  useEffect(() => {
    setHoveredAnchorId(null);
    setSelectedAnchorId(validAnchors[0]?.id ?? null);
  }, [selectedDecorId]);

  const previewAnchorId = hoveredAnchorId ?? selectedAnchorId;
  const previewAnchor = previewAnchorId
    ? getAnchorById(previewAnchorId)
    : undefined;
  const placementCheck =
    selectedItem && previewAnchorId
      ? canPlaceDecor(selectedItem.id, previewAnchorId, placedDecor)
      : null;

  const invalidReason =
    placementCheck && !placementCheck.ok
      ? placementCheck.reason === 'occupied'
        ? 'Slot occupied'
        : `Overlaps ${
            placementCheck.withAnchorId
              ? (getAnchorById(placementCheck.withAnchorId)?.label ??
                placementCheck.withAnchorId)
              : 'neighbor'
          }`
      : null;

  const handleConfirmPlace = () => {
    if (!selectedItem || !previewAnchorId || !placementCheck?.ok) return;
    const placedOk = placeDecorAtAnchor(previewAnchorId, selectedItem.id);
    if (placedOk) {
      playDecorPlace(soundEnabled);
    }
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2.5 p-3 sm:p-4">
      <div className="pointer-events-auto flex items-center gap-2 rounded-full border-[2.5px] border-[#4A3525] bg-[#4A3525] px-4 py-2 text-xs font-extrabold text-[#FFFBF0] shadow-[0_4px_0_rgba(74,53,37,0.3)]">
        <Hammer className="h-4 w-4 text-[#F6C453]" />
        <span>
          {selectedItem
            ? `Placing ${selectedItem.emoji} ${selectedItem.name} — Pick a ${CATEGORY_LABEL[selectedItem.category].toLowerCase()} anchor slot below or tap a glowing ring!`
            : 'Remove Mode — Tap any occupied anchor ring on the Hotel terrace to clear it.'}
        </span>
      </div>

      {/* Ghost preview & anchor placement bar when placing a decor item */}
      {selectedItem && validAnchors.length > 0 && (
        <div
          className={`pointer-events-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 rounded-2xl border-[2.5px] px-3.5 py-2 shadow-[0_4px_0_rgba(74,53,37,0.22)] transition-colors ${
            placementCheck && !placementCheck.ok
              ? 'border-[#D96B52] bg-[#FCE4DF]/96 text-[#8E2A1B]'
              : 'border-[#4A3525] bg-[#FFFBF0]/96 text-[#4A3525]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Ghost preview badge */}
            <span
              aria-label={
                placementCheck && !placementCheck.ok
                  ? 'Invalid placement ghost preview'
                  : 'Valid placement ghost preview'
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed px-2.5 py-1 text-xs font-extrabold ${
                placementCheck && !placementCheck.ok
                  ? 'border-[#D96B52] bg-[#D96B52]/20 text-[#8E2A1B]'
                  : 'border-[#6A9C78] bg-[#6A9C78]/15 text-[#245130]'
              }`}
            >
              <span className="opacity-80" aria-hidden="true">
                {selectedItem.emoji}
              </span>
              <span>
                {previewAnchor ? previewAnchor.label : 'Choose slot'} (
                {selectedItem.footprint.w}m × {selectedItem.footprint.d}m)
              </span>
            </span>

            {validAnchors.map((slot) => {
              const check = canPlaceDecor(selectedItem.id, slot.id, placedDecor);
              const isSelectedSlot = previewAnchorId === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onMouseEnter={() => setHoveredAnchorId(slot.id)}
                  onMouseLeave={() => setHoveredAnchorId(null)}
                  onClick={() => {
                    playTapSound(soundEnabled);
                    setSelectedAnchorId(slot.id);
                  }}
                  className={`cursor-pointer rounded-full border-2 px-2.5 py-0.5 text-[11px] font-extrabold transition-colors ${
                    !check.ok
                      ? isSelectedSlot
                        ? 'border-[#D96B52] bg-[#D96B52] text-[#FFFBF0]'
                        : 'border-[#D96B52]/60 bg-[#FCE4DF] text-[#8E2A1B]'
                      : isSelectedSlot
                        ? 'border-[#4A3525] bg-[#6A9C78] text-[#FFFBF0]'
                        : 'border-[#4A3525]/40 bg-[#FFFDF7] text-[#4A3525] hover:border-[#4A3525]'
                  }`}
                >
                  {slot.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {invalidReason && (
              <span className="text-[11px] font-extrabold text-[#B23A22]">
                {invalidReason}
              </span>
            )}
            <button
              type="button"
              disabled={!placementCheck?.ok}
              onClick={handleConfirmPlace}
              className="ac-pill-btn cursor-pointer bg-[#6A9C78] px-3.5 py-1 text-xs font-extrabold text-[#FFFBF0] disabled:cursor-not-allowed disabled:bg-[#D96B52]/40 disabled:text-[#8E2A1B]"
            >
              Place
            </button>
          </div>
        </div>
      )}

      <div className="ac-panel pattern-cafe-beans pointer-events-auto flex w-full max-w-4xl flex-col gap-2.5 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-bold text-[#4A3525]">
              Hotel Terrace Build Mode
            </span>
            <span className="rounded-full border-2 border-[#4A3525]/35 bg-[#F8EFE0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#7D6452]">
              {ownedItems.length} owned · {Object.keys(placedDecor).length} placed
            </span>
          </div>

          <div className="flex items-center gap-2">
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
            <span className="text-[9px] opacity-85">Clear Slot</span>
          </button>

          {ownedItems.map((item) => {
            const isSelected = selectedDecorId === item.id;
            const isPlaced = placedSet.has(item.id);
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
                    {isPlaced && (
                      <span className="rounded-full bg-[#6FB07B] px-1.5 py-0.2 text-[9px] font-extrabold text-[#FFFBF0]">
                        Placed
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

  const placedAnchorsByItem = new Map<DecorItemId, AnchorSlotId>();
  for (const [anchorId, decorId] of Object.entries(placedDecor)) {
    if (decorId) placedAnchorsByItem.set(decorId, anchorId as AnchorSlotId);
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
    ? placedAnchorsByItem.has(selectedItem.id)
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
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

            {/* Shopping Shelves Grid */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredItems.map((item) => {
                  const isOwned = ownedDecorIds.includes(item.id);
                  const isPlaced = placedAnchorsByItem.has(item.id);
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

              {/* Subtle decorative wood shelf molding strip */}
              <div
                aria-hidden="true"
                className="mt-4 h-2.5 w-full rounded-full border border-[#2E1E14]/70 bg-gradient-to-b from-[#694B34] to-[#3B281B] opacity-80"
              />
            </div>

            {/* Bottom Cat Cart Shopkeeper Animal Crossing Cloud Dialogue */}
            <AnimatePresence mode="wait">
              {selectedItem ? (
                <motion.div
                  key={selectedItem.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 14 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  className="border-t-[3px] border-[#382619] bg-[#3B281B]/95 px-4 pt-5 pb-4 sm:px-6"
                >
                  <AcDialogueBox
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
                        is <strong>{selectedItem.cost} Beans</strong>, and you
                        have <strong>{beans} Beans</strong> right now. Serve a
                        warm cup or read a note and come right back!
                      </p>
                    )}
                  </AcDialogueBox>
                </motion.div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t-[3px] border-[#382619] bg-[#3B281B] px-5 py-2.5 text-[11px] font-bold text-[#EAD9C3] sm:px-6">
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
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
