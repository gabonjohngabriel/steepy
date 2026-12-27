import type {
  AnchorSlotId,
  DecorItemId,
  PlacedGridDecor,
  SeatingDecorItemId,
} from '@/features/decor/types';
import {
  DEFAULT_TABLE_FINISH_ID,
  INDOOR_LOBBY_SEAT_INDEX,
  MAX_CUSTOMER_SEATS,
  TERRACE_GRID_CONFIG,
  getActiveSeatIndices,
  getDecorById,
  getFootprintSpan,
  gridCellToWorld,
  isSeatingDecorId,
  migrateAllLegacyDecorToGrid,
  validateGridPlacement,
} from '@/features/decor/engine';
import { getLegacyCafeTablePositions } from '@/features/world3d/engine';
import type { SleepSettings } from '@/features/wellness/types';
import type { NoteQuizQuestion } from '@/features/study/types';
import { migrateHotelState } from '@/features/hotel/engine';
import { ensureKitchenKettlesForWing, createInitialKitchenState } from '@/features/kitchen/engine';
import {
  STARTING_BEANS,
  mergeVisitorHearts,
  normalizeAmbienceVolume,
  normalizeDayCycleMode,
  normalizeLightingMode,
  normalizeMusicVolume,
  normalizeSfxVolume,
  sanitizeCareAlert,
  sanitizeEnabledHealthTrackers,
  sanitizeModuleQuestionsMap,
  sanitizeOwnedSeatingCounts,
  sanitizePlacedSeatingEntries,
} from '../constants';
import { DEFAULT_SLEEP_SETTINGS } from '@/features/wellness/engine';
import { DEFAULT_NOTIFICATION_PREFS } from '@/features/hud/engine';
import { createInitialCafeFlowState, type CafeFlowState } from '@/features/cafe/engine';
import { getInitialCycleHour } from '@/shared/utils/dayNightCycle';
import type { HotelState } from '@/features/hotel/types';
import type { KitchenState } from '@/features/kitchen/types';
import type { ClinicalLanguage } from '@/features/clinical/types';
import type { NotificationPreferences } from '@/features/hud/types';
import { createFreshDataState } from './initialState';
import { reconcileCafeAndKitchenForSeats } from './merge';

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

  const isPreV10 =
    !raw.ownedSeatingCounts || typeof raw.ownedSeatingCounts !== 'object';

  let migratedOwnedSeatingCounts: Partial<Record<SeatingDecorItemId, number>>;
  let finalGridDecor: PlacedGridDecor[];
  let finalPlacedDecor: Partial<Record<AnchorSlotId, DecorItemId>> = {};

  if (isPreV10) {
    const oldMinX = cafePlotTier === 0 ? -5.6 : -(5.6 + cafePlotTier * 1.6);
    const colShift = Math.round(
      (oldMinX - TERRACE_GRID_CONFIG.minX) / TERRACE_GRID_CONFIG.cellSize
    );

    const shiftedNonSeating: PlacedGridDecor[] = [];
    for (const entry of existingGridDecor) {
      if (!entry || typeof entry !== 'object') continue;
      if (
        typeof entry.decorId !== 'string' ||
        !Number.isFinite(entry.col) ||
        !Number.isFinite(entry.row)
      ) {
        continue;
      }
      if (isSeatingDecorId(entry.decorId)) continue;
      const item = getDecorById(entry.decorId);
      const { spanCols, spanRows } = item
        ? getFootprintSpan(item.gridSize, entry.rotation, entry.rotationDeg)
        : { spanCols: 1, spanRows: 1 };
      const maxCol = Math.max(0, TERRACE_GRID_CONFIG.cols - spanCols);
      const maxRow = Math.max(0, TERRACE_GRID_CONFIG.rows - spanRows);
      const nextEntry: PlacedGridDecor = {
        ...entry,
        col: Math.max(0, Math.min(maxCol, entry.col + colShift)),
        row: Math.max(0, Math.min(maxRow, entry.row)),
      };
      if (nextEntry.rotationDeg !== undefined && !Number.isFinite(nextEntry.rotationDeg)) {
        delete nextEntry.rotationDeg;
      }
      shiftedNonSeating.push(nextEntry);
    }

    const legacyTables = getLegacyCafeTablePositions(
      cafePlotTier,
      mergedHotel.slotsPerFloor
    );
    const legacyOutdoor = legacyTables
      .map((pos, idx) => ({ pos, idx }))
      .filter((t) => t.idx !== INDOOR_LOBBY_SEAT_INDEX)
      .slice(0, MAX_CUSTOMER_SEATS - 1);

    const nextGridDecor: PlacedGridDecor[] = [...shiftedNonSeating];
    const migratedTableBySeatIndex = new Map<number, PlacedGridDecor>();
    const { cols, rows } = TERRACE_GRID_CONFIG;
    const bistroItem = getDecorById('seating_bistro');
    const bistroGridSize = bistroItem?.gridSize ?? { cols: 2, rows: 2 };

    for (const { pos, idx } of legacyOutdoor) {
      const [tx, , tz] = pos;
      let bestCol = -1;
      let bestRow = -1;
      let bestDistSq = Infinity;

      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const check = validateGridPlacement(
            'seating_bistro',
            { col, row },
            0,
            nextGridDecor
          );
          if (!check.ok) continue;
          const [wx, wz] = gridCellToWorld(col, row, bistroGridSize, 0, 0);
          const dx = wx - tx;
          const dz = wz - tz;
          const distSq = dx * dx + dz * dz;
          if (distSq < bestDistSq - 1e-9) {
            bestDistSq = distSq;
            bestCol = col;
            bestRow = row;
          }
        }
      }

      if (bestCol >= 0) {
        const tableEntry: PlacedGridDecor = {
          id: `migrated_table_${idx}`,
          decorId: 'seating_bistro',
          col: bestCol,
          row: bestRow,
          rotation: 0,
          rotationDeg: 0,
          finishId: DEFAULT_TABLE_FINISH_ID,
          seatIndex: idx,
        };
        nextGridDecor.push(tableEntry);
        migratedTableBySeatIndex.set(idx, tableEntry);
      }
    }

    migratedOwnedSeatingCounts = {
      seating_bistro: Math.min(legacyOutdoor.length, MAX_CUSTOMER_SEATS - 1),
    };

    const nonTabletopRawPlaced: Partial<Record<AnchorSlotId, DecorItemId | null>> = {};
    for (const [anchorKey, decorId] of Object.entries(rawPlacedDecor)) {
      if (!decorId) continue;
      if (anchorKey === 'reading_nook') {
        const target = migratedTableBySeatIndex.get(0);
        if (target) {
          finalPlacedDecor[`cafe_table_top_${target.id}` as AnchorSlotId] = decorId;
        }
        continue;
      }
      if (anchorKey === 'table_center') {
        const target = migratedTableBySeatIndex.get(2);
        if (target) {
          finalPlacedDecor[`cafe_table_top_${target.id}` as AnchorSlotId] = decorId;
        }
        continue;
      }
      const match = /^cafe_table_top_(\d+)$/.exec(anchorKey);
      if (match) {
        const target = migratedTableBySeatIndex.get(Number(match[1]));
        if (target) {
          finalPlacedDecor[`cafe_table_top_${target.id}` as AnchorSlotId] = decorId;
        }
        continue;
      }
      if (anchorKey === 'lobby_table' || anchorKey === 'counter_corner') {
        finalPlacedDecor[anchorKey as AnchorSlotId] = decorId;
        continue;
      }
      nonTabletopRawPlaced[anchorKey as AnchorSlotId] = decorId;
    }

    finalGridDecor = migrateAllLegacyDecorToGrid(
      nonTabletopRawPlaced,
      nextGridDecor
    );
  } else {
    migratedOwnedSeatingCounts = sanitizeOwnedSeatingCounts(
      raw.ownedSeatingCounts,
      {}
    );
    finalGridDecor = sanitizePlacedSeatingEntries(existingGridDecor);

    const preservedPlaced: Partial<Record<AnchorSlotId, DecorItemId>> = {};
    for (const [anchorKey, decorId] of Object.entries(rawPlacedDecor)) {
      if (!decorId) continue;
      const item = getDecorById(decorId);
      if (
        anchorKey.startsWith('cafe_table_top_') ||
        anchorKey === 'lobby_table' ||
        anchorKey === 'counter_corner' ||
        item?.category === 'hanging'
      ) {
        preservedPlaced[anchorKey as AnchorSlotId] = decorId;
      }
    }
    finalPlacedDecor = preservedPlaced;
  }

  const rawCafeFlow =
    raw.cafeFlow && typeof raw.cafeFlow === 'object'
      ? (raw.cafeFlow as CafeFlowState)
      : createInitialCafeFlowState('idle', unlockedRecipeIds, dayNumber);
  const { cafeFlow: reconciledCafeFlow, kitchen: reconciledKitchen } =
    reconcileCafeAndKitchenForSeats(
      rawCafeFlow,
      kitchen,
      getActiveSeatIndices(finalGridDecor)
    );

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
    sfxVolume: normalizeSfxVolume(raw.sfxVolume),
    ambienceVolume: normalizeAmbienceVolume(raw.ambienceVolume),
    musicEnabled:
      typeof raw.musicEnabled === 'boolean' ? raw.musicEnabled : true,
    musicVolume: normalizeMusicVolume(raw.musicVolume),
    cycleHour: getInitialCycleHour(),
    hotel: mergedHotel,
    kitchen: reconciledKitchen,
    cafePlotTier,
    readRewardDates,
    moduleQuestions: migratedModuleQuestions,
    quizSchemaVersion: 2,
    cafeStars: mergedHotel.stars,
    cafeFlow: reconciledCafeFlow,
    pdfStudyCards: Array.isArray(raw.pdfStudyCards) ? raw.pdfStudyCards : [],
    ownedSeatingCounts: migratedOwnedSeatingCounts,
    placedDecor: finalPlacedDecor,
    placedGridDecor: finalGridDecor,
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
