import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { PawCursor } from '../UiAssetImg';

export interface AcDialogueChoice {
  id: string;
  label: string;
  description?: string;
  badge?: string;
  icon?: ReactNode;
  accent?: 'honey' | 'sage' | 'terracotta' | 'indigo';
  disabled?: boolean;
  onSelect: () => void;
}

const CHOICE_ACCENT_CLASSES: Record<
  NonNullable<AcDialogueChoice['accent']>,
  string
> = {
  honey: 'bg-[#F6C453] text-[#4A3525]',
  sage: 'bg-[#6FB07B] text-[#FFFBF0]',
  terracotta: 'bg-[#D47452] text-[#FFFBF0]',
  indigo: 'bg-[#5B6FA8] text-[#FFFBF0]',
};

export interface AcChoiceBubbleProps {
  choice: AcDialogueChoice;
  compact?: boolean;
}

export function AcChoiceBubble({
  choice,
  compact = false,
}: AcChoiceBubbleProps) {
  const [hovered, setHovered] = useState(false);
  const badgeTone = CHOICE_ACCENT_CLASSES[choice.accent ?? 'honey'];

  return (
    <motion.button
      type="button"
      disabled={choice.disabled}
      onClick={choice.onSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      whileHover={choice.disabled ? undefined : { x: 3 }}
      whileTap={choice.disabled ? undefined : { scale: 0.98 }}
      className={`ac-choice-bubble group relative flex w-full cursor-pointer items-center text-left disabled:cursor-not-allowed disabled:opacity-55 ${
        compact ? 'gap-2.5 px-3.5 py-2' : 'gap-3 px-4 py-3'
      }`}
    >
      {/* Bobbing painted PawCursor on hover/focus */}
      {hovered && !choice.disabled && (
        <span className="absolute -left-5 z-20 hidden sm:inline-flex">
          <PawCursor size={26} />
        </span>
      )}

      {choice.icon && (
        <span
          className={`flex shrink-0 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] ${
            compact ? 'h-7 w-7' : 'h-9 w-9'
          }`}
        >
          {choice.icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div
          className={`flex items-center ${
            compact ? 'flex-nowrap gap-1.5' : 'flex-wrap gap-2'
          }`}
        >
          <span
            className={`font-display font-bold text-[#4A3525] ${
              compact ? 'text-sm whitespace-nowrap' : 'text-sm sm:text-base'
            }`}
          >
            {choice.label}
          </span>
          {choice.badge && (
            <span
              className={`inline-flex items-center rounded-full border-[1.5px] border-[#4A3525] px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${
                compact ? 'shrink-0 whitespace-nowrap' : ''
              } ${badgeTone}`}
            >
              {choice.badge}
            </span>
          )}
        </div>
        {choice.description && (
          <p className="mt-0.5 text-xs font-semibold text-[#7D6452]">
            {choice.description}
          </p>
        )}
      </div>
      <span
        aria-hidden="true"
        className="font-display text-base font-bold text-[#D47452] transition-transform group-hover:translate-x-0.5"
      >
        ▸
      </span>
    </motion.button>
  );
}
