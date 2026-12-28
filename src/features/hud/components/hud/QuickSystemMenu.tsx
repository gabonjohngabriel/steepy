import { useEffect, useRef } from 'react';
import {
  Check,
  Compass,
  FlaskConical,
  Keyboard,
  Music,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEFAULT_DAY_CYCLE_DURATION_SEC,
  type DayNightSample,
} from '@/shared/utils/dayNightCycle';
import type { DayCycleMode } from '@/shared/types';
import {
  DEFAULT_AMBIENCE_VOLUME,
  DEFAULT_SFX_VOLUME,
  playTapSound,
  type AmbienceMode,
} from '@/shared/utils/sound';
import {
  DEFAULT_MUSIC_VOLUME,
  MUSIC_TRACKS,
  type MusicMood,
} from '@/shared/utils/music';
import { FIGMA_ASSETS } from '@/shared/ui/figmaTokens';
import { NotesBookIcon } from '@/shared/ui/icons';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';
import { CyclePhaseIcon } from './CyclePhaseIcon';
import { AMBIENCE_OPTIONS, HORIZON_GRADIENT } from './hudMeta';

export interface QuickSystemMenuProps {
  open: boolean;
  onClose: () => void;
  cycleSample: DayNightSample;
  cycleClock: string;
  cycleHour: number;
  cycleProgressPct: number;
  dayCycleMode: DayCycleMode;
  onSetDayCycleMode: (mode: DayCycleMode) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  sfxVolume?: number;
  ambienceVolume?: number;
  onChangeSfxVolume?: (volume: number) => void;
  onChangeAmbienceVolume?: (volume: number) => void;
  musicEnabled?: boolean;
  musicVolume?: number;
  musicMood?: MusicMood;
  onToggleMusic?: () => void;
  onChangeMusicVolume?: (volume: number) => void;
  ambienceMode: AmbienceMode;
  onSetAmbienceMode: (mode: AmbienceMode) => void;
  studyNotesCount: number;
  onOpenNotes: () => void;
  onOpenRadialWheel: () => void;
  onOpenShortcuts?: () => void;
  onOpenDemo: () => void;
}

