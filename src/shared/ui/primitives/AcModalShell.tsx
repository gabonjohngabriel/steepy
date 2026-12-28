import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { playModalClose, playModalOpen } from '@/shared/utils/sound';
import { AC_SPRING } from './springs';

export interface AcModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  accentColor?: string;
  maxWidthClass?: string;
  closeLabel?: string;
  hideWatermark?: boolean;
  children: ReactNode;
}

export function AcModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  accentColor,
  maxWidthClass = 'max-w-xl',
  closeLabel = 'Close',
  hideWatermark = false,
  children,
}: AcModalShellProps) {
  const prevOpenRef = useRef(open);

  useEffect(() => {
    if (prevOpenRef.current === open) return;
    prevOpenRef.current = open;
    if (open) {
      playModalOpen();
    } else {
      playModalClose();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="hud-safe-pad fixed inset-0 z-50 flex items-center justify-center sm:p-5">
          {/* Soft warm cocoa scrim */}
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed inset-0 bg-[#3B291C]/42 backdrop-blur-[2px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={AC_SPRING}
            onClick={(e) => e.stopPropagation()}
            className={`ac-panel relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden ${maxWidthClass} ${
              hideWatermark ? '' : 'pattern-cafe-beans'
            }`}
          >
            {/* Header bar */}
            <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                {icon && (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] bg-[#FFFDF7] shadow-[0_3px_0_rgba(74,53,37,0.22)]">
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  <div
                    className="inline-flex max-w-full items-center rounded-full border-[2.5px] border-[#4A3525] px-3.5 py-0.5 shadow-[0_2.5px_0_rgba(74,53,37,0.22)]"
                    style={{
                      backgroundColor: accentColor ?? '#FFF1B8',
                    }}
                  >
                    <h2 className="font-display truncate text-lg font-bold tracking-tight text-[#4A3525] sm:text-xl">
                      {title}
                    </h2>
                  </div>
                  {subtitle && (
                    <p className="mt-1 text-xs font-semibold text-[#7D6452] sm:text-sm">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={`${closeLabel} ${title}`}
                className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#D47452] text-[10px] font-extrabold text-[#FFFBF0]">
                  B
                </span>
                <span>{closeLabel}</span>
              </button>
            </div>

            <div className="px-5 sm:px-6">
              <hr className="ac-dashed-divider" />
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
