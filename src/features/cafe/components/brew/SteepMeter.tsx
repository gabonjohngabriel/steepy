import { Droplets, RotateCcw } from 'lucide-react';
import { KeybindPill } from '@/shared/ui/KeybindPill';

export interface SteepMeterProps {
  fill01: number;
  fillPct: number;
  sweetSpot: [number, number];
  inSweetSpot: boolean;
  isPouring: boolean;
  canPour: boolean;
  liquidHex: string;
  onStartPour: () => void;
  onStopPour: () => void;
  onReset: () => void;
}

export function SteepMeter({
  fill01,
  fillPct,
  sweetSpot,
  inSweetSpot,
  isPouring,
  canPour,
  liquidHex,
  onStartPour,
  onStopPour,
  onReset,
}: SteepMeterProps) {
  return (
    <>
      <div className="w-full space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-extrabold text-[#4A3525]">
          <span>
            {inSweetSpot
              ? '✨ Golden Sweet Spot!'
              : fill01 > sweetSpot[1]
                ? 'Full cup!'
                : 'Fill Level'}
          </span>
          <span className="tabular-nums">{fillPct}%</span>
        </div>
        <div className="relative h-4 w-full overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#EFE4CC]">
          <div
            aria-hidden="true"
            style={{
              left: `${Math.round(sweetSpot[0] * 100)}%`,
              width: `${Math.round((sweetSpot[1] - sweetSpot[0]) * 100)}%`,
            }}
            className="absolute inset-y-0 bg-[#F6C453]/65 ring-1 ring-[#C88A1E]"
          />
          <div
            className="h-full transition-all duration-75"
            style={{
              width: `${fillPct}%`,
              backgroundColor: inSweetSpot ? '#6FB07B' : liquidHex,
            }}
          />
        </div>
      </div>

      <div className="flex w-full items-center gap-2">
        <button
          type="button"
          disabled={!canPour}
          onPointerDown={(e) => {
            e.preventDefault();
            onStartPour();
          }}
          onPointerUp={onStopPour}
          onPointerLeave={onStopPour}
          onPointerCancel={onStopPour}
          className="ac-pill-btn inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 bg-[#D47452] px-4 py-2.5 text-xs font-extrabold text-[#FFFBF0] select-none disabled:opacity-45"
        >
          <Droplets className="h-4 w-4" />
          <span>{isPouring ? 'Pouring…' : 'Hold to Pour'}</span>
          <KeybindPill keys="Space" className="text-[#4A3525]" />
        </button>
        <button
          type="button"
          onClick={onReset}
          aria-label="Reset cup fill"
          className="ac-pill-btn flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center bg-[#FFFDF7] text-[#4A3525]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </>
  );
}
