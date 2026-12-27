import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FileText,
  HeartPulse,
  ShieldCheck,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { playTapSound } from '@/shared/utils/sound';
import type { CareAlertState } from '../../types/clinical';

export interface CareAlertModalProps {
  alert: CareAlertState | null;
  onDismiss: () => void;
  onOpenReport: () => void;
  onOpenBreathe: () => void;
  soundEnabled?: boolean;
}

export function CareAlertModal({
  alert,
  onDismiss,
  onOpenReport,
  onOpenBreathe,
  soundEnabled = true,
}: CareAlertModalProps) {
  useEffect(() => {
    if (!alert) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        playTapSound(soundEnabled);
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [alert, onDismiss, soundEnabled]);

  const isUrgent = alert?.severity === 'urgent';

  return (
    <AnimatePresence>
      {alert && (
        <motion.div
          key="care-alert-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5"
          onClick={() => {
            playTapSound(soundEnabled);
            onDismiss();
          }}
        >
          {/* Warm cocoa scrim */}
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#2A1C12]/55 backdrop-blur-[2px]"
          />

          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="care-alert-title"
            aria-describedby="care-alert-summary"
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-[28px] border-[3.5px] border-[#4A3525] bg-[#FFFBF0] text-[#4A3525] shadow-[0_16px_44px_rgba(42,28,18,0.4)]"
          >
            {/* Calm Storybook Header */}
            <header
              className={`flex items-start justify-between gap-3 border-b-[2.5px] border-[#4A3525]/20 px-5 py-4 ${
                isUrgent ? 'bg-[#FBEAD8]' : 'bg-[#FFF3CC]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] shadow-[0_3px_0_rgba(74,53,37,0.18)] ${
                    isUrgent
                      ? 'bg-[#FCE4DF] text-[#7D2418]'
                      : 'bg-[#FFF1B8] text-[#6B470D]'
                  }`}
                >
                  <HeartPulse className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-full border-[1.5px] px-2.5 py-0.5 text-[10px] font-black tracking-wide uppercase ${
                        isUrgent
                          ? 'border-[#C95647] bg-[#FCE4DF] text-[#7D2418]'
                          : 'border-[#D99B30] bg-[#FFF1B8] text-[#5C3D12]'
                      }`}
                    >
                      {isUrgent ? 'Urgent Check-In' : 'Care Attention'}
                    </span>
                    <span className="inline-flex items-center rounded-full border-[1.5px] border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#4A3525] tabular-nums">
                      {alert.readingLabel}
                    </span>
                  </div>
                  <h2
                    id="care-alert-title"
                    className="font-display mt-1.5 text-base font-bold leading-snug text-[#4A3525] sm:text-lg"
                  >
                    {alert.title}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close Care Alert"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onDismiss();
                }}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] text-[#4A3525] transition-colors hover:bg-[#FFF1B8]"
              >
                <X className="h-4 w-4 stroke-[2.6]" />
              </button>
            </header>

            <div className="space-y-4 p-5">
              {/* Calm Non-Punitive Reward Banner */}
              <div className="flex items-start gap-2.5 rounded-2xl border-2 border-[#6FB07B] bg-[#E1F2E4] px-3.5 py-2.5 text-xs font-extrabold text-[#245130]">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#2E7D45]" />
                <span>
                  Thank you for checking in — you still earned +15 Beans &amp;
                  +6 Calm for logging honestly.
                </span>
              </div>

              {/* Calm Summary */}
              <p
                id="care-alert-summary"
                className="text-xs leading-relaxed font-semibold text-[#4A3525] sm:text-[13px]"
              >
                {alert.calmSummary}
              </p>

              {/* Numbered Next Steps */}
              <div className="rounded-2xl border-2 border-[#4A3525]/20 bg-[#FFFDF7] p-3.5">
                <p className="font-display text-[11px] font-bold tracking-wider text-[#7D6452] uppercase">
                  Calm Next Steps
                </p>
                <ol className="mt-2 space-y-2">
                  {alert.nextSteps.map((step, idx) => (
                    <li
                      key={`${alert.id}-step-${idx}`}
                      className="flex items-start gap-2.5 text-xs leading-snug font-semibold text-[#4A3525]"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#FFF1B8] text-[10px] font-black text-[#4A3525] tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Subtle PMID citation & non-diagnostic reference notice */}
              <div className="flex items-start gap-2 rounded-xl border border-[#4A3525]/15 bg-[#F7EFE0]/80 px-3 py-2 text-[10.5px] leading-snug font-semibold text-[#7D6452]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#245130]" />
                <span>
                  Reference only — not a medical diagnosis or emergency service
                  dispatch (grounded in{' '}
                  <strong className="text-[#4A3525] tabular-nums">
                    PMID {alert.citationPmid}
                  </strong>
                  ). Please consult a licensed clinician or local urgent care
                  if you feel unwell.
                </span>
              </div>

              {/* 3 Clear Action Buttons */}
              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onOpenBreathe();
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center justify-center gap-1.5 bg-[#DFF2E3] px-3.5 py-2 text-xs font-extrabold text-[#245130] hover:bg-[#CBEAD1]"
                >
                  <Wind className="h-3.5 w-3.5" />
                  <span>60s Calming Breath</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onOpenReport();
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center justify-center gap-1.5 bg-[#F6C453] px-3.5 py-2 text-xs font-extrabold text-[#4A3525] hover:bg-[#FAD06C]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Open 7-Day e-Consulta Report</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onDismiss();
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center justify-center bg-[#4A3525] px-4 py-2 text-xs font-extrabold text-[#FFFBF0] hover:bg-[#5E4430]"
                >
                  I Understand
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
