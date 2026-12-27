import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type  { AnchorSlotId, DecorItemId, GridRotation, PlacedGridDecor } from '@/features/decor/types';
import type  { BrewResult, DrinkModifierId, ShiftSummary } from '@/features/cafe/types';
import type  { BreathingSession, CareHabitId, CheckInSlot, DailyCheckIn, GratitudeNote, MoodWeather, SleepCheckIn, SleepQuality, SleepSettings, WellnessMilestoneId } from '@/features/wellness/types';
import type  { DayCycleMode, DrinkBaseId, LightingMode, PlayerProfile, VisitorId } from '@/shared/types';
import type  { StudyNote, StudyNoteCategory } from '@/features/study/types';
import type {
  BuildableHotelRoomType,
  HotelColorTheme,
  HotelStaffId,
  HotelStaffMember,
  HotelStaffRole,
  HotelState,
} from '@/features/hotel/types';
import type {
  KitchenServeOutcome,
  KitchenState,
} from '@/features/kitchen/types';
import type  { CarryingCupState } from '@/features/cafe/types';
import type  { DailyPlanState, DailySleepHoursBucket } from '@/features/wellness/types';
import type  { NoteQuizQuestion, PdfStudyCard, StudyQaCard } from '@/features/study/types';
import type  { AppNotificationItem, NotificationPreferences } from '@/features/hud/types';
import type  { CareAlertState, ClinicalLanguage, ClinicalVitalLog, CycleCheckIn, HealthTrackerId, MedicationLog, RecoveryCheckIn, RecoveryComfortLevel, RecoveryDifficultyTag, WearableDailyReading, WearableProviderId } from '@/features/clinical/types';
import { computeCafeLevel, evaluateBrewCraft } from '@/features/cafe/engine';
import { getInitialCycleHour } from '@/shared/utils/dayNightCycle';
import {
  type CafeFlowState,
  type GuestRewardTier,
  type OrderQuizResult,
  WRONG_ANSWER_TIP_MULTIPLIER,
  buildShiftSummary,
  createInitialCafeFlowState,
  deliverCupToGuest,
  markGuestScholarQuizClaimed,
  prepareCupForGuest,
  spawnGuestAtBottom,
  stepShiftSimulation,
  takeGuestOrder as takeGuestOrderInFlow,
} from '@/features/cafe/engine';
import {
  type KettleInteractionResult,
  type KitchenActionResult,
  addDirtyTableDish,
  busTableDish,
  createInitialKitchenState,
  ensureKitchenKettlesForWing,
  evaluateKitchenServe,
  getWingCafeUpgrades,
  interactDishSink,
  interactGarnishCounter,
  interactKettle as interactKettleInEngine,
  interactTrashBin,
  pickBaseFromPantry,
  stepKitchenSimulation,
} from '@/features/kitchen/engine';
import {
  HOTEL_QUIZ_BASE_BEANS,
  HOTEL_QUIZ_CALM_BOOST,
  borrowHotelLoan as borrowHotelLoanInEngine,
  buildHotelRoom as buildHotelRoomInEngine,
  certifyHotelStar as certifyHotelStarInEngine,
  checkInHotelGuest as checkInHotelGuestInEngine,
  computeHotelBuffs,
  computeHotelStars,
  computeMorningHotelBonus,
  createInitialHotelState,
  demolishHotelRoom as demolishHotelRoomInEngine,
  expandElevatorShaft as expandElevatorShaftInEngine,
  expandHorizontalWing as expandHorizontalWingInEngine,
  fireStaffMember as fireStaffMemberInEngine,
  fluffHotelRoom as fluffHotelRoomInEngine,
  hireHotelStaff as hireHotelStaffInEngine,
  hireStaffRole as hireStaffRoleInEngine,
  migrateHotelState,
  recordHotelCafeSynergy,
  repairHotelRoom as repairHotelRoomInEngine,
  repayHotelLoan as repayHotelLoanInEngine,
  sendCafeGuestToHotel,
  setHotelColorTheme as setHotelColorThemeInEngine,
  stepHotelSimulation,
  swapHotelRoomType as swapHotelRoomTypeInEngine,
  unlockNextFloor as unlockNextFloorInEngine,
  upgradeElevator as upgradeElevatorInEngine,
  upgradeHotelRoom as upgradeHotelRoomInEngine,
} from '@/features/hotel/engine';
import {
  getCafePlotExpansionCost,
  getCafePlotSpec,
} from '@/features/world3d/engine';
import { loadModuleBlob } from '@/shared/utils/moduleStorage';
import { extractAllQuizQuestions } from '@/features/study/engine';
import { extractPdfText } from '@/features/study/engine';
import { buildModuleQuestions } from '@/features/study/engine';
import { recordAnswer, type QuizStat } from '@/features/study/engine';
import {
  DEFAULT_SLEEP_SETTINGS,
  SLEEP_CHECKIN_BEANS,
  SLEEP_CHECKIN_CALM_DELTA,
  evaluateMilestones,
} from '@/features/wellness/engine';
import { SAMPLE_SLEEP_HISTORY, SAMPLE_STUDY_NOTES } from '@/features/study/engine';
import {
  type AmbienceMode,
  setAmbienceMode as applyAmbienceAudio,
} from '@/shared/utils/sound';
import {
  CHECKIN_REWARD_BEANS,
  DEFAULT_ENABLED_HEALTH_TRACKERS,
  DEFAULT_RECOVERY_MILESTONE_LABELS,
  MED_REWARD_CALM,
  VITAL_REWARD_CALM,
  buildJudgeDemoData,
  evaluateCriticalCareAlert,
  getApothecaryCheckInInsight,
} from '@/features/clinical/engine';
import {
  DEFAULT_NOTIFICATION_PREFS,
  dispatchBrowserNotification,
} from '@/features/hud/engine';
import {
  type WearableSimPreset,
  generateSimulatedWearableWeek,
} from '@/features/clinical/engine';
import {
  canPlaceGridDecorDynamic,
  degToGridRotation,
  getDecorById,
  getDecorRotationDeg,
  isDecorAllowedAtAnchor,
  migrateAllLegacyDecorToGrid,
} from '@/features/decor/engine';
import { extractPdfStudyCards, sanitizeQuizQuestion } from '@/features/study/engine';
import { getRecipeById, getUnlockedRecipesForLevel } from '@/features/cafe/engine';
import { computeBurnoutSnapshot } from '@/features/wellness/engine';
import { generateFinalsWeekDemoSchedule } from '@/features/wellness/engine';
import type {
  CalendarEvent,
  CalendarSource,
  PulseCalibration,
} from '@/features/wellness/types';
import type  { FocusSipState, ModuleMeta } from '@/features/study/types';
import type  { TaskOrder, TaskType } from '@/features/wellness/types';
import { reconcileOrders, countDeadlinesSoon, needsModule } from '@/features/wellness/engine';
import {
  computeCalmTarget,
  computeReward,
  driftCalm,
  type RewardKind,
} from '@/shared/utils/calm';

export const STEEP_STORAGE_KEY = 'steep_and_pause_v6';
export const LEGACY_V5_STORAGE_KEY = 'steep_and_pause_v5';
export const LEGACY_V4_STORAGE_KEY = 'steep_and_pause_v4';
export const LEGACY_V3_STORAGE_KEY = 'steep_and_pause_v3';
export const LEGACY_V2_STORAGE_KEY = 'steep_and_pause_v2';
export const STORE_VERSION = 9;

export const STARTING_BEANS = 40;
export const MIN_SIP_MINUTES = 10;
export const MAX_SIP_MINUTES = 25;
export const CHECKIN_DAILY_REWARD = 20;
export const BREATHING_REWARD_BEANS = 10;
export const GRATITUDE_REWARD_BEANS = 8;
export const NOTE_READ_BEANS = 5;
export const NOTE_READ_CALM_BOOST = 6;

const memoryFallback = new Map<string, string>();
function readRaw(name: string): string | null {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.localStorage?.getItem === 'function'
    ) {
      return window.localStorage.getItem(name);
    }
  } catch {
    // fallback below
  }
  return memoryFallback.get(name) ?? null;
}

const safeStorage: StateStorage = {
  // v6 falls back to untouched v5/v4/v3/v2 payloads once; `migrate` upgrades them.
  getItem: (name) =>
    readRaw(name) ??
    (name === STEEP_STORAGE_KEY
      ? readRaw(LEGACY_V5_STORAGE_KEY) ??
        readRaw(LEGACY_V4_STORAGE_KEY) ??
        readRaw(LEGACY_V3_STORAGE_KEY) ??
        readRaw(LEGACY_V2_STORAGE_KEY)
      : null),
  setItem: (name, value) => {
    try {
      if (
        typeof window !== 'undefined' &&
        typeof window.localStorage?.setItem === 'function'
      ) {
        window.localStorage.setItem(name, value);
        return;
      }
    } catch {
      // fallback below
    }
    memoryFallback.set(name, value);
  },
  removeItem: (name) => {
    try {
      if (
        typeof window !== 'undefined' &&
        typeof window.localStorage?.removeItem === 'function'
      ) {
        window.localStorage.removeItem(name);
        return;
      }
    } catch {
      // fallback below
    }
    memoryFallback.delete(name);
  },
};

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDefaultCheckInSlot(date: Date = new Date()): CheckInSlot {
  return date.getHours() < 15 ? 'am' : 'pm';
}

export function getActiveLoggedDaysCount(
  checkIns: readonly DailyCheckIn[]
): number {
  const uniqueDays = new Set(checkIns.map((c) => c.dateKey));
  return uniqueDays.size;
}

export function getActiveHealthDaysCount(
  checkIns: readonly DailyCheckIn[],
  clinicalVitals: readonly ClinicalVitalLog[],
  medicationLogs: readonly MedicationLog[],
  cycleCheckIns: readonly CycleCheckIn[] = []
): number {
  const uniqueDays = new Set<string>();
  for (const c of checkIns) {
    if (c.dateKey) uniqueDays.add(c.dateKey);
  }
  for (const v of clinicalVitals) {
    if (v.dateKey) uniqueDays.add(v.dateKey);
  }
  for (const m of medicationLogs) {
    if (m.taken && m.dateKey) uniqueDays.add(m.dateKey);
  }
  for (const cy of cycleCheckIns) {
    if (cy.dateKey) uniqueDays.add(cy.dateKey);
  }
  return uniqueDays.size;
}

function sanitizeEnabledHealthTrackers(raw: unknown): HealthTrackerId[] {
  if (!Array.isArray(raw)) return [...DEFAULT_ENABLED_HEALTH_TRACKERS];
  const valid = new Set<string>(DEFAULT_ENABLED_HEALTH_TRACKERS);
  const filtered = Array.from(
    new Set(
      raw.filter(
        (id): id is HealthTrackerId => typeof id === 'string' && valid.has(id)
      )
    )
  );
  return filtered.length > 0 ? filtered : [...DEFAULT_ENABLED_HEALTH_TRACKERS];
}

function sanitizeCareAlert(raw: unknown): CareAlertState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<CareAlertState>;
  if (
    typeof candidate.id === 'string' &&
    (candidate.severity === 'urgent' || candidate.severity === 'attention') &&
    (candidate.metric === 'bp_high' ||
      candidate.metric === 'bp_low' ||
      candidate.metric === 'glucose_low' ||
      candidate.metric === 'glucose_high') &&
    typeof candidate.readingLabel === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.calmSummary === 'string' &&
    Array.isArray(candidate.nextSteps) &&
    typeof candidate.citationPmid === 'string' &&
    typeof candidate.triggeredAt === 'string'
  ) {
    return candidate as CareAlertState;
  }
  return null;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULT_HEARTS: Record<VisitorId, number> = {
  hedgehog: 0,
  fox: 0,
  rabbit: 0,
  bear: 0,
  capybara: 0,
  calico_cat: 0,
  shiba: 0,
  tarsier: 0,
};

function mergeVisitorHearts(raw: unknown): Record<VisitorId, number> {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    hedgehog: Number(src.hedgehog) || 0,
    fox: Number(src.fox) || 0,
    rabbit: Number(src.rabbit) || 0,
    bear: Number(src.bear) || 0,
    capybara: Number(src.capybara) || 0,
    calico_cat: Number(src.calico_cat) || 0,
    shiba: Number(src.shiba) || 0,
    tarsier: Number(src.tarsier) || 0,
  };
}

export interface FocusLogEntry {
  eventId: string;
  minutes: number;
  rating?: 1 | 2 | 3 | 4 | 5;
  at: string;
}

export function createV5Slices(
  unlockedRecipeIds: readonly string[] = getUnlockedRecipesForLevel(1).map((r) => r.id)
) {
  return {
    dayNumber: 1,
    shiftsCompleted: 0,
    relaxShiftsCompleted: 0,
    cafeFlow: createInitialCafeFlowState('idle', unlockedRecipeIds, 1),
    lastShiftSummary: null as ShiftSummary | null,
    shiftOpenSplashTick: 0,

    // v5 Steepy Hotel, Morning Ritual, Cup Carrying, Quiz & Ambience slices
    hotel: createInitialHotelState(),
    kitchen: createInitialKitchenState(),
    cafePlotTier: 0,
    dailyPlan: null as DailyPlanState | null,
    carryingCup: null as CarryingCupState | null,
    pinnedNoteId: null as string | null,
    ambienceMode: 'off' as AmbienceMode,
    consecutiveReviewShifts: 0,
    bestShiftBeans: 0,
    shiftQuizBonusBeans: 0,
    totalCafeQuizzesAnswered: 0,

    studyNotes: [] as StudyNote[],
    readNoteIds: [] as string[],
    readRewardDates: {} as Record<string, string>,
    totalNotesRead: 0,
    moduleQuestions: {} as Record<string, NoteQuizQuestion[]>,
    moduleTextless: {} as Record<string, boolean>,
    quizStats: {} as Record<string, QuizStat>,
    quizSchemaVersion: 2,

    // v7 PDF Study Cards, Grid Build Mode, Clinical PGD & Order Quiz slices
    pdfStudyCards: [] as PdfStudyCard[],
    placedGridDecor: [] as PlacedGridDecor[],
    clinicalVitals: [] as ClinicalVitalLog[],
    medicationLogs: [] as MedicationLog[],
    clinicalLanguage: 'en' as ClinicalLanguage,
    enabledHealthTrackers: [...DEFAULT_ENABLED_HEALTH_TRACKERS] as HealthTrackerId[],
    cycleCheckIns: [] as CycleCheckIn[],
    activeCareAlert: null as CareAlertState | null,
    rewardedMedLogIds: [] as string[],
    lastHealthInsight: null as string | null,
    lastOrderQuizQuestion: null as NoteQuizQuestion | null,

    // v9 Health-first Hub: Connected Health (simulated), Recovery Check-In, Notifications, Gemini key
    wearableProvider: 'garmin' as WearableProviderId,
    wearableReadings: generateSimulatedWearableWeek('garmin', new Date(), 'balanced') as WearableDailyReading[],
    recoveryCheckIns: [] as RecoveryCheckIn[],
    notifications: [] as AppNotificationItem[],
    notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS } as NotificationPreferences,
    geminiApiKey: '' as string,

    sleepSettings: { ...DEFAULT_SLEEP_SETTINGS } satisfies SleepSettings,
    sleepCheckIns: [] as SleepCheckIn[],
    simulateBedtimeLock: false,
    dismissedSleepBannerDateKey: null as string | null,

    claimedMilestones: [] as WellnessMilestoneId[],
    totalBreathsCompleted: 0,
    bedtimeKeptCount: 0,

    taskOrders: [] as TaskOrder[],
    typeOverrides: {} as Record<string, TaskType>,
    shelf: [] as ModuleMeta[],
    beans: STARTING_BEANS,
    calm: 80,
    calmUpdatedMs: 0,
    focusSip: null as FocusSipState | null,
    focusLog: [] as FocusLogEntry[],
    customerEventId: null as string | null,
    customerServed: false,
  };
}

function createFreshDataState() {
  const unlockedRecipeIds = getUnlockedRecipesForLevel(1).map((r) => r.id);
  const visitorHearts = { ...DEFAULT_HEARTS };
  const v6Slices = createV5Slices(unlockedRecipeIds);
  return {
    profile: {
      name: 'Traveler',
    } satisfies PlayerProfile,
    cafeStars: v6Slices.hotel.stars,
    totalCupsServed: 0,
    cafeLevel: 1 as 1 | 2 | 3 | 4 | 5,
    unlockedRecipeIds,
    ownedDecorIds: ['parol'] as DecorItemId[],
    placedDecor: {} as Partial<Record<AnchorSlotId, DecorItemId>>,
    visitorHearts,
    checkIns: [] as DailyCheckIn[],
    gratitudeNotes: [] as GratitudeNote[],
    breathingSessions: [] as BreathingSession[],
    lightingMode: 'daylight' as LightingMode,
    dayCycleMode: 'auto' as DayCycleMode,
    cycleHour: getInitialCycleHour(),
    soundEnabled: true,
    hasStarted: false,
    activeOrderId: null as string | null,
    calendarEvents: [] as CalendarEvent[],
    calendarSource: 'none' as CalendarSource,
    lastSyncedAt: null as string | null,
    pulseCalibration: null as { dateKey: string; value: PulseCalibration } | null,
    ...v6Slices,
  };
}

