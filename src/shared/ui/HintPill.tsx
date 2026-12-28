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
          className={`pointer-events-auto fixed left-1/2 z-30 w-max max-w-[min(460px,88vw,calc(100vw-var(--safe-left)-var(--safe-right)-1.5rem))] -translate-x-1/2 ${topOffsetClass}`}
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
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 border-[2.5px] border-[#4A3525] px-3.5 py-1.5 text-center text-[11px] leading-snug font-bold sm:gap-2 sm:px-4 sm:py-2 sm:text-xs [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]"
          >
            <UiAssetImg
              src={FIGMA_ASSETS.decorative.leafDeco}
              alt=""
              fallback={null}
              className="h-3.5 w-3.5 shrink-0 object-contain opacity-85 sm:h-4 sm:w-4"
            />
            <span className="text-center text-[#4A3525]">{message}</span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
