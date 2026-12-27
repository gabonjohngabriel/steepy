import type { TaskOrder } from '@/features/wellness/types';
import type { NoteQuizQuestion, StudyQaCard } from '../types/study.types';
import type { StudyNote } from '../types/study.types';
import { questionWeight, type QuizStat } from './reviewScheduler';
import { TASK_TYPE_LABEL, friendlyDue } from '@/features/wellness/engine';

export const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'your',
  'have',
  'will',
  'into',
  'when',
  'than',
  'then',
  'them',
  'they',
  'were',
  'been',
  'more',
  'also',
  'only',
  'each',
  'over',
  'before',
  'after',
  'about',
  'their',
  'there',
  'where',
  'which',
  'while',
  'should',
  'could',
  'would',
  'being',
  'between',
  'during',
]);

/**
 * Forgiving answer normalization: trims, lowercases, collapses whitespace,
 * and strips leading/trailing punctuation.
 */
export function normalizeQuizAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^[`"'([{]+|[`"'.)\]}!?.,;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkQuizAnswer(
  question: Pick<NoteQuizQuestion, 'answer'> &
    Partial<Pick<NoteQuizQuestion, 'format' | 'choices' | 'matchingPairs'>>,
  userInput: string
): boolean {
  if (question.format === 'matching') {
    const submitted = parseMatchingMapping(userInput);
    if (!submitted || submitted.size === 0) return false;

    const expected = new Map<string, string>();
    if (question.matchingPairs && question.matchingPairs.length > 0) {
      for (const pair of question.matchingPairs) {
        expected.set(normalizeQuizAnswer(pair.term), normalizeQuizAnswer(pair.definition));
      }
    } else {
      const parsedAnswer = parseMatchingMapping(question.answer);
      if (!parsedAnswer || parsedAnswer.size === 0) return false;
      for (const [k, v] of parsedAnswer) {
        expected.set(k, v);
      }
    }

    if (expected.size === 0 || submitted.size !== expected.size) return false;
    for (const [termKey, defKey] of expected) {
      if (submitted.get(termKey) !== defKey) return false;
    }
    return true;
  }

  const expected = normalizeQuizAnswer(question.answer);
  const actual = normalizeQuizAnswer(userInput);
  if (!expected || !actual) return false;
  if (actual === expected) return true;

  if (question.format === 'multiple_choice') {
    if (question.choices && question.choices.length > 0) {
      const idx = /^[1-4]$/.test(actual)
        ? Number(actual) - 1
        : /^[a-d]$/.test(actual)
          ? actual.charCodeAt(0) - 97
          : -1;
      if (idx >= 0 && idx < question.choices.length) {
        return normalizeQuizAnswer(question.choices[idx]) === expected;
      }
    }
    return false;
  }

  // Forgiving article-stripping and small typo tolerance for identification / fill_blank
  const stripArticle = (s: string) => s.replace(/^(?:a|an|the)\s+/, '');
  const expectedBare = stripArticle(expected);
  const actualBare = stripArticle(actual);
  if (actualBare === expectedBare) return true;

  if (expectedBare.length >= 6 && actualBare.length >= 5) {
    const maxDist = expectedBare.length >= 12 ? 2 : 1;
    return levenshteinDistance(actualBare, expectedBare) <= maxDist;
  }

  return false;
}

