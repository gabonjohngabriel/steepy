import type { PdfPageText } from '../pdfText';
import type { PdfStudyCard } from '../../types/study.types';
import { normalizeQuizAnswer } from '../noteQuizEngine';
import {
  BANNED_TERM_RE,
  DEFINITION_RE,
  KEEP_VERB_RE,
  LEADING_NON_TERM_RE,
  MAX_SUMMARY_LEN,
  capitalizeFirst,
  cleanPdfPages,
  deglueHeading,
  isBannerNoise,
  isCodeNoise,
  type DefinitionCandidate,
  type SentenceEntry,
  splitCleanSentences,
  truncateAnswer,
  truncateText,
} from './textCleaner';

export function normalizeTerm(raw: string): string {
  const cleaned = deglueHeading(raw)
    .replace(/^[-*•\d.)\s]+/, '')
    .replace(/^(?:a|an|the)\s+/i, '')
    .replace(/[:;,]+$/, '')
    .trim();
  return cleaned;
}

export function isValidDefinitionTerm(term: string): boolean {
  if (term.length < 2 || term.length > 48) return false;
  if (term.split(/\s+/).length > 6) return false;
  if (BANNED_TERM_RE.test(term)) return false;
  if (LEADING_NON_TERM_RE.test(term)) return false;
  if (isCodeNoise(term)) return false;
  return true;
}

export function extractDefinitions(entries: readonly SentenceEntry[]): {
  definitions: DefinitionCandidate[];
  clozeEntries: SentenceEntry[];
} {
  const definitions: DefinitionCandidate[] = [];
  const clozeEntries: SentenceEntry[] = [];
  const seenTerms = new Set<string>();

  for (const entry of entries) {
    const match = entry.sentence.match(DEFINITION_RE);
    if (match) {
      const term = normalizeTerm(match[1]);
      const verb = match[2].trim();
      const rawDef = KEEP_VERB_RE.test(verb) ? `${verb} ${match[3]}` : match[3];
      const definition = truncateAnswer(rawDef);
      const termKey = normalizeQuizAnswer(term);
      if (
        isValidDefinitionTerm(term) &&
        definition.length >= 10 &&
        !isCodeNoise(definition) &&
        !BANNED_TERM_RE.test(definition) &&
        !seenTerms.has(termKey)
      ) {
        seenTerms.add(termKey);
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

  return { definitions, clozeEntries };
}

export function extractPdfStudyCards(
  pages: readonly PdfPageText[],
  moduleName: string,
  max = 16
): PdfStudyCard[] {
  if (max <= 0 || pages.length === 0) return [];

  const cleanedPages = cleanPdfPages(pages);
  if (cleanedPages.length === 0) return [];

  const entries: SentenceEntry[] = [];
  for (const p of cleanedPages) {
    for (const sentence of splitCleanSentences(p.text)) {
      entries.push({ page: p.page, sentence });
    }
  }

  const { definitions } = extractDefinitions(entries);
  const cards: PdfStudyCard[] = [];
  const pageCounters = new Map<number, number>();

  for (const def of definitions) {
    if (cards.length >= max) break;
    const summary = truncateText(capitalizeFirst(def.definition), MAX_SUMMARY_LEN);
    if (!summary || isCodeNoise(summary) || isBannerNoise(summary)) continue;

    const idx = pageCounters.get(def.page) ?? 0;
    pageCounters.set(def.page, idx + 1);

    cards.push({
      id: `card-${moduleName}-${def.page}-${idx}`,
      term: def.term,
      summary,
      sourceTitle: moduleName,
      sourcePage: def.page,
    });
  }

  return cards;
}
