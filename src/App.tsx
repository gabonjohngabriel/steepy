import { useCallback, useEffect, useMemo, useState } from 'react';
import { getLocalDateKey, useSteepStore } from './store/useSteepStore';
import {
  getDecorById,
  getDecorRotationDeg,
  normalizeRotationDeg,
  snapRotationDeg45,
} from './lib/decorCatalog';
import {
  computeHotelBuffs,
  computeMorningHotelBonus,
  getHotelRoomMeta,
} from './lib/hotelEngine';
import { DEFAULT_RECOVERY_MILESTONE_LABELS } from './lib/clinicalEngine';
import { sampleDayNightLighting } from './lib/dayNightCycle';
import { evaluateDueReminders } from './lib/notificationEngine';
import type { AppNotificationItem } from './types/clinical';
import { pickRandomQuizQuestion } from './lib/noteQuizEngine';
import {
  getDrinkBaseMeta,
  getDrinkModifierMeta,
  getRecipeById,
} from './lib/recipes';
import {
  evaluateMilestones,
  isEveningWindDown,
  isWithinBedtime,
} from './lib/sleepEngine';
import {
  playDecorPlace,
  playFluffChime,
  playOrderDelight,
  playRoomBell,
  playTapSound,
  setAmbienceMode,
} from './lib/sound';
import type { BuildableHotelRoomType } from './types/hotel';
import type { StationId } from './lib/world25d';
import type { NoteQuizQuestion } from './types/quiz';
import type {
  BuildRotationMode,
  CameraFocusMode,
  DecorItemId,
  DrinkBaseId,
  DrinkModifierId,
  VisitorId,
} from './types/wellness';
import type { OwlAppId } from './components/game/CafeIcons';
import { Steep3DWorld } from './components/game/Steep3DWorld';
import { TitleScreenOverlay } from './components/game/TitleScreenOverlay';
import { MorningRitualModal } from './components/game/MorningRitualModal';
import { SteepHudOverlay } from './components/game/SteepHudOverlay';
import {
  HotelControlBar,
  type HotelToolMode,
} from './components/game/HotelControlBar';
import {
  GuestReviewsModal,
  HotelCertificationModal,
} from './components/game/HotelTycoonModals';
import { KitchenHudOverlay } from './components/game/KitchenHudOverlay';
import { GuestQuizModal } from './components/game/GuestQuizModal';
import { OwlPhoneDrawer } from './components/game/OwlPhoneDrawer';
import {
  BrewStationStartModal,
  ShiftOpenSplash,
} from './components/game/BrewStationStartModal';
import { ShiftReceiptModal } from './components/game/ShiftReceiptModal';
import { TactileBrewModal } from './components/game/TactileBrewModal';
import { NotesShelfModal } from './components/game/NotesShelfModal';
import { FocusSipPanel } from './components/game/FocusSipPanel';
import { CareAlertModal } from './components/game/CareAlertModal';
import {
  HealthHubView,
  type HealthHubTab,
} from './components/game/HealthHubView';
import {
  NotificationCenter,
  NotificationToastBanner,
} from './components/game/NotificationCenter';
import { ShortcutLegendModal } from './components/game/ShortcutLegendModal';
import {
  RadialWheelOverlay,
  type RadialActionId,
} from './components/game/RadialWheelOverlay';
import { RecoveryStationsModal } from './components/game/RecoveryStationsModal';
import { ScheduleModal } from './components/game/ScheduleModal';
import {
  BuildModeBar,
  DecorShopModal,
} from './components/game/DecorShopBuildBar';
import { RecipeBookModal } from './components/game/RecipeBookModal';
import { DemoModal, OptionsModal } from './components/game/OptionsDemoModals';

const OWL_COZY_TIPS: readonly string[] = [
  'Hoo-hoo! Tap a seated guest with "?" to take their order, brew at the counter, then walk their cup over!',
  'Press H anytime to admire your 3D Cutaway Steepy Hotel Tower upstairs and build cozy rooms.',
  'Press Tab for your OwlPhone, N for Study Notes, and B for a centered 60s Breathing break.',
  'Opening Study Notes, taking a breath, or visiting the Hotel Tower pauses all café shift timers automatically.',
  'Zero penalties here: polite walk-outs and peeking at notes never deduct your Beans or stars.',
];

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

interface ActiveQuizState {
  mode: 'cafe_order' | 'hotel_bell' | 'hotel_fluff' | 'scholar_vip';
  guestId?: string;
  roomId?: string;
  visitorId: VisitorId;
  guestName: string;
  drinkRecipeName?: string;
  drinkBase?: DrinkBaseId;
  question: NoteQuizQuestion | null;
}