function parseMatchingMapping(raw: string): Map<string, string> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const map = new Map<string, string>();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v !== 'string') return null;
        const nk = normalizeQuizAnswer(k);
        const nv = normalizeQuizAnswer(v);
        if (!nk || !nv) return null;
        map.set(nk, nv);
      }
      return map.size > 0 ? map : null;
    } catch {
      return null;
    }
  }

  // Pipe-delimited "term=def|term=def" format
  const segments = trimmed.split('|').map((s) => s.trim()).filter(Boolean);
  if (segments.length === 0) return null;
  for (const segment of segments) {
    const eqIdx = segment.indexOf('=');
    if (eqIdx <= 0 || eqIdx >= segment.length - 1) return null;
    const nk = normalizeQuizAnswer(segment.slice(0, eqIdx));
    const nv = normalizeQuizAnswer(segment.slice(eqIdx + 1));
    if (!nk || !nv) return null;
    map.set(nk, nv);
  }
  return map.size > 0 ? map : null;
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function uniqueStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const val of values) {
    const trimmed = val.trim();
    const key = normalizeQuizAnswer(trimmed);
    if (!trimmed || !key || seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

function buildChoicesFromPool(
  correctAnswer: string,
  explicitChoices: readonly string[] | undefined,
  distractorPool: readonly string[],
  seed: number
): string[] | undefined {
  const base = uniqueStrings([
    correctAnswer,
    ...(explicitChoices ?? []),
  ]);

  if (base.length < 4) {
    const extras = uniqueStrings(distractorPool).filter(
      (candidate) =>
        normalizeQuizAnswer(candidate) !== normalizeQuizAnswer(correctAnswer) &&
        !base.some((b) => normalizeQuizAnswer(b) === normalizeQuizAnswer(candidate))
    );
    for (let i = 0; i < extras.length && base.length < 4; i++) {
      base.push(extras[(seed + i) % extras.length]);
    }
  }

  if (base.length < 2) {
    return undefined;
  }

  // Deterministic rotation so the correct answer isn't always first
  const capped = base.slice(0, 4);
  const offset = seed % capped.length;
  return [...capped.slice(offset), ...capped.slice(0, offset)];
}

function collectNoteAnswerPool(notes: readonly StudyNote[]): string[] {
  const pool: string[] = [];
  for (const note of notes) {
    if (note.qaCards) {
      for (const card of note.qaCards) {
        if (card.answer.trim()) pool.push(card.answer.trim());
        if (card.choices) {
          for (const c of card.choices) {
            if (c.trim()) pool.push(c.trim());
          }
        }
      }
    }
    for (const tag of note.tags) {
      if (tag.trim()) pool.push(tag.trim());
    }
    const lines = note.content.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      const eqMatch = trimmed.match(/^(.+?)\s*=\s*(.+)$/);
      if (eqMatch && eqMatch[2].trim().length <= 40) {
        pool.push(eqMatch[2].trim());
      }
      const colonMatch = trimmed.match(/^([^:]{2,40}):\s+(.{3,120})$/);
      if (colonMatch && !/^q$/i.test(colonMatch[1].trim()) && !/^a$/i.test(colonMatch[1].trim())) {
        pool.push(colonMatch[1].trim());
      }
    }
  }
  return uniqueStrings(pool);
}

function extractQuestionsFromNote(
  note: StudyNote,
  answerPool: readonly string[]
): NoteQuizQuestion[] {
  const results: NoteQuizQuestion[] = [];
  const usedPrompts = new Set<string>();

  const pushUnique = (q: NoteQuizQuestion) => {
    const key = normalizeQuizAnswer(q.prompt);
    if (!key || !normalizeQuizAnswer(q.answer) || usedPrompts.has(key)) return;
    usedPrompts.add(key);
    results.push(q);
  };

  // 1. Explicit Q&A Cards
  if (note.qaCards && note.qaCards.length > 0) {
    note.qaCards.forEach((card: StudyQaCard, idx: number) => {
      if (!card.prompt.trim() || !card.answer.trim()) return;
      const seed = note.id.length + idx * 7 + card.prompt.length;
      const choices =
        card.format === 'multiple_choice'
          ? buildChoicesFromPool(card.answer, card.choices, answerPool, seed)
          : undefined;

      pushUnique({
        id: `qa-${note.id}-${card.id}`,
        format: card.format === 'multiple_choice' && !choices ? 'identification' : card.format,
        prompt: card.prompt.trim(),
        answer: card.answer.trim(),
        choices,
        sourceTitle: note.title,
        sourceExcerpt: `${card.prompt.trim()} -> ${card.answer.trim()}`,
        sourceKind: 'note',
      });
    });
  }

  // 2. Auto-parsed lines in note.content
  const lines = note.content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // 2a. "Q: ... / A: ..." (same line or consecutive lines)
    const inlineQa = line.match(/^Q:\s*(.+?)\s*(?:\/|\|)\s*A:\s*(.+)$/i);
    if (inlineQa) {
      const prompt = inlineQa[1].trim();
      const answer = inlineQa[2].trim();
      pushUnique({
        id: `parsed-qa-${note.id}-${i}`,
        format: 'identification',
        prompt,
        answer,
        sourceTitle: note.title,
        sourceExcerpt: line,
        sourceKind: 'note',
      });
      continue;
    }

    const qLine = line.match(/^Q:\s*(.+)$/i);
    if (qLine && i + 1 < lines.length) {
      const aLine = lines[i + 1].match(/^A:\s*(.+)$/i);
      if (aLine) {
        pushUnique({
          id: `parsed-qa-pair-${note.id}-${i}`,
          format: 'identification',
          prompt: qLine[1].trim(),
          answer: aLine[1].trim(),
          sourceTitle: note.title,
          sourceExcerpt: `${line} ${lines[i + 1]}`,
          sourceKind: 'note',
        });
        i += 1;
        continue;
      }
    }

    // 2b. Equations / formulas: "X = Y" (e.g. "1 + 1 = 2" or "F = ma")
    const eqMatch = line.match(/^([^=]{2,60})\s*=\s*([^=]{1,40})$/);
    if (eqMatch) {
      const lhs = eqMatch[1].replace(/^[-*•\d.)\s]+/, '').trim();
      const rhs = eqMatch[2].replace(/[.;]+$/, '').trim();
      if (lhs && rhs) {
        pushUnique({
          id: `parsed-eq-${note.id}-${i}`,
          format: 'fill_blank',
          prompt: `${lhs} = _____`,
          answer: rhs,
          sourceTitle: note.title,
          sourceExcerpt: line,
          sourceKind: 'note',
        });
        continue;
      }
    }

    // 2c. "Term: Definition" or "Term - Definition"
    const defMatch = line.match(
      /^(?:[-*•]\s*)?([A-Za-z0-9][A-Za-z0-9\s/-]{1,36})(?::\s+|\s+-\s+)(.{8,180})$/
    );
    if (defMatch) {
      const term = defMatch[1].trim();
      const definition = defMatch[2].trim();
      if (!/^(q|a|note|tip|remember)$/i.test(term)) {
        const seed = note.id.length + i * 5;
        const choices = buildChoicesFromPool(term, undefined, answerPool, seed);
        pushUnique({
          id: `parsed-def-${note.id}-${i}`,
          format: choices && choices.length >= 2 ? 'multiple_choice' : 'identification',
          prompt: `Which term from "${note.title}" matches: "${definition}"?`,
          answer: term,
          choices,
          sourceTitle: note.title,
          sourceExcerpt: line,
          sourceKind: 'note',
        });
        continue;
      }
    }
  }

  // 3. Smart fill-in-the-blank from real sentences/bullets if no parsed content yet (or up to 2 extra)
  let blankCount = 0;
  for (let i = 0; i < lines.length && blankCount < 2; i++) {
    const cleaned = lines[i].replace(/^[-*•\d.)\s]+/, '').trim();
    if (cleaned.length < 24 || cleaned.length > 220) continue;

    // Pick a distinctive word (prefer numbers/uppercase acronyms/longer terms)
    const tokens = cleaned.match(/\b[A-Za-z0-9-]{4,}\b/g) ?? [];
    const candidate =
      tokens.find((t) => /\d/.test(t) || /^[A-Z]{2,}/.test(t)) ??
      tokens.find((t) => !STOP_WORDS.has(t.toLowerCase()) && t.length >= 6);

    if (!candidate) continue;

    const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const masked = cleaned.replace(new RegExp(`\\b${escaped}\\b`), '_____');
    if (masked === cleaned) continue;

    pushUnique({
      id: `parsed-blank-${note.id}-${i}`,
      format: 'fill_blank',
      prompt: `Fill in the blank from "${note.title}": ${masked}`,
      answer: candidate,
      sourceTitle: note.title,
      sourceExcerpt: cleaned,
      sourceKind: 'note',
    });
    blankCount += 1;
  }

  return results;
}

