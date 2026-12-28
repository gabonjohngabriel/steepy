import { useMemo } from 'react';
import {
  getDrinkBaseMeta,
  getDrinkModifierMeta,
  getRecipeById,
  type CafeFlowGuest,
  type CarryingCupState,
} from '@/features/cafe';
import { playTapSound } from '@/shared/utils/sound';
import { DrinkCupSvg } from '@/shared/ui/icons';
import { getWingCafeUpgrades } from '../engine';
import type { KitchenState } from '../types/kitchen.types';

export interface KitchenHandsPanelProps {
  kitchen: KitchenState;
  activeGuests?: readonly CafeFlowGuest[];
  soundEnabled: boolean;
  slotsPerFloor?: number;
  visible?: boolean;
  carryingCup?: CarryingCupState | null;
  onDeliverCarrying?: (guestId: string) => void;
  onOpenPantryModal?: () => void;
  onOpenGarnishModal?: () => void;
  onClearTrash: () => void;
  onTogglePrepSlot: () => void;
  onInteractKettle?: (kettleIndex: number) => void;
  onWalkToStation?: (
    stationId: 'pantry' | 'garnish_counter' | 'dish_sink' | 'trash_bin'
  ) => void;
}

/**
 * Compact single-row horizontal Kitchen Hands HUD positioned directly below
 * the top-center Health Hub / Café Lobby / Hotel Tower view switcher.
 */
