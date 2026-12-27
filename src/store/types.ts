import type {
  AnchorSlotId,
  DecorItemId,
  GridRotation,
  PlacedGridDecor,
  SeatingDecorItemId,
  TableFinishId,
} from '@/features/decor/types';
import type { BrewResult, CarryingCupState, DrinkModifierId, ShiftSummary } from '@/features/cafe/types';
import type { CafeFlowState, GuestRewardTier, OrderQuizResult } from '@/features/cafe/engine';
import type {
  BreathingSession,
  CalendarEvent,
  CalendarSource,
  CareHabitId,
  CheckInSlot,
  DailyCheckIn,
  DailyPlanState,
  DailySleepHoursBucket,
  GratitudeNote,
  MoodWeather,
  PulseCalibration,
  SleepCheckIn,
  SleepQuality,
  SleepSettings,
  TaskOrder,
  TaskType,
  WellnessMilestoneId,
} from '@/features/wellness/types';
import type { DayCycleMode, DrinkBaseId, LightingMode, PlayerProfile, VisitorId } from '@/shared/types';
import type {
  FocusSipState,
  ModuleMeta,
  NoteQuizQuestion,
  PdfStudyCard,
  StudyNote,
  StudyNoteCategory,
  StudyQaCard,
} from '@/features/study/types';
import type { QuizBackend, QuizStat } from '@/features/study/engine';
import type {
  BuildableHotelRoomType,
  HotelColorTheme,
  HotelStaffId,
  HotelStaffMember,
  HotelStaffRole,
  HotelState,
} from '@/features/hotel/types';
import type {
  KettleInteractionResult,
  KitchenActionResult,
} from '@/features/kitchen/engine';
import type { KitchenServeOutcome, KitchenState } from '@/features/kitchen/types';
import type {
  CareAlertState,
  ClinicalLanguage,
  ClinicalVitalLog,
  CycleCheckIn,
  HealthTrackerId,
  MedicationLog,
  RecoveryCheckIn,
  RecoveryComfortLevel,
  RecoveryDifficultyTag,
  WearableDailyReading,
  WearableProviderId,
} from '@/features/clinical/types';
import type { WearableSimPreset } from '@/features/clinical/engine';
import type {
  AppNotificationItem,
  NotificationPreferences,
} from '@/features/hud/types';
import type { AmbienceMode } from '@/shared/utils/sound';
import type { RewardKind } from '@/shared/utils/calm';

export interface FocusLogEntry {
  eventId: string;
  minutes: number;
  rating?: 1 | 2 | 3 | 4 | 5;
  at: string;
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
  ownedSeatingCounts: Partial<Record<SeatingDecorItemId, number>>;
  placedDecor: Partial<Record<AnchorSlotId, DecorItemId>>;
  visitorHearts: Record<VisitorId, number>;
  checkIns: DailyCheckIn[];
  gratitudeNotes: GratitudeNote[];
  breathingSessions: BreathingSession[];
  lightingMode: LightingMode;
  dayCycleMode: DayCycleMode;
  cycleHour: number;
  soundEnabled: boolean;
  sfxVolume: number;
  ambienceVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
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
  moduleQuizMeta: Record<
    string,
    { backend: QuizBackend; error?: string; updatedAt: string }
  >;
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
  ) => Promise<{
    count: number;
    textless: boolean;
    backend?: QuizBackend;
    error?: string;
  }>;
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
  setSfxVolume: (volume: number) => void;
  setAmbienceVolume: (volume: number) => void;
  toggleMusic: () => void;
  setMusicVolume: (volume: number) => void;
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
  buySeating: (decorId: SeatingDecorItemId) => {
    ok: boolean;
    ownedCount: number;
    totalOwnedSeats: number;
    reason?: string;
  };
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
  moveGridDecor: (
    id: string,
    col: number,
    row: number,
    rotation: GridRotation,
    rotationDeg?: number
  ) => { ok: boolean; entry?: PlacedGridDecor; reason?: string };
  setGridDecorFinish: (id: string, finishId: TableFinishId) => boolean;
  removeGridDecor: (id: string) => { ok: boolean; reason?: string };
  clearGridDecor: () => { removedCount: number; keptOccupiedCount: number };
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
