import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellOff,
  Check,
  Clock,
  Moon,
  Sparkles,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from '../engine/notificationEngine';
import { playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';
import type  { AppNotificationItem } from '../types';
import { FIGMA_COLORS } from '@/shared/ui/figmaTokens';
import { KeybindPill } from '@/shared/ui/KeybindPill';

export interface NotificationCenterProps {
  open: boolean;
  onClose: () => void;
  onAction: (item: AppNotificationItem) => void;
  onSendTestNotification: () => void;
}

const KIND_META: Record<
  AppNotificationItem['kind'],
  { label: string; bg: string; emoji: string }
> = {
  medication: { label: 'Medication', bg: '#E1F2E4', emoji: '💊' },
  exam_quiz: { label: 'Auto-Quiz', bg: '#FFF1B8', emoji: '📚' },
  burnout_break: { label: 'Break', bg: '#DCEBFA', emoji: '🌬️' },
  morning_checkin: { label: 'Check-In', bg: '#FBE4D8', emoji: '☀️' },
};

export function NotificationCenter({
  open,
  onClose,
  onAction,
  onSendTestNotification,
}: NotificationCenterProps) {
  const notifications = useSteepStore((s) => s.notifications);
  const prefs = useSteepStore((s) => s.notificationPrefs);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const markNotificationRead = useSteepStore((s) => s.markNotificationRead);
  const clearReadNotifications = useSteepStore((s) => s.clearReadNotifications);
  const snoozeMedicationReminder = useSteepStore(
    (s) => s.snoozeMedicationReminder
  );
  const updateNotificationPrefs = useSteepStore(
    (s) => s.updateNotificationPrefs
  );

  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );

  useEffect(() => {
    if (!open) return;
    setBrowserPerm(getBrowserNotificationPermission());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const handleToggleBrowser = async () => {
    playTapSound(soundEnabled);
    if (prefs.browserEnabled) {
      updateNotificationPrefs({ browserEnabled: false });
      return;
    }
    const perm = await requestBrowserNotificationPermission();
    setBrowserPerm(perm);
    updateNotificationPrefs({ browserEnabled: perm === 'granted' });
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="notif-center-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-end bg-[#3B291C]/28 pt-[calc(var(--top-hud-h,56px)+0.5rem)] pr-[max(0.75rem,var(--safe-right))] pb-[max(0.75rem,var(--safe-bottom))] pl-[max(0.75rem,var(--safe-left))] backdrop-blur-[1.5px] sm:pr-[max(1.25rem,var(--safe-right))]"
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Notification Center"
            initial={{ opacity: 0, y: -12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="ac-panel flex max-h-[calc(100dvh-var(--top-hud-h,56px)-1.25rem-var(--safe-bottom))] w-full max-w-[min(360px,calc(100vw-var(--safe-left)-var(--safe-right)-1.5rem))] flex-col overflow-hidden bg-[#FFFBF0] p-4 [@media(max-height:500px)]:p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#FFF1B8]">
                  <Bell className="h-4 w-4 text-[#4A3525]" />
                </span>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#4A3525]">
                    Gentle Reminders ({unreadCount})
                  </h2>
                  <p className="text-[10px] font-semibold text-[#7D6452]">
                    Zero guilt · Respects quiet hours
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close notifications"
                className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFFDF7] px-2 py-1 text-[10px] font-bold text-[#4A3525]"
              >
                <span className="touch-hide-kbd">
                  <KeybindPill keys="Esc" subtle />
                </span>
                <X className="h-3 w-3" />
              </button>
            </div>

            {/* Settings Strip */}
            <div className="mt-3 grid grid-cols-2 gap-1.5 [@media(max-height:500px)]:mt-2">
              <button
                type="button"
                onClick={handleToggleBrowser}
                className={`flex min-w-0 cursor-pointer items-center justify-between gap-1 rounded-xl border-2 px-2 py-1.5 text-[10.5px] font-extrabold sm:gap-1.5 sm:px-2.5 ${
                  prefs.browserEnabled
                    ? 'border-[#4A3525] bg-[#DFF2E3] text-[#245130]'
                    : 'border-[#4A3525]/25 bg-[#FFFDF7] text-[#7D6452]'
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-1 truncate">
                  {prefs.browserEnabled ? (
                    <Bell className="h-3 w-3 shrink-0" />
                  ) : (
                    <BellOff className="h-3 w-3 shrink-0" />
                  )}
                  <span className="truncate">Browser Alerts</span>
                </span>
                <span className="shrink-0 text-[9px] font-black uppercase">
                  {browserPerm === 'unsupported'
                    ? 'N/A'
                    : prefs.browserEnabled
                      ? 'ON'
                      : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  updateNotificationPrefs({
                    quietHoursEnabled: !prefs.quietHoursEnabled,
                  });
                }}
                className={`flex min-w-0 cursor-pointer items-center justify-between gap-1 rounded-xl border-2 px-2 py-1.5 text-[10.5px] font-extrabold sm:gap-1.5 sm:px-2.5 ${
                  prefs.quietHoursEnabled
                    ? 'border-[#4A3525] bg-[#DCE3F9] text-[#2F3F72]'
                    : 'border-[#4A3525]/25 bg-[#FFFDF7] text-[#7D6452]'
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-1 truncate">
                  <Moon className="h-3 w-3 shrink-0" />
                  <span className="truncate">Quiet 10p–7a</span>
                </span>
                <span className="shrink-0 text-[9px] font-black uppercase">
                  {prefs.quietHoursEnabled ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onSendTestNotification();
                }}
                className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#F6C453] px-3 py-1 text-[10.5px] font-extrabold text-[#4A3525]"
              >
                <Sparkles className="h-3 w-3" />
                <span>Test Reminder</span>
              </button>
              {notifications.some((n) => n.read) && (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    clearReadNotifications();
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 text-[10px] font-extrabold text-[#7D6452] hover:text-[#4A3525]"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear read</span>
                </button>
              )}
            </div>

            <hr className="ac-dashed-divider my-2.5 [@media(max-height:500px)]:my-1.5" />

            {/* Inbox */}
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-0.5">
              {notifications.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[#4A3525]/20 bg-[#FFFDF7] p-5 text-center text-xs font-semibold text-[#7D6452]">
                  All quiet right now. Medication reminders, upcoming exam
                  auto-quizzes, and gentle break nudges appear here.
                </div>
              ) : (
                notifications.map((item) => {
                  const meta = KIND_META[item.kind];
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border-2 p-2.5 ${
                        item.read
                          ? 'border-[#4A3525]/18 bg-[#FFFDF7]/75 opacity-80'
                          : 'border-[#4A3525] bg-[#FFFDF7] shadow-[0_2px_0_rgba(74,53,37,0.18)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-[#4A3525]/35 px-2 py-0.5 text-[9.5px] font-black text-[#4A3525]"
                          style={{ backgroundColor: meta.bg }}
                        >
                          <span aria-hidden="true">{meta.emoji}</span>
                          <span>{meta.label}</span>
                        </span>
                        {!item.read && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(item.id)}
                            aria-label="Mark read"
                            className="cursor-pointer rounded-full p-0.5 text-[#7D6452] hover:bg-[#F7EFE0]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs font-extrabold text-[#4A3525]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug font-semibold text-[#7D6452]">
                        {item.body}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {item.actionLabel && (
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound(soundEnabled);
                              markNotificationRead(item.id);
                              onAction(item);
                            }}
                            className="ac-pill-btn cursor-pointer bg-[#6FB07B] px-2.5 py-1 text-[10px] font-extrabold text-[#FFFBF0]"
                          >
                            {item.actionLabel}
                          </button>
                        )}
                        {item.kind === 'medication' && !item.read && (
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound(soundEnabled);
                              snoozeMedicationReminder(item.id, 15);
                            }}
                            className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFF1B8] px-2.5 py-1 text-[10px] font-extrabold text-[#4A3525]"
                          >
                            <Clock className="h-3 w-3" />
                            <span>Snooze 15m</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export interface NotificationToastBannerProps {
  item: AppNotificationItem | null;
  onAction: (item: AppNotificationItem) => void;
  onSnooze: (id: string) => void;
  onDismiss: (id: string) => void;
}

/**
 * Non-blocking Animal Crossing Figma Dialog (3:121) banner for live reminders.
 */
export function NotificationToastBanner({
  item,
  onAction,
  onSnooze,
  onDismiss,
}: NotificationToastBannerProps) {
  return (
    <AnimatePresence>
      {item && (
        <motion.div
          key={`toast-banner-${item.id}`}
          initial={{ opacity: 0, y: 24, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          role="status"
          aria-live="polite"
          className="fixed right-[max(0.75rem,var(--safe-right))] bottom-[max(1rem,calc(var(--safe-bottom)+0.5rem))] left-[max(0.75rem,var(--safe-left))] z-[60] max-w-[min(340px,calc(100vw-var(--safe-left)-var(--safe-right)-1.5rem))] sm:right-[max(1rem,var(--safe-right))] sm:left-auto sm:w-full"
        >
          {/* Floating Figma Dialog Name Tag */}
          <div
            style={{
              backgroundColor: FIGMA_COLORS.subtlePink,
              color: FIGMA_COLORS.offWhite,
              transform: 'rotate(-3deg)',
            }}
            className="font-display relative z-10 -mb-2.5 ml-3 inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525] px-3 py-0.5 text-[11px] font-bold shadow-[0_2px_0_#4A3525]"
          >
            <span>{KIND_META[item.kind].emoji}</span>
            <span>{KIND_META[item.kind].label}</span>
          </div>

          <div
            style={{ backgroundColor: FIGMA_COLORS.eggshell }}
            className="rounded-3xl border-[3px] border-[#4A3525] p-3.5 pt-4 shadow-[0_8px_24px_rgba(68,33,29,0.22)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#4A3525]">
                  {item.title}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug font-semibold text-[#7D6452]">
                  {item.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(item.id)}
                aria-label="Dismiss reminder"
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#4A3525]/35 bg-[#FFFDF7] text-[#7D6452] hover:text-[#4A3525]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {item.actionLabel && (
                <button
                  type="button"
                  onClick={() => onAction(item)}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#6FB07B] px-3 py-1 text-[11px] font-extrabold text-[#FFFBF0]"
                >
                  {item.kind === 'burnout_break' && <Wind className="h-3 w-3" />}
                  <span>{item.actionLabel}</span>
                </button>
              )}
              {item.kind === 'medication' && (
                <button
                  type="button"
                  onClick={() => onSnooze(item.id)}
                  className="ac-pill-btn cursor-pointer bg-[#FFF1B8] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525]"
                >
                  Snooze 15m
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismiss(item.id)}
                className="cursor-pointer px-2 py-1 text-[10.5px] font-extrabold text-[#7D6452] hover:text-[#4A3525]"
              >
                Rest &amp; Skip
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
