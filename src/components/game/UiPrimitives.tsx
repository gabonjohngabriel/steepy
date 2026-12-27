import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BeanIcon, StarBadgeIcon } from './CafeIcons';
import { PawCursor } from './UiAssetImg';

const AC_SPRING = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.85,
} as const;

const AC_POP_SPRING = {
  type: 'spring',
  stiffness: 440,
  damping: 26,
  mass: 0.7,
} as const;

/* ============================================================================
 * AcModalShell
 * - Scalloped warm butter-cream modal wrapper with tilted/pill header,
 *   subtle coffee-bean watermark, Animal Crossing "B Close" pill,
 *   framer-motion spring entrance, and accessible Escape key dismissal.
 * ========================================================================== */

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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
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

/* ============================================================================
 * AcDialogueBox & AcChoiceBubble
 * - Faithful Animal Crossing Dialog (node-id=3-121):
 *   - Organic cloud-curved cream bubble, optional `anchor="bottom"` docking,
 *   - Tilted pastel speaker pill perched top-left,
 *   - Optional `typewriterText` reveal (click bubble to finish instantly) +
 *     tiny bouncing triangle continue cursor,
 *   - Floating butter-yellow AcChoiceBubble options with bobbing <PawCursor />.
 * ========================================================================== */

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

export interface AcDialogueBoxProps {
  speaker: string;
  speakerColor?: string;
  portrait?: ReactNode;
  children?: ReactNode;
  /** Optional text revealed with a cozy typewriter effect; click bubble to skip */
  typewriterText?: string;
  /** Docks cleanly at bottom-center so the 3D scene remains visible above */
  anchor?: 'inline' | 'bottom';
  /** Vertical alignment of the speech bubble relative to right-side choice buttons on md+ */
  align?: 'end' | 'center' | 'stretch';
  /** Renders tighter, single-line choice bubbles on the right side */
  compactChoices?: boolean;
  choices?: readonly AcDialogueChoice[];
  footer?: ReactNode;
  className?: string;
}

const DIALOGUE_ALIGN_CLASSES: Record<
  NonNullable<AcDialogueBoxProps['align']>,
  string
> = {
  end: 'md:items-end',
  center: 'md:items-center',
  stretch: 'md:items-stretch',
};

