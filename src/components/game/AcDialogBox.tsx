import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

export type AcTagColor = 'orange' | 'pink' | 'subtleOrange' | 'offWhite';

export interface AcDialogBoxProps {
  speaker: string;
  tagColor?: AcTagColor;
  children: ReactNode;
  onContinue?: () => void;
}

const TAG_COLOR_CLASSES: Record<AcTagColor, string> = {
  orange: 'bg-[#E58445] text-[#FFFBF0] border-[#4A3525]',
  pink: 'bg-[#E38798] text-[#FFFBF0] border-[#4A3525]',
  subtleOrange: 'bg-[#F8CFA0] text-[#4A3525] border-[#4A3525]',
  offWhite: 'bg-[#FFFDF7] text-[#4A3525] border-[#4A3525]',
};

export function AcDialogBox({
  speaker,
  tagColor = 'orange',
  children,
  onContinue,
}: AcDialogBoxProps) {
  return (
    <motion.div
      role="dialog"
      aria-label={`${speaker} dialog`}
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      className="pointer-events-auto fixed bottom-6 left-1/2 z-40 w-[min(860px,92vw)] -translate-x-1/2"
    >
      {/* Cream rounded AC "blob" dialog body */}
      <div
        style={{
          borderRadius: '34px 38px 32px 36px / 28px 32px 34px 30px',
        }}
        className="relative border-[3px] border-[#4A3525] bg-[#FFFBF0]/98 px-6 pt-7 pb-6 text-center shadow-[0_8px_0_rgba(74,53,37,0.28),0_14px_30px_rgba(59,38,28,0.22)] sm:px-8"
      >
        {/* Top-left tilted speaker name tag */}
        <div
          className={`font-display absolute -top-4 left-6 -rotate-4 rounded-full border-[2.5px] px-4 py-1 text-sm font-bold shadow-[0_3px_0_rgba(74,53,37,0.28)] sm:text-base ${TAG_COLOR_CLASSES[tagColor]}`}
        >
          {speaker}
        </div>

        {/* Centered dialog content (Nunito body + Fredoka display preserved) */}
        <div className="mx-auto max-w-2xl text-center text-sm leading-relaxed font-semibold text-[#4A3525] sm:text-base">
          {children}
        </div>

        {/* Bouncing continue arrow when onContinue is provided */}
        {onContinue && (
          <motion.button
            type="button"
            onClick={onContinue}
            aria-label="Continue"
            animate={{ y: [0, 4, 0] }}
            transition={{ duration: 1.05, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute right-6 bottom-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#F6C453] text-xs font-black text-[#4A3525] shadow-[0_2px_0_#4A3525] hover:bg-[#FAD06C]"
          >
            ▼
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
