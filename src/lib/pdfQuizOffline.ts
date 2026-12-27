import type { MatchingPair, NoteQuizQuestion, PdfStudyCard, QuizFormat } from '../types/quiz';
import { STOP_WORDS, normalizeQuizAnswer } from './noteQuizEngine';
import type { PdfPageText } from './pdfText';

const DEFINITION_RE =
  /^(.{2,60}?)\s+(is|are|refers to|means|defines|allows|enables|represents|provides|bundles|hides|initializes|handles|inherits|extends)\s+(.{10,})$/i;
const KEEP_VERB_RE = /^(?:allows|enables|represents|provides|bundles|hides|initializes|handles|inherits|extends)$/i;

const MIN_SENTENCE_LEN = 32;
const MAX_SENTENCE_LEN = 240;
const MAX_ANSWER_LEN = 120;
const MAX_SUMMARY_LEN = 180;

const SYLLABUS_OBJECTIVE_VERBS = new Set([
  'differentiate',
  'implement',
  'describe',
  'explain',
  'identify',
  'demonstrate',
  'analyze',
  'apply',
  'understand',
  'evaluate',
  'compare',
  'contrast',
  'summarize',
  'discuss',
  'define',
  'create',
  'design',
]);

const CLOZE_BOILERPLATE_WORDS = new Set([
  'information',
  'communication',
  'technology',
  'university',
  'handout',
  'example',
  'college',
  'programming',
  'page',
  'bulacan',
  'state',
  ...SYLLABUS_OBJECTIVE_VERBS,
]);

const BANNED_TERM_RE =
  /\b(?:bulacan|university|college|handout|p\s*a\s*g\s*e|[a-z]{2,4}\s+\d{3})\b/i;

const LEADING_NON_TERM_RE =
  /^(?:it|this|that|these|those|they|we|you|he|she|there|here|however|therefore|also|moreover|furthermore|for example|in addition|example|note)\b/i;

const BANNER_PATTERNS: readonly RegExp[] = [
  /\b\d+\s*\|\s*P\s*a\s*g\s*e\b/gi,
  /\bPage\s+\d+(?:\s+of\s+\d+)?\b/gi,
  /\b\d{2}\s+Handout\s+\d+\b/gi,
  /\bHandout\s+\d+\b/gi,
  /\bBulacan\s+State\s+University\b/gi,
  /\bCollege\s+of\s+Information[^.\n]*/gi,
  /\b[A-Z]{2,4}\s+\d{3}\s*[-–][^.\n]*/g,
];