function normalizeLightingMode(raw: unknown): LightingMode {
  if (raw === 'night' || raw === 'pasko') return 'night';
  return 'daylight';
}

function normalizeDayCycleMode(raw: unknown): DayCycleMode {
  return raw === 'realtime' ? 'realtime' : 'auto';
}

/**
 * Migrates any v5 HotelState (which had Floor 1 guest rooms & no room `level`)
 * cleanly to v6 (Floor 1 = Lobby only, Floor 2+ = guest rooms with `level: 1..3`).
 */
function migrateHotelToV6(rawHotel: unknown): HotelState {
  return migrateHotelState(rawHotel);
}

function sanitizeModuleQuestionsMap(
  raw: unknown
): Record<string, NoteQuizQuestion[]> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, NoteQuizQuestion[]> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    const cleaned = value
      .map((item) =>
        item && typeof item === 'object'
          ? sanitizeQuizQuestion(item as NoteQuizQuestion)
          : null
      )
      .filter((q): q is NoteQuizQuestion => q !== null);
    result[key] = cleaned;
  }
  return result;
}

/**
 * Migrates any persisted v1/v2/v3/v4/v5 payload cleanly to v6:
 * - Converts `lightingMode === 'pasko'` -> `'night'`
 * - Migrates Floor 1 hotel rooms onto Floor 2+ with `level: 1` and `unlockedFloors >= 2`
 * - Unifies `cafeStars` with `hotel.stars`
 */
export function migrateSteepState(persisted: unknown): Record<string, unknown> {
  const fresh = createFreshDataState();
  if (!persisted || typeof persisted !== 'object') {
    return { ...fresh };
  }

  const raw = persisted as Record<string, unknown>;
  const {
    teaLeaves: rawTeaLeaves,
    gacha: _droppedGacha,
    gachaHidden: _droppedGachaHidden,
    optionalVitalLogs: _droppedVitals,
    shift: _droppedShift,
    ...rest
  } = raw;

  void _droppedGacha;
  void _droppedGachaHidden;
  void _droppedVitals;
  void _droppedShift;

  const hasBeans = typeof raw.beans === 'number' && Number.isFinite(raw.beans);
  const hasTeaLeaves =
    typeof rawTeaLeaves === 'number' && Number.isFinite(rawTeaLeaves);

  let mergedBeans = STARTING_BEANS;
  if (hasBeans || hasTeaLeaves) {
    const baseBeans = hasBeans ? Math.max(0, raw.beans as number) : 0;
    const legacyLeaves = hasTeaLeaves ? Math.max(0, rawTeaLeaves as number) : 0;
    mergedBeans = baseBeans + legacyLeaves;
  }

  const rawProfile =
    raw.profile && typeof raw.profile === 'object'
      ? (raw.profile as Record<string, unknown>)
      : {};
  const profileName =
    typeof rawProfile.name === 'string' && rawProfile.name.trim()
      ? rawProfile.name.trim()
      : 'Traveler';

  const unlockedRecipeIds = Array.isArray(raw.unlockedRecipeIds)
    ? raw.unlockedRecipeIds.filter((x): x is string => typeof x === 'string')
    : fresh.unlockedRecipeIds;

  const dayNumber =
    typeof raw.dayNumber === 'number' && Number.isFinite(raw.dayNumber)
      ? Math.max(1, Math.floor(raw.dayNumber))
      : 1;

  const mergedSleepSettings: SleepSettings = {
    ...DEFAULT_SLEEP_SETTINGS,
    ...(raw.sleepSettings && typeof raw.sleepSettings === 'object'
      ? (raw.sleepSettings as Partial<SleepSettings>)
      : {}),
  };

  const mergedHotel = migrateHotelToV6(raw.hotel);
  const mergedHearts = mergeVisitorHearts(raw.visitorHearts);
  const clinicalLanguage: ClinicalLanguage = 'en';
  const rawPlacedDecor =
    raw.placedDecor && typeof raw.placedDecor === 'object'
      ? (raw.placedDecor as Partial<Record<AnchorSlotId, DecorItemId | null>>)
      : {};
  const existingGridDecor = Array.isArray(raw.placedGridDecor)
    ? (raw.placedGridDecor as PlacedGridDecor[])
    : [];
  const migratedGridDecor = migrateAllLegacyDecorToGrid(
    rawPlacedDecor,
    existingGridDecor
  );

  const rawQuizSchemaVersion =
    typeof raw.quizSchemaVersion === 'number' &&
    Number.isFinite(raw.quizSchemaVersion)
      ? raw.quizSchemaVersion
      : 0;
  const migratedModuleQuestions =
    rawQuizSchemaVersion < 2
      ? sanitizeModuleQuestionsMap(raw.moduleQuestions)
      : raw.moduleQuestions && typeof raw.moduleQuestions === 'object'
        ? (raw.moduleQuestions as Record<string, NoteQuizQuestion[]>)
        : {};
  const readRewardDates =
    raw.readRewardDates && typeof raw.readRewardDates === 'object'
      ? (raw.readRewardDates as Record<string, string>)
      : {};
  const rawKitchen: KitchenState =
    raw.kitchen &&
    typeof raw.kitchen === 'object' &&
    Array.isArray((raw.kitchen as KitchenState).kettles)
      ? (raw.kitchen as KitchenState)
      : createInitialKitchenState();
  const kitchen = ensureKitchenKettlesForWing(
    rawKitchen,
    mergedHotel.slotsPerFloor
  );
  const cafePlotTier =
    typeof raw.cafePlotTier === 'number' && Number.isFinite(raw.cafePlotTier)
      ? Math.max(0, Math.floor(raw.cafePlotTier))
      : 0;

  return {
    ...fresh,
    ...rest,
    profile: { name: profileName },
    beans: mergedBeans,
    unlockedRecipeIds,
    dayNumber,
    visitorHearts: mergedHearts,
    sleepSettings: mergedSleepSettings,
    lightingMode: normalizeLightingMode(raw.lightingMode),
    dayCycleMode: normalizeDayCycleMode(raw.dayCycleMode),
    cycleHour: getInitialCycleHour(),
    hotel: mergedHotel,
    kitchen,
    cafePlotTier,
    readRewardDates,
    moduleQuestions: migratedModuleQuestions,
    quizSchemaVersion: 2,
    cafeStars: mergedHotel.stars,
    cafeFlow:
      raw.cafeFlow && typeof raw.cafeFlow === 'object'
        ? raw.cafeFlow
        : createInitialCafeFlowState('idle', unlockedRecipeIds, dayNumber),
    pdfStudyCards: Array.isArray(raw.pdfStudyCards) ? raw.pdfStudyCards : [],
    placedDecor: {},
    placedGridDecor: migratedGridDecor,
    clinicalVitals: Array.isArray(raw.clinicalVitals) ? raw.clinicalVitals : [],
    medicationLogs: Array.isArray(raw.medicationLogs) ? raw.medicationLogs : [],
    clinicalLanguage,
    enabledHealthTrackers: sanitizeEnabledHealthTrackers(raw.enabledHealthTrackers),
    cycleCheckIns: Array.isArray(raw.cycleCheckIns) ? raw.cycleCheckIns : [],
    activeCareAlert: sanitizeCareAlert(raw.activeCareAlert),
    rewardedMedLogIds: Array.isArray(raw.rewardedMedLogIds)
      ? raw.rewardedMedLogIds.filter((id): id is string => typeof id === 'string')
      : [],
    lastHealthInsight:
      typeof raw.lastHealthInsight === 'string' ? raw.lastHealthInsight : null,
    lastOrderQuizQuestion:
      raw.lastOrderQuizQuestion && typeof raw.lastOrderQuizQuestion === 'object'
        ? raw.lastOrderQuizQuestion
        : null,
    wearableProvider:
      raw.wearableProvider === 'apple_health' ||
      raw.wearableProvider === 'health_connect' ||
      raw.wearableProvider === 'garmin'
        ? raw.wearableProvider
        : 'garmin',
    wearableReadings:
      Array.isArray(raw.wearableReadings) && raw.wearableReadings.length > 0
        ? raw.wearableReadings
        : fresh.wearableReadings,
    recoveryCheckIns: Array.isArray(raw.recoveryCheckIns)
      ? raw.recoveryCheckIns
      : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    notificationPrefs:
      raw.notificationPrefs && typeof raw.notificationPrefs === 'object'
        ? { ...DEFAULT_NOTIFICATION_PREFS, ...(raw.notificationPrefs as Partial<NotificationPreferences>) }
        : { ...DEFAULT_NOTIFICATION_PREFS },
    geminiApiKey: typeof raw.geminiApiKey === 'string' ? raw.geminiApiKey : '',
  };
}

function pickCustomer(
  orders: readonly TaskOrder[],
  now: Date,
  excludeId?: string | null
): string | null {
  const open = orders.filter((o) => o.status === 'open' && o.eventId !== excludeId);
  const upcoming = open.find(
    (o) => new Date(o.due).getTime() >= now.getTime() - 2 * 3600_000
  );
  return (upcoming ?? open[0])?.eventId ?? null;
}

export interface SaveCheckInInput {
  dateKey?: string;
  slot?: CheckInSlot;
  mood: MoodWeather;
  stress: 1 | 2 | 3 | 4 | 5;
  energy: 1 | 2 | 3 | 4 | 5;
  sleepHours: number;
  sleepQuality: 1 | 2 | 3 | 4 | 5;
  habits: CareHabitId[];
  note?: string;
}

export interface SaveCheckInResult {
  isUpdate: boolean;
  beansAwarded: number;
  entry: DailyCheckIn;
}

export interface ServeActiveGuestResult {
  brewResult: BrewResult;
  beansAwarded: number;
  rewardTier: GuestRewardTier;
  wantsHotelStay: boolean;
  hotelFull?: boolean;
}

export interface CompleteMorningRitualInput {
  sleepHoursBucket: DailySleepHoursBucket;
  sleepQuality: SleepQuality;
  focusTaskIds: string[];
  customFocusItems: string[];
  justRestToday: boolean;
}

export interface ManualAddTaskInput {
  title: string;
  type: TaskType;
  dueIso: string;
  linkedNoteId?: string;
}

export interface RecordQuizResultInput {
  source: 'cafe' | 'hotel';
  roomId?: string;
  correct: boolean;
}

export interface SteepStoreState {
  profile: PlayerProfile;
  beans: number;
  cafeStars: number;
  totalCupsServed: number;
  cafeLevel: 1 | 2 | 3 | 4 | 5;
  unlockedRecipeIds: string[];
  ownedDecorIds: DecorItemId[];
  placedDecor: Partial<Record<AnchorSlotId, DecorItemId>>;
  visitorHearts: Record<VisitorId, number>;
  checkIns: DailyCheckIn[];
  gratitudeNotes: GratitudeNote[];
  breathingSessions: BreathingSession[];
  lightingMode: LightingMode;
  dayCycleMode: DayCycleMode;
  cycleHour: number;
  soundEnabled: boolean;
  hasStarted: boolean;
  activeOrderId: string | null;

  // Calendar & Brew-to-Learn state
  calendarEvents: CalendarEvent[];
  calendarSource: CalendarSource;
  lastSyncedAt: string | null;
  pulseCalibration: { dateKey: string; value: PulseCalibration } | null;
  taskOrders: TaskOrder[];
  typeOverrides: Record<string, TaskType>;
  shelf: ModuleMeta[];
  calm: number;
  calmUpdatedMs: number;
  focusSip: FocusSipState | null;
  focusLog: FocusLogEntry[];
  customerEventId: string | null;
  customerServed: boolean;

  // Café Shift Flow state
  dayNumber: number;
  shiftsCompleted: number;
  relaxShiftsCompleted: number;
  cafeFlow: CafeFlowState;
  lastShiftSummary: ShiftSummary | null;
  shiftOpenSplashTick: number;

  // v5 Steepy Hotel, Morning Ritual, Cup Carrying, Quiz & Ambience state
  hotel: HotelState;
  kitchen: KitchenState;
  cafePlotTier: number;
  dailyPlan: DailyPlanState | null;
  carryingCup: CarryingCupState | null;
  pinnedNoteId: string | null;
  ambienceMode: AmbienceMode;
  consecutiveReviewShifts: number;
  bestShiftBeans: number;
  shiftQuizBonusBeans: number;
  totalCafeQuizzesAnswered: number;

  // Unified Notes state
  studyNotes: StudyNote[];
  readNoteIds: string[];
  readRewardDates: Record<string, string>;
  totalNotesRead: number;
  moduleQuestions: Record<string, NoteQuizQuestion[]>;
  moduleTextless: Record<string, boolean>;
  quizStats: Record<string, QuizStat>;
  quizSchemaVersion: number;

  // v7 PDF Study Cards, Grid Build Mode, Clinical PGD & Order Quiz state
  pdfStudyCards: PdfStudyCard[];
  placedGridDecor: PlacedGridDecor[];
  clinicalVitals: ClinicalVitalLog[];
  medicationLogs: MedicationLog[];
  clinicalLanguage: ClinicalLanguage;
  enabledHealthTrackers: HealthTrackerId[];
  cycleCheckIns: CycleCheckIn[];
  activeCareAlert: CareAlertState | null;
  rewardedMedLogIds: string[];
  lastHealthInsight: string | null;
  lastOrderQuizQuestion: NoteQuizQuestion | null;

  // v9 Health-first Hub slices
  wearableProvider: WearableProviderId;
  wearableReadings: WearableDailyReading[];
  recoveryCheckIns: RecoveryCheckIn[];
  notifications: AppNotificationItem[];
  notificationPrefs: NotificationPreferences;
  geminiApiKey: string;

  // Sleep & Curfew state
  sleepSettings: SleepSettings;
  sleepCheckIns: SleepCheckIn[];
  simulateBedtimeLock: boolean;
  dismissedSleepBannerDateKey: string | null;

  // Milestones state
  claimedMilestones: WellnessMilestoneId[];
  totalBreathsCompleted: number;
  bedtimeKeptCount: number;

  // ─── v5 Morning Ritual Actions ─────────────────────────────────────
  completeMorningRitual: (input: CompleteMorningRitualInput) => {
    morningHotelBonusBeans: number;
    totalBeansAwarded: number;
  };
  replayMorningRitual: () => void;
  toggleDailyFocusItem: (itemId: string) => void;

  // ─── v5 Manual Schedule CRUD Actions ───────────────────────────────
  manualAddTask: (input: ManualAddTaskInput) => TaskOrder | null;
  updateTaskOrder: (
    eventId: string,
    patch: Partial<Pick<TaskOrder, 'title' | 'type' | 'due' | 'status' | 'linkedNoteId'>>
  ) => void;
  deleteTaskOrder: (eventId: string) => void;

  // ─── v5 Notes Q&A & Pinning Actions ────────────────────────────────
  setPinnedNoteId: (id: string | null) => void;
  addNoteQaCard: (
    noteId: string,
    card: Omit<StudyQaCard, 'id'>
  ) => StudyQaCard | null;
  deleteNoteQaCard: (noteId: string, cardId: string) => void;

  // ─── Café Shift & Physical Order-Taking / Cup Delivery Actions ─────
  startCafeShift: (mode: 'review' | 'relax') => void;
  tickCafeShift: (deltaSec: number, paused: boolean) => void;
  takeGuestOrder: (guestId: string, orderQuizResult?: OrderQuizResult) => void;
  pickUpBrewedCup: (
    guestId: string,
    chosenBase: DrinkBaseId,
    steepFill01: number,
    chosenModifiers: readonly DrinkModifierId[]
  ) => CarryingCupState | null;
  deliverCarriedCup: (guestId: string) => ServeActiveGuestResult | null;
  serveActiveGuest: (
    guestId: string,
    chosenBase: DrinkBaseId,
    steepFill01: number,
    chosenModifiers: readonly DrinkModifierId[]
  ) => ServeActiveGuestResult | null;
  endCafeShift: () => ShiftSummary | null;
  dismissShiftSummary: () => void;
  fastForwardShift: () => void;