function extractQuestionsFromSchedule(
  orders: readonly TaskOrder[],
  now: Date
): NoteQuizQuestion[] {
  const open = orders
    .filter((o) => o.status === 'open')
    .sort((a, b) => new Date(a.due).getTime() - new Date(b.due).getTime());

  if (open.length === 0) return [];

  const results: NoteQuizQuestion[] = [];
  const allTitles = uniqueStrings(open.map((o) => o.title));

  // 1. Soonest upcoming task recall
  const soonest = open[0];
  const soonestChoices =
    allTitles.length >= 2
      ? buildChoicesFromPool(soonest.title, undefined, allTitles, open.length + 1)
      : undefined;

  results.push({
    id: `sched-soonest-${soonest.eventId}`,
    format: soonestChoices ? 'multiple_choice' : 'identification',
    prompt: 'Which upcoming task on your schedule is due soonest?',
    answer: soonest.title,
    choices: soonestChoices,
    sourceTitle: 'Your Schedule',
    sourceExcerpt: `${soonest.title} (${TASK_TYPE_LABEL[soonest.type]}) — due ${friendlyDue(soonest.due, now)}`,
    sourceKind: 'schedule',
  });

  // 2. Task type recall for up to 3 upcoming tasks
  const allTypeLabels = Object.values(TASK_TYPE_LABEL);
  for (let i = 0; i < Math.min(3, open.length); i++) {
    const task = open[i];
    const typeLabel = TASK_TYPE_LABEL[task.type];
    const choices = buildChoicesFromPool(typeLabel, undefined, allTypeLabels, i + 3);
    results.push({
      id: `sched-type-${task.eventId}`,
      format: choices ? 'multiple_choice' : 'identification',
      prompt: `What type of task is "${task.title}" on your schedule?`,
      answer: typeLabel,
      choices,
      sourceTitle: 'Your Schedule',
      sourceExcerpt: `${task.title} is tagged as ${typeLabel} (due ${friendlyDue(task.due, now)}).`,
      sourceKind: 'schedule',
    });
  }

  return results;
}