export function QuickSystemMenu({
  open,
  onClose,
  cycleSample,
  cycleClock,
  cycleHour,
  cycleProgressPct,
  dayCycleMode,
  onSetDayCycleMode,
  soundEnabled,
  onToggleSound,
  sfxVolume = DEFAULT_SFX_VOLUME,
  ambienceVolume = DEFAULT_AMBIENCE_VOLUME,
  onChangeSfxVolume,
  onChangeAmbienceVolume,
  musicEnabled = true,
  musicVolume = DEFAULT_MUSIC_VOLUME,
  musicMood = 'day',
  onToggleMusic,
  onChangeMusicVolume,
  ambienceMode,
  onSetAmbienceMode,
  studyNotesCount,
  onOpenNotes,
  onOpenRadialWheel,
  onOpenShortcuts,
  onOpenDemo,
}: QuickSystemMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const node = menuRef.current;
      if (!node) return;
      const target = event.target;
      if (target instanceof Node && !node.contains(target)) {
        // Ignore clicks on trigger buttons controlling this menu (handled by toggle)
        if (
          target instanceof Element &&
          target.closest('[data-system-menu-trigger="true"]')
        ) {
          return;
        }
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const tap = (fn: () => void) => () => {
    playTapSound(soundEnabled);
    fn();
  };

  return (
    <div
      ref={menuRef}
      role="dialog"
      aria-label="System menu"
      className="ac-card fixed top-[calc(var(--top-hud-h,56px)+0.35rem)] right-[max(0.75rem,var(--safe-right))] z-50 max-h-[calc(100dvh-var(--top-hud-h,56px)-1rem-var(--safe-bottom))] w-[min(19rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain bg-[#FFFBF0] p-2.5 text-left sm:p-3 lg:absolute lg:top-11 lg:right-0 lg:max-h-[75dvh] lg:w-72 [@media(max-height:500px)]:p-2"
    >
      <div className="flex items-center justify-between pb-1.5">
        <span className="font-display text-xs font-bold text-[#4A3525]">
          System Menu
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close system menu"
          className="cursor-pointer rounded-full p-0.5 text-[#7D6452] hover:bg-[#F7EFE0]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Live Day/Night Cycle Card */}
      <div
        data-testid="day-night-cycle-card"
        className={`rounded-xl border-2 border-[#4A3525] p-2.5 ${
          cycleSample.isNightLike
            ? 'bg-[#2B2545] text-[#FFFBF0]'
            : 'bg-[#FFF7E3] text-[#4A3525]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5">
            <CyclePhaseIcon
              phase={cycleSample.phase}
              className="h-4 w-4 shrink-0"
            />
            <span className="truncate text-xs font-extrabold">
              {cycleSample.phaseLabel}
            </span>
          </span>
          <span
            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-black tabular-nums ${
              cycleSample.isNightLike
                ? 'border-[#FFFBF0]/30 bg-[#FFFBF0]/12 text-[#FFFBF0]'
                : 'border-[#4A3525]/35 bg-[#FFFDF7] text-[#4A3525]'
            }`}
          >
            {cycleClock}
          </span>
        </div>

        <div className="mt-2">
          <div
            className="relative h-2.5 w-full rounded-full border-[1.5px] border-[#4A3525]/70"
            style={{ background: HORIZON_GRADIENT }}
            role="progressbar"
            aria-label="24-hour day/night cycle progress"
            aria-valuemin={0}
            aria-valuemax={24}
            aria-valuenow={Math.round(cycleHour * 10) / 10}
          >
            <span
              aria-hidden="true"
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#4A3525] bg-[#FFFBF0] shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-[left] duration-500 ease-linear"
              style={{ left: `${cycleProgressPct}%` }}
            />
          </div>
          <div
            className={`mt-1 flex justify-between text-[8.5px] font-bold tabular-nums ${
              cycleSample.isNightLike ? 'text-[#FFFBF0]/60' : 'text-[#7D6452]'
            }`}
            aria-hidden="true"
          >
            <span>00</span>
            <span>06</span>
            <span>12</span>
            <span>18</span>
            <span>24</span>
          </div>
        </div>

        <div
          className={`mt-2 grid grid-cols-2 gap-1 rounded-full border-[1.5px] p-0.5 ${
            cycleSample.isNightLike
              ? 'border-[#FFFBF0]/25 bg-[#1D1833]'
              : 'border-[#4A3525]/45 bg-[#F2E7D3]'
          }`}
          role="group"
          aria-label="Day/Night cycle pacing"
        >
          <button
            type="button"
            onClick={tap(() => onSetDayCycleMode('auto'))}
            aria-pressed={dayCycleMode === 'auto'}
            title={`Continuous ${Math.round(DEFAULT_DAY_CYCLE_DURATION_SEC / 60)}-minute cozy day cycle`}
            className={`cursor-pointer rounded-full px-2 py-1 text-[10px] font-extrabold transition-colors ${
              dayCycleMode === 'auto'
                ? 'border border-[#4A3525] bg-[#F6C453] text-[#4A3525]'
                : cycleSample.isNightLike
                  ? 'text-[#FFFBF0]/75 hover:text-[#FFFBF0]'
                  : 'text-[#7D6452] hover:text-[#4A3525]'
            }`}
          >
            Auto Cycle
          </button>
          <button
            type="button"
            onClick={tap(() => onSetDayCycleMode('realtime'))}
            aria-pressed={dayCycleMode === 'realtime'}
            title="Sync sky lighting with your local device clock"
            className={`cursor-pointer rounded-full px-2 py-1 text-[10px] font-extrabold transition-colors ${
              dayCycleMode === 'realtime'
                ? 'border border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0]'
                : cycleSample.isNightLike
                  ? 'text-[#FFFBF0]/75 hover:text-[#FFFBF0]'
                  : 'text-[#7D6452] hover:text-[#4A3525]'
            }`}
          >
            Real Clock
          </button>
        </div>
      </div>

      {/* Sound & Ambience */}
      <div className="mt-2.5 [@media(max-height:500px)]:mt-1.5">
        {onToggleMusic && (
          <div className="mb-2 rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] p-2">
            <button
              type="button"
              onClick={tap(onToggleMusic)}
              aria-label="Background Music"
              aria-pressed={musicEnabled}
              className="flex w-full cursor-pointer items-center justify-between text-xs font-extrabold text-[#4A3525]"
            >
              <span className="flex items-center gap-1.5">
                {musicEnabled ? (
                  <Music className="h-3.5 w-3.5 text-[#D47452]" strokeWidth={2.5} />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-[#C96778]" strokeWidth={2.5} />
                )}
                <span>Background Music</span>
              </span>
              <span
                className={`rounded-full border border-[#4A3525] px-2 py-0.5 text-[10px] font-black ${
                  musicEnabled
                    ? 'bg-[#6FB07B] text-[#FFFBF0]'
                    : 'bg-[#F7EFE0] text-[#7D6452]'
                }`}
              >
                {musicEnabled ? 'ON' : 'MUTED'}
              </span>
            </button>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(musicVolume * 100)}
                onChange={(e) =>
                  onChangeMusicVolume?.(Number(e.target.value) / 100)
                }
                aria-label="Music volume"
                className={`h-1.5 w-full cursor-pointer accent-[#6FB07B] ${
                  musicEnabled ? '' : 'opacity-45'
                }`}
              />
              <span className="w-8 shrink-0 text-right text-[10px] font-black text-[#7D6452] tabular-nums">
                {Math.round(musicVolume * 100)}%
              </span>
            </div>
            <div className="mt-1 truncate text-[9.5px] font-bold text-[#7D6452]">
              {MUSIC_TRACKS[musicMood].moodLabel} · {MUSIC_TRACKS[musicMood].title}
            </div>
          </div>
        )}

        <div className="rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] p-2">
          <button
            type="button"
            onClick={onToggleSound}
            className="flex w-full cursor-pointer items-center justify-between text-xs font-extrabold text-[#4A3525]"
          >
            <span className="flex items-center gap-1.5">
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" strokeWidth={2.5} />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-[#C96778]" strokeWidth={2.5} />
              )}
              <span>Café Sound Effects</span>
            </span>
            <span
              className={`rounded-full border border-[#4A3525] px-2 py-0.5 text-[10px] font-black ${
                soundEnabled
                  ? 'bg-[#6FB07B] text-[#FFFBF0]'
                  : 'bg-[#F7EFE0] text-[#7D6452]'
              }`}
            >
              {soundEnabled ? 'ON' : 'MUTED'}
            </span>
          </button>

          <div className="mt-1.5 flex items-center gap-2">
            <span className="w-10 shrink-0 text-[9.5px] font-extrabold text-[#7D6452] uppercase">
              SFX
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(sfxVolume * 100)}
              onChange={(e) =>
                onChangeSfxVolume?.(Number(e.target.value) / 100)
              }
              onPointerUp={() => playTapSound(soundEnabled)}
              onKeyUp={() => playTapSound(soundEnabled)}
              aria-label="SFX volume"
              className={`h-1.5 w-full cursor-pointer accent-[#6FB07B] ${
                soundEnabled ? '' : 'opacity-45'
              }`}
            />
            <span className="w-8 shrink-0 text-right text-[10px] font-black text-[#7D6452] tabular-nums">
              {Math.round(sfxVolume * 100)}%
            </span>
          </div>

          <div className="mt-1 flex items-center gap-2">
            <span className="w-10 shrink-0 text-[9.5px] font-extrabold text-[#7D6452] uppercase">
              Amb.
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(ambienceVolume * 100)}
              onChange={(e) =>
                onChangeAmbienceVolume?.(Number(e.target.value) / 100)
              }
              aria-label="Ambience volume"
              className={`h-1.5 w-full cursor-pointer accent-[#5B6FA8] ${
                soundEnabled ? '' : 'opacity-45'
              }`}
            />
            <span className="w-8 shrink-0 text-right text-[10px] font-black text-[#7D6452] tabular-nums">
              {Math.round(ambienceVolume * 100)}%
            </span>
          </div>
        </div>

        <div className="mt-2 text-[9.5px] font-extrabold tracking-wide text-[#7D6452] uppercase">
          Background Ambience
        </div>
        <div className="mt-1 grid grid-cols-2 gap-1">
          {AMBIENCE_OPTIONS.map((opt) => {
            const active = ambienceMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={tap(() => onSetAmbienceMode(opt.mode))}
                className={`flex cursor-pointer items-center justify-between gap-1 rounded-xl border-[1.8px] px-2 py-1 text-[10.5px] font-extrabold transition-colors ${
                  active
                    ? 'border-[#4A3525] bg-[#FFF1B8] text-[#4A3525]'
                    : 'border-[#4A3525]/20 bg-[#FFFDF7] text-[#7D6452] hover:border-[#4A3525]/45 hover:text-[#4A3525]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1 truncate">
                  <span aria-hidden="true">{opt.emoji}</span>
                  <span className="truncate">{opt.label}</span>
                </span>
                {active && (
                  <UiAssetImg
                    src={FIGMA_ASSETS.hud.checkBrown}
                    alt=""
                    className="h-3 w-3 shrink-0 object-contain"
                    fallback={<Check className="h-3 w-3 shrink-0 text-[#245130]" />}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <hr className="ac-dashed-divider my-2.5 [@media(max-height:500px)]:my-1.5" />

      {/* Consolidated Utility Actions */}
      <div className="grid grid-cols-1 gap-1 [@media(max-height:500px)]:grid-cols-2">
        <button
          type="button"
          onClick={tap(() => {
            onClose();
            onOpenNotes();
          })}
          className="flex w-full cursor-pointer items-center justify-between rounded-xl border-[1.8px] border-[#4A3525]/30 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-extrabold text-[#4A3525] hover:border-[#4A3525] hover:bg-[#FFF1B8] [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]"
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate sm:gap-2">
            <NotesBookIcon size={16} />
            <span className="truncate">Study &amp; Calm Notes</span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            {studyNotesCount > 0 && (
              <span className="rounded-full border border-[#4A3525] bg-[#F6C453] px-1.5 text-[9.5px] font-black">
                {studyNotesCount}
              </span>
            )}
            <kbd className="touch-hide-kbd rounded border border-[#4A3525]/40 bg-[#F7EFE0] px-1 text-[9px] font-black text-[#7D6452]">
              N
            </kbd>
          </span>
        </button>

        <button
          type="button"
          onClick={tap(() => {
            onClose();
            onOpenRadialWheel();
          })}
          className="flex w-full cursor-pointer items-center justify-between rounded-xl border-[1.8px] border-[#4A3525]/30 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-extrabold text-[#4A3525] hover:border-[#4A3525] hover:bg-[#FFCC00]/45 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]"
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate sm:gap-2">
            <Compass className="h-3.5 w-3.5 shrink-0 text-[#D47452]" strokeWidth={2.5} />
            <span className="truncate">Quick Wheel</span>
          </span>
          <kbd className="touch-hide-kbd rounded border border-[#4A3525]/40 bg-[#F7EFE0] px-1 text-[9px] font-black text-[#7D6452]">
            Q
          </kbd>
        </button>

        {onOpenShortcuts && (
          <button
            type="button"
            onClick={tap(() => {
              onClose();
              onOpenShortcuts();
            })}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl border-[1.8px] border-[#4A3525]/30 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-extrabold text-[#4A3525] hover:border-[#4A3525] hover:bg-[#FFF1B8] [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]"
          >
            <span className="flex min-w-0 items-center gap-1.5 truncate sm:gap-2">
              <Keyboard className="h-3.5 w-3.5 shrink-0 text-[#5B6FA8]" strokeWidth={2.5} />
              <span className="truncate">Keyboard Shortcuts</span>
            </span>
            <kbd className="touch-hide-kbd rounded border border-[#4A3525]/40 bg-[#F7EFE0] px-1 text-[9px] font-black text-[#7D6452]">
              ?
            </kbd>
          </button>
        )}

        <button
          type="button"
          onClick={tap(() => {
            onClose();
            onOpenDemo();
          })}
          className="flex w-full cursor-pointer items-center justify-between rounded-xl border-[1.8px] border-[#4A3525]/30 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-extrabold text-[#4A3525] hover:border-[#4A3525] hover:bg-[#F6C453]/35 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]"
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate sm:gap-2">
            <FlaskConical
              className="h-3.5 w-3.5 shrink-0 text-[#D47452]"
              strokeWidth={2.5}
            />
            <span className="truncate">Demo Controls</span>
          </span>
        </button>
      </div>
    </div>
  );
}
