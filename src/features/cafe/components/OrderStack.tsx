import { getVisitorInfo } from '../engine/cafeEngine';
import type { CafeFlowGuest } from '../engine/cafeFlow';
import { patienceColor, visibleOrders } from '../engine/orderStack';
import {
  DRINK_BASES,
  DRINK_MODIFIERS,
  getRecipeById,
} from '../engine/recipes';
import { playTapSound } from '@/shared/utils/sound';
import type { ShiftMode } from '../types/cafe.types';
import { DrinkCupSvg, GuestPortraitSvg } from '@/shared/ui/icons';

export interface OrderStackProps {
  guests: readonly CafeFlowGuest[];
  mode: ShiftMode;
  soundEnabled: boolean;
  comboStreak?: number;
  onClickSeatedGuest: (guestId: string) => void;
  onOpenBrewGuest: (guestId: string) => void;
  onTriggerScholarQuiz?: (guestId: string) => void;
}

const BASE_BY_ID = new Map(DRINK_BASES.map((b) => [b.id, b]));
const MOD_BY_ID = new Map(DRINK_MODIFIERS.map((m) => [m.id, m]));

export function OrderStack({
  guests,
  mode,
  soundEnabled,
  comboStreak = 0,
  onClickSeatedGuest,
  onOpenBrewGuest,
  onTriggerScholarQuiz,
}: OrderStackProps) {
  if (mode === 'idle') return null;

  const activeGuests = guests.filter(
    (g) => g.phase === 'seated_unordered' || g.phase === 'seated_ordered'
  );

  const { shown, overflow } = visibleOrders(activeGuests, 3);
  if (shown.length === 0) return null;

  const isRelax = mode === 'relax';
  const showCombo = comboStreak >= 2;

  return (
    <div
      className="pointer-events-auto flex w-full max-w-[min(220px,56vw)] flex-col gap-1 sm:max-w-[236px] sm:gap-1.5 [@media(max-height:500px)]:max-w-[min(200px,46vw)] [@media(max-height:500px)]:gap-1"
      aria-label="Active guest orders"
    >
      {showCombo && (
        <div
          className="inline-flex w-fit items-center gap-1 rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] px-2 py-px text-[10px] font-black text-[#4A3525] shadow-[0_2px_0_rgba(74,53,37,0.3)] sm:px-2.5 sm:py-0.5 sm:text-[11px]"
          aria-live="polite"
        >
          <span aria-hidden="true">🔥</span>
          <span>×{comboStreak} Combo!</span>
        </div>
      )}

      {shown.map((guest) => {
        const info = getVisitorInfo(guest.visitorId);
        const guestName = info.name.split(' ')[0];
        const isUnordered = guest.phase === 'seated_unordered';
        const recipe = isUnordered ? undefined : getRecipeById(guest.recipeId);
        const baseMeta = recipe ? BASE_BY_ID.get(recipe.base) : undefined;
        const modifierMetas = recipe
          ? recipe.modifiers
              .map((modId) => MOD_BY_ID.get(modId))
              .filter((m): m is (typeof DRINK_MODIFIERS)[number] => Boolean(m))
          : [];
        const remainingRatio =
          guest.maxSec > 0
            ? Math.max(0, Math.min(1, 1 - guest.elapsedSec / guest.maxSec))
            : 1;
        const barHex = patienceColor(remainingRatio);
        const isLowPatience = !isRelax && remainingRatio <= 0.2;
        const showScholarQuiz =
          Boolean(guest.isScholarVip) &&
          !guest.scholarQuizBonusClaimed &&
          Boolean(onTriggerScholarQuiz);

        const handleSelectTicket = () => {
          playTapSound(soundEnabled);
          if (isUnordered) {
            onClickSeatedGuest(guest.id);
          } else {
            onOpenBrewGuest(guest.id);
          }
        };

        return (
          <div
            key={guest.id}
            role="button"
            tabIndex={0}
            onClick={handleSelectTicket}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleSelectTicket();
              }
            }}
            className={`cr-ticket flex w-full cursor-pointer flex-col overflow-hidden text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-none ${
              isLowPatience ? 'animate-patience-pulse' : ''
            }`}
          >
            {/* Card body */}
            <div className="flex flex-col gap-1 px-2 py-1 sm:gap-1.5 sm:px-2.5 sm:py-1.5 [@media(max-height:500px)]:gap-0.5 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:py-1">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <GuestPortraitSvg
                  visitorId={guest.visitorId}
                  size={28}
                  className="h-6 w-6 shrink-0 sm:h-7 sm:w-7 [@media(max-height:500px)]:h-5.5 [@media(max-height:500px)]:w-5.5"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-display truncate text-xs font-bold text-[#4A3525]">
                      {guestName}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      {guest.patienceTier === 'patient' && (
                        <span
                          title="Patient woodland friend (+1 extra minute)"
                          className="inline-flex items-center rounded-full border border-[#4A3525] bg-[#FFF1B8] px-1 text-[9px] font-black text-[#4A3525]"
                        >
                          +1m
                        </span>
                      )}
                      {showScholarQuiz && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playTapSound(soundEnabled);
                            onTriggerScholarQuiz?.(guest.id);
                          }}
                          title="Optional bonus quiz for 2× Beans"
                          className="inline-flex cursor-pointer items-center gap-0.5 rounded-full border border-[#4A3525] bg-[#DCE7FF] px-1.5 py-0.5 text-[9px] font-black text-[#2D3F6B] shadow-[0_1.5px_0_#4A3525] transition-transform hover:scale-105 active:translate-y-[1px]"
                        >
                          <span aria-hidden="true">🎓</span>
                          <span>Quiz ×2</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isUnordered ? (
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] font-extrabold text-[#B5651D]">
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#F6C453] text-[9px] font-black text-[#4A3525]">
                        ?
                      </span>
                      <span className="truncate">Take Order</span>
                    </div>
                  ) : (
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] font-extrabold text-[#5E4738]">
                      {recipe && (
                        <DrinkCupSvg
                          base={recipe.base}
                          size={15}
                          className="shrink-0"
                        />
                      )}
                      <span className="truncate">
                        {recipe ? recipe.name : 'Drink Order'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Overcooked!-style visual recipe chips (Base + Garnishes) */}
              {!isUnordered && recipe && (
                <div className="flex flex-wrap items-center gap-0.5 sm:gap-1">
                  <span
                    className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525]/70 px-1 py-px text-[9px] font-black text-[#4A3525] sm:px-1.5 sm:py-0.5 sm:text-[9.5px]"
                    style={{
                      backgroundColor: baseMeta
                        ? `${baseMeta.colorHex}33`
                        : '#FFF1B8',
                    }}
                  >
                    <span aria-hidden="true">
                      {baseMeta?.emoji ?? recipe.emoji}
                    </span>
                    <span>{baseMeta?.label ?? recipe.base}</span>
                  </span>

                  {modifierMetas.map((mod) => (
                    <span
                      key={mod.id}
                      className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525]/55 bg-[#FFFDF7] px-1 py-px text-[8.5px] font-extrabold text-[#5E4738] sm:px-1.5 sm:py-0.5 sm:text-[9px]"
                    >
                      <span aria-hidden="true">{mod.emoji}</span>
                      <span>{mod.label.split(' ')[0]}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Mini patience bar */}
            <div className="h-1.5 w-full overflow-hidden border-t border-[#4A3525]/40 bg-[#EDE2CE]">
              {isRelax ? (
                <div
                  className="animate-cozy-flow h-full w-full"
                  style={{
                    backgroundImage:
                      'linear-gradient(90deg, #6A9C78, #F2B84B, #6A9C78)',
                  }}
                />
              ) : (
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${Math.round(remainingRatio * 100)}%`,
                    backgroundColor: barHex,
                  }}
                />
              )}
            </div>
          </div>
        );
      })}

      {overflow > 0 && (
        <div className="cafe-pill inline-flex w-fit items-center bg-[#FFF1B8] px-2 py-px text-[10px] font-extrabold text-[#4A3525] sm:px-2.5 sm:py-0.5 sm:text-[11px]">
          +{overflow} more
        </div>
      )}
    </div>
  );
}
