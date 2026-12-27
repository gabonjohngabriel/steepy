import type { MatchingPair, NoteQuizQuestion, QuizFormat } from '../../types/study.types';
import { STOP_WORDS, normalizeQuizAnswer } from '../noteQuizEngine';
import {
  CLOZE_BOILERPLATE_WORDS,
  FALLBACK_DISTRACTORS,
  escapeRegExp,
  isSyllabusObjectiveSentence,
  normalizeToken,
  type DefinitionCandidate,
  truncateAnswer,
} from './textCleaner';

export function buildFourChoices(
  answer: string,
  otherDefinitions: readonly string[],
  otherSentences: readonly string[],
  seed: number
): string[] {
  const seen = new Set<string>([normalizeQuizAnswer(answer)]);
  const choices: string[] = [answer];

  const tryAdd = (pool: readonly string[]) => {
    if (pool.length === 0 || choices.length >= 4) return;
    for (let i = 0; i < pool.length && choices.length < 4; i++) {
      const candidate = truncateAnswer(pool[(seed + i) % pool.length]);
      const key = normalizeQuizAnswer(candidate);
      if (!candidate || !key || seen.has(key)) continue;
      seen.add(key);
      choices.push(candidate);
    }
  };

  tryAdd(otherDefinitions);
  tryAdd(otherSentences);
  tryAdd(FALLBACK_DISTRACTORS);

  const offset = seed % choices.length;
  return [...choices.slice(offset), ...choices.slice(0, offset)];
}

export function isClozeSafe(sentence: string, target: string): boolean {
  const trimmed = target.trim();
  if (trimmed.length < 3) return false;
  const lower = trimmed.toLowerCase();
  if (STOP_WORDS.has(lower) || CLOZE_BOILERPLATE_WORDS.has(lower)) return false;

  const words = lower.split(/\s+/);
  if (words.some((w) => CLOZE_BOILERPLATE_WORDS.has(w))) return false;

  const escaped = escapeRegExp(trimmed);
  const matcher = new RegExp(`\\b${escaped}\\b`, 'i');
  if (!matcher.test(sentence)) return false;

  const masked = sentence.replace(matcher, '_____');
  if (masked === sentence) return false;

  // Reject if the blanked target still appears verbatim elsewhere in the prompt
  return !new RegExp(`\\b${escaped}\\b`, 'i').test(masked);
}

export function makeClozeQuestion(
  sentence: string,
  moduleName: string,
  page: number,
  index: number,
  preferredTarget?: string
): NoteQuizQuestion | null {
  if (isSyllabusObjectiveSentence(sentence)) return null;

  let chosen: string | null = null;

  if (preferredTarget && isClozeSafe(sentence, preferredTarget)) {
    chosen = preferredTarget.trim();
  }

  if (!chosen) {
    const tokens = (sentence.match(/\b[A-Za-z][A-Za-z0-9-]{4,}\b/g) ?? [])
      .filter((token) => isClozeSafe(sentence, token))
      .sort((a, b) => b.length - a.length);
    chosen = tokens[0] ?? null;
  }

  if (!chosen) return null;

  const escaped = escapeRegExp(chosen);
  const masked = sentence.replace(new RegExp(`\\b${escaped}\\b`, 'i'), '_____');
  if (masked === sentence || new RegExp(`\\b${escaped}\\b`, 'i').test(masked)) {
    return null;
  }

  // Extra guard: never emit "_____ <SameWord>"
  if (/^_____\s+/i.test(masked)) {
    const firstAfterBlank = masked.slice(6).trim().split(/\s+/)[0] ?? '';
    if (normalizeToken(firstAfterBlank) === normalizeToken(chosen)) {
      return null;
    }
  }

  return {
    id: `pdf-${moduleName}-${page}-${index}`,
    format: 'fill_blank',
    prompt: masked,
    answer: chosen,
    sourceKind: 'pdf',
    sourceTitle: moduleName,
    sourceExcerpt: sentence,
    sourcePage: page,
  };
}

export const FORMAT_RATIOS: Record<QuizFormat, number> = {
  multiple_choice: 0.35,
  identification: 0.25,
  fill_blank: 0.25,
  matching: 0.15,
};

export const FORMAT_ORDER: readonly QuizFormat[] = [
  'multiple_choice',
  'identification',
  'fill_blank',
  'matching',
];

export function buildMatchingSets(
  definitions: readonly DefinitionCandidate[],
  moduleName: string,
  maxSets: number
): Array<{ key: string; question: Omit<NoteQuizQuestion, 'id'> }> {
  if (definitions.length < 3 || maxSets <= 0) return [];

  const sets: Array<{ key: string; question: Omit<NoteQuizQuestion, 'id'> }> = [];
  const seenKeys = new Set<string>();
  const startIndices: number[] = [];

  // Prefer non-overlapping triplets first, then offset triplets if more sets requested
  for (let i = 0; i + 2 < definitions.length; i += 3) {
    startIndices.push(i);
  }
  if (definitions.length >= 3) {
    for (let i = 0; i < definitions.length; i++) {
      if (!startIndices.includes(i)) startIndices.push(i);
    }
  }

  for (const start of startIndices) {
    if (sets.length >= maxSets) break;
    const picked: DefinitionCandidate[] = [];
    const usedTerms = new Set<string>();
    const usedDefs = new Set<string>();

    for (let offset = 0; offset < definitions.length && picked.length < 3; offset++) {
      const candidate = definitions[(start + offset) % definitions.length];
      const tKey = normalizeQuizAnswer(candidate.term);
      const dKey = normalizeQuizAnswer(candidate.definition);
      if (usedTerms.has(tKey) || usedDefs.has(dKey)) continue;
      usedTerms.add(tKey);
      usedDefs.add(dKey);
      picked.push(candidate);
    }

    if (picked.length !== 3) continue;

    const sig = picked
      .map((p) => normalizeQuizAnswer(p.term))
      .sort()
      .join('|');
    if (seenKeys.has(sig)) continue;
    seenKeys.add(sig);

    const pairs: MatchingPair[] = picked.map((p, idx) => ({
      id: `pair-${idx}`,
      term: p.term,
      definition: p.definition,
    }));

    const answerMap = Object.fromEntries(pairs.map((p) => [p.term, p.definition]));
    sets.push({
      key: `matching:${sig}`,
      question: {
        format: 'matching',
        prompt: 'Match each concept to its description.',
        answer: JSON.stringify(answerMap),
        matchingPairs: pairs,
        sourceKind: 'pdf',
        sourceTitle: moduleName,
        sourceExcerpt: picked.map((p) => p.sentence).join(' '),
        sourcePage: picked[0].page,
      },
    });
  }

  return sets;
}