export function App() {
  const profile = useSteepStore((s) => s.profile);
  const setPlayerName = useSteepStore((s) => s.setPlayerName);
  const beans = useSteepStore((s) => s.beans);
  const cafeFlow = useSteepStore((s) => s.cafeFlow);
  const hotel = useSteepStore((s) => s.hotel);
  const kitchen = useSteepStore((s) => s.kitchen);
  const dailyPlan = useSteepStore((s) => s.dailyPlan);
  const carryingCup = useSteepStore((s) => s.carryingCup);
  const ambienceMode = useSteepStore((s) => s.ambienceMode);
  const consecutiveReviewShifts = useSteepStore(
    (s) => s.consecutiveReviewShifts
  );
  const bestShiftBeans = useSteepStore((s) => s.bestShiftBeans);
  const shiftQuizBonusBeans = useSteepStore((s) => s.shiftQuizBonusBeans);
  const studyNotes = useSteepStore((s) => s.studyNotes);
  const taskOrders = useSteepStore((s) => s.taskOrders);
  const moduleQuestions = useSteepStore((s) => s.moduleQuestions);
  const quizStats = useSteepStore((s) => s.quizStats);
  const sleepSettings = useSteepStore((s) => s.sleepSettings);
  const simulateBedtimeLock = useSteepStore((s) => s.simulateBedtimeLock);
  const cycleHour = useSteepStore((s) => s.cycleHour);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const hasStarted = useSteepStore((s) => s.hasStarted);
  const calm = useSteepStore((s) => s.calm);
  const cafeStars = useSteepStore((s) => s.cafeStars);
  const cafeLevel = useSteepStore((s) => s.cafeLevel);
  const lastShiftSummary = useSteepStore((s) => s.lastShiftSummary);
  const shiftOpenSplashTick = useSteepStore((s) => s.shiftOpenSplashTick);
  const ownedDecorIds = useSteepStore((s) => s.ownedDecorIds);
  const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
  const cafePlotTier = useSteepStore((s) => s.cafePlotTier);
  const claimedMilestones = useSteepStore((s) => s.claimedMilestones);
  const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
  const totalNotesRead = useSteepStore((s) => s.totalNotesRead);
  const totalBreathsCompleted = useSteepStore((s) => s.totalBreathsCompleted);
  const sleepCheckIns = useSteepStore((s) => s.sleepCheckIns);
  const medicationLogs = useSteepStore((s) => s.medicationLogs);
  const activeCareAlert = useSteepStore((s) => s.activeCareAlert);
  const shiftsCompleted = useSteepStore((s) => s.shiftsCompleted);
  const relaxShiftsCompleted = useSteepStore((s) => s.relaxShiftsCompleted);

  const completeMorningRitual = useSteepStore((s) => s.completeMorningRitual);
  const addClinicalVital = useSteepStore((s) => s.addClinicalVital);
  const toggleMedicationLog = useSteepStore((s) => s.toggleMedicationLog);
  const dismissCareAlert = useSteepStore((s) => s.dismissCareAlert);
  const toggleDailyFocusItem = useSteepStore((s) => s.toggleDailyFocusItem);
  const completeTask = useSteepStore((s) => s.completeTask);
  const takeGuestOrder = useSteepStore((s) => s.takeGuestOrder);
  const deliverCarriedCup = useSteepStore((s) => s.deliverCarriedCup);
  const recordQuizResult = useSteepStore((s) => s.recordQuizResult);
  const fluffHotelRoom = useSteepStore((s) => s.fluffHotelRoom);
  const repairHotelRoom = useSteepStore((s) => s.repairHotelRoom);
  const checkInHotelGuest = useSteepStore((s) => s.checkInHotelGuest);
  const pickPantryBase = useSteepStore((s) => s.pickPantryBase);
  const interactKettle = useSteepStore((s) => s.interactKettle);
  const interactGarnish = useSteepStore((s) => s.interactGarnish);
  const interactTrash = useSteepStore((s) => s.interactTrash);
  const interactSink = useSteepStore((s) => s.interactSink);
  const serveKitchenCupToGuest = useSteepStore(
    (s) => s.serveKitchenCupToGuest
  );
  const claimScholarVipQuiz = useSteepStore((s) => s.claimScholarVipQuiz);
  const buildHotelRoom = useSteepStore((s) => s.buildHotelRoom);
  const demolishHotelRoom = useSteepStore((s) => s.demolishHotelRoom);
  const expandHotelWing = useSteepStore((s) => s.expandHotelWing);
  const expandElevatorShaft = useSteepStore((s) => s.expandElevatorShaft);
  const certifyHotelStar = useSteepStore((s) => s.certifyHotelStar);
  const startCafeShift = useSteepStore((s) => s.startCafeShift);
  const dismissShiftSummary = useSteepStore((s) => s.dismissShiftSummary);
  const loadFinalsWeekDemo = useSteepStore((s) => s.loadFinalsWeekDemo);
  const refreshCalm = useSteepStore((s) => s.refreshCalm);
  const placeDecor = useSteepStore((s) => s.placeDecor);
  const removeDecor = useSteepStore((s) => s.removeDecor);
  const placeDecorOnGrid = useSteepStore((s) => s.placeDecorOnGrid);
  const removeGridDecor = useSteepStore((s) => s.removeGridDecor);
  const setLastOrderQuizQuestion = useSteepStore(
    (s) => s.setLastOrderQuizQuestion
  );
  const setHasStarted = useSteepStore((s) => s.setHasStarted);
  const notifications = useSteepStore((s) => s.notifications);
  const notificationPrefs = useSteepStore((s) => s.notificationPrefs);
  const pushNotification = useSteepStore((s) => s.pushNotification);
  const markNotificationRead = useSteepStore((s) => s.markNotificationRead);
  const snoozeMedicationReminder = useSteepStore(
    (s) => s.snoozeMedicationReminder
  );
  const recoveryCheckIns = useSteepStore((s) => s.recoveryCheckIns);
  const upsertTodayRecoveryCheckIn = useSteepStore(
    (s) => s.upsertTodayRecoveryCheckIn
  );
  const toggleRecoveryMilestone = useSteepStore(
    (s) => s.toggleRecoveryMilestone
  );

  const [showTitleScreen, setShowTitleScreen] = useState(!hasStarted);

  // Live clock for bedtime curfew, morning ritual dateKey, & evening wind-down
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Cozy Web Audio Ambience sync
  useEffect(() => {
    setAmbienceMode(ambienceMode, soundEnabled);
  }, [ambienceMode, soundEnabled]);

  const todayKey = getLocalDateKey(now);
  const isBedtimeLocked = isWithinBedtime(
    now,
    sleepSettings,
    simulateBedtimeLock
  );
  const eveningWindDown = isEveningWindDown(now, sleepSettings);

  const morningRitualOpen =
    !showTitleScreen && !isBedtimeLocked && dailyPlan?.dateKey !== todayKey;

  const estimatedHotelBonus = useMemo(
    () => ({
      rested: computeMorningHotelBonus(
        hotel,
        'rested',
        sleepSettings.curfewEnabled
      ),
      okay: computeMorningHotelBonus(hotel, 'okay', sleepSettings.curfewEnabled),
      tired: computeMorningHotelBonus(
        hotel,
        'tired',
        sleepSettings.curfewEnabled
      ),
    }),
    [hotel, sleepSettings.curfewEnabled]
  );

  const hotelBuffs = useMemo(() => computeHotelBuffs(hotel), [hotel]);

  const claimableMilestonesCount = useMemo(() => {
    const decorPlacedCount = placedGridDecor.length;
    const hasStudy = hotel.rooms.some((r) => r.type === 'study_lounge');
    const hasSpa = hotel.rooms.some((r) => r.type === 'breathing_spa');
    const milestones = evaluateMilestones({
      shiftsCompleted,
      relaxShiftsCompleted,
      breathsCompleted: totalBreathsCompleted,
      notesRead: totalNotesRead,
      sleepCheckInsCount: sleepCheckIns.length,
      bedtimeCurfewEnabled: sleepSettings.curfewEnabled,
      decorPlacedCount,
      totalCupsServed,
      claimedMilestones,
      unlockedFloors: hotel.unlockedFloors,
      totalHotelQuizzes: hotel.totalHotelQuizzes,
      hasStudyAndSpa: hasStudy && hasSpa,
      hotelStars: hotel.stars,
    });
    return milestones.filter((m) => m.completed && !m.claimed).length;
  }, [
    placedGridDecor.length,
    shiftsCompleted,
    relaxShiftsCompleted,
    totalBreathsCompleted,
    totalNotesRead,
    sleepCheckIns.length,
    sleepSettings.curfewEnabled,
    totalCupsServed,
    claimedMilestones,
    hotel.rooms,
    hotel.unlockedFloors,
    hotel.totalHotelQuizzes,
    hotel.stars,
  ]);

  // Primary view switcher: Health Hub [1] (primary) · Café Lobby [2] · Hotel Tower [3]
  const [activeView, setActiveView] = useState<'health' | 'cafe' | 'tower'>('health');
  const [healthHubTab, setHealthHubTab] = useState<HealthHubTab>('today');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [toastNotifId, setToastNotifId] = useState<string | null>(null);

  // Camera view, Hotel Tower selection & Tycoon Tools
  const [cameraViewMode, setCameraViewMode] = useState<'cafe' | 'tower'>('cafe');
  const [selectedHotelRoomId, setSelectedHotelRoomId] = useState<string | null>(
    null
  );
  const [towerZoomPreset, setTowerZoomPreset] = useState<0.5 | 1 | 1.5>(1);
  const [hotelToolMode, setHotelToolMode] = useState<HotelToolMode>('select');
  const [selectedBuildRoomType, setSelectedBuildRoomType] =
    useState<BuildableHotelRoomType | null>(null);
  const [nearestKitchenStation, setNearestKitchenStation] =
    useState<StationId | null>(null);
  const [pantryPickerPinned, setPantryPickerPinned] = useState(false);
  const [walkToStationTick, setWalkToStationTick] = useState<{
    stationId: StationId;
    tick: number;
  } | null>(null);
  const [practiceRecipeId, setPracticeRecipeId] = useState<string | null>(null);
  const [walkToGuestTick, setWalkToGuestTick] = useState<{
    guestId: string;
    tick: number;
  } | null>(null);

  // Active Note/Schedule Quiz modal state
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizState | null>(null);
  const [recentQuizIds, setRecentQuizIds] = useState<string[]>([]);

  // Build Mode state
  const [buildMode, setBuildMode] = useState(false);
  const [buildRotationDeg, setBuildRotationDeg] = useState<number>(0);
  const [buildRotationMode, setBuildRotationMode] =
    useState<BuildRotationMode>('snap45');
  const [selectedBuildDecorId, setSelectedBuildDecorId] =
    useState<DecorItemId | null>(ownedDecorIds[0] ?? null);

  const handleRotateBuild = useCallback(
    (direction: 1 | -1 = 1) => {
      setBuildRotationDeg((prev) =>
        buildRotationMode === 'free'
          ? normalizeRotationDeg(prev + direction * 5)
          : snapRotationDeg45(prev + direction * 45)
      );
    },
    [buildRotationMode]
  );

  const handleToggleBuildRotationMode = useCallback(() => {
    if (buildRotationMode === 'snap45') {
      setBuildRotationMode('free');
    } else {
      setBuildRotationMode('snap45');
      setBuildRotationDeg((prevDeg) => snapRotationDeg45(prevDeg));
    }
  }, [buildRotationMode]);

  // Modal & drawer states
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [radialWheelOpen, setRadialWheelOpen] = useState(false);
  const [brewStartOpen, setBrewStartOpen] = useState(false);
  const [brewGuestId, setBrewGuestId] = useState<string | null>(null);
  const [brewOpen, setBrewOpen] = useState(false);
  const [teleportToCounterTick, setTeleportToCounterTick] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notesInitialTab, setNotesInitialTab] = useState<
    'study' | 'pdfs' | 'practice' | 'calm'
  >('study');
  const [notesPickEventId, setNotesPickEventId] = useState<string | null>(null);
  const [sipPanelOpen, setSipPanelOpen] = useState(false);
  const [sleepOpen] = useState(false);
  const [clinicalOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryInitialTab, setRecoveryInitialTab] = useState<
    'breathe' | 'sleep_breathe' | 'jar'
  >('breathe');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [recipesOpen, setRecipesOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [loanOpen, setLoanOpen] = useState(false);

  // Auto-cancel Hotel placement mode whenever leaving Hotel Tower view
  useEffect(() => {
    if (activeView !== 'tower') {
      setSelectedBuildRoomType(null);
      setHotelToolMode('select');
    }
  }, [activeView]);

  // Fleeting Owl toast
  const [owlTipIdx, setOwlTipIdx] = useState(0);
  const [owlToast, setOwlToast] = useState<string | null>(null);

  // Calm eases toward its load-based target; refresh once now and every minute.
  useEffect(() => {
    refreshCalm();
    const id = window.setInterval(() => refreshCalm(), 60_000);
    return () => window.clearInterval(id);
  }, [refreshCalm]);

  useEffect(() => {
    if (!owlToast) return;
    const id = window.setTimeout(() => setOwlToast(null), 5500);
    return () => window.clearTimeout(id);
  }, [owlToast]);

  // Keyboard shortcuts: Tab (OwlPhone), Q (Radial Wheel), N (Notes), R (Build Rotate), B (Breathe / Close Top Modal), H (Café ⇄ Hotel Tower)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (showTitleScreen || isBedtimeLocked || morningRitualOpen) return;
      if (isTypingElement(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const anyOpen =
        Boolean(activeCareAlert) ||
        Boolean(activeQuiz) ||
        brewOpen ||
        notesOpen ||
        sipPanelOpen ||
        recoveryOpen ||
        phoneOpen ||
        radialWheelOpen ||
        sleepOpen ||
        clinicalOpen ||
        scheduleOpen ||
        shopOpen ||
        recipesOpen ||
        optionsOpen ||
        demoOpen ||
        certOpen ||
        statsOpen ||
        reviewsOpen ||
        loanOpen ||
        brewStartOpen ||
        Boolean(lastShiftSummary);

      if (event.key === 'Tab') {
        event.preventDefault();
        playTapSound(soundEnabled);
        setRadialWheelOpen(false);
        setPhoneOpen((prev) => !prev);
        return;
      }

      const lower = event.key.toLowerCase();
      if (lower === 'q') {
        event.preventDefault();
        playTapSound(soundEnabled);
        setPhoneOpen(false);
        setRadialWheelOpen((prev) => !prev);
        return;
      }

      if (lower === 'r' && buildMode && !anyOpen) {
        if (buildRotationMode === 'free' && event.repeat) {
          return;
        }
        event.preventDefault();
        playTapSound(soundEnabled);
        handleRotateBuild(event.shiftKey ? -1 : 1);
        return;
      }

      if (lower === 'f' && buildMode && !anyOpen && !event.repeat) {
        event.preventDefault();
        playTapSound(soundEnabled);
        handleToggleBuildRotationMode();
        return;
      }

      if (lower === 'b') {
        event.preventDefault();
        // NEVER trigger Breathing Ritual while a modal/drawer/wheel/build mode is open!
        if (activeCareAlert) {
          dismissCareAlert();
          return;
        }
        if (radialWheelOpen) {
          setRadialWheelOpen(false);
          return;
        }
        if (phoneOpen) {
          setPhoneOpen(false);
          return;
        }
        if (recipesOpen) {
          setRecipesOpen(false);
          return;
        }
        if (shopOpen) {
          setShopOpen(false);
          return;
        }
        if (notesOpen) {
          setNotesOpen(false);
          return;
        }
        if (scheduleOpen) {
          setScheduleOpen(false);
          return;
        }
        if (optionsOpen) {
          setOptionsOpen(false);
          return;
        }
        if (demoOpen) {
          setDemoOpen(false);
          return;
        }
        if (certOpen) {
          setCertOpen(false);
          return;
        }
        if (statsOpen) {
          setStatsOpen(false);
          return;
        }
        if (reviewsOpen) {
          setReviewsOpen(false);
          return;
        }
        if (loanOpen) {
          setLoanOpen(false);
          return;
        }
        if (brewStartOpen) {
          setBrewStartOpen(false);
          return;
        }
        if (brewOpen) {
          setBrewOpen(false);
          return;
        }
        if (activeQuiz) {
          setActiveQuiz(null);
          return;
        }
        if (recoveryOpen) {
          setRecoveryOpen(false);
          return;
        }
        if (anyOpen || buildMode) {
          return;
        }
        playTapSound(soundEnabled);
        setRecoveryInitialTab(eveningWindDown ? 'sleep_breathe' : 'breathe');
        setRecoveryOpen(true);
        return;
      }

      if (lower === 'n' && !anyOpen) {
        event.preventDefault();
        playTapSound(soundEnabled);
        setNotesPickEventId(null);
        setNotesInitialTab('study');
        setNotesOpen(true);
      } else if (lower === 'h' && !anyOpen) {
        event.preventDefault();
        playTapSound(soundEnabled);
        setBuildMode(false);
        const nextMode = cameraViewMode === 'cafe' ? 'tower' : 'cafe';
        setActiveView(nextMode);
        setCameraViewMode(nextMode);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showTitleScreen,
    isBedtimeLocked,
    morningRitualOpen,
    soundEnabled,
    eveningWindDown,
    buildMode,
    buildRotationMode,
    cameraViewMode,
    handleRotateBuild,
    handleToggleBuildRotationMode,
    activeCareAlert,
    dismissCareAlert,
    activeQuiz,
    brewOpen,
    notesOpen,
    sipPanelOpen,
    recoveryOpen,
    phoneOpen,
    radialWheelOpen,
    sleepOpen,
    clinicalOpen,
    scheduleOpen,
    shopOpen,
    recipesOpen,
    optionsOpen,
    demoOpen,
    certOpen,
    statsOpen,
    reviewsOpen,
    loanOpen,
    brewStartOpen,
    lastShiftSummary,
  ]);

  const guideToStation = useCallback((stationId: StationId) => {
    setWalkToStationTick((prev) => ({
      stationId,
      tick: (prev?.tick ?? 0) + 1,
    }));
  }, []);

  const formatOrderReminder = useCallback(
    (guestName: string, recipeId: string) => {
      const recipe = getRecipeById(recipeId);
      if (!recipe) {
        return `${guestName} is waiting — grab a base at the Pantry!`;
      }
      const baseLabel = getDrinkBaseMeta(recipe.base).label;
      const modLabels = recipe.modifiers
        .map((m) => getDrinkModifierMeta(m).label)
        .join(', ');
      const detail = modLabels ? `${baseLabel} + ${modLabels}` : baseLabel;
      return `${guestName} wants ${recipe.name} (${detail}) — grab ${baseLabel} at the Pantry!`;
    },
    []
  );

  const openGarnishIfSteeped = useCallback(() => {
    const { held, prepCounter } = useSteepStore.getState().kitchen;
    if (held?.kind === 'cup' || prepCounter.item?.kind === 'cup') {
      setNearestKitchenStation('garnish_counter');
      setPracticeRecipeId(null);
      setBrewOpen(true);
      return true;
    }
    if (held?.kind === 'raw_base') {
      setOwlToast(
        'Steep your tea leaves in Kettle 1–4 first, then bring the cup to Garnish!'
      );
      return false;
    }
    setOwlToast(
      'Pick a base at Pantry and steep it in Kettle 1–4 before garnishing!'
    );
    return false;
  }, []);

  const openBrewForGuest = useCallback(
    (guestId: string | null) => {
      const orderedGuests = cafeFlow.guests.filter(
        (g) => g.phase === 'seated_ordered'
      );
      const target =
        (guestId ? orderedGuests.find((g) => g.id === guestId) : undefined) ??
        orderedGuests[0] ??
        null;
      if (!target) {
        const unorderedCount = cafeFlow.guests.filter(
          (g) => g.phase === 'seated_unordered'
        ).length;
        setOwlToast(
          unorderedCount > 0
            ? 'Walk up to a seated guest with "?" to take their order first!'
            : 'Woodland guests are strolling up the path — give them a moment to take a seat!'
        );
        return;
      }

      if (carryingCup && carryingCup.guestId === target.id) {
        setWalkToGuestTick((prev) => ({
          guestId: target.id,
          tick: (prev?.tick ?? 0) + 1,
        }));
        setOwlToast(`Walking your cup over to ${target.visitorName}!`);
        return;
      }

      const { held, prepCounter, kettles } = useSteepStore.getState().kitchen;
      setBrewGuestId(target.id);
      if (held?.kind === 'cup' || prepCounter.item?.kind === 'cup') {
        guideToStation('garnish_counter');
        setOwlToast(
          `Steeped cup ready! Bring it to Garnish or click ${target.visitorName} to serve.`
        );
        return;
      }
      if (held?.kind === 'raw_base') {
        const emptyIdx = kettles.findIndex((k) => k.status === 'empty');
        if (emptyIdx >= 0) {
          guideToStation(`kettle_${emptyIdx}` as StationId);
        }
        setOwlToast(
          `Steep your ${getDrinkBaseMeta(held.base).label} leaves in Kettle 1–4 first, then bring the cup to Garnish!`
        );
        return;
      }
      setPantryPickerPinned(true);
      guideToStation('pantry');
      setOwlToast(formatOrderReminder(target.visitorName, target.recipeId));
    },
    [cafeFlow.guests, carryingCup, guideToStation, formatOrderReminder]
  );

  const openBrewStation = useCallback(() => {
    if (isBedtimeLocked) return;
    setActiveView('cafe');
    setCameraViewMode('cafe');
    if (cafeFlow.mode === 'idle') {
      setTeleportToCounterTick((t) => t + 1);
      setBrewStartOpen(true);
    } else if (carryingCup) {
      setWalkToGuestTick((prev) => ({
        guestId: carryingCup.guestId,
        tick: (prev?.tick ?? 0) + 1,
      }));
      setOwlToast(
        `Deliver ${carryingCup.recipeName} to ${carryingCup.guestName}'s table!`
      );
    } else {
      openBrewForGuest(null);
    }
  }, [isBedtimeLocked, cafeFlow.mode, carryingCup, openBrewForGuest]);

  const allModuleQuestions = useMemo(
    () => Object.values(moduleQuestions).flat(),
    [moduleQuestions]
  );

  const handleInteractHotelDesk = useCallback(() => {
    const waiting = hotel.guests.find((g) => g.phase === 'awaiting_checkin');
    if (!waiting) {
      setOwlToast('No guests waiting at the front desk right now.');
      return;
    }
    const res = checkInHotelGuest(waiting.id);
    if (res.ok) {
      playOrderDelight(soundEnabled);
      setOwlToast(
        `Checked in ${waiting.name}! They're riding the lift to their room.`
      );
    }
  }, [hotel.guests, checkInHotelGuest, soundEnabled]);

  const handleInteractKitchenStation = useCallback(
    (station: StationId) => {
      playTapSound(soundEnabled);
      switch (station) {
        case 'pantry': {
          setNearestKitchenStation('pantry');
          setPantryPickerPinned(true);
          setOwlToast('Pantry open — pick a base (keys 1–6 or tap below)!');
          break;
        }
        case 'kettle_0':
        case 'kettle_1':
        case 'kettle_2':
        case 'kettle_3':
        case 'kettle_4': {
          const idx = Number(station.slice('kettle_'.length));
          const res = interactKettle(idx);
          if (res.action === 'loaded') {
            setOwlToast(`Kettle ${idx + 1} brewing! Watch for the gold glow.`);
          } else if (res.action === 'picked') {
            playOrderDelight(soundEnabled);
            setOwlToast(`Picked up cup from Kettle ${idx + 1}! Add garnish or serve.`);
          } else if (res.action === 'hands_full') {
            setOwlToast('Hands full — set item on Prep Counter or serve guest.');
          } else if (res.action === 'empty') {
            setOwlToast(`Kettle ${idx + 1} is empty — grab a base at the Pantry!`);
          } else {
            setOwlToast(`Kettle ${idx + 1} is still steeping — give it a moment!`);
          }
          break;
        }
        case 'garnish_counter': {
          openGarnishIfSteeped();
          break;
        }
        case 'dish_sink': {
          const res = interactSink();
          if (res.ok) {
            playFluffChime(soundEnabled);
            setOwlToast('Washing mug in sink (+2 Beans when clean)!');
          } else {
            setOwlToast('Pick up a dirty mug from a table first.');
          }
          break;
        }
        case 'trash_bin': {
          const res = interactTrash();
          if (res.ok) {
            setOwlToast('Tossed item cleanly (zero Bean penalty).');
          }
          break;
        }
      }
    },
    [
      soundEnabled,
      interactKettle,
      interactGarnish,
      interactSink,
      interactTrash,
      openGarnishIfSteeped,
    ]
  );

  const handleTriggerScholarQuiz = useCallback(
    (guestId: string) => {
      const guest = cafeFlow.guests.find((g) => g.id === guestId);
      if (!guest) return;
      const question = pickRandomQuizQuestion(
        studyNotes,
        taskOrders,
        Math.random,
        recentQuizIds,
        allModuleQuestions,
        quizStats
      );
      if (!question) {
        claimScholarVipQuiz(guestId);
        playOrderDelight(soundEnabled);
        setOwlToast(
          `Scholar VIP unlocked for ${guest.visitorName}! Next cup pays 2× Beans!`
        );
        return;
      }
      setRecentQuizIds((prev) => [...prev.slice(-8), question.id]);
      const recipe = getRecipeById(guest.recipeId);
      setActiveQuiz({
        mode: 'scholar_vip',
        guestId: guest.id,
        visitorId: guest.visitorId,
        guestName: `${guest.visitorName} (Scholar VIP ×2)`,
        drinkRecipeName: recipe?.name,
        drinkBase: recipe?.base,
        question,
      });
    },
    [
      cafeFlow.guests,
      studyNotes,
      taskOrders,
      recentQuizIds,
      allModuleQuestions,
      quizStats,
      claimScholarVipQuiz,
      soundEnabled,
    ]
  );

  const handleClickSeatedGuest = useCallback(
    (guestId: string) => {
      const guest = cafeFlow.guests.find((g) => g.id === guestId);
      if (!guest) return;

      // 0. Delivering a carried cup prepared via Garnish Station to this guest
      if (carryingCup && carryingCup.guestId === guestId) {
        const res = deliverCarriedCup(guestId);
        if (res) {
          playOrderDelight(soundEnabled);
          if (res.hotelFull) {
            setOwlToast('Hotel full — build or tidy a room');
          } else if (res.wantsHotelStay) {
            setOwlToast(
              `Served ${guest.visitorName} (+${res.beansAwarded} Beans)! They walked to the front desk to check in!`
            );
          } else {
            setOwlToast(
              `Served ${guest.visitorName} (+${res.beansAwarded} Beans)! ${res.brewResult.feedbackLine}`
            );
          }
        }
        return;
      }

      // 1. Overcooked! hands-on cup delivery directly from kitchen.held
      if (kitchen.held?.kind === 'cup') {
        const outcome = serveKitchenCupToGuest(guestId);
        if (outcome) {
          playOrderDelight(soundEnabled);
          const comboTag =
            outcome.nextComboStreak >= 2
              ? ` · ×${outcome.nextComboStreak} Combo!`
              : '';
          setOwlToast(
            `Served ${guest.visitorName} (+${outcome.beansAwarded} Beans${comboTag})! ${outcome.brewResult.feedbackLine}`
          );
          return;
        }
      }

      // 2. Taking order from a newly seated guest (Review Mode asks a quiz when pool is non-empty)
      if (guest.phase === 'seated_unordered') {
        const recipe = getRecipeById(guest.recipeId);
        const question =
          cafeFlow.mode === 'review'
            ? pickRandomQuizQuestion(
                studyNotes,
                taskOrders,
                Math.random,
                recentQuizIds,
                allModuleQuestions,
                quizStats
              )
            : null;

        // Review Focus #1: skip quiz and go straight to brewing when pool is empty (or Relax Mode)
        if (!question) {
          setLastOrderQuizQuestion(null);
          takeGuestOrder(guest.id, 'skipped');
          setBrewGuestId(guest.id);
          setOwlToast(
            `Order taken for ${guest.visitorName} — walk to the Brew Station (E)!`
          );
          return;
        }

        setRecentQuizIds((prev) => [...prev.slice(-8), question.id]);
        setActiveQuiz({
          mode: 'cafe_order',
          guestId: guest.id,
          visitorId: guest.visitorId,
          guestName: guest.visitorName,
          drinkRecipeName: recipe?.name,
          drinkBase: recipe?.base,
          question,
        });
        return;
      }

      // 3. Guest already ordered — strictly steep-first (never bypass Kettles 1–4)
      if (guest.phase === 'seated_ordered') {
        if (carryingCup && carryingCup.guestId !== guestId) {
          setOwlToast(
            `Deliver ${carryingCup.recipeName} to ${carryingCup.guestName} first!`
          );
          return;
        }
        openBrewForGuest(guest.id);
      }
    },
    [
      cafeFlow.guests,
      cafeFlow.mode,
      kitchen.held,
      serveKitchenCupToGuest,
      carryingCup,
      deliverCarriedCup,
      soundEnabled,
      studyNotes,
      taskOrders,
      allModuleQuestions,
      quizStats,
      recentQuizIds,
      takeGuestOrder,
      setLastOrderQuizQuestion,
      openBrewForGuest,
    ]
  );

  const handleClickHotelRoom = useCallback(
    (roomId: string, action: 'quiz' | 'fluff' | 'repair' | 'select') => {
      if (action === 'repair') {
        const res = repairHotelRoom(roomId);
        if (res.ok) {
          playFluffChime(soundEnabled);
          setOwlToast('🔧 Room repaired to 100%!');
        }
        return;
      }

      if (action === 'fluff') {
        const question = pickRandomQuizQuestion(
          studyNotes,
          taskOrders,
          Math.random,
          recentQuizIds,
          allModuleQuestions,
          quizStats
        );
        if (question) {
          setRecentQuizIds((prev) => [...prev.slice(-8), question.id]);
          playTapSound(soundEnabled);
          setActiveQuiz({
            mode: 'hotel_fluff',
            roomId,
            visitorId: 'rabbit',
            guestName: 'Room Tidy Quiz',
            question,
          });
          return;
        }
        const res = fluffHotelRoom(roomId);
        if (res.ok) {
          playFluffChime(soundEnabled);
          setOwlToast(`✨ Pillows fluffed! +${res.beansEarned} Beans`);
        }
        return;
      }

      if (action === 'quiz') {
        const room = hotel.rooms.find((r) => r.id === roomId);
        const occupant = room?.occupantGuestId
          ? hotel.guests.find((g) => g.id === room.occupantGuestId)
          : undefined;
        const question = pickRandomQuizQuestion(
          studyNotes,
          taskOrders,
          Math.random,
          recentQuizIds,
          allModuleQuestions,
          quizStats
        );
        if (question) {
          setRecentQuizIds((prev) => [...prev.slice(-8), question.id]);
        }
        playRoomBell(soundEnabled);
        setActiveQuiz({
          mode: 'hotel_bell',
          roomId,
          visitorId: occupant?.visitorId ?? 'rabbit',
          guestName: occupant?.name ?? 'Hotel Guest',
          question,
        });
        return;
      }

      // 'select'
      setSelectedHotelRoomId(roomId);
      setActiveView('tower');
      setCameraViewMode('tower');
      const room = hotel.rooms.find((r) => r.id === roomId);
      if (room && room.floor > hotel.elevatorMaxFloor) {
        setOwlToast(
          `🛗 Extend the Elevator Shaft to Floor ${room.floor} so guests can reach this room!`
        );
      }
    },
    [
      fluffHotelRoom,
      repairHotelRoom,
      soundEnabled,
      hotel.rooms,
      hotel.guests,
      hotel.elevatorMaxFloor,
      studyNotes,
      taskOrders,
      allModuleQuestions,
      quizStats,
      recentQuizIds,
    ]
  );

  const handleClickOwl = useCallback(() => {
    playTapSound(soundEnabled);
    setOwlToast(OWL_COZY_TIPS[owlTipIdx % OWL_COZY_TIPS.length]);
    setOwlTipIdx((i) => (i + 1) % OWL_COZY_TIPS.length);
  }, [owlTipIdx, soundEnabled]);

  const handleInteractStation = useCallback(
    (station: StationId) => {
      playTapSound(soundEnabled);
      switch (station) {
        case 'brew_counter':
          openBrewStation();
          break;
        case 'check_in_desk':
          setScheduleOpen(true);
          break;
        case 'breathing_lantern':
          setRecoveryInitialTab('breathe');
          setRecoveryOpen(true);
          break;
        case 'journal_table':
          setNotesPickEventId(null);
          setNotesInitialTab('study');
          setNotesOpen(true);
          break;
        case 'cat_cart_shop':
          setShopOpen(true);
          break;
        case 'herb_garden':
          setRecipesOpen(true);
          break;
        case 'apothecary_station':
          setHealthHubTab('visit');
          setActiveView('health');
          break;
        case 'pantry':
        case 'kettle_0':
        case 'kettle_1':
        case 'kettle_2':
        case 'kettle_3':
        case 'kettle_4':
        case 'garnish_counter':
        case 'dish_sink':
        case 'trash_bin':
          handleInteractKitchenStation(station);
          break;
      }
    },
    [soundEnabled, openBrewStation, handleInteractKitchenStation]
  );

  const handleEnterBuildMode = useCallback(
    (decorId?: DecorItemId) => {
      setShopOpen(false);
      setPhoneOpen(false);
      setCameraViewMode('cafe');
      setBuildMode(true);
      if (decorId) {
        setSelectedBuildDecorId(decorId);
      } else if (!selectedBuildDecorId && ownedDecorIds.length > 0) {
        setSelectedBuildDecorId(ownedDecorIds[0]);
      }
    },
    [ownedDecorIds, selectedBuildDecorId]
  );

  const handleSelectPhoneApp = useCallback(
    (appId: OwlAppId) => {
      setPhoneOpen(false);
      setRadialWheelOpen(false);
      switch (appId) {
        case 'notes':
          setNotesPickEventId(null);
          setNotesInitialTab('study');
          setNotesOpen(true);
          break;
        case 'schedule':
          setScheduleOpen(true);
          break;
        case 'sleep':
          setHealthHubTab('visit');
          setActiveView('health');
          break;
        case 'breathe':
          setRecoveryInitialTab(eveningWindDown ? 'sleep_breathe' : 'breathe');
          setRecoveryOpen(true);
          break;
        case 'recipes':
          setRecipesOpen(true);
          break;
        case 'shop':
          setShopOpen(true);
          break;
        case 'build':
          setActiveView('cafe');
          handleEnterBuildMode();
          break;
        case 'clinical':
          setHealthHubTab('today');
          setActiveView('health');
          break;
        case 'studies':
          setHealthHubTab('visit');
          setActiveView('health');
          break;
        case 'settings':
          setOptionsOpen(true);
          break;
      }
    },
    [eveningWindDown, handleEnterBuildMode]
  );

  const handleSelectRadialAction = useCallback(
    (action: RadialActionId) => {
      setRadialWheelOpen(false);
      switch (action) {
        case 'health':
          setActiveView('health');
          return;
        case 'garnish':
          setActiveView('cafe');
          setCameraViewMode('cafe');
          openGarnishIfSteeped();
          return;
        case 'phone':
          setPhoneOpen(true);
          return;
        default:
          handleSelectPhoneApp(action);
      }
    },
    [handleSelectPhoneApp, openGarnishIfSteeped]
  );

  const handleTakeQuickQuizForEvent = useCallback(
    (eventId: string) => {
      const task = taskOrders.find((t) => t.eventId === eventId);
      const pool = task?.moduleId ? (moduleQuestions[task.moduleId] ?? []) : [];
      const allModuleQs = Object.values(moduleQuestions).flat();
      const picked =
        pool.length > 0
          ? pool[Math.floor(Math.random() * pool.length)]
          : pickRandomQuizQuestion(
              studyNotes,
              taskOrders,
              Math.random,
              recentQuizIds,
              allModuleQs,
              quizStats
            );
      if (!picked) {
        setScheduleOpen(true);
        setOwlToast('Attach a module file (PDF/TXT/MD) to unlock quizzes!');
        return;
      }
      setRecentQuizIds((prev) => [...prev.slice(-8), picked.id]);
      setActiveQuiz({
        mode: 'hotel_bell',
        visitorId: 'hedgehog',
        guestName: task?.title ?? 'Quiz Buddy',
        question: picked,
      });
    },
    [taskOrders, moduleQuestions, studyNotes, recentQuizIds]
  );

  const handleNotificationAction = useCallback(
    (item: AppNotificationItem) => {
      setNotificationsOpen(false);
      setToastNotifId(null);
      if (item.kind === 'medication') {
        const medId = item.meta?.medId;
        if (medId) {
          toggleMedicationLog(medId);
          playOrderDelight(soundEnabled);
          setOwlToast(`Logged ${item.meta?.medName ?? 'medication'} as taken (+15 Beans)!`);
        } else {
          setHealthHubTab('today');
          setActiveView('health');
        }
      } else if (item.kind === 'exam_quiz') {
        if (item.meta?.eventId) {
          handleTakeQuickQuizForEvent(item.meta.eventId);
        } else {
          setScheduleOpen(true);
        }
      } else if (item.kind === 'burnout_break') {
        setRecoveryInitialTab('breathe');
        setRecoveryOpen(true);
      } else if (item.kind === 'morning_checkin') {
        setHealthHubTab('today');
        setActiveView('health');
      }
    },
    [toggleMedicationLog, soundEnabled, handleTakeQuickQuizForEvent]
  );

  const handleSendTestNotification = useCallback(() => {
    const testItem: AppNotificationItem = {
      id: `test-reminder-${Date.now()}`,
      kind: 'medication',
      title: 'Test Reminder: Vitamin D3',
      body: 'Gentle reminder check — click Mark Taken or Snooze 15m (respects quiet hours!).',
      createdAt: new Date().toISOString(),
      read: false,
      actionLabel: 'Mark Taken',
      meta: { medName: 'Vitamin D3 (Demo)' },
    };
    pushNotification(testItem);
    setToastNotifId(testItem.id);
    playFluffChime(soundEnabled);
  }, [pushNotification, soundEnabled]);

  // Background Reminder & Upcoming-Exam Auto-Quiz Evaluator
  useEffect(() => {
    if (showTitleScreen || morningRitualOpen) return;
    const due = evaluateDueReminders({
      now,
      todayKey,
      medicationLogs,
      taskOrders,
      burnoutScore: 40,
      calm,
      morningCheckInDone: recoveryCheckIns.some((r) => r.dateKey === todayKey),
      existingNotifications: notifications,
      prefs: notificationPrefs,
    });
    if (due.length > 0) {
      const first = due[0];
      const added = pushNotification(first);
      if (added) setToastNotifId(first.id);
    }
  }, [
    now,
    showTitleScreen,
    morningRitualOpen,
    todayKey,
    medicationLogs,
    taskOrders,
    calm,
    recoveryCheckIns,
    notifications,
    notificationPrefs,
    pushNotification,
  ]);

  // Timers pause during Morning Ritual, Quiz, Hotel Tower, Notes, Breathing, OwlPhone, and menus — NOT during active brewing!
  const isShiftTimerPaused =
    Boolean(activeCareAlert) ||
    morningRitualOpen ||
    Boolean(activeQuiz) ||
    cameraViewMode === 'tower' ||
    notesOpen ||
    sipPanelOpen ||
    recoveryOpen ||
    phoneOpen ||
    radialWheelOpen ||
    sleepOpen ||
    clinicalOpen ||
    scheduleOpen ||
    shopOpen ||
    recipesOpen ||
    optionsOpen ||
    demoOpen ||
    certOpen ||
    statsOpen ||
    reviewsOpen ||
    loanOpen ||
    brewStartOpen ||
    Boolean(lastShiftSummary) ||
    isBedtimeLocked;

  const anyModalOpen =
    Boolean(activeCareAlert) ||
    morningRitualOpen ||
    Boolean(activeQuiz) ||
    brewOpen ||
    notesOpen ||
    sipPanelOpen ||
    recoveryOpen ||
    phoneOpen ||
    radialWheelOpen ||
    sleepOpen ||
    clinicalOpen ||
    scheduleOpen ||
    shopOpen ||
    recipesOpen ||
    optionsOpen ||
    demoOpen ||
    certOpen ||
    statsOpen ||
    reviewsOpen ||
    loanOpen ||
    brewStartOpen ||
    Boolean(lastShiftSummary) ||
    isBedtimeLocked;

  // Gentle auto-café autopilot: keep Lobby warmly alive in untimed Relax mode
  useEffect(() => {
    if (!showTitleScreen && !morningRitualOpen && cafeFlow.mode === 'idle') {
      startCafeShift('relax');
    }
  }, [showTitleScreen, morningRitualOpen, cafeFlow.mode, startCafeShift]);

  // Global Keybinds: [1][2][3] views, [T]/[V] Health tabs, [M] Notifs, [C] Schedule, [?] Help, [Esc] Cancel Hotel Placement
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (showTitleScreen || morningRitualOpen || isTypingElement(e.target)) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();

      if (e.key === 'Escape' && hotelToolMode === 'build' && selectedBuildRoomType) {
        e.preventDefault();
        setSelectedBuildRoomType(null);
        setHotelToolMode('select');
        setOwlToast('Exited room placement mode.');
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (anyModalOpen || notificationsOpen || shortcutsOpen) return;

      if (key === '1') {
        e.preventDefault();
        setBuildMode(false);
        setActiveView('health');
      } else if (key === '2') {
        e.preventDefault();
        setBuildMode(false);
        setActiveView('cafe');
        setCameraViewMode('cafe');
      } else if (key === '3') {
        e.preventDefault();
        setBuildMode(false);
        setActiveView('tower');
        setCameraViewMode('tower');
      } else if (key === 't' && activeView === 'health') {
        e.preventDefault();
        setHealthHubTab('today');
      } else if (key === 'v' && activeView === 'health') {
        e.preventDefault();
        setHealthHubTab('visit');
      } else if (key === 'm') {
        e.preventDefault();
        setNotificationsOpen((v) => !v);
      } else if (key === 'c') {
        e.preventDefault();
        setScheduleOpen(true);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [
    showTitleScreen,
    morningRitualOpen,
    hotelToolMode,
    selectedBuildRoomType,
    anyModalOpen,
    notificationsOpen,
    shortcutsOpen,
    activeView,
  ]);

  const cameraFocus: CameraFocusMode = buildMode
    ? 'build'
    : cameraViewMode === 'tower'
      ? 'tower'
      : brewOpen
        ? 'brew'
        : recoveryOpen
          ? 'breathe'
          : 'roam';

  const useTwilightTheme =
    sampleDayNightLighting(cycleHour).isNightLike ||
    isBedtimeLocked ||
    (eveningWindDown && cafeFlow.mode === 'relax');

  const showBedtimeOverlay =
    !showTitleScreen &&
    isBedtimeLocked &&
    !recoveryOpen &&
    !sleepOpen &&
    !demoOpen;

  const showHotelControlBar =
    activeView === 'tower' &&
    cameraViewMode === 'tower' &&
    !showTitleScreen &&
    !showBedtimeOverlay &&
    !buildMode &&
    !anyModalOpen &&
    !notificationsOpen &&
    !shortcutsOpen;

  const openScheduleTasks = useMemo(
    () => taskOrders.filter((t) => t.status === 'open'),
    [taskOrders]
  );

  const todayMorningMeds = useMemo(
    () =>
      medicationLogs.filter(
        (m) => m.dateKey === todayKey && !m.taken
      ),
    [medicationLogs, todayKey]
  );

  return (
    <main
      data-cafe-plot-tier={cafePlotTier}
      className={`relative h-dvh w-screen overflow-hidden bg-[#F7EFE0] ${
        useTwilightTheme ? 'theme-twilight' : ''
      }`}
    >
      {/* Live Full-Viewport 3D Cozy Woodland Café & Cutaway Steepy Hotel Tower */}
      <Steep3DWorld
        isTitleScreen={showTitleScreen}
        isPaused={showTitleScreen || anyModalOpen}
        isBedtimeLocked={isBedtimeLocked}
        isShiftTimerPaused={isShiftTimerPaused}
        cameraFocus={cameraFocus}
        buildMode={buildMode}
        buildRotationDeg={buildRotationDeg}
        buildRotationMode={buildRotationMode}
        onChangeBuildRotationDeg={setBuildRotationDeg}
        selectedBuildDecorId={selectedBuildDecorId}
        teleportToCounterTick={teleportToCounterTick}
        walkToGuestTick={walkToGuestTick}
        onSelectAnchorSlot={(anchorId) => {
          if (selectedBuildDecorId === null) {
            removeDecor(anchorId);
            playTapSound(soundEnabled);
            setOwlToast('Removed decor item from anchor spot.');
            return;
          }
          const ok = placeDecor(anchorId, selectedBuildDecorId);
          const item = getDecorById(selectedBuildDecorId);
          if (ok) {
            playDecorPlace(soundEnabled);
            setOwlToast(
              item?.category === 'hanging'
                ? `Hung ${item.name} overhead!`
                : `Placed ${item?.name ?? 'decor'} on spot!`
            );
          } else {
            playTapSound(soundEnabled);
            setOwlToast(
              `${item?.name ?? 'That item'} cannot be placed on that spot.`
            );
          }
        }}
        onPlaceGridDecor={(decorId, col, row, rotation, rotationDeg) => {
          placeDecorOnGrid(decorId, col, row, rotation, rotationDeg);
          playDecorPlace(soundEnabled);
          const item = getDecorById(decorId);
          const placedDeg =
            Math.round(getDecorRotationDeg(rotation, rotationDeg)) % 360;
          setOwlToast(
            `Placed ${item?.name ?? 'decor'} on terrace grid (${placedDeg}°)!`
          );
        }}
        onRemoveGridDecor={(id) => {
          removeGridDecor(id);
          playTapSound(soundEnabled);
          setOwlToast('Removed decor item from terrace grid.');
        }}
        onInteractStation={handleInteractStation}
        onInteractGuest={handleClickSeatedGuest}
        onInteractHotelDesk={handleInteractHotelDesk}
        onSelectOrder={handleClickSeatedGuest}
        onClickSeatedGuest={handleClickSeatedGuest}
        onClickHotelRoom={handleClickHotelRoom}
        onClickOwl={handleClickOwl}
        towerZoomPreset={towerZoomPreset}
        hotelToolMode={hotelToolMode}
        selectedBuildRoomType={selectedBuildRoomType}
        onNearestKitchenStationChange={(station) => {
          setNearestKitchenStation(station);
          if (station !== 'pantry') {
            setPantryPickerPinned(false);
          }
        }}
        walkToStationTick={walkToStationTick}
        onExpandWing={() => {
          const res = expandHotelWing();
          if (res.ok) {
            playOrderDelight(soundEnabled);
            setOwlToast(`Expanded hotel wing to ${res.slotsPerFloor} slots/floor!`);
          } else {
            setOwlToast(res.reason ?? 'Could not expand wing.');
          }
        }}
        onExpandShaft={() => {
          const res = expandElevatorShaft();
          if (res.ok) {
            playOrderDelight(soundEnabled);
            setOwlToast(`Extended elevator shaft to Floor ${res.elevatorMaxFloor}!`);
          } else {
            setOwlToast(res.reason ?? 'Could not expand shaft.');
          }
        }}
        onBuildHotelRoomAtSlot={(roomId: string, type: BuildableHotelRoomType) => {
          const res = buildHotelRoom(roomId, type);
          if (res.ok) {
            playOrderDelight(soundEnabled);
            setSelectedHotelRoomId(roomId);
            const meta = getHotelRoomMeta(type);
            const nextState = useSteepStore.getState();
            const hasMoreEmpty = nextState.hotel.rooms.some(
              (r) => r.floor >= 2 && r.type === null && r.id !== roomId
            );
            const canAffordNext =
              meta ? nextState.beans >= meta.cost : false;
            if (!hasMoreEmpty || !canAffordNext) {
              setSelectedBuildRoomType(null);
              setHotelToolMode('select');
              setOwlToast(
                !hasMoreEmpty
                  ? 'Room built! Unlock another floor for more space.'
                  : 'Room built! Exiting placement mode (need more Beans for another).'
              );
            } else {
              setOwlToast(
                `Built ${meta?.name ?? 'room'}! Click another green-bordered room or press Esc.`
              );
            }
          } else {
            setOwlToast(res.reason ?? 'Could not build room here.');
          }
        }}
        onDemolishHotelRoom={(roomId: string) => {
          const res = demolishHotelRoom(roomId);
          if (res.ok) {
            playTapSound(soundEnabled);
            if (selectedHotelRoomId === roomId) setSelectedHotelRoomId(null);
            setOwlToast(`Demolished room (+${res.refund} Beans refund).`);
          } else {
            setOwlToast(res.reason ?? 'Could not demolish room.');
          }
        }}
        onInteractKitchenStation={handleInteractKitchenStation}
      />

      {/* Low Calm gently dims the café. Visual only; never removes progress. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-[#3B291C] transition-opacity duration-700"
        style={{ opacity: calm >= 60 ? 0 : ((60 - calm) / 60) * 0.3 }}
      />

      {/* Overcooked-inspired "OPEN!" / "RELAX!" shift start splash (Café Lobby view only) */}
      <ShiftOpenSplash
        mode={
          activeView === 'cafe' && cafeFlow.mode !== 'idle'
            ? cafeFlow.mode
            : null
        }
        tick={shiftOpenSplashTick}
      />

      {/* Title Screen vs Bedtime Curfew vs Build Bar vs Main Café HUD */}
      {showTitleScreen ? (
        <TitleScreenOverlay
          playerName={profile.name}
          onChangePlayerName={setPlayerName}
          onPlay={() => {
            setHasStarted(true);
            setShowTitleScreen(false);
          }}
          onLoadDemo={() => {
            loadFinalsWeekDemo();
            setHasStarted(true);
            setShowTitleScreen(false);
          }}
          onOpenOptions={() => setOptionsOpen(true)}
        />
      ) : buildMode ? (
        <BuildModeBar
          selectedDecorId={selectedBuildDecorId}
          buildRotationDeg={buildRotationDeg}
          buildRotationMode={buildRotationMode}
          onToggleRotationMode={handleToggleBuildRotationMode}
          onChangeRotationDeg={setBuildRotationDeg}
          onRotate={handleRotateBuild}
          onSelectDecor={setSelectedBuildDecorId}
          onExitBuildMode={() => setBuildMode(false)}
          onOpenShop={() => setShopOpen(true)}
        />
      ) : (
        <SteepHudOverlay
          owlToast={owlToast}
          onDismissOwlToast={() => setOwlToast(null)}
          onOpenPhone={() => setPhoneOpen(true)}
          onOpenRadialWheel={() => setRadialWheelOpen(true)}
          onOpenBrewStation={openBrewStation}
          onOpenBrewGuest={(guestId) => openBrewForGuest(guestId)}
          onClickSeatedGuest={handleClickSeatedGuest}
          onOpenNotes={() => {
            setNotesPickEventId(null);
            setNotesInitialTab('study');
            setNotesOpen(true);
          }}
          onOpenBreathe={() => {
            setRecoveryInitialTab(eveningWindDown ? 'sleep_breathe' : 'breathe');
            setRecoveryOpen(true);
          }}
          onOpenSleep={() => {
            setHealthHubTab('today');
            setActiveView('health');
          }}
          onOpenDemo={() => setDemoOpen(true)}
          onResumeStudy={() => setSipPanelOpen(true)}
          activeView={activeView}
          cameraViewMode={cameraViewMode}
          onChangeView={(view) => {
            setBuildMode(false);
            setActiveView(view);
            if (view === 'cafe' || view === 'tower') {
              setCameraViewMode(view);
            }
          }}
          onToggleCameraView={(mode) => {
            setBuildMode(false);
            setActiveView(mode);
            setCameraViewMode(mode);
          }}
          onOpenNotifications={() => setNotificationsOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenGarnishModal={() => {
            openGarnishIfSteeped();
          }}
          unreadNotificationsCount={notifications.filter((n) => !n.read).length}
          onOpenCertification={() => setCertOpen(true)}
          onTriggerScholarQuiz={handleTriggerScholarQuiz}
          onOpenClinical={(tab) => {
            setHealthHubTab(tab === 'vitals' ? 'visit' : 'today');
            setActiveView('health');
          }}
          comboStreak={kitchen.comboStreak}
        />
      )}

      {/* Primary Health Hub [1]: Today's Check-In & Share for Visit */}
      <HealthHubView
        open={
          activeView === 'health' &&
          !showTitleScreen &&
          !morningRitualOpen &&
          !buildMode &&
          !anyModalOpen &&
          !notificationsOpen &&
          !shortcutsOpen
        }
        activeTab={healthHubTab}
        onChangeTab={setHealthHubTab}
        onOpenSchedule={() => setScheduleOpen(true)}
        onOpenBreathe={() => {
          setRecoveryInitialTab('breathe');
          setRecoveryOpen(true);
        }}
        onOpenCafe={() => {
          setActiveView('cafe');
          setCameraViewMode('cafe');
        }}
        onTakeQuickQuiz={handleTakeQuickQuizForEvent}
      />

      {/* Overcooked! Live Kitchen HUD Overlay (visible during active Café shifts) */}
      <KitchenHudOverlay
        kitchen={kitchen}
        activeGuests={cafeFlow.guests}
        nearestStation={nearestKitchenStation}
        soundEnabled={soundEnabled}
        slotsPerFloor={hotel.slotsPerFloor}
        forceShowPantry={pantryPickerPinned}
        carryingCup={carryingCup}
        onDeliverCarrying={(guestId) => handleClickSeatedGuest(guestId)}
        visible={
          activeView === 'cafe' &&
          cameraViewMode === 'cafe' &&
          cafeFlow.mode !== 'idle' &&
          !showTitleScreen &&
          !showBedtimeOverlay &&
          !anyModalOpen &&
          !buildMode
        }
        onPickBase={(base: DrinkBaseId) => {
          pickPantryBase(base);
          setPantryPickerPinned(false);
          const baseLabel = getDrinkBaseMeta(base).label;
          setOwlToast(
            `Grabbed ${baseLabel} leaves — walk to an empty kettle!`
          );
        }}
        onToggleGarnish={(modifier: DrinkModifierId) => {
          interactGarnish(modifier);
        }}
        onClearTrash={() => {
          interactTrash();
        }}
        onTogglePrepSlot={() => {
          interactGarnish();
        }}
        onInteractKettle={(idx: number) => {
          guideToStation(`kettle_${idx}` as StationId);
        }}
        onWalkToStation={(stationId) => {
          guideToStation(stationId);
        }}
      />

      {/* 3D Theme Hotel Tower Control Bar */}
      {showHotelControlBar && (
        <HotelControlBar
          selectedRoomId={selectedHotelRoomId}
          onSelectRoom={setSelectedHotelRoomId}
          onBackToCafe={() => {
            setActiveView('cafe');
            setCameraViewMode('cafe');
          }}
          towerZoomPreset={towerZoomPreset}
          onChangeZoomPreset={setTowerZoomPreset}
          hotelToolMode={hotelToolMode}
          onChangeToolMode={setHotelToolMode}
          selectedBuildRoomType={selectedBuildRoomType}
          onSelectBuildRoomType={setSelectedBuildRoomType}
          onOpenLoanModal={() => setLoanOpen(true)}
          onOpenReviewsModal={() => setReviewsOpen(true)}
          onOpenStatsModal={() => setStatsOpen(true)}
        />
      )}

      {/* 2-Step Daily Good Morning Sleep Check & Today's Plan Ritual */}
      <MorningRitualModal
        open={morningRitualOpen}
        playerName={profile.name}
        openScheduleTasks={openScheduleTasks}
        studyNotes={studyNotes}
        estimatedHotelBonus={estimatedHotelBonus}
        todayMorningMeds={todayMorningMeds}
        onComplete={(payload) => {
          const res = completeMorningRitual(payload);
          let healthBonusCount = 0;
          const nowIso = new Date().toISOString();
          if (
            payload.morningVital &&
            (payload.morningVital.systolic || payload.morningVital.diastolic)
          ) {
            addClinicalVital({
              timestamp: nowIso,
              dateKey: todayKey,
              slot: 'am',
              ...(payload.morningVital.systolic
                ? { systolic: payload.morningVital.systolic }
                : {}),
              ...(payload.morningVital.diastolic
                ? { diastolic: payload.morningVital.diastolic }
                : {}),
              source: 'manual',
              note: 'Morning Ritual quick check-in',
            });
            healthBonusCount += 1;
          }
          if (payload.takenMedIds && payload.takenMedIds.length > 0) {
            for (const medId of payload.takenMedIds) {
              toggleMedicationLog(medId);
              healthBonusCount += 1;
            }
          }
          if (payload.recoveryCheckIn) {
            upsertTodayRecoveryCheckIn({
              comfortLevel: payload.recoveryCheckIn.comfortLevel,
              difficultyNote: payload.recoveryCheckIn.difficultyNote,
              difficultyTags: payload.recoveryCheckIn.difficultyTags,
            });
            payload.recoveryCheckIn.doneMilestoneIndices.forEach((idx) => {
              const label = DEFAULT_RECOVERY_MILESTONE_LABELS[idx];
              if (label) toggleRecoveryMilestone(`m-${idx}`);
            });
          }
          playOrderDelight(soundEnabled);
          setOwlToast(
            healthBonusCount > 0
              ? `Good morning, ${profile.name}! +${res.totalBeansAwarded} Beans (+${healthBonusCount * 15} Health Check-In Beans & Herb Planter blooming!).`
              : `Good morning, ${profile.name}! +${res.totalBeansAwarded} Beans (incl. +${res.morningHotelBonusBeans} Morning Hotel Bonus).`
          );
        }}
      />

      {/* Shared Strict Note/Schedule Quiz & Order-Taking Dialogue */}
      <GuestQuizModal
        open={Boolean(activeQuiz)}
        mode={
          activeQuiz?.mode === 'scholar_vip'
            ? 'cafe_order'
            : activeQuiz?.mode ?? 'cafe_order'
        }
        visitorId={activeQuiz?.visitorId ?? 'hedgehog'}
        guestName={activeQuiz?.guestName ?? 'Guest'}
        drinkRecipeName={activeQuiz?.drinkRecipeName}
        drinkBase={activeQuiz?.drinkBase}
        question={activeQuiz?.question ?? null}
        studyLoungeBonusBeans={hotelBuffs.quizBonusBeans}
        onFinish={(result) => {
          const current = activeQuiz;
          setActiveQuiz(null);
          if (!current) return;

          if (current.mode === 'scholar_vip' && current.guestId) {
            if (result.answered && result.correct) {
              claimScholarVipQuiz(current.guestId);
              recordQuizResult({ source: 'cafe', correct: true });
              playOrderDelight(soundEnabled);
              setOwlToast(
                `🎓 Scholar VIP bonus! ${current.guestName} cup now pays 2× Beans & +8 Rep!`
              );
            } else {
              setOwlToast(
                `Good review! Serve ${current.guestName} anytime — zero penalty.`
              );
            }
          } else if (current.mode === 'cafe_order' && current.guestId) {
            const quizOutcome =
              current.question && result.answered
                ? result.correct
                  ? 'correct'
                  : 'wrong'
                : 'skipped';
            if (current.question && result.answered) {
              recordQuizResult({
                source: 'cafe',
                correct: result.correct,
              });
            }
            takeGuestOrder(current.guestId, quizOutcome);
            setBrewGuestId(current.guestId);
            setLastOrderQuizQuestion(current.question);
            setOwlToast(
              `Order taken for ${current.guestName} — walk to the Brew Station (E)!`
            );
          } else if (current.mode === 'hotel_fluff' && current.roomId) {
            const wrongQuizAnswer = result.answered && !result.correct;
            const res = fluffHotelRoom(current.roomId, { wrongQuizAnswer });
            if (res.ok) {
              playFluffChime(soundEnabled);
              setOwlToast(
                wrongQuizAnswer
                  ? `Room tidied! +${res.beansEarned} Beans (60% quiz tip)`
                  : `✨ Pillows fluffed! +${res.beansEarned} Beans`
              );
            }
          } else if (current.mode === 'hotel_bell') {
            const reward = recordQuizResult({
              source: 'hotel',
              roomId: current.roomId,
              correct: result.correct,
            });
            setOwlToast(
              result.correct
                ? `Room Bell answered! +${reward.beansAwarded} Beans & +${reward.calmDelta} Calm`
                : `Note reviewed! +${reward.beansAwarded} Beans — zero penalty.`
            );
          }
        }}
        onClose={() => setActiveQuiz(null)}
      />

      {/* OwlPhone 3x3 App Drawer */}
      <OwlPhoneDrawer
        open={phoneOpen}
        onClose={() => setPhoneOpen(false)}
        onSelectApp={handleSelectPhoneApp}
        calm={calm}
        isEveningWindDown={eveningWindDown}
        notesCount={studyNotes.length}
        claimableMilestonesCount={claimableMilestonesCount}
        soundEnabled={soundEnabled}
        dailyPlan={dailyPlan}
        openTasks={openScheduleTasks}
        onToggleFocusItem={toggleDailyFocusItem}
        onCompleteScheduleTask={(eventId) => {
          completeTask(eventId);
          setOwlToast('Task checked off! +Beans & +Calm');
        }}
      />

      {/* Brew Station Mode Picker (Review 4:00 vs Relax Untimed) */}
      <BrewStationStartModal
        open={brewStartOpen}
        onClose={() => setBrewStartOpen(false)}
        onStartShift={(mode) => {
          setBrewStartOpen(false);
          startCafeShift(mode);
        }}
        isEveningWindDown={eveningWindDown}
        notesCount={studyNotes.length}
        onOpenNotes={() => {
          setBrewStartOpen(false);
          setNotesPickEventId(null);
          setNotesInitialTab('study');
          setNotesOpen(true);
        }}
      />

      {/* Overcooked-inspired Cozy Paper Shift Receipt */}
      <ShiftReceiptModal
        summary={lastShiftSummary}
        cafeStars={cafeStars}
        cafeLevel={cafeLevel}
        bestShiftBeans={bestShiftBeans}
        quizBonusBeans={shiftQuizBonusBeans}
        showMicroBreakNudge={consecutiveReviewShifts >= 2 || calm < 45}
        onTakeMicroBreak={() => {
          dismissShiftSummary();
          setRecoveryInitialTab('breathe');
          setRecoveryOpen(true);
        }}
        onClose={dismissShiftSummary}
      />

      {/* Gameplay, Study, Mental Health & Sleep Modals */}
      <TactileBrewModal
        open={brewOpen}
        guestId={practiceRecipeId ? null : brewGuestId}
        onClose={() => {
          setBrewOpen(false);
          setPracticeRecipeId(null);
        }}
        onSelectAnotherGuest={(nextId) => setBrewGuestId(nextId)}
        onOpenNotes={() => {
          setBrewOpen(false);
          setPracticeRecipeId(null);
          setNotesPickEventId(null);
          setNotesInitialTab('study');
          setNotesOpen(true);
        }}
      />

      <NotesShelfModal
        open={notesOpen}
        pickForEventId={notesPickEventId}
        initialTab={notesInitialTab}
        onClose={() => setNotesOpen(false)}
        onSipStarted={() => setSipPanelOpen(true)}
      />

      <FocusSipPanel
        open={sipPanelOpen}
        onLeave={() => setSipPanelOpen(false)}
      />

      <ScheduleModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onOpenBreathe={() => {
          setScheduleOpen(false);
          setRecoveryInitialTab('breathe');
          setRecoveryOpen(true);
        }}
        onTakeQuickQuiz={handleTakeQuickQuizForEvent}
      />

      <NotificationCenter
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        onAction={handleNotificationAction}
        onSendTestNotification={handleSendTestNotification}
      />

      <NotificationToastBanner
        item={
          toastNotifId
            ? notifications.find((n) => n.id === toastNotifId && !n.read) ?? null
            : null
        }
        onAction={handleNotificationAction}
        onSnooze={(id) => {
          snoozeMedicationReminder(id, 15);
          setToastNotifId(null);
          setOwlToast('Reminder snoozed gently for 15 minutes.');
        }}
        onDismiss={(id) => {
          markNotificationRead(id);
          setToastNotifId(null);
        }}
      />

      <ShortcutLegendModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <DecorShopModal
        open={shopOpen}
        onClose={() => setShopOpen(false)}
        onPlaceInBuildMode={(decorId) => handleEnterBuildMode(decorId)}
      />

      <RecipeBookModal
        open={recipesOpen}
        onClose={() => setRecipesOpen(false)}
        onPracticeRecipe={(recipeId: string) => {
          const rec = getRecipeById(recipeId);
          setRecipesOpen(false);
          if (cafeFlow.mode !== 'idle') {
            setPantryPickerPinned(true);
            guideToStation('pantry');
            setOwlToast(
              `Practice ${rec?.name ?? 'this recipe'} live at the Pantry & Kettles!`
            );
            return;
          }
          setPracticeRecipeId(recipeId);
          setBrewGuestId(null);
          setBrewOpen(true);
          if (rec) {
            setOwlToast(`Practice Brew: ${rec.name} (won't affect shifts)!`);
          }
        }}
      />

      <OptionsModal
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        onReturnToTitle={() => {
          setOptionsOpen(false);
          setBuildMode(false);
          setCameraViewMode('cafe');
          setShowTitleScreen(true);
        }}
      />

      <DemoModal open={demoOpen} onClose={() => setDemoOpen(false)} />

      {/* Theme Hotel Tycoon Modals */}
      <HotelCertificationModal
        open={certOpen}
        onClose={() => setCertOpen(false)}
        hotel={hotel}
        beans={beans}
        onCertify={() => {
          const res = certifyHotelStar();
          if (res.ok) {
            playOrderDelight(soundEnabled);
            setOwlToast(`🎉 Certified ${res.newStars}★ Steepy Hotel!`);
          } else {
            setOwlToast(res.reason ?? 'Requirements not met yet.');
          }
        }}
      />

      <CareAlertModal
        alert={activeCareAlert}
        soundEnabled={soundEnabled}
        onDismiss={dismissCareAlert}
        onOpenReport={() => {
          dismissCareAlert();
          setHealthHubTab('visit');
          setActiveView('health');
        }}
        onOpenBreathe={() => {
          dismissCareAlert();
          setRecoveryInitialTab('breathe');
          setRecoveryOpen(true);
        }}
      />

      <RadialWheelOverlay
        open={radialWheelOpen}
        soundEnabled={soundEnabled}
        onClose={() => setRadialWheelOpen(false)}
        onSelect={handleSelectRadialAction}
      />

      <RecoveryStationsModal
        open={recoveryOpen}
        initialTab={recoveryInitialTab}
        onClose={() => setRecoveryOpen(false)}
      />

      <GuestReviewsModal
        open={reviewsOpen}
        onClose={() => setReviewsOpen(false)}
        hotel={hotel}
      />
    </main>
  );
}

export default App;
