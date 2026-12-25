import { getVisitorInfo } from '../../lib/cafeEngine';
import { patienceColor, visibleOrders } from '../../lib/orderStack';
import { getRecipeById } from '../../lib/recipes';
import { playTapSound } from '../../lib/sound';
import type { ActiveGuestOrder, ShiftMode } from '../../types/wellness';
import { DrinkCupSvg, GuestPortraitSvg } from './CafeIcons';

export interface OrderStackProps {
  guests: readonly ActiveGuestOrder[];
  mode: ShiftMode;
  soundEnabled: boolean;
  onClickSeatedGuest: (guestId: string) => void;
  onOpenBrewGuest: (guestId: string) => void;
}

export function OrderStack({
  guests,
  mode,
  soundEnabled,
  onClickSeatedGuest,
  onOpenBrewGuest,
}: OrderStackProps) {
  if (mode === 'idle') return null;

  const activeGuests = guests.filter(
    (g) => g.phase === 'seated_unordered' || g.phase === 'seated_ordered'
  );

  const { shown, overflow } = visibleOrders(activeGuests, 3);
  if (shown.length === 0) return null;

  const isRelax = mode === 'relax';

  return (
    <div
      className="pointer-events-auto flex w-[220px] flex-col gap-1.5"
      aria-label="Active guest orders"
    >
      {shown.map((guest) => {
        const info = getVisitorInfo(guest.visitorId);
        const guestName = info.name.split(' ')[0];
        const isUnordered = guest.phase === 'seated_unordered';
        const recipe = isUnordered ? undefined : getRecipeById(guest.recipeId);
        const remainingRatio =
          guest.maxSec > 0
            ? Math.max(0, Math.min(1, 1 - guest.elapsedSec / guest.maxSec))
            : 1;
        const barHex = patienceColor(remainingRatio);
        const isLowPatience = !isRelax && remainingRatio <= 0.2;

        return (
          <button
            key={guest.id}
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              if (isUnordered) {
                onClickSeatedGuest(guest.id);
              } else {
                onOpenBrewGuest(guest.id);
              }
            }}
            className={`cr-ticket flex w-full cursor-pointer flex-col overflow-hidden text-left transition-transform hover:-translate-y-0.5 ${
              isLowPatience ? 'animate-patience-pulse' : ''
            }`}
          >
            {/* Card body */}
            <div className="flex items-center gap-2 px-2.5 py-1.5">
              <GuestPortraitSvg
                visitorId={guest.visitorId}
                size={28}
                className="shrink-0"
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display truncate text-xs font-bold text-[#4A3525]">
                    {guestName}
                  </span>
                  {guest.patienceTier === 'patient' && (
                    <span
                      title="Patient woodland friend (+1 extra minute)"
                      className="inline-flex shrink-0 items-center rounded-full border border-[#4A3525] bg-[#FFF1B8] px-1 text-[9px] font-black text-[#4A3525]"
                    >
                      +1m
                    </span>
                  )}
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
                        size={16}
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
          </button>
        );
      })}

      {overflow > 0 && (
        <div className="cafe-pill inline-flex w-fit items-center bg-[#FFF1B8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#4A3525]">
          +{overflow} more
        </div>
      )}
    </div>
  );
}
