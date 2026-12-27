import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Hammer, Moon, MousePointer2, X } from 'lucide-react';
import {
  DECOR_CATALOG,
  MAX_CUSTOMER_SEATS,
  countOwnedSeatingTotal,
  getDecorById,
  isSeatingDecorId,
} from '../engine';
import { playCoinGain, playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';
import type {
  DecorCategory,
  DecorItem,
  DecorItemId,
  SeatingDecorItemId,
} from '../types/decor.types';
import { BeanIcon } from '@/shared/ui/icons';
import {
  FIGMA_ASSETS,
  FIGMA_COLORS,
  FIGMA_PATTERNS,
  FIGMA_RADII,
  FIGMA_SHADOWS,
} from '@/shared/ui/figmaTokens';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';
import { AcDialogueBox, type AcDialogueChoice } from '@/shared/ui/primitives';
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  getTierFrameForCost,
} from './decorUiMeta';

export interface DecorShopModalProps {
  open: boolean;
  onClose: () => void;
  onPlaceInBuildMode: (decorId: DecorItemId) => void;
  onOpenSelectMode?: () => void;
}

export function DecorShopModal({
  open,
  onClose,
  onPlaceInBuildMode,
  onOpenSelectMode,
}: DecorShopModalProps) {
  const beans = useSteepStore((s) => s.beans);
  const ownedDecorIds = useSteepStore((s) => s.ownedDecorIds);
  const ownedSeatingCounts = useSteepStore((s) => s.ownedSeatingCounts);
  const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const buyDecor = useSteepStore((s) => s.buyDecor);
  const buySeating = useSteepStore((s) => s.buySeating);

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

  const placedCountByItem = new Map<DecorItemId, number>();
  for (const entry of placedGridDecor) {
    placedCountByItem.set(
      entry.decorId,
      (placedCountByItem.get(entry.decorId) ?? 0) + 1
    );
  }
  for (const decorId of Object.values(placedDecor)) {
    if (!decorId) continue;
    placedCountByItem.set(
      decorId,
      (placedCountByItem.get(decorId) ?? 0) + 1
    );
  }

  const totalOwnedSeats = 1 + countOwnedSeatingTotal(ownedSeatingCounts);
  const seatCapReached = totalOwnedSeats >= MAX_CUSTOMER_SEATS;

  const filteredItems =
    categoryFilter === 'all'
      ? DECOR_CATALOG
      : DECOR_CATALOG.filter((item) => item.category === categoryFilter);

  const selectedItem: DecorItem | null = selectedItemId
    ? (getDecorById(selectedItemId) ?? null)
    : null;
  const selectedIsSeating = selectedItem
    ? isSeatingDecorId(selectedItem.id)
    : false;
  const selectedOwnedCount =
    selectedItem && selectedIsSeating
      ? (ownedSeatingCounts[selectedItem.id as SeatingDecorItemId] ?? 0)
      : 0;
  const selectedPlacedCount = selectedItem
    ? (placedCountByItem.get(selectedItem.id) ?? 0)
    : 0;
  const selectedOwned = selectedItem
    ? selectedIsSeating
      ? selectedOwnedCount > 0
      : ownedDecorIds.includes(selectedItem.id)
    : false;
  const selectedPlaced = selectedPlacedCount > 0;
  const selectedCanAfford = selectedItem ? beans >= selectedItem.cost : false;

  const handleBuyOnly = (decorId: DecorItemId, name: string) => {
    const ok = buyDecor(decorId);
    if (ok) {
      playCoinGain(soundEnabled);
      setShopNotice(`Tucked ${name} into your Hotel Decor inventory!`);
      setSelectedItemId(null);
    }
  };

  const handleBuyAndPlace = (decorId: DecorItemId) => {
    const ok = buyDecor(decorId);
    if (ok) {
      playCoinGain(soundEnabled);
      setSelectedItemId(null);
      onPlaceInBuildMode(decorId);
    }
  };

  const handleBuySeatingOnly = (decorId: SeatingDecorItemId, name: string) => {
    const res = buySeating(decorId);
    if (res.ok) {
      playCoinGain(soundEnabled);
      setShopNotice(
        `Added ${name} to inventory (${res.ownedCount} owned · ${res.totalOwnedSeats}/${MAX_CUSTOMER_SEATS} seats)!`
      );
      setSelectedItemId(null);
    } else if (res.reason) {
      playTapSound(soundEnabled);
      setShopNotice(res.reason);
    }
  };

  const handleBuySeatingAndPlace = (decorId: SeatingDecorItemId) => {
    const res = buySeating(decorId);
    if (res.ok) {
      playCoinGain(soundEnabled);
      setSelectedItemId(null);
      onPlaceInBuildMode(decorId);
    } else if (res.reason) {
      playTapSound(soundEnabled);
      setShopNotice(res.reason);
    }
  };

  const dialogueChoices: AcDialogueChoice[] = selectedItem
    ? selectedIsSeating
      ? [
          ...(seatCapReached
            ? [
                {
                  id: 'max-seats',
                  label: 'Max 16 Seats Reached',
                  badge: 'Cap',
                  accent: 'terracotta' as const,
                  disabled: true,
                  onSelect: () => {},
                },
              ]
            : [
                {
                  id: 'buy-place-seating',
                  label:
                    selectedOwnedCount > 0
                      ? `Buy Another & Place! (${selectedItem.cost})`
                      : `Buy & Place! (${selectedItem.cost})`,
                  badge: selectedCanAfford ? 'Terrace' : 'Need Beans',
                  accent: 'sage' as const,
                  disabled: !selectedCanAfford,
                  icon: <BeanIcon size={18} />,
                  onSelect: () =>
                    handleBuySeatingAndPlace(
                      selectedItem.id as SeatingDecorItemId
                    ),
                },
                {
                  id: 'buy-inv-seating',
                  label: 'Buy for Inventory',
                  accent: 'honey' as const,
                  disabled: !selectedCanAfford,
                  onSelect: () =>
                    handleBuySeatingOnly(
                      selectedItem.id as SeatingDecorItemId,
                      selectedItem.name
                    ),
                },
              ]),
          ...(selectedOwnedCount > selectedPlacedCount
            ? [
                {
                  id: 'place-owned-seating',
                  label: `Place Owned (${selectedOwnedCount - selectedPlacedCount} left)`,
                  accent: 'sage' as const,
                  icon: <Hammer className="h-4 w-4 text-[#285433]" />,
                  onSelect: () => {
                    playTapSound(soundEnabled);
                    setSelectedItemId(null);
                    onPlaceInBuildMode(selectedItem.id);
                  },
                },
              ]
            : []),
          ...(selectedPlacedCount > 0
            ? [
                {
                  id: 'move-on-terrace',
                  label: 'Move on Terrace!',
                  accent: 'honey' as const,
                  icon: <MousePointer2 className="h-4 w-4 text-[#5C3D12]" />,
                  onSelect: () => {
                    playTapSound(soundEnabled);
                    setSelectedItemId(null);
                    if (onOpenSelectMode) {
                      onOpenSelectMode();
                    } else {
                      onClose();
                    }
                  },
                },
              ]
            : []),
          {
            id: 'later-seating',
            label: 'Maybe later',
            accent: 'terracotta',
            onSelect: () => {
              playTapSound(soundEnabled);
              setSelectedItemId(null);
            },
          },
        ]
      : selectedOwned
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

            {/* Top Shopping Header + Seat Counter + Bell Gold Wallet Pill */}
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
                      fallback={
                        <span aria-hidden="true" className="text-2xl">
                          🐱
                        </span>
                      }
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
                  <div className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525]/60 bg-[#FCE8B8] px-2.5 py-1 text-xs font-extrabold text-[#5C3A14] tabular-nums shadow-[0_2px_0_rgba(74,53,37,0.18)]">
                    <span aria-hidden="true">🪑</span>
                    <span>
                      {totalOwnedSeats} / {MAX_CUSTOMER_SEATS} Seats
                    </span>
                  </div>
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
                    [
                      'all',
                      'seating',
                      'hanging',
                      'tabletop',
                      'ground',
                      'arch',
                    ] as const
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
                  const isSeating = isSeatingDecorId(item.id);
                  const ownedCount = isSeating
                    ? (ownedSeatingCounts[item.id as SeatingDecorItemId] ?? 0)
                    : 0;
                  const placedCount = placedCountByItem.get(item.id) ?? 0;
                  const isOwned = isSeating
                    ? ownedCount > 0
                    : ownedDecorIds.includes(item.id);
                  const isPlaced = placedCount > 0;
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
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t-2 border-dashed border-[#4A3525]/20 pt-2">
                        {isSeating ? (
                          <div className="flex flex-wrap items-center gap-1">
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
                            {ownedCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525]/40 bg-[#DCF0E0] px-2 py-0.5 text-[10px] font-extrabold text-[#245130]">
                                Owned ×{ownedCount}
                              </span>
                            )}
                            {placedCount > 0 && (
                              <span className="rounded-full border border-[#4A3525]/35 bg-[#FCE8B8] px-2 py-0.5 text-[10px] font-extrabold text-[#5C3A14]">
                                {placedCount} placed
                              </span>
                            )}
                          </div>
                        ) : isOwned ? (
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
                          {isSeating
                            ? seatCapReached
                              ? 'Manage ▸'
                              : ownedCount > 0
                                ? 'Buy / Place ▸'
                                : 'Inspect ▸'
                            : isOwned
                              ? 'Move / Place ▸'
                              : 'Inspect ▸'}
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
                        {selectedIsSeating ? (
                          seatCapReached ? (
                            <p>
                              Your Open Terrace already holds all{' '}
                              <strong>{MAX_CUSTOMER_SEATS} seats</strong> (1
                              indoor lobby + 15 outdoor)! You can still place or
                              rearrange your{' '}
                              <strong className="text-[#D47452]">
                                {selectedItem.emoji} {selectedItem.name}
                              </strong>
                              .
                            </p>
                          ) : selectedCanAfford ? (
                            <p>
                              <strong className="text-[#D47452]">
                                {selectedItem.emoji} {selectedItem.name}
                              </strong>{' '}
                              adds a cozy guest seat for{' '}
                              <strong className="text-[#4A3525]">
                                {selectedItem.cost} Beans
                              </strong>
                              {selectedOwnedCount > 0
                                ? ` (you own ×${selectedOwnedCount}, ${selectedPlacedCount} placed)`
                                : ''}
                              ! Want another?
                            </p>
                          ) : (
                            <p>
                              <strong className="text-[#D47452]">
                                {selectedItem.emoji} {selectedItem.name}
                              </strong>{' '}
                              is <strong>{selectedItem.cost} Beans</strong>, and
                              you have <strong>{beans} Beans</strong> right now.
                              Serve a warm cup and come right back!
                            </p>
                          )
                        ) : selectedOwned ? (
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
                        🐱 “Purr-use the shelves! Tap any decor item to talk
                        with me.”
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
