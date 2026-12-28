import { useState } from 'react';
import {
  Bell,
  Building2,
  Check,
  Coffee,
  HeartPulse,
  MoreHorizontal,
  Pencil,
  VolumeX,
} from 'lucide-react';
import type { DayNightSample } from '@/shared/utils/dayNightCycle';
import type { DayCycleMode } from '@/shared/types';
import {
  DEFAULT_AMBIENCE_VOLUME,
  DEFAULT_SFX_VOLUME,
  playTapSound,
  type AmbienceMode,
} from '@/shared/utils/sound';
import { DEFAULT_MUSIC_VOLUME, type MusicMood } from '@/shared/utils/music';
import { FIGMA_ASSETS, FIGMA_COLORS, FIGMA_SHADOWS } from '@/shared/ui/figmaTokens';
import {
  BeanIcon,
  BreatheWindIcon,
  CalmLeafIcon,
  OwlPhoneIcon,
} from '@/shared/ui/icons';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';
import { CyclePhaseIcon } from './CyclePhaseIcon';
import { QuickSystemMenu } from './QuickSystemMenu';

export interface TopHudBarProps {
  effectiveView: 'health' | 'cafe' | 'tower';
  hotelName: string;
  hotelStars: number;
  certifiedStars: number;
  certOverallPct: number;
  cafeLevel: number;
  beans: number;
  activeQuizBellsCount: number;
  cycleSample: DayNightSample;
  cycleClock: string;
  cycleHour: number;
  cycleProgressPct: number;
  cycleModeLabel: string;
  dayCycleMode: DayCycleMode;
  calm: number;
  calmLabel: string;
  calmBarClass: string;
  calmIsLow: boolean;
  soundEnabled: boolean;
  sfxVolume?: number;
  ambienceVolume?: number;
  musicEnabled?: boolean;
  musicVolume?: number;
  musicMood?: MusicMood;
  ambienceMode: AmbienceMode;
  studyNotesCount: number;
  unreadNotificationsCount: number;
  claimableMilestonesCount: number;
  onRenameHotel: (name: string) => void;
  onOpenCertification?: () => void;
  onChangeView?: (view: 'health' | 'cafe' | 'tower') => void;
  onToggleCameraView: (mode: 'cafe' | 'tower') => void;
  onSetDayCycleMode: (mode: DayCycleMode) => void;
  onToggleSound: () => void;
  onChangeSfxVolume?: (volume: number) => void;
  onChangeAmbienceVolume?: (volume: number) => void;
  onToggleMusic?: () => void;
  onChangeMusicVolume?: (volume: number) => void;
  onSetAmbienceMode: (mode: AmbienceMode) => void;
  onOpenBreathe: () => void;
  onOpenNotifications?: () => void;
  onOpenNotes: () => void;
  onOpenRadialWheel: () => void;
  onOpenShortcuts?: () => void;
  onOpenDemo: () => void;
  onOpenPhone: () => void;
}

