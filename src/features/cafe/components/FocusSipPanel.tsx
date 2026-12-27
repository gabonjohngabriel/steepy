import { Suspense, lazy, useEffect, useState } from 'react';
import { LogOut, Pause, Play, Star, Trash2 } from 'lucide-react';
import { playCareChime, playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';
import { BeanIcon, CalmLeafIcon, DrinkCupSvg, StopwatchIcon } from '@/shared/ui/icons';

const PdfReader = lazy(() => import('@/features/study').then((m) => ({ default: m.PdfReader })));

function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface FocusSipPanelProps {
  open: boolean;
  /** Hides the panel only. The wall-clock timer keeps running, nothing is lost. */
  onLeave: () => void;
}

export function FocusSipPanel({ open, onLeave }: FocusSipPanelProps) {
  const sip = useSteepStore((s) => s.focusSip);
  const shelf = useSteepStore((s) => s.shelf);
  const order = useSteepStore((s) =>
    s.focusSip ? s.taskOrders.find((o) => o.eventId === s.focusSip?.eventId) : undefined
  );
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const pauseFocusSip = useSteepStore((s) => s.pauseFocusSip);
  const resumeFocusSip = useSteepStore((s) => s.resumeFocusSip);
  const cancelFocusSip = useSteepStore((s) => s.cancelFocusSip);
  const completeFocusSip = useSteepStore((s) => s.completeFocusSip);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5 | undefined>(undefined);
  const [collected, setCollected] = useState<number | null>(null);

  useEffect(() => {
    if (!open || !sip) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [open, sip]);

  const remaining = sip
    ? sip.endsAtMs === null
      ? sip.remainingMs
      : sip.endsAtMs - nowMs
    : 0;
  const finished = Boolean(sip) && remaining <= 0;

  useEffect(() => {
    if (open && finished) playCareChime(soundEnabled);
  }, [open, finished, soundEnabled]);

  if (!open) return null;

  if (!sip && collected !== null) {
    return (
      <Overlay>
        <div className="ac-panel pattern-cafe-beans m-auto max-w-sm p-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] bg-[#FFF1B8]">
            <DrinkCupSvg base="chamomile" size={44} />
          </div>
          <h2 className="font-display mt-3 text-2xl font-bold text-[#4A3525]">
            Focus Sip Complete!
          </h2>
          <div className="mt-2 inline-flex items-center gap-2 rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] px-3.5 py-1 text-sm font-extrabold text-[#4A3525]">
            <BeanIcon size={18} />
            <span>+{collected} Beans</span>
            <span className="text-[#7D6452]">·</span>
            <CalmLeafIcon size={16} />
            <span className="text-[#285433]">Calm restored</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCollected(null);
              setRating(undefined);
              onLeave();
            }}
            className="ac-pill-btn mt-5 w-full cursor-pointer bg-[#6FB07B] py-2.5 text-sm font-extrabold text-[#FFFBF0]"
          >
            Back to the Café
          </button>
        </div>
      </Overlay>
    );
  }
  if (!sip) return null;

  const module = shelf.find((m) => m.id === sip.moduleId);
  const tap = (fn: () => void) => () => {
    playTapSound(soundEnabled);
    fn();
  };

  return (
    <Overlay>
      {/* Top Roasted Cream Header Bar */}
      <div className="flex flex-wrap items-center gap-2.5 border-b-[3px] border-[#4A3525] bg-[#FFFBF0] px-4 py-2.5 shadow-[0_4px_12px_rgba(74,53,37,0.16)]">
        <div className="min-w-0 flex-1">
          <div className="font-display truncate text-base font-bold text-[#4A3525]">
            {order?.title ?? 'Focus Sip'}
          </div>
          <div className="truncate text-xs font-semibold text-[#7D6452]">
            {module?.name ?? 'Study Module'}
          </div>
        </div>

        <div
          className="font-display flex items-center gap-1.5 rounded-full border-[2.5px] border-[#4A3525] bg-[#FFF1B8] px-3.5 py-1 text-lg font-bold text-[#4A3525] tabular-nums shadow-[0_2px_0_rgba(74,53,37,0.2)]"
          aria-live="off"
          data-testid="sip-clock"
        >
          <StopwatchIcon size={20} />
          <span>{formatClock(remaining)}</span>
        </div>

        {!finished && (
          <button
            type="button"
            onClick={tap(sip.endsAtMs === null ? resumeFocusSip : pauseFocusSip)}
            className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3 py-1.5 text-xs font-extrabold text-[#4A3525]"
          >
            {sip.endsAtMs === null ? (
              <Play className="h-3.5 w-3.5" />
            ) : (
              <Pause className="h-3.5 w-3.5" />
            )}
            <span>{sip.endsAtMs === null ? 'Resume' : 'Pause'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={tap(onLeave)}
          title="Close the reader. The timer keeps running."
          className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#F8EFE0] px-3 py-1.5 text-xs font-extrabold text-[#4A3525]"
        >
          <LogOut className="h-3.5 w-3.5" /> Leave
        </button>

        <button
          type="button"
          onClick={tap(() => {
            cancelFocusSip();
            onLeave();
          })}
          title="Stop without a reward. Nothing is lost."
          className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#FBE4D8] px-3 py-1.5 text-xs font-extrabold text-[#7D3A22]"
        >
          <Trash2 className="h-3.5 w-3.5" /> Stop
        </button>
      </div>

      {finished ? (
        <div className="flex flex-1 items-center justify-center p-4">
          <div className="ac-panel pattern-cafe-beans max-w-sm p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#4A3525] bg-[#FFF1B8]">
              <DrinkCupSvg base="matcha" size={38} />
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold text-[#4A3525]">
              Time for a sip!
            </h2>
            <p className="mt-1 text-xs font-semibold text-[#7D6452]">
              How did that study session feel? (optional)
            </p>

            <div className="mt-3.5 flex justify-center gap-1.5">
              {([1, 2, 3, 4, 5] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Rate ${n} of 5`}
                  aria-pressed={rating === n}
                  onClick={() => setRating(n)}
                  className="cursor-pointer transition-transform hover:scale-110"
                >
                  <Star
                    className={`h-7 w-7 ${
                      rating !== undefined && n <= rating
                        ? 'fill-[#F6C453]'
                        : 'fill-transparent'
                    } text-[#4A3525]`}
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={tap(() => {
                const res = completeFocusSip(rating);
                if (res) setCollected(res.beans);
              })}
              className="ac-pill-btn mt-5 flex w-full cursor-pointer items-center justify-center gap-2 bg-[#F6C453] py-2.5 text-sm font-extrabold text-[#4A3525]"
            >
              <BeanIcon size={18} />
              <span>Collect Beans</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 bg-[#F8EFE0]">
          <Suspense
            fallback={
              <p className="p-5 text-sm font-bold text-[#4A3525]">
                Loading PDF reader…
              </p>
            }
          >
            <PdfReader moduleId={sip.moduleId} />
          </Suspense>
        </div>
      )}
    </Overlay>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#3B291C]/65 backdrop-blur-[2px]">
      {children}
    </div>
  );
}