  // ─── v5 Strict Quiz Recording Action ───────────────────────────────
  recordQuizResult: (input: RecordQuizResultInput) => {
    beansAwarded: number;
    calmDelta: number;
  };
  generateModuleQuestions: (
    moduleId: string
  ) => Promise<{ count: number; textless: boolean }>;
  recordQuizAnswer: (qid: string, correct: boolean) => void;

  // ─── Overcooked! Kitchen Actions ───────────────────────────────────
  pickPantryBase: (base: DrinkBaseId) => void;
  interactKettle: (kettleIndex: number) => KettleInteractionResult;
  interactGarnish: (modifier?: DrinkModifierId) => KitchenActionResult;
  interactTrash: () => KitchenActionResult;
  busDirtyTable: (tableIndex: number) => KitchenActionResult;
  interactSink: () => KitchenActionResult;
  serveKitchenCupToGuest: (
    guestId: string,
    scholarQuizDoubled?: boolean,
    options?: { tipMultiplier?: number }
  ) => KitchenServeOutcome | null;
  stepKitchen: (deltaSec: number, paused: boolean) => void;
  resetKitchen: () => void;
  claimScholarVipQuiz: (guestId: string) => void;

  // ─── Steepy Hotel Actions ──────────────────────────────────────────
  tickHotelSimulation: (deltaSec: number, paused: boolean) => void;
  checkInHotelGuest: (guestId: string) => { ok: boolean };
  buildHotelRoom: (
    roomId: string,
    type: BuildableHotelRoomType
  ) => { ok: boolean; reason?: string };
  upgradeHotelRoom: (
    roomId: string
  ) => { ok: boolean; newLevel?: 1 | 2 | 3; reason?: string };
  swapHotelRoomType: (
    roomId: string,
    newType: BuildableHotelRoomType
  ) => { ok: boolean; reason?: string };
  demolishHotelRoom: (
    roomId: string
  ) => { ok: boolean; refund: number; reason?: string };
  unlockHotelFloor: () => { ok: boolean; floor: number };
  expandHotelWing: () => {
    ok: boolean;
    cost: number;
    slotsPerFloor: number;
    reason?: string;
  };
  setHotelColorTheme: (patch: Partial<HotelColorTheme>) => void;
  expandCafePlot: () => {
    ok: boolean;
    cost: number;
    plotTier: number;
    gridLabel: string;
    tableCount: number;
    reason?: string;
  };
  expandElevatorShaft: () => {
    ok: boolean;
    cost: number;
    elevatorMaxFloor: number;
    reason?: string;
  };
  upgradeHotelElevator: () => {
    ok: boolean;
    cost: number;
    elevatorTier: 1 | 2;
    reason?: string;
  };
  hireHotelStaff: (staffId: HotelStaffId) => boolean;
  hireHotelStaffRole: (role: HotelStaffRole) => {
    ok: boolean;
    cost: number;
    member?: HotelStaffMember;
    reason?: string;
  };
  fireHotelStaffMember: (
    instanceId: string
  ) => { ok: boolean; reason?: string };
  borrowHotelLoan: (amount: number) => {
    ok: boolean;
    borrowed: number;
    newBalance: number;
    reason?: string;
  };
  repayHotelLoan: (amount: number) => {
    ok: boolean;
    repaid: number;
    newBalance: number;
    reason?: string;
  };
  certifyHotelStar: () => {
    ok: boolean;
    newStars: 1 | 2 | 3 | 4 | 5;
    reason?: string;
  };
  recordCafeOrderToHotel: (cafeBeans: number, reputationDelta: number) => void;
  fluffHotelRoom: (
    roomId: string,
    options?: { wrongQuizAnswer?: boolean }
  ) => { ok: boolean; beansEarned: number };
  repairHotelRoom: (roomId: string) => {
    ok: boolean;
    cost: number;
    repairedDelta: number;
    reason?: string;
  };
  setHotelSpeed: (speed: 0 | 1 | 2 | 4) => void;
  renameHotel: (name: string) => void;

  // ─── v5 Ambience & Profile Actions ─────────────────────────────────
  setAmbienceMode: (mode: AmbienceMode) => void;
  setPlayerName: (name: string) => void;

  // Unified Notes actions
  addStudyNote: (
    title: string,
    content: string,
    category: StudyNoteCategory,
    tags?: string[]
  ) => StudyNote | null;
  updateStudyNote: (
    id: string,
    patch: Partial<Pick<StudyNote, 'title' | 'content' | 'category' | 'tags'>>
  ) => void;
  deleteStudyNote: (id: string) => void;
  markNoteRead: (noteId: string) => {
    beansAwarded: number;
    calmDelta: number;
    alreadyRewardedToday: boolean;
  };
  loadSampleNotes: () => void;

  // Sleep & Curfew actions
  updateSleepSettings: (patch: Partial<SleepSettings>) => void;
  logSleepCheckIn: (
    quality: SleepQuality,
    hoursBucket?: DailySleepHoursBucket
  ) => {
    alreadyLogged: boolean;
    beansAwarded: number;
    calmDelta: number;
    entry: SleepCheckIn;
  };
  dismissSleepBannerToday: () => void;
  setSimulateBedtimeLock: (sim: boolean) => void;

  // Milestones actions
  claimMilestone: (
    id: WellnessMilestoneId
  ) => { ok: boolean; beansAwarded: number };

  // Calm & Brew-to-Learn actions
  refreshCalm: (now?: Date) => void;
  grantReward: (
    kind: RewardKind,
    options?: { minutes?: number }
  ) => { beans: number; calmDelta: number };
  setTaskType: (eventId: string, type: TaskType) => void;
  linkModule: (eventId: string, moduleId: string | null) => void;
  addModule: (meta: ModuleMeta) => void;
  setModuleKeywords: (moduleId: string, keywords: string[]) => void;
  removeModule: (moduleId: string) => void;
  completeTask: (eventId: string) => { beans: number } | null;
  callNextCustomer: () => void;
  startFocusSip: (eventId: string, moduleId: string, minutes: number) => boolean;
  pauseFocusSip: () => void;
  resumeFocusSip: () => void;
  cancelFocusSip: () => void;
  completeFocusSip: (
    rating?: 1 | 2 | 3 | 4 | 5,
    nowMs?: number
  ) => { beans: number } | null;

  // Demo & Utility actions
  loadFinalsWeekDemo: () => void;
  addDemoBeans: (amount: number) => void;
  demoGrantBeans: (amount: number) => void;
  demoFastForwardFocusSip: () => void;
  demoEditCalendar: () => string;

  // Profile, World & Recovery actions
  setHasStarted: (started: boolean) => void;
  updateProfile: (patch: Partial<PlayerProfile>) => void;
  setLightingMode: (mode: LightingMode) => void;
  setDayCycleMode: (mode: DayCycleMode) => void;
  setCycleHour: (hour: number) => void;
  toggleSound: () => void;
  setActiveOrderId: (orderId: string | null) => void;

  setCalendarSync: (events: CalendarEvent[], source: CalendarSource) => void;
  clearCalendarSync: () => void;
  setPulseCalibration: (value: PulseCalibration) => {
    beansAwarded: number;
    entry: DailyCheckIn;
  };

  saveDailyCheckIn: (input: SaveCheckInInput) => SaveCheckInResult;

  recordBreathingSession: (
    cyclesCompleted: number,
    durationSec: number
  ) => { beansAwarded: number; calmDelta: number; session: BreathingSession };
  completeBreathingSession: (
    cyclesCompleted: number,
    durationSec: number
  ) => { beansAwarded: number; calmDelta: number; session: BreathingSession };
  addGratitudeNote: (
    kind: 'gratitude' | 'worry',
    text: string
  ) => { beansAwarded: number; calmDelta: number; note: GratitudeNote } | null;

  buyDecor: (decorId: DecorItemId) => boolean;
  placeDecorAtAnchor: (
    anchorId: AnchorSlotId,
    decorId: DecorItemId | null
  ) => boolean;
  placeDecor: (anchorId: AnchorSlotId, decorId: DecorItemId) => boolean;
  removeDecor: (anchorId: AnchorSlotId) => void;

  // ─── v7 PDF Study Cards, Grid Decor & Clinical PGD Actions ─────────
  setPdfStudyCards: (cards: PdfStudyCard[]) => void;
  setLastOrderQuizQuestion: (q: NoteQuizQuestion | null) => void;
  placeDecorOnGrid: (
    decorId: DecorItemId,
    col: number,
    row: number,
    rotation: GridRotation,
    rotationDeg?: number
  ) => PlacedGridDecor;
  placeGridDecor: (
    decorId: DecorItemId,
    col: number,
    row: number,
    rotation: GridRotation,
    rotationDeg?: number
  ) => { ok: boolean; entry?: PlacedGridDecor; reason?: string };
  removeGridDecor: (id: string) => void;
  clearGridDecor: () => void;
  addClinicalVital: (
    entry: Omit<ClinicalVitalLog, 'id'> | ClinicalVitalLog
  ) => ClinicalVitalLog;
  removeClinicalVital: (id: string) => void;
  toggleMedicationLog: (id: string) => void;
  addMedicationSchedule: (entry: {
    name: string;
    dose?: string;
    scheduledTime: string;
    dateKey?: string;
    withFood?: boolean;
    safetyNote?: string;
  }) => MedicationLog | null;
  setClinicalLanguage: (lang: ClinicalLanguage) => void;
  toggleHealthTracker: (id: HealthTrackerId) => void;
  addCycleCheckIn: (
    entry: Omit<CycleCheckIn, 'id'> & { id?: string }
  ) => CycleCheckIn;
  dismissCareAlert: () => void;
  simulateCriticalBpDemo: () => ClinicalVitalLog;
  loadJudgeDemoPreset: () => void;

  // v9 Health Hub, Wearable, Recovery, Notification & Gemini Actions
  setWearableProvider: (provider: WearableProviderId) => void;
  syncWearableSimulated: (preset?: WearableSimPreset) => WearableDailyReading[];
  upsertTodayRecoveryCheckIn: (patch: {
    comfortLevel?: RecoveryComfortLevel;
    difficultyNote?: string;
    difficultyTags?: RecoveryDifficultyTag[];
  }) => RecoveryCheckIn;
  toggleRecoveryMilestone: (milestoneId: string) => void;
  addCustomRecoveryMilestone: (label: string) => void;
  setRecoveryDifficulty: (
    note: string,
    tags: RecoveryDifficultyTag[]
  ) => void;
  pushNotification: (item: AppNotificationItem) => boolean;
  markNotificationRead: (id: string) => void;
  clearReadNotifications: () => void;
  snoozeMedicationReminder: (notifId: string, minutes?: number) => void;
  updateNotificationPrefs: (patch: Partial<NotificationPreferences>) => void;
  setGeminiApiKey: (key: string) => void;
  attachModuleFileToSchedule: (eventId: string, moduleId: string) => void;

  resetFresh: () => void;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => boolean;
}

function finalizeShiftState(
  state: SteepStoreState,
  completedFlow: CafeFlowState
): Partial<SteepStoreState> {
  const summary = buildShiftSummary(completedFlow);
  const nextDayNumber = state.dayNumber + 1;
  const nextLevel = computeCafeLevel(state.totalCupsServed);
  const levelRecipes = getUnlockedRecipesForLevel(nextLevel).map((r) => r.id);
  const nextUnlocked = Array.from(
    new Set([...state.unlockedRecipeIds, ...levelRecipes])
  );

  const nextConsecutiveReview =
    summary.mode === 'review' ? state.consecutiveReviewShifts + 1 : 0;
  const nextBestShiftBeans = Math.max(
    state.bestShiftBeans,
    summary.beansEarned + state.shiftQuizBonusBeans
  );

  return {
    dayNumber: nextDayNumber,
    shiftsCompleted: state.shiftsCompleted + 1,
    relaxShiftsCompleted:
      state.relaxShiftsCompleted + (summary.mode === 'relax' ? 1 : 0),
    consecutiveReviewShifts: nextConsecutiveReview,
    bestShiftBeans: nextBestShiftBeans,
    cafeStars: state.hotel.stars,
    cafeLevel: nextLevel,
    unlockedRecipeIds: nextUnlocked,
    lastShiftSummary: summary,
    cafeFlow: createInitialCafeFlowState('idle', nextUnlocked, nextDayNumber),
    carryingCup: null,
    activeOrderId: null,
  };
}

