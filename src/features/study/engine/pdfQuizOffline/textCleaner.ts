import type { PdfPageText } from '../pdfText';

export const DEFINITION_RE =
    /^(.{2,60}?)\s+(is|are|refers to|means|defines|allows|enables|represents|provides|bundles|hides|initializes|handles|inherits|extends)\s+(.{10,})$/i;
export const KEEP_VERB_RE = /^(?:allows|enables|represents|provides|bundles|hides|initializes|handles|inherits|extends)$/i;
export const MIN_SENTENCE_LEN = 32;
export const MAX_SENTENCE_LEN = 240;
export const MAX_ANSWER_LEN = 120;
export const MAX_SUMMARY_LEN = 180;

export const SYLLABUS_OBJECTIVE_VERBS = new Set([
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

export const CLOZE_BOILERPLATE_WORDS = new Set([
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

export const BANNED_TERM_RE =
  /\b(?:bulacan|university|college|handout|p\s*a\s*g\s*e|[a-z]{2,4}\s+\d{3})\b/i;

export const LEADING_NON_TERM_RE =
  /^(?:it|this|that|these|those|they|we|you|he|she|there|here|however|therefore|also|moreover|furthermore|for example|in addition|example|note)\b/i;

export const BANNER_PATTERNS: readonly RegExp[] = [
  /\b\d+\s*\|\s*P\s*a\s*g\s*e\b/gi,
  /\bPage\s+\d+(?:\s+of\s+\d+)?\b/gi,
  /\b\d{2}\s+Handout\s+\d+\b/gi,
  /\bHandout\s+\d+\b/gi,
  /\bBulacan\s+State\s+University\b/gi,
  /\bCollege\s+of\s+Information[^.\n]*/gi,
  /\b[A-Z]{2,4}\s+\d{3}\s*[-–][^.\n]*/g,
];

export const TRAILING_ROMAN_RE = /(?:^|\s)\b(?:I|II|III|IV|V|VI|VII|VIII|IX|X)\.?$/;

export const FALLBACK_DISTRACTORS = [
  'a temporary placeholder with no defined behavior in this module.',
  'an unrelated process outside the scope of this section.',
  'a deprecated rule replaced by manual configuration.',
  'a decorative label that does not affect runtime results.',
];

export interface SentenceEntry {
  page: number;
  sentence: string;
}

export interface DefinitionCandidate {
  page: number;
  sentence: string;
  term: string;
  definition: string;
}


export function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeToken(raw: string): string {
  return raw.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

export function truncateText(raw: string, maxLen: number): string {
  const trimmed = raw.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1).trimEnd()}…`;
}

export function truncateAnswer(raw: string): string {
  return truncateText(raw, MAX_ANSWER_LEN);
}

export function capitalizeFirst(raw: string): string {
  if (!raw) return raw;
  return raw[0].toUpperCase() + raw.slice(1);
}

export function isCodeNoise(text: string): boolean {
  if (/[{};]|=>/.test(text)) return true;
  if (/\b(?:return|int|void)\s+/.test(text)) return true;

  const noSpaces = text.replace(/\s+/g, '');
  if (noSpaces.length === 0) return true;

  const nonAlphaCount = (noSpaces.match(/[^A-Za-z]/g) ?? []).length;
  return nonAlphaCount / noSpaces.length > 0.3;
}

export function isBannerNoise(text: string): boolean {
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
export function segmentAroundBanners(raw: string): string {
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

export function stripBannerRegexes(line: string): string {
  let out = line;
  for (const pattern of BANNER_PATTERNS) {
    out = out.replace(pattern, ' ');
  }
  out = out.replace(/\s+/g, ' ').trim();
  out = out.replace(TRAILING_ROMAN_RE, '').trim();
  return out;
}

export function collapseDuplicatePhrases(raw: string): string {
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

export function isSyllabusObjectiveSentence(sentence: string): boolean {
  const firstWord = normalizeToken(sentence.trim().split(/\s+/)[0] ?? '');
  return SYLLABUS_OBJECTIVE_VERBS.has(firstWord);
}

/**
 * Collapses repeated adjacent 1..3 word phrases across the entire sentence and
 * strips unpunctuated section headings glued before capitalized noun-phrase
 * definition sentences ("Introduction Object-Oriented Programming (OOP) is...",
 * "Methods A method is...", "Classes and Objects A class is...").
 */
export function deglueHeading(raw: string): string {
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
export function stripRepeatedLines(pages: readonly PdfPageText[]): PdfPageText[] {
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
export function stripRepeatedEdges(pages: readonly PdfPageText[]): PdfPageText[] {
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

export function splitCleanSentences(text: string): string[] {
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
