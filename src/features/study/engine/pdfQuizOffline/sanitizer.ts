import type { PdfPageText } from '../pdfText';
import type { NoteQuizQuestion, QuizFormat } from '../../types/study.types';
import { normalizeQuizAnswer } from '../noteQuizEngine';
import {
  BANNED_TERM_RE,
  capitalizeFirst,
  cleanPdfPages,
  collapseDuplicatePhrases,
  escapeRegExp,
  splitCleanSentences,
  type SentenceEntry,
} from './textCleaner';
import { extractDefinitions } from './definitionExtractor';
import {
  FORMAT_ORDER,
  FORMAT_RATIOS,
  buildFourChoices,
  buildMatchingSets,
  makeClozeQuestion,
} from './questionBuilders';

export function sanitizeQuizQuestion(
  q: NoteQuizQuestion
): NoteQuizQuestion | null {
  const cleanedPrompt = collapseDuplicatePhrases(q.prompt);
  if (!cleanedPrompt) return null;

  if (q.format === 'fill_blank') {
    const answer = q.answer.trim();
    if (!answer || !cleanedPrompt.includes('_____')) return null;
    const escaped = escapeRegExp(answer);
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(cleanedPrompt)) {
      return null;
    }
    return { ...q, prompt: cleanedPrompt };
  }

  if (q.format === 'multiple_choice') {
    const whatIsMatch = cleanedPrompt.match(/^What is (.+)\?$/i);
    if (whatIsMatch) {
      const subject = whatIsMatch[1].trim();
      if (/^introduction\s+/i.test(subject)) return null;
      if (subject.split(/\s+/).filter(Boolean).length > 6) return null;
      if (BANNED_TERM_RE.test(subject)) return null;
    } else if (BANNED_TERM_RE.test(cleanedPrompt)) {
      return null;
    }
    return { ...q, prompt: cleanedPrompt };
  }

  return { ...q, prompt: cleanedPrompt };
}

/**
 * Generates deterministic offline study questions from extracted PDF page text.
 * Cleans boilerplate/code noise first, then builds a varied 4-format mix
 * (35% multiple_choice, 25% identification, 25% fill_blank, 15% matching)
 * whenever at least 3 clean definitions/concepts are available.
 */
