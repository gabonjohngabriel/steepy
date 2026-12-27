import type { StateCreator } from 'zustand';
import type { SteepStoreState } from '../types';
import type { BreathingSession, DailyCheckIn, DailyPlanState, GratitudeNote, MoodWeather, SleepCheckIn, TaskOrder } from '@/features/wellness/types';
import { computeReward } from '@/shared/utils/calm';
import { SLEEP_CHECKIN_BEANS, SLEEP_CHECKIN_CALM_DELTA, computeBurnoutSnapshot, evaluateMilestones } from '@/features/wellness/engine';
import { computeHotelBuffs, computeMorningHotelBonus } from '@/features/hotel/engine';
import {
  BREATHING_REWARD_BEANS,
  CHECKIN_DAILY_REWARD,
  GRATITUDE_REWARD_BEANS,
  getDefaultCheckInSlot,
  getLocalDateKey,
  makeId,
} from '../constants';

export const createWellnessSlice: StateCreator<
  SteepStoreState,
  [],
  [],
  Partial<SteepStoreState>
> = (set, get) => ({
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
});
