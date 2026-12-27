import type { StateCreator } from 'zustand';
import type { SteepStoreState } from '../types';
import {
  setAmbienceMode as applyAmbienceAudio,
  syncAudioSettings,
} from '@/shared/utils/sound';
import { unlockBackgroundMusic } from '@/shared/utils/music';
import { dispatchBrowserNotification } from '@/features/hud/engine';
import {
  STEEP_STORAGE_KEY,
  mergeVisitorHearts,
  normalizeAmbienceVolume,
  normalizeDayCycleMode,
  normalizeLightingMode,
  normalizeMusicVolume,
  normalizeSfxVolume,
  sanitizeEnabledHealthTrackers,
  sanitizeOwnedSeatingCounts,
  sanitizePlacedSeatingEntries,
} from '../constants';
import { createFreshDataState } from '../persistence/initialState';
import { migrateHotelToV6 } from '../persistence/migrations';
import { computeCafeLevel, getUnlockedRecipesForLevel } from '@/features/cafe/engine';
import { DEFAULT_SLEEP_SETTINGS } from '@/features/wellness/engine';

export const createUiSlice: StateCreator<
  SteepStoreState,
  [],
  [],
  Partial<SteepStoreState>
> = (set, get) => ({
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
          syncAudioSettings({
            soundEnabled: next,
            sfxVolume: state.sfxVolume,
            ambienceVolume: state.ambienceVolume,
            ambienceMode: state.ambienceMode,
          });
          applyAmbienceAudio(state.ambienceMode, next);
          return { soundEnabled: next };
        }),

      setSfxVolume: (volume) =>
        set(() => {
          const next = normalizeSfxVolume(volume);
          syncAudioSettings({ sfxVolume: next });
          return { sfxVolume: next };
        }),

      setAmbienceVolume: (volume) =>
        set(() => {
          const next = normalizeAmbienceVolume(volume);
          syncAudioSettings({ ambienceVolume: next });
          return { ambienceVolume: next };
        }),

      toggleMusic: () =>
        set((state) => {
          const next = !state.musicEnabled;
          if (next) unlockBackgroundMusic();
          return { musicEnabled: next };
        }),

      setMusicVolume: (volume) =>
        set({ musicVolume: normalizeMusicVolume(volume) }),

      setActiveOrderId: (orderId) => set({ activeOrderId: orderId }),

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

      resetFresh: () => {
        applyAmbienceAudio('off', false);
        const fresh = createFreshDataState();
        syncAudioSettings({
          soundEnabled: fresh.soundEnabled,
          sfxVolume: fresh.sfxVolume,
          ambienceVolume: fresh.ambienceVolume,
          ambienceMode: fresh.ambienceMode,
        });
        set(fresh);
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
            ownedSeatingCounts: s.ownedSeatingCounts,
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
            soundEnabled: s.soundEnabled,
            sfxVolume: s.sfxVolume,
            ambienceVolume: s.ambienceVolume,
            musicEnabled: s.musicEnabled,
            musicVolume: s.musicVolume,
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
            ownedSeatingCounts: sanitizeOwnedSeatingCounts(
              parsed.ownedSeatingCounts,
              current.ownedSeatingCounts
            ),
            placedDecor:
              parsed.placedDecor && typeof parsed.placedDecor === 'object'
                ? parsed.placedDecor
                : {},
            placedGridDecor: Array.isArray(parsed.placedGridDecor)
              ? sanitizePlacedSeatingEntries(parsed.placedGridDecor)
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
            soundEnabled:
              typeof parsed.soundEnabled === 'boolean'
                ? parsed.soundEnabled
                : current.soundEnabled,
            sfxVolume: normalizeSfxVolume(
              parsed.sfxVolume ?? current.sfxVolume
            ),
            ambienceVolume: normalizeAmbienceVolume(
              parsed.ambienceVolume ?? current.ambienceVolume
            ),
            musicEnabled:
              typeof parsed.musicEnabled === 'boolean'
                ? parsed.musicEnabled
                : current.musicEnabled,
            musicVolume: normalizeMusicVolume(
              parsed.musicVolume ?? current.musicVolume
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
});
