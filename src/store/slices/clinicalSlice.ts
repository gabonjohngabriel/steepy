import type { StateCreator } from 'zustand';
import type { SteepStoreState } from '../types';
import type { ClinicalVitalLog, CycleCheckIn, MedicationLog, RecoveryCheckIn, RecoveryComfortLevel, RecoveryDifficultyTag } from '@/features/clinical/types';
import type { CafeFlowState } from '@/features/cafe/engine';
import { createInitialCafeFlowState, spawnGuestAtBottom } from '@/features/cafe/engine';
import { createInitialKitchenState, ensureKitchenKettlesForWing } from '@/features/kitchen/engine';
import { computeBurnoutSnapshot, countDeadlinesSoon, reconcileOrders } from '@/features/wellness/engine';
import { computeCalmTarget } from '@/shared/utils/calm';
import {
  CHECKIN_REWARD_BEANS,
  DEFAULT_RECOVERY_MILESTONE_LABELS,
  MED_REWARD_CALM,
  VITAL_REWARD_CALM,
  buildJudgeDemoData,
  evaluateCriticalCareAlert,
  generateSimulatedWearableWeek,
  getApothecaryCheckInInsight,
} from '@/features/clinical/engine';
import { getLocalDateKey, makeId, pickCustomer } from '../constants';

export const createClinicalSlice: StateCreator<
  SteepStoreState,
  [],
  [],
  Partial<SteepStoreState>
> = (set, get) => ({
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
});
