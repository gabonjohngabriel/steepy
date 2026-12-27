import { migrateHotelState } from '@/features/hotel/engine';
import { createInitialKitchenState, ensureKitchenKettlesForWing } from '@/features/kitchen/engine';
import { DEFAULT_NOTIFICATION_PREFS } from '@/features/hud/engine';
import {
  normalizeDayCycleMode,
  sanitizeCareAlert,
  sanitizeEnabledHealthTrackers,
  sanitizeModuleQuestionsMap,
} from '../constants';
import type { SteepStoreState } from '../types';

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
}
