import type { CafeFlowState } from '@/features/cafe/engine';
import { getActiveSeatIndices } from '@/features/decor/engine';
import { migrateHotelState } from '@/features/hotel/engine';
import { createInitialKitchenState, ensureKitchenKettlesForWing } from '@/features/kitchen/engine';
import type { KitchenState } from '@/features/kitchen/types';
import { DEFAULT_NOTIFICATION_PREFS } from '@/features/hud/engine';
import {
  normalizeAmbienceVolume,
  normalizeDayCycleMode,
  normalizeMusicVolume,
  normalizeSfxVolume,
  sanitizeCareAlert,
  sanitizeEnabledHealthTrackers,
  sanitizeModuleQuestionsMap,
  sanitizeOwnedSeatingCounts,
  sanitizePlacedSeatingEntries,
} from '../constants';
import type { SteepStoreState } from '../types';

export function reconcileCafeAndKitchenForSeats(
  cafeFlow: CafeFlowState,
  kitchen: KitchenState,
  activeSeatIndices: readonly number[]
): { cafeFlow: CafeFlowState; kitchen: KitchenState } {
  const activeSeatSet = new Set(activeSeatIndices);

  const rawDirty = Array.isArray(kitchen.dirtyTables) ? kitchen.dirtyTables : [];
  const seenDirty = new Set<number>();
  const reconciledDirty = rawDirty.filter((entry) => {
    if (
      !entry ||
      typeof entry.tableIndex !== 'number' ||
      !activeSeatSet.has(entry.tableIndex) ||
      seenDirty.has(entry.tableIndex)
    ) {
      return false;
    }
    seenDirty.add(entry.tableIndex);
    return true;
  });

  const nextKitchen =
    reconciledDirty.length === rawDirty.length
      ? kitchen
      : { ...kitchen, dirtyTables: reconciledDirty };

  const rawGuests = Array.isArray(cafeFlow.guests) ? cafeFlow.guests : [];
  const claimedSeats = new Set<number>();
  const keepIndices = new Set<number>();

  // Pass 1: keep guests already sitting at unique active seats.
  for (let i = 0; i < rawGuests.length; i += 1) {
    const guest = rawGuests[i];
    if (
      guest &&
      typeof guest.tableIndex === 'number' &&
      activeSeatSet.has(guest.tableIndex) &&
      !claimedSeats.has(guest.tableIndex)
    ) {
      claimedSeats.add(guest.tableIndex);
      keepIndices.add(i);
    }
  }

  // Pass 2: remap orphaned/duplicate guests to free non-dirty active seats, else prune cleanly.
  let guestsChanged = false;
  const reconciledGuests: CafeFlowState['guests'] = [];
  for (let i = 0; i < rawGuests.length; i += 1) {
    const guest = rawGuests[i];
    if (!guest || typeof guest !== 'object') {
      guestsChanged = true;
      continue;
    }
    if (keepIndices.has(i)) {
      reconciledGuests.push(guest);
      continue;
    }
    guestsChanged = true;
    const freeSeat = activeSeatIndices.find(
      (idx) => !claimedSeats.has(idx) && !seenDirty.has(idx)
    );
    if (freeSeat !== undefined) {
      claimedSeats.add(freeSeat);
      reconciledGuests.push({ ...guest, tableIndex: freeSeat });
    }
  }

  const nextCafeFlow =
    !guestsChanged && Array.isArray(cafeFlow.guests)
      ? cafeFlow
      : { ...cafeFlow, guests: reconciledGuests };

  return { cafeFlow: nextCafeFlow, kitchen: nextKitchen };
}

export function mergeSteepState(
  persisted: unknown,
  current: SteepStoreState
): SteepStoreState {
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
        const mergedOwnedSeatingCounts = sanitizeOwnedSeatingCounts(
          p.ownedSeatingCounts,
          current.ownedSeatingCounts
        );
        const mergedPlacedGridDecor = sanitizePlacedSeatingEntries(
          Array.isArray(p.placedGridDecor)
            ? p.placedGridDecor
            : current.placedGridDecor
        );
        const mergedCafeFlow =
          p.cafeFlow && typeof p.cafeFlow === 'object'
            ? p.cafeFlow
            : current.cafeFlow;
        const { cafeFlow: reconciledCafeFlow, kitchen: reconciledKitchen } =
          reconcileCafeAndKitchenForSeats(
            mergedCafeFlow,
            mergedKitchen,
            getActiveSeatIndices(mergedPlacedGridDecor)
          );
        return {
          ...current,
          ...p,
          hotel: mergedHotel,
          kitchen: reconciledKitchen,
          cafeFlow: reconciledCafeFlow,
          ownedSeatingCounts: mergedOwnedSeatingCounts,
          placedGridDecor: mergedPlacedGridDecor,
          cafePlotTier:
            typeof p.cafePlotTier === 'number' &&
            Number.isFinite(p.cafePlotTier)
              ? Math.max(0, Math.floor(p.cafePlotTier))
              : current.cafePlotTier,
          cafeStars: mergedHotel.stars,
          dayCycleMode: normalizeDayCycleMode(
            p.dayCycleMode ?? current.dayCycleMode
          ),
          sfxVolume: normalizeSfxVolume(
            p.sfxVolume ?? current.sfxVolume
          ),
          ambienceVolume: normalizeAmbienceVolume(
            p.ambienceVolume ?? current.ambienceVolume
          ),
          musicEnabled:
            typeof p.musicEnabled === 'boolean'
              ? p.musicEnabled
              : current.musicEnabled,
          musicVolume: normalizeMusicVolume(
            p.musicVolume ?? current.musicVolume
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
}
