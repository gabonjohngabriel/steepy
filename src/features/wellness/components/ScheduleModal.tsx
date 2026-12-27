import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Cloud,
  FileUp,
  Plus,
  Sparkles,
  Trash2,
  Wind,
} from 'lucide-react';
import { computeBurnoutSnapshot } from '../engine/burnoutEngine';
import { isGoogleConfigured, parseIcsCalendar } from '../engine/calendarSync';
import {
  connectGoogleLive,
  stopGoogleLive,
  useLiveSyncStatus,
} from '../services/liveSyncController';
import { saveModuleBlob } from '@/shared/utils/moduleStorage';
import { TASK_TYPE_LABEL, friendlyDue } from '../engine/taskOrders';
import { playTapSound } from '@/shared/utils/sound';
import type  { TaskType } from '../types';
import { useSteepStore } from '@/store/useSteepStore';
import { AcModalShell } from '@/shared/ui/primitives';

export interface ScheduleModalProps {
  open: boolean;
  onClose: () => void;
  onOpenBreathe?: () => void;
  onTakeQuickQuiz?: (eventId: string) => void;
}

const TYPES = Object.keys(TASK_TYPE_LABEL) as TaskType[];

function getDefaultDueLocalInput(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(14, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function ScheduleModal({
  open,
  onClose,
  onOpenBreathe,
  onTakeQuickQuiz,
}: ScheduleModalProps) {
  const orders = useSteepStore((s) => s.taskOrders);
  const studyNotes = useSteepStore((s) => s.studyNotes);
  const shelf = useSteepStore((s) => s.shelf);
  const moduleQuestions = useSteepStore((s) => s.moduleQuestions);
  const moduleQuizMeta = useSteepStore((s) => s.moduleQuizMeta);
  const calendarEvents = useSteepStore((s) => s.calendarEvents);
  const breathingSessions = useSteepStore((s) => s.breathingSessions);
  const gratitudeNotes = useSteepStore((s) => s.gratitudeNotes);
  const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
  const pulseCalibration = useSteepStore((s) => s.pulseCalibration);
  const source = useSteepStore((s) => s.calendarSource);
  const lastSyncedAt = useSteepStore((s) => s.lastSyncedAt);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);

  const loadFinalsWeekDemo = useSteepStore((s) => s.loadFinalsWeekDemo);
  const setCalendarSync = useSteepStore((s) => s.setCalendarSync);
  const setTaskType = useSteepStore((s) => s.setTaskType);
  const manualAddTask = useSteepStore((s) => s.manualAddTask);
  const updateTaskOrder = useSteepStore((s) => s.updateTaskOrder);
  const deleteTaskOrder = useSteepStore((s) => s.deleteTaskOrder);
  const grantReward = useSteepStore((s) => s.grantReward);
  const addModule = useSteepStore((s) => s.addModule);
  const generateModuleQuestions = useSteepStore(
    (s) => s.generateModuleQuestions
  );
  const attachModuleFileToSchedule = useSteepStore(
    (s) => s.attachModuleFileToSchedule
  );
  const live = useLiveSyncStatus();

  const fileRef = useRef<HTMLInputElement>(null);
  const moduleFileRef = useRef<HTMLInputElement>(null);
  const [attachingEventId, setAttachingEventId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<TaskType>('activity');
  const [newDue, setNewDue] = useState<string>(() => getDefaultDueLocalInput());
  const [linkedNoteId, setLinkedNoteId] = useState<string>('');

  const googleReady = isGoogleConfigured();
  const openOrders = orders.filter((o) => o.status === 'open');
  const doneOrders = orders.filter((o) => o.status === 'done');
  const now = useMemo(() => new Date(), [orders.length, calendarEvents.length]);

  const burnout = useMemo(() => {
    // Combine synced calendar events + manual tasks so the Burnout Radar reflects offline tasks too
    const manualAsEvents = openOrders
      .filter((o) => !calendarEvents.some((e) => e.id === o.eventId))
      .map((o) => {
        const start = new Date(o.due);
        const end = new Date(start.getTime() + 60 * 60_000);
        return {
          id: o.eventId,
          title: o.title,
          startIso: start.toISOString(),
          endIso: end.toISOString(),
          category:
            o.type === 'exam' || o.type === 'quiz'
              ? ('exam' as const)
              : o.type === 'deadline'
                ? ('deadline' as const)
                : ('study' as const),
          source: 'demo' as const,
        };
      });

    return computeBurnoutSnapshot({
      events: [...calendarEvents, ...manualAsEvents],
      breathingSessions,
      gratitudeNotes,
      totalCupsServed,
      calibration: pulseCalibration?.value ?? null,
      now,
    });
  }, [
    calendarEvents,
    openOrders,
    breathingSessions,
    gratitudeNotes,
    totalCupsServed,
    pulseCalibration,
    now,
  ]);

  const calmLoadPercent = Math.max(0, Math.min(100, Math.round(burnout.score)));
  const zoneTone =
    burnout.zone === 'Overload'
      ? 'bg-[#FCE4E8] text-[#8E3245] border-[#C96778]'
      : burnout.zone === 'Strained'
        ? 'bg-[#FBE4D8] text-[#7D3A22] border-[#D47452]'
        : burnout.zone === 'Warming'
          ? 'bg-[#FFF1B8] text-[#5C3D12] border-[#F6C453]'
          : 'bg-[#E1F2E4] text-[#285433] border-[#6FB07B]';

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    playTapSound(soundEnabled);
    const parsedDate = newDue ? new Date(newDue) : new Date(Date.now() + 86_400_000);
    const dueIso = Number.isNaN(parsedDate.getTime())
      ? new Date(Date.now() + 86_400_000).toISOString()
      : parsedDate.toISOString();

    const added = manualAddTask({
      title: newTitle,
      type: newType,
      dueIso,
      linkedNoteId: linkedNoteId || undefined,
    });
    if (added) {
      setNewTitle('');
      setLinkedNoteId('');
      setMessage(`Added "${added.title}" to your offline planner.`);
    }
  };

  const handleCompleteOrder = (eventId: string, title: string) => {
    playTapSound(soundEnabled);
    updateTaskOrder(eventId, { status: 'done' });
    const reward = grantReward('task_done');
    setMessage(
      `Checked off "${title}" (+${reward.beans} Beans, +${reward.calmDelta} Calm)!`
    );
  };

  const handleIcs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const events = parseIcsCalendar(await file.text());
    if (events.length === 0) {
      setMessage('No events found in that .ics file.');
      return;
    }
    stopGoogleLive();
    setCalendarSync(events, 'ics');
    setMessage(`Imported ${events.length} calendar events.`);
  };

  const tap = (fn: () => void) => () => {
    playTapSound(soundEnabled);
    fn();
  };

  return (
    <AcModalShell
      open={open}
      onClose={() => {
        playTapSound(soundEnabled);
        onClose();
      }}
      title="Task & Burnout Planner"
      subtitle="Plan study tasks offline, link notes, and spot deadline clusters before burnout hits."
      icon={<CalendarDays className="h-5 w-5 text-[#5B6FA8]" />}
      accentColor="#DCE7FA"
      maxWidthClass="max-w-2xl"
    >
      {/* 1. Visual Burnout Radar Card */}
      <div className="ac-card pattern-cafe-beans p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-[#4A3525]">
                Burnout Radar
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${zoneTone}`}
              >
                {burnout.zone} · {calmLoadPercent}% Load
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#7D6452]">
              {burnout.headline}
            </p>
          </div>

          {onOpenBreathe && (
            <button
              type="button"
              onClick={tap(() => {
                onClose();
                onOpenBreathe();
              })}
              className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-3.5 py-1.5 text-xs font-extrabold text-[#FFFBF0]"
            >
              <Wind className="h-3.5 w-3.5" />
              <span>Take 60s Break</span>
            </button>
          )}
        </div>

        {/* Load Bar */}
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#F8EFE0]">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.max(6, calmLoadPercent)}%`,
              backgroundColor:
                calmLoadPercent >= 70
                  ? '#C96778'
                  : calmLoadPercent >= 45
                    ? '#F6C453'
                    : '#6FB07B',
            }}
          />
        </div>

        {(burnout.lateNightBlocksThisWeek > 0 ||
          burnout.backToBackCountToday > 0) && (
          <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-extrabold text-[#7D3A22]">
            {burnout.lateNightBlocksThisWeek > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FBE4D8] px-2.5 py-0.5">
                <AlertTriangle className="h-3 w-3" />
                {burnout.lateNightBlocksThisWeek} late-night block
                {burnout.lateNightBlocksThisWeek === 1 ? '' : 's'} this week
              </span>
            )}
            {burnout.backToBackCountToday > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1B8] px-2.5 py-0.5 text-[#5C3D12]">
                {burnout.backToBackCountToday} back-to-back cluster
                {burnout.backToBackCountToday === 1 ? '' : 's'} today
              </span>
            )}
          </div>
        )}
      </div>

      {/* 2. Quick Manual Add Task Form */}
      <form
        onSubmit={handleAddTask}
        className="ac-card mt-3.5 space-y-2.5 bg-[#FFFDF7] p-3.5"
      >
        <div className="font-display text-xs font-bold uppercase tracking-wider text-[#4A3525]">
          + Add Offline Task
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g., Organic Chem Ch. 4 Review"
            className="rounded-xl border-2 border-[#4A3525] bg-[#FFFBF0] px-3 py-1.5 text-xs font-bold text-[#4A3525] focus:outline-none focus:ring-2 focus:ring-[#F6C453] sm:col-span-6"
          />
          <select
            aria-label="New task type"
            value={newType}
            onChange={(e) => setNewType(e.target.value as TaskType)}
            className="rounded-xl border-2 border-[#4A3525] bg-[#FFFBF0] px-2 py-1.5 text-xs font-extrabold text-[#4A3525] sm:col-span-3"
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {TASK_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
          <input
            type="datetime-local"
            aria-label="Task due date and time"
            value={newDue}
            onChange={(e) => setNewDue(e.target.value)}
            className="rounded-xl border-2 border-[#4A3525] bg-[#FFFBF0] px-2 py-1.5 text-[11px] font-bold text-[#4A3525] sm:col-span-3"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            aria-label="Link optional study note"
            value={linkedNoteId}
            onChange={(e) => setLinkedNoteId(e.target.value)}
            className="min-w-[180px] flex-1 rounded-xl border-2 border-[#4A3525]/50 bg-[#FFFBF0] px-2.5 py-1.5 text-xs font-bold text-[#4A3525]"
          >
            <option value="">Link a Study Note (optional)…</option>
            {studyNotes.map((n) => (
              <option key={n.id} value={n.id}>
                📝 {n.title}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#F6C453] px-4 py-1.5 text-xs font-extrabold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5 stroke-[3]" />
            <span>Add Task</span>
          </button>
        </div>
      </form>

      {message && (
        <p
          className="mt-2.5 rounded-xl bg-[#E1F2E4] px-3 py-1.5 text-xs font-extrabold text-[#285433]"
          role="status"
        >
          {message}
        </p>
      )}

      {/* 3. Open Tasks List */}
      <div className="mt-4 flex items-center justify-between">
        <h3 className="font-display text-sm font-bold text-[#4A3525]">
          Open Tasks ({openOrders.length})
        </h3>
        {doneOrders.length > 0 && (
          <span className="rounded-full bg-[#E1F2E4] px-2.5 py-0.5 text-[10px] font-extrabold text-[#285433]">
            {doneOrders.length} completed
          </span>
        )}
      </div>

      {openOrders.length === 0 ? (
        <div className="ac-card mt-2 p-5 text-center text-xs font-semibold text-[#7D6452]">
          No open tasks yet. Add one above or load the Finals Week Demo below!
        </div>
      ) : (
        <ul className="mt-2 space-y-2">
          <input
            ref={moduleFileRef}
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              const targetId = attachingEventId;
              e.target.value = '';
              setAttachingEventId(null);
              if (!file || !targetId) return;
              setMessage(`Attaching "${file.name}" & generating study questions...`);
              try {
                const modId = `mod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                await saveModuleBlob(modId, file);
                const keywords = file.name
                  .replace(/\.(pdf|txt|md)$/i, '')
                  .toLowerCase()
                  .split(/[^a-z0-9]+/)
                  .filter((w) => w.length > 2)
                  .slice(0, 8);
                addModule({
                  id: modId,
                  name: file.name,
                  sizeBytes: file.size,
                  keywords,
                  addedAt: new Date().toISOString(),
                });
                attachModuleFileToSchedule(targetId, modId);
                const gen = await generateModuleQuestions(modId);
                const isAiGen =
                  gen.backend === 'worker_gemini' ||
                  gen.backend === 'direct_gemini';
                setMessage(
                  gen.count > 0
                    ? `Linked "${file.name}" — ${gen.count} ${
                        isAiGen ? 'Gemini' : 'offline fallback'
                      } question${gen.count === 1 ? '' : 's'} ready${
                        !isAiGen && gen.error ? ` (${gen.error})` : ''
                      }!`
                    : `Linked "${file.name}" (no readable text found for quizzes).`
                );
              } catch {
                setMessage(`Could not attach "${file.name}".`);
              }
            }}
          />
          {openOrders.map((o) => {
            const linkedNote = o.linkedNoteId
              ? studyNotes.find((n) => n.id === o.linkedNoteId)
              : undefined;
            const linkedMod = o.moduleId
              ? shelf.find((m) => m.id === o.moduleId)
              : undefined;
            const linkedQs = o.moduleId
              ? (moduleQuestions[o.moduleId] ?? [])
              : [];
            const linkedQCount = linkedQs.length;
            const linkedBackend = o.moduleId
              ? (moduleQuizMeta?.[o.moduleId]?.backend ??
                (linkedQs[0]?.id.startsWith('ai-') ? 'worker_gemini' : 'offline'))
              : 'offline';
            const isLinkedAi =
              linkedBackend === 'worker_gemini' ||
              linkedBackend === 'direct_gemini';
            const isQuizEligible =
              o.type === 'exam' || o.type === 'quiz' || o.type === 'review';

            return (
              <li
                key={o.eventId}
                className="ac-card flex flex-col gap-2 p-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Mark ${o.title} done`}
                    onClick={() => handleCompleteOrder(o.eventId, o.title)}
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] text-[#285433] transition-colors hover:bg-[#6FB07B] hover:text-[#FFFBF0]"
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-extrabold text-[#4A3525]">
                      {o.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-[#7D6452]">
                      <span>due {friendlyDue(o.due, now)}</span>
                      {linkedMod && (
                        <span className="rounded-full border border-[#6FB07B]/50 bg-[#E1F2E4] px-2 py-0.2 font-extrabold text-[#245130]">
                          📄 {linkedMod.name} ({linkedQCount} Qs)
                        </span>
                      )}
                      {linkedNote && (
                        <span className="rounded-full bg-[#FFF1B8] px-2 py-0.2 font-extrabold text-[#5C3D12]">
                          📝 {linkedNote.title}
                        </span>
                      )}
                    </div>
                  </div>

                  <select
                    aria-label={`Task type for ${o.title}`}
                    value={o.type}
                    onChange={(e) =>
                      setTaskType(o.eventId, e.target.value as TaskType)
                    }
                    className="rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-2 py-1 text-[11px] font-extrabold text-[#4A3525]"
                  >
                    {TYPES.map((t) => (
                      <option key={t} value={t}>
                        {TASK_TYPE_LABEL[t]}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    aria-label={`Delete ${o.title}`}
                    onClick={tap(() => {
                      deleteTaskOrder(o.eventId);
                      setMessage(`Removed "${o.title}".`);
                    })}
                    className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[#4A3525]/40 bg-[#FCE4E8] text-[#8E3245] hover:bg-[#C96778] hover:text-[#FFFBF0]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Inline 1:1 Schedule ↔ Module Pairing + Gemini Auto-Quiz Row */}
                {isQuizEligible && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-dashed border-[#4A3525]/20 pt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setAttachingEventId(o.eventId);
                        moduleFileRef.current?.click();
                      }}
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFFDF7] px-2.5 py-0.5 text-[10px] font-extrabold text-[#4A3525] hover:bg-[#FFF1B8]"
                    >
                      <FileUp className="h-3 w-3" />
                      <span>
                        {linkedMod ? 'Swap Module' : 'Attach Module (PDF/TXT/MD)'}
                      </span>
                    </button>
                    {linkedQCount > 0 && onTakeQuickQuiz && (
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          onClose();
                          onTakeQuickQuiz(o.eventId);
                        }}
                        className="ac-pill-btn cursor-pointer bg-[#F6C453] px-2.5 py-0.5 text-[10px] font-extrabold text-[#4A3525]"
                      >
                        Practice 1-Q Now ({isLinkedAi ? 'Gemini' : 'Offline'})
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <hr className="ac-dashed-divider my-4" />

      {/* 4. Secondary Import / Sync Row */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#7D6452]">
          <span className="font-extrabold uppercase tracking-wider text-[#4A3525]">
            Import / Calendar Sync
          </span>
          <span>
            Source: <b>{source === 'none' ? 'offline only' : source}</b>
            {lastSyncedAt
              ? ` · synced ${new Date(lastSyncedAt).toLocaleTimeString()}`
              : ''}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={tap(() => {
              stopGoogleLive();
              loadFinalsWeekDemo();
              setMessage('Finals Week demo loaded with sample Q&A notes & 120 Beans.');
            })}
            className="ac-pill-btn flex cursor-pointer items-center justify-center gap-1.5 bg-[#6FB07B] py-2 text-xs font-extrabold text-[#FFFBF0]"
          >
            <Sparkles className="h-3.5 w-3.5" /> Finals Week Demo
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="ac-pill-btn flex cursor-pointer items-center justify-center gap-1.5 bg-[#FFFDF7] py-2 text-xs font-extrabold text-[#4A3525]"
          >
            <FileUp className="h-3.5 w-3.5" /> Import .ics
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".ics,text/calendar"
            className="hidden"
            onChange={handleIcs}
          />

          <button
            type="button"
            disabled={!googleReady}
            onClick={tap(() =>
              void (live.active ? stopGoogleLive() : connectGoogleLive())
            )}
            title={
              googleReady
                ? 'Read-only Google Calendar'
                : 'Set VITE_GOOGLE_CLIENT_ID to enable'
            }
            className="ac-pill-btn flex cursor-pointer items-center justify-center gap-1.5 bg-[#FFF1B8] py-2 text-xs font-extrabold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Cloud className="h-3.5 w-3.5" />{' '}
            {live.active ? 'Disconnect Google' : 'Google Sync'}
          </button>
        </div>

        {live.status === 'error' && live.message && (
          <p className="text-[11px] font-extrabold text-[#9A3346]" role="alert">
            {live.message}
          </p>
        )}
      </div>
    </AcModalShell>
  );
}
