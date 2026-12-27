import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type  { ShiftSummary } from '../types/cafe.types';
import { BeanIcon, BreatheWindIcon, StarBadgeIcon } from '@/shared/ui/icons';
import { UI_ASSETS, UiAssetImg } from '@/shared/ui/UiAssetImg';

export interface ShiftReceiptModalProps {
  summary: ShiftSummary | null;
  cafeStars: number;
  cafeLevel: number;
  onClose: () => void;
  bestShiftBeans?: number;
  quizBonusBeans?: number;
  showMicroBreakNudge?: boolean;
  onTakeMicroBreak?: () => void;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ShiftReceiptModal({
  summary,
  cafeStars,
  cafeLevel,
  onClose,
  bestShiftBeans,
  quizBonusBeans = 0,
  showMicroBreakNudge = false,
  onTakeMicroBreak,
}: ShiftReceiptModalProps) {
  useEffect(() => {
    if (!summary) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [summary, onClose]);

  const recordBeans = summary
    ? Math.max(bestShiftBeans ?? 0, summary.beansEarned)
    : 0;
  const isNewRecord =
    summary !== null &&
    bestShiftBeans !== undefined &&
    summary.beansEarned > 0 &&
    summary.beansEarned >= bestShiftBeans;

  const nextStarHint =
    summary && summary.starsEarned >= 3
      ? 'Max 3 Cozy Stars earned!'
      : summary && summary.starsEarned === 2
        ? 'Serve 1 more cup or read a note for 3★'
        : 'Serve 2+ cups or take a breath for 2★';

  return (
    <AnimatePresence>
      {summary && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Steepy Shift Receipt"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="oc-plate-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 bg-[#3B291C]/22"
          />

          <motion.div
            initial={{ opacity: 0, y: 42, scale: 0.9, rotate: -1.5 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, y: 24, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex w-full max-w-md flex-col gap-3"
          >
            {/* Paper receipt resting directly on the ceramic plate backdrop */}
            <div className="oc-receipt px-5 py-5 sm:px-6">
              {/* Receipt header */}
              <div className="text-center">
                <p className="text-[11px] font-extrabold tracking-[0.18em] text-[#7D6452] uppercase">
                  Steepy Café &amp; Hotel • Day {summary.dayNumber}
                </p>
                <h2 className="font-receipt mt-1 text-2xl font-bold text-[#4A3525]">
                  {summary.mode === 'review'
                    ? 'SHIFT COMPLETE'
                    : 'CALM SESSION COMPLETE'}
                </h2>
                <p className="mt-0.5 text-xs font-bold text-[#7D6452]">
                  Duration {formatDuration(summary.durationSec)} •{' '}
                  {summary.mode === 'review' ? 'Review Mode' : 'Relax Mode'}
                </p>
              </div>

              {/* 3 Big Animated Cozy Stars */}
              <div className="my-3.5 flex items-center justify-center gap-3">
                {[1, 2, 3].map((starIndex) => {
                  const earned = starIndex <= summary.starsEarned;
                  return (
                    <motion.div
                      key={starIndex}
                      initial={{ scale: 0, rotate: -25 }}
                      animate={{
                        scale: earned ? 1 : 0.84,
                        rotate: 0,
                      }}
                      transition={{
                        delay: 0.12 + starIndex * 0.12,
                        type: 'spring',
                        stiffness: 420,
                        damping: 22,
                      }}
                      className={earned ? '' : 'opacity-30 grayscale'}
                    >
                      <StarBadgeIcon size={48} />
                    </motion.div>
                  );
                })}
              </div>

              {/* Record & Next Star strip */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#4A3525]/20 bg-[#F7EFE0]/90 px-3 py-1.5 text-[11px] font-extrabold text-[#4A3525]">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <span className="text-[#7D6452]">Record:</span> {recordBeans}{' '}
                  Beans
                  {isNewRecord && (
                    <span className="ml-1 rounded-full bg-[#F6C453] px-1.5 py-0.5 text-[9px] uppercase">
                      Best!
                    </span>
                  )}
                </span>
                <span className="text-[#6FB07B]">{nextStarHint}</span>
              </div>

              <hr className="ac-dashed-divider my-3" />

              {/* Itemized cozy breakdown */}
              <dl className="space-y-1.5 text-sm font-bold text-[#4A3525]">
                <div className="flex items-center justify-between">
                  <dt className="text-[#7D6452]">Cups Served</dt>
                  <dd className="tabular-nums">{summary.cupsServed}</dd>
                </div>

                {summary.mode === 'review' && (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <dt className="pl-2 text-[#7D6452]">
                        • Full-Time Cups (100%)
                      </dt>
                      <dd className="text-[#4E8B5A] tabular-nums">
                        {summary.fullBeanCups}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <dt className="pl-2 text-[#7D6452]">
                        • Extra-Minute Cups (50%)
                      </dt>
                      <dd className="text-[#C87B3C] tabular-nums">
                        {summary.lateBeanCups}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <dt className="text-[#7D6452]">Polite Walk-Outs</dt>
                      <dd className="text-right text-[#7D6452] tabular-nums">
                        {summary.walkOuts}{' '}
                        <span className="font-semibold text-[#6FB07B]">
                          (0 Beans — no penalty!)
                        </span>
                      </dd>
                    </div>
                  </>
                )}

                {quizBonusBeans > 0 && (
                  <div className="flex items-center justify-between text-xs">
                    <dt className="text-[#7D6452]">Quiz Bonus</dt>
                    <dd className="text-[#4E8B5A] tabular-nums">
                      +{quizBonusBeans} Beans
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <dt className="text-[#7D6452]">Notes Reviewed</dt>
                  <dd className="tabular-nums">{summary.notesRead}</dd>
                </div>

                <div className="flex items-center justify-between">
                  <dt className="text-[#7D6452]">Calm Breaths Taken</dt>
                  <dd className="tabular-nums">{summary.breathsTaken}</dd>
                </div>
              </dl>

              <hr className="ac-dashed-divider my-3" />

              {/* Total Beans earned */}
              <div className="flex items-center justify-between rounded-2xl border-2 border-[#4A3525] bg-[#FFF5E1] px-4 py-2.5">
                <span className="font-display text-sm font-bold tracking-wide text-[#4A3525] uppercase">
                  Total Beans
                </span>
                <span className="font-display inline-flex items-center gap-1.5 text-2xl font-extrabold text-[#4A3525] tabular-nums">
                  <UiAssetImg
                    src={UI_ASSETS.beanMedallion}
                    alt=""
                    className="h-6 w-6 object-contain"
                    fallback={<BeanIcon size={24} />}
                  />
                  <span>+{summary.beansEarned}</span>
                </span>
              </div>

              {/* Café Level & Stars progress pill */}
              <div className="mt-2.5 flex items-center justify-between rounded-full border-2 border-[#4A3525]/25 bg-[#F7EFE0] px-3.5 py-1.5 text-xs font-extrabold text-[#7D6452]">
                <span>Café Level {cafeLevel}</span>
                <span className="inline-flex items-center gap-1 text-[#4A3525] tabular-nums">
                  <StarBadgeIcon size={16} />
                  {cafeStars} Total Stars
                </span>
              </div>

              {/* Evidence-based 60s Micro-Break nudge */}
              {showMicroBreakNudge && onTakeMicroBreak && (
                <div className="ac-card mt-3.5 bg-[#EAF4EC] p-3.5 text-left">
                  <p className="text-xs leading-relaxed font-bold text-[#4A3525]">
                    <span className="mr-1.5 inline-block rounded-full border border-[#4A3525] bg-[#FFF1B8] px-2 py-0.5 text-[10px] font-extrabold uppercase">
                      Rest Check
                    </span>
                    Short micro-breaks and 60s breathwork restore vigor and
                    prevent study fatigue (Albulescu, 2022; Fincham, 2023).
                  </p>
                  <button
                    type="button"
                    onClick={onTakeMicroBreak}
                    className="ac-pill-btn mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-[#6FB07B] px-4 py-2 text-xs font-bold text-[#FFFBF0] hover:bg-[#7BC088]"
                  >
                    <BreatheWindIcon size={18} />
                    <span>Take 60s Micro-Break (+15 Beans)</span>
                  </button>
                </div>
              )}

              {/* Action button */}
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={onClose}
                  className="ac-pill-btn w-full cursor-pointer bg-[#F6C453] px-6 py-2.5 text-base font-bold text-[#4A3525] hover:bg-[#FAD06C]"
                >
                  Back to Café
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
