import { describe, expect, it } from 'vitest';
import type { CalendarEvent } from '../../types/burnout';
import type { TaskOrder } from '../../types/brew';
import {
  classifyTask,
  friendlyDue,
  reconcileOrders,
  suggestModuleId,
} from '../taskOrders';

const NOW = new Date('2026-12-25T10:00:00.000Z');

function ev(id: string, title: string, startIso: string, minutes = 60): CalendarEvent {
  const end = new Date(new Date(startIso).getTime() + minutes * 60_000).toISOString();
  return { id, title, startIso, endIso: end, category: 'personal', source: 'demo' };
}

const TOMORROW = '2026-12-26T09:00:00.000Z';

describe('classifyTask', () => {
  it('maps title keywords to task types', () => {
    expect(classifyTask('Statistics Quiz 3')).toBe('quiz');
    expect(classifyTask('Algorithms Final Exam')).toBe('exam');
    expect(classifyTask('Midterm Review Session')).toBe('review');
    expect(classifyTask('Capstone Report Submission Due')).toBe('deadline');
    expect(classifyTask('Machine Learning Lab')).toBe('activity');
    expect(classifyTask('')).toBe('activity');
  });

  it('prefers the most test-like keyword when several appear', () => {
    expect(classifyTask('Exam review')).toBe('exam');
  });
});

describe('reconcileOrders', () => {
  it('creates one open order per upcoming event', () => {
    const orders = reconcileOrders([], [ev('a', 'Stats Quiz', TOMORROW)], {}, NOW);
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({
      eventId: 'a',
      type: 'quiz',
      status: 'open',
      title: 'Stats Quiz',
      due: TOMORROW,
    });
  });

  it('does not create orders for events that already ended', () => {
    const past = ev('p', 'Old Lecture', '2026-12-20T09:00:00.000Z');
    expect(reconcileOrders([], [past], {}, NOW)).toEqual([]);
  });

  it('is idempotent', () => {
    const events = [ev('a', 'Stats Quiz', TOMORROW)];
    const once = reconcileOrders([], events, {}, NOW);
    expect(reconcileOrders(once, events, {}, NOW)).toEqual(once);
  });

  it('updates due date and title when an event is moved or renamed, keeping status and module', () => {
    const first = reconcileOrders([], [ev('a', 'Stats Quiz', TOMORROW)], {}, NOW);
    const linked: TaskOrder[] = first.map((o) => ({ ...o, moduleId: 'm1' }));
    const moved = '2026-12-27T14:00:00.000Z';
    const next = reconcileOrders(linked, [ev('a', 'Stats Quiz (moved)', moved)], {}, NOW);
    expect(next).toHaveLength(1);
    expect(next[0].due).toBe(moved);
    expect(next[0].title).toBe('Stats Quiz (moved)');
    expect(next[0].moduleId).toBe('m1');
    expect(next[0].status).toBe('open');
  });

  it('cancels open orders whose event was deleted', () => {
    const first = reconcileOrders([], [ev('a', 'Stats Quiz', TOMORROW)], {}, NOW);
    const next = reconcileOrders(first, [], {}, NOW);
    expect(next[0].status).toBe('cancelled');
  });

  it('keeps completed orders when their event disappears', () => {
    const first = reconcileOrders([], [ev('a', 'Stats Quiz', TOMORROW)], {}, NOW);
    const done = first.map((o) => ({ ...o, status: 'done' as const }));
    const next = reconcileOrders(done, [], {}, NOW);
    expect(next[0].status).toBe('done');
  });

  it('reopens a cancelled order when its event comes back', () => {
    const first = reconcileOrders([], [ev('a', 'Stats Quiz', TOMORROW)], {}, NOW);
    const cancelled = reconcileOrders(first, [], {}, NOW);
    const back = reconcileOrders(cancelled, [ev('a', 'Stats Quiz', TOMORROW)], {}, NOW);
    expect(back[0].status).toBe('open');
  });

  it('applies user type overrides and keeps them across syncs', () => {
    const events = [ev('a', 'Machine Learning Lab', TOMORROW)];
    const orders = reconcileOrders([], events, { a: 'review' }, NOW);
    expect(orders[0].type).toBe('review');
    expect(orders[0].typeOverridden).toBe(true);
    const again = reconcileOrders(orders, events, { a: 'review' }, NOW);
    expect(again[0].type).toBe('review');
  });

  it('reclassifies from the title when the title changes and there is no override', () => {
    const first = reconcileOrders([], [ev('a', 'Study block', TOMORROW)], {}, NOW);
    const next = reconcileOrders(first, [ev('a', 'Study block - Quiz', TOMORROW)], {}, NOW);
    expect(next[0].type).toBe('quiz');
  });

  it('sorts by due date', () => {
    const orders = reconcileOrders(
      [],
      [
        ev('late', 'B', '2026-12-28T09:00:00.000Z'),
        ev('soon', 'A', '2026-12-25T12:00:00.000Z'),
      ],
      {},
      NOW
    );
    expect(orders.map((o) => o.eventId)).toEqual(['soon', 'late']);
  });
});

describe('friendlyDue', () => {
  it('phrases due dates in friendly words', () => {
    expect(friendlyDue('2026-12-25T10:45:00.000Z', NOW)).toBe('in 45 min');
    expect(friendlyDue('2026-12-25T15:00:00.000Z', NOW)).toBe('in 5 hours');
    expect(friendlyDue('2026-12-26T10:00:00.000Z', NOW)).toBe('tomorrow');
    expect(friendlyDue('2026-12-27T10:00:00.000Z', NOW)).toBe('in 2 days');
    expect(friendlyDue('2026-12-25T09:00:00.000Z', NOW)).toBe('now');
  });
});

describe('suggestModuleId', () => {
  const shelf = [
    { id: 'm1', name: 'Statistics Notes.pdf', sizeBytes: 1, keywords: ['statistics'], addedAt: '' },
    { id: 'm2', name: 'Algorithms.pdf', sizeBytes: 1, keywords: [], addedAt: '' },
  ];
  it('matches by keyword or file name words', () => {
    const order = { eventId: 'a', type: 'quiz', title: 'Statistics Quiz', due: TOMORROW, status: 'open' } as const;
    expect(suggestModuleId(order, shelf)).toBe('m1');
    expect(
      suggestModuleId({ ...order, title: 'Algorithms Final Exam' }, shelf)
    ).toBe('m2');
    expect(suggestModuleId({ ...order, title: 'Chemistry Quiz' }, shelf)).toBeNull();
  });
});
