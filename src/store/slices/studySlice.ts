import type { StateCreator } from 'zustand';
import type { SteepStoreState } from '../types';
import type { StudyNote, StudyQaCard } from '@/features/study/types';
import {
  SAMPLE_STUDY_NOTES,
  buildModuleQuestionsDetailed,
  computeRecommendedQuizCount,
  extractPdfStudyCards,
  extractPdfText,
  recordAnswer,
} from '@/features/study/engine';
import { loadModuleBlob } from '@/shared/utils/moduleStorage';
import { computeHotelBuffs, computeHotelStars } from '@/features/hotel/engine';
import type { HotelState } from '@/features/hotel/types';
import { HOTEL_QUIZ_BASE_BEANS, HOTEL_QUIZ_CALM_BOOST } from '@/features/hotel/engine';
import {
  MAX_SIP_MINUTES,
  MIN_SIP_MINUTES,
  NOTE_READ_BEANS,
  NOTE_READ_CALM_BOOST,
  buildFinishOrderPatch,
  getLocalDateKey,
  makeId,
  withoutModule,
} from '../constants';

const inFlightModuleIds = new Set<string>();

export const createStudySlice: StateCreator<
  SteepStoreState,
  [],
  [],
  Partial<SteepStoreState>
> = (set, get) => ({
      setPinnedNoteId: (id) => set({ pinnedNoteId: id }),

      addNoteQaCard: (noteId, card) => {
        const cleanPrompt = card.prompt.trim();
        const cleanAnswer = card.answer.trim();
        if (!cleanPrompt || !cleanAnswer) return null;

        const created: StudyQaCard = {
          id: makeId('qa'),
          format: card.format,
          prompt: cleanPrompt,
          answer: cleanAnswer,
          choices: card.choices
            ?.map((c) => c.trim())
            .filter(Boolean),
          ...(card.matchingPairs ? { matchingPairs: card.matchingPairs } : {}),
        };

        set((state) => ({
          studyNotes: state.studyNotes.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  qaCards: [...(n.qaCards ?? []), created],
                  updatedAt: new Date().toISOString(),
                }
              : n
          ),
        }));
        return created;
      },

      deleteNoteQaCard: (noteId, cardId) =>
        set((state) => ({
          studyNotes: state.studyNotes.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  qaCards: (n.qaCards ?? []).filter((c) => c.id !== cardId),
                  updatedAt: new Date().toISOString(),
                }
              : n
          ),
        })),


      recordQuizResult: ({ source, roomId, correct }) => {
        const state = get();
        const buffs = computeHotelBuffs(state.hotel);

        if (source === 'cafe') {
          const beansAwarded = correct ? 10 + buffs.quizBonusBeans : 2;
          const calmDelta = correct ? 4 : 2;
          set({
            beans: state.beans + beansAwarded,
            calm: Math.min(100, state.calm + calmDelta),
            shiftQuizBonusBeans: state.shiftQuizBonusBeans + beansAwarded,
            totalCafeQuizzesAnswered: state.totalCafeQuizzesAnswered + 1,
          });
          return { beansAwarded, calmDelta };
        }

        // Hotel Room Bell quiz
        const beansAwarded = correct
          ? HOTEL_QUIZ_BASE_BEANS + buffs.quizBonusBeans
          : 3;
        const calmDelta = correct ? HOTEL_QUIZ_CALM_BOOST : 2;
        const nextRooms = state.hotel.rooms.map((r) =>
          roomId && r.id === roomId
            ? { ...r, quizBellActive: false, quizBellElapsedSec: 0 }
            : r
        );
        const nextHotel: HotelState = {
          ...state.hotel,
          rooms: nextRooms,
          totalHotelQuizzes: state.hotel.totalHotelQuizzes + 1,
        };
        nextHotel.stars = computeHotelStars(nextHotel);

        set({
          hotel: nextHotel,
          cafeStars: nextHotel.stars,
          beans: state.beans + beansAwarded,
          calm: Math.min(100, state.calm + calmDelta),
        });
        return { beansAwarded, calmDelta };
      },

      generateModuleQuestions: async (moduleId) => {
        const mod = get().shelf.find((m) => m.id === moduleId);
        if (!mod) return { count: 0, textless: false };
        if (inFlightModuleIds.has(moduleId)) {
          const state = get();
          const existing = state.moduleQuestions[moduleId] ?? [];
          const existingMeta = state.moduleQuizMeta?.[moduleId];
          return {
            count: existing.length,
            textless: Boolean(state.moduleTextless[moduleId]),
            ...(existingMeta?.backend ? { backend: existingMeta.backend } : {}),
            ...(existingMeta?.error ? { error: existingMeta.error } : {}),
          };
        }
        inFlightModuleIds.add(moduleId);
        try {
          const blob = await loadModuleBlob(moduleId);
          if (!blob) {
            set((state) => ({
              moduleQuestions: { ...state.moduleQuestions, [moduleId]: [] },
              moduleTextless: { ...state.moduleTextless, [moduleId]: true },
            }));
            return { count: 0, textless: true };
          }
          const lowerName = mod.name.toLowerCase();
          let pages: Array<{ page: number; text: string }> = [];
          if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
            const rawText = (await blob.text()).trim();
            if (rawText) {
              for (let i = 0; i < rawText.length; i += 2400) {
                pages.push({
                  page: pages.length + 1,
                  text: rawText.slice(i, i + 2400).trim(),
                });
              }
              pages = pages.filter((p) => p.text.length > 0);
            }
          } else {
            const buffer = await blob.arrayBuffer();
            pages = await extractPdfText(buffer);
          }
          if (pages.length === 0) {
            set((state) => ({
              moduleQuestions: { ...state.moduleQuestions, [moduleId]: [] },
              moduleTextless: { ...state.moduleTextless, [moduleId]: true },
            }));
            return { count: 0, textless: true };
          }
          const targetCount = computeRecommendedQuizCount(pages);
          const res = await buildModuleQuestionsDetailed(
            mod.name,
            pages,
            targetCount,
            get().geminiApiKey
          );
          const extractedCards = extractPdfStudyCards(pages, mod.name);
          const updatedAt = new Date().toISOString();
          set((state) => {
            const retainedCards = state.pdfStudyCards.filter(
              (c) => c.sourceTitle !== mod.name
            );
            return {
              moduleQuestions: {
                ...state.moduleQuestions,
                [moduleId]: res.questions,
              },
              moduleTextless: {
                ...state.moduleTextless,
                [moduleId]: false,
              },
              moduleQuizMeta: {
                ...(state.moduleQuizMeta ?? {}),
                [moduleId]: {
                  backend: res.backend,
                  ...(res.error ? { error: res.error } : {}),
                  updatedAt,
                },
              },
              pdfStudyCards: [...extractedCards, ...retainedCards],
            };
          });
          return {
            count: res.questions.length,
            textless: false,
            backend: res.backend,
            ...(res.error ? { error: res.error } : {}),
          };
        } catch {
          const updatedAt = new Date().toISOString();
          let preservedBackend: 'worker_gemini' | 'direct_gemini' | 'offline' =
            'offline';
          set((state) => {
            const existingMeta = state.moduleQuizMeta?.[moduleId];
            const existingQuestions = state.moduleQuestions[moduleId] ?? [];
            preservedBackend =
              existingMeta?.backend ??
              (existingQuestions[0]?.id.startsWith('ai-')
                ? 'worker_gemini'
                : 'offline');
            return {
              moduleQuizMeta: {
                ...(state.moduleQuizMeta ?? {}),
                [moduleId]: {
                  backend: preservedBackend,
                  error: 'Failed to generate questions',
                  updatedAt,
                },
              },
            };
          });
          return {
            count: 0,
            textless: false,
            backend: preservedBackend,
            error: 'Failed to generate questions',
          };
        } finally {
          inFlightModuleIds.delete(moduleId);
        }
      },

      recordQuizAnswer: (qid, correct) =>
        set((state) => ({
          quizStats: recordAnswer(state.quizStats, qid, correct),
        })),


      addStudyNote: (title, content, category, tags = []) => {
        const cleanTitle = title.trim();
        const cleanContent = content.trim();
        if (!cleanTitle || !cleanContent) return null;
        const nowIso = new Date().toISOString();
        const note: StudyNote = {
          id: makeId('note'),
          title: cleanTitle,
          content: cleanContent,
          category,
          tags: tags.map((t) => t.trim()).filter(Boolean),
          qaCards: [],
          createdAt: nowIso,
          updatedAt: nowIso,
          readCount: 0,
        };
        set((state) => ({
          studyNotes: [note, ...state.studyNotes],
        }));
        return note;
      },

      updateStudyNote: (id, patch) =>
        set((state) => ({
          studyNotes: state.studyNotes.map((n) =>
            n.id === id
              ? {
                  ...n,
                  ...patch,
                  title:
                    patch.title !== undefined
                      ? patch.title.trim() || n.title
                      : n.title,
                  content:
                    patch.content !== undefined
                      ? patch.content.trim() || n.content
                      : n.content,
                  tags:
                    patch.tags !== undefined
                      ? patch.tags.map((t) => t.trim()).filter(Boolean)
                      : n.tags,
                  updatedAt: new Date().toISOString(),
                }
              : n
          ),
        })),

      deleteStudyNote: (id) =>
        set((state) => ({
          studyNotes: state.studyNotes.filter((n) => n.id !== id),
          pinnedNoteId: state.pinnedNoteId === id ? null : state.pinnedNoteId,
        })),

      markNoteRead: (noteId) => {
        const state = get();
        const todayKey = getLocalDateKey(new Date());
        const alreadyRewardedToday = state.readRewardDates[noteId] === todayKey;

        const nextNotes = state.studyNotes.map((n) =>
          n.id === noteId ? { ...n, readCount: n.readCount + 1 } : n
        );
        const nextReadIds = state.readNoteIds.includes(noteId)
          ? state.readNoteIds
          : [...state.readNoteIds, noteId];

        const nextFlow =
          state.cafeFlow.mode !== 'idle'
            ? { ...state.cafeFlow, notesRead: state.cafeFlow.notesRead + 1 }
            : state.cafeFlow;

        const beansAwarded = alreadyRewardedToday ? 0 : NOTE_READ_BEANS;
        const calmDelta = alreadyRewardedToday ? 0 : NOTE_READ_CALM_BOOST;
        const nextReadRewardDates = alreadyRewardedToday
          ? state.readRewardDates
          : { ...state.readRewardDates, [noteId]: todayKey };

        set({
          studyNotes: nextNotes,
          readNoteIds: nextReadIds,
          readRewardDates: nextReadRewardDates,
          totalNotesRead: state.totalNotesRead + 1,
          cafeFlow: nextFlow,
          calm: Math.min(100, state.calm + calmDelta),
          beans: state.beans + beansAwarded,
        });

        return { beansAwarded, calmDelta, alreadyRewardedToday };
      },

      loadSampleNotes: () =>
        set((state) => {
          const existingIds = new Set(state.studyNotes.map((n) => n.id));
          const toAdd = SAMPLE_STUDY_NOTES.filter((n) => !existingIds.has(n.id)).map(
            (n) => ({
              ...n,
              tags: [...n.tags],
              qaCards: n.qaCards ? n.qaCards.map((c) => ({ ...c })) : undefined,
            })
          );
          if (toAdd.length === 0) return state;
          return {
            studyNotes: [...toAdd, ...state.studyNotes],
            pinnedNoteId: state.pinnedNoteId ?? toAdd[0]?.id ?? null,
          };
        }),

      addModule: (meta) => set((state) => ({ shelf: [...state.shelf, meta] })),

      setModuleKeywords: (moduleId, keywords) =>
        set((state) => ({
          shelf: state.shelf.map((m) =>
            m.id === moduleId
              ? {
                  ...m,
                  keywords: keywords.map((k) => k.trim().toLowerCase()).filter(Boolean),
                }
              : m
          ),
        })),

      removeModule: (moduleId) =>
        set((state) => {
          const nextModuleQuestions = { ...state.moduleQuestions };
          delete nextModuleQuestions[moduleId];
          const nextModuleTextless = { ...state.moduleTextless };
          delete nextModuleTextless[moduleId];
          const nextModuleQuizMeta = { ...(state.moduleQuizMeta ?? {}) };
          delete nextModuleQuizMeta[moduleId];
          return {
            shelf: state.shelf.filter((m) => m.id !== moduleId),
            moduleQuestions: nextModuleQuestions,
            moduleTextless: nextModuleTextless,
            moduleQuizMeta: nextModuleQuizMeta,
            taskOrders: state.taskOrders.map((o) =>
              o.moduleId === moduleId ? withoutModule(o) : o
            ),
            focusSip: state.focusSip?.moduleId === moduleId ? null : state.focusSip,
          };
        }),

      startFocusSip: (eventId, moduleId, minutes) => {
        const state = get();
        const order = state.taskOrders.find((o) => o.eventId === eventId);
        if (!order || order.status !== 'open') return false;
        if (!state.shelf.some((m) => m.id === moduleId)) return false;
        const clamped = Math.max(
          MIN_SIP_MINUTES,
          Math.min(MAX_SIP_MINUTES, Math.round(minutes))
        );
        const durationMs = clamped * 60_000;
        set({
          focusSip: {
            eventId,
            moduleId,
            durationMs,
            endsAtMs: Date.now() + durationMs,
            remainingMs: durationMs,
          },
          taskOrders: state.taskOrders.map((o) =>
            o.eventId === eventId ? { ...o, moduleId } : o
          ),
        });
        return true;
      },

      pauseFocusSip: () => {
        const sip = get().focusSip;
        if (!sip || sip.endsAtMs === null) return;
        set({
          focusSip: {
            ...sip,
            endsAtMs: null,
            remainingMs: Math.max(0, sip.endsAtMs - Date.now()),
          },
        });
      },

      resumeFocusSip: () => {
        const sip = get().focusSip;
        if (!sip || sip.endsAtMs !== null) return;
        set({ focusSip: { ...sip, endsAtMs: Date.now() + sip.remainingMs } });
      },

      cancelFocusSip: () => set({ focusSip: null }),

      completeFocusSip: (rating, nowMs = Date.now()) => {
        const state = get();
        const sip = state.focusSip;
        if (!sip) return null;
        const remaining =
          sip.endsAtMs === null ? sip.remainingMs : sip.endsAtMs - nowMs;
        if (remaining > 0) return null;
        const minutes = Math.round(sip.durationMs / 60_000);
        const reward = get().grantReward('focus_sip', { minutes });
        set((s) => ({
          focusSip: null,
          focusLog: [
            { eventId: sip.eventId, minutes, rating, at: new Date().toISOString() },
            ...s.focusLog,
          ].slice(0, 50),
        }));
        set(buildFinishOrderPatch(get(), sip.eventId));
        return { beans: reward.beans };
      },

      demoFastForwardFocusSip: () => {
        const sip = get().focusSip;
        if (sip) set({ focusSip: { ...sip, endsAtMs: Date.now(), remainingMs: 0 } });
      },

      setPdfStudyCards: (cards) => set({ pdfStudyCards: [...cards] }),

      setLastOrderQuizQuestion: (q) => set({ lastOrderQuizQuestion: q }),
});
