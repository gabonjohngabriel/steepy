import type { MutableRefObject } from 'react';
import { getDrinkBaseMeta } from '@/features/cafe/engine';
import { KETTLE_OVERSTEEP_SEC } from '@/features/kitchen/engine';
import type { KitchenState } from '@/features/kitchen/types';
import { playTapSound } from '@/shared/utils/sound';

export interface KettleWorldOverlaysProps {
  kitchen: KitchenState;
  soundEnabled: boolean;
  kettleBadgeElMapRef: MutableRefObject<Map<number, HTMLButtonElement>>;
  onInteractKettle?: (kettleIndex: number) => void;
}

const RING_RADIUS = 11;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function KettleWorldOverlays({
  kitchen,
  soundEnabled,
  kettleBadgeElMapRef,
  onInteractKettle,
}: KettleWorldOverlaysProps) {
  const isHoldingLeaves = kitchen.held?.kind === 'raw_base';

  return (
    <>
      {kitchen.kettles.map((slot, index) => {
        const kettleTag = `K${index + 1}`;
        const baseMeta = slot.base ? getDrinkBaseMeta(slot.base) : null;
        const steepRatio =
          slot.status === 'empty'
            ? 0
            : slot.targetSec > 0
              ? Math.min(1, slot.elapsedSec / slot.targetSec)
              : Math.min(1, slot.elapsedSec / KETTLE_OVERSTEEP_SEC);
        const dashOffset = RING_CIRCUMFERENCE * (1 - steepRatio);

        const statusLabel =
          slot.status === 'perfect'
            ? 'Ready!'
            : slot.status === 'oversteeped'
              ? 'Over'
              : slot.status === 'brewing'
                ? 'Brewing'
                : isHoldingLeaves
                  ? 'Load leaves'
                  : 'Empty';

        const ariaLabel = baseMeta
          ? `Kettle ${kettleTag}: ${baseMeta.label}, ${statusLabel}`
          : `Kettle ${kettleTag}: ${statusLabel}`;

        return (
          <button
            key={slot.id}
            type="button"
            ref={(el) => {
              if (el) {
                kettleBadgeElMapRef.current.set(index, el);
              } else {
                kettleBadgeElMapRef.current.delete(index);
              }
            }}
            aria-label={ariaLabel}
            title={`${ariaLabel} — click to walk over`}
            onClick={(e) => {
              e.stopPropagation();
              playTapSound(soundEnabled);
              onInteractKettle?.(index);
            }}
            style={{ opacity: 0, willChange: 'transform, opacity' }}
            className={`absolute top-0 left-0 flex cursor-pointer items-center justify-center transition-colors ${
              slot.status === 'empty'
                ? isHoldingLeaves
                  ? 'gap-0.5 rounded-full border-2 border-[#D47452] bg-[#FFF4D2]/96 px-1.5 py-0.5 text-[9.5px] font-black text-[#7D3C17] shadow-[0_2px_0_rgba(74,53,37,0.32)] hover:bg-[#FFE9B0]'
                  : 'rounded-full border-[1.8px] border-[#4A3525]/55 bg-[#FFFBF0]/82 px-1.5 py-0.5 text-[9px] font-black text-[#4A3525]/85 shadow-[0_1px_0_rgba(74,53,37,0.2)] hover:bg-[#FFF1B8] hover:text-[#4A3525]'
                : slot.status === 'perfect'
                  ? 'animate-patience-pulse flex-col rounded-2xl border-2 border-[#C88A1E] bg-[#FFF4C2] p-0.5 text-[#4A3525] shadow-[0_0_12px_rgba(246,196,83,0.9),0_2px_0_rgba(74,53,37,0.3)] hover:bg-[#FFEC9E]'
                  : slot.status === 'oversteeped'
                    ? 'flex-col rounded-2xl border-2 border-[#B85A26] bg-[#FCE1C6] p-0.5 text-[#7D3C17] shadow-[0_2px_0_rgba(74,53,37,0.3)] hover:bg-[#F9D2AC]'
                    : 'flex-col rounded-2xl border-2 border-[#4A3525] bg-[#FFFBF0]/95 p-0.5 text-[#4A3525] shadow-[0_2px_0_rgba(74,53,37,0.28)] hover:bg-[#FFF4D2]'
            }`}
          >
            {slot.status === 'empty' ? (
              <span className="whitespace-nowrap">
                {isHoldingLeaves ? `+${kettleTag}` : kettleTag}
              </span>
            ) : (
              <>
                <span className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center">
                  <svg
                    viewBox="0 0 28 28"
                    className="absolute inset-0 h-7 w-7 -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="14"
                      cy="14"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="#EDE2CE"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="14"
                      cy="14"
                      r={RING_RADIUS}
                      fill="none"
                      stroke={
                        slot.status === 'perfect'
                          ? '#E39D1E'
                          : slot.status === 'oversteeped'
                            ? '#D47452'
                            : '#6FB07B'
                      }
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={
                        slot.status === 'brewing' ? dashOffset : 0
                      }
                    />
                  </svg>
                  <span
                    aria-hidden="true"
                    className="relative text-[11px] leading-none"
                  >
                    {baseMeta?.emoji ?? '🫖'}
                  </span>
                </span>
                <span
                  className={`-mt-0.5 rounded-full px-1 py-px text-[8px] leading-none font-black whitespace-nowrap ${
                    slot.status === 'perfect'
                      ? 'bg-[#FFE28A] text-[#7D4415]'
                      : slot.status === 'oversteeped'
                        ? 'bg-[#F4B98B] text-[#7A2D10]'
                        : 'text-[#4A3525]/85'
                  }`}
                >
                  {slot.status === 'perfect'
                    ? 'Ready!'
                    : slot.status === 'oversteeped'
                      ? 'Over'
                      : kettleTag}
                </span>
              </>
            )}
          </button>
        );
      })}
    </>
  );
}
