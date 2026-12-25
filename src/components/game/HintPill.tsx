import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export interface HintPillProps {
  message: string | null;
  onDone: () => void;
  durationMs?: number;
}

export function HintPill({
  message,
  onDone,
  durationMs = 4000,
}: HintPillProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => {
      onDone();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs, onDone]);

  return (
    <AnimatePresence>
      {message && (
        <motion.div
          key={message}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.96 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="pointer-events-auto fixed top-[72px] left-1/2 z-30 w-max max-w-[min(520px,92vw)] -translate-x-1/2"
        >
          <button
            type="button"
            onClick={onDone}
            title="Click to dismiss"
            className="ac-card flex w-full cursor-pointer items-center justify-center rounded-full border-[2.5px] border-[#4A3525] bg-[#FFFBF0]/96 px-5 py-2 text-center text-xs leading-snug font-bold text-[#4A3525] shadow-[0_4px_0_rgba(74,53,37,0.22)] sm:text-sm"
          >
            <span className="text-center">{message}</span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
