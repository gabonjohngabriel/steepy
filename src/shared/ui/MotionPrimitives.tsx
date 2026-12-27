import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Snappy, Figma Smart-Animate style spring presets tuned for
 * Steep & Pause's warm storybook café aesthetic.
 */
export const FIGMA_SPRING = {
  type: 'spring',
  stiffness: 340,
  damping: 32,
  mass: 0.85,
} as const;

export const FIGMA_FAST_SPRING = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.7,
} as const;

/* ============================================================================
 * RightSideDrawer
 * - Right-docked storybook drawer that slides in with FIGMA_SPRING.
 * - ZERO backdrop blur and ZERO dark dimming so the live 3D courtyard,
 *   Owl, and Lantern on the left stay 100% crisp and unobstructed.
 * - Supports click-outside dismissal via a transparent catch layer and Escape.
 * ========================================================================== */

export interface RightSideDrawerProps {
  open: boolean;
  onClose: () => void;
  widthClassName?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

export function RightSideDrawer({
  open,
  onClose,
  widthClassName = 'w-full sm:w-[440px] md:w-[480px]',
  ariaLabel = 'Side panel',
  children,
}: RightSideDrawerProps) {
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
        <div className="fixed inset-0 z-40 pointer-events-none flex justify-end">
          {/* Transparent click-outside catch layer — NO blur, NO dark dimming */}
          <div
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 pointer-events-auto bg-transparent"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            initial={{ x: '100%', opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.6 }}
            transition={FIGMA_SPRING}
            className={`relative z-10 pointer-events-auto h-full max-h-screen flex flex-col overflow-hidden bg-[#FBF6EC] text-[#241C18] border-l-[2.5px] border-[#241C18] sm:rounded-l-[24px] shadow-[-4px_0px_0px_rgba(36,28,24,0.9),-14px_0px_32px_rgba(36,28,24,0.14)] ${widthClassName}`}
          >
            {children}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ============================================================================
 * CenterSpringModal
 * - Centered storybook modal with snappy spring scale + y entrance.
 * - Supports Escape key and click-outside dismissal.
 * ========================================================================== */

export interface CenterSpringModalProps {
  open: boolean;
  onClose: () => void;
  maxWidthClassName?: string;
  children: React.ReactNode;
}

export function CenterSpringModal({
  open,
  onClose,
  maxWidthClassName = 'max-w-lg',
  children,
}: CenterSpringModalProps) {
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          {/* Warm soft scrim */}
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="fixed inset-0 bg-[#241C18]/30"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={FIGMA_SPRING}
            className={`relative z-10 w-full ${maxWidthClassName} max-h-[90vh] flex flex-col overflow-hidden bg-[#FBF6EC] text-[#241C18] border-[2.5px] border-[#241C18] rounded-[24px] shadow-[5px_6px_0px_rgba(36,28,24,0.92)]`}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ============================================================================
 * MorphTabBar
 * - Shared-element spring pill morphing between tabs via Framer Motion layoutId.
 * ========================================================================== */

export interface MorphTabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface MorphTabBarProps<T extends string> {
  tabs: readonly MorphTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  className?: string;
}

export function MorphTabBar<T extends string>({
  tabs,
  activeId,
  onChange,
  layoutId,
  className = '',
}: MorphTabBarProps<T>) {
  return (
    <div
      role="tablist"
      className={`inline-flex items-center gap-1 p-1 rounded-full bg-[#F3EAD9] border-2 border-[#241C18] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative z-0 flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold tracking-tight transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B84B] ${
              isActive
                ? 'text-[#241C18]'
                : 'text-[#655952] hover:text-[#241C18]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={FIGMA_FAST_SPRING}
                className="absolute inset-0 -z-10 rounded-full bg-[#FFFDF8] border-2 border-[#241C18] shadow-[2px_2.5px_0px_#241C18]"
              />
            )}
            {tab.icon && (
              <span className="shrink-0 flex items-center" aria-hidden="true">
                {tab.icon}
              </span>
            )}
            <span className="truncate">{tab.label}</span>
            {tab.badge !== undefined && tab.badge !== '' && (
              <span
                className={`ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold border border-[#241C18] ${
                  isActive
                    ? 'bg-[#F2B84B] text-[#241C18]'
                    : 'bg-[#FBF6EC] text-[#655952]'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================================
 * StaggerList & StaggerItem
 * - Smooth 35ms staggered spring card entrances.
 * ========================================================================== */

const staggerListVariants = {
  hidden: {},
  visible: (staggerDelay: number) => ({
    transition: {
      staggerChildren: staggerDelay,
      delayChildren: 0.02,
    },
  }),
};

const staggerItemVariants = {
  hidden: {
    opacity: 0,
    y: 10,
    scale: 0.97,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: FIGMA_FAST_SPRING,
  },
};

export interface StaggerListProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
}

export function StaggerList({
  children,
  className = '',
  staggerDelay = 0.035,
}: StaggerListProps) {
  return (
    <motion.div
      variants={staggerListVariants}
      custom={staggerDelay}
      initial="hidden"
      animate="visible"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
}

export function StaggerItem({ children, className = '' }: StaggerItemProps) {
  return (
    <motion.div variants={staggerItemVariants} className={className}>
      {children}
    </motion.div>
  );
}

/* ============================================================================
 * AnimatedScoreArc
 * - SVG semi-circular spring-animated progress gauge (score 0..100).
 * ========================================================================== */

export interface AnimatedScoreArcProps {
  score: number;
  colorHex: string;
  label: string;
  sublabel?: string;
  size?: number;
  className?: string;
}

export function AnimatedScoreArc({
  score,
  colorHex,
  label,
  sublabel,
  size = 156,
  className = '',
}: AnimatedScoreArcProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const ratio = clamped / 100;

  // Semi-circular arc geometry inside a 160x104 viewBox
  const cx = 80;
  const cy = 84;
  const radius = 60;
  const arcPath = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`;

  const height = Math.round(size * 0.68);

  return (
    <div
      className={`inline-flex flex-col items-center justify-center select-none ${className}`}
      role="meter"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="relative" style={{ width: size, height }}>
        <svg
          viewBox="0 0 160 108"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          {/* Outer espresso ink frame behind track */}
          <path
            d={arcPath}
            fill="none"
            stroke="#241C18"
            strokeWidth={18}
            strokeLinecap="round"
          />

          {/* Warm cream inner track */}
          <path
            d={arcPath}
            fill="none"
            stroke="#F3EAD9"
            strokeWidth={13}
            strokeLinecap="round"
          />

          {/* Spring-animated score fill arc */}
          <motion.path
            d={arcPath}
            fill="none"
            stroke={colorHex}
            strokeWidth={13}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: ratio }}
            transition={FIGMA_SPRING}
          />

          {/* Subtle tick marks at 0%, 50%, 100% */}
          <circle cx={cx - radius} cy={cy} r={2} fill="#241C18" opacity={0.45} />
          <circle cx={cx} cy={cy - radius} r={2} fill="#241C18" opacity={0.45} />
          <circle cx={cx + radius} cy={cy} r={2} fill="#241C18" opacity={0.45} />
        </svg>

        {/* Centered numeric readout */}
        <div className="absolute inset-x-0 bottom-0.5 flex flex-col items-center leading-none">
          <motion.span
            key={clamped}
            initial={{ scale: 0.9, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={FIGMA_FAST_SPRING}
            className="font-cafe-display text-3xl font-extrabold text-[#241C18] tabular-nums"
          >
            {clamped}
          </motion.span>
          <span className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-[#655952]">
            {label}
          </span>
        </div>
      </div>

      {sublabel && (
        <span className="mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFFDF8] text-[#241C18] border-[1.5px] border-[#241C18] shadow-[1.5px_2px_0px_rgba(36,28,24,0.85)]">
          {sublabel}
        </span>
      )}
    </div>
  );
}