export function generateOfflineQuestions(
  pages: readonly PdfPageText[],
  moduleName: string,
  max = 20
): NoteQuizQuestion[] {
  if (max <= 0 || pages.length === 0) return [];

  const cleanedPages = cleanPdfPages(pages);
  if (cleanedPages.length === 0) return [];

  const entries: SentenceEntry[] = [];
  for (const p of cleanedPages) {
    for (const sentence of splitCleanSentences(p.text)) {
      entries.push({ page: p.page, sentence });
    }
  }

  if (entries.length === 0) return [];

  const { definitions, clozeEntries } = extractDefinitions(entries);
  const allDefinitions = definitions.map((d) => d.definition);
  const allSentences = entries.map((e) => e.sentence);

  const pageCounters = new Map<number, number>();
  const nextIdForPage = (page: number): string => {
    const current = pageCounters.get(page) ?? 0;
    pageCounters.set(page, current + 1);
    return `pdf-${moduleName}-${page}-${current}`;
  };

  // Fallback when fewer than 3 definitions exist: preserve straightforward generation
  if (definitions.length < 3) {
    const results: NoteQuizQuestion[] = [];
    const usedPrompts = new Set<string>();

    for (let i = 0; i < definitions.length && results.length < max; i++) {
      const def = definitions[i];
      const prompt = `What is ${def.term}?`;
      const key = normalizeQuizAnswer(prompt);
      if (usedPrompts.has(key)) continue;
      usedPrompts.add(key);

      const otherDefs = allDefinitions.filter((_, idx) => idx !== i);
      results.push({
        id: nextIdForPage(def.page),
        format: 'multiple_choice',
        prompt,
        answer: def.definition,
        choices: buildFourChoices(def.definition, otherDefs, allSentences, i + def.term.length),
        sourceKind: 'pdf',
        sourceTitle: moduleName,
        sourceExcerpt: def.sentence,
        sourcePage: def.page,
      });
    }

    for (const entry of clozeEntries) {
      if (results.length >= max) break;
      const q = makeClozeQuestion(entry.sentence, moduleName, entry.page, pageCounters.get(entry.page) ?? 0);
      if (!q) continue;
      const key = normalizeQuizAnswer(q.prompt);
      if (usedPrompts.has(key)) continue;
      usedPrompts.add(key);
      q.id = nextIdForPage(entry.page);
      results.push(q);
    }

    return results
      .map((q) => sanitizeQuizQuestion(q))
      .filter((q): q is NoteQuizQuestion => q !== null);
  }

  // Build candidate pools for all 4 formats
  const mcPool: Array<{ key: string; question: Omit<NoteQuizQuestion, 'id'> }> = definitions.map(
    (def, i) => {
      const prompt = `What is ${def.term}?`;
      const otherDefs = allDefinitions.filter((_, idx) => idx !== i);
      return {
        key: normalizeQuizAnswer(prompt),
        question: {
          format: 'multiple_choice',
          prompt,
          answer: def.definition,
          choices: buildFourChoices(def.definition, otherDefs, allSentences, i + def.term.length),
          sourceKind: 'pdf',
          sourceTitle: moduleName,
          sourceExcerpt: def.sentence,
          sourcePage: def.page,
        },
      };
    }
  );

  const idPool: Array<{ key: string; question: Omit<NoteQuizQuestion, 'id'> }> = definitions.map(
    (def) => {
      const prompt = `Identify the concept: ${capitalizeFirst(def.definition)}`;
      return {
        key: normalizeQuizAnswer(prompt),
        question: {
          format: 'identification',
          prompt,
          answer: def.term,
          sourceKind: 'pdf',
          sourceTitle: moduleName,
          sourceExcerpt: def.sentence,
          sourcePage: def.page,
        },
      };
    }
  );

  const fbPool: Array<{ key: string; question: Omit<NoteQuizQuestion, 'id'> }> = [];
  for (const entry of clozeEntries) {
    const q = makeClozeQuestion(entry.sentence, moduleName, entry.page, 0);
    if (!q) continue;
    const { id: _unused, ...rest } = q;
    fbPool.push({ key: normalizeQuizAnswer(q.prompt), question: rest });
  }
  for (const def of definitions) {
    const q = makeClozeQuestion(def.sentence, moduleName, def.page, 0, def.term);
    if (!q) continue;
    const { id: _unused, ...rest } = q;
    fbPool.push({ key: normalizeQuizAnswer(q.prompt), question: rest });
  }

  const maxMatchSets = Math.max(1, Math.ceil(max * FORMAT_RATIOS.matching) + 1);
  const matchPool = buildMatchingSets(definitions, moduleName, maxMatchSets);

  const pools: Record<QuizFormat, Array<{ key: string; question: Omit<NoteQuizQuestion, 'id'> }>> = {
    multiple_choice: mcPool,
    identification: idPool,
    fill_blank: fbPool,
    matching: matchPool,
  };

  const results: NoteQuizQuestion[] = [];
  const usedKeys = new Set<string>();
  const counts: Record<QuizFormat, number> = {
    multiple_choice: 0,
    identification: 0,
    fill_blank: 0,
    matching: 0,
  };

  const popNextFrom = (format: QuizFormat): Omit<NoteQuizQuestion, 'id'> | null => {
    const pool = pools[format];
    while (pool.length > 0) {
      const candidate = pool.shift()!;
      if (usedKeys.has(candidate.key)) continue;
      usedKeys.add(candidate.key);
      return candidate.question;
    }
    return null;
  };

  let lastFormat: QuizFormat | null = null;

  // Guarantee at least one item per format up front when available (starting with MC)
  for (const initialFormat of FORMAT_ORDER) {
    if (results.length >= max) break;
    const next = popNextFrom(initialFormat);
    if (!next) continue;
    const id = nextIdForPage(next.sourcePage ?? 1);
    results.push({ id, ...next });
    counts[initialFormat] += 1;
    lastFormat = initialFormat;
  }

  // Fill remaining slots by weighted deficit (35/25/25/15) while avoiding back-to-back repeats
  while (results.length < max) {
    const slotNum = results.length + 1;
    const available = FORMAT_ORDER.filter((fmt) => pools[fmt].length > 0);
    if (available.length === 0) break;

    const preferred = available.filter((fmt) => fmt !== lastFormat);
    const candidates = preferred.length > 0 ? preferred : available;

    let chosenFormat = candidates[0];
    let bestDeficit = -Infinity;
    for (const fmt of candidates) {
      const deficit = FORMAT_RATIOS[fmt] * slotNum - counts[fmt];
      if (deficit > bestDeficit) {
        bestDeficit = deficit;
        chosenFormat = fmt;
      }
    }

    const next = popNextFrom(chosenFormat);
    if (!next) continue;
    const id = nextIdForPage(next.sourcePage ?? 1);
    results.push({ id, ...next });
    counts[chosenFormat] += 1;
    lastFormat = chosenFormat;
  }

  return results
    .map((q) => sanitizeQuizQuestion(q))
    .filter((q): q is NoteQuizQuestion => q !== null);
}

