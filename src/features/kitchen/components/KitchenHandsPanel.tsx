import { useEffect, useMemo } from 'react';
import {
  DRINK_BASES,
  DRINK_MODIFIERS,
  getDrinkBaseMeta,
  getDrinkModifierMeta,
  getRecipeById,
  type CafeFlowGuest,
  type CarryingCupState,
  type DrinkModifierId,
} from '@/features/cafe';
import { playTapSound } from '@/shared/utils/sound';
import type { DrinkBaseId } from '@/shared/types';
import { DrinkCupSvg } from '@/shared/ui/icons';
import { getWingCafeUpgrades } from '../engine';
import type { KitchenState } from '../types/kitchen.types';

export interface KitchenHandsPanelProps {
  kitchen: KitchenState;
  activeGuests: readonly CafeFlowGuest[];
  nearestStation: string | null;
  soundEnabled: boolean;
  slotsPerFloor?: number;
  visible?: boolean;
  forceShowPantry?: boolean;
  carryingCup?: CarryingCupState | null;
  onDeliverCarrying?: (guestId: string) => void;
  onOpenGarnishModal?: () => void;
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

export function KitchenHandsPanel({
  kitchen,
  activeGuests,
  nearestStation,
  soundEnabled,
  slotsPerFloor,
  visible = true,
  forceShowPantry = false,
  carryingCup = null,
  onDeliverCarrying,
  onOpenGarnishModal,
  onPickBase,
  onToggleGarnish,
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
  const showMicroRow =
    canUsePrepSlot ||
    held !== null ||
    kitchen.sink.dirtyCount > 0 ||
    Boolean(wingUpgrades.perkLabel);

  return (
    <div
      className="pointer-events-auto flex w-[236px] flex-col gap-1.5"
      aria-label="Hands-on kitchen controls"
    >
      {/* Unified In Hands Card */}
      {carryingCup ? (
        <div
          className="flex w-full items-center gap-2 rounded-2xl border-2 border-[#C88A1E] bg-[#FFF4C2] px-2.5 py-2 shadow-[0_0_12px_rgba(246,196,83,0.45),0_2px_0_rgba(74,53,37,0.28)]"
          aria-live="polite"
          aria-label={`Carrying ${carryingCup.recipeName} for ${carryingCup.guestName}`}
        >
          <DrinkCupSvg
            base={getRecipeById(carryingCup.recipeId)?.base ?? 'chamomile'}
            size={24}
            className="shrink-0"
          />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[11px] font-black text-[#4A3525]">
              {carryingCup.recipeName}
            </div>
            <div className="truncate text-[9.5px] font-extrabold text-[#9C5623]">
              → Deliver to {carryingCup.guestName}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onDeliverCarrying?.(carryingCup.guestId);
            }}
            className="ac-pill-btn shrink-0 cursor-pointer bg-[#6FB07B] px-2.5 py-1 text-[10px] font-black text-[#FFFBF0] hover:bg-[#7BC088]"
          >
            Deliver
          </button>
        </div>
      ) : (
        <div
          className="flex w-full items-center gap-1.5 rounded-2xl border-2 border-[#4A3525] bg-[#FFFBF0]/96 px-2.5 py-1.5 shadow-[0_2px_0_rgba(74,53,37,0.28)]"
          aria-live="polite"
        >
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              if (held === null) {
                onWalkToStation?.('pantry');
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
            className={`flex min-w-0 flex-1 items-center gap-2 text-left transition-transform ${
              onWalkToStation || onInteractKettle
                ? 'cursor-pointer hover:-translate-y-0.5 active:translate-y-[1px]'
                : 'cursor-default'
            }`}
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
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-[11px] font-black text-[#4A3525]">
                    Hands Empty
                  </div>
                  <div className="truncate text-[9.5px] font-bold text-[#7D6452]">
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
                    <div className="min-w-0 leading-tight">
                      <div className="truncate text-[11px] font-black text-[#4A3525]">
                        {baseMeta.label} Leaves
                      </div>
                      <div className="truncate text-[9.5px] font-bold text-[#B5651D]">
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
                    <DrinkCupSvg
                      base={held.base}
                      size={22}
                      className="shrink-0"
                    />
                    <div className="min-w-0 leading-tight">
                      <div className="flex items-center gap-1">
                        <span className="truncate text-[11px] font-black text-[#4A3525]">
                          {baseMeta.label} Cup
                        </span>
                        <span
                          className={`shrink-0 rounded-full border border-[#4A3525]/55 px-1.5 py-0.5 text-[8px] leading-none font-black ${steepBadge.cls}`}
                        >
                          {steepBadge.text}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 truncate text-[9.5px] font-bold text-[#5E4738]">
                        {held.modifiers.length > 0 && (
                          <span>
                            {held.modifiers
                              .map((m) => getDrinkModifierMeta(m).emoji)
                              .join(' ')}
                          </span>
                        )}
                        <span className="truncate text-[#2F7D46]">
                          3. Garnish or Serve
                        </span>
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
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-[11px] font-black text-[#4A3525]">
                    Dirty Mug
                  </div>
                  <div className="truncate text-[9.5px] font-bold text-[#5B6FA8]">
                    → Rinse at Sink
                  </div>
                </div>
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
              className="ac-pill-btn shrink-0 cursor-pointer bg-[#F6C453] px-2.5 py-1 text-[10px] font-black text-[#4A3525] hover:bg-[#FAD06C]"
            >
              Garnish
            </button>
          )}
        </div>
      )}

      {/* Contextual Micro-Row (only renders when at least one item applies) */}
      {showMicroRow && (
        <div className="flex flex-wrap items-center gap-1">
          {canUsePrepSlot && (
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onTogglePrepSlot();
              }}
              className="ac-pill-btn cursor-pointer bg-[#FFF1B8] px-2 py-0.5 text-[9.5px] font-black text-[#4A3525]"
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
              className="ac-pill-btn cursor-pointer bg-[#F9E0D6] px-2 py-0.5 text-[9.5px] font-black text-[#7D3C17]"
              title="Discard held item cleanly (no Bean penalty)"
            >
              Toss
            </button>
          )}
          {kitchen.sink.dirtyCount > 0 && (
            <div
              className="flex items-center gap-1 rounded-full border-2 border-[#4A3525] bg-[#E3EEFA] px-2 py-0.5 text-[9.5px] font-black text-[#2D4A6B]"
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
              className="inline-flex items-center rounded-full border-[1.8px] border-[#4A3525]/70 bg-[#FFF1B8] px-2 py-0.5 text-[9.5px] font-black whitespace-nowrap text-[#4A3525] shadow-[0_1px_0_rgba(74,53,37,0.2)]"
              aria-label="Wing cafe perk"
              title={`Brew speed ${Math.round(wingUpgrades.brewSpeedMultiplier * 100)}% · Tips ${Math.round(wingUpgrades.tipMultiplier * 100)}%`}
            >
              {wingUpgrades.perkLabel}
            </span>
          )}
        </div>
      )}

      {/* Inline Contextual Pantry Base Drawer (keys 1–6) */}
      {showPantryPicker && (
        <div
          className="ac-card flex w-full flex-col gap-1.5 bg-[#FFFBF0]/98 p-2"
          aria-label="Pantry base picker"
        >
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[9.5px] font-black tracking-wide text-[#7D6452] uppercase">
              Pantry Base
            </span>
            <span className="text-[9px] font-bold text-[#7D6452]">
              Keys 1–6
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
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
                  className={`relative inline-flex cursor-pointer items-center gap-1 rounded-full border-[1.8px] border-[#4A3525] px-2 py-0.5 text-[10px] font-extrabold text-[#4A3525] shadow-[0_1.5px_0_rgba(74,53,37,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-[1px] ${
                    isSelected
                      ? 'bg-[#FFE79A]'
                      : isNeeded
                        ? 'bg-[#FFF7D6] ring-2 ring-[#F6C453] ring-offset-1'
                        : 'bg-[#FFFDF7]'
                  }`}
                >
                  {shortcutKey !== null && (
                    <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#4A3525]/60 bg-[#EDE2CE] text-[8.5px] font-black text-[#4A3525]">
                      {shortcutKey}
                    </span>
                  )}
                  <span aria-hidden="true">{base.emoji}</span>
                  <span>{base.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Inline Contextual Garnish Toppings Drawer (keys 1–6) */}
      {showGarnishBar && activeCup && (
        <div
          className="ac-card flex w-full flex-col gap-1.5 bg-[#FFFBF0]/98 p-2"
          aria-label="Garnish counter toppings"
        >
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[9.5px] font-black tracking-wide text-[#7D6452] uppercase">
              Garnish ({activeCup.modifiers.length}/3)
            </span>
            <span className="text-[9px] font-bold text-[#7D6452]">
              Keys 1–6
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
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
                  className={`relative inline-flex cursor-pointer items-center gap-1 rounded-full border-[1.8px] border-[#4A3525] px-2 py-0.5 text-[10px] font-extrabold text-[#4A3525] shadow-[0_1.5px_0_rgba(74,53,37,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-[1px] ${
                    isActive ? 'bg-[#D6F0DA]' : 'bg-[#FFFDF7]'
                  }`}
                >
                  {shortcutKey !== null && (
                    <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#4A3525]/60 bg-[#EDE2CE] text-[8.5px] font-black text-[#4A3525]">
                      {shortcutKey}
                    </span>
                  )}
                  <span aria-hidden="true">{mod.emoji}</span>
                  <span>{mod.label}</span>
                  {isActive && (
                    <span
                      className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#2F5E39] bg-[#6FB07B] text-[8.5px] font-black text-[#FFFBF0]"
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
        </div>
      )}
    </div>
  );
}
