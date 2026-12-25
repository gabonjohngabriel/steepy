import { useCallback, useEffect, useMemo, useState } from 'react';
import { getLocalDateKey, useSteepStore } from './store/useSteepStore';
import {
  getAnchorById,
  getDecorById,
  isDecorAllowedAtAnchor,
} from './lib/decorCatalog';
import {
  computeHotelBuffs,
  computeMorningHotelBonus,
} from './lib/hotelEngine';
import { pickRandomQuizQuestion } from './lib/noteQuizEngine';
import { getRecipeById } from './lib/recipes';
import {
  evaluateMilestones,
  isEveningWindDown,
  isWithinBedtime,
  minutesUntilWake,
} from './lib/sleepEngine';
import {
  playDecorPlace,
  playFluffChime,
  playOrderDelight,
  playRoomBell,
  playTapSound,
  setAmbienceMode,
} from './lib/sound';
import type { StationId } from './lib/world25d';
import type { NoteQuizQuestion } from './types/quiz';
import type {
  AnchorSlotId,
  CameraFocusMode,
  DecorItemId,
  DrinkBaseId,
  VisitorId,
} from './types/wellness';
import type { OwlAppId } from './components/game/CafeIcons';
import { Steep3DWorld } from './components/game/Steep3DWorld';
import { TitleScreenOverlay } from './components/game/TitleScreenOverlay';
import { MorningRitualModal } from './components/game/MorningRitualModal';
import { SteepHudOverlay } from './components/game/SteepHudOverlay';
import { HotelControlBar } from './components/game/HotelControlBar';
import { GuestQuizModal } from './components/game/GuestQuizModal';
import { OwlPhoneDrawer } from './components/game/OwlPhoneDrawer';
import {
  BrewStationStartModal,
  ShiftOpenSplash,
} from './components/game/BrewStationStartModal';
import { ShiftReceiptModal } from './components/game/ShiftReceiptModal';
import { BedtimeLockOverlay } from './components/game/BedtimeLockOverlay';
import { TactileBrewModal } from './components/game/TactileBrewModal';
import { NotesShelfModal } from './components/game/NotesShelfModal';
import { FocusSipPanel } from './components/game/FocusSipPanel';
import { SleepWellnessModal } from './components/game/SleepWellnessModal';
import { StudiesModal } from './components/game/StudiesModal';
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
  mode: 'cafe_order' | 'hotel_bell' | 'hotel_fluff';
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
  const cafeFlow = useSteepStore((s) => s.cafeFlow);
  const hotel = useSteepStore((s) => s.hotel);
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
  const lightingMode = useSteepStore((s) => s.lightingMode);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const hasStarted = useSteepStore((s) => s.hasStarted);
  const calm = useSteepStore((s) => s.calm);
  const cafeStars = useSteepStore((s) => s.cafeStars);
  const cafeLevel = useSteepStore((s) => s.cafeLevel);
  const lastShiftSummary = useSteepStore((s) => s.lastShiftSummary);
  const shiftOpenSplashTick = useSteepStore((s) => s.shiftOpenSplashTick);
  const ownedDecorIds = useSteepStore((s) => s.ownedDecorIds);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const claimedMilestones = useSteepStore((s) => s.claimedMilestones);
  const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
  const totalNotesRead = useSteepStore((s) => s.totalNotesRead);
  const totalBreathsCompleted = useSteepStore((s) => s.totalBreathsCompleted);
  const sleepCheckIns = useSteepStore((s) => s.sleepCheckIns);
  const shiftsCompleted = useSteepStore((s) => s.shiftsCompleted);
  const relaxShiftsCompleted = useSteepStore((s) => s.relaxShiftsCompleted);

  const completeMorningRitual = useSteepStore((s) => s.completeMorningRitual);
  const toggleDailyFocusItem = useSteepStore((s) => s.toggleDailyFocusItem);
  const completeTask = useSteepStore((s) => s.completeTask);
  const takeGuestOrder = useSteepStore((s) => s.takeGuestOrder);
  const deliverCarriedCup = useSteepStore((s) => s.deliverCarriedCup);
  const recordQuizResult = useSteepStore((s) => s.recordQuizResult);
  const fluffHotelRoom = useSteepStore((s) => s.fluffHotelRoom);
  const checkInHotelGuest = useSteepStore((s) => s.checkInHotelGuest);
  const startCafeShift = useSteepStore((s) => s.startCafeShift);
  const dismissShiftSummary = useSteepStore((s) => s.dismissShiftSummary);
  const loadFinalsWeekDemo = useSteepStore((s) => s.loadFinalsWeekDemo);
  const refreshCalm = useSteepStore((s) => s.refreshCalm);
  const updateSleepSettings = useSteepStore((s) => s.updateSleepSettings);
  const placeDecorAtAnchor = useSteepStore((s) => s.placeDecorAtAnchor);
  const setHasStarted = useSteepStore((s) => s.setHasStarted);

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
  const wakeMinutes = minutesUntilWake(now, sleepSettings);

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
    const decorPlacedCount = Object.values(placedDecor).filter(Boolean).length;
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
    placedDecor,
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

  // Camera view & Hotel Tower selection
  const [cameraViewMode, setCameraViewMode] = useState<'cafe' | 'tower'>('cafe');
  const [selectedHotelRoomId, setSelectedHotelRoomId] = useState<string | null>(
    null
  );
  const [walkToGuestTick, setWalkToGuestTick] = useState<{
    guestId: string;
    tick: number;
  } | null>(null);

  // Active Note/Schedule Quiz modal state
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizState | null>(null);
  const [recentQuizIds, setRecentQuizIds] = useState<string[]>([]);

  // Build Mode state
  const [buildMode, setBuildMode] = useState(false);
  const [selectedBuildDecorId, setSelectedBuildDecorId] =
    useState<DecorItemId | null>(ownedDecorIds[0] ?? null);

  // Modal & drawer states
  const [phoneOpen, setPhoneOpen] = useState(false);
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
  const [sleepOpen, setSleepOpen] = useState(false);
  const [sleepInitialTab, setSleepInitialTab] = useState<
    'sleep' | 'milestones'
  >('sleep');
  const [studiesOpen, setStudiesOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryInitialTab, setRecoveryInitialTab] = useState<
    'breathe' | 'sleep_breathe' | 'jar'
  >('breathe');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [recipesOpen, setRecipesOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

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

  // Keyboard shortcuts: Tab (OwlPhone), N (Notes), B (Breathe), H (Café ⇄ Hotel Tower)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (showTitleScreen || isBedtimeLocked || morningRitualOpen) return;
      if (isTypingElement(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'Tab') {
        event.preventDefault();
        playTapSound(soundEnabled);
        setPhoneOpen((prev) => !prev);
        return;
      }

      const lower = event.key.toLowerCase();
      if (lower === 'n') {
        event.preventDefault();
        playTapSound(soundEnabled);
        setNotesPickEventId(null);
        setNotesInitialTab('study');
        setNotesOpen((prev) => !prev);
      } else if (lower === 'b') {
        event.preventDefault();
        playTapSound(soundEnabled);
        setRecoveryInitialTab(eveningWindDown ? 'sleep_breathe' : 'breathe');
        setRecoveryOpen((prev) => !prev);
      } else if (lower === 'h') {
        event.preventDefault();
        playTapSound(soundEnabled);
        setBuildMode(false);
        setCameraViewMode((prev) => (prev === 'cafe' ? 'tower' : 'cafe'));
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
  ]);

  const openBrewForGuest = useCallback(
    (guestId: string | null) => {
      const orderedGuests = cafeFlow.guests.filter(
        (g) => g.phase === 'seated_ordered'
      );
      const targetId = guestId ?? orderedGuests[0]?.id ?? null;
      if (!targetId) {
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
      setTeleportToCounterTick((t) => t + 1);
      setBrewGuestId(targetId);
      setBrewOpen(true);
    },
    [cafeFlow.guests]
  );

  const openBrewStation = useCallback(() => {
    if (isBedtimeLocked) return;
    setCameraViewMode('cafe');
    setTeleportToCounterTick((t) => t + 1);
    if (cafeFlow.mode === 'idle') {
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

  const handleClickSeatedGuest = useCallback(
    (guestId: string) => {
      const guest = cafeFlow.guests.find((g) => g.id === guestId);
      if (!guest) return;

      // 1. Delivering a carried cup physically to this guest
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
          takeGuestOrder(guest.id, 'skipped');
          setBrewGuestId(guest.id);
          setBrewOpen(true);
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

      // 3. Guest already ordered — open Brew Counter (unless holding someone else's cup)
      if (guest.phase === 'seated_ordered') {
        if (carryingCup && carryingCup.guestId !== guestId) {
          setOwlToast(
            `Deliver ${carryingCup.recipeName} to ${carryingCup.guestName} first!`
          );
          return;
        }
        setBrewGuestId(guest.id);
        setBrewOpen(true);
      }
    },
    [
      cafeFlow.guests,
      cafeFlow.mode,
      carryingCup,
      deliverCarriedCup,
      soundEnabled,
      studyNotes,
      taskOrders,
      allModuleQuestions,
      quizStats,
      recentQuizIds,
      takeGuestOrder,
    ]
  );

  const handleClickHotelRoom = useCallback(
    (roomId: string, action: 'quiz' | 'fluff' | 'select') => {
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
      setCameraViewMode('tower');
    },
    [
      fluffHotelRoom,
      soundEnabled,
      hotel.rooms,
      hotel.guests,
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

  const handleSelectAnchorSlot = useCallback(
    (anchorId: AnchorSlotId) => {
      if (!buildMode) return;
      if (selectedBuildDecorId === null) {
        placeDecorAtAnchor(anchorId, null);
        playTapSound(soundEnabled);
        return;
      }
      if (!isDecorAllowedAtAnchor(selectedBuildDecorId, anchorId)) {
        const item = getDecorById(selectedBuildDecorId);
        const slot = getAnchorById(anchorId);
        setOwlToast(
          `${item?.name ?? 'That item'} prefers a ${item?.category ?? 'different'} spot rather than ${slot?.label ?? 'this slot'}.`
        );
        return;
      }
      const placed = placeDecorAtAnchor(anchorId, selectedBuildDecorId);
      if (placed) {
        playDecorPlace(soundEnabled);
      }
    },
    [buildMode, selectedBuildDecorId, placeDecorAtAnchor, soundEnabled]
  );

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
      }
    },
    [soundEnabled, openBrewStation]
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
          setSleepInitialTab(
            claimableMilestonesCount > 0 ? 'milestones' : 'sleep'
          );
          setSleepOpen(true);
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
          handleEnterBuildMode();
          break;
        case 'studies':
          setStudiesOpen(true);
          break;
        case 'settings':
          setOptionsOpen(true);
          break;
      }
    },
    [claimableMilestonesCount, eveningWindDown, handleEnterBuildMode]
  );

  // Timers pause during Morning Ritual, Quiz, Hotel Tower, Notes, Breathing, OwlPhone, and menus — NOT during active brewing!
  const isShiftTimerPaused =
    morningRitualOpen ||
    Boolean(activeQuiz) ||
    cameraViewMode === 'tower' ||
    notesOpen ||
    sipPanelOpen ||
    recoveryOpen ||
    phoneOpen ||
    sleepOpen ||
    studiesOpen ||
    scheduleOpen ||
    shopOpen ||
    recipesOpen ||
    optionsOpen ||
    demoOpen ||
    brewStartOpen ||
    Boolean(lastShiftSummary) ||
    isBedtimeLocked;

  const anyModalOpen =
    morningRitualOpen ||
    Boolean(activeQuiz) ||
    brewOpen ||
    notesOpen ||
    sipPanelOpen ||
    recoveryOpen ||
    phoneOpen ||
    sleepOpen ||
    studiesOpen ||
    scheduleOpen ||
    shopOpen ||
    recipesOpen ||
    optionsOpen ||
    demoOpen ||
    brewStartOpen ||
    Boolean(lastShiftSummary) ||
    isBedtimeLocked;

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
    lightingMode === 'night' ||
    isBedtimeLocked ||
    (eveningWindDown && cafeFlow.mode === 'relax');

  const showBedtimeOverlay =
    !showTitleScreen &&
    isBedtimeLocked &&
    !recoveryOpen &&
    !sleepOpen &&
    !demoOpen;

  const showHotelControlBar =
    cameraViewMode === 'tower' &&
    !showTitleScreen &&
    !showBedtimeOverlay &&
    !buildMode &&
    !anyModalOpen;

  const openScheduleTasks = useMemo(
    () => taskOrders.filter((t) => t.status === 'open'),
    [taskOrders]
  );

  return (
    <main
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
        selectedBuildDecorId={selectedBuildDecorId}
        teleportToCounterTick={teleportToCounterTick}
        walkToGuestTick={walkToGuestTick}
        onSelectAnchorSlot={handleSelectAnchorSlot}
        onInteractStation={handleInteractStation}
        onInteractGuest={handleClickSeatedGuest}
        onInteractHotelDesk={handleInteractHotelDesk}
        onSelectOrder={handleClickSeatedGuest}
        onClickSeatedGuest={handleClickSeatedGuest}
        onClickHotelRoom={handleClickHotelRoom}
        onClickOwl={handleClickOwl}
      />

      {/* Low Calm gently dims the café. Visual only; never removes progress. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-[#3B291C] transition-opacity duration-700"
        style={{ opacity: calm >= 60 ? 0 : ((60 - calm) / 60) * 0.3 }}
      />

      {/* Overcooked-inspired "OPEN!" / "RELAX!" shift start splash */}
      <ShiftOpenSplash
        mode={cafeFlow.mode === 'idle' ? null : cafeFlow.mode}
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
      ) : showBedtimeOverlay ? (
        <BedtimeLockOverlay
          open={showBedtimeOverlay}
          sleepSettings={sleepSettings}
          minutesUntilWake={wakeMinutes}
          onOpenSleepBreathing={() => {
            setRecoveryInitialTab('sleep_breathe');
            setRecoveryOpen(true);
          }}
          onEnableJudgeOverride={() => {
            updateSleepSettings({ judgeOverride: true });
            setOwlToast('Demo / Judge Override enabled — Steepy reopened.');
          }}
          onOpenSleepSettings={() => {
            setSleepInitialTab('sleep');
            setSleepOpen(true);
          }}
        />
      ) : buildMode ? (
        <BuildModeBar
          selectedDecorId={selectedBuildDecorId}
          onSelectDecor={setSelectedBuildDecorId}
          onExitBuildMode={() => setBuildMode(false)}
          onOpenShop={() => setShopOpen(true)}
        />
      ) : (
        <SteepHudOverlay
          owlToast={owlToast}
          onDismissOwlToast={() => setOwlToast(null)}
          onOpenPhone={() => setPhoneOpen(true)}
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
            setSleepInitialTab('sleep');
            setSleepOpen(true);
          }}
          onOpenDemo={() => setDemoOpen(true)}
          onResumeStudy={() => setSipPanelOpen(true)}
          cameraViewMode={cameraViewMode}
          onToggleCameraView={(mode) => {
            setBuildMode(false);
            setCameraViewMode(mode);
          }}
        />
      )}

      {/* 3D Theme Hotel Tower Control Bar */}
      {showHotelControlBar && (
        <HotelControlBar
          selectedRoomId={selectedHotelRoomId}
          onSelectRoom={setSelectedHotelRoomId}
          onBackToCafe={() => setCameraViewMode('cafe')}
        />
      )}

      {/* 2-Step Daily Good Morning Sleep Check & Today's Plan Ritual */}
      <MorningRitualModal
        open={morningRitualOpen}
        playerName={profile.name}
        openScheduleTasks={openScheduleTasks}
        studyNotes={studyNotes}
        estimatedHotelBonus={estimatedHotelBonus}
        onComplete={(payload) => {
          const res = completeMorningRitual(payload);
          playOrderDelight(soundEnabled);
          setOwlToast(
            `Good morning, ${profile.name}! +${res.totalBeansAwarded} Beans (incl. +${res.morningHotelBonusBeans} Morning Hotel Bonus).`
          );
        }}
      />

      {/* Shared Strict Note/Schedule Quiz & Order-Taking Dialogue */}
      <GuestQuizModal
        open={Boolean(activeQuiz)}
        mode={activeQuiz?.mode ?? 'cafe_order'}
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

          if (current.mode === 'cafe_order' && current.guestId) {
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
            setBrewOpen(true);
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
        guestId={brewGuestId}
        onClose={() => setBrewOpen(false)}
        onSelectAnotherGuest={(nextId) => setBrewGuestId(nextId)}
        onOpenNotes={() => {
          setBrewOpen(false);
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

      <SleepWellnessModal
        open={sleepOpen}
        initialTab={sleepInitialTab}
        onClose={() => setSleepOpen(false)}
        onOpenSleepBreathing={() => {
          setSleepOpen(false);
          setRecoveryInitialTab('sleep_breathe');
          setRecoveryOpen(true);
        }}
      />

      <StudiesModal
        open={studiesOpen}
        onClose={() => setStudiesOpen(false)}
      />

      <RecoveryStationsModal
        open={recoveryOpen}
        initialTab={recoveryInitialTab}
        onClose={() => setRecoveryOpen(false)}
      />

      <ScheduleModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onOpenBreathe={() => {
          setScheduleOpen(false);
          setRecoveryInitialTab('breathe');
          setRecoveryOpen(true);
        }}
      />

      <DecorShopModal
        open={shopOpen}
        onClose={() => setShopOpen(false)}
        onPlaceInBuildMode={(decorId) => handleEnterBuildMode(decorId)}
      />

      <RecipeBookModal
        open={recipesOpen}
        onClose={() => setRecipesOpen(false)}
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
    </main>
  );
}

export default App;
