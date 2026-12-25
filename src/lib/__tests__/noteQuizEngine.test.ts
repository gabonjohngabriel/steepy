import { describe, expect, it } from 'vitest';
import {
  STOP_WORDS,
  checkQuizAnswer,
  extractAllQuizQuestions,
  normalizeQuizAnswer,
  pickRandomQuizQuestion,
} from '../noteQuizEngine';
import { SAMPLE_STUDY_NOTES } from '../notesData';
import type { TaskOrder } from '../../types/brew';
import type { StudyNote } from '../../types/wellness';

const HOUR = 3_600_000;

function makeOrder(
  eventId: string,
  title: string,
  type: TaskOrder['type'],
  hoursAhead: number
): TaskOrder {
  return {
    eventId,
    title,
    type,
    due: new Date(Date.now() + hoursAhead * HOUR).toISOString(),
    status: 'open',
  };
}

describe('noteQuizEngine (strict user-grounded study & schedule quizzes)', () => {
  it('returns null and zero questions when user has NO notes and NO open schedule tasks (never invents trivia)', () => {
    expect(extractAllQuizQuestions([], [])).toEqual([]);
    expect(pickRandomQuizQuestion([], [])).toBeNull();

    // Done/cancelled tasks also yield 0 questions
    const doneOnly: TaskOrder[] = [
      {
        eventId: 'done-1',
        title: 'Old Exam',
        type: 'exam',
        due: new Date(Date.now() + HOUR).toISOString(),
        status: 'done',
      },
    ];
    expect(pickRandomQuizQuestion([], doneOnly)).toBeNull();
  });

  it('supports explicit qaCards across multiple_choice, fill_blank, and identification formats', () => {
    const questions = extractAllQuizQuestions(SAMPLE_STUDY_NOTES, []);
    const ada = questions.find((q) => q.prompt.includes('first programmer'));
    const math = questions.find((q) => q.prompt.includes('1 + 1'));
    const bfs = questions.find((q) => q.answer === 'BFS');

    expect(ada).toBeDefined();
    expect(ada?.format).toBe('identification');
    expect(ada?.answer).toBe('Ada Lovelace');
    expect(ada?.sourceKind).toBe('note');

    expect(math).toBeDefined();
    expect(math?.format).toBe('fill_blank');
    expect(math?.answer).toBe('2');

    expect(bfs).toBeDefined();
    expect(bfs?.format).toBe('multiple_choice');
    expect(bfs?.choices?.length).toBe(4);
    expect(bfs?.choices).toContain('BFS');
  });

  it('auto-parses Q:/A:, X = Y equations, Term: Definition, and fill-in-the-blank from plain note content', () => {
    const plainNote: StudyNote = {
      id: 'n-custom',
      title: 'Physics & Bio Notes',
      category: 'study',
      tags: ['Physics', 'Bio'],
      content: [
        'Q: What organelle powers the cell? / A: Mitochondria',
        'Force = ma',
        'Osmosis: Movement of water molecules across a semipermeable membrane',
        '- Photosynthesis converts sunlight into chemical energy inside chloroplasts.',
      ].join('\n'),
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      readCount: 0,
    };

    const questions = extractAllQuizQuestions([plainNote], []);
    expect(questions.some((q) => q.answer === 'Mitochondria')).toBe(true);
    expect(
      questions.some((q) => q.format === 'fill_blank' && q.answer === 'ma')
    ).toBe(true);
    expect(questions.some((q) => q.answer === 'Osmosis')).toBe(true);
    expect(
      questions.some(
        (q) =>
          q.format === 'fill_blank' &&
          q.prompt.includes('_____') &&
          q.sourceTitle === 'Physics & Bio Notes'
      )
    ).toBe(true);
  });

  it('generates grounded Schedule recall questions from open taskOrders', () => {
    const orders = [
      makeOrder('e1', 'Organic Chem Midterm', 'exam', 4),
      makeOrder('e2', 'History Essay Draft', 'deadline', 24),
    ];
    const questions = extractAllQuizQuestions([], orders);
    expect(questions.length).toBeGreaterThanOrEqual(2);
    expect(questions.every((q) => q.sourceKind === 'schedule')).toBe(true);

    const soonest = questions.find((q) => q.prompt.includes('due soonest'));
    expect(soonest?.answer).toBe('Organic Chem Midterm');
    expect(soonest?.choices).toContain('Organic Chem Midterm');
    expect(soonest?.choices).toContain('History Essay Draft');
  });

  it('normalizes and checks answers forgivingly (case, whitespace, punctuation)', () => {
    expect(normalizeQuizAnswer('  Ada   Lovelace! ')).toBe('ada lovelace');
    expect(checkQuizAnswer({ answer: 'Ada Lovelace' }, 'ada lovelace.')).toBe(
      true
    );
    expect(checkQuizAnswer({ answer: '2' }, '  2 ')).toBe(true);
    expect(checkQuizAnswer({ answer: 'BFS' }, 'bfs')).toBe(true);
    expect(checkQuizAnswer({ answer: 'Ada Lovelace' }, 'Grace Hopper')).toBe(
      false
    );
    expect(checkQuizAnswer({ answer: '2' }, '')).toBe(false);
  });

  it('avoids recently asked question IDs when fresh questions exist', () => {
    const all = extractAllQuizQuestions(SAMPLE_STUDY_NOTES, []);
    const recentIds = all.slice(0, all.length - 1).map((q) => q.id);
    const picked = pickRandomQuizQuestion(
      SAMPLE_STUDY_NOTES,
      [],
      () => 0,
      recentIds
    );
    expect(picked?.id).toBe(all[all.length - 1].id);
  });

  it('exports STOP_WORDS and draws from moduleQuestions when notes and schedule are empty', () => {
    expect(STOP_WORDS.has('between')).toBe(true);
    const picked = pickRandomQuizQuestion([], [], () => 0, [], [
      {
        id: 'pdf-mod-1-0',
        format: 'multiple_choice',
        prompt: 'What is div?',
        answer: 'a block-level container element.',
        choices: [
          'a block-level container element.',
          'an inline span',
          'a table row',
          'a meta tag',
        ],
        sourceTitle: 'HTML',
        sourceExcerpt: 'A div is a block-level container element.',
        sourceKind: 'pdf',
        sourcePage: 1,
      },
    ]);
    expect(picked?.id).toBe('pdf-mod-1-0');
    expect(picked?.sourceKind).toBe('pdf');
  });
});
