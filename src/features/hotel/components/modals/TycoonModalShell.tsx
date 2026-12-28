import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

const AC_SPRING = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.85,
} as const;

interface TycoonModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  accentColor: string;
  maxWidthClass?: string;
  modalKey: string;
  children: ReactNode;
}

export function TycoonModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  accentColor,
  maxWidthClass = 'max-w-xl',
  modalKey,
  children,
}: TycoonModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={modalKey}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
          onClick={onClose}
          className="hud-safe-pad fixed inset-0 z-50 flex items-center justify-center bg-[#3B291C]/45 backdrop-blur-[2px] sm:p-5"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={AC_SPRING}
            onClick={(e) => e.stopPropagation()}
            className={`ac-panel relative flex max-h-[88dvh] w-full flex-col overflow-hidden bg-[#FFFBF0] ${maxWidthClass}`}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] shadow-[0_3px_0_rgba(74,53,37,0.22)]"
                  style={{ backgroundColor: accentColor }}
                >
                  {icon}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display truncate text-lg font-bold tracking-tight text-[#4A3525]">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="truncate text-xs font-semibold text-[#7D6452]">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] text-[#4A3525] shadow-[0_2px_0_rgba(74,53,37,0.2)] hover:bg-[#FFF1B8]"
              >
                <X className="h-4 w-4" strokeWidth={2.6} />
              </button>
            </div>

            <div className="px-5 sm:px-6">
              <hr className="ac-dashed-divider" />
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ==========================================================================
   1. Hotel Certification Modal (1★–5★ Star Progression)
   ========================================================================== */
