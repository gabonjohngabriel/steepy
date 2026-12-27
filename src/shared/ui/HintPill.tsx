import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FIGMA_ASSETS,
  FIGMA_COLORS,
  FIGMA_RADII,
  FIGMA_SHADOWS,
} from './figmaTokens';
import { UiAssetImg } from './UiAssetImg';

export interface HintPillProps {
  message: string | null;
  onDone: () => void;
  durationMs?: number;
  topOffsetClass?: string;
}

export function HintPill({
  message,
  onDone,
  durationMs = 4000,
  topOffsetClass = 'top-[72px]',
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
          className={`pointer-events-auto fixed left-1/2 z-30 w-max max-w-[min(520px,92vw)] -translate-x-1/2 ${topOffsetClass}`}
        >
          <button
            type="button"
            onClick={onDone}
            title="Click to dismiss"
            style={{
              backgroundColor: FIGMA_COLORS.eggshell,
              color: FIGMA_COLORS.dialogTextBrown,
              borderRadius: FIGMA_RADII.nameTagPill,
              boxShadow: FIGMA_SHADOWS.softFloat,
            }}
            className="flex w-full cursor-pointer items-center justify-center gap-2 border-[2.5px] border-[#4A3525] px-5 py-2 text-center text-xs leading-snug font-bold sm:text-sm"
          >
            <UiAssetImg
              src={FIGMA_ASSETS.decorative.leafDeco}
              alt=""
              fallback={null}
              className="h-4 w-4 shrink-0 object-contain opacity-85"
            />
            <span className="text-center text-[#4A3525]">{message}</span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
