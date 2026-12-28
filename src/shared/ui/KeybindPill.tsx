import type { ReactNode } from 'react';

export interface KeybindPillProps {
  keys: string;
  className?: string;
  subtle?: boolean;
  children?: ReactNode;
}

/**
 * Tactile Animal Crossing-styled inline keyboard shortcut pill rendered
 * beside buttons, tabs, and actions across the Health Hub and Cozy World.
 */
export function KeybindPill({
  keys,
  className = '',
  subtle = false,
  children,
}: KeybindPillProps) {
  return (
    <kbd
      aria-hidden="true"
      className={`touch-hide-kbd inline-flex shrink-0 items-center justify-center rounded-md border font-mono text-[9.5px] leading-none font-black tracking-tight [@media(pointer:coarse)]:hidden ${
        subtle
          ? 'border-[#4A3525]/30 bg-[#FFFDF7]/85 px-1.5 py-0.5 text-[#7D6452]'
          : 'border-[#4A3525]/55 bg-[#FFFDF7] px-1.5 py-0.5 text-[#4A3525] shadow-[0_1.5px_0_rgba(74,53,37,0.28)]'
      } ${className}`}
    >
      {children ?? keys}
    </kbd>
  );
}
