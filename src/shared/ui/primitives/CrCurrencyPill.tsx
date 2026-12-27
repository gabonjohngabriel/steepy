import { motion } from 'framer-motion';
import { BeanIcon } from '../icons';
import { AC_POP_SPRING } from './springs';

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
