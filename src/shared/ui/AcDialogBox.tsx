import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import {
  FIGMA_ASSETS,
  FIGMA_COLORS,
  FIGMA_NAME_TAGS,
  FIGMA_RADII,
  FIGMA_SHADOWS,
  FIGMA_TRANSFORMS,
  type FigmaNameTagVariant,
} from './figmaTokens';
import { UiAssetImg } from './UiAssetImg';

export type AcTagColor = FigmaNameTagVariant;

export interface AcDialogBoxProps {
  speaker: string;
  tagColor?: AcTagColor;
  children: ReactNode;
  onContinue?: () => void;
}

export function AcDialogBox({
  speaker,
  tagColor = 'pink',
  children,
  onContinue,
}: AcDialogBoxProps) {
  const tagStyle = FIGMA_NAME_TAGS[tagColor];

  return (
    <motion.div
      role="dialog"
      aria-label={`${speaker} dialog`}
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      className="pointer-events-auto fixed bottom-[calc(4rem+var(--safe-bottom))] left-1/2 z-40 w-[min(800px,92vw)] -translate-x-1/2 sm:bottom-[calc(5rem+var(--safe-bottom))]"
    >
      {/* Cream rounded AC "blob" dialog body (Figma node 756:23734 / 630:22537) */}
      <div
        style={{
          backgroundColor: FIGMA_COLORS.eggshell,
          borderRadius: '44px 48px 42px 46px / 34px 38px 40px 36px',
          boxShadow:
            '0 10px 28px rgba(59, 38, 28, 0.2), 0 3px 0 rgba(74, 53, 37, 0.16)',
        }}
        className="relative border-[3px] border-[#4A3525]/18 px-6 pt-7 pb-6 text-center sm:px-8"
      >
        {/* Subtle Figma organic bubble silhouette backing */}
        <UiAssetImg
          src={FIGMA_ASSETS.dialog.bubble}
          alt=""
          fallback={null}
          className="pointer-events-none absolute inset-0 h-full w-full object-fill opacity-30"
        />

        {/* Top-left tilted speaker name tag (-6deg, Figma nodes 453:6181-6184) */}
        <div
          style={{
            backgroundColor: tagStyle.bg,
            color: tagStyle.text,
            borderRadius: FIGMA_RADII.nameTagPill,
            transform: FIGMA_TRANSFORMS.nameTagTilt,
            boxShadow: FIGMA_SHADOWS.cardBacking,
          }}
          className="font-display absolute -top-4 left-6 z-10 border-[2.5px] border-[#4A3525] px-4 py-1 text-sm font-bold whitespace-nowrap sm:text-base"
        >
          {speaker}
        </div>

        {/* Centered dialog content (Fredoka display + Nunito body preserved) */}
        <div
          style={{ color: FIGMA_COLORS.dialogTextBrown }}
          className="relative z-10 mx-auto max-w-2xl text-center text-sm leading-relaxed font-bold sm:text-base"
        >
          {children}
        </div>

        {/* Bouncing #FFB400 Figma continue arrow (node 453:6164) */}
        {onContinue && (
          <motion.button
            type="button"
            onClick={onContinue}
            aria-label="Continue"
            animate={{ y: [0, 5, 0] }}
            transition={{ duration: 0.95, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute right-6 bottom-2.5 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FFB400]/15 transition-transform hover:scale-110"
          >
            <UiAssetImg
              src={FIGMA_ASSETS.dialog.continueArrow}
              alt="Continue"
              className="h-5 w-5 object-contain drop-shadow-[0_2px_0_rgba(74,53,37,0.3)]"
              fallback={
                <span
                  style={{ color: FIGMA_COLORS.warmYellow }}
                  className="text-base font-black"
                >
                  ▼
                </span>
              }
            />
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}