export const useSteepStore = create<SteepStoreState>()(
  persist(
    (set, get) => ({
      ...createFreshDataState(),

      // ─── v5 Morning Ritual Actions ───────────────────────────────────
      completeMorningRitual: (input) => {
        const now = new Date();
        const todayKey = getLocalDateKey(now);
        const state = get();

        const checkInRes = get().logSleepCheckIn(
          input.sleepQuality,
          input.sleepHoursBucket
        );
        const alreadyCompletedToday = state.dailyPlan?.dateKey === todayKey;
        const morningHotelBonusBeans = alreadyCompletedToday
          ? 0
          : computeMorningHotelBonus(
              state.hotel,
              input.sleepQuality,
              state.sleepSettings.curfewEnabled
            );

        const customItems = input.customFocusItems
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 3)
          .map((text) => ({
            id: makeId('focus'),
            text,
            done: false,
          }));

        // Add custom focus items into taskOrders so they also appear in Schedule
        const endOfDayIso = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          20,
          0,
          0,
          0
        ).toISOString();

        const newTasks: TaskOrder[] = customItems.map((item) => ({
          eventId: item.id,
          type: 'activity',
          title: item.text,
          due: endOfDayIso,
          status: 'open',
        }));

        const dailyPlan: DailyPlanState = {
          dateKey: todayKey,
          sleepHoursBucket: input.sleepHoursBucket,
          sleepQuality: input.sleepQuality,
          focusTaskIds: input.justRestToday ? [] : [...input.focusTaskIds],
          customFocusItems: input.justRestToday ? [] : customItems,
          justRestToday: input.justRestToday,
          morningHotelBonusBeans,
          completedAt: now.toISOString(),
        };

        set((s) => ({
          dailyPlan,
          beans: s.beans + morningHotelBonusBeans,
          taskOrders:
            newTasks.length > 0 ? [...newTasks, ...s.taskOrders] : s.taskOrders,
          dismissedSleepBannerDateKey: todayKey,
        }));

        return {
          morningHotelBonusBeans,
          totalBeansAwarded: checkInRes.beansAwarded + morningHotelBonusBeans,
        };
      },

      replayMorningRitual: () => set({ dailyPlan: null }),

      toggleDailyFocusItem: (itemId) =>
        set((state) => {
          const nextPlan = state.dailyPlan
            ? {
                ...state.dailyPlan,
                customFocusItems: state.dailyPlan.customFocusItems.map((item) =>
                  item.id === itemId ? { ...item, done: !item.done } : item
                ),
              }
            : null;
          const nextOrders = state.taskOrders.map((o) =>
            o.eventId === itemId
              ? {
                  ...o,
                  status: (o.status === 'done' ? 'open' : 'done') as TaskOrder['status'],
                }
              : o
          );
          return {
            dailyPlan: nextPlan,
            taskOrders: nextOrders,
          };
        }),

      // ─── v5 Manual Schedule CRUD Actions ─────────────────────────────
      manualAddTask: (input) => {
        const cleanTitle = input.title.trim();
        if (!cleanTitle) return null;
        const order: TaskOrder = {
          eventId: makeId('task'),
          type: input.type,
          title: cleanTitle,
          due: input.dueIso,
          linkedNoteId: input.linkedNoteId || undefined,
          status: 'open',
          typeOverridden: true,
        };
        set((state) => ({
          taskOrders: [order, ...state.taskOrders],
          customerEventId: state.customerEventId ?? order.eventId,
        }));
        get().refreshCalm();
        return order;
      },

      updateTaskOrder: (eventId, patch) => {
        set((state) => ({
          taskOrders: state.taskOrders.map((o) =>
            o.eventId === eventId
              ? {
                  ...o,
                  ...patch,
                  title:
                    patch.title !== undefined
                      ? patch.title.trim() || o.title
                      : o.title,
                  typeOverridden:
                    patch.type !== undefined ? true : o.typeOverridden,
                }
              : o
          ),
        }));
        get().refreshCalm();
      },

      deleteTaskOrder: (eventId) => {
        set((state) => {
          const nextOrders = state.taskOrders.filter((o) => o.eventId !== eventId);
          return {
            taskOrders: nextOrders,
            customerEventId:
              state.customerEventId === eventId
                ? pickCustomer(nextOrders, new Date())
                : state.customerEventId,
          };
        });
        get().refreshCalm();
      },

      // ─── v5 Notes Q&A & Pinning Actions ──────────────────────────────
      setPinnedNoteId: (id) => set({ pinnedNoteId: id }),

      addNoteQaCard: (noteId, card) => {
        const cleanPrompt = card.prompt.trim();
        const cleanAnswer = card.answer.trim();
        if (!cleanPrompt || !cleanAnswer) return null;

        const created: StudyQaCard = {
          id: makeId('qa'),
          format: card.format,
          prompt: cleanPrompt,
          answer: cleanAnswer,
          choices: card.choices
            ?.map((c) => c.trim())
            .filter(Boolean),
          ...(card.matchingPairs ? { matchingPairs: card.matchingPairs } : {}),
        };

        set((state) => ({
          studyNotes: state.studyNotes.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  qaCards: [...(n.qaCards ?? []), created],
                  updatedAt: new Date().toISOString(),
                }
              : n
          ),
        }));
        return created;
      },

      deleteNoteQaCard: (noteId, cardId) =>
        set((state) => ({
          studyNotes: state.studyNotes.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  qaCards: (n.qaCards ?? []).filter((c) => c.id !== cardId),
                  updatedAt: new Date().toISOString(),
                }
              : n
          ),
        })),

      // ─── Café Shift Flow & Physical Delivery Actions ─────────────────
      startCafeShift: (mode) => {
        const state = get();
        const initial = createInitialCafeFlowState(
          mode,
          state.unlockedRecipeIds,
          state.dayNumber
        );
        const withFirstGuest = spawnGuestAtBottom(initial, {
          nowMs: Date.now(),
          linkedTaskEventId: state.customerEventId ?? undefined,
        });
        set({
          cafeFlow: withFirstGuest,
          lastShiftSummary: null,
          carryingCup: null,
          shiftQuizBonusBeans: 0,
          activeOrderId: null,
          shiftOpenSplashTick: state.shiftOpenSplashTick + 1,
        });
      },

      tickCafeShift: (deltaSec, paused) => {
        const state = get();
        if (state.cafeFlow.mode === 'idle') return;
        const dirtyTableIndices = state.kitchen.dirtyTables.map(
          (d) => d.tableIndex
        );
        const maxTables = getCafePlotSpec(state.cafePlotTier).tableCount;
        const nextFlow = stepShiftSimulation(state.cafeFlow, deltaSec, {
          paused,
          nowMs: Date.now(),
          autoOrderOnSeat: true,
          dirtyTableIndices,
          maxTables,
        });
        if (nextFlow === state.cafeFlow) return;

        if (nextFlow.isComplete && nextFlow.mode === 'review') {
          set(finalizeShiftState(state, nextFlow));
        } else {
          set({ cafeFlow: nextFlow });
        }
      },

      takeGuestOrder: (guestId, orderQuizResult = 'skipped') =>
        set((state) => ({
          cafeFlow: takeGuestOrderInFlow(state.cafeFlow, guestId, orderQuizResult),
        })),

      pickUpBrewedCup: (guestId, chosenBase, steepFill01, chosenModifiers) => {
        const state = get();
        const guest = state.cafeFlow.guests.find((g) => g.id === guestId);
        if (
          !guest ||
          (guest.phase !== 'seated_ordered' && guest.phase !== 'seated_unordered')
        ) {
          return null;
        }

        const brewResult = evaluateBrewCraft(
          guest,
          chosenBase,
          steepFill01,
          chosenModifiers
        );
        const prepared = prepareCupForGuest(state.cafeFlow, guestId, brewResult);
        if (!prepared) return null;

        const recipe = getRecipeById(guest.recipeId);
        const cup: CarryingCupState = {
          guestId: guest.id,
          guestName: guest.visitorName,
          visitorId: guest.visitorId,
          recipeId: guest.recipeId,
          recipeName: recipe?.name ?? 'Warm Tea',
          brewResult: prepared.brewResult,
          beansAwarded: prepared.beansAwarded,
          rewardTier: prepared.rewardTier,
        };

        const heldSteeped =
          state.kitchen.held?.kind === 'cup' ? state.kitchen.held : null;
        const prepSteeped =
          !heldSteeped && state.kitchen.prepCounter.item?.kind === 'cup'
            ? state.kitchen.prepCounter.item
            : null;
        const sourceSteeped = heldSteeped ?? prepSteeped;
        const sweetSpot: [number, number] = recipe?.sweetSpotRange ?? [0.68, 0.86];
        const derivedSteepStatus: 'brewing' | 'perfect' | 'oversteeped' =
          sourceSteeped &&
          (sourceSteeped.steepStatus === 'perfect' ||
            sourceSteeped.steepStatus === 'oversteeped')
            ? sourceSteeped.steepStatus
            : steepFill01 > sweetSpot[1]
              ? 'oversteeped'
              : steepFill01 >= sweetSpot[0]
                ? 'perfect'
                : 'brewing';

        const nextKitchen: KitchenState = {
          ...state.kitchen,
          held: {
            kind: 'cup',
            base: chosenBase,
            steep01: Math.max(0, Math.min(1, steepFill01)),
            steepStatus: derivedSteepStatus,
            modifiers: [...chosenModifiers],
            recipeId: guest.recipeId,
          },
          prepCounter: prepSteeped
            ? { ...state.kitchen.prepCounter, item: null }
            : state.kitchen.prepCounter,
        };

        set({
          carryingCup: cup,
          kitchen: nextKitchen,
          activeOrderId: null,
        });

        return cup;
      },

      deliverCarriedCup: (guestId) => {
        const state = get();
        const cup = state.carryingCup;
        if (!cup || cup.guestId !== guestId) return null;

        const guest = state.cafeFlow.guests.find((g) => g.id === guestId);
        if (!guest) {
          set({
            carryingCup: null,
            kitchen:
              state.kitchen.held?.kind === 'cup'
                ? { ...state.kitchen, held: null }
                : state.kitchen,
          });
          return null;
        }

        const outcome = deliverCupToGuest(state.cafeFlow, guestId, {
          beansAwarded: cup.beansAwarded,
          rewardTier: cup.rewardTier,
          brewResult: cup.brewResult,
        });

        const nextTotalCups = state.totalCupsServed + 1;
        const nextLevel = computeCafeLevel(nextTotalCups);
        const levelRecipes = getUnlockedRecipesForLevel(nextLevel).map((r) => r.id);
        const nextUnlocked = Array.from(
          new Set([...state.unlockedRecipeIds, ...levelRecipes])
        );

        const prevHeart = state.visitorHearts[guest.visitorId] ?? 0;
        const nextHeart = Math.min(
          5,
          Math.round((prevHeart + cup.brewResult.heartDelta) * 10) / 10
        );
        const customerEventId =
          state.customerEventId ?? pickCustomer(state.taskOrders, new Date());

        let nextHotel = state.hotel;
        let sentToHotel = false;
        let hotelFull = false;
        if (outcome.wantsHotelStay) {
          const sent = sendCafeGuestToHotel(
            state.hotel,
            guest.visitorId,
            guest.visitorName
          );
          if (sent.ok) {
            nextHotel = sent.hotel;
            sentToHotel = true;
          } else {
            hotelFull = true;
          }
        }

        set({
          cafeFlow: {
            ...outcome.state,
            unlockedRecipeIds: nextUnlocked,
          },
          hotel: nextHotel,
          carryingCup: null,
          kitchen:
            state.kitchen.held !== null
              ? { ...state.kitchen, held: null }
              : state.kitchen,
          beans: state.beans + outcome.beansAwarded,
          calm: Math.min(100, state.calm + 2),
          totalCupsServed: nextTotalCups,
          cafeLevel: nextLevel,
          cafeStars: nextHotel.stars,
          unlockedRecipeIds: nextUnlocked,
          visitorHearts: {
            ...state.visitorHearts,
            [guest.visitorId]: nextHeart,
          },
          customerEventId,
          customerServed: customerEventId !== null,
          activeOrderId:
            state.activeOrderId === guestId ? null : state.activeOrderId,
        });

        return {
          brewResult: cup.brewResult,
          beansAwarded: outcome.beansAwarded,
          rewardTier: outcome.rewardTier,
          wantsHotelStay: sentToHotel,
          hotelFull,
        };
      },

      serveActiveGuest: (guestId, chosenBase, steepFill01, chosenModifiers) => {
        const cup = get().pickUpBrewedCup(
          guestId,
          chosenBase,
          steepFill01,
          chosenModifiers
        );
        if (!cup) return null;
        return get().deliverCarriedCup(guestId);
      },

      endCafeShift: () => {
        const state = get();
        if (state.cafeFlow.mode === 'idle') return null;
        const patch = finalizeShiftState(state, state.cafeFlow);
        set(patch);
        return patch.lastShiftSummary ?? null;
      },

      dismissShiftSummary: () => set({ lastShiftSummary: null }),

      fastForwardShift: () => {
        const state = get();
        if (state.cafeFlow.mode === 'idle') return;
        if (state.cafeFlow.mode === 'relax') {
          get().endCafeShift();
          return;
        }
        const remaining =
          state.cafeFlow.shiftDurationSec - state.cafeFlow.shiftElapsedSec;
        if (remaining <= 3.1) {
          get().endCafeShift();
          return;
        }
        set({
          cafeFlow: {
            ...state.cafeFlow,
            shiftElapsedSec: Math.max(0, state.cafeFlow.shiftDurationSec - 3),
          },
        });
      },

      // ─── v5 Strict Quiz Recording Action ─────────────────────────────
      recordQuizResult: ({ source, roomId, correct }) => {
        const state = get();
        const buffs = computeHotelBuffs(state.hotel);

        if (source === 'cafe') {
          const beansAwarded = correct ? 10 + buffs.quizBonusBeans : 2;
          const calmDelta = correct ? 4 : 2;
          set({
            beans: state.beans + beansAwarded,
            calm: Math.min(100, state.calm + calmDelta),
            shiftQuizBonusBeans: state.shiftQuizBonusBeans + beansAwarded,
            totalCafeQuizzesAnswered: state.totalCafeQuizzesAnswered + 1,
          });
          return { beansAwarded, calmDelta };
        }

        // Hotel Room Bell quiz
        const beansAwarded = correct
          ? HOTEL_QUIZ_BASE_BEANS + buffs.quizBonusBeans
          : 3;
        const calmDelta = correct ? HOTEL_QUIZ_CALM_BOOST : 2;
        const nextRooms = state.hotel.rooms.map((r) =>
          roomId && r.id === roomId
            ? { ...r, quizBellActive: false, quizBellElapsedSec: 0 }
            : r
        );
        const nextHotel: HotelState = {
          ...state.hotel,
          rooms: nextRooms,
          totalHotelQuizzes: state.hotel.totalHotelQuizzes + 1,
        };
        nextHotel.stars = computeHotelStars(nextHotel);

        set({
          hotel: nextHotel,
          cafeStars: nextHotel.stars,
          beans: state.beans + beansAwarded,
          calm: Math.min(100, state.calm + calmDelta),
        });
        return { beansAwarded, calmDelta };
      },

      generateModuleQuestions: async (moduleId) => {
        const mod = get().shelf.find((m) => m.id === moduleId);
        if (!mod) return { count: 0, textless: false };
        try {
          const blob = await loadModuleBlob(moduleId);
          if (!blob) {
            set((state) => ({
              moduleQuestions: { ...state.moduleQuestions, [moduleId]: [] },
              moduleTextless: { ...state.moduleTextless, [moduleId]: true },
            }));
            return { count: 0, textless: true };
          }
          const lowerName = mod.name.toLowerCase();
          let pages: Array<{ page: number; text: string }> = [];
          if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
            const rawText = (await blob.text()).trim();
            if (rawText) {
              for (let i = 0; i < rawText.length; i += 2400) {
                pages.push({
                  page: pages.length + 1,
                  text: rawText.slice(i, i + 2400).trim(),
                });
              }
              pages = pages.filter((p) => p.text.length > 0);
            }
          } else {
            const buffer = await blob.arrayBuffer();
            pages = await extractPdfText(buffer);
          }
          if (pages.length === 0) {
            set((state) => ({
              moduleQuestions: { ...state.moduleQuestions, [moduleId]: [] },
              moduleTextless: { ...state.moduleTextless, [moduleId]: true },
            }));
            return { count: 0, textless: true };
          }
          const questions = await buildModuleQuestions(
            mod.name,
            pages,
            10,
            get().geminiApiKey
          );
          const extractedCards = extractPdfStudyCards(pages, mod.name);
          set((state) => {
            const retainedCards = state.pdfStudyCards.filter(
              (c) => c.sourceTitle !== mod.name
            );
            return {
              moduleQuestions: {
                ...state.moduleQuestions,
                [moduleId]: questions,
              },
              moduleTextless: {
                ...state.moduleTextless,
                [moduleId]: false,
              },
              pdfStudyCards: [...extractedCards, ...retainedCards],
            };
          });
          return { count: questions.length, textless: false };
        } catch {
          set((state) => ({
            moduleQuestions: { ...state.moduleQuestions, [moduleId]: [] },
            moduleTextless: { ...state.moduleTextless, [moduleId]: true },
          }));
          return { count: 0, textless: true };
        }
      },

      recordQuizAnswer: (qid, correct) =>
        set((state) => ({
          quizStats: recordAnswer(state.quizStats, qid, correct),
        })),

      // ─── Overcooked! Kitchen Actions ─────────────────────────────────
      pickPantryBase: (base) => {
        const state = get();
        const res = pickBaseFromPantry(state.kitchen, base);
        if (res.ok) {
          set({ kitchen: res.kitchen });
        }
      },

      interactKettle: (kettleIndex) => {
        const state = get();
        const syncedKitchen = ensureKitchenKettlesForWing(
          state.kitchen,
          state.hotel.slotsPerFloor
        );
        const res = interactKettleInEngine(syncedKitchen, kettleIndex);
        if (res.ok || syncedKitchen !== state.kitchen) {
          set({ kitchen: res.kitchen });
        }
        return res;
      },

      interactGarnish: (modifier) => {
        const state = get();
        const res = interactGarnishCounter(state.kitchen, modifier);
        if (res.ok) {
          set({ kitchen: res.kitchen });
        }
        return res;
      },

      interactTrash: () => {
        const state = get();
        const res = interactTrashBin(state.kitchen);
        if (res.ok || state.carryingCup !== null) {
          set({ kitchen: res.kitchen, carryingCup: null });
        }
        return res;
      },

      busDirtyTable: (tableIndex) => {
        const state = get();
        const res = busTableDish(state.kitchen, tableIndex);
        if (res.ok) {
          set({ kitchen: res.kitchen });
        }
        return res;
      },

      interactSink: () => {
        const state = get();
        const res = interactDishSink(state.kitchen);
        if (res.ok) {
          set({ kitchen: res.kitchen });
        }
        return res;
      },

      serveKitchenCupToGuest: (guestId, scholarQuizDoubled, options) => {
        const state = get();
        const held = state.kitchen.held;
        if (!held || held.kind !== 'cup') return null;

        const guestIdx = state.cafeFlow.guests.findIndex(
          (g) => g.id === guestId
        );
        if (guestIdx === -1) return null;
        const guest = state.cafeFlow.guests[guestIdx];
        if (
          guest.phase !== 'seated_ordered' &&
          guest.phase !== 'seated_unordered'
        ) {
          return null;
        }

        const doubled = Boolean(
          scholarQuizDoubled || guest.scholarQuizBonusClaimed
        );
        const wingUpgrades = getWingCafeUpgrades(state.hotel.slotsPerFloor);
        const tipMultiplier =
          options?.tipMultiplier ?? wingUpgrades.tipMultiplier;
        const outcome = evaluateKitchenServe(
          held,
          guest,
          state.kitchen.comboStreak,
          state.cafeFlow.mode,
          doubled,
          { tipMultiplier }
        );

        const nextGuests = state.cafeFlow.guests.map((g, i) =>
          i === guestIdx
            ? {
                ...g,
                phase: 'leaving_happy' as const,
                phaseElapsedSec: 0,
              }
            : g
        );

        const nextFlow: CafeFlowState = {
          ...state.cafeFlow,
          guests: nextGuests,
          cupsServed: state.cafeFlow.cupsServed + 1,
          fullBeanCups:
            state.cafeFlow.fullBeanCups +
            (outcome.rewardTier === 'full' || outcome.rewardTier === 'relax'
              ? 1
              : 0),
          lateBeanCups:
            state.cafeFlow.lateBeanCups + (outcome.rewardTier === 'late' ? 1 : 0),
          beansEarned: state.cafeFlow.beansEarned + outcome.beansAwarded,
        };

        const baseKitchen =
          typeof guest.tableIndex === 'number' && guest.tableIndex >= 0
            ? addDirtyTableDish(state.kitchen, guest.tableIndex)
            : state.kitchen;
        const clearedKitchen: KitchenState = {
          ...baseKitchen,
          held: null,
          comboStreak: outcome.nextComboStreak,
          maxCombo: Math.max(state.kitchen.maxCombo, outcome.nextComboStreak),
        };

        const nextTotalCups = state.totalCupsServed + 1;
        const nextLevel = computeCafeLevel(nextTotalCups);
        const levelRecipes = getUnlockedRecipesForLevel(nextLevel).map(
          (r) => r.id
        );
        const nextUnlocked = Array.from(
          new Set([...state.unlockedRecipeIds, ...levelRecipes])
        );
        const prevHeart = state.visitorHearts[guest.visitorId] ?? 0;
        const nextHeart = Math.min(
          5,
          Math.round((prevHeart + outcome.brewResult.heartDelta) * 10) / 10
        );

        let nextHotel = recordHotelCafeSynergy(
          state.hotel,
          outcome.beansAwarded,
          outcome.reputationDelta
        );
        // ~50% chance delighted regular heads straight to Hotel Reception!
        if (
          (outcome.brewResult.quality === 'cozy_perfect' ||
            outcome.brewResult.quality === 'warm_good') &&
          Math.random() < 0.5
        ) {
          const sent = sendCafeGuestToHotel(
            nextHotel,
            guest.visitorId,
            guest.visitorName
          );
          if (sent.ok) {
            nextHotel = sent.hotel;
          }
        }
        nextHotel.stars = computeHotelStars(nextHotel);

        set({
          kitchen: clearedKitchen,
          carryingCup: null,
          cafeFlow: {
            ...nextFlow,
            unlockedRecipeIds: nextUnlocked,
          },
          hotel: nextHotel,
          cafeStars: nextHotel.stars,
          beans: state.beans + outcome.beansAwarded,
          calm: Math.min(100, state.calm + 2),
          totalCupsServed: nextTotalCups,
          cafeLevel: nextLevel,
          unlockedRecipeIds: nextUnlocked,
          visitorHearts: {
            ...state.visitorHearts,
            [guest.visitorId]: nextHeart,
          },
          customerEventId:
            state.customerEventId ?? pickCustomer(state.taskOrders, new Date()),
          customerServed:
            (state.customerEventId ??
              pickCustomer(state.taskOrders, new Date())) !== null,
        });

        return outcome;
      },

      stepKitchen: (deltaSec, paused) => {
        const state = get();
        const syncedKitchen = ensureKitchenKettlesForWing(
          state.kitchen,
          state.hotel.slotsPerFloor
        );
        const { brewSpeedMultiplier } = getWingCafeUpgrades(
          state.hotel.slotsPerFloor
        );
        const step = stepKitchenSimulation(
          syncedKitchen,
          deltaSec,
          paused,
          brewSpeedMultiplier
        );
        if (step.kitchen === state.kitchen && step.rinseBeansEarned === 0) {
          return;
        }
        set({
          kitchen: step.kitchen,
          beans: state.beans + step.rinseBeansEarned,
        });
      },

      resetKitchen: () =>
        set((state) => ({
          carryingCup: null,
          kitchen: ensureKitchenKettlesForWing(
            createInitialKitchenState(),
            state.hotel.slotsPerFloor
          ),
        })),

      claimScholarVipQuiz: (guestId) =>
        set((state) => ({
          cafeFlow: markGuestScholarQuizClaimed(state.cafeFlow, guestId),
        })),

      // ─── Steepy Hotel Actions ────────────────────────────────────────
      tickHotelSimulation: (deltaSec, paused) => {
        const state = get();
        const hasPdfQuestions = Object.values(state.moduleQuestions).some(
          (qs) => qs.length > 0
        );
        const hasQuizMaterial =
          hasPdfQuestions ||
          extractAllQuizQuestions(state.studyNotes, state.taskOrders).length > 0;
        const outcome = stepHotelSimulation(state.hotel, deltaSec, {
          paused,
          hasQuizMaterial,
          nowMs: Date.now(),
        });
        if (
          outcome.hotel === state.hotel &&
          outcome.beansEarned === 0 &&
          outcome.cycleBeanDelta === 0 &&
          outcome.calmDelta === 0
        ) {
          return;
        }
        set({
          hotel: outcome.hotel,
          cafeStars: outcome.hotel.stars,
          beans: Math.max(
            0,
            state.beans + outcome.beansEarned + outcome.cycleBeanDelta
          ),
          calm: Math.min(100, state.calm + outcome.calmDelta),
        });
      },

      checkInHotelGuest: (guestId) => {
        const state = get();
        const res = checkInHotelGuestInEngine(state.hotel, guestId);
        if (!res.ok) return { ok: false };
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
        });
        return { ok: true };
      },

      buildHotelRoom: (roomId, type) => {
        const state = get();
        const res = buildHotelRoomInEngine(state.hotel, roomId, type);
        if (!res.ok) return { ok: false, reason: res.reason };
        if (state.beans < res.cost) {
          return { ok: false, reason: `Need ${res.cost} Beans` };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true };
      },

      upgradeHotelRoom: (roomId) => {
        const state = get();
        const res = upgradeHotelRoomInEngine(state.hotel, roomId);
        if (!res.ok) return { ok: false, reason: res.reason };
        if (state.beans < res.cost) {
          return { ok: false, reason: `Need ${res.cost} Beans` };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true, newLevel: res.newLevel };
      },

      swapHotelRoomType: (roomId, newType) => {
        const state = get();
        const res = swapHotelRoomTypeInEngine(state.hotel, roomId, newType);
        if (!res.ok) return { ok: false, reason: res.reason };
        if (state.beans < res.cost) {
          return { ok: false, reason: `Need ${res.cost} Beans` };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true };
      },

      demolishHotelRoom: (roomId) => {
        const state = get();
        const res = demolishHotelRoomInEngine(state.hotel, roomId);
        if (!res.ok) return { ok: false, refund: 0, reason: res.reason };
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans + res.refund,
        });
        return { ok: true, refund: res.refund };
      },

      unlockHotelFloor: () => {
        const state = get();
        const res = unlockNextFloorInEngine(state.hotel);
        if (!res.ok || state.beans < res.cost) {
          return { ok: false, floor: state.hotel.unlockedFloors };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true, floor: res.floor };
      },

      expandHotelWing: () => {
        const state = get();
        const res = expandHorizontalWingInEngine(state.hotel);
        if (!res.ok) {
          return {
            ok: false,
            cost: res.cost,
            slotsPerFloor: state.hotel.slotsPerFloor,
            reason: res.reason,
          };
        }
        if (state.beans < res.cost) {
          return {
            ok: false,
            cost: res.cost,
            slotsPerFloor: state.hotel.slotsPerFloor,
            reason: `Need ${res.cost} Beans`,
          };
        }
        set({
          hotel: res.hotel,
          kitchen: ensureKitchenKettlesForWing(
            state.kitchen,
            res.slotsPerFloor
          ),
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return {
          ok: true,
          cost: res.cost,
          slotsPerFloor: res.slotsPerFloor,
        };
      },

      setHotelColorTheme: (patch) =>
        set((state) => ({
          hotel: setHotelColorThemeInEngine(state.hotel, patch),
        })),

      expandCafePlot: () => {
        const state = get();
        const nextTier = Math.max(0, Math.floor(state.cafePlotTier)) + 1;
        const cost = getCafePlotExpansionCost(nextTier);
        const spec = getCafePlotSpec(nextTier);
        if (state.beans < cost) {
          return {
            ok: false,
            cost,
            plotTier: state.cafePlotTier,
            gridLabel: getCafePlotSpec(state.cafePlotTier).label,
            tableCount: getCafePlotSpec(state.cafePlotTier).tableCount,
            reason: `Need ${cost} Beans`,
          };
        }
        set({
          cafePlotTier: nextTier,
          beans: state.beans - cost,
        });
        return {
          ok: true,
          cost,
          plotTier: nextTier,
          gridLabel: spec.label,
          tableCount: spec.tableCount,
        };
      },

      expandElevatorShaft: () => {
        const state = get();
        const res = expandElevatorShaftInEngine(state.hotel);
        if (!res.ok) {
          return {
            ok: false,
            cost: res.cost,
            elevatorMaxFloor: state.hotel.elevatorMaxFloor,
            reason: res.reason,
          };
        }
        if (state.beans < res.cost) {
          return {
            ok: false,
            cost: res.cost,
            elevatorMaxFloor: state.hotel.elevatorMaxFloor,
            reason: `Need ${res.cost} Beans`,
          };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return {
          ok: true,
          cost: res.cost,
          elevatorMaxFloor: res.elevatorMaxFloor,
        };
      },

      upgradeHotelElevator: () => {
        const state = get();
        const res = upgradeElevatorInEngine(state.hotel);
        if (!res.ok) {
          return {
            ok: false,
            cost: res.cost,
            elevatorTier: state.hotel.elevatorTier,
            reason: res.reason,
          };
        }
        if (state.beans < res.cost) {
          return {
            ok: false,
            cost: res.cost,
            elevatorTier: state.hotel.elevatorTier,
            reason: `Need ${res.cost} Beans`,
          };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return {
          ok: true,
          cost: res.cost,
          elevatorTier: res.elevatorTier,
        };
      },

      hireHotelStaff: (staffId) => {
        const state = get();
        const res = hireHotelStaffInEngine(state.hotel, staffId);
        if (!res.ok || state.beans < res.cost) return false;
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return true;
      },

      hireHotelStaffRole: (role) => {
        const state = get();
        const res = hireStaffRoleInEngine(state.hotel, role, Date.now());
        if (state.beans < res.cost) {
          return {
            ok: false,
            cost: res.cost,
            reason: `Need ${res.cost} Beans`,
          };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true, cost: res.cost, member: res.member };
      },

      fireHotelStaffMember: (instanceId) => {
        const state = get();
        const res = fireStaffMemberInEngine(state.hotel, instanceId);
        if (!res.ok) return { ok: false, reason: res.reason };
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
        });
        return { ok: true };
      },

      borrowHotelLoan: (amount) => {
        const state = get();
        const res = borrowHotelLoanInEngine(state.hotel, amount, state.beans);
        if (!res.ok) {
          return {
            ok: false,
            borrowed: 0,
            newBalance: state.hotel.loanBalance,
            reason: res.reason,
          };
        }
        set({
          hotel: res.hotel,
          beans: state.beans + res.borrowed,
        });
        return {
          ok: true,
          borrowed: res.borrowed,
          newBalance: res.newBalance,
        };
      },

      repayHotelLoan: (amount) => {
        const state = get();
        const res = repayHotelLoanInEngine(state.hotel, amount, state.beans);
        if (!res.ok) {
          return {
            ok: false,
            repaid: 0,
            newBalance: state.hotel.loanBalance,
            reason: res.reason,
          };
        }
        set({
          hotel: res.hotel,
          beans: Math.max(0, state.beans - res.repaid),
        });
        return {
          ok: true,
          repaid: res.repaid,
          newBalance: res.newBalance,
        };
      },

      certifyHotelStar: () => {
        const state = get();
        const res = certifyHotelStarInEngine(state.hotel, state.beans);
        if (!res.ok) {
          return {
            ok: false,
            newStars: state.hotel.certifiedStars,
            reason: res.reason,
          };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
        });
        return { ok: true, newStars: res.newStars };
      },

      recordCafeOrderToHotel: (cafeBeans, reputationDelta) =>
        set((state) => ({
          hotel: recordHotelCafeSynergy(state.hotel, cafeBeans, reputationDelta),
        })),

      fluffHotelRoom: (roomId, options) => {
        const state = get();
        const res = fluffHotelRoomInEngine(state.hotel, roomId, Date.now());
        if (!res.ok) return { ok: false, beansEarned: 0 };
        const beansEarned =
          options?.wrongQuizAnswer && res.beansEarned > 0
            ? Math.max(1, Math.round(res.beansEarned * WRONG_ANSWER_TIP_MULTIPLIER))
            : res.beansEarned;
        set({
          hotel: res.hotel,
          beans: state.beans + beansEarned,
        });
        return { ok: true, beansEarned };
      },

      repairHotelRoom: (roomId) => {
        const state = get();
        const res = repairHotelRoomInEngine(
          state.hotel,
          roomId,
          Date.now(),
          state.beans
        );
        if (!res.ok) {
          return {
            ok: false,
            cost: res.cost,
            repairedDelta: 0,
            reason: res.reason,
          };
        }
        set({
          hotel: res.hotel,
          beans: Math.max(0, state.beans - res.cost),
        });
        return {
          ok: true,
          cost: res.cost,
          repairedDelta: res.repairedDelta,
        };
      },

      setHotelSpeed: (speed) =>
        set((state) => ({
          hotel: { ...state.hotel, speed },
        })),

      renameHotel: (name) =>
        set((state) => ({
          hotel: {
            ...state.hotel,
            hotelName: name.trim() || 'Steepy Hotel',
          },
        })),

      // ─── v5 Ambience & Profile Actions ───────────────────────────────
      setAmbienceMode: (mode) => {
        const soundEnabled = get().soundEnabled;
        applyAmbienceAudio(mode, soundEnabled);
        set({ ambienceMode: mode });
      },

      setPlayerName: (name) =>
        set((state) => ({
          profile: {
            ...state.profile,
            name: name.trim() || 'Traveler',
          },
        })),

      // ─── Unified Notes Actions ───────────────────────────────────────
      addStudyNote: (title, content, category, tags = []) => {
        const cleanTitle = title.trim();
        const cleanContent = content.trim();
        if (!cleanTitle || !cleanContent) return null;
        const nowIso = new Date().toISOString();
        const note: StudyNote = {
          id: makeId('note'),
          title: cleanTitle,
          content: cleanContent,
          category,
          tags: tags.map((t) => t.trim()).filter(Boolean),
          qaCards: [],
          createdAt: nowIso,
          updatedAt: nowIso,
          readCount: 0,
        };
        set((state) => ({
          studyNotes: [note, ...state.studyNotes],
        }));
        return note;
      },

      updateStudyNote: (id, patch) =>
        set((state) => ({
          studyNotes: state.studyNotes.map((n) =>
            n.id === id
              ? {
                  ...n,
                  ...patch,
                  title:
                    patch.title !== undefined
                      ? patch.title.trim() || n.title
                      : n.title,
                  content:
                    patch.content !== undefined
                      ? patch.content.trim() || n.content
                      : n.content,
                  tags:
                    patch.tags !== undefined
                      ? patch.tags.map((t) => t.trim()).filter(Boolean)
                      : n.tags,
                  updatedAt: new Date().toISOString(),
                }
              : n
          ),
        })),

      deleteStudyNote: (id) =>
        set((state) => ({
          studyNotes: state.studyNotes.filter((n) => n.id !== id),
          pinnedNoteId: state.pinnedNoteId === id ? null : state.pinnedNoteId,
        })),

      markNoteRead: (noteId) => {
        const state = get();
        const todayKey = getLocalDateKey(new Date());
        const alreadyRewardedToday = state.readRewardDates[noteId] === todayKey;

        const nextNotes = state.studyNotes.map((n) =>
          n.id === noteId ? { ...n, readCount: n.readCount + 1 } : n
        );
        const nextReadIds = state.readNoteIds.includes(noteId)
          ? state.readNoteIds
          : [...state.readNoteIds, noteId];

        const nextFlow =
          state.cafeFlow.mode !== 'idle'
            ? { ...state.cafeFlow, notesRead: state.cafeFlow.notesRead + 1 }
            : state.cafeFlow;

        const beansAwarded = alreadyRewardedToday ? 0 : NOTE_READ_BEANS;
        const calmDelta = alreadyRewardedToday ? 0 : NOTE_READ_CALM_BOOST;
        const nextReadRewardDates = alreadyRewardedToday
          ? state.readRewardDates
          : { ...state.readRewardDates, [noteId]: todayKey };

        set({
          studyNotes: nextNotes,
          readNoteIds: nextReadIds,
          readRewardDates: nextReadRewardDates,
          totalNotesRead: state.totalNotesRead + 1,
          cafeFlow: nextFlow,
          calm: Math.min(100, state.calm + calmDelta),
          beans: state.beans + beansAwarded,
        });

        return { beansAwarded, calmDelta, alreadyRewardedToday };
      },

      loadSampleNotes: () =>
        set((state) => {
          const existingIds = new Set(state.studyNotes.map((n) => n.id));
          const toAdd = SAMPLE_STUDY_NOTES.filter((n) => !existingIds.has(n.id)).map(
            (n) => ({
              ...n,
              tags: [...n.tags],
              qaCards: n.qaCards ? n.qaCards.map((c) => ({ ...c })) : undefined,
            })
          );
          if (toAdd.length === 0) return state;
          return {
            studyNotes: [...toAdd, ...state.studyNotes],
            pinnedNoteId: state.pinnedNoteId ?? toAdd[0]?.id ?? null,
          };
        }),

      // ─── Sleep & Curfew Actions ──────────────────────────────────────
      updateSleepSettings: (patch) =>
        set((state) => ({
          sleepSettings: {
            ...state.sleepSettings,
            ...patch,
          },
        })),

      logSleepCheckIn: (quality, hoursBucket) => {
        const now = new Date();
        const todayKey = getLocalDateKey(now);
        const state = get();
        const existingIdx = state.sleepCheckIns.findIndex(
          (c) => c.dateKey === todayKey
        );

        const entry: SleepCheckIn = {
          dateKey: todayKey,
          quality,
          hoursBucket,
          at: now.toISOString(),
        };

        if (existingIdx >= 0) {
          const next = [...state.sleepCheckIns];
          next[existingIdx] = entry;
          set({
            sleepCheckIns: next,
            dismissedSleepBannerDateKey: todayKey,
          });
          return { alreadyLogged: true, beansAwarded: 0, calmDelta: 0, entry };
        }

        const calmDelta = SLEEP_CHECKIN_CALM_DELTA[quality];
        const beansAwarded = SLEEP_CHECKIN_BEANS;

        set({
          sleepCheckIns: [entry, ...state.sleepCheckIns].slice(0, 60),
          calm: Math.min(100, state.calm + calmDelta),
          beans: state.beans + beansAwarded,
          dismissedSleepBannerDateKey: todayKey,
        });

        return { alreadyLogged: false, beansAwarded, calmDelta, entry };
      },

      dismissSleepBannerToday: () =>
        set({ dismissedSleepBannerDateKey: getLocalDateKey() }),

      setSimulateBedtimeLock: (sim) => set({ simulateBedtimeLock: sim }),

      // ─── Milestones Actions ──────────────────────────────────────────
      claimMilestone: (id) => {
        const state = get();
        if (state.claimedMilestones.includes(id)) {
          return { ok: false, beansAwarded: 0 };
        }

        const hasStudy = state.hotel.rooms.some((r) => r.type === 'study_lounge');
        const hasSpa = state.hotel.rooms.some((r) => r.type === 'breathing_spa');

        const milestones = evaluateMilestones({
          shiftsCompleted: state.shiftsCompleted,
          relaxShiftsCompleted: state.relaxShiftsCompleted,
          breathsCompleted: state.totalBreathsCompleted,
          notesRead: state.totalNotesRead,
          sleepCheckInsCount: state.sleepCheckIns.length,
          bedtimeCurfewEnabled: state.sleepSettings.curfewEnabled,
          decorPlacedCount: state.placedGridDecor.length,
          totalCupsServed: state.totalCupsServed,
          claimedMilestones: state.claimedMilestones,
          unlockedFloors: state.hotel.unlockedFloors,
          totalHotelQuizzes: state.hotel.totalHotelQuizzes,
          hasStudyAndSpa: hasStudy && hasSpa,
          hotelStars: state.hotel.stars,
        });

        const target = milestones.find((m) => m.id === id);
        if (!target || !target.completed || target.claimed) {
          return { ok: false, beansAwarded: 0 };
        }

        set({
          claimedMilestones: [...state.claimedMilestones, id],
          beans: state.beans + target.rewardBeans,
        });

        return { ok: true, beansAwarded: target.rewardBeans };
      },

      // ─── Profile, World & Calendar Actions ───────────────────────────
      setHasStarted: (started) => set({ hasStarted: started }),

      updateProfile: (patch) =>
        set((state) => ({
          profile: {
            ...state.profile,
            ...patch,
          },
        })),

      setLightingMode: (mode) => set({ lightingMode: mode }),

      setDayCycleMode: (mode) =>
        set(
          mode === 'realtime'
            ? {
                dayCycleMode: 'realtime',
                cycleHour: (() => {
                  const now = new Date();
                  return (
                    now.getHours() +
                    now.getMinutes() / 60 +
                    now.getSeconds() / 3600
                  );
                })(),
              }
            : { dayCycleMode: 'auto' }
        ),

      setCycleHour: (hour) => {
        if (!Number.isFinite(hour)) return;
        const wrapped = ((hour % 24) + 24) % 24;
        set((state) =>
          state.cycleHour === wrapped ? state : { cycleHour: wrapped }
        );
      },

      toggleSound: () =>
        set((state) => {
          const next = !state.soundEnabled;
          applyAmbienceAudio(state.ambienceMode, next);
          return { soundEnabled: next };
        }),

      setActiveOrderId: (orderId) => set({ activeOrderId: orderId }),

      setCalendarSync: (events, source) => {
        const now = new Date();
        const state = get();
        const taskOrders = reconcileOrders(
          state.taskOrders,
          events,
          state.typeOverrides,
          now
        );
        const current = taskOrders.find(
          (o) => o.eventId === state.customerEventId && o.status === 'open'
        );
        set({
          calendarEvents: events,
          calendarSource: source,
          lastSyncedAt: now.toISOString(),
          taskOrders,
          customerEventId: current ? current.eventId : pickCustomer(taskOrders, now),
          customerServed: current ? state.customerServed : false,
        });
        get().refreshCalm(now);
      },

      clearCalendarSync: () =>
        set((state) => ({
          calendarEvents: [],
          calendarSource: 'none',
          lastSyncedAt: null,
          taskOrders: state.taskOrders.map((o) =>
            o.status === 'open' ? { ...o, status: 'cancelled' as const } : o
          ),
          customerEventId: null,
          customerServed: false,
        })),

      refreshCalm: (now = new Date()) => {
        const state = get();
        const snapshot = computeBurnoutSnapshot({
          events: state.calendarEvents,
          breathingSessions: state.breathingSessions,
          gratitudeNotes: state.gratitudeNotes,
          totalCupsServed: state.totalCupsServed,
          calibration: null,
          now,
        });
        const target = computeCalmTarget(
          snapshot.score,
          countDeadlinesSoon(state.taskOrders, now)
        );
        const elapsedMin =
          state.calmUpdatedMs > 0
            ? (now.getTime() - state.calmUpdatedMs) / 60_000
            : Infinity;
        set({
          calm: Math.round(driftCalm(state.calm, target, elapsedMin) * 10) / 10,
          calmUpdatedMs: now.getTime(),
        });
      },

      grantReward: (kind, options) => {
        const state = get();
        const reward = computeReward(kind, state.calm, options);
        set({
          beans: state.beans + reward.beans,
          calm: Math.min(100, state.calm + reward.calmDelta),
        });
        return reward;
      },

      setTaskType: (eventId, type) =>
        set((state) => ({
          typeOverrides: { ...state.typeOverrides, [eventId]: type },
          taskOrders: state.taskOrders.map((o) =>
            o.eventId === eventId ? { ...o, type, typeOverridden: true } : o
          ),
        })),

      linkModule: (eventId, moduleId) =>
        set((state) => ({
          taskOrders: state.taskOrders.map((o) =>
            o.eventId !== eventId
              ? o
              : moduleId
                ? { ...o, moduleId }
                : withoutModule(o)
          ),
        })),

      addModule: (meta) => set((state) => ({ shelf: [...state.shelf, meta] })),

      setModuleKeywords: (moduleId, keywords) =>
        set((state) => ({
          shelf: state.shelf.map((m) =>
            m.id === moduleId
              ? {
                  ...m,
                  keywords: keywords.map((k) => k.trim().toLowerCase()).filter(Boolean),
                }
              : m
          ),
        })),

      removeModule: (moduleId) =>
        set((state) => {
          const nextModuleQuestions = { ...state.moduleQuestions };
          delete nextModuleQuestions[moduleId];
          const nextModuleTextless = { ...state.moduleTextless };
          delete nextModuleTextless[moduleId];
          return {
            shelf: state.shelf.filter((m) => m.id !== moduleId),
            moduleQuestions: nextModuleQuestions,
            moduleTextless: nextModuleTextless,
            taskOrders: state.taskOrders.map((o) =>
              o.moduleId === moduleId ? withoutModule(o) : o
            ),
            focusSip: state.focusSip?.moduleId === moduleId ? null : state.focusSip,
          };
        }),

      completeTask: (eventId) => {
        const state = get();
        const order = state.taskOrders.find((o) => o.eventId === eventId);
        if (!order || order.status !== 'open' || needsModule(order.type)) return null;
        const reward = get().grantReward('task_done');
        finishOrder(eventId);
        return { beans: reward.beans };
      },

      callNextCustomer: () => {
        const state = get();
        set({
          customerEventId:
            pickCustomer(state.taskOrders, new Date(), state.customerEventId) ??
            state.customerEventId,
          customerServed: false,
        });
      },

      startFocusSip: (eventId, moduleId, minutes) => {
        const state = get();
        const order = state.taskOrders.find((o) => o.eventId === eventId);
        if (!order || order.status !== 'open') return false;
        if (!state.shelf.some((m) => m.id === moduleId)) return false;
        const clamped = Math.max(
          MIN_SIP_MINUTES,
          Math.min(MAX_SIP_MINUTES, Math.round(minutes))
        );
        const durationMs = clamped * 60_000;
        set({
          focusSip: {
            eventId,
            moduleId,
            durationMs,
            endsAtMs: Date.now() + durationMs,
            remainingMs: durationMs,
          },
          taskOrders: state.taskOrders.map((o) =>
            o.eventId === eventId ? { ...o, moduleId } : o
          ),
        });
        return true;
      },

      pauseFocusSip: () => {
        const sip = get().focusSip;
        if (!sip || sip.endsAtMs === null) return;
        set({
          focusSip: {
            ...sip,
            endsAtMs: null,
            remainingMs: Math.max(0, sip.endsAtMs - Date.now()),
          },
        });
      },

      resumeFocusSip: () => {
        const sip = get().focusSip;
        if (!sip || sip.endsAtMs !== null) return;
        set({ focusSip: { ...sip, endsAtMs: Date.now() + sip.remainingMs } });
      },

      cancelFocusSip: () => set({ focusSip: null }),

      completeFocusSip: (rating, nowMs = Date.now()) => {
        const state = get();
        const sip = state.focusSip;
        if (!sip) return null;
        const remaining =
          sip.endsAtMs === null ? sip.remainingMs : sip.endsAtMs - nowMs;
        if (remaining > 0) return null;
        const minutes = Math.round(sip.durationMs / 60_000);
        const reward = get().grantReward('focus_sip', { minutes });
        set((s) => ({
          focusSip: null,
          focusLog: [
            { eventId: sip.eventId, minutes, rating, at: new Date().toISOString() },
            ...s.focusLog,
          ].slice(0, 50),
        }));
        finishOrder(sip.eventId);
        return { beans: reward.beans };
      },

      loadFinalsWeekDemo: () => {
        const now = new Date();
        const fresh = createFreshDataState();
        const demoHotel = buildJudgeDemoData(now).hotel;
        const notes = SAMPLE_STUDY_NOTES.map((n) => ({
          ...n,
          tags: [...n.tags],
          qaCards: n.qaCards ? n.qaCards.map((c) => ({ ...c })) : undefined,
        }));
        set({
          ...fresh,
          hasStarted: true,
          profile: { name: 'Sam' },
          beans: 120,
          studyNotes: notes,
          pinnedNoteId: notes[0]?.id ?? null,
          sleepCheckIns: SAMPLE_SLEEP_HISTORY.map((entry) => ({ ...entry })),
          hotel: demoHotel,
          cafeStars: demoHotel.stars,
          kitchen: createInitialKitchenState(),
        });
        get().setCalendarSync(generateFinalsWeekDemoSchedule(now), 'demo');
      },

      addDemoBeans: (amount) =>
        set((state) => ({
          beans: state.beans + Math.max(0, Math.floor(amount)),
        })),

      demoGrantBeans: (amount) => get().addDemoBeans(amount),

      demoFastForwardFocusSip: () => {
        const sip = get().focusSip;
        if (sip) set({ focusSip: { ...sip, endsAtMs: Date.now(), remainingMs: 0 } });
      },

      demoEditCalendar: () => {
        const state = get();
        const events = [...state.calendarEvents];
        const nowMs = Date.now();
        const upcoming = events.filter((e) => new Date(e.startIso).getTime() > nowMs);
        const target =
          upcoming.find((e) => /exam|quiz/i.test(e.title)) ?? upcoming[0];
        if (!target) return 'No upcoming events to edit.';
        const moved = events.map((e) =>
          e.id === target.id
            ? {
                ...e,
                title: e.title.endsWith(' (moved)')
                  ? e.title
                  : `${e.title} (moved)`,
                startIso: new Date(
                  new Date(e.startIso).getTime() + 86_400_000
                ).toISOString(),
                endIso: new Date(
                  new Date(e.endIso).getTime() + 86_400_000
                ).toISOString(),
              }
            : e
        );
        const removable = moved.find(
          (e) => e.id !== target.id && new Date(e.startIso).getTime() > nowMs
        );
        const next = removable ? moved.filter((e) => e.id !== removable.id) : moved;
        get().setCalendarSync(
          next,
          state.calendarSource === 'none' ? 'demo' : state.calendarSource
        );
        return removable
          ? `Moved "${target.title}" +1 day and deleted "${removable.title}".`
          : `Moved "${target.title}" +1 day.`;
      },

      setPulseCalibration: (value) => {
        const now = new Date();
        const todayKey = getLocalDateKey(now);
        const slot = getDefaultCheckInSlot(now);
        const state = get();

        const snapshot = computeBurnoutSnapshot({
          events: state.calendarEvents,
          breathingSessions: state.breathingSessions,
          gratitudeNotes: state.gratitudeNotes,
          totalCupsServed: state.totalCupsServed,
          calibration: value,
          now,
        });

        const stress = (
          snapshot.score >= 80
            ? 5
            : snapshot.score >= 60
              ? 4
              : snapshot.score >= 40
                ? 3
                : snapshot.score >= 22
                  ? 2
                  : 1
        ) as 1 | 2 | 3 | 4 | 5;

        const energy = Math.max(1, Math.min(5, 6 - stress)) as 1 | 2 | 3 | 4 | 5;
        const mood: MoodWeather =
          stress >= 5
            ? 'stormy'
            : stress === 4
              ? 'rainy'
              : stress === 3
                ? 'cloudy'
                : stress === 2
                  ? 'breezy'
                  : 'sunny';

        const sleepHours =
          snapshot.lateNightBlocksThisWeek >= 2
            ? 5.8
            : snapshot.lateNightBlocksThisWeek === 1
              ? 6.5
              : 7.4;
        const sleepQuality = (
          snapshot.lateNightBlocksThisWeek >= 2
            ? 2
            : snapshot.lateNightBlocksThisWeek === 1
              ? 3
              : 4
        ) as 1 | 2 | 3 | 4 | 5;

        const pulseLabel =
          value === 'lighter'
            ? 'Feels lighter'
            : value === 'heavier'
              ? 'Feels heavier'
              : 'Feels spot on';

        const hasLoggedToday = state.checkIns.some((c) => c.dateKey === todayKey);
        const existingSlotIdx = state.checkIns.findIndex(
          (c) => c.dateKey === todayKey && c.slot === slot
        );
        const existingTodayIdx =
          existingSlotIdx >= 0
            ? existingSlotIdx
            : state.checkIns.findIndex((c) => c.dateKey === todayKey);

        const beansAwarded = hasLoggedToday ? 0 : CHECKIN_DAILY_REWARD;
        let entry: DailyCheckIn;
        let nextCheckIns: DailyCheckIn[];

        if (existingTodayIdx >= 0) {
          const existing = state.checkIns[existingTodayIdx];
          entry = {
            ...existing,
            timestamp: now.toISOString(),
            mood,
            stress,
            energy,
            sleepHours,
            sleepQuality,
            note: existing.note || `Burnout Radar pulse: ${pulseLabel}`,
          };
          nextCheckIns = [...state.checkIns];
          nextCheckIns[existingTodayIdx] = entry;
        } else {
          entry = {
            id: makeId('chk'),
            dateKey: todayKey,
            slot,
            timestamp: now.toISOString(),
            mood,
            stress,
            energy,
            sleepHours,
            sleepQuality,
            habits: [],
            note: `Burnout Radar pulse: ${pulseLabel}`,
          };
          nextCheckIns = [entry, ...state.checkIns];
        }

        set({
          pulseCalibration: { dateKey: todayKey, value },
          checkIns: nextCheckIns,
          beans: state.beans + beansAwarded,
        });

        return { beansAwarded, entry };
      },

      saveDailyCheckIn: (input) => {
        const now = new Date();
        const dateKey = input.dateKey ?? getLocalDateKey(now);
        const slot = input.slot ?? getDefaultCheckInSlot(now);
        const state = get();
        const existingIdx = state.checkIns.findIndex(
          (c) => c.dateKey === dateKey && c.slot === slot
        );

        const cleanNote = input.note?.trim() || undefined;
        const uniqueHabits = Array.from(new Set(input.habits));

        if (existingIdx >= 0) {
          const existing = state.checkIns[existingIdx];
          const updated: DailyCheckIn = {
            ...existing,
            timestamp: now.toISOString(),
            mood: input.mood,
            stress: input.stress,
            energy: input.energy,
            sleepHours: Math.max(0, Math.min(24, Number(input.sleepHours) || 0)),
            sleepQuality: input.sleepQuality,
            habits: uniqueHabits,
            note: cleanNote,
          };
          const nextCheckIns = [...state.checkIns];
          nextCheckIns[existingIdx] = updated;
          set({ checkIns: nextCheckIns });
          return { isUpdate: true, beansAwarded: 0, entry: updated };
        }

        const created: DailyCheckIn = {
          id: makeId('chk'),
          dateKey,
          slot,
          timestamp: now.toISOString(),
          mood: input.mood,
          stress: input.stress,
          energy: input.energy,
          sleepHours: Math.max(0, Math.min(24, Number(input.sleepHours) || 0)),
          sleepQuality: input.sleepQuality,
          habits: uniqueHabits,
          note: cleanNote,
        };

        set({
          checkIns: [created, ...state.checkIns],
          beans: state.beans + CHECKIN_DAILY_REWARD,
        });

        return {
          isUpdate: false,
          beansAwarded: CHECKIN_DAILY_REWARD,
          entry: created,
        };
      },

      recordBreathingSession: (cyclesCompleted, durationSec) => {
        const now = new Date();
        const todayKey = getLocalDateKey(now);
        const state = get();
        const todayCount = state.breathingSessions.filter(
          (s) => getLocalDateKey(new Date(s.timestamp)) === todayKey
        ).length;

        const session: BreathingSession = {
          id: makeId('breath'),
          timestamp: now.toISOString(),
          cyclesCompleted: Math.max(1, Math.floor(cyclesCompleted)),
          durationSec: Math.max(1, Math.round(durationSec)),
        };

        const reward = computeReward('breathing', state.calm);
        const spaBonusCalm = computeHotelBuffs(state.hotel).breathBonusCalm;
        const totalCalmDelta = reward.calmDelta + spaBonusCalm;
        const beansAwarded =
          todayCount < 2 ? Math.max(BREATHING_REWARD_BEANS, reward.beans) : 0;

        const nextFlow =
          state.cafeFlow.mode !== 'idle'
            ? { ...state.cafeFlow, breathsTaken: state.cafeFlow.breathsTaken + 1 }
            : state.cafeFlow;

        set({
          breathingSessions: [session, ...state.breathingSessions],
          totalBreathsCompleted: state.totalBreathsCompleted + 1,
          consecutiveReviewShifts: 0,
          cafeFlow: nextFlow,
          beans: state.beans + beansAwarded,
          calm: Math.min(100, state.calm + totalCalmDelta),
        });

        return { beansAwarded, calmDelta: totalCalmDelta, session };
      },

      completeBreathingSession: (cyclesCompleted, durationSec) =>
        get().recordBreathingSession(cyclesCompleted, durationSec),

      addGratitudeNote: (kind, text) => {
        const trimmed = text.trim();
        if (!trimmed) return null;

        const now = new Date();
        const todayKey = getLocalDateKey(now);
        const state = get();
        const todayCount = state.gratitudeNotes.filter(
          (n) => getLocalDateKey(new Date(n.timestamp)) === todayKey
        ).length;
        const beansAwarded = todayCount < 2 ? GRATITUDE_REWARD_BEANS : 0;
        const calmDelta = 4;

        const note: GratitudeNote = {
          id: makeId('jar'),
          timestamp: now.toISOString(),
          kind,
          text: trimmed,
        };

        set({
          gratitudeNotes: [note, ...state.gratitudeNotes],
          beans: state.beans + beansAwarded,
          calm: Math.min(100, state.calm + calmDelta),
        });

        return { beansAwarded, calmDelta, note };
      },

      buyDecor: (decorId) => {
        const state = get();
        if (state.ownedDecorIds.includes(decorId)) return false;
        const item = getDecorById(decorId);
        if (!item || state.beans < item.cost) return false;

        set({
          beans: state.beans - item.cost,
          ownedDecorIds: [...state.ownedDecorIds, decorId],
        });
        return true;
      },

      placeDecorAtAnchor: (anchorId, decorId) => {
        const state = get();
        const nextPlaced = { ...state.placedDecor };

        if (decorId === null) {
          delete nextPlaced[anchorId];
          set({ placedDecor: nextPlaced });
          return true;
        }

        if (!state.ownedDecorIds.includes(decorId)) return false;
        if (!isDecorAllowedAtAnchor(decorId, anchorId)) return false;

        for (const key of Object.keys(nextPlaced) as AnchorSlotId[]) {
          if (nextPlaced[key] === decorId) {
            delete nextPlaced[key];
          }
        }

        nextPlaced[anchorId] = decorId;
        set({ placedDecor: nextPlaced });
        return true;
      },

      placeDecor: (anchorId, decorId) => {
        const state = get();
        if (!isDecorAllowedAtAnchor(decorId, anchorId)) return false;
        set({
          placedDecor: {
            ...state.placedDecor,
            [anchorId]: decorId,
          },
        });
        return true;
      },

      removeDecor: (anchorId) =>
        set((state) => {
          const nextPlaced = { ...state.placedDecor };
          delete nextPlaced[anchorId];
          return { placedDecor: nextPlaced };
        }),

      // ─── v7 PDF Study Cards, Grid Decor & Clinical PGD Actions ───────
      setPdfStudyCards: (cards) => set({ pdfStudyCards: [...cards] }),

      setLastOrderQuizQuestion: (q) => set({ lastOrderQuizQuestion: q }),

      placeDecorOnGrid: (decorId, col, row, rotation, rotationDeg) => {
        const resolvedDeg = getDecorRotationDeg(rotation, rotationDeg);
        const resolvedRot = degToGridRotation(resolvedDeg);
        const entry: PlacedGridDecor = {
          id: makeId('gdec'),
          decorId,
          col,
          row,
          rotation: resolvedRot,
          rotationDeg: resolvedDeg,
        };
        set((state) => ({
          placedGridDecor: [...state.placedGridDecor, entry],
        }));
        return entry;
      },

      placeGridDecor: (decorId, col, row, rotation, rotationDeg) => {
        const state = get();
        const check = canPlaceGridDecorDynamic(
          decorId,
          { col, row },
          rotation,
          state.placedGridDecor,
          state.cafePlotTier,
          rotationDeg
        );
        if (!check.ok) {
          return { ok: false, reason: check.reason };
        }
        const entry = get().placeDecorOnGrid(
          decorId,
          col,
          row,
          rotation,
          rotationDeg
        );
        return { ok: true, entry };
      },

      removeGridDecor: (id) =>
        set((state) => ({
          placedGridDecor: state.placedGridDecor.filter((d) => d.id !== id),
        })),

      clearGridDecor: () =>
        set({
          placedGridDecor: [],
          placedDecor: {},
        }),

      addClinicalVital: (entry) => {
        const created: ClinicalVitalLog =
          'id' in entry && entry.id
            ? { ...entry }
            : { ...entry, id: makeId('vital') };
        const alert = evaluateCriticalCareAlert(created);
        const insightKind =
          typeof created.systolic === 'number' ||
          typeof created.diastolic === 'number'
            ? 'bp'
            : typeof created.glucoseMgDl === 'number'
              ? 'glucose'
              : 'weight';
        const insight = getApothecaryCheckInInsight(insightKind);
        set((state) => ({
          clinicalVitals: [created, ...state.clinicalVitals],
          beans: state.beans + CHECKIN_REWARD_BEANS,
          calm: Math.max(0, Math.min(100, state.calm + VITAL_REWARD_CALM)),
          activeCareAlert: alert ?? state.activeCareAlert,
          lastHealthInsight: insight,
        }));
        return created;
      },

      removeClinicalVital: (id) =>
        set((state) => ({
          clinicalVitals: state.clinicalVitals.filter((v) => v.id !== id),
        })),

      toggleMedicationLog: (id) =>
        set((state) => {
          const target = state.medicationLogs.find((m) => m.id === id);
          if (!target) return state;
          const nextTaken = !target.taken;
          const shouldReward =
            nextTaken && !state.rewardedMedLogIds.includes(id);

          return {
            medicationLogs: state.medicationLogs.map((m) =>
              m.id !== id
                ? m
                : {
                    ...m,
                    taken: nextTaken,
                    takenAt: nextTaken ? new Date().toISOString() : undefined,
                  }
            ),
            ...(shouldReward
              ? {
                  beans: state.beans + CHECKIN_REWARD_BEANS,
                  calm: Math.max(0, Math.min(100, state.calm + MED_REWARD_CALM)),
                  rewardedMedLogIds: [...state.rewardedMedLogIds, id],
                  lastHealthInsight: getApothecaryCheckInInsight('medication'),
                }
              : {}),
          };
        }),

      addMedicationSchedule: (entry) => {
        const cleanName = entry.name.trim();
        const cleanTime = entry.scheduledTime.trim();
        if (!cleanName || !cleanTime) return null;
        const created: MedicationLog = {
          id: makeId('med'),
          dateKey: entry.dateKey?.trim() || getLocalDateKey(),
          name: cleanName,
          ...(entry.dose?.trim() ? { dose: entry.dose.trim() } : {}),
          scheduledTime: cleanTime,
          taken: false,
          ...(typeof entry.withFood === 'boolean'
            ? { withFood: entry.withFood }
            : {}),
          ...(entry.safetyNote?.trim()
            ? { safetyNote: entry.safetyNote.trim() }
            : {}),
        };
        set((state) => ({
          medicationLogs: [created, ...state.medicationLogs],
        }));
        return created;
      },

      setClinicalLanguage: (_lang) => {
        void _lang;
        set({ clinicalLanguage: 'en' });
      },

      toggleHealthTracker: (id) =>
        set((state) => {
          const current = state.enabledHealthTrackers;
          if (current.includes(id)) {
            if (current.length <= 1) return state;
            return {
              enabledHealthTrackers: current.filter((t) => t !== id),
            };
          }
          return {
            enabledHealthTrackers: [...current, id],
          };
        }),

      addCycleCheckIn: (entry) => {
        const created: CycleCheckIn = {
          ...entry,
          id: entry.id || makeId('cycle'),
          ...(entry.symptomNote?.trim()
            ? { symptomNote: entry.symptomNote.trim() }
            : {}),
        };
        set((state) => ({
          cycleCheckIns: [created, ...state.cycleCheckIns],
          beans: state.beans + CHECKIN_REWARD_BEANS,
          calm: Math.max(0, Math.min(100, state.calm + VITAL_REWARD_CALM)),
          lastHealthInsight: getApothecaryCheckInInsight('cycle'),
        }));
        return created;
      },

      dismissCareAlert: () => set({ activeCareAlert: null }),

      simulateCriticalBpDemo: () => {
        const now = new Date();
        return get().addClinicalVital({
          timestamp: now.toISOString(),
          dateKey: getLocalDateKey(now),
          slot: 'am',
          systolic: 186,
          diastolic: 122,
          pulse: 88,
          source: 'demo',
          note: 'Simulated critical BP demo reading',
        });
      },

      loadJudgeDemoPreset: () => {
        const now = new Date();
        const demo = buildJudgeDemoData(now);
        const state = get();
        const nextOrders = reconcileOrders(
          [],
          demo.calendarEvents,
          state.typeOverrides,
          now
        );
        const firstCustomer = pickCustomer(nextOrders, now);
        const snapshot = computeBurnoutSnapshot({
          events: demo.calendarEvents,
          breathingSessions: demo.breathingSessions,
          gratitudeNotes: demo.gratitudeNotes,
          totalCupsServed: state.totalCupsServed,
          calibration: null,
          now,
        });
        const target = computeCalmTarget(
          snapshot.score,
          countDeadlinesSoon(nextOrders, now)
        );
        const demoFlowBase = createInitialCafeFlowState(
          'relax',
          state.unlockedRecipeIds,
          state.dayNumber
        );
        const demoFlowWithFirst = spawnGuestAtBottom(demoFlowBase, {
          nowMs: now.getTime(),
          linkedTaskEventId: firstCustomer ?? undefined,
          preferredVisitorId: 'hedgehog',
          preferredRecipeId: state.unlockedRecipeIds[0] ?? 'honey_chamomile',
        });
        const demoFlowWithSecond = spawnGuestAtBottom(demoFlowWithFirst, {
          nowMs: now.getTime() + 100,
          preferredVisitorId: 'fox',
          preferredRecipeId: state.unlockedRecipeIds[1] ?? 'mint_breeze',
        });
        const seededDemoFlow: CafeFlowState = {
          ...demoFlowWithSecond,
          guests: demoFlowWithSecond.guests.map((g, idx) => ({
            ...g,
            phase: idx === 0 ? ('seated_ordered' as const) : ('walking_in' as const),
            isScholarVip: idx === 0 ? true : g.isScholarVip,
          })),
        };
        set({
          hasStarted: true,
          profile: demo.profile,
          beans: demo.beans,
          clinicalLanguage: 'en',
          clinicalVitals: demo.clinicalVitals,
          medicationLogs: demo.medicationLogs,
          activeCareAlert: null,
          lastHealthInsight: null,
          sleepCheckIns: demo.sleepCheckIns,
          sleepSettings: demo.sleepSettings,
          breathingSessions: demo.breathingSessions,
          gratitudeNotes: demo.gratitudeNotes,
          calendarEvents: demo.calendarEvents,
          calendarSource: 'demo',
          lastSyncedAt: now.toISOString(),
          taskOrders: nextOrders,
          customerEventId: firstCustomer,
          customerServed: false,
          pdfStudyCards: demo.pdfStudyCards,
          studyNotes: demo.studyNotes,
          pinnedNoteId: demo.studyNotes[0]?.id ?? null,
          quizStats: demo.quizStats,
          placedDecor: {},
          placedGridDecor: demo.placedGridDecor,
          hotel: demo.hotel,
          kitchen: ensureKitchenKettlesForWing(
            createInitialKitchenState(),
            demo.hotel.slotsPerFloor
          ),
          cafeFlow: seededDemoFlow,
          cafeStars: demo.hotel.stars,
          calm: Math.max(state.calm, target),
          calmUpdatedMs: now.getTime(),
          wearableReadings: generateSimulatedWearableWeek(
            state.wearableProvider,
            now,
            'balanced'
          ),
          recoveryCheckIns: [
            {
              dateKey: getLocalDateKey(now),
              updatedAt: now.toISOString(),
              comfortLevel: 'steady',
              milestones: DEFAULT_RECOVERY_MILESTONE_LABELS.map((label, idx) => ({
                id: `m-${idx}`,
                label,
                done: idx < 2,
              })),
              difficultyNote:
                'Afternoon fatigue after long study sessions; stairs still feel slightly tiring.',
              difficultyTags: ['fatigue', 'sleep'],
            },
          ],
        });
      },

      setWearableProvider: (provider) => {
        const readings = generateSimulatedWearableWeek(
          provider,
          new Date(),
          'balanced'
        );
        set({ wearableProvider: provider, wearableReadings: readings });
      },

      syncWearableSimulated: (preset = 'balanced') => {
        const state = get();
        const readings = generateSimulatedWearableWeek(
          state.wearableProvider,
          new Date(),
          preset
        );
        set({ wearableReadings: readings });
        return readings;
      },

      upsertTodayRecoveryCheckIn: (patch) => {
        const state = get();
        const todayKey = getLocalDateKey(new Date());
        const nowIso = new Date().toISOString();
        const existing = state.recoveryCheckIns.find(
          (r) => r.dateKey === todayKey
        );
        const base: RecoveryCheckIn = existing ?? {
          dateKey: todayKey,
          updatedAt: nowIso,
          comfortLevel: 'steady',
          milestones: DEFAULT_RECOVERY_MILESTONE_LABELS.map((label, idx) => ({
            id: `m-${idx}`,
            label,
            done: false,
          })),
          difficultyNote: '',
          difficultyTags: [],
        };
        const updated: RecoveryCheckIn = {
          ...base,
          ...(patch.comfortLevel !== undefined
            ? { comfortLevel: patch.comfortLevel }
            : {}),
          ...(patch.difficultyNote !== undefined
            ? { difficultyNote: patch.difficultyNote }
            : {}),
          ...(patch.difficultyTags !== undefined
            ? { difficultyTags: patch.difficultyTags }
            : {}),
          updatedAt: nowIso,
        };
        const others = state.recoveryCheckIns.filter(
          (r) => r.dateKey !== todayKey
        );
        set({ recoveryCheckIns: [updated, ...others].slice(0, 30) });
        return updated;
      },

      toggleRecoveryMilestone: (milestoneId) => {
        const state = get();
        const todayKey = getLocalDateKey(new Date());
        const nowIso = new Date().toISOString();
        const existing = state.recoveryCheckIns.find(
          (r) => r.dateKey === todayKey
        ) ?? {
          dateKey: todayKey,
          updatedAt: nowIso,
          comfortLevel: 'steady' as RecoveryComfortLevel,
          milestones: DEFAULT_RECOVERY_MILESTONE_LABELS.map((label, idx) => ({
            id: `m-${idx}`,
            label,
            done: false,
          })),
          difficultyNote: '',
          difficultyTags: [] as RecoveryDifficultyTag[],
        };
        let earnedBonus = false;
        const milestones = existing.milestones.map((m) => {
          if (m.id !== milestoneId) return m;
          const nextDone = !m.done;
          if (nextDone) earnedBonus = true;
          return { ...m, done: nextDone };
        });
        const updated: RecoveryCheckIn = {
          ...existing,
          milestones,
          updatedAt: nowIso,
        };
        const others = state.recoveryCheckIns.filter(
          (r) => r.dateKey !== todayKey
        );
        set({
          recoveryCheckIns: [updated, ...others].slice(0, 30),
          beans: earnedBonus ? state.beans + 5 : state.beans,
          calm: earnedBonus ? Math.min(100, state.calm + 3) : state.calm,
        });
      },

      addCustomRecoveryMilestone: (label) => {
        const trimmed = label.trim();
        if (!trimmed) return;
        const state = get();
        const todayKey = getLocalDateKey(new Date());
        const nowIso = new Date().toISOString();
        const existing = state.recoveryCheckIns.find(
          (r) => r.dateKey === todayKey
        ) ?? {
          dateKey: todayKey,
          updatedAt: nowIso,
          comfortLevel: 'steady' as RecoveryComfortLevel,
          milestones: DEFAULT_RECOVERY_MILESTONE_LABELS.map((l, idx) => ({
            id: `m-${idx}`,
            label: l,
            done: false,
          })),
          difficultyNote: '',
          difficultyTags: [] as RecoveryDifficultyTag[],
        };
        const updated: RecoveryCheckIn = {
          ...existing,
          milestones: [
            ...existing.milestones,
            {
              id: `custom-${Date.now()}`,
              label: trimmed,
              done: false,
              isCustom: true,
            },
          ],
          updatedAt: nowIso,
        };
        const others = state.recoveryCheckIns.filter(
          (r) => r.dateKey !== todayKey
        );
        set({ recoveryCheckIns: [updated, ...others].slice(0, 30) });
      },

      setRecoveryDifficulty: (note, tags) => {
        get().upsertTodayRecoveryCheckIn({
          difficultyNote: note,
          difficultyTags: tags,
        });
      },

      pushNotification: (item) => {
        const state = get();
        if (state.notifications.some((n) => n.id === item.id)) {
          return false;
        }
        set({
          notifications: [item, ...state.notifications].slice(0, 40),
        });
        dispatchBrowserNotification(item, state.notificationPrefs);
        return true;
      },

      markNotificationRead: (id) => {
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, read: true } : n
          ),
        }));
      },

      clearReadNotifications: () => {
        set((state) => ({
          notifications: state.notifications.filter((n) => !n.read),
        }));
      },

      snoozeMedicationReminder: (notifId, minutes = 15) => {
        const until = Date.now() + Math.max(1, minutes) * 60_000;
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === notifId ? { ...n, snoozedUntil: until, read: true } : n
          ),
        }));
      },

      updateNotificationPrefs: (patch) => {
        set((state) => ({
          notificationPrefs: { ...state.notificationPrefs, ...patch },
        }));
      },

      setGeminiApiKey: (key) => {
        set({ geminiApiKey: key.trim() });
      },

      attachModuleFileToSchedule: (eventId, moduleId) => {
        set((state) => ({
          taskOrders: state.taskOrders.map((o) =>
            o.eventId === eventId ? { ...o, moduleId } : o
          ),
        }));
      },

      resetFresh: () => {
        applyAmbienceAudio('off', false);
        set(createFreshDataState());
      },

      exportBackupJson: () => {
        const s = get();
        return JSON.stringify(
          {
            schema: STEEP_STORAGE_KEY,
            exportedAt: new Date().toISOString(),
            profile: s.profile,
            beans: s.beans,
            cafeStars: s.cafeStars,
            totalCupsServed: s.totalCupsServed,
            cafeLevel: s.cafeLevel,
            unlockedRecipeIds: s.unlockedRecipeIds,
            ownedDecorIds: s.ownedDecorIds,
            placedDecor: s.placedDecor,
            placedGridDecor: s.placedGridDecor,
            pdfStudyCards: s.pdfStudyCards,
            clinicalVitals: s.clinicalVitals,
            medicationLogs: s.medicationLogs,
            clinicalLanguage: 'en',
            enabledHealthTrackers: s.enabledHealthTrackers,
            cycleCheckIns: s.cycleCheckIns,
            rewardedMedLogIds: s.rewardedMedLogIds,
            visitorHearts: s.visitorHearts,
            checkIns: s.checkIns,
            gratitudeNotes: s.gratitudeNotes,
            breathingSessions: s.breathingSessions,
            studyNotes: s.studyNotes,
            readNoteIds: s.readNoteIds,
            totalNotesRead: s.totalNotesRead,
            sleepSettings: s.sleepSettings,
            sleepCheckIns: s.sleepCheckIns,
            claimedMilestones: s.claimedMilestones,
            totalBreathsCompleted: s.totalBreathsCompleted,
            shiftsCompleted: s.shiftsCompleted,
            relaxShiftsCompleted: s.relaxShiftsCompleted,
            dayNumber: s.dayNumber,
            hotel: s.hotel,
            cafePlotTier: s.cafePlotTier,
            dailyPlan: s.dailyPlan,
            pinnedNoteId: s.pinnedNoteId,
            bestShiftBeans: s.bestShiftBeans,
            lightingMode: s.lightingMode,
            dayCycleMode: s.dayCycleMode,
            calendarEvents: s.calendarEvents,
            calendarSource: s.calendarSource,
            lastSyncedAt: s.lastSyncedAt,
            pulseCalibration: s.pulseCalibration,
          },
          null,
          2
        );
      },

      importBackupJson: (raw) => {
        try {
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object') return false;

          const level = computeCafeLevel(Number(parsed.totalCupsServed) || 0);
          const unlocked = Array.isArray(parsed.unlockedRecipeIds)
            ? parsed.unlockedRecipeIds.filter((x: unknown) => typeof x === 'string')
            : getUnlockedRecipesForLevel(level).map((r) => r.id);

          const hearts = mergeVisitorHearts(parsed.visitorHearts);

          const legacyLeaves = Number.isFinite(Number(parsed.teaLeaves))
            ? Math.max(0, Number(parsed.teaLeaves))
            : 0;
          const parsedBeans = Number.isFinite(Number(parsed.beans))
            ? Math.max(0, Number(parsed.beans))
            : null;

          const current = get();
          const importedHotel = migrateHotelToV6(parsed.hotel);
          set({
            profile: {
              name:
                typeof parsed.profile?.name === 'string' && parsed.profile.name.trim()
                  ? parsed.profile.name.trim()
                  : 'Traveler',
            },
            beans:
              parsedBeans !== null
                ? parsedBeans + legacyLeaves
                : legacyLeaves > 0
                  ? legacyLeaves
                  : current.beans,
            cafeStars: importedHotel.stars,
            totalCupsServed: Math.max(0, Number(parsed.totalCupsServed) || 0),
            cafeLevel: level,
            unlockedRecipeIds: unlocked,
            ownedDecorIds: Array.isArray(parsed.ownedDecorIds)
              ? parsed.ownedDecorIds
              : current.ownedDecorIds,
            placedDecor:
              parsed.placedDecor && typeof parsed.placedDecor === 'object'
                ? parsed.placedDecor
                : {},
            placedGridDecor: Array.isArray(parsed.placedGridDecor)
              ? parsed.placedGridDecor
              : [],
            pdfStudyCards: Array.isArray(parsed.pdfStudyCards)
              ? parsed.pdfStudyCards
              : [],
            clinicalVitals: Array.isArray(parsed.clinicalVitals)
              ? parsed.clinicalVitals
              : [],
            medicationLogs: Array.isArray(parsed.medicationLogs)
              ? parsed.medicationLogs
              : [],
            clinicalLanguage: 'en',
            enabledHealthTrackers: sanitizeEnabledHealthTrackers(
              parsed.enabledHealthTrackers
            ),
            cycleCheckIns: Array.isArray(parsed.cycleCheckIns)
              ? parsed.cycleCheckIns
              : [],
            activeCareAlert: null,
            rewardedMedLogIds: Array.isArray(parsed.rewardedMedLogIds)
              ? parsed.rewardedMedLogIds.filter(
                  (id: unknown): id is string => typeof id === 'string'
                )
              : [],
            lastHealthInsight: null,
            visitorHearts: hearts,
            checkIns: Array.isArray(parsed.checkIns) ? parsed.checkIns : [],
            gratitudeNotes: Array.isArray(parsed.gratitudeNotes)
              ? parsed.gratitudeNotes
              : [],
            breathingSessions: Array.isArray(parsed.breathingSessions)
              ? parsed.breathingSessions
              : [],
            studyNotes: Array.isArray(parsed.studyNotes) ? parsed.studyNotes : [],
            readNoteIds: Array.isArray(parsed.readNoteIds) ? parsed.readNoteIds : [],
            totalNotesRead: Math.max(0, Number(parsed.totalNotesRead) || 0),
            sleepSettings: {
              ...DEFAULT_SLEEP_SETTINGS,
              ...(parsed.sleepSettings && typeof parsed.sleepSettings === 'object'
                ? parsed.sleepSettings
                : {}),
            },
            sleepCheckIns: Array.isArray(parsed.sleepCheckIns)
              ? parsed.sleepCheckIns
              : [],
            claimedMilestones: Array.isArray(parsed.claimedMilestones)
              ? parsed.claimedMilestones
              : [],
            totalBreathsCompleted: Math.max(
              0,
              Number(parsed.totalBreathsCompleted) || 0
            ),
            shiftsCompleted: Math.max(0, Number(parsed.shiftsCompleted) || 0),
            relaxShiftsCompleted: Math.max(
              0,
              Number(parsed.relaxShiftsCompleted) || 0
            ),
            dayNumber: Math.max(1, Number(parsed.dayNumber) || 1),
            hotel: importedHotel,
            cafePlotTier:
              typeof parsed.cafePlotTier === 'number' &&
              Number.isFinite(parsed.cafePlotTier)
                ? Math.max(0, Math.floor(parsed.cafePlotTier))
                : 0,
            dailyPlan:
              parsed.dailyPlan && typeof parsed.dailyPlan === 'object'
                ? parsed.dailyPlan
                : null,
            pinnedNoteId:
              typeof parsed.pinnedNoteId === 'string' ? parsed.pinnedNoteId : null,
            bestShiftBeans: Math.max(0, Number(parsed.bestShiftBeans) || 0),
            lightingMode: normalizeLightingMode(parsed.lightingMode),
            dayCycleMode: normalizeDayCycleMode(
              parsed.dayCycleMode ?? current.dayCycleMode
            ),
            calendarEvents: Array.isArray(parsed.calendarEvents)
              ? parsed.calendarEvents
              : [],
            calendarSource:
              parsed.calendarSource === 'google' ||
              parsed.calendarSource === 'ics' ||
              parsed.calendarSource === 'demo'
                ? parsed.calendarSource
                : 'none',
            lastSyncedAt:
              typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
            pulseCalibration:
              parsed.pulseCalibration &&
              typeof parsed.pulseCalibration === 'object' &&
              typeof parsed.pulseCalibration.dateKey === 'string' &&
              (parsed.pulseCalibration.value === 'lighter' ||
                parsed.pulseCalibration.value === 'spot_on' ||
                parsed.pulseCalibration.value === 'heavier')
                ? parsed.pulseCalibration
                : null,
          });
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: STEEP_STORAGE_KEY,
      version: STORE_VERSION,
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => {
        const { cycleHour: _cycleHour, ...persisted } = state;
        void _cycleHour;
        return persisted as SteepStoreState;
      },
      migrate: (persisted) =>
        migrateSteepState(persisted) as unknown as SteepStoreState,
      merge: (persisted, current) => {
        if (!persisted || typeof persisted !== 'object') return current;
        const p = persisted as Partial<SteepStoreState> & {
          quizSchemaVersion?: number;
        };
        const mergedHotel = migrateHotelState(p.hotel ?? current.hotel);
        const rawMergedKitchen =
          p.kitchen &&
          typeof p.kitchen === 'object' &&
          Array.isArray(p.kitchen.kettles)
            ? p.kitchen
            : createInitialKitchenState();
        const mergedKitchen = ensureKitchenKettlesForWing(
          rawMergedKitchen,
          mergedHotel.slotsPerFloor
        );
        const needsQuizSanitize = (p.quizSchemaVersion ?? 0) < 2;
        const mergedModuleQuestions = needsQuizSanitize
          ? sanitizeModuleQuestionsMap(p.moduleQuestions)
          : p.moduleQuestions ?? current.moduleQuestions;
        return {
          ...current,
          ...p,
          hotel: mergedHotel,
          kitchen: mergedKitchen,
          cafePlotTier:
            typeof p.cafePlotTier === 'number' &&
            Number.isFinite(p.cafePlotTier)
              ? Math.max(0, Math.floor(p.cafePlotTier))
              : current.cafePlotTier,
          cafeStars: mergedHotel.stars,
          dayCycleMode: normalizeDayCycleMode(
            p.dayCycleMode ?? current.dayCycleMode
          ),
          cycleHour: current.cycleHour,
          readRewardDates:
            p.readRewardDates && typeof p.readRewardDates === 'object'
              ? p.readRewardDates
              : {},
          clinicalLanguage: 'en',
          enabledHealthTrackers: sanitizeEnabledHealthTrackers(
            p.enabledHealthTrackers
          ),
          cycleCheckIns: Array.isArray(p.cycleCheckIns) ? p.cycleCheckIns : [],
          activeCareAlert: sanitizeCareAlert(p.activeCareAlert),
          rewardedMedLogIds: Array.isArray(p.rewardedMedLogIds)
            ? p.rewardedMedLogIds.filter(
                (id): id is string => typeof id === 'string'
              )
            : [],
          lastHealthInsight:
            typeof p.lastHealthInsight === 'string'
              ? p.lastHealthInsight
              : null,
          moduleQuestions: mergedModuleQuestions,
          quizSchemaVersion: 2,
          wearableProvider:
            p.wearableProvider === 'apple_health' ||
            p.wearableProvider === 'health_connect' ||
            p.wearableProvider === 'garmin'
              ? p.wearableProvider
              : current.wearableProvider,
          wearableReadings:
            Array.isArray(p.wearableReadings) && p.wearableReadings.length > 0
              ? p.wearableReadings
              : current.wearableReadings,
          recoveryCheckIns: Array.isArray(p.recoveryCheckIns)
            ? p.recoveryCheckIns
            : current.recoveryCheckIns,
          notifications: Array.isArray(p.notifications)
            ? p.notifications
            : current.notifications,
          notificationPrefs:
            p.notificationPrefs && typeof p.notificationPrefs === 'object'
              ? { ...DEFAULT_NOTIFICATION_PREFS, ...p.notificationPrefs }
              : current.notificationPrefs,
          geminiApiKey:
            typeof p.geminiApiKey === 'string'
              ? p.geminiApiKey
              : current.geminiApiKey,
        };
      },
    }
  )
);

function withoutModule(order: TaskOrder): TaskOrder {
  const rest = { ...order };
  delete rest.moduleId;
  return rest;
}

/** Mark an order done and move the customer seat to the next open order. */
function finishOrder(eventId: string): void {
  const state = useSteepStore.getState();
  const taskOrders = state.taskOrders.map((o) =>
    o.eventId === eventId ? { ...o, status: 'done' as const } : o
  );
  const wasCurrent = state.customerEventId === eventId;
  useSteepStore.setState({
    taskOrders,
    ...(wasCurrent
      ? {
          customerEventId: pickCustomer(taskOrders, new Date()),
          customerServed: false,
        }
      : {}),
  });
}
