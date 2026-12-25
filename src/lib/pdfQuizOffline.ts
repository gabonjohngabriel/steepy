import type { NoteQuizQuestion } from '../types/quiz';
import { STOP_WORDS, normalizeQuizAnswer } from './noteQuizEngine';
import type { PdfPageText } from './pdfText';

const DEFINITION_RE = /^(.{2,60}?)\s+(is|are|refers to|means|defines)\s+(.{10,})$/i;
const MIN_SENTENCE_LEN = 40;
const MAX_SENTENCE_LEN = 220;
const MAX_ANSWER_LEN = 120;

const FALLBACK_DISTRACTORS = [
  'a temporary placeholder with no defined behavior in this module.',
  'an unrelated process outside the scope of this section.',
  'a deprecated rule replaced by manual configuration.',
  'a decorative label that does not affect runtime results.',
];

interface SentenceEntry {
  page: number;
  sentence: string;
}

interface DefinitionCandidate {
  page: number;
  sentence: string;
  term: string;
  definition: string;
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= MIN_SENTENCE_LEN && s.length <= MAX_SENTENCE_LEN);
}

function normalizeTerm(raw: string): string {
  return raw
    .replace(/^[-*•\d.)\s]+/, '')
    .replace(/^(?:a|an|the)\s+/i, '')
    .replace(/[:;,]+$/, '')
    .trim();
}

function truncateAnswer(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= MAX_ANSWER_LEN) return trimmed;
  return `${trimmed.slice(0, MAX_ANSWER_LEN - 1).trimEnd()}…`;
}

function buildFourChoices(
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

function makeClozeQuestion(
  sentence: string,
  moduleName: string,
  page: number,
  index: number
): NoteQuizQuestion | null {
  const tokens = sentence.match(/\b[A-Za-z][A-Za-z0-9-]{4,}\b/g) ?? [];
  let best: string | null = null;

  for (const token of tokens) {
    if (STOP_WORDS.has(token.toLowerCase())) continue;
    if (!best || token.length > best.length) {
      best = token;
    }
  }

  if (!best) return null;

  const escaped = best.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const masked = sentence.replace(new RegExp(`\\b${escaped}\\b`), '_____');
  if (masked === sentence) return null;

  return {
    id: `pdf-${moduleName}-${page}-${index}`,
    format: 'fill_blank',
    prompt: masked,
    answer: best,
    sourceKind: 'pdf',
    sourceTitle: moduleName,
    sourceExcerpt: sentence,
    sourcePage: page,
  };
}

/**
 * Generates deterministic offline study questions from extracted PDF page text.
 * Definition sentences become multiple-choice questions; other sentences become
 * fill-in-the-blank cloze items using non-stop-word tokens of length >= 5.
 */
export function generateOfflineQuestions(
  pages: readonly PdfPageText[],
  moduleName: string,
  max = 20
): NoteQuizQuestion[] {
  if (max <= 0 || pages.length === 0) return [];

  const entries: SentenceEntry[] = [];
  for (const p of pages) {
    for (const sentence of splitSentences(p.text)) {
      entries.push({ page: p.page, sentence });
    }
  }

  if (entries.length === 0) return [];

  const definitions: DefinitionCandidate[] = [];
  const clozeEntries: SentenceEntry[] = [];

  for (const entry of entries) {
    const match = entry.sentence.match(DEFINITION_RE);
    if (match) {
      const term = normalizeTerm(match[1]);
      const definition = truncateAnswer(match[3]);
      if (term.length >= 2 && definition.length >= 10) {
        definitions.push({
          page: entry.page,
          sentence: entry.sentence,
          term,
          definition,
        });
        continue;
      }
    }
    clozeEntries.push(entry);
  }

  const allDefinitions = definitions.map((d) => d.definition);
  const allSentences = entries.map((e) => e.sentence);
  const results: NoteQuizQuestion[] = [];
  const usedPrompts = new Set<string>();
  const pageCounters = new Map<number, number>();

  const nextIndexForPage = (page: number): number => {
    const current = pageCounters.get(page) ?? 0;
    pageCounters.set(page, current + 1);
    return current;
  };

  for (let i = 0; i < definitions.length && results.length < max; i++) {
    const def = definitions[i];
    const prompt = `What is ${def.term}?`;
    const promptKey = normalizeQuizAnswer(prompt);
    if (usedPrompts.has(promptKey)) continue;
    usedPrompts.add(promptKey);

    const otherDefs = allDefinitions.filter((_, idx) => idx !== i);
    const choices = buildFourChoices(
      def.definition,
      otherDefs,
      allSentences,
      i + def.term.length
    );

    const pageIdx = nextIndexForPage(def.page);
    results.push({
      id: `pdf-${moduleName}-${def.page}-${pageIdx}`,
      format: 'multiple_choice',
      prompt,
      answer: def.definition,
      choices,
      sourceKind: 'pdf',
      sourceTitle: moduleName,
      sourceExcerpt: def.sentence,
      sourcePage: def.page,
    });
  }

  for (const entry of clozeEntries) {
    if (results.length >= max) break;
    const pageIdx = nextIndexForPage(entry.page);
    const q = makeClozeQuestion(entry.sentence, moduleName, entry.page, pageIdx);
    if (!q) continue;
    const promptKey = normalizeQuizAnswer(q.prompt);
    if (usedPrompts.has(promptKey)) continue;
    usedPrompts.add(promptKey);
    results.push(q);
  }

  return results;
}