export function KitchenHandsPanel({
  kitchen,
  soundEnabled,
  slotsPerFloor,
  visible = true,
  carryingCup = null,
  onDeliverCarrying,
  onOpenPantryModal,
  onOpenGarnishModal,
  onClearTrash,
  onTogglePrepSlot,
  onInteractKettle,
  onWalkToStation,
}: KitchenHandsPanelProps) {
  const resolvedSlots = slotsPerFloor ?? Math.max(3, kitchen.kettles.length);
  const wingUpgrades = useMemo(
    () => getWingCafeUpgrades(resolvedSlots),
    [resolvedSlots]
  );

  if (!visible) return null;

  const held = kitchen.held;
  const prepItem = kitchen.prepCounter.item;
  const canUsePrepSlot =
    prepItem !== null || held?.kind === 'cup' || held?.kind === 'raw_base';

  return (
    <div
      className="pointer-events-auto inline-flex max-w-[94vw] flex-nowrap items-center justify-start gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:justify-center sm:gap-1.5"
      aria-label="Hands-on kitchen controls"
    >
      {/* Unified In Hands Pill */}
      {carryingCup ? (
        <div
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border-2 border-[#C88A1E] bg-[#FFF4C2]/96 pr-1 pl-2 shadow-[0_0_12px_rgba(246,196,83,0.45),0_2px_0_rgba(74,53,37,0.28)] sm:pl-2.5"
          aria-live="polite"
          aria-label={`Carrying ${carryingCup.recipeName} for ${carryingCup.guestName}`}
        >
          <DrinkCupSvg
            base={getRecipeById(carryingCup.recipeId)?.base ?? 'chamomile'}
            size={18}
            className="shrink-0"
          />
          <span className="max-w-[110px] truncate text-[11px] font-black text-[#4A3525] sm:max-w-[140px]">
            {carryingCup.recipeName}
          </span>
          <span className="text-[10px] font-extrabold whitespace-nowrap text-[#9C5623]">
            → Deliver to {carryingCup.guestName}
          </span>
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onDeliverCarrying?.(carryingCup.guestId);
            }}
            className="ac-pill-btn h-6 shrink-0 cursor-pointer bg-[#6FB07B] px-2 text-[10px] font-black text-[#FFFBF0] hover:bg-[#7BC088] sm:px-2.5"
          >
            Deliver
          </button>
        </div>
      ) : (
        <div
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border-2 border-[#4A3525] bg-[#FFFBF0]/96 pr-1 pl-2 shadow-[0_2px_0_rgba(74,53,37,0.28)] sm:pl-2.5 [@media(pointer:coarse)]:h-11"
          aria-live="polite"
        >
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              if (held === null) {
                if (onOpenPantryModal) {
                  onOpenPantryModal();
                } else {
                  onWalkToStation?.('pantry');
                }
              } else if (held.kind === 'dirty_mug') {
                onWalkToStation?.('dish_sink');
              } else if (held.kind === 'cup') {
                onWalkToStation?.('garnish_counter');
              } else {
                const emptyIdx = kitchen.kettles.findIndex(
                  (k) => k.status === 'empty'
                );
                if (emptyIdx >= 0 && onInteractKettle) {
                  onInteractKettle(emptyIdx);
                }
              }
            }}
            className={`inline-flex min-w-0 items-center gap-1.5 pr-1 text-left transition-transform [@media(pointer:coarse)]:min-h-[44px] ${
              onOpenPantryModal || onWalkToStation || onInteractKettle
                ? 'cursor-pointer hover:-translate-y-0.5 active:translate-y-[1px]'
                : 'cursor-default'
            }`}
            title={
              held === null
                ? 'Click to open Pantry Base Station'
                : held.kind === 'dirty_mug'
                  ? 'Click to walk to Dish Sink'
                  : held.kind === 'cup'
                    ? 'Click to walk to Garnish Counter'
                    : 'Click to walk to an empty kettle'
            }
          >
            {held === null ? (
              <>
                <span aria-hidden="true" className="text-sm leading-none">
                  🙌
                </span>
                <span className="text-[11px] font-black whitespace-nowrap text-[#4A3525]">
                  Hands Empty
                </span>
                <span className="rounded-full bg-[#EDE2CE] px-1.5 py-0.5 text-[9px] leading-none font-bold whitespace-nowrap text-[#7D6452]">
                  1. Pantry
                </span>
              </>
            ) : held.kind === 'raw_base' ? (
              (() => {
                const baseMeta = getDrinkBaseMeta(held.base);
                return (
                  <>
                    <span aria-hidden="true" className="text-sm leading-none">
                      {baseMeta.emoji}
                    </span>
                    <span className="text-[11px] font-black whitespace-nowrap text-[#4A3525]">
                      {baseMeta.label} Leaves
                    </span>
                    <span className="rounded-full bg-[#FFF1D6] px-1.5 py-0.5 text-[9px] leading-none font-bold whitespace-nowrap text-[#B5651D]">
                      2. Load Kettle
                    </span>
                  </>
                );
              })()
            ) : held.kind === 'cup' ? (
              (() => {
                const baseMeta = getDrinkBaseMeta(held.base);
                const steepBadge =
                  held.steepStatus === 'perfect'
                    ? {
                        text: 'Perfect!',
                        cls: 'bg-[#FFF1B8] text-[#4A3525]',
                      }
                    : held.steepStatus === 'oversteeped'
                      ? {
                          text: 'Over',
                          cls: 'bg-[#FBD9B8] text-[#7D3C17]',
                        }
                      : {
                          text: 'Brew',
                          cls: 'bg-[#DCEFE0] text-[#2F5E39]',
                        };
                return (
                  <>
                    <DrinkCupSvg
                      base={held.base}
                      size={18}
                      className="shrink-0"
                    />
                    <span className="text-[11px] font-black whitespace-nowrap text-[#4A3525]">
                      {baseMeta.label} Cup
                    </span>
                    <span
                      className={`shrink-0 rounded-full border border-[#4A3525]/55 px-1.5 py-0.5 text-[8.5px] leading-none font-black ${steepBadge.cls}`}
                    >
                      {steepBadge.text}
                    </span>
                    {held.modifiers.length > 0 && (
                      <span className="text-[10px] leading-none">
                        {held.modifiers
                          .map((m) => getDrinkModifierMeta(m).emoji)
                          .join('')}
                      </span>
                    )}
                  </>
                );
              })()
            ) : (
              <>
                <span aria-hidden="true" className="text-sm leading-none">
                  🧼
                </span>
                <span className="text-[11px] font-black whitespace-nowrap text-[#4A3525]">
                  Dirty Mug
                </span>
                <span className="rounded-full bg-[#E3EEFA] px-1.5 py-0.5 text-[9px] leading-none font-bold whitespace-nowrap text-[#5B6FA8]">
                  → Rinse at Sink
                </span>
              </>
            )}
          </button>

          {held?.kind === 'cup' && onOpenGarnishModal && (
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onOpenGarnishModal();
              }}
              className="ac-pill-btn h-6 shrink-0 cursor-pointer bg-[#F6C453] px-2.5 text-[10px] font-black text-[#4A3525] hover:bg-[#FAD06C]"
            >
              Garnish
            </button>
          )}
        </div>
      )}

      {/* Inline Micro-Actions */}
      {canUsePrepSlot && (
        <button
          type="button"
          onClick={() => {
            playTapSound(soundEnabled);
            onTogglePrepSlot();
          }}
          className="ac-pill-btn h-7 shrink-0 cursor-pointer bg-[#FFF1B8] px-2 text-[10px] font-black whitespace-nowrap text-[#4A3525] sm:px-2.5"
          title="Set down, pick up, or swap on the Prep Counter"
        >
          {prepItem ? 'Swap Prep' : 'Prep'}
        </button>
      )}

      {held !== null && (
        <button
          type="button"
          onClick={() => {
            playTapSound(soundEnabled);
            onClearTrash();
          }}
          className="ac-pill-btn h-7 shrink-0 cursor-pointer bg-[#F9E0D6] px-2 text-[10px] font-black whitespace-nowrap text-[#7D3C17] sm:px-2.5"
          title="Discard held item cleanly (no Bean penalty)"
        >
          Toss
        </button>
      )}

      {kitchen.sink.dirtyCount > 0 && (
        <div
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border-2 border-[#4A3525] bg-[#E3EEFA] px-2 text-[10px] font-black whitespace-nowrap text-[#2D4A6B] sm:px-2.5"
          title="Sink rinsing dishes for +2 Beans each"
        >
          <span aria-hidden="true">🫧</span>
          <span>Sink {kitchen.sink.dirtyCount}</span>
          <div className="h-1.5 w-8 overflow-hidden rounded-full border border-[#4A3525]/40 bg-white">
            <div
              className="h-full bg-[#5B8EC9] transition-all duration-150"
              style={{
                width: `${Math.round(kitchen.sink.washProgress01 * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {wingUpgrades.perkLabel && (
        <span
          className="sr-only sm:not-sr-only sm:inline-flex sm:h-7 sm:shrink-0 sm:items-center sm:rounded-full sm:border-[1.8px] sm:border-[#4A3525]/70 sm:bg-[#FFF1B8] sm:px-2.5 sm:text-[10px] sm:font-black sm:whitespace-nowrap sm:text-[#4A3525] sm:shadow-[0_1px_0_rgba(74,53,37,0.2)] [@media(max-height:500px)]:hidden"
          aria-label="Wing cafe perk"
          title={`Brew speed ${Math.round(wingUpgrades.brewSpeedMultiplier * 100)}% · Tips ${Math.round(wingUpgrades.tipMultiplier * 100)}%`}
        >
          {wingUpgrades.perkLabel}
        </span>
      )}
    </div>
  );
}
