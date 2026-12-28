import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';
import { KeybindPill } from '@/shared/ui/KeybindPill';

export interface ShortcutLegendModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: readonly {
  title: string;
  items: readonly { key: string; label: string }[];
}[] = [
  {
    title: 'Primary Views',
    items: [
      { key: '1', label: 'Health Hub (Primary)' },
      { key: '2', label: 'Café Lobby (Auto-Cozy)' },
      { key: '3', label: 'Hotel Tower (3D)' },
      { key: 'T', label: "Today's Check-In tab" },
      { key: 'V', label: 'Share for Visit (Vitals)' },
    ],
  },
  {
    title: 'Care, Study & Tools',
    items: [
      { key: 'B', label: '60s Breathing Break' },
      { key: 'M', label: 'Notifications & Test' },
      { key: 'C', label: 'Schedule & Modules' },
      { key: 'N', label: 'Uploaded Modules' },
      { key: 'Q', label: 'Quick-Access Wheel' },
      { key: 'Tab', label: 'OwlPhone & Milestones' },
    ],
  },
  {
    title: 'Café & Hotel Controls',
    items: [
      { key: 'Space', label: 'Hold to Pour Tea' },
      { key: '1–6', label: 'Pick Tea Base / Topping' },
      { key: 'Esc', label: 'Cancel Placement / Close' },
      { key: '?', label: 'Show This Guide' },
    ],
  },
];

export function ShortcutLegendModal({
  open,
  onClose,
}: ShortcutLegendModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === '?') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="shortcut-legend-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="hud-safe-pad fixed inset-0 z-50 flex items-center justify-center bg-[#3B291C]/45 backdrop-blur-[2px]"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard Shortcuts"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="ac-panel max-h-[90dvh] w-full max-w-lg overflow-y-auto bg-[#FFFBF0] p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#4A3525] bg-[#FFF1B8]">
                  <Keyboard className="h-4.5 w-4.5 text-[#4A3525]" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#4A3525]">
                    Keyboard Shortcuts
                  </h2>
                  <p className="text-[11px] font-semibold text-[#7D6452]">
                    Quick, calm navigation without hunting for buttons.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shortcuts guide"
                className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFFDF7] px-2.5 py-1 text-xs font-bold text-[#4A3525]"
              >
                <KeybindPill keys="Esc" subtle />
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <hr className="ac-dashed-divider my-3.5" />

            <div className="grid gap-3.5 sm:grid-cols-2">
              {SHORTCUT_GROUPS.map((group) => (
                <div
                  key={group.title}
                  className="rounded-2xl border-2 border-[#4A3525]/20 bg-[#FFFDF7] p-3"
                >
                  <h3 className="text-[10px] font-black tracking-wider text-[#7D6452] uppercase">
                    {group.title}
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {group.items.map((item) => (
                      <li
                        key={item.key}
                        className="flex items-center justify-between gap-2 text-xs font-bold text-[#4A3525]"
                      >
                        <span className="truncate">{item.label}</span>
                        <KeybindPill keys={item.key} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
