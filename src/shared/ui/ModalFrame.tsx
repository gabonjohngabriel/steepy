import { useEffect, useRef, type ReactNode } from 'react';
import { playModalClose, playModalOpen, playTapSound } from '../utils/sound';

export interface ModalFrameProps {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: ReactNode;
  maxWidthClass?: string;
  soundEnabled?: boolean;
  children: ReactNode;
}

/** Shared Roasted Cream & Latte-Craft modal shell */
export function ModalFrame({
  open,
  onClose,
  title,
  icon,
  maxWidthClass = 'max-w-lg',
  soundEnabled = true,
  children,
}: ModalFrameProps) {
  const prevOpenRef = useRef(open);

  useEffect(() => {
    if (prevOpenRef.current === open) return;
    prevOpenRef.current = open;
    if (open) {
      playModalOpen(soundEnabled);
    } else {
      playModalClose(soundEnabled);
    }
  }, [open, soundEnabled]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="hud-safe-pad fixed inset-0 z-50 flex items-center justify-center bg-[#3B291C]/42 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`ac-panel pattern-cafe-beans animate-pop-in relative max-h-[90dvh] w-full ${maxWidthClass} flex flex-col overflow-hidden text-[#4A3525]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7]">
                {icon}
              </span>
            )}
            <div className="inline-flex min-w-0 items-center rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] px-3.5 py-0.5 shadow-[0_2px_0_rgba(74,53,37,0.2)]">
              <h2 className="font-display truncate text-lg font-bold text-[#4A3525] sm:text-xl">
                {title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onClose();
            }}
            aria-label={`Close ${title}`}
            className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
          >
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#D47452] text-[10px] font-extrabold text-[#FFFBF0]">
              B
            </span>
            <span>Close</span>
          </button>
        </div>

        <div className="px-5 sm:px-6">
          <hr className="ac-dashed-divider" />
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {children}
        </div>
      </div>
    </div>
  );
}