export function TopHudBar({
  effectiveView,
  hotelName,
  hotelStars,
  certifiedStars,
  certOverallPct,
  cafeLevel,
  beans,
  activeQuizBellsCount,
  cycleSample,
  cycleClock,
  cycleHour,
  cycleProgressPct,
  cycleModeLabel,
  dayCycleMode,
  calm,
  calmLabel,
  calmBarClass,
  calmIsLow,
  soundEnabled,
  sfxVolume = DEFAULT_SFX_VOLUME,
  ambienceVolume = DEFAULT_AMBIENCE_VOLUME,
  musicEnabled = true,
  musicVolume = DEFAULT_MUSIC_VOLUME,
  musicMood = 'day',
  ambienceMode,
  studyNotesCount,
  unreadNotificationsCount,
  claimableMilestonesCount,
  onRenameHotel,
  onOpenCertification,
  onChangeView,
  onToggleCameraView,
  onSetDayCycleMode,
  onToggleSound,
  onChangeSfxVolume,
  onChangeAmbienceVolume,
  onToggleMusic,
  onChangeMusicVolume,
  onSetAmbienceMode,
  onOpenBreathe,
  onOpenNotifications,
  onOpenNotes,
  onOpenRadialWheel,
  onOpenShortcuts,
  onOpenDemo,
  onOpenPhone,
}: TopHudBarProps) {
  const [editingHotelName, setEditingHotelName] = useState(false);
  const [hotelNameDraft, setHotelNameDraft] = useState(hotelName);
  const [systemMenuOpen, setSystemMenuOpen] = useState(false);

  const tap = (fn: () => void) => () => {
    playTapSound(soundEnabled);
    fn();
  };

  const commitHotelName = () => {
    const trimmed = hotelNameDraft.trim();
    if (trimmed) {
      onRenameHotel(trimmed);
    } else {
      setHotelNameDraft(hotelName);
    }
    setEditingHotelName(false);
  };

  const filledStars = Math.max(1, Math.min(5, Math.round(hotelStars)));

  return (
    <header
      aria-label="Top HUD"
      className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 sm:gap-x-2 sm:gap-y-1.5 lg:flex-nowrap [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] [@media(max-height:500px)]:items-center [@media(max-height:500px)]:gap-x-1.5 xl:grid xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] xl:items-center"
    >
      {/* LEFT ZONE: Hotel Name + ★/Lv Badge (sm+) + Compact Lv Badge (<sm/landscape) + Beans Pill */}
      <div className="pointer-events-auto flex min-w-0 shrink-0 items-center gap-1 sm:gap-1.5 justify-self-start">
        {/* Full Hotel Name + 5★ Bar (tablets & desktop, non-landscape) */}
        <div className="hotel-banner hidden flex-nowrap items-center gap-1.5 px-2 py-1 sm:flex [@media(max-height:500px)]:hidden min-[1400px]:gap-2 min-[1400px]:px-2.5 min-[1400px]:py-1.5">
          {editingHotelName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitHotelName();
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                value={hotelNameDraft}
                onChange={(e) => setHotelNameDraft(e.target.value)}
                onBlur={commitHotelName}
                maxLength={24}
                autoFocus
                aria-label="Edit hotel name"
                className="w-24 rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] px-2 py-0.5 text-xs font-extrabold text-[#4A3525] focus:outline-none min-[1400px]:w-28"
              />
              <button
                type="submit"
                aria-label="Save hotel name"
                className="flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0]"
              >
                <UiAssetImg
                  src={FIGMA_ASSETS.hud.checkBrown}
                  alt=""
                  className="h-3 w-3 object-contain"
                  fallback={<Check className="h-3 w-3 stroke-[3]" />}
                />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setHotelNameDraft(hotelName);
                setEditingHotelName(true);
              }}
              title="Click to rename your Steepy Hotel"
              className="group inline-flex cursor-pointer items-center gap-1 rounded-full px-1 py-0.5 transition-colors hover:bg-[#FFF1B8]/70"
            >
              <span className="font-display max-w-[84px] truncate text-xs font-bold text-[#4A3525] min-[1400px]:max-w-[120px] min-[1400px]:text-[13px]">
                {hotelName}
              </span>
              <Pencil className="h-2.5 w-2.5 shrink-0 text-[#7D6452] opacity-65 group-hover:opacity-100" />
            </button>
          )}

          {/* Clickable 1★–5★ Certification + Barista Lv Badge */}
          <button
            type="button"
            onClick={tap(() => onOpenCertification?.())}
            className="group flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-1 py-0.5 transition-colors hover:bg-[#FFF1B8]/80 min-[1400px]:gap-1.5"
            title={`Hotel Rating ${hotelStars.toFixed(1)}★ · Certified ${certifiedStars}★ (${certOverallPct}% toward next star) · Barista Lv.${cafeLevel} — click to inspect`}
            aria-label={`Open hotel certification (${hotelStars.toFixed(1)} stars, certified ${certifiedStars} out of 5 stars, Barista level ${cafeLevel})`}
          >
            <div className="flex flex-col items-center gap-0.5">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((starIdx) => (
                  <span
                    key={starIdx}
                    className={`text-[9.5px] leading-none min-[1400px]:text-[11px] ${
                      starIdx <= filledStars
                        ? 'text-[#E39D1E]'
                        : 'text-[#4A3525]/20'
                    }`}
                    aria-hidden="true"
                  >
                    ★
                  </span>
                ))}
              </div>
              <div className="h-1 w-11 overflow-hidden rounded-full border border-[#4A3525]/35 bg-[#EDE2CE] min-[1400px]:w-13">
                <div
                  className="h-full bg-[#6FB07B] transition-all duration-300"
                  style={{ width: `${certOverallPct}%` }}
                />
              </div>
            </div>
            <span className="rounded-full border-[1.5px] border-[#4A3525] bg-[#F6C453] px-1.5 py-0.5 text-[9.5px] leading-none font-black text-[#4A3525] tabular-nums">
              Lv.{cafeLevel}
            </span>
          </button>
        </div>

        {/* Relocated Golden Beans Pill */}
        <div
          data-testid="beans"
          style={{
            backgroundColor: FIGMA_COLORS.bellGold,
            borderColor: FIGMA_COLORS.eggshell,
            boxShadow: FIGMA_SHADOWS.cardBacking,
          }}
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border-[2.5px] px-2 ring-2 ring-[#4A3525] sm:h-8 sm:gap-1.5 sm:px-2.5 [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:px-1.5 min-[1400px]:h-9 min-[1400px]:px-3"
          title={`${Math.max(0, Math.round(beans)).toLocaleString()} Beans`}
        >
          <UiAssetImg
            src={FIGMA_ASSETS.currency.bellBagLight}
            alt="Beans"
            className="h-4 w-4 shrink-0 object-contain drop-shadow-[0_1px_0_rgba(74,53,37,0.35)] sm:h-4.5 sm:w-4.5 min-[1400px]:h-5 min-[1400px]:w-5"
            fallback={<BeanIcon size={16} />}
          />
          <span
            style={{ color: FIGMA_COLORS.offWhite }}
            className="font-display text-xs font-extrabold tracking-tight tabular-nums drop-shadow-[0_1px_0_rgba(74,53,37,0.4)] sm:text-sm min-[1400px]:text-[15px]"
          >
            {Math.max(0, Math.round(beans)).toLocaleString()}
          </span>
          <span
            style={{ color: FIGMA_COLORS.eggshell }}
            className="hidden text-[9.5px] font-black tracking-wide uppercase sm:inline [@media(max-height:500px)]:hidden"
          >
            Beans
          </span>
        </div>

        {/* Compact Lv.N Certification Button (phones & short landscape) */}
        <button
          type="button"
          onClick={tap(() => onOpenCertification?.())}
          title={`Hotel Rating ${hotelStars.toFixed(1)}★ · Certified ${certifiedStars}★ (${certOverallPct}% toward next star) · Barista Lv.${cafeLevel} — click to inspect`}
          aria-label={`Open hotel certification (Barista level ${cafeLevel}, ${hotelStars.toFixed(1)} stars)`}
          className="ac-pill-btn inline-flex h-7 shrink-0 cursor-pointer items-center justify-center bg-[#F6C453] px-1.5 text-[9.5px] leading-none font-black text-[#4A3525] tabular-nums hover:bg-[#FAD06C] sm:hidden [@media(max-height:500px)]:inline-flex"
        >
          Lv.{cafeLevel}
        </button>
      </div>

      {/* CENTER ZONE: Compact 3-Way View Switcher */}
      <nav
        aria-label="Primary views"
        className="pointer-events-auto order-last flex max-w-full basis-full justify-center justify-self-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:order-none lg:basis-auto lg:overflow-visible [@media(max-height:500px)]:order-none [@media(max-height:500px)]:basis-auto [@media(max-height:500px)]:overflow-visible [@media(pointer:coarse)]:overflow-visible"
      >
        <div className="hotel-banner inline-flex shrink-0 flex-nowrap items-center gap-0.5 p-0.5 sm:p-1 [@media(max-height:500px)]:p-0.5">
          <button
            type="button"
            aria-label="Health Hub"
            onClick={tap(() => onChangeView?.('health'))}
            className={`relative inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap transition-colors sm:h-auto sm:py-1 [@media(max-height:500px)]:h-6.5 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px] [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:top-1/2 [@media(pointer:coarse)]:after:left-1/2 [@media(pointer:coarse)]:after:h-[max(100%,44px)] [@media(pointer:coarse)]:after:w-[max(100%,44px)] [@media(pointer:coarse)]:after:-translate-x-1/2 [@media(pointer:coarse)]:after:-translate-y-1/2 [@media(pointer:coarse)]:after:content-[''] min-[1400px]:px-2.5 min-[1400px]:text-[11px] ${
              effectiveView === 'health'
                ? 'border border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0] shadow-[0_1.5px_0_#4A3525]'
                : 'text-[#7D6452] hover:text-[#4A3525]'
            }`}
          >
            <HeartPulse className="h-3 w-3 shrink-0" strokeWidth={2.6} />
            <span className="min-[480px]:hidden">Health</span>
            <span className="hidden min-[480px]:inline">Health Hub</span>
            <kbd className="touch-hide-kbd hidden rounded border border-current/35 px-1 text-[8.5px] font-black min-[1400px]:inline">
              1
            </kbd>
          </button>

          <button
            type="button"
            aria-label="Café Lobby"
            onClick={tap(() => {
              onChangeView?.('cafe');
              onToggleCameraView('cafe');
            })}
            className={`relative inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap transition-colors sm:h-auto sm:py-1 [@media(max-height:500px)]:h-6.5 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px] [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:top-1/2 [@media(pointer:coarse)]:after:left-1/2 [@media(pointer:coarse)]:after:h-[max(100%,44px)] [@media(pointer:coarse)]:after:w-[max(100%,44px)] [@media(pointer:coarse)]:after:-translate-x-1/2 [@media(pointer:coarse)]:after:-translate-y-1/2 [@media(pointer:coarse)]:after:content-[''] min-[1400px]:px-2.5 min-[1400px]:text-[11px] ${
              effectiveView === 'cafe'
                ? 'border border-[#4A3525] bg-[#D47452] text-[#FFFBF0] shadow-[0_1.5px_0_#4A3525]'
                : 'text-[#7D6452] hover:text-[#4A3525]'
            }`}
          >
            <Coffee className="h-3 w-3 shrink-0" strokeWidth={2.6} />
            <span className="min-[480px]:hidden">Café</span>
            <span className="hidden min-[480px]:inline">Café Lobby</span>
            <kbd className="touch-hide-kbd hidden rounded border border-current/35 px-1 text-[8.5px] font-black min-[1400px]:inline">
              2
            </kbd>
          </button>

          <button
            type="button"
            aria-label={
              activeQuizBellsCount > 0
                ? `Hotel Tower (${activeQuizBellsCount} quiz bells)`
                : 'Hotel Tower'
            }
            onClick={tap(() => {
              onChangeView?.('tower');
              onToggleCameraView('tower');
            })}
            className={`relative inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap transition-colors sm:h-auto sm:py-1 [@media(max-height:500px)]:h-6.5 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px] [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:top-1/2 [@media(pointer:coarse)]:after:left-1/2 [@media(pointer:coarse)]:after:h-[max(100%,44px)] [@media(pointer:coarse)]:after:w-[max(100%,44px)] [@media(pointer:coarse)]:after:-translate-x-1/2 [@media(pointer:coarse)]:after:-translate-y-1/2 [@media(pointer:coarse)]:after:content-[''] min-[1400px]:px-2.5 min-[1400px]:text-[11px] ${
              effectiveView === 'tower'
                ? 'border border-[#4A3525] bg-[#5B6FA8] text-[#FFFBF0] shadow-[0_1.5px_0_#4A3525]'
                : 'text-[#7D6452] hover:text-[#4A3525]'
            }`}
          >
            <Building2 className="h-3 w-3 shrink-0" strokeWidth={2.6} />
            <span className="min-[480px]:hidden">Tower</span>
            <span className="hidden min-[480px]:inline">Hotel Tower</span>
            <kbd className="touch-hide-kbd hidden rounded border border-current/35 px-1 text-[8.5px] font-black min-[1400px]:inline">
              3
            </kbd>
            {activeQuizBellsCount > 0 && (
              <span
                title={`${activeQuizBellsCount} upstairs room quiz bell${activeQuizBellsCount > 1 ? 's' : ''} ringing!`}
                className="animate-patience-pulse ml-0.5 inline-flex h-4 min-w-4 items-center justify-center gap-0.5 rounded-full border-[1.5px] border-[#4A3525] bg-[#F6C453] px-1 text-[9px] font-black text-[#4A3525]"
              >
                <Bell className="h-2.5 w-2.5 fill-[#4A3525]" />
                {activeQuizBellsCount}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* RIGHT ZONE: Clock · Calm+Breathe · Bell · ⋯ System Menu · Phone */}
      <div className="pointer-events-auto ml-auto flex shrink-0 flex-nowrap items-center gap-1 justify-self-end [@media(max-height:500px)]:gap-1 min-[1400px]:gap-1.5">
        {/* Live Time-of-Day Clock Pill (hidden on portrait phones to keep row 1 slim; live clock stays inside System Menu) */}
        <button
          type="button"
          data-system-menu-trigger="true"
          data-testid="day-cycle-pill"
          onClick={() => {
            playTapSound(soundEnabled);
            setSystemMenuOpen((prev) => !prev);
          }}
          title={`${cycleSample.phaseLabel} · ${cycleModeLabel} — click to open System Menu`}
          aria-label={`Time of day: ${cycleClock}, ${cycleSample.phaseLabel}, ${cycleModeLabel}`}
          className={`ac-pill-btn hidden h-8 shrink-0 cursor-pointer items-center gap-1 px-2 text-[10.5px] font-extrabold whitespace-nowrap transition-colors sm:flex [@media(max-height:500px)]:hidden min-[1400px]:h-9 min-[1400px]:text-[11px] ${
            cycleSample.isNightLike
              ? 'bg-[#2B2545]/95 text-[#FFFBF0] hover:bg-[#3C2E52]'
              : cycleSample.phase === 'dawn' || cycleSample.phase === 'sunset'
                ? 'bg-[#FFF0DB]/96 text-[#4A3525] hover:bg-[#FFE3BE]'
                : 'bg-[#FFFBF0]/96 text-[#4A3525] hover:bg-[#FFF1B8]'
          }`}
        >
          <CyclePhaseIcon
            phase={cycleSample.phase}
            className="h-3.5 w-3.5 shrink-0"
          />
          <span className="tabular-nums">{cycleClock}</span>
        </button>

        {/* Compound Calm Bar + Integrated Breathe [B] Button */}
        <div
          className="cafe-pill flex h-7 shrink-0 items-center gap-1 bg-[#FFFBF0]/96 pr-0.5 pl-1.5 sm:h-8 sm:gap-1.5 sm:pr-1 sm:pl-2 [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:gap-1 [@media(max-height:500px)]:px-1.5 min-[1400px]:h-9 min-[1400px]:gap-2 min-[1400px]:pl-2.5"
          title={`Calm ${Math.round(calm)} / 100 (${calmLabel}) — click Breathe [B] to refill`}
        >
          <div className="flex w-[44px] items-center gap-1 sm:w-[76px] sm:gap-1.5 [@media(max-height:500px)]:w-[48px] min-[1400px]:w-[96px] 2xl:w-[118px]">
            <CalmLeafIcon size={13} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-end text-[9px] leading-none font-black text-[#4A3525] sm:justify-between [@media(max-height:500px)]:justify-end min-[1400px]:text-[10px]">
                <span className="hidden truncate sm:inline [@media(max-height:500px)]:hidden">
                  {calmLabel}
                </span>
                <span className="tabular-nums">{Math.round(calm)}</span>
              </div>
              <div
                role="progressbar"
                aria-label="Calm"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(calm)}
                className="mt-0.5 h-1.5 overflow-hidden rounded-full border-[1.5px] border-[#4A3525] bg-[#EDE2CE]"
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${calmBarClass}`}
                  style={{ width: `${Math.round(calm)}%` }}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={tap(onOpenBreathe)}
            title="Take a 60-second calming breathing break (Shortcut: B)"
            aria-label="Breathe"
            className={`relative inline-flex h-5.5 min-w-5.5 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full border-[1.5px] border-[#4A3525] px-1 text-[10px] font-black text-[#4A3525] transition-colors sm:h-6 sm:min-w-6 sm:px-1.5 [@media(max-height:500px)]:h-5.5 [@media(max-height:500px)]:px-1 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:top-1/2 [@media(pointer:coarse)]:after:left-1/2 [@media(pointer:coarse)]:after:h-[max(100%,44px)] [@media(pointer:coarse)]:after:w-[max(100%,44px)] [@media(pointer:coarse)]:after:-translate-x-1/2 [@media(pointer:coarse)]:after:-translate-y-1/2 [@media(pointer:coarse)]:after:content-[''] min-[1400px]:h-6.5 ${
              calmIsLow
                ? 'animate-patience-pulse bg-[#DFF2E3] ring-2 ring-[#6FB07B]'
                : 'bg-[#EEF6EF] hover:bg-[#DFF2E3]'
            }`}
          >
            <BreatheWindIcon size={13} />
            <span className="hidden 2xl:inline">Breathe</span>
          </button>
        </div>

        {/* Notifications Bell [M] */}
        {onOpenNotifications && (
          <button
            type="button"
            onClick={tap(onOpenNotifications)}
            aria-label="Open Notifications"
            title="Notifications & Reminders (Shortcut: M)"
            className="ac-pill-btn relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center bg-[#FFFBF0] text-[#4A3525] hover:bg-[#FFF1B8] sm:h-8 sm:w-8 [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7 min-[1400px]:h-9 min-[1400px]:w-9"
          >
            <Bell
              className="h-3.5 w-3.5 min-[1400px]:h-4 min-[1400px]:w-4"
              strokeWidth={2.5}
            />
            {unreadNotificationsCount > 0 && (
              <span
                aria-label={`${unreadNotificationsCount} unread notifications`}
                className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#FF544A] px-1 text-[9px] font-black text-white"
              >
                {unreadNotificationsCount}
              </span>
            )}
          </button>
        )}

        {/* Consolidated ⋯ System Menu (Day/Night, Audio/Ambience, Notes [N], Quick Wheel [Q], Shortcuts [?], Demo) */}
        <div className="relative shrink-0">
          <button
            type="button"
            data-system-menu-trigger="true"
            onClick={() => {
              playTapSound(soundEnabled);
              setSystemMenuOpen((prev) => !prev);
            }}
            aria-label="Open System Menu"
            aria-expanded={systemMenuOpen}
            title="System Menu: Day/Night, Audio, Notes [N], Quick Wheel [Q], Shortcuts [?], Demo"
            className={`ac-pill-btn relative flex h-7 w-7 cursor-pointer items-center justify-center sm:h-8 sm:w-8 [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7 min-[1400px]:h-9 min-[1400px]:w-9 ${
              ambienceMode !== 'off'
                ? 'bg-[#DFF2E3] text-[#245130]'
                : 'bg-[#FFFBF0] text-[#4A3525] hover:bg-[#FFF1B8]'
            }`}
          >
            <MoreHorizontal
              className="h-4 w-4 min-[1400px]:h-4.5 min-[1400px]:w-4.5"
              strokeWidth={2.6}
            />
            {!soundEnabled && (
              <span
                aria-label="Sound muted"
                className="absolute -right-1 -bottom-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#4A3525] bg-[#FFFDF7] text-[#C96778]"
              >
                <VolumeX className="h-2 w-2" strokeWidth={3} />
              </span>
            )}
            {studyNotesCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#F6C453] px-1 text-[9px] font-black text-[#4A3525]">
                {studyNotesCount}
              </span>
            )}
          </button>

          <QuickSystemMenu
            open={systemMenuOpen}
            onClose={() => setSystemMenuOpen(false)}
            cycleSample={cycleSample}
            cycleClock={cycleClock}
            cycleHour={cycleHour}
            cycleProgressPct={cycleProgressPct}
            dayCycleMode={dayCycleMode}
            onSetDayCycleMode={onSetDayCycleMode}
            soundEnabled={soundEnabled}
            onToggleSound={onToggleSound}
            sfxVolume={sfxVolume}
            ambienceVolume={ambienceVolume}
            onChangeSfxVolume={onChangeSfxVolume}
            onChangeAmbienceVolume={onChangeAmbienceVolume}
            musicEnabled={musicEnabled}
            musicVolume={musicVolume}
            musicMood={musicMood}
            onToggleMusic={onToggleMusic}
            onChangeMusicVolume={onChangeMusicVolume}
            ambienceMode={ambienceMode}
            onSetAmbienceMode={onSetAmbienceMode}
            studyNotesCount={studyNotesCount}
            onOpenNotes={onOpenNotes}
            onOpenRadialWheel={onOpenRadialWheel}
            onOpenShortcuts={onOpenShortcuts}
            onOpenDemo={onOpenDemo}
          />
        </div>

        {/* OwlPhone Trigger Button [Tab] */}
        <button
          type="button"
          onClick={tap(onOpenPhone)}
          aria-label="Open OwlPhone"
          title="Open OwlPhone Menu (Shortcut: Tab)"
          className="ac-pill-btn relative flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center gap-1 bg-[#FFF1B8] px-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FDE692] sm:h-8 sm:min-w-8 sm:px-2 [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:min-w-7 [@media(max-height:500px)]:px-1.5 min-[1400px]:h-9 min-[1400px]:gap-1.5 min-[1400px]:px-2.5"
        >
          <OwlPhoneIcon size={17} />
          <span className="font-display hidden text-xs font-bold min-[1400px]:inline sm:text-[13px]">
            Phone
          </span>
          <kbd className="touch-hide-kbd hidden rounded border border-[#4A3525]/45 bg-[#FFFDF7] px-1 text-[9px] font-black text-[#7D6452] 2xl:inline">
            Tab
          </kbd>
          {claimableMilestonesCount > 0 && (
            <span
              aria-label={`${claimableMilestonesCount} claimable milestones`}
              style={{ backgroundColor: FIGMA_COLORS.notificationRed }}
              className="absolute -top-1.5 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full border-2 border-[#4A3525] px-1 text-[9px] font-black text-[#FFFFF7]"
            >
              <UiAssetImg
                src={FIGMA_ASSETS.hud.notificationDot}
                alt=""
                fallback={null}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-30"
              />
              <span className="relative z-10">{claimableMilestonesCount}</span>
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