export function AcDialogueBox({
  speaker,
  speakerColor,
  portrait,
  children,
  typewriterText,
  anchor = 'inline',
  align = 'end',
  compactChoices = false,
  choices,
  footer,
  className = '',
}: AcDialogueBoxProps) {
  const [revealedCount, setRevealedCount] = useState(
    typewriterText ? 0 : Number.MAX_SAFE_INTEGER
  );

  useEffect(() => {
    if (!typewriterText) {
      setRevealedCount(Number.MAX_SAFE_INTEGER);
      return;
    }
    setRevealedCount(0);
    const id = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= typewriterText.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 18);
    return () => window.clearInterval(id);
  }, [typewriterText]);

  const isTyping =
    Boolean(typewriterText) && revealedCount < (typewriterText?.length ?? 0);

  const handleBubbleClick = () => {
    if (isTyping && typewriterText) {
      setRevealedCount(typewriterText.length);
    }
  };

  const anchorClass =
    anchor === 'bottom'
      ? 'mx-auto w-full max-w-3xl pb-1'
      : '';

  return (
    <div
      className={`flex flex-col gap-3 md:flex-row ${DIALOGUE_ALIGN_CLASSES[align]} ${anchorClass} ${className}`}
    >
      {/* Main organic cloud dialogue box */}
      <div
        onClick={handleBubbleClick}
        className={`ac-dialogue pattern-cafe-beans relative flex-1 px-5 pt-7 pb-5 sm:px-6 ${
          align === 'stretch' ? 'flex flex-col justify-center' : ''
        }`}
      >
        {/* Perched tilted speaker name pill */}
        <div
          className="ac-speaker-pill absolute -top-4 left-5 text-sm sm:text-base"
          style={speakerColor ? { background: speakerColor } : undefined}
        >
          <span>{speaker}</span>
        </div>

        <div className="flex items-start gap-3.5">
          {portrait && <div className="shrink-0">{portrait}</div>}
          <div className="min-w-0 flex-1 text-sm leading-relaxed font-semibold text-[#4A3525] sm:text-[15px]">
            {typewriterText && (
              <p className="font-display mb-1.5 text-base font-bold text-[#4A3525] sm:text-lg">
                {typewriterText.slice(0, revealedCount)}
              </p>
            )}
            {children}
          </div>
        </div>

        {footer && <div className="mt-4">{footer}</div>}

        {/* Tiny Animal Crossing bouncing continue triangle */}
        <motion.span
          aria-hidden="true"
          animate={{ y: [0, 3.5, 0] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute right-5 bottom-2.5 text-xs font-extrabold text-[#D47452]"
        >
          ▼
        </motion.span>
      </div>

      {/* Optional right-side floating Animal Crossing choice bubbles */}
      {choices && choices.length > 0 && (
        <div
          className={`flex w-full shrink-0 flex-col ${
            compactChoices ? 'gap-2 md:w-[19.5rem]' : 'gap-2.5 md:w-72'
          }`}
        >
          {choices.map((choice) => (
            <AcChoiceBubble
              key={choice.id}
              choice={choice}
              compact={compactChoices}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * CrCurrencyPill
 * - Cookie Run–style caramel-topped & latte-foam-rimmed Beans counter bar
 *   with BeanIcon and tabular spring-animated amount.
 * ========================================================================== */

export interface CrCurrencyPillProps {
  amount: number;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
}

const PILL_SIZE_STYLES = {
  sm: { icon: 20, text: 'text-sm', pad: 'px-2.5 py-1' },
  md: { icon: 24, text: 'text-base', pad: 'px-3.5 py-1.5' },
  lg: { icon: 28, text: 'text-xl', pad: 'px-4 py-2' },
} as const;

export function CrCurrencyPill({
  amount,
  label = 'Beans',
  size = 'md',
  className = '',
  onClick,
}: CrCurrencyPillProps) {
  const cfg = PILL_SIZE_STYLES[size];
  const formatted = Math.max(0, Math.round(amount)).toLocaleString();

  const inner = (
    <>
      <span className="flex shrink-0 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
        <BeanIcon size={cfg.icon} />
      </span>
      <div className="flex items-baseline gap-1.5 pr-1">
        <motion.span
          key={formatted}
          initial={{ scale: 1.18, y: -2 }}
          animate={{ scale: 1, y: 0 }}
          transition={AC_POP_SPRING}
          className={`font-display font-bold tracking-tight text-[#4A3525] tabular-nums ${cfg.text}`}
        >
          {formatted}
        </motion.span>
        {label && (
          <span className="text-[11px] font-extrabold tracking-wide text-[#7D6452] uppercase">
            {label}
          </span>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`${formatted} ${label}`}
        className={`cr-bean-bar cursor-pointer select-none transition-transform hover:-translate-y-0.5 active:translate-y-0.5 ${cfg.pad} ${className}`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div
      aria-label={`${formatted} ${label}`}
      className={`cr-bean-bar select-none ${cfg.pad} ${className}`}
    >
      {inner}
    </div>
  );
}

/* ============================================================================
 * MilestoneBadgeCard
 * - Animal Crossing Nook-Miles–style organic scalloped-pebble stamp medallion
 *   with circular progress ring, glowing cobalt-indigo claimable state,
 *   current/target pill, +reward Bean badge, and bouncy "Claim!" pill.
 * ========================================================================== */

export interface MilestoneBadgeCardProps {
  title: string;
  description: string;
  icon: ReactNode;
  current: number;
  target: number;
  rewardBeans: number;
  claimed: boolean;
  onClaim?: () => void;
  accentHex?: string;
  className?: string;
}

export function MilestoneBadgeCard({
  title,
  description,
  icon,
  current,
  target,
  rewardBeans,
  claimed,
  onClaim,
  accentHex = '#6FB07B',
  className = '',
}: MilestoneBadgeCardProps) {
  const safeTarget = Math.max(1, target);
  const clampedCurrent = Math.max(0, Math.min(safeTarget, current));
  const ratio = clampedCurrent / safeTarget;
  const isReady = clampedCurrent >= safeTarget && !claimed;

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - ratio);

  return (
    <div
      style={{
        borderRadius: '34px 30px 36px 32px / 28px 34px 30px 36px',
      }}
      className={`relative flex flex-col items-center border-[3px] p-4 text-center transition-transform ${
        isReady
          ? 'border-[#33468C] bg-gradient-to-b from-[#EDF2FF] via-[#FFFDF7] to-[#E6ECFF] shadow-[0_6px_0_rgba(51,70,140,0.32),0_0_22px_rgba(91,111,168,0.32)]'
          : claimed
            ? 'border-[#4A3525]/70 bg-[#FFFBF0]/92 shadow-[0_4px_0_rgba(74,53,37,0.18)]'
            : 'border-[#4A3525] bg-[#FFFDF7]/96 shadow-[0_5px_0_rgba(74,53,37,0.22),inset_0_2px_0_rgba(255,255,255,0.9)]'
      } ${className}`}
    >
      {/* Reward pill top-right */}
      <div
        className={`absolute top-2.5 right-3 inline-flex items-center gap-1 rounded-full border-[1.8px] px-2 py-0.5 text-[11px] font-extrabold shadow-[0_1.5px_0_rgba(74,53,37,0.2)] ${
          isReady
            ? 'border-[#33468C] bg-[#5B6FA8] text-[#FFFBF0]'
            : 'border-[#4A3525] bg-[#FFF5E1] text-[#4A3525]'
        }`}
      >
        <BeanIcon size={14} />
        <span>+{rewardBeans}</span>
      </div>

      {/* Circular Nook-Miles progress medallion */}
      <div className="relative mt-2 flex h-20 w-20 items-center justify-center">
        <svg
          viewBox="0 0 80 80"
          className="h-full w-full -rotate-90"
          aria-hidden="true"
        >
          {/* Outer stamp ring */}
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="#FFFBF0"
            stroke={isReady ? '#33468C' : '#4A3525'}
            strokeWidth="10"
          />
          {/* Cream track */}
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="#EDE2CE"
            strokeWidth="6.5"
          />
          {/* Progress arc */}
          <motion.circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke={isReady ? '#5B6FA8' : claimed ? '#F6C453' : accentHex}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: strokeOffset }}
            transition={AC_SPRING}
          />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center">
          {icon}
        </div>
      </div>

      {/* Progress count pill */}
      <span
        className={`z-10 -mt-2 inline-flex items-center rounded-full border-2 px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums shadow-[0_2px_0_rgba(74,53,37,0.2)] ${
          isReady
            ? 'border-[#33468C] bg-[#D9E1F7] text-[#283770]'
            : 'border-[#4A3525] bg-[#FFFDF7] text-[#4A3525]'
        }`}
      >
        {clampedCurrent}/{safeTarget}
      </span>

      <h3 className="font-display mt-2.5 text-sm font-bold text-[#4A3525]">
        {title}
      </h3>
      <p className="mt-1 text-xs leading-snug font-semibold text-[#7D6452]">
        {description}
      </p>

      {/* Action / Status footer */}
      <div className="mt-3 w-full">
        {claimed ? (
          <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border-2 border-[#4A3525]/35 bg-[#F7EFE0] px-3 py-1.5 text-xs font-extrabold text-[#7D6452]">
            <StarBadgeIcon size={16} />
            <span>Stamped</span>
          </div>
        ) : isReady ? (
          <motion.button
            type="button"
            onClick={onClaim}
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
            className="ac-pill-btn inline-flex w-full cursor-pointer items-center justify-center gap-1.5 bg-[#F6C453] px-3 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FAD06C]"
          >
            <BeanIcon size={15} />
            <span>Claim!</span>
          </motion.button>
        ) : (
          <div className="inline-flex w-full items-center justify-center rounded-full border-2 border-dashed border-[#4A3525]/25 bg-[#FFFBF0] px-3 py-1.5 text-[11px] font-bold text-[#7D6452]">
            In progress
          </div>
        )}
      </div>
    </div>
  );
}
