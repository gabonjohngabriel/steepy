import { useEffect, useMemo } from 'react';
import type { CafeFlowGuest } from '@/features/cafe';
import {
  KETTLE_OVERSTEEP_SEC,
  getWingCafeUpgrades,
} from '../engine';
import {
  DRINK_BASES,
  DRINK_MODIFIERS,
  getDrinkBaseMeta,
  getDrinkModifierMeta,
  getRecipeById,
} from '@/features/cafe';
import { playTapSound } from '@/shared/utils/sound';
import type { KitchenState } from '../types/kitchen.types';
import type  { CarryingCupState } from '@/features/cafe';
import type  { DrinkBaseId } from '@/shared/types';
import type  { DrinkModifierId } from '@/features/cafe';
import { DrinkCupSvg } from '@/shared/ui/icons';

export interface KitchenHudOverlayProps {
  kitchen: KitchenState;
  activeGuests: readonly CafeFlowGuest[];
  nearestStation: string | null;
  soundEnabled: boolean;
  slotsPerFloor?: number;
  visible?: boolean;
  forceShowPantry?: boolean;
  carryingCup?: CarryingCupState | null;
  onDeliverCarrying?: (guestId: string) => void;
  onPickBase: (base: DrinkBaseId) => void;
  onToggleGarnish: (modifier: DrinkModifierId) => void;
  onClearTrash: () => void;
  onTogglePrepSlot: () => void;
  onInteractKettle?: (kettleIndex: number) => void;
  onWalkToStation?: (
    stationId: 'pantry' | 'garnish_counter' | 'dish_sink' | 'trash_bin'
  ) => void;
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

export function KitchenHudOverlay({
  kitchen,
  activeGuests,
  nearestStation,
  soundEnabled,
  slotsPerFloor,
  visible = true,
  forceShowPantry = false,
  carryingCup = null,
  onDeliverCarrying,
  onPickBase,
  onToggleGarnish,
  onClearTrash,
  onTogglePrepSlot,
  onInteractKettle,
  onWalkToStation,
}: KitchenHudOverlayProps) {
  const resolvedSlots = slotsPerFloor ?? Math.max(3, kitchen.kettles.length);
  const wingUpgrades = useMemo(
    () => getWingCafeUpgrades(resolvedSlots),
    [resolvedSlots]
  );
  const { neededBases, neededModifiers } = useMemo(() => {
    const bases = new Set<DrinkBaseId>();
    const mods = new Set<DrinkModifierId>();
    for (const guest of activeGuests) {
      if (guest.phase !== 'seated_ordered') continue;
      const recipe = getRecipeById(guest.recipeId);
      if (!recipe) continue;
      bases.add(recipe.base);
      for (const mod of recipe.modifiers) {
        mods.add(mod);
      }
    }
    return { neededBases: bases, neededModifiers: mods };
  }, [activeGuests]);

  // Prioritize active-order bases/modifiers first so keys 1–6 always cover live tickets.
  const orderedBases = useMemo(() => {
    const needed = DRINK_BASES.filter((b) => neededBases.has(b.id));
    const rest = DRINK_BASES.filter((b) => !neededBases.has(b.id));
    return [...needed, ...rest];
  }, [neededBases]);

  const orderedModifiers = useMemo(() => {
    const needed = DRINK_MODIFIERS.filter((m) => neededModifiers.has(m.id));
    const rest = DRINK_MODIFIERS.filter((m) => !neededModifiers.has(m.id));
    return [...needed, ...rest];
  }, [neededModifiers]);

  const activeCup =
    kitchen.held?.kind === 'cup'
      ? kitchen.held
      : kitchen.prepCounter.item?.kind === 'cup'
        ? kitchen.prepCounter.item
        : null;

  const showPantryPicker =
    visible && (nearestStation === 'pantry' || forceShowPantry);
  const showGarnishBar =
    visible && nearestStation === 'garnish_counter' && activeCup !== null;

  useEffect(() => {
    if (!showPantryPicker && !showGarnishBar) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableElement(event.target)) return;

      const idx = Number.parseInt(event.key, 10) - 1;
      if (Number.isNaN(idx) || idx < 0 || idx > 5) return;

      if (showPantryPicker) {
        const chosenBase = orderedBases[idx];
        if (!chosenBase) return;
        event.preventDefault();
        playTapSound(soundEnabled);
        onPickBase(chosenBase.id);
      } else if (showGarnishBar) {
        const chosenMod = orderedModifiers[idx];
        if (!chosenMod) return;
        event.preventDefault();
        playTapSound(soundEnabled);
        onToggleGarnish(chosenMod.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showPantryPicker,
    showGarnishBar,
    orderedBases,
    orderedModifiers,
    soundEnabled,
    onPickBase,
    onToggleGarnish,
  ]);

  if (!visible) return null;

  const held = kitchen.held;
  const prepItem = kitchen.prepCounter.item;
  const canUsePrepSlot =
    prepItem !== null || held?.kind === 'cup' || held?.kind === 'raw_base';

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex flex-col items-center gap-2 px-3"
      aria-label="Hands-on kitchen controls"
    >
      {/* Contextual 1-tap Base Picker when standing at Pantry */}
      {showPantryPicker && (
        <div
          className="pointer-events-auto ac-card flex max-w-[680px] flex-wrap items-center justify-center gap-1.5 px-3 py-2"
          aria-label="Pantry base picker"
        >
          <span className="mr-1 text-[10px] font-black uppercase tracking-wide text-[#7D6452]">
            Pantry Base
          </span>
          {orderedBases.map((base, index) => {
            const isNeeded = neededBases.has(base.id);
            const isSelected =
              held?.kind === 'raw_base' && held.base === base.id;
            const shortcutKey = index < 6 ? index + 1 : null;
            return (
              <button
                key={base.id}
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onPickBase(base.id);
                }}
                className={`relative inline-flex cursor-pointer items-center gap-1 rounded-full border-2 border-[#4A3525] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525] shadow-[0_2px_0_rgba(74,53,37,0.28)] transition-transform hover:-translate-y-0.5 active:translate-y-[1px] ${
                  isSelected
                    ? 'bg-[#FFE79A]'
                    : isNeeded
                      ? 'bg-[#FFF7D6] ring-2 ring-[#F6C453] ring-offset-1'
                      : 'bg-[#FFFDF7]'
                }`}
              >
                {shortcutKey !== null && (
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#4A3525]/60 bg-[#EDE2CE] text-[9px] font-black text-[#4A3525]">
                    {shortcutKey}
                  </span>
                )}
                <span aria-hidden="true">{base.emoji}</span>
                <span>{base.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Contextual 1-tap Garnish Bar when standing at Garnish Counter with a cup */}
      {showGarnishBar && activeCup && (
        <div
          className="pointer-events-auto ac-card flex max-w-[680px] flex-wrap items-center justify-center gap-1.5 px-3 py-2"
          aria-label="Garnish counter toppings"
        >
          <span className="mr-1 text-[10px] font-black uppercase tracking-wide text-[#7D6452]">
            Garnish ({activeCup.modifiers.length}/3)
          </span>
          {orderedModifiers.map((mod, index) => {
            const isNeeded = neededModifiers.has(mod.id);
            const isActive = activeCup.modifiers.includes(mod.id);
            const shortcutKey = index < 6 ? index + 1 : null;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onToggleGarnish(mod.id);
                }}
                className={`relative inline-flex cursor-pointer items-center gap-1 rounded-full border-2 border-[#4A3525] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525] shadow-[0_2px_0_rgba(74,53,37,0.28)] transition-transform hover:-translate-y-0.5 active:translate-y-[1px] ${
                  isActive ? 'bg-[#D6F0DA]' : 'bg-[#FFFDF7]'
                }`}
              >
                {shortcutKey !== null && (
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#4A3525]/60 bg-[#EDE2CE] text-[9px] font-black text-[#4A3525]">
                    {shortcutKey}
                  </span>
                )}
                <span aria-hidden="true">{mod.emoji}</span>
                <span>{mod.label}</span>
                {isActive && (
                  <span
                    className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#2F5E39] bg-[#6FB07B] text-[9px] font-black text-[#FFFBF0]"
                    title="Applied to cup"
                  >
                    ✓
                  </span>
                )}
                {!isActive && isNeeded && (
                  <span
                    className="h-2 w-2 rounded-full border border-[#4A3525] bg-[#6FB07B]"
                    title="Needed for an active ticket"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Main compact dock: Unified Held/Carrying Card + K1–K5 Kettle Strip + Wing Perk + Quick Actions */}
      <div className="pointer-events-auto ac-card flex max-w-[96vw] flex-wrap items-center justify-center gap-3 rounded-3xl px-3.5 py-2.5">
        {/* Left Unified Held / Carrying Card */}
        {carryingCup ? (
          <div
            className="flex min-w-[220px] items-center gap-2.5 rounded-2xl border-2 border-[#C88A1E] bg-[#FFF4C2] px-3 py-1.5 shadow-[0_0_14px_rgba(246,196,83,0.45),inset_0_1px_0_rgba(255,255,255,0.9)]"
            aria-live="polite"
            aria-label={`Carrying ${carryingCup.recipeName} for ${carryingCup.guestName}`}
          >
            <DrinkCupSvg
              base={getRecipeById(carryingCup.recipeId)?.base ?? 'chamomile'}
              size={26}
              className="shrink-0"
            />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-[11.5px] font-black text-[#4A3525]">
                {carryingCup.recipeName}
              </div>
              <div className="truncate text-[10px] font-extrabold text-[#9C5623]">
                → Deliver to {carryingCup.guestName}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onDeliverCarrying?.(carryingCup.guestId);
              }}
              className="ac-pill-btn shrink-0 cursor-pointer bg-[#6FB07B] px-3 py-1 text-[10.5px] font-black text-[#FFFBF0] hover:bg-[#7BC088]"
            >
              Deliver
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (!onWalkToStation) return;
              playTapSound(soundEnabled);
              if (held === null) {
                onWalkToStation('pantry');
              } else if (held.kind === 'dirty_mug') {
                onWalkToStation('dish_sink');
              } else if (held.kind === 'cup') {
                onWalkToStation('garnish_counter');
              } else {
                const emptyIdx = kitchen.kettles.findIndex(
                  (k) => k.status === 'empty'
                );
                if (emptyIdx >= 0 && onInteractKettle) {
                  onInteractKettle(emptyIdx);
                }
              }
            }}
            className={`flex min-w-[192px] items-center gap-2.5 rounded-2xl border-2 border-[#4A3525] bg-[#FFFBF0] px-3 py-1.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-transform ${
              onWalkToStation
                ? 'cursor-pointer hover:-translate-y-0.5 active:translate-y-[1px]'
                : 'cursor-default'
            }`}
            aria-live="polite"
            title={
              held === null
                ? 'Click to walk to Pantry'
                : held.kind === 'dirty_mug'
                  ? 'Click to walk to Dish Sink'
                  : held.kind === 'cup'
                    ? 'Click to walk to Garnish Counter'
                    : 'Click to walk to an empty kettle'
            }
          >
            {held === null ? (
              <>
                <span aria-hidden="true" className="text-base">
                  🙌
                </span>
                <div className="leading-tight">
                  <div className="text-[11.5px] font-black text-[#4A3525]">
                    Hands Empty
                  </div>
                  <div className="text-[10px] font-bold text-[#7D6452]">
                    1. Pantry
                  </div>
                </div>
              </>
            ) : held.kind === 'raw_base' ? (
              (() => {
                const baseMeta = getDrinkBaseMeta(held.base);
                return (
                  <>
                    <span aria-hidden="true" className="text-lg">
                      {baseMeta.emoji}
                    </span>
                    <div className="leading-tight">
                      <div className="text-[11.5px] font-black text-[#4A3525]">
                        {baseMeta.label} Leaves
                      </div>
                      <div className="text-[10px] font-bold text-[#B5651D]">
                        2. Load Kettle
                      </div>
                    </div>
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
                    <DrinkCupSvg base={held.base} size={24} className="shrink-0" />
                    <div className="leading-tight">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11.5px] font-black text-[#4A3525]">
                          {baseMeta.label} Cup
                        </span>
                        <span
                          className={`rounded-full border border-[#4A3525]/55 px-1.5 py-0.5 text-[8.5px] leading-none font-black ${steepBadge.cls}`}
                        >
                          {steepBadge.text}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[10px] font-bold text-[#5E4738]">
                        {held.modifiers.length > 0 && (
                          <span>
                            {held.modifiers
                              .map((m) => getDrinkModifierMeta(m).emoji)
                              .join(' ')}
                          </span>
                        )}
                        <span className="text-[#2F7D46]">3. Garnish or Serve</span>
                      </div>
                    </div>
                  </>
                );
              })()
            ) : (
              <>
                <span aria-hidden="true" className="text-base">
                  🧼
                </span>
                <div className="leading-tight">
                  <div className="text-[11.5px] font-black text-[#4A3525]">
                    Dirty Mug
                  </div>
                  <div className="text-[10px] font-bold text-[#5B6FA8]">
                    → Rinse at Sink
                  </div>
                </div>
              </>
            )}
          </button>
        )}

        {/* Active Kettle clickable cards (K1–K3, K4 at 4 slots, K5 at 5+ slots) */}
        <div
          className="flex items-center gap-2"
          aria-label="Kettle brew timers"
        >
          {kitchen.kettles.map((slot, index) => {
            const pct =
              slot.status === 'empty'
                ? 0
                : Math.min(
                    100,
                    Math.round((slot.elapsedSec / KETTLE_OVERSTEEP_SEC) * 100)
                  );
            const baseEmoji = slot.base
              ? getDrinkBaseMeta(slot.base).emoji
              : null;
            const statusClass =
              slot.status === 'perfect'
                ? 'animate-patience-pulse border-[#C88A1E] bg-[#FFF6CF] shadow-[0_0_14px_rgba(246,196,83,0.9)]'
                : slot.status === 'oversteeped'
                  ? 'border-[#B85A26] bg-[#FCE1C6]'
                  : slot.status === 'brewing'
                    ? 'border-[#4A3525] bg-[#FFFDF7]'
                    : 'border-[#4A3525]/35 bg-[#EFE5D2]/75';
            const fillHex =
              slot.status === 'perfect'
                ? '#F6C453'
                : slot.status === 'oversteeped'
                  ? '#D47452'
                  : '#6FB07B';
            const statusMicro =
              slot.status === 'perfect'
                ? 'Ready!'
                : slot.status === 'oversteeped'
                  ? 'Over'
                  : slot.status === 'brewing'
                    ? 'Steeping'
                    : 'Empty';
            const statusPillClass =
              slot.status === 'perfect'
                ? 'bg-[#FFE79A] text-[#7D4415] border-[#C88A1E]/60'
                : slot.status === 'oversteeped'
                  ? 'bg-[#F8C8A0] text-[#7D3115] border-[#B85A26]/50'
                  : slot.status === 'brewing'
                    ? 'bg-[#DCEFE0] text-[#245130] border-[#6FB07B]/50'
                    : 'bg-[#FFFBF0]/80 text-[#7D6452] border-[#4A3525]/20';

            return (
              <button
                key={slot.id}
                type="button"
                onClick={() => {
                  if (!onInteractKettle) return;
                  playTapSound(soundEnabled);
                  onInteractKettle(index);
                }}
                className={`flex w-[72px] flex-col gap-1 rounded-2xl border-2 px-2 py-1.5 text-left transition-transform ${
                  onInteractKettle
                    ? 'cursor-pointer hover:-translate-y-0.5 active:translate-y-[1px]'
                    : 'cursor-default'
                } ${statusClass}`}
                title={`Kettle ${index + 1}: ${statusMicro}${onInteractKettle ? ' — click to walk here' : ''}`}
              >
                <div className="flex items-center justify-between text-[10px] font-black text-[#4A3525]">
                  <span>K{index + 1}</span>
                  <span aria-hidden="true">{baseEmoji ?? '🫖'}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full border border-[#4A3525]/30 bg-[#FFFBF0]">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{ width: `${pct}%`, backgroundColor: fillHex }}
                  />
                </div>
                <span
                  className={`rounded-full border px-1 py-0.5 text-center text-[8.5px] leading-none font-black tracking-tight ${statusPillClass}`}
                >
                  {statusMicro}
                </span>
              </button>
            );
          })}
        </div>

        {/* Wing expansion café perk pill (shown at 4+ wing slots) */}
        {wingUpgrades.perkLabel && (
          <span
            className="inline-flex items-center rounded-full border-2 border-[#4A3525]/70 bg-[#FFF1B8] px-2.5 py-1 text-[10px] font-black whitespace-nowrap text-[#4A3525] shadow-[0_1px_0_rgba(74,53,37,0.2)]"
            aria-label="Wing cafe perk"
            title={`Brew speed ${Math.round(wingUpgrades.brewSpeedMultiplier * 100)}% · Tips ${Math.round(wingUpgrades.tipMultiplier * 100)}%`}
          >
            {wingUpgrades.perkLabel}
          </span>
        )}

        {/* Sink indicator when dishes are rinsing */}
        {kitchen.sink.dirtyCount > 0 && (
          <div
            className="flex items-center gap-1.5 rounded-full border-2 border-[#4A3525] bg-[#E3EEFA] px-2.5 py-1 text-[10px] font-black text-[#2D4A6B]"
            title="Sink rinsing dishes for +2 Beans each"
          >
            <span aria-hidden="true">🫧</span>
            <span>Sink {kitchen.sink.dirtyCount}</span>
            <div className="h-1.5 w-10 overflow-hidden rounded-full border border-[#4A3525]/40 bg-white">
              <div
                className="h-full bg-[#5B8EC9] transition-all duration-150"
                style={{
                  width: `${Math.round(kitchen.sink.washProgress01 * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Quick Prep Counter & Trash actions */}
        <div className="flex items-center gap-1.5">
          {canUsePrepSlot && (
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onTogglePrepSlot();
              }}
              className="ac-pill-btn cursor-pointer bg-[#FFF1B8] px-2.5 py-1 text-[10px] font-black text-[#4A3525]"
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
              className="ac-pill-btn cursor-pointer bg-[#F9E0D6] px-2.5 py-1 text-[10px] font-black text-[#7D3C17]"
              title="Discard held item cleanly (no Bean penalty)"
            >
              Toss
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
