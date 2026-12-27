import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  BREATHING_REWARD_BEANS,
  CHECKIN_DAILY_REWARD,
  GRATITUDE_REWARD_BEANS,
  LEGACY_V2_STORAGE_KEY,
  LEGACY_V3_STORAGE_KEY,
  LEGACY_V4_STORAGE_KEY,
  LEGACY_V5_STORAGE_KEY,
  MAX_SIP_MINUTES,
  MIN_SIP_MINUTES,
  NOTE_READ_BEANS,
  NOTE_READ_CALM_BOOST,
  STARTING_BEANS,
  STEEP_STORAGE_KEY,
  STORE_VERSION,
  getActiveHealthDaysCount,
  getActiveLoggedDaysCount,
  getDefaultCheckInSlot,
  getLocalDateKey,
  safeStorage,
} from './constants';
import {
  createFreshDataState,
  createV5Slices,
  mergeSteepState,
  migrateSteepState,
} from './persistence';
import {
  createCafeSlice,
  createClinicalSlice,
  createHotelSlice,
  createKitchenSlice,
  createScheduleSlice,
  createStudySlice,
  createUiSlice,
  createWellnessSlice,
} from './slices';
import type {
  CompleteMorningRitualInput,
  FocusLogEntry,
  ManualAddTaskInput,
  RecordQuizResultInput,
  SaveCheckInInput,
  SaveCheckInResult,
  ServeActiveGuestResult,
  SteepStoreState,
} from './types';

export {
  STEEP_STORAGE_KEY,
  LEGACY_V5_STORAGE_KEY,
  LEGACY_V4_STORAGE_KEY,
  LEGACY_V3_STORAGE_KEY,
  LEGACY_V2_STORAGE_KEY,
  STORE_VERSION,
  STARTING_BEANS,
  MIN_SIP_MINUTES,
  MAX_SIP_MINUTES,
  CHECKIN_DAILY_REWARD,
  BREATHING_REWARD_BEANS,
  GRATITUDE_REWARD_BEANS,
  NOTE_READ_BEANS,
  NOTE_READ_CALM_BOOST,
  getLocalDateKey,
  getDefaultCheckInSlot,
  getActiveLoggedDaysCount,
  getActiveHealthDaysCount,
  createV5Slices,
  migrateSteepState,
  type FocusLogEntry,
  type SaveCheckInInput,
  type SaveCheckInResult,
  type ServeActiveGuestResult,
  type CompleteMorningRitualInput,
  type ManualAddTaskInput,
  type RecordQuizResultInput,
  type SteepStoreState,
};

export const useSteepStore = create<SteepStoreState>()(
  persist(
    (set, get, api) =>
      ({
        ...createFreshDataState(),
        ...createWellnessSlice(set, get, api),
        ...createScheduleSlice(set, get, api),
        ...createStudySlice(set, get, api),
        ...createCafeSlice(set, get, api),
        ...createKitchenSlice(set, get, api),
        ...createHotelSlice(set, get, api),
        ...createClinicalSlice(set, get, api),
        ...createUiSlice(set, get, api),
      }) as SteepStoreState,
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
      merge: mergeSteepState,
    }
  )
);
