import { describe, expect, it } from 'vitest';
import { pickRandomQuizQuestion } from '../engine/noteQuizEngine';
import { questionWeight, recordAnswer, type QuizStat } from '../engine/reviewScheduler';
import type  { NoteQuizQuestion } from '../types/study.types';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('reviewScheduler', () => {
  it('moves up one box on correct answers up to box 3 and resets to box 1 on wrong', () => {
    const s0: Record<string, QuizStat> = {};

    const s1 = recordAnswer(s0, 'q1', true);
    expect(s1.q1).toEqual({ box: 2, seen: 1, wrong: 0 });
    expect(s0).toEqual({}); // immutable

    const s2 = recordAnswer(s1, 'q1', true);
    expect(s2.q1).toEqual({ box: 3, seen: 2, wrong: 0 });

    const s3 = recordAnswer(s2, 'q1', true);
    expect(s3.q1).toEqual({ box: 3, seen: 3, wrong: 0 });

    const s4 = recordAnswer(s3, 'q1', false);
    expect(s4.q1).toEqual({ box: 1, seen: 4, wrong: 1 });

    const s5 = recordAnswer(s4, 'q1', true);
    expect(s5.q1).toEqual({ box: 2, seen: 5, wrong: 1 });
  });

  it('returns expected Leitner weights for unseen and boxes 1-3', () => {
    expect(questionWeight(undefined)).toBe(3);
    expect(questionWeight({ box: 1, seen: 1, wrong: 1 })).toBe(4);
    expect(questionWeight({ box: 2, seen: 1, wrong: 0 })).toBe(2);
    expect(questionWeight({ box: 3, seen: 2, wrong: 0 })).toBe(1);
  });

  it('weighted pick favors box 1', () => {
    const questions: NoteQuizQuestion[] = [
      {
        id: 'q-box1',
        format: 'identification',
        prompt: 'Box 1 question',
        answer: 'A1',
        sourceTitle: 'Mod',
        sourceExcerpt: 'Excerpt 1',
        sourceKind: 'pdf',
      },
      {
        id: 'q-box3',
        format: 'identification',
        prompt: 'Box 3 question',
        answer: 'A3',
        sourceTitle: 'Mod',
        sourceExcerpt: 'Excerpt 3',
        sourceKind: 'pdf',
      },
    ];

    const stats: Record<string, QuizStat> = {
      'q-box1': { box: 1, seen: 2, wrong: 2 },
      'q-box3': { box: 3, seen: 4, wrong: 0 },
    };

    const rng = makeSeededRng(42);
    let box1Count = 0;
    let box3Count = 0;

    for (let i = 0; i < 1000; i++) {
      const picked = pickRandomQuizQuestion([], [], rng, [], questions, stats);
      if (picked?.id === 'q-box1') box1Count += 1;
      if (picked?.id === 'q-box3') box3Count += 1;
    }

    expect(box1Count + box3Count).toBe(1000);
    expect(box1Count).toBeGreaterThan(box3Count * 3);
  });
});
