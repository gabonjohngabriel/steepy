import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, Coffee, HeartPulse } from 'lucide-react';
import { calmBand } from '@/shared/utils/calm';
import { computeDailyHealthPulse } from '@/features/clinical/engine';
import {
  DEFAULT_DAY_CYCLE_DURATION_SEC,
  formatCycleClock,
  sampleDayNightLighting,
} from '@/shared/utils/dayNightCycle';
import {
  computeHotelOccupancy,
  getNextCertificationStatus,
} from '@/features/hotel/engine';
import { evaluateMilestones } from '@/features/wellness';
import { playTapSound } from '@/shared/utils/sound';
import { resolveMusicDirective } from '@/shared/utils/music';
import { useSteepStore } from '@/store/useSteepStore';
import { FIGMA_ASSETS } from '@/shared/ui/figmaTokens';
import { HintPill } from '@/shared/ui/HintPill';
import { OrderStack } from '@/features/cafe';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';
import { TopHudBar } from './TopHudBar';
import { CALM_STYLE, type SteepHudOverlayProps } from './hudMeta';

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
  unreadNotificationsCount = 0,
  onOpenCertification,
  onTriggerScholarQuiz,
  onOpenClinical,
  onSwitchCafeMode,
  comboStreak = 0,
  isBedtimeLocked = false,
  topCenterKitchenSlot,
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
  const sfxVolume = useSteepStore((s) => s.sfxVolume);
  const ambienceVolume = useSteepStore((s) => s.ambienceVolume);
  const musicEnabled = useSteepStore((s) => s.musicEnabled);
  const musicVolume = useSteepStore((s) => s.musicVolume);
  const ambienceMode = useSteepStore((s) => s.ambienceMode);

  const setDayCycleMode = useSteepStore((s) => s.setDayCycleMode);
  const toggleSound = useSteepStore((s) => s.toggleSound);
  const setSfxVolume = useSteepStore((s) => s.setSfxVolume);
  const setAmbienceVolume = useSteepStore((s) => s.setAmbienceVolume);
  const toggleMusic = useSteepStore((s) => s.toggleMusic);
  const setMusicVolume = useSteepStore((s) => s.setMusicVolume);
  const setAmbienceMode = useSteepStore((s) => s.setAmbienceMode);
  const renameHotel = useSteepStore((s) => s.renameHotel);

  const [autosaveToast, setAutosaveToast] = useState(false);
  const [statusExpanded, setStatusExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // The top bar wraps onto 2-3 rows on narrow screens; publish its live height so
  // floating pills (hint, kitchen hands) stack below it instead of overlapping.
  useEffect(() => {
    const root = rootRef.current;
    const header = root?.querySelector('header');
    if (!root || !header || typeof ResizeObserver === 'undefined') return;
    const publish = () => {
      const rect = header.getBoundingClientRect();
      const rootTop = root.getBoundingClientRect().top;
      root.style.setProperty(
        '--top-hud-h',
        `${Math.ceil(rect.bottom - rootTop)}px`
      );
      document.documentElement.style.setProperty(
        '--top-hud-h',
        `${Math.ceil(rect.bottom)}px`
      );
    };
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(header);
    return () => ro.disconnect();
  }, []);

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

  const cycleSample = useMemo(
    () => sampleDayNightLighting(cycleHour),
    [cycleHour]
  );
  const musicMood = useMemo(
    () =>
      resolveMusicDirective({
        phase: cycleSample.phase,
        activeView: effectiveView,
        cafeMode: cafeFlow.mode,
        isBedtimeLocked: Boolean(isBedtimeLocked),
        isBreathingOpen: false,
        isEveningWindDown: false,
      }).mood,
    [cycleSample.phase, effectiveView, cafeFlow.mode, isBedtimeLocked]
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
    <div
      ref={rootRef}
      className="hud-safe-pad pointer-events-none absolute inset-0 z-20 flex flex-col"
    >
      {/* HintPill: bottom-center above thumbstick on portrait phones so it never overlaps OrderStack; top-center on sm+ */}
      <HintPill
        message={owlToast}
        onDone={onDismissOwlToast}
        topOffsetClass={
          effectiveView === 'cafe' && topCenterKitchenSlot
            ? 'bottom-[calc(124px+var(--safe-bottom))] sm:bottom-auto sm:top-[calc(var(--top-hud-h,56px)+3.25rem)]'
            : 'bottom-[calc(124px+var(--safe-bottom))] sm:bottom-auto sm:top-[calc(var(--top-hud-h,56px)+0.5rem)]'
        }
      />

      {/* Collision-free single-row 3-zone Top HUD */}
      <TopHudBar
        effectiveView={effectiveView}
        hotelName={hotel.hotelName}
        hotelStars={hotel.stars}
        certifiedStars={hotel.certifiedStars}
        certOverallPct={certStatus.overallPct}
        cafeLevel={cafeLevel}
        beans={beans}
        activeQuizBellsCount={activeQuizBellsCount}
        cycleSample={cycleSample}
        cycleClock={cycleClock}
        cycleHour={cycleHour}
        cycleProgressPct={cycleProgressPct}
        cycleModeLabel={cycleModeLabel}
        dayCycleMode={dayCycleMode}
        calm={calm}
        calmLabel={calmStyle.label}
        calmBarClass={calmStyle.bar}
        calmIsLow={calmIsLow}
        soundEnabled={soundEnabled}
        sfxVolume={sfxVolume}
        ambienceVolume={ambienceVolume}
        musicEnabled={musicEnabled}
        musicVolume={musicVolume}
        musicMood={musicMood}
        ambienceMode={ambienceMode}
        studyNotesCount={studyNotes.length}
        unreadNotificationsCount={unreadNotificationsCount}
        claimableMilestonesCount={claimableMilestonesCount}
        onRenameHotel={renameHotel}
        onOpenCertification={onOpenCertification}
        onChangeView={onChangeView}
        onToggleCameraView={onToggleCameraView}
        onSetDayCycleMode={setDayCycleMode}
        onToggleSound={toggleSound}
        onChangeSfxVolume={setSfxVolume}
        onChangeAmbienceVolume={setAmbienceVolume}
        onToggleMusic={toggleMusic}
        onChangeMusicVolume={setMusicVolume}
        onSetAmbienceMode={setAmbienceMode}
        onOpenBreathe={onOpenBreathe}
        onOpenNotifications={onOpenNotifications}
        onOpenNotes={onOpenNotes}
        onOpenRadialWheel={onOpenRadialWheel}
        onOpenShortcuts={onOpenShortcuts}
        onOpenDemo={onOpenDemo}
        onOpenPhone={onOpenPhone}
      />

      {/* Compact top-center Kitchen Hands HUD overlaid below primary view switcher so left rail never shifts */}
      {effectiveView === 'cafe' && topCenterKitchenSlot && (
        <div className="pointer-events-none absolute top-[calc(var(--top-hud-h,56px)+0.25rem)] left-1/2 z-20 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 justify-center sm:max-w-[calc(100%-1.5rem)]">
          {topCenterKitchenSlot}
        </div>
      )}

      {/* CAFÉ LEFT RAIL: cleanly stacked below top-left bar (bottom edge stays 100% open) */}
      {effectiveView === 'cafe' && (
        <aside
          aria-label="Café status rail"
          className="mt-10 flex w-[min(220px,56vw)] flex-col items-start gap-1 sm:w-[min(240px,62vw)] sm:gap-1.5 [@media(pointer:coarse)]:mt-13 min-[900px]:mt-2 [@media(max-height:500px)]:max-h-[calc(100dvh-var(--top-hud-h,56px)-7.5rem)] [@media(max-height:500px)]:w-[min(210px,48vw)] [@media(max-height:500px)]:overflow-y-auto"
        >
          {cafeFlow.mode === 'idle' && (
            <button
              type="button"
              onClick={tap(onOpenBrewStation)}
              className="ac-pill-btn pointer-events-auto inline-flex max-w-full cursor-pointer items-center gap-1.5 bg-[#FFFBF0]/96 px-2.5 py-1 text-left text-[11px] font-extrabold text-[#4A3525] sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs"
            >
              <span className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] sm:h-6 sm:w-6">
                <UiAssetImg
                  src={FIGMA_ASSETS.hud.bagIcon}
                  alt=""
                  className="h-3.5 w-3.5 object-contain"
                  fallback={
                    <Coffee
                      className="h-3.5 w-3.5 text-[#D47452]"
                      strokeWidth={2.6}
                    />
                  }
                />
              </span>
              <span className="truncate">Open Lobby Brew Bar!</span>
            </button>
          )}

          {/* Desktop/tablet direct shift mode toggle (hidden on phones & short landscape) */}
          {cafeFlow.mode !== 'idle' && onSwitchCafeMode && (
            <div
              role="group"
              aria-label="Café shift mode"
              className="cafe-pill pointer-events-auto hidden w-full max-w-[236px] grid-cols-2 gap-1 bg-[#FFFBF0]/96 p-0.5 sm:grid [@media(max-height:500px)]:hidden"
            >
              {(
                [
                  {
                    mode: 'relax',
                    label: 'Relax',
                    title:
                      'Switch to Relax Mode (untimed calm shift — starts a fresh Relax shift)',
                    activeClass:
                      'border border-[#4A3525] bg-[#3E7E4D] text-[#FFFBF0] shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]',
                  },
                  {
                    mode: 'review',
                    label: 'Review 4:00',
                    title:
                      'Switch to Review Mode (4:00 timed shift with patience timers — starts a fresh Review shift)',
                    activeClass:
                      'border border-[#4A3525] bg-[#F6C453] text-[#4A3525] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]',
                  },
                ] as const
              ).map(({ mode, label, title, activeClass }) => {
                const isActive = cafeFlow.mode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={isActive}
                    title={title}
                    onClick={
                      isActive ? undefined : tap(() => onSwitchCafeMode(mode))
                    }
                    className={`rounded-full px-2 py-1 text-[10.5px] leading-tight font-extrabold whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#4A3525] active:scale-[0.97] ${
                      isActive
                        ? `cursor-default ${activeClass}`
                        : 'cursor-pointer border border-transparent text-[#5E4738] hover:bg-[#F2E7D3] hover:text-[#4A3525]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Compact mobile/landscape collapsible Status chip */}
          <div className="pointer-events-auto flex w-full flex-col items-start gap-1 sm:hidden [@media(max-height:500px)]:flex">
            <button
              type="button"
              onClick={tap(() => setStatusExpanded((prev) => !prev))}
              aria-expanded={statusExpanded}
              aria-label={`Toggle café status details (${hotelOccupancy.occupied} of ${hotelOccupancy.totalBuilt} rooms, ${healthPulse.readinessDays} of 7 health days${activeCareAlert ? ', care alert active' : ''})`}
              className={`cafe-pill relative inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[10px] font-extrabold whitespace-nowrap transition-colors [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:top-1/2 [@media(pointer:coarse)]:after:left-1/2 [@media(pointer:coarse)]:after:h-[max(100%,44px)] [@media(pointer:coarse)]:after:w-[max(100%,44px)] [@media(pointer:coarse)]:after:-translate-x-1/2 [@media(pointer:coarse)]:after:-translate-y-1/2 [@media(pointer:coarse)]:after:content-[''] ${
                activeCareAlert
                  ? 'border-[#C98628] bg-[#FFF1CC]/95 text-[#6B4208]'
                  : 'bg-[#FFFBF0]/94 text-[#4A3525] hover:bg-[#FFF1B8]'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  activeCareAlert ? 'animate-patience-pulse bg-[#D95338]' : 'bg-[#4CAF6E]'
                }`}
              />
              <span className="tabular-nums">
                {hotelOccupancy.occupied}/{hotelOccupancy.totalBuilt} ·{' '}
                {healthPulse.readinessDays}/7d
              </span>
              <ChevronDown
                className={`h-3 w-3 shrink-0 transition-transform duration-150 ${
                  statusExpanded ? 'rotate-180' : ''
                }`}
                strokeWidth={2.8}
              />
            </button>

            {statusExpanded && (
              <div className="ac-card flex w-full max-w-[228px] flex-col gap-1.5 bg-[#FFFBF0]/97 p-2">
                {cafeFlow.mode !== 'idle' && onSwitchCafeMode && (
                  <div
                    role="group"
                    aria-label="Café shift mode (compact)"
                    className="grid w-full grid-cols-2 gap-1 rounded-full border-[1.5px] border-[#4A3525]/35 bg-[#F2E7D3] p-0.5"
                  >
                    {(
                      [
                        {
                          mode: 'relax',
                          label: 'Relax',
                          activeClass:
                            'border border-[#4A3525] bg-[#3E7E4D] text-[#FFFBF0]',
                        },
                        {
                          mode: 'review',
                          label: 'Review 4:00',
                          activeClass:
                            'border border-[#4A3525] bg-[#F6C453] text-[#4A3525]',
                        },
                      ] as const
                    ).map(({ mode, label, activeClass }) => {
                      const isActive = cafeFlow.mode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={isActive}
                          onClick={
                            isActive
                              ? undefined
                              : tap(() => {
                                  setStatusExpanded(false);
                                  onSwitchCafeMode(mode);
                                })
                          }
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap ${
                            isActive
                              ? activeClass
                              : 'cursor-pointer text-[#5E4738] hover:text-[#4A3525]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={tap(() => {
                    setStatusExpanded(false);
                    onToggleCameraView('tower');
                  })}
                  className="flex w-full cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] border-[#4A3525]/25 bg-[#FFFDF7] px-2 py-1 text-left text-[10px] font-extrabold text-[#4A3525] hover:bg-[#FFF1B8]"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#4CAF6E]" />
                  <span className="truncate tabular-nums">
                    Rep {Math.round(hotel.reputation)} ·{' '}
                    {hotelOccupancy.occupied}/{hotelOccupancy.totalBuilt} Rooms ·
                    Day {hotel.hotelDay}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={tap(() => {
                    setStatusExpanded(false);
                    onOpenClinical?.(
                      activeCareAlert
                        ? 'brief'
                        : healthPulse.hasLoggedToday
                          ? 'brief'
                          : 'vitals'
                    );
                  })}
                  className={`flex w-full cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] px-2 py-1 text-left text-[10px] font-extrabold whitespace-nowrap ${
                    activeCareAlert
                      ? 'border-[#C98628] bg-[#FFF1CC] text-[#6B4208]'
                      : 'border-[#4A3525]/25 bg-[#FFFDF7] text-[#4A3525] hover:bg-[#E1F2E4]'
                  }`}
                >
                  <HeartPulse
                    className={`h-3 w-3 shrink-0 ${
                      activeCareAlert ? 'text-[#B45E14]' : 'text-[#3F8A52]'
                    }`}
                    strokeWidth={2.5}
                  />
                  {healthPulse.medsScheduledToday > 0 && (
                    <span className="shrink-0 tabular-nums">
                      Meds {healthPulse.medsTakenToday}/
                      {healthPulse.medsScheduledToday}
                    </span>
                  )}
                  <span className="shrink-0 tabular-nums">
                    {healthPulse.readinessDays}/7d
                  </span>
                  {activeCareAlert && (
                    <span className="ml-auto shrink-0 rounded-full border border-[#B45E14]/50 bg-[#FBEAD8] px-1 text-[8px] font-black text-[#7D2418] uppercase">
                      Alert
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          <OrderStack
            guests={cafeFlow.guests}
            mode={cafeFlow.mode}
            soundEnabled={soundEnabled}
            comboStreak={comboStreak}
            onClickSeatedGuest={onClickSeatedGuest}
            onOpenBrewGuest={onOpenBrewGuest}
            onTriggerScholarQuiz={onTriggerScholarQuiz}
          />

          {/* Compact Sideline Hotel Pulse pill (tablets & desktop, non-landscape) */}
          <button
            type="button"
            onClick={tap(() => onToggleCameraView('tower'))}
            title="Click to inspect your automated Steepy Hotel Tower"
            className="cafe-pill pointer-events-auto hidden cursor-pointer items-center gap-1.5 bg-[#FFFBF0]/92 px-2.5 py-1 text-[10px] font-extrabold text-[#4A3525] hover:bg-[#FFF1B8] sm:inline-flex [@media(max-height:500px)]:hidden"
          >
            <span className="h-2 w-2 rounded-full bg-[#4CAF6E]" />
            <span className="tabular-nums">
              Rep {Math.round(hotel.reputation)} · {hotelOccupancy.occupied}/
              {hotelOccupancy.totalBuilt} Rooms · Day {hotel.hotelDay}
            </span>
          </button>

          {/* Compact Daily Health Pulse pill (tablets & desktop, non-landscape) */}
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
            className={`cafe-pill pointer-events-auto hidden max-w-full cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[10px] font-extrabold whitespace-nowrap transition-colors sm:inline-flex [@media(max-height:500px)]:hidden ${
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
                Meds {healthPulse.medsTakenToday}/
                {healthPulse.medsScheduledToday}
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
        </aside>
      )}

      {/* Fleeting Game autosaved toast (top-right on phones/landscape to avoid home-indicator & Interact button) */}
      {autosaveToast && (
        <div className="pointer-events-none fixed top-[calc(var(--top-hud-h,56px)+0.5rem)] right-[max(0.75rem,var(--safe-right))] z-40 lg:top-auto lg:right-4 lg:bottom-4">
          <div className="cafe-pill animate-pop-in bg-[#EAF6EC]/95 px-3 py-1 text-[10.5px] font-extrabold text-[#245130]">
            ✓ Game autosaved
          </div>
        </div>
      )}
    </div>
  );
}
