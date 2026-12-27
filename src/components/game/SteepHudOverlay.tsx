import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Building2,
  Check,
  Coffee,
  FlaskConical,
  HeartPulse,
  Moon,
  MoreHorizontal,
  Pencil,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { calmBand } from '@/shared/utils/calm';
import { computeDailyHealthPulse } from '../../lib/clinicalEngine';
import {
  DEFAULT_DAY_CYCLE_DURATION_SEC,
  type DayCyclePhase,
  formatCycleClock,
  sampleDayNightLighting,
} from '@/shared/utils/dayNightCycle';
import {
  computeHotelOccupancy,
  getNextCertificationStatus,
} from '../../lib/hotelEngine';
import { evaluateMilestones } from '../../lib/sleepEngine';
import { type AmbienceMode, playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '../../store/useSteepStore';
import {
  BeanIcon,
  BreatheWindIcon,
  CalmLeafIcon,
  NotesBookIcon,
  OwlPhoneIcon,
  StarBadgeIcon,
} from '@/shared/ui/icons';
import {
  FIGMA_ASSETS,
  FIGMA_COLORS,
  FIGMA_SHADOWS,
} from '@/shared/ui/figmaTokens';
import { HintPill } from '@/shared/ui/HintPill';
import { OrderStack } from './OrderStack';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';

const CALM_STYLE = {
  bright: { bar: 'bg-[#6FB07B]', label: 'Calm' },
  dim: { bar: 'bg-[#F6C453]', label: 'Dimming' },
  low: { bar: 'bg-[#D47452]', label: 'Low' },
} as const;

const AMBIENCE_OPTIONS: readonly {
  mode: AmbienceMode;
  label: string;
  emoji: string;
}[] = [
  { mode: 'off', label: 'Off', emoji: '🔇' },
  { mode: 'rain', label: 'Gentle Rain', emoji: '🌧️' },
  { mode: 'hearth', label: 'Café Hearth', emoji: '🔥' },
  { mode: 'crickets', label: 'Night Crickets', emoji: '🌙' },
];

function CyclePhaseIcon({
  phase,
  className = 'h-3.5 w-3.5',
}: {
  phase: DayCyclePhase;
  className?: string;
}) {
  switch (phase) {
    case 'dawn':
      return <Sunrise className={`${className} text-[#E3935B]`} strokeWidth={2.5} />;
    case 'morning':
      return <Sun className={`${className} text-[#D9941E]`} strokeWidth={2.5} />;
    case 'afternoon':
      return <Sun className={`${className} text-[#D47452]`} strokeWidth={2.5} />;
    case 'sunset':
      return <Sunset className={`${className} text-[#D4625A]`} strokeWidth={2.5} />;
    case 'twilight':
      return <Moon className={`${className} text-[#8E86D8]`} strokeWidth={2.5} />;
    case 'night':
    default:
      return <Moon className={`${className} text-[#F6C453]`} strokeWidth={2.5} />;
  }
}

const HORIZON_GRADIENT =
  'linear-gradient(90deg, #1E2448 0%, #3E3A6E 18%, #F4A576 26%, #9AD0EC 38%, #77C4EA 54%, #F4B46A 72%, #DF6F63 79%, #3D3566 86%, #1E2448 100%)';

export interface SteepHudOverlayProps {
  owlToast: string | null;
  onDismissOwlToast: () => void;
  onOpenPhone: () => void;
  onOpenRadialWheel: () => void;
  onOpenBrewStation: () => void;
  onOpenBrewGuest: (guestId: string) => void;
  onClickSeatedGuest: (guestId: string) => void;
  onOpenNotes: () => void;
  onOpenBreathe: () => void;
  onOpenSleep: () => void;
  onOpenDemo: () => void;
  onResumeStudy: () => void;
  activeView?: 'health' | 'cafe' | 'tower';
  cameraViewMode: 'cafe' | 'tower';
  onChangeView?: (view: 'health' | 'cafe' | 'tower') => void;
  onToggleCameraView: (mode: 'cafe' | 'tower') => void;
  onOpenNotifications?: () => void;
  onOpenShortcuts?: () => void;
  onOpenGarnishModal?: () => void;
  unreadNotificationsCount?: number;
  onOpenCertification?: () => void;
  onTriggerScholarQuiz?: (guestId: string) => void;
  onOpenClinical?: (tab?: 'brief' | 'vitals' | 'evidence') => void;
  comboStreak?: number;
}

export function SteepHudOverlay({
  owlToast,
  onDismissOwlToast,
  onOpenPhone,
  onOpenRadialWheel,
  onOpenBrewStation,
  onOpenBrewGuest,
  onClickSeatedGuest,
  onOpenNotes,
  onOpenBreathe,
  onOpenDemo,
  onResumeStudy,
  activeView,
  cameraViewMode,
  onChangeView,
  onToggleCameraView,
  onOpenNotifications,
  onOpenShortcuts,
  onOpenGarnishModal,
  unreadNotificationsCount = 0,
  onOpenCertification,
  onTriggerScholarQuiz,
  onOpenClinical,
  comboStreak = 0,
}: SteepHudOverlayProps) {
  const effectiveView = activeView ?? cameraViewMode;
  const beans = useSteepStore((s) => s.beans);
  const calm = useSteepStore((s) => s.calm);
  const focusSip = useSteepStore((s) => s.focusSip);
  const cafeLevel = useSteepStore((s) => s.cafeLevel);
  const cafeFlow = useSteepStore((s) => s.cafeFlow);
  const hotel = useSteepStore((s) => s.hotel);
  const studyNotes = useSteepStore((s) => s.studyNotes);
  const sleepCheckIns = useSteepStore((s) => s.sleepCheckIns);
  const sleepSettings = useSteepStore((s) => s.sleepSettings);
  const clinicalVitals = useSteepStore((s) => s.clinicalVitals);
  const medicationLogs = useSteepStore((s) => s.medicationLogs);
  const cycleCheckIns = useSteepStore((s) => s.cycleCheckIns);
  const enabledHealthTrackers = useSteepStore((s) => s.enabledHealthTrackers);
  const activeCareAlert = useSteepStore((s) => s.activeCareAlert);
  const shiftsCompleted = useSteepStore((s) => s.shiftsCompleted);
  const relaxShiftsCompleted = useSteepStore((s) => s.relaxShiftsCompleted);
  const totalBreathsCompleted = useSteepStore((s) => s.totalBreathsCompleted);
  const totalNotesRead = useSteepStore((s) => s.totalNotesRead);
  const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
  const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
  const claimedMilestones = useSteepStore((s) => s.claimedMilestones);
  const dayCycleMode = useSteepStore((s) => s.dayCycleMode);
  const cycleHour = useSteepStore((s) => s.cycleHour);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const ambienceMode = useSteepStore((s) => s.ambienceMode);

  const setDayCycleMode = useSteepStore((s) => s.setDayCycleMode);
  const toggleSound = useSteepStore((s) => s.toggleSound);
  const setAmbienceMode = useSteepStore((s) => s.setAmbienceMode);
  const renameHotel = useSteepStore((s) => s.renameHotel);

  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [editingHotelName, setEditingHotelName] = useState(false);
  const [hotelNameDraft, setHotelNameDraft] = useState(hotel.hotelName);
  const [autosaveToast, setAutosaveToast] = useState(false);

  const lastAutosaveAtMs = hotel.lastAutosaveAtMs;
  useEffect(() => {
    if (!lastAutosaveAtMs) return;
    setAutosaveToast(true);
    const id = window.setTimeout(() => setAutosaveToast(false), 2600);
    return () => window.clearTimeout(id);
  }, [lastAutosaveAtMs]);

  const certStatus = useMemo(
    () => getNextCertificationStatus(hotel, beans),
    [hotel, beans]
  );
  const hotelOccupancy = useMemo(() => computeHotelOccupancy(hotel), [hotel]);

  const healthPulse = useMemo(
    () =>
      computeDailyHealthPulse({
        vitals: clinicalVitals,
        medicationLogs,
        sleepCheckIns,
        cycleCheckIns,
        enabledTrackers: enabledHealthTrackers,
        activeCareAlert,
      }),
    [
      clinicalVitals,
      medicationLogs,
      sleepCheckIns,
      cycleCheckIns,
      enabledHealthTrackers,
      activeCareAlert,
    ]
  );

  const activeQuizBellsCount = useMemo(
    () => hotel.rooms.filter((r) => r.floor >= 2 && r.quizBellActive).length,
    [hotel.rooms]
  );

  const claimableMilestonesCount = useMemo(() => {
    const hasStudy = hotel.rooms.some((r) => r.type === 'study_lounge');
    const hasSpa = hotel.rooms.some((r) => r.type === 'breathing_spa');
    const progress = evaluateMilestones({
      shiftsCompleted,
      relaxShiftsCompleted,
      breathsCompleted: totalBreathsCompleted,
      notesRead: totalNotesRead,
      sleepCheckInsCount: sleepCheckIns.length,
      bedtimeCurfewEnabled: sleepSettings.curfewEnabled,
      decorPlacedCount: placedGridDecor.length,
      totalCupsServed,
      claimedMilestones,
      unlockedFloors: hotel.unlockedFloors,
      totalHotelQuizzes: hotel.totalHotelQuizzes,
      hasStudyAndSpa: hasStudy && hasSpa,
      hotelStars: hotel.stars,
    });
    return progress.filter((m) => m.completed && !m.claimed).length;
  }, [
    shiftsCompleted,
    relaxShiftsCompleted,
    totalBreathsCompleted,
    totalNotesRead,
    sleepCheckIns.length,
    sleepSettings.curfewEnabled,
    placedGridDecor.length,
    totalCupsServed,
    claimedMilestones,
    hotel.rooms,
    hotel.unlockedFloors,
    hotel.totalHotelQuizzes,
    hotel.stars,
  ]);

  const calmStyle = CALM_STYLE[calmBand(calm)];
  const calmIsLow = calm < 60;

  const tap = (fn: () => void) => () => {
    playTapSound(soundEnabled);
    fn();
  };

  const commitHotelName = () => {
    const trimmed = hotelNameDraft.trim();
    if (trimmed) {
      renameHotel(trimmed);
    } else {
      setHotelNameDraft(hotel.hotelName);
    }
    setEditingHotelName(false);
  };

  const filledStars = Math.max(1, Math.min(5, Math.round(hotel.stars)));
  const cycleSample = useMemo(
    () => sampleDayNightLighting(cycleHour),
    [cycleHour]
  );
  const cycleClock = formatCycleClock(cycleHour);
  const cycleProgressPct = Math.max(
    0,
    Math.min(100, ((((cycleHour % 24) + 24) % 24) / 24) * 100)
  );
  const cycleModeLabel =
    dayCycleMode === 'realtime'
      ? 'Real Clock'
      : `Auto Cycle (${Math.round(DEFAULT_DAY_CYCLE_DURATION_SEC / 60)}m day)`;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* Top-center HintPill directly under the hotel bar */}
      <HintPill message={owlToast} onDone={onDismissOwlToast} />

      {/* SINGLE-ROW NON-WRAPPING 3-COLUMN TOP HUD (Balanced dead-center nav at 1280×800 and 1440×900) */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
        {/* TOP-LEFT: Café widgets ONLY in 'cafe' view; empty placeholder in 'health' & 'tower' so center stays dead-center */}
        {effectiveView === 'cafe' ? (
          <div className="flex w-full max-w-[220px] flex-col items-start gap-1.5 justify-self-start">
            {cafeFlow.mode === 'idle' && (
              <button
                type="button"
                onClick={tap(onOpenBrewStation)}
                className="ac-pill-btn pointer-events-auto inline-flex max-w-full cursor-pointer items-center gap-2 bg-[#FFFBF0]/96 px-3 py-1.5 text-left text-xs font-extrabold text-[#4A3525]"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFF1B8]">
                  <UiAssetImg
                    src={FIGMA_ASSETS.hud.bagIcon}
                    alt=""
                    className="h-3.5 w-3.5 object-contain"
                    fallback={<Coffee className="h-3.5 w-3.5 text-[#D47452]" strokeWidth={2.6} />}
                  />
                </span>
                <span className="truncate">Open Lobby Brew Bar!</span>
              </button>
            )}

            <OrderStack
              guests={cafeFlow.guests}
              mode={cafeFlow.mode}
              soundEnabled={soundEnabled}
              comboStreak={comboStreak}
              onClickSeatedGuest={onClickSeatedGuest}
              onOpenBrewGuest={onOpenBrewGuest}
              onTriggerScholarQuiz={onTriggerScholarQuiz}
            />

            {/* Compact Sideline Hotel Pulse pill while running the Overcooked! cafe */}
            <button
              type="button"
              onClick={tap(() => onToggleCameraView('tower'))}
              title="Click to inspect your automated Steepy Hotel Tower"
              className="cafe-pill pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 bg-[#FFFBF0]/92 px-2.5 py-1 text-[10px] font-extrabold text-[#4A3525] hover:bg-[#FFF1B8]"
            >
              <span className="h-2 w-2 rounded-full bg-[#4CAF6E]" />
              <span className="tabular-nums">
                Rep {Math.round(hotel.reputation)} · {hotelOccupancy.occupied}/
                {hotelOccupancy.totalBuilt} Rooms · Day {hotel.hotelDay}
              </span>
            </button>

            {/* Compact Daily Health Pulse pill */}
            <button
              type="button"
              onClick={tap(() =>
                onOpenClinical?.(
                  activeCareAlert
                    ? 'brief'
                    : healthPulse.hasLoggedToday
                      ? 'brief'
                      : 'vitals'
                )
              )}
              title={
                activeCareAlert
                  ? `${activeCareAlert.title} — click to review your 7-day e-Consulta summary`
                  : `${healthPulse.gentleNudge} — e-Consulta readiness: ${healthPulse.readinessDays}/7 days`
              }
              aria-label={`Daily Health Pulse: e-Consulta ${healthPulse.readinessDays} of 7 days${activeCareAlert ? ', care alert active' : ''}`}
              className={`cafe-pill pointer-events-auto inline-flex max-w-full cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[10px] font-extrabold whitespace-nowrap transition-colors ${
                activeCareAlert
                  ? 'border-[#C98628] bg-[#FFF1CC]/95 text-[#6B4208] hover:bg-[#FFE6A3]'
                  : 'bg-[#FFFBF0]/92 text-[#4A3525] hover:bg-[#E1F2E4]'
              }`}
            >
              <HeartPulse
                className={`h-3 w-3 shrink-0 ${
                  activeCareAlert ? 'text-[#B45E14]' : 'text-[#3F8A52]'
                }`}
                strokeWidth={2.5}
              />
              <span
                className="inline-flex shrink-0 items-center gap-1"
                aria-hidden="true"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full border border-[#4A3525]/35 ${
                    healthPulse.amBpLogged ? 'bg-[#4CAF6E]' : 'bg-[#EDE2CE]'
                  }`}
                  title="AM Blood Pressure"
                />
                <span
                  className={`h-1.5 w-1.5 rounded-full border border-[#4A3525]/35 ${
                    healthPulse.pmBpLogged ? 'bg-[#4CAF6E]' : 'bg-[#EDE2CE]'
                  }`}
                  title="PM Blood Pressure"
                />
              </span>
              {healthPulse.medsScheduledToday > 0 && (
                <span className="shrink-0 tabular-nums">
                  Meds {healthPulse.medsTakenToday}/{healthPulse.medsScheduledToday}
                </span>
              )}
              <span className="shrink-0 tabular-nums">
                {healthPulse.readinessDays}/7d
              </span>
              {activeCareAlert && (
                <span className="shrink-0 rounded-full border border-[#B45E14]/50 bg-[#FBEAD8] px-1.5 py-px text-[8.5px] font-black tracking-wide text-[#7D2418] uppercase">
                  Alert
                </span>
              )}
            </button>

            {/* Active Focus Sip Resume Pill */}
            {focusSip && (
              <button
                type="button"
                onClick={tap(onResumeStudy)}
                className="ac-pill-btn pointer-events-auto inline-flex max-w-full cursor-pointer items-center gap-1.5 bg-[#F6C453] px-3 py-1 text-[11px] font-extrabold text-[#4A3525]"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Focus Sip active</span>
              </button>
            )}
          </div>
        ) : (
          <div aria-hidden="true" />
        )}

        {/* TOP-CENTER (dead-center): Compact Steepy Hotel Banner + 1★–5★ + 3-Way Switcher */}
        <div className="pointer-events-auto shrink-0 justify-self-center">
          <div className="hotel-banner flex flex-nowrap items-center gap-1.5 px-2 py-1 min-[1400px]:gap-2 min-[1400px]:px-2.5 min-[1400px]:py-1.5">
            {/* Editable Hotel Name */}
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
                  className="w-28 rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] px-2 py-0.5 text-xs font-extrabold text-[#4A3525] focus:outline-none"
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
                  setHotelNameDraft(hotel.hotelName);
                  setEditingHotelName(true);
                }}
                title="Click to rename your Steepy Hotel"
                className="group inline-flex cursor-pointer items-center gap-1 rounded-full px-1 py-0.5 transition-colors hover:bg-[#FFF1B8]/70"
              >
                <span className="font-display max-w-[96px] truncate text-xs font-bold text-[#4A3525] min-[1400px]:max-w-[125px] min-[1400px]:text-[13px]">
                  {hotel.hotelName}
                </span>
                <Pencil className="h-2.5 w-2.5 shrink-0 text-[#7D6452] opacity-65 group-hover:opacity-100" />
              </button>
            )}

            {/* Clickable 1★–5★ Golden Stars + Certification Progress Fill */}
            <button
              type="button"
              onClick={tap(() => onOpenCertification?.())}
              className="group flex shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-full px-1 py-0.5 transition-colors hover:bg-[#FFF1B8]/80 min-[1400px]:px-1.5"
              title={`Hotel Certification: ${hotel.certifiedStars}★ (${certStatus.overallPct}% toward next star) — click to inspect`}
              aria-label={`Open hotel certification (${hotel.certifiedStars} out of 5 stars)`}
            >
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((starIdx) => (
                  <span
                    key={starIdx}
                    className={`text-[10px] leading-none min-[1400px]:text-[11px] ${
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
              <div className="h-1 w-12 overflow-hidden rounded-full border border-[#4A3525]/35 bg-[#EDE2CE] min-[1400px]:w-14">
                <div
                  className="h-full bg-[#6FB07B] transition-all duration-300"
                  style={{ width: `${certStatus.overallPct}%` }}
                />
              </div>
            </button>

            {/* Primary 3-Way Switcher: Health Hub [1] · Café Lobby [2] · Hotel Tower [3] */}
            <div className="inline-flex shrink-0 items-center rounded-full border-2 border-[#4A3525] bg-[#F7EFE0] p-0.5">
              <button
                type="button"
                onClick={tap(() => onChangeView?.('health'))}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap transition-colors min-[1400px]:px-2.5 min-[1400px]:text-[11px] ${
                  effectiveView === 'health'
                    ? 'border border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0] shadow-[0_1.5px_0_#4A3525]'
                    : 'text-[#7D6452] hover:text-[#4A3525]'
                }`}
              >
                <HeartPulse className="h-3 w-3 shrink-0" strokeWidth={2.6} />
                <span>Health Hub</span>
                <kbd className="hidden rounded border border-current/35 px-1 text-[8.5px] font-black min-[1400px]:inline">
                  1
                </kbd>
              </button>

              <button
                type="button"
                onClick={tap(() => {
                  onChangeView?.('cafe');
                  onToggleCameraView('cafe');
                })}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap transition-colors min-[1400px]:px-2.5 min-[1400px]:text-[11px] ${
                  effectiveView === 'cafe'
                    ? 'border border-[#4A3525] bg-[#D47452] text-[#FFFBF0] shadow-[0_1.5px_0_#4A3525]'
                    : 'text-[#7D6452] hover:text-[#4A3525]'
                }`}
              >
                <Coffee className="h-3 w-3 shrink-0" strokeWidth={2.6} />
                <span>Café Lobby</span>
                <kbd className="hidden rounded border border-current/35 px-1 text-[8.5px] font-black min-[1400px]:inline">
                  2
                </kbd>
              </button>

              <button
                type="button"
                onClick={tap(() => {
                  onChangeView?.('tower');
                  onToggleCameraView('tower');
                })}
                className={`relative inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap transition-colors min-[1400px]:px-2.5 min-[1400px]:text-[11px] ${
                  effectiveView === 'tower'
                    ? 'border border-[#4A3525] bg-[#5B6FA8] text-[#FFFBF0] shadow-[0_1.5px_0_#4A3525]'
                    : 'text-[#7D6452] hover:text-[#4A3525]'
                }`}
              >
                <Building2 className="h-3 w-3 shrink-0" strokeWidth={2.6} />
                <span>Hotel Tower</span>
                <kbd className="hidden rounded border border-current/35 px-1 text-[8.5px] font-black min-[1400px]:inline">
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
          </div>
        </div>

        {/* TOP-RIGHT (justify-self-end, fits cleanly at 1280×800 and expands at 1400px/2xl): Live Clock · Calm Bar · Breathe · Bell · ? · Audio · ⋯ · Q · Phone */}
        <div className="pointer-events-auto flex shrink-0 flex-nowrap items-center gap-1 justify-self-end min-[1400px]:gap-1.5">
          {/* Compact Live Time-of-Day Pill */}
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              setAudioMenuOpen(false);
              setQuickMenuOpen((prev) => !prev);
            }}
            data-testid="day-cycle-pill"
            title={`${cycleSample.phaseLabel} · ${cycleModeLabel} — click to open Day/Night Cycle options`}
            aria-label={`Time of day: ${cycleClock}, ${cycleSample.phaseLabel}, ${cycleModeLabel}`}
            className={`ac-pill-btn flex h-8 shrink-0 cursor-pointer items-center gap-1 px-1.5 text-[10.5px] font-extrabold whitespace-nowrap transition-colors min-[1400px]:h-9 min-[1400px]:px-2 min-[1400px]:text-[11px] ${
              cycleSample.isNightLike
                ? 'bg-[#2B2545]/95 text-[#FFFBF0] hover:bg-[#3C2E52]'
                : cycleSample.phase === 'dawn' || cycleSample.phase === 'sunset'
                  ? 'bg-[#FFF0DB]/96 text-[#4A3525] hover:bg-[#FFE3BE]'
                  : 'bg-[#FFFBF0]/96 text-[#4A3525] hover:bg-[#FFF1B8]'
            }`}
          >
            <CyclePhaseIcon phase={cycleSample.phase} className="h-3.5 w-3.5 shrink-0" />
            <span className="tabular-nums">{cycleClock}</span>
          </button>

          {/* Compact Calm Bar */}
          <div
            className="cafe-pill flex h-8 w-[82px] shrink-0 items-center gap-1.5 bg-[#FFFBF0]/96 px-2 min-[1400px]:h-9 min-[1400px]:w-[104px] min-[1400px]:gap-2 min-[1400px]:px-2.5 2xl:w-[132px]"
            title={`Calm ${Math.round(calm)} / 100 (${calmStyle.label}) — read notes or breathe to refill`}
          >
            <CalmLeafIcon size={15} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[9.5px] leading-none font-black text-[#4A3525] min-[1400px]:text-[10px]">
                <span className="truncate">{calmStyle.label}</span>
                <span className="tabular-nums">{Math.round(calm)}</span>
              </div>
              <div
                role="progressbar"
                aria-label="Calm"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(calm)}
                className="mt-1 h-1.5 overflow-hidden rounded-full border-[1.5px] border-[#4A3525] bg-[#EDE2CE]"
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${calmStyle.bar}`}
                  style={{ width: `${Math.round(calm)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Quick Breathe [B] */}
          <button
            type="button"
            onClick={tap(onOpenBreathe)}
            title="Take a 60-second calming breathing break (Shortcut: B)"
            aria-label="Breathe"
            className={`ac-pill-btn flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1 px-1.5 text-xs font-bold text-[#4A3525] min-[1400px]:h-9 min-[1400px]:min-w-9 min-[1400px]:px-2 ${
              calmIsLow
                ? 'animate-patience-pulse bg-[#DFF2E3] ring-2 ring-[#6FB07B]'
                : 'bg-[#FFFBF0] hover:bg-[#DFF2E3]'
            }`}
          >
            <BreatheWindIcon size={17} />
            <span className="hidden 2xl:inline">Breathe</span>
            <kbd className="hidden rounded border border-[#4A3525]/40 bg-[#F7EFE0] px-1 text-[9px] font-black text-[#7D6452] 2xl:inline">
              B
            </kbd>
          </button>

          {/* Notifications Bell [M] */}
          {onOpenNotifications && (
            <button
              type="button"
              onClick={tap(onOpenNotifications)}
              aria-label="Open Notifications"
              title="Notifications & Reminders (Shortcut: M)"
              className="ac-pill-btn relative flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1 bg-[#FFFBF0] px-1.5 text-xs font-extrabold text-[#4A3525] hover:bg-[#FFF1B8] min-[1400px]:h-9 min-[1400px]:min-w-9 min-[1400px]:px-2"
            >
              <Bell className="h-3.5 w-3.5 min-[1400px]:h-4 min-[1400px]:w-4" strokeWidth={2.5} />
              <kbd className="hidden rounded border border-[#4A3525]/40 bg-[#F7EFE0] px-1 text-[9px] font-black text-[#7D6452] 2xl:inline">
                M
              </kbd>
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

          {/* Shortcuts Guide [?] */}
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={tap(onOpenShortcuts)}
              aria-label="Keyboard Shortcuts"
              title="Show Keyboard Shortcuts (Shortcut: ?)"
              className="ac-pill-btn hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center bg-[#FFFBF0] text-xs font-black text-[#4A3525] hover:bg-[#FFF1B8] md:flex min-[1400px]:h-9 min-[1400px]:w-9"
            >
              ?
            </button>
          )}

          {/* Audio + Ambience Popover */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                setQuickMenuOpen(false);
                setAudioMenuOpen((prev) => !prev);
              }}
              aria-label="Audio and Ambience settings"
              aria-expanded={audioMenuOpen}
              title="Audio & Cozy Ambience"
              className={`ac-pill-btn flex h-8 w-8 cursor-pointer items-center justify-center min-[1400px]:h-9 min-[1400px]:w-9 ${
                ambienceMode !== 'off'
                  ? 'bg-[#DFF2E3] text-[#245130]'
                  : 'bg-[#FFFBF0] text-[#4A3525]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 min-[1400px]:h-4 min-[1400px]:w-4" strokeWidth={2.5} />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-[#C96778] min-[1400px]:h-4 min-[1400px]:w-4" strokeWidth={2.5} />
              )}
            </button>

            {audioMenuOpen && (
              <div className="ac-card absolute top-11 right-0 z-40 w-56 bg-[#FFFBF0] p-3 text-left">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-[#4A3525]">
                    Sound &amp; Ambience
                  </span>
                  <button
                    type="button"
                    onClick={() => setAudioMenuOpen(false)}
                    aria-label="Close audio menu"
                    className="cursor-pointer rounded-full p-0.5 text-[#7D6452] hover:bg-[#F7EFE0]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => toggleSound()}
                  className="mt-2 flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-extrabold text-[#4A3525]"
                >
                  <span>Café Sound Effects</span>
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

                <hr className="ac-dashed-divider my-2.5" />

                <div className="text-[10px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                  Background Ambience
                </div>
                <div className="mt-1.5 grid grid-cols-1 gap-1">
                  {AMBIENCE_OPTIONS.map((opt) => {
                    const active = ambienceMode === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          setAmbienceMode(opt.mode);
                        }}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border-2 px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          active
                            ? 'border-[#4A3525] bg-[#FFF1B8] text-[#4A3525]'
                            : 'border-transparent bg-[#FFFDF7] text-[#7D6452] hover:border-[#4A3525]/35 hover:text-[#4A3525]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span aria-hidden="true">{opt.emoji}</span>
                          <span>{opt.label}</span>
                        </span>
                        {active && (
                          <UiAssetImg
                            src={FIGMA_ASSETS.hud.checkBrown}
                            alt=""
                            className="h-3.5 w-3.5 object-contain"
                            fallback={<Check className="h-3.5 w-3.5 text-[#245130]" />}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ⋯ Quick Menu Popover (Day/Night Cycle, Notes [N], Demo Controls) */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                setAudioMenuOpen(false);
                setQuickMenuOpen((prev) => !prev);
              }}
              aria-label="Quick Menu (Day/Night Cycle, Notes, Demo)"
              aria-expanded={quickMenuOpen}
              title="Day/Night Cycle, Notes & Demo Controls"
              className="ac-pill-btn relative flex h-8 w-8 cursor-pointer items-center justify-center bg-[#FFFBF0] text-[#4A3525] hover:bg-[#FFF1B8] min-[1400px]:h-9 min-[1400px]:w-9"
            >
              <MoreHorizontal className="h-4 w-4 min-[1400px]:h-4.5 min-[1400px]:w-4.5" strokeWidth={2.6} />
              {studyNotes.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#F6C453] px-1 text-[9px] font-black text-[#4A3525]">
                  {studyNotes.length}
                </span>
              )}
            </button>

            {quickMenuOpen && (
              <div className="ac-card absolute top-11 right-0 z-40 w-64 bg-[#FFFBF0] p-2.5 text-left">
                <div className="flex items-center justify-between px-1 pb-1">
                  <span className="font-display text-xs font-bold text-[#4A3525]">
                    Quick Menu
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickMenuOpen(false)}
                    aria-label="Close quick menu"
                    className="cursor-pointer rounded-full p-0.5 text-[#7D6452] hover:bg-[#F7EFE0]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-1 flex flex-col gap-1.5">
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

                    {/* 24-hour horizon gradient progress bar */}
                    <div className="mt-2.5">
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
                          cycleSample.isNightLike
                            ? 'text-[#FFFBF0]/60'
                            : 'text-[#7D6452]'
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

                    {/* Two-pill pacing toggle: Auto Cycle vs Real Clock */}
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
                        onClick={tap(() => setDayCycleMode('auto'))}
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
                        onClick={tap(() => setDayCycleMode('realtime'))}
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

                  {/* Notes [N] */}
                  <button
                    type="button"
                    onClick={tap(() => {
                      setQuickMenuOpen(false);
                      onOpenNotes();
                    })}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-2 text-xs font-extrabold text-[#4A3525] hover:border-[#4A3525] hover:bg-[#FFF1B8]"
                  >
                    <span className="flex items-center gap-2">
                      <NotesBookIcon size={17} />
                      <span>Study &amp; Calm Notes</span>
                    </span>
                    <span className="flex items-center gap-1">
                      {studyNotes.length > 0 && (
                        <span className="rounded-full border border-[#4A3525] bg-[#F6C453] px-1.5 text-[10px] font-black">
                          {studyNotes.length}
                        </span>
                      )}
                      <kbd className="rounded border border-[#4A3525]/40 bg-[#F7EFE0] px-1 text-[9px] font-black text-[#7D6452]">
                        N
                      </kbd>
                    </span>
                  </button>

                  {/* Demo Controls */}
                  <button
                    type="button"
                    onClick={tap(() => {
                      setQuickMenuOpen(false);
                      onOpenDemo();
                    })}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-2 text-xs font-extrabold text-[#4A3525] hover:border-[#4A3525] hover:bg-[#F6C453]/35"
                  >
                    <span className="flex items-center gap-2">
                      <FlaskConical
                        className="h-3.5 w-3.5 text-[#D47452]"
                        strokeWidth={2.5}
                      />
                      <span>Demo Controls</span>
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick Wheel [Q] Pill */}
          <button
            type="button"
            onClick={tap(onOpenRadialWheel)}
            aria-label="Open Quick Wheel"
            title="Open Quick-Access Radial Wheel (Shortcut: Q)"
            className="ac-pill-btn flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1 bg-[#FFFBF0] px-1.5 text-xs font-extrabold text-[#4A3525] hover:bg-[#FFCC00] min-[1400px]:h-9 min-[1400px]:min-w-9 min-[1400px]:px-2"
          >
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-[1.8px] border-[#4A3525] bg-[#FFCC00] text-[10px] font-black text-[#4A3525]">
              Q
            </span>
            <span className="hidden 2xl:inline">Quick</span>
          </button>

          {/* OwlPhone Trigger Button [Tab] */}
          <button
            type="button"
            onClick={tap(onOpenPhone)}
            aria-label="Open OwlPhone"
            title="Open OwlPhone Menu (Shortcut: Tab)"
            className="ac-pill-btn relative flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1 bg-[#FFF1B8] px-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FDE692] min-[1400px]:h-9 min-[1400px]:gap-1.5 min-[1400px]:px-2.5"
          >
            <OwlPhoneIcon size={19} />
            <span className="font-display hidden text-xs font-bold min-[1400px]:inline sm:text-[13px]">
              Phone
            </span>
            <kbd className="hidden rounded border border-[#4A3525]/45 bg-[#FFFDF7] px-1 text-[9px] font-black text-[#7D6452] 2xl:inline">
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
                <span className="relative z-10">
                  {claimableMilestonesCount}
                </span>
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Fleeting Game autosaved toast */}
      {autosaveToast && (
        <div className="pointer-events-none fixed right-4 bottom-16 z-40">
          <div className="cafe-pill animate-pop-in bg-[#EAF6EC]/95 px-3 py-1 text-[10.5px] font-extrabold text-[#245130]">
            ✓ Game autosaved
          </div>
        </div>
      )}

      {/* BOTTOM BAR: Beans + Hotel Stars (Left, café view only) · Pour & Garnish CTA (Right, café view only) */}
      <div className="flex flex-nowrap items-end justify-between gap-2">
        {/* BOTTOM-LEFT (Café View Only): Figma Bell Gold Beans Pill + Unified Hotel Stars Pill */}
        {effectiveView === 'cafe' ? (
          <div className="pointer-events-auto flex items-center gap-2">
            <div
              data-testid="beans"
              style={{
                backgroundColor: FIGMA_COLORS.bellGold,
                borderColor: FIGMA_COLORS.eggshell,
                boxShadow: FIGMA_SHADOWS.cardBacking,
              }}
              className="inline-flex h-11 items-center gap-2 rounded-full border-[3px] px-3.5 ring-2 ring-[#4A3525]"
              title={`${Math.max(0, Math.round(beans)).toLocaleString()} Beans`}
            >
              <UiAssetImg
                src={FIGMA_ASSETS.currency.bellBagLight}
                alt="Beans"
                className="h-6 w-6 shrink-0 object-contain drop-shadow-[0_1.5px_0_rgba(74,53,37,0.35)]"
                fallback={<BeanIcon size={22} />}
              />
              <div className="flex items-baseline gap-1">
                <span
                  style={{ color: FIGMA_COLORS.offWhite }}
                  className="font-display text-lg font-extrabold tracking-tight tabular-nums drop-shadow-[0_1px_0_rgba(74,53,37,0.4)]"
                >
                  {Math.max(0, Math.round(beans)).toLocaleString()}
                </span>
                <span
                  style={{ color: FIGMA_COLORS.eggshell }}
                  className="text-[10px] font-black tracking-wide uppercase"
                >
                  Beans
                </span>
              </div>
            </div>

            <div
              style={{
                backgroundColor: FIGMA_COLORS.eggshell,
                boxShadow: FIGMA_SHADOWS.cardBacking,
              }}
              className="cafe-pill flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold text-[#4A3525]"
              title={`Steepy Hotel Star Rating ${hotel.stars.toFixed(1)} · Barista Lv.${cafeLevel}`}
            >
              <UiAssetImg
                src={FIGMA_ASSETS.hud.starBadge}
                alt="Stars"
                className="h-5 w-5 shrink-0 object-contain"
                fallback={<StarBadgeIcon size={21} />}
              />
              <span className="font-display text-sm font-bold tabular-nums">
                {hotel.stars.toFixed(1)}★
              </span>
              <span className="rounded-full border-[1.8px] border-[#4A3525] bg-[#F6C453] px-2 py-0.5 text-[10px] font-black text-[#4A3525]">
                Lv.{cafeLevel}
              </span>
            </div>
          </div>
        ) : (
          <div aria-hidden="true" />
        )}

        {/* BOTTOM-RIGHT (Café View Only): Pour & Garnish CTA */}
        {effectiveView === 'cafe' && (
          <div className="pointer-events-auto flex items-center gap-2">
            {onOpenGarnishModal && (
              <button
                type="button"
                onClick={tap(onOpenGarnishModal)}
                className="ac-pill-btn flex cursor-pointer items-center gap-2 bg-[#F6C453] px-4 py-2.5 text-xs font-extrabold text-[#4A3525] hover:bg-[#FAD06C] sm:text-sm"
              >
                <Coffee className="h-4.5 w-4.5" strokeWidth={2.6} />
                <span>Pour &amp; Garnish</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