const TRAILING_ROMAN_RE = /(?:^|\s)\b(?:I|II|III|IV|V|VI|VII|VIII|IX|X)\.?$/;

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

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeToken(raw: string): string {
  return raw.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

function truncateText(raw: string, maxLen: number): string {
  const trimmed = raw.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1).trimEnd()}…`;
}

function truncateAnswer(raw: string): string {
  return truncateText(raw, MAX_ANSWER_LEN);
}

function capitalizeFirst(raw: string): string {
  if (!raw) return raw;
  return raw[0].toUpperCase() + raw.slice(1);
}

function isCodeNoise(text: string): boolean {
  if (/[{};]|=>/.test(text)) return true;
  if (/\b(?:return|int|void)\s+/.test(text)) return true;

  const noSpaces = text.replace(/\s+/g, '');
  if (noSpaces.length === 0) return true;

  const nonAlphaCount = (noSpaces.match(/[^A-Za-z]/g) ?? []).length;
  return nonAlphaCount / noSpaces.length > 0.3;
}

function isBannerNoise(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^\d+\s*\|\s*P\s*a\s*g\s*e$/i.test(trimmed)) return true;
  if (/^Page\s+\d+(?:\s+of\s+\d+)?$/i.test(trimmed)) return true;
  if (/^(?:\d{2}\s+)?Handout\s+\d+$/i.test(trimmed)) return true;
  if (/^(?:I|II|III|IV|V|VI|VII|VIII|IX|X)\.?$/.test(trimmed)) return true;
  if (BANNED_TERM_RE.test(trimmed) && trimmed.length < 140 && !/[a-z]{3,}\s+(?:is|are|refers|means|defines|allows)\s+/i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Splits single-line PDF text blobs around known university/handout banner
 * markers so regex banner removal never swallows legitimate following prose.
 */
function segmentAroundBanners(raw: string): string {
  return raw
    .replace(/(\d+\s*\|\s*P\s*a\s*g\s*e)/gi, '$1\n')
    .replace(/(\bPage\s+\d+(?:\s+of\s+\d+)?\b)/gi, '$1\n')
    .replace(/(\b\d{2}\s+Handout\s+\d+\b)/gi, '$1\n')
    .replace(/(\bBulacan\s+State\s+University\b)/gi, '\n$1')
    .replace(/(\bCollege\s+of\s+Information\b)/gi, '\n$1')
    .replace(/(\b[A-Z]{2,4}\s+\d{3}\s*[-–])/g, '\n$1')
    // Separate inline code blocks from following prose in single-line pdfjs output
    .replace(/(\}(?:\s+(?:I|II|III|IV|V|VI|VII|VIII|IX|X)\.?)?)\s+(?=[A-Z])/g, '$1\n');
}

function stripBannerRegexes(line: string): string {
  let out = line;
  for (const pattern of BANNER_PATTERNS) {
    out = out.replace(pattern, ' ');
  }
  out = out.replace(/\s+/g, ' ').trim();
  out = out.replace(TRAILING_ROMAN_RE, '').trim();
  return out;
}

function collapseDuplicatePhrases(raw: string): string {
  let out = raw;
  for (let i = 0; i < 3; i++) {
    const next = out.replace(
      /\b([A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z][A-Za-z0-9-]*){0,2})\s+\1\b/gi,
      '$1'
    );
    if (next === out) break;
    out = next;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function isSyllabusObjectiveSentence(sentence: string): boolean {
  const firstWord = normalizeToken(sentence.trim().split(/\s+/)[0] ?? '');
  return SYLLABUS_OBJECTIVE_VERBS.has(firstWord);
}

/**
 * Collapses repeated adjacent 1..3 word phrases across the entire sentence and
 * strips unpunctuated section headings glued before capitalized noun-phrase
 * definition sentences ("Introduction Object-Oriented Programming (OOP) is...",
 * "Methods A method is...", "Classes and Objects A class is...").
 */
function deglueHeading(raw: string): string {
  let out = raw.replace(/\s+/g, ' ').trim();
  out = out.replace(/^[-*•]+\s+/, '').trim();
  out = out.replace(/^\d+[.)]\s+(?=[A-Z])/, '').trim();

  // Collapse repeated adjacent 1..3 word phrases across the entire sentence
  out = collapseDuplicatePhrases(out);

  // Strip known leading section-header prefixes glued before a capitalized sentence
  const sectionPrefixMatch = out.match(
    /^(?:Introduction|Overview|Summary|Background|Objectives?|Definitions?|Topics?|Lessons?|Modules?|Chapters?|Sections?|Units?|Parts?|Review|Conclusion|Basics|Fundamentals|Concepts|Key Concepts|Learning Objectives)(?:\s*[:\-–])?\s+([A-Z][A-Za-z0-9()\-]*(?:\s+.+)?)$/
  );
  if (sectionPrefixMatch) {
    out = sectionPrefixMatch[1].trim();
  }

  // Strip unpunctuated Title/Heading glued before capitalized "A|An|The <term> <verb>..."
  const gluedMatch = out.match(
    /^([A-Z][A-Za-z0-9-]*(?:\s+(?:and|of|the|for|in|to|&|[A-Z][A-Za-z0-9-]*)){0,5})\s+((?:A|An|The)\s+[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z][A-Za-z0-9-]*){0,3}\s+(?:is|are|refers\s+to|means|defines|allows|enables|represents|provides|bundles|hides|initializes|handles|executes|stores|inherits|extends)\b.*)$/
  );
  if (gluedMatch) {
    out = gluedMatch[2].trim();
  }

  // Run repeat collapse once more in case heading removal exposed a duplicate
  out = collapseDuplicatePhrases(out);

  // Strip trailing standalone Roman numerals left after de-gluing
  out = out.replace(TRAILING_ROMAN_RE, '').trim();
  return out;
}

/**
 * Removes normalized line segments that appear identically across >= 2 pages.
 */
function stripRepeatedLines(pages: readonly PdfPageText[]): PdfPageText[] {
  if (pages.length < 2) return [...pages];

  const linePages = new Map<string, Set<number>>();
  for (const p of pages) {
    for (const line of p.text.split(/\r?\n/)) {
      const norm = line.replace(/\s+/g, ' ').trim().toLowerCase();
      if (norm.length < 8) continue;
      let set = linePages.get(norm);
      if (!set) {
        set = new Set<number>();
        linePages.set(norm, set);
      }
      set.add(p.page);
    }
  }

  const boilerplateLines = new Set<string>();
  for (const [norm, set] of linePages) {
    if (set.size >= 2) boilerplateLines.add(norm);
  }

  if (boilerplateLines.size === 0) return [...pages];

  return pages.map((p) => {
    const kept = p.text
      .split(/\r?\n/)
      .filter((line) => {
        const norm = line.replace(/\s+/g, ' ').trim().toLowerCase();
        return !norm || !boilerplateLines.has(norm);
      })
      .join('\n');
    return { page: p.page, text: kept };
  });
}

/**
 * Removes repeated whitespace-token prefixes/suffixes (length >= 4 tokens and
 * >= 24 chars) shared by >= 2 pages — catches single-line PDF headers/footers.
 */
function stripRepeatedEdges(pages: readonly PdfPageText[]): PdfPageText[] {
  if (pages.length < 2) return [...pages];

  const tokenized = pages.map((p) => {
    const rawTokens = p.text.trim().split(/\s+/).filter(Boolean);
    const normTokens = rawTokens.map(normalizeToken);
    return { page: p.page, rawTokens, normTokens };
  });

  const prefixCut = new Array<number>(pages.length).fill(0);
  const suffixCut = new Array<number>(pages.length).fill(0);

  for (let i = 0; i < tokenized.length; i++) {
    for (let j = i + 1; j < tokenized.length; j++) {
      const a = tokenized[i].normTokens;
      const b = tokenized[j].normTokens;
      const minLen = Math.min(a.length, b.length);

      // Common prefix
      let pLen = 0;
      while (pLen < minLen && a[pLen] && a[pLen] === b[pLen]) pLen++;
      if (pLen >= 4) {
        const joined = tokenized[i].rawTokens.slice(0, pLen).join(' ');
        if (joined.length >= 24 && pLen < a.length && pLen < b.length) {
          prefixCut[i] = Math.max(prefixCut[i], pLen);
          prefixCut[j] = Math.max(prefixCut[j], pLen);
        }
      }

      // Common suffix
      let sLen = 0;
      while (
        sLen < minLen &&
        a[a.length - 1 - sLen] &&
        a[a.length - 1 - sLen] === b[b.length - 1 - sLen]
      ) {
        sLen++;
      }
      if (sLen >= 4) {
        const joined = tokenized[i].rawTokens.slice(a.length - sLen).join(' ');
        if (joined.length >= 24 && sLen < a.length && sLen < b.length) {
          suffixCut[i] = Math.max(suffixCut[i], sLen);
          suffixCut[j] = Math.max(suffixCut[j], sLen);
        }
      }
    }
  }

  return tokenized.map((entry, idx) => {
    const start = prefixCut[idx];
    const end = entry.rawTokens.length - suffixCut[idx];
    if (start >= end) {
      return { page: entry.page, text: '' };
    }
    return {
      page: entry.page,
      text: entry.rawTokens.slice(start, end).join(' '),
    };
  });
}

function splitCleanSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((s) => deglueHeading(s))
    .filter((s) => s.length >= MIN_SENTENCE_LEN && s.length <= MAX_SENTENCE_LEN)
    .filter((s) => !isBannerNoise(s) && !isCodeNoise(s));
}

/**
 * Cleans raw extracted PDF pages by removing repeated cross-page boilerplate,
 * university/handout banners, trailing Roman numerals, glued section headings,
 * and code-noise lines.
 */
export function cleanPdfPages(pages: readonly PdfPageText[]): PdfPageText[] {
  if (pages.length === 0) return [];

  // Pass 1: Remove exact repeated lines & repeated edge prefixes/suffixes
  let working = stripRepeatedLines(pages);
  working = working.map((p) => ({
    page: p.page,
    text: segmentAroundBanners(p.text),
  }));
  working = stripRepeatedLines(working);

  // Pass 2: Strip known banner regexes, code noise, and de-glue headings per line/sentence
  working = working.map((p) => {
    const cleanLines: string[] = [];
    for (const rawLine of p.text.split(/\r?\n/)) {
      const stripped = stripBannerRegexes(rawLine);
      if (!stripped || isBannerNoise(stripped)) continue;

      const subSentences = splitCleanSentences(stripped);
      if (subSentences.length > 0) {
        cleanLines.push(...subSentences);
      } else {
        const deglued = deglueHeading(stripped);
        if (deglued.length >= 16 && !isBannerNoise(deglued) && !isCodeNoise(deglued)) {
          cleanLines.push(deglued);
        }
      }
    }
    return { page: p.page, text: cleanLines.join('\n') };
  });

  // Pass 3: Cross-page line and edge-token dedup after banner stripping
  working = stripRepeatedLines(working);
  working = stripRepeatedEdges(
    working.map((p) => ({
      page: p.page,
      text: p.text.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim(),
    }))
  );

  // Final cleanup pass: normalize spacing and drop empty pages
  return working
    .map((p) => ({
      page: p.page,
      text: p.text.replace(/\s+/g, ' ').trim(),
    }))
    .filter((p) => p.text.length > 0 && !isCodeNoise(p.text) && !isBannerNoise(p.text));
}

function normalizeTerm(raw: string): string {
  const cleaned = deglueHeading(raw)
    .replace(/^[-*•\d.)\s]+/, '')
    .replace(/^(?:a|an|the)\s+/i, '')
    .replace(/[:;,]+$/, '')
    .trim();
  return cleaned;
}

function isValidDefinitionTerm(term: string): boolean {
  if (term.length < 2 || term.length > 48) return false;
  if (term.split(/\s+/).length > 6) return false;
  if (BANNED_TERM_RE.test(term)) return false;
  if (LEADING_NON_TERM_RE.test(term)) return false;
  if (isCodeNoise(term)) return false;
  return true;
}

function extractDefinitions(entries: readonly SentenceEntry[]): {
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

function isClozeSafe(sentence: string, target: string): boolean {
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

function makeClozeQuestion(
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

/**
 * Extracts crisp term + summary study cards from cleaned PDF pages for inline
 * notes inside the Brew Modal. Never includes university headers or code noise.
 */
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

const FORMAT_RATIOS: Record<QuizFormat, number> = {
  multiple_choice: 0.35,
  identification: 0.25,
  fill_blank: 0.25,
  matching: 0.15,
};

const FORMAT_ORDER: readonly QuizFormat[] = [
  'multiple_choice',
  'identification',
  'fill_blank',
  'matching',
];

function buildMatchingSets(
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

/**
 * Final quality gate applied to generated/imported quiz questions:
 * - Collapses repeated adjacent 1..3 word phrases in prompts.
 * - Rejects fill_blank questions that leak their answer verbatim in the prompt.
 * - Rejects multiple_choice "What is X?" prompts with glued "Introduction ",
 *   overly long (> 6 word) subjects, or banned banner words.
 */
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
