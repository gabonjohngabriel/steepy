import type { CalendarEvent } from '../types';
import type { TaskOrder, TaskType } from '../types';
import type { ModuleMeta } from '@/features/study/types';

export const TASK_TYPE_LABEL: Record<TaskType, string> = {
  activity: 'Activity',
  quiz: 'Quiz',
  exam: 'Exam',
  review: 'Review',
  deadline: 'Deadline',
};

/** Types that ask the player to pick a module PDF and do a Focus Sip. */
export function needsModule(type: TaskType): boolean {
  return type === 'quiz' || type === 'exam' || type === 'review';
}

export function classifyTask(title: string): TaskType {
  const t = (title ?? '').toLowerCase();
  if (/\b(exams?|finals? (exam|test)|finals week|defen[cs]e)\b/.test(t)) return 'exam';
  if (/\b(quiz|quizzes|test)\b/.test(t)) return 'quiz';
  if (/\b(review|revision|study|prep|practice)\b/.test(t)) return 'review';
  if (/\bmidterms?\b/.test(t)) return 'exam';
  if (
    /\b(due|deadline|submit|submission|thesis|capstone|deliverable|assignment|report|paper)\b/.test(t)
  ) {
    return 'deadline';
  }
  return 'activity';
}

/**
 * Reconcile calendar events into orders (create / update / cancel).
 * Pure: never mutates inputs. `overrides` maps eventId -> player-chosen type.
 */
export function reconcileOrders(
  existing: readonly TaskOrder[],
  events: readonly CalendarEvent[],
  overrides: Readonly<Record<string, TaskType>>,
  now: Date
): TaskOrder[] {
  const nowMs = now.getTime();
  const byEvent = new Map(existing.map((o) => [o.eventId, o]));
  const seen = new Set<string>();
  const result: TaskOrder[] = [];

  for (const event of events) {
    seen.add(event.id);
    const prev = byEvent.get(event.id);
    const override = overrides[event.id];
    const type = override ?? classifyTask(event.title);

    if (!prev) {
      if (new Date(event.endIso).getTime() < nowMs) continue;
      result.push({
        eventId: event.id,
        type,
        title: event.title,
        due: event.startIso,
        status: 'open',
        ...(override ? { typeOverridden: true } : {}),
      });
      continue;
    }

    result.push({
      ...prev,
      type,
      title: event.title,
      due: event.startIso,
      status: prev.status === 'cancelled' ? 'open' : prev.status,
      ...(override ? { typeOverridden: true } : {}),
    });
  }

  for (const prev of existing) {
    if (seen.has(prev.eventId)) continue;
    result.push(prev.status === 'open' ? { ...prev, status: 'cancelled' } : prev);
  }

  return result.sort((a, b) => new Date(a.due).getTime() - new Date(b.due).getTime());
}

export function friendlyDue(dueIso: string, now: Date): string {
  const diff = new Date(dueIso).getTime() - now.getTime();
  if (diff <= 0) return 'now';
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < hour) return `in ${Math.max(1, Math.floor(diff / minute))} min`;
  if (diff < day) {
    const h = Math.floor(diff / hour);
    return `in ${h} ${h === 1 ? 'hour' : 'hours'}`;
  }
  const days = Math.round(diff / day);
  return days <= 1 ? 'tomorrow' : `in ${days} days`;
}

const STOP_WORDS = new Set(['pdf', 'notes', 'note', 'the', 'and', 'for', 'final', 'week']);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,4}$/, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

/** Suggest the shelf module whose keywords or file name share a word with the order title. */
export function suggestModuleId(
  order: Pick<TaskOrder, 'title'>,
  shelf: readonly ModuleMeta[]
): string | null {
  const titleWords = new Set(words(order.title));
  let best: { id: string; score: number } | null = null;
  for (const mod of shelf) {
    const candidate = new Set([...words(mod.name), ...mod.keywords.flatMap(words)]);
    let score = 0;
    for (const w of candidate) if (titleWords.has(w)) score += 1;
    if (score > 0 && (!best || score > best.score)) best = { id: mod.id, score };
  }
  return best?.id ?? null;
}

/** Orders that are open, soonest first. */
export function openOrders(orders: readonly TaskOrder[]): TaskOrder[] {
  return orders.filter((o) => o.status === 'open');
}

export function countDeadlinesSoon(orders: readonly TaskOrder[], now: Date): number {
  const limit = now.getTime() + 48 * 60 * 60 * 1000;
  return orders.filter((o) => {
    if (o.status !== 'open' || o.type === 'activity') return false;
    const due = new Date(o.due).getTime();
    return due >= now.getTime() - 60 * 60 * 1000 && due <= limit;
  }).length;
}
