import type { StateCreator } from 'zustand';
import type { SteepStoreState } from '../types';
import type { TaskOrder } from '@/features/wellness/types';
import { computeBurnoutSnapshot, countDeadlinesSoon, generateFinalsWeekDemoSchedule, needsModule, reconcileOrders } from '@/features/wellness/engine';
import { buildJudgeDemoData } from '@/features/clinical/engine';
import { SAMPLE_SLEEP_HISTORY, SAMPLE_STUDY_NOTES } from '@/features/study/engine';
import { createInitialKitchenState } from '@/features/kitchen/engine';
import { createFreshDataState } from '../persistence/initialState';
import { computeCalmTarget, computeReward, driftCalm } from '@/shared/utils/calm';
import { buildFinishOrderPatch, makeId, pickCustomer, withoutModule } from '../constants';

export const createScheduleSlice: StateCreator<
  SteepStoreState,
  [],
  [],
  Partial<SteepStoreState>
> = (set, get) => ({
      manualAddTask: (input) => {
        const cleanTitle = input.title.trim();
        if (!cleanTitle) return null;
        const order: TaskOrder = {
          eventId: makeId('task'),
          type: input.type,
          title: cleanTitle,
          due: input.dueIso,
          linkedNoteId: input.linkedNoteId || undefined,
          status: 'open',
          typeOverridden: true,
        };
        set((state) => ({
          taskOrders: [order, ...state.taskOrders],
          customerEventId: state.customerEventId ?? order.eventId,
        }));
        get().refreshCalm();
        return order;
      },

      updateTaskOrder: (eventId, patch) => {
        set((state) => ({
          taskOrders: state.taskOrders.map((o) =>
            o.eventId === eventId
              ? {
                  ...o,
                  ...patch,
                  title:
                    patch.title !== undefined
                      ? patch.title.trim() || o.title
                      : o.title,
                  typeOverridden:
                    patch.type !== undefined ? true : o.typeOverridden,
                }
              : o
          ),
        }));
        get().refreshCalm();
      },

      deleteTaskOrder: (eventId) => {
        set((state) => {
          const nextOrders = state.taskOrders.filter((o) => o.eventId !== eventId);
          return {
            taskOrders: nextOrders,
            customerEventId:
              state.customerEventId === eventId
                ? pickCustomer(nextOrders, new Date())
                : state.customerEventId,
          };
        });
        get().refreshCalm();
      },


      setCalendarSync: (events, source) => {
        const now = new Date();
        const state = get();
        const taskOrders = reconcileOrders(
          state.taskOrders,
          events,
          state.typeOverrides,
          now
        );
        const current = taskOrders.find(
          (o) => o.eventId === state.customerEventId && o.status === 'open'
        );
        set({
          calendarEvents: events,
          calendarSource: source,
          lastSyncedAt: now.toISOString(),
          taskOrders,
          customerEventId: current ? current.eventId : pickCustomer(taskOrders, now),
          customerServed: current ? state.customerServed : false,
        });
        get().refreshCalm(now);
      },

      clearCalendarSync: () =>
        set((state) => ({
          calendarEvents: [],
          calendarSource: 'none',
          lastSyncedAt: null,
          taskOrders: state.taskOrders.map((o) =>
            o.status === 'open' ? { ...o, status: 'cancelled' as const } : o
          ),
          customerEventId: null,
          customerServed: false,
        })),

      refreshCalm: (now = new Date()) => {
        const state = get();
        const snapshot = computeBurnoutSnapshot({
          events: state.calendarEvents,
          breathingSessions: state.breathingSessions,
          gratitudeNotes: state.gratitudeNotes,
          totalCupsServed: state.totalCupsServed,
          calibration: null,
          now,
        });
        const target = computeCalmTarget(
          snapshot.score,
          countDeadlinesSoon(state.taskOrders, now)
        );
        const elapsedMin =
          state.calmUpdatedMs > 0
            ? (now.getTime() - state.calmUpdatedMs) / 60_000
            : Infinity;
        set({
          calm: Math.round(driftCalm(state.calm, target, elapsedMin) * 10) / 10,
          calmUpdatedMs: now.getTime(),
        });
      },

      grantReward: (kind, options) => {
        const state = get();
        const reward = computeReward(kind, state.calm, options);
        set({
          beans: state.beans + reward.beans,
          calm: Math.min(100, state.calm + reward.calmDelta),
        });
        return reward;
      },

      setTaskType: (eventId, type) =>
        set((state) => ({
          typeOverrides: { ...state.typeOverrides, [eventId]: type },
          taskOrders: state.taskOrders.map((o) =>
            o.eventId === eventId ? { ...o, type, typeOverridden: true } : o
          ),
        })),

      linkModule: (eventId, moduleId) =>
        set((state) => ({
          taskOrders: state.taskOrders.map((o) =>
            o.eventId !== eventId
              ? o
              : moduleId
                ? { ...o, moduleId }
                : withoutModule(o)
          ),
        })),

      completeTask: (eventId) => {
        const state = get();
        const order = state.taskOrders.find((o) => o.eventId === eventId);
        if (!order || order.status !== 'open' || needsModule(order.type)) return null;
        const reward = get().grantReward('task_done');
        set(buildFinishOrderPatch(get(), eventId));
        return { beans: reward.beans };
      },

      callNextCustomer: () => {
        const state = get();
        set({
          customerEventId:
            pickCustomer(state.taskOrders, new Date(), state.customerEventId) ??
            state.customerEventId,
          customerServed: false,
        });
      },

      loadFinalsWeekDemo: () => {
        const now = new Date();
        const fresh = createFreshDataState();
        const demoHotel = buildJudgeDemoData(now).hotel;
        const notes = SAMPLE_STUDY_NOTES.map((n) => ({
          ...n,
          tags: [...n.tags],
          qaCards: n.qaCards ? n.qaCards.map((c) => ({ ...c })) : undefined,
        }));
        set({
          ...fresh,
          hasStarted: true,
          profile: { name: 'Sam' },
          beans: 120,
          studyNotes: notes,
          pinnedNoteId: notes[0]?.id ?? null,
          sleepCheckIns: SAMPLE_SLEEP_HISTORY.map((entry) => ({ ...entry })),
          hotel: demoHotel,
          cafeStars: demoHotel.stars,
          kitchen: createInitialKitchenState(),
        });
        get().setCalendarSync(generateFinalsWeekDemoSchedule(now), 'demo');
      },


      demoEditCalendar: () => {
        const state = get();
        const events = [...state.calendarEvents];
        const nowMs = Date.now();
        const upcoming = events.filter((e) => new Date(e.startIso).getTime() > nowMs);
        const target =
          upcoming.find((e) => /exam|quiz/i.test(e.title)) ?? upcoming[0];
        if (!target) return 'No upcoming events to edit.';
        const moved = events.map((e) =>
          e.id === target.id
            ? {
                ...e,
                title: e.title.endsWith(' (moved)')
                  ? e.title
                  : `${e.title} (moved)`,
                startIso: new Date(
                  new Date(e.startIso).getTime() + 86_400_000
                ).toISOString(),
                endIso: new Date(
                  new Date(e.endIso).getTime() + 86_400_000
                ).toISOString(),
              }
            : e
        );
        const removable = moved.find(
          (e) => e.id !== target.id && new Date(e.startIso).getTime() > nowMs
        );
        const next = removable ? moved.filter((e) => e.id !== removable.id) : moved;
        get().setCalendarSync(
          next,
          state.calendarSource === 'none' ? 'demo' : state.calendarSource
        );
        return removable
          ? `Moved "${target.title}" +1 day and deleted "${removable.title}".`
          : `Moved "${target.title}" +1 day.`;
      },

      attachModuleFileToSchedule: (eventId, moduleId) => {
        set((state) => ({
          taskOrders: state.taskOrders.map((o) =>
            o.eventId === eventId ? { ...o, moduleId } : o
          ),
        }));
      },
});
