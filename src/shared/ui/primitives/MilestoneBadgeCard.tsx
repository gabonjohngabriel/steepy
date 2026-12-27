import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { BeanIcon, StarBadgeIcon } from '../icons';
import { AC_SPRING } from './springs';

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
