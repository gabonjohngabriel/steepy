import type {
  AnchorSlotId,
  DecorItemId,
  SeatingDecorItemId,
} from '@/features/decor/types';
import { createStarterOutdoorTables } from '@/features/decor/engine';
import type { CarryingCupState, ShiftSummary } from '@/features/cafe/types';
import { createInitialCafeFlowState, getUnlockedRecipesForLevel } from '@/features/cafe/engine';
import type {
  BreathingSession,
  CalendarEvent,
  CalendarSource,
  DailyCheckIn,
  DailyPlanState,
  GratitudeNote,
  PulseCalibration,
  SleepCheckIn,
  SleepSettings,
  TaskOrder,
  TaskType,
  WellnessMilestoneId,
} from '@/features/wellness/types';
import { DEFAULT_SLEEP_SETTINGS } from '@/features/wellness/engine';
import type { DayCycleMode, LightingMode, PlayerProfile } from '@/shared/types';
import { getInitialCycleHour } from '@/shared/utils/dayNightCycle';
import type { FocusSipState, ModuleMeta, NoteQuizQuestion, PdfStudyCard, StudyNote } from '@/features/study/types';
import type { QuizBackend, QuizStat } from '@/features/study/engine';
import { createInitialHotelState } from '@/features/hotel/engine';
import { createInitialKitchenState } from '@/features/kitchen/engine';
import type {
  CareAlertState,
  ClinicalLanguage,
  ClinicalVitalLog,
  CycleCheckIn,
  HealthTrackerId,
  MedicationLog,
  RecoveryCheckIn,
  WearableDailyReading,
  WearableProviderId,
} from '@/features/clinical/types';
import { DEFAULT_ENABLED_HEALTH_TRACKERS, generateSimulatedWearableWeek } from '@/features/clinical/engine';
import type { AppNotificationItem, NotificationPreferences } from '@/features/hud/types';
import { DEFAULT_NOTIFICATION_PREFS } from '@/features/hud/engine';
import {
  DEFAULT_AMBIENCE_VOLUME,
  DEFAULT_SFX_VOLUME,
  type AmbienceMode,
} from '@/shared/utils/sound';
import { DEFAULT_MUSIC_VOLUME } from '@/shared/utils/music';
import { DEFAULT_HEARTS, STARTING_BEANS } from '../constants';
import type { FocusLogEntry } from '../types';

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
    moduleQuizMeta: {} as Record<
      string,
      { backend: QuizBackend; error?: string; updatedAt: string }
    >,
    quizStats: {} as Record<string, QuizStat>,
    quizSchemaVersion: 2,

    // v7 PDF Study Cards, Grid Build Mode, Clinical PGD & Order Quiz slices
    pdfStudyCards: [] as PdfStudyCard[],
    ownedSeatingCounts: { seating_bistro: 2 } as Partial<
      Record<SeatingDecorItemId, number>
    >,
    placedGridDecor: createStarterOutdoorTables(),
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

export function createFreshDataState() {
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
    sfxVolume: DEFAULT_SFX_VOLUME,
    ambienceVolume: DEFAULT_AMBIENCE_VOLUME,
    musicEnabled: true,
    musicVolume: DEFAULT_MUSIC_VOLUME,
    hasStarted: false,
    activeOrderId: null as string | null,
    calendarEvents: [] as CalendarEvent[],
    calendarSource: 'none' as CalendarSource,
    lastSyncedAt: null as string | null,
    pulseCalibration: null as { dateKey: string; value: PulseCalibration } | null,
    ...v6Slices,
  };
}
