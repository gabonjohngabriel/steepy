import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CalendarDays,
  Coffee,
  HeartPulse,
  Smartphone,
  Store,
  Wind,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { playTapSound } from '@/shared/utils/sound';
import { FIGMA_ASSETS, FIGMA_COLORS, FIGMA_SHADOWS } from '@/shared/ui/figmaTokens';
import { KeybindPill } from '@/shared/ui/KeybindPill';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';

export type RadialActionId =
  | 'health'
  | 'breathe'
  | 'schedule'
  | 'notes'
  | 'garnish'
  | 'recipes'
  | 'shop'
  | 'phone';

export interface RadialWheelOverlayProps {
  open: boolean;
  soundEnabled?: boolean;
  onClose: () => void;
  onSelect: (action: RadialActionId) => void;
}

interface WheelItem {
  id: RadialActionId;
  label: string;
  hint: string;
  shortcut?: string;
  icon: LucideIcon;
  color: string;
  angleDeg: number;
}

const WHEEL_ITEMS: readonly WheelItem[] = [
  { id: 'health', label: 'Health', hint: 'Check-In & Vitals', shortcut: '1', icon: HeartPulse, color: '#D7EDE9', angleDeg: -90 },
  { id: 'notes', label: 'Modules', hint: 'PDF & Gemini Q&A', shortcut: 'N', icon: BookOpen, color: '#FFF1B8', angleDeg: -45 },
  { id: 'recipes', label: 'Recipes', hint: 'Tea Book', icon: Coffee, color: '#F7DEC3', angleDeg: 0 },
  { id: 'garnish', label: 'Garnish', hint: 'Pour & Fill Cup', shortcut: 'G', icon: Sparkles, color: '#E4ECC8', angleDeg: 45 },
  { id: 'breathe', label: 'Breathe', hint: '60s Reset', shortcut: 'B', icon: Wind, color: '#D5EEDB', angleDeg: 90 },
  { id: 'shop', label: 'Shop', hint: 'Decor Cart', icon: Store, color: '#F9D6DD', angleDeg: 135 },
  { id: 'schedule', label: 'Schedule', hint: 'GCal & Auto-Quiz', shortcut: 'C', icon: CalendarDays, color: '#FBD9CE', angleDeg: 180 },
  { id: 'phone', label: 'OwlPhone', hint: 'All Apps', shortcut: 'Tab', icon: Smartphone, color: '#D9E1F7', angleDeg: -135 },
] as const;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export function RadialWheelOverlay({
  open,
  soundEnabled = true,
  onClose,
  onSelect,
}: RadialWheelOverlayProps) {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  // Keep latest activeIdx in a ref so the keyboard listener NEVER resets hover state!
  const activeIdxRef = useRef(activeIdx);
  activeIdxRef.current = activeIdx;

  // Reset to top slice ONLY when the wheel transitions open
  useEffect(() => {
    if (open) {
      setActiveIdx(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const lower = e.key.toLowerCase();
      if (e.key === 'Escape' || lower === 'q' || lower === 'b') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (i + 1) % WHEEL_ITEMS.length);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (i - 1 + WHEEL_ITEMS.length) % WHEEL_ITEMS.length);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        playTapSound(soundEnabled);
        onSelect(WHEEL_ITEMS[activeIdxRef.current].id);
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, onClose, onSelect, soundEnabled]);

  const activeItem = WHEEL_ITEMS[activeIdx] ?? WHEEL_ITEMS[0];
  const radius = 122;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="radial-wheel-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="hud-safe-pad fixed inset-0 z-50 flex items-center justify-center"
          onClick={onClose}
        >
          {/* Warm translucent backdrop */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 bg-[#2E1E14]/45 backdrop-blur-[2px]"
          />

          {/* Circular 8-slice Cozy Quick-Access Wheel */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Quick Access Wheel"
            initial={{ opacity: 0, scale: 0.82 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.86 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex h-[min(340px,86vw,86dvh)] w-[min(340px,86vw,86dvh)] items-center justify-center select-none sm:h-[min(372px,86dvh)] sm:w-[min(372px,86dvh)]"
          >
            {/* Outer Espresso Rim + Eggshell Track */}
            <div
              style={{
                backgroundColor: 'rgba(74, 53, 37, 0.92)',
                boxShadow: '0 16px 40px rgba(42, 28, 18, 0.45)',
              }}
              className="absolute inset-0 rounded-full border-[4px] border-[#FFFBE7] p-3"
            >
              <div
                className="h-full w-full rounded-full border-2 border-dashed border-[#FFFBE7]/35"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,251,231,0.18) 0%, rgba(74,53,37,0.45) 70%, rgba(56,38,25,0.8) 100%)',
                }}
              />
            </div>

            {/* Rotating Golden Pointer Arrow */}
            <motion.div
              aria-hidden="true"
              animate={{ rotate: activeItem.angleDeg }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="pointer-events-none absolute z-10 flex items-center justify-center"
              style={{ width: 170, height: 40 }}
            >
              <div className="ml-auto flex items-center pr-1">
                <UiAssetImg
                  src={FIGMA_ASSETS.dialog.pointerRight}
                  alt=""
                  className="h-7 w-7 object-contain drop-shadow-[0_2px_0_rgba(42,28,18,0.65)]"
                  fallback={
                    <span className="text-xl font-black text-[#FFCC00]">▶</span>
                  }
                />
              </div>
            </motion.div>

            {/* Inner Cream Hub */}
            <div
              style={{
                backgroundColor: FIGMA_COLORS.eggshell,
                boxShadow: FIGMA_SHADOWS.softFloat,
              }}
              className="relative z-20 flex h-[120px] w-[120px] flex-col items-center justify-center rounded-full border-[3.5px] border-[#4A3525] p-2 text-center"
            >
              <UiAssetImg
                src={FIGMA_ASSETS.dialog.menuBox}
                alt=""
                fallback={null}
                className="pointer-events-none absolute inset-1.5 h-[calc(100%-12px)] w-[calc(100%-12px)] rounded-full object-cover opacity-15"
              />
              <span
                data-testid="radial-hub-label"
                className="font-display relative z-10 text-sm font-bold text-[#4A3525]"
              >
                {activeItem.label}
              </span>
              <span className="relative z-10 mt-0.5 text-[10px] font-extrabold text-[#7D6452]">
                {activeItem.hint}
              </span>
              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onClose();
                }}
                className="relative z-10 mt-1.5 inline-flex cursor-pointer items-center gap-1 rounded-full border-[1.5px] border-[#4A3525] bg-[#FFF1B8] px-2 py-0.5 text-[9px] font-black text-[#4A3525] hover:bg-[#FFCC00]"
              >
                <span>Q</span>
                <span>· Close</span>
              </button>
            </div>

            {/* 8 Radial Launcher Slices */}
            {WHEEL_ITEMS.map((item, idx) => {
              const rad = (item.angleDeg * Math.PI) / 180;
              const x = Math.cos(rad) * radius;
              const y = Math.sin(rad) * radius;
              const Icon = item.icon;
              const isActive = idx === activeIdx;

              return (
                <div
                  key={item.id}
                  style={{
                    left: `calc(50% + ${x}px)`,
                    top: `calc(50% + ${y}px)`,
                  }}
                  className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                >
                  <motion.button
                    type="button"
                    aria-label={`${item.label} (${item.hint})`}
                    aria-current={isActive ? 'true' : undefined}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onPointerEnter={() => setActiveIdx(idx)}
                    onFocus={() => setActiveIdx(idx)}
                    onClick={() => {
                      playTapSound(soundEnabled);
                      onSelect(item.id);
                    }}
                    whileHover={{ scale: 1.12 }}
                    whileTap={{ scale: 0.94 }}
                    style={{
                      backgroundColor: isActive ? '#FFCC00' : item.color,
                      boxShadow: isActive
                        ? '0 5px 0 #4A3525, 0 0 0 3px rgba(255, 204, 0, 0.45)'
                        : '0 3px 0 #4A3525',
                    }}
                    className="relative flex h-[70px] w-[70px] cursor-pointer flex-col items-center justify-center rounded-full border-[2.5px] border-[#4A3525] text-[#4A3525] transition-colors sm:h-[76px] sm:w-[76px]"
                  >
                    <Icon className="h-5 w-5" strokeWidth={2.5} />
                    <span className="font-display mt-0.5 text-[10px] leading-tight font-bold">
                      {item.label}
                    </span>
                    {item.shortcut && (
                      <KeybindPill
                        keys={item.shortcut}
                        className="absolute -top-1 -right-1 text-[8px] px-1 py-0.2"
                      />
                    )}
                  </motion.button>
                </div>
              );
            })}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