/**
 * Strictly extracts study & schedule quiz questions ONLY from the user's real
 * `studyNotes` and `taskOrders`. Never invents outside trivia.
 */
export function extractAllQuizQuestions(
  notes: readonly StudyNote[],
  orders: readonly TaskOrder[],
  now: Date = new Date()
): NoteQuizQuestion[] {
  const answerPool = collectNoteAnswerPool(notes);
  const questions: NoteQuizQuestion[] = [];

  for (const note of notes) {
    questions.push(...extractQuestionsFromNote(note, answerPool));
  }
  questions.push(...extractQuestionsFromSchedule(orders, now));

  return questions;
}

/**
 * Picks a grounded quiz question from the user's notes, schedule, or PDF modules.
 * Returns `null` if the combined pool is empty.
 * Applies Leitner-box weighting when `stats` is provided.
 */
export function pickRandomQuizQuestion(
  notes: readonly StudyNote[],
  orders: readonly TaskOrder[],
  rng: () => number = Math.random,
  recentIds: readonly string[] = [],
  moduleQuestions?: readonly NoteQuizQuestion[],
  stats?: Record<string, QuizStat>,
  now: Date = new Date()
): NoteQuizQuestion | null {
  const all = [
    ...extractAllQuizQuestions(notes, orders, now),
    ...(moduleQuestions ?? []),
  ];
  if (all.length === 0) return null;

  const recentSet = new Set(recentIds);
  const fresh = all.filter((q) => !recentSet.has(q.id));
  const basePool = fresh.length > 0 ? fresh : all;

  // Preserve variety across all 4 formats by avoiding consecutive identical formats
  const lastRecentId = recentIds.length > 0 ? recentIds[recentIds.length - 1] : undefined;
  const lastQuestion = lastRecentId ? all.find((q) => q.id === lastRecentId) : undefined;
  const varied = lastQuestion
    ? basePool.filter((q) => q.format !== lastQuestion.format)
    : basePool;
  const pool = varied.length > 0 ? varied : basePool;

  const raw = rng();
  const safeRng = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999, raw)) : 0;

  let totalWeight = 0;
  for (const q of pool) {
    totalWeight += questionWeight(stats?.[q.id]);
  }
  if (totalWeight <= 0) {
    const idx = Math.floor(safeRng * pool.length);
    return pool[idx] ?? pool[0];
  }

  let cursor = safeRng * totalWeight;
  for (const q of pool) {
    cursor -= questionWeight(stats?.[q.id]);
    if (cursor < 0) {
      return q;
    }
  }
  return pool[pool.length - 1] ?? pool[0];
}
