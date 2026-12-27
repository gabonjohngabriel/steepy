import type { AnchorSlotId, DecorItemId, PlacedGridDecor } from '@/features/decor/types';
import { migrateAllLegacyDecorToGrid } from '@/features/decor/engine';
import type { SleepSettings } from '@/features/wellness/types';
import type { NoteQuizQuestion } from '@/features/study/types';
import { migrateHotelState } from '@/features/hotel/engine';
import { ensureKitchenKettlesForWing, createInitialKitchenState } from '@/features/kitchen/engine';
import {
  STARTING_BEANS,
  mergeVisitorHearts,
  normalizeDayCycleMode,
  normalizeLightingMode,
  sanitizeCareAlert,
  sanitizeEnabledHealthTrackers,
  sanitizeModuleQuestionsMap,
} from '../constants';
import { DEFAULT_SLEEP_SETTINGS } from '@/features/wellness/engine';
import { DEFAULT_NOTIFICATION_PREFS } from '@/features/hud/engine';
import { createInitialCafeFlowState } from '@/features/cafe/engine';
import { getInitialCycleHour } from '@/shared/utils/dayNightCycle';
import type { HotelState } from '@/features/hotel/types';
import type { KitchenState } from '@/features/kitchen/types';
import type { ClinicalLanguage } from '@/features/clinical/types';
import type { NotificationPreferences } from '@/features/hud/types';
import { createFreshDataState } from './initialState';

export function migrateHotelToV6(rawHotel: unknown): HotelState {
  return migrateHotelState(rawHotel);
}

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
