export type QuizStat = {
  box: 1 | 2 | 3;
  seen: number;
  wrong: number;
};

/**
 * Updates Leitner-box spaced repetition stats for a question.
 * Correct answers move up one box (max 3); wrong answers reset to box 1.
 */
export function recordAnswer(
  stats: Record<string, QuizStat>,
  qid: string,
  correct: boolean
): Record<string, QuizStat> {
  const prev = stats[qid];
  const nextBox: 1 | 2 | 3 = correct
    ? ((Math.min(3, (prev?.box ?? 1) + 1) as 1 | 2 | 3))
    : 1;

  return {
    ...stats,
    [qid]: {
      box: nextBox,
      seen: (prev?.seen ?? 0) + 1,
      wrong: (prev?.wrong ?? 0) + (correct ? 0 : 1),
    },
  };
}

/**
 * Sampling weight for a question based on its Leitner box.
 * Unseen = 3, box 1 = 4, box 2 = 2, box 3 = 1.
 */
export function questionWeight(stat: QuizStat | undefined): number {
  if (!stat) return 3;
  switch (stat.box) {
    case 1:
      return 4;
    case 2:
      return 2;
    case 3:
      return 1;
  }
}
