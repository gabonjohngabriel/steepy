import type { MatchingPair, NoteQuizQuestion, QuizFormat } from '../types/study.types';
import { generateOfflineQuestions } from './pdfQuizOffline';
import { extractPdfText, type PdfPageText } from './pdfText';

const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_TEXT_CHARS = 30_000;
const GEMINI_DIRECT_MODEL = 'gemini-4-hydrogen';

const VALID_FORMATS = new Set<QuizFormat>([
  'multiple_choice',
  'identification',
  'fill_blank',
  'matching',
]);

function joinPagesForPrompt(pages: readonly PdfPageText[]): string {
  const joined = pages
    .map((p) => `[Page ${p.page}]\n${p.text}`)
    .join('\n\n')
    .trim();
  return joined.slice(0, MAX_TEXT_CHARS);
}

/**
 * Extracts text pages from uploaded `.pdf`, `.txt`, or `.md` study modules.
 */
export async function extractTextFromUploadedFile(
  file: File
): Promise<PdfPageText[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/')) {
    const raw = (await file.text()).trim();
    if (!raw) return [];
    const chunks: PdfPageText[] = [];
    const pageSize = 2400;
    for (let i = 0; i < raw.length; i += pageSize) {
      chunks.push({
        page: chunks.length + 1,
        text: raw.slice(i, i + pageSize).trim(),
      });
    }
    return chunks.filter((c) => c.text.length > 0);
  }
  const buffer = await file.arrayBuffer();
  return extractPdfText(buffer);
}

function isValidMatchingPairs(raw: unknown): raw is MatchingPair[] {
  if (!Array.isArray(raw) || raw.length !== 3) return false;
  const terms = new Set<string>();
  const defs = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') return false;
    const p = item as Record<string, unknown>;
    if (
      typeof p.id !== 'string' ||
      !p.id.trim() ||
      typeof p.term !== 'string' ||
      !p.term.trim() ||
      typeof p.definition !== 'string' ||
      !p.definition.trim()
    ) {
      return false;
    }
    const tKey = p.term.trim().toLowerCase();
    const dKey = p.definition.trim().toLowerCase();
    if (terms.has(tKey) || defs.has(dKey)) return false;
    terms.add(tKey);
    defs.add(dKey);
  }
  return true;
}

function normalizeAiQuestion(
  item: unknown,
  moduleName: string,
  fallbackIdx = 0
): NoteQuizQuestion | null {
  if (!item || typeof item !== 'object') return null;
  const q = item as Record<string, unknown>;

  if (
    typeof q.prompt !== 'string' ||
    !q.prompt.trim() ||
    typeof q.answer !== 'string' ||
    !q.answer.trim() ||
    typeof q.sourceExcerpt !== 'string' ||
    !q.sourceExcerpt.trim()
  ) {
    return null;
  }

  const id =
    typeof q.id === 'string' && q.id.trim()
      ? q.id.trim()
      : `ai-${moduleName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) || 'mod'}-${fallbackIdx}`;

  const rawFormat =
    typeof q.format === 'string' && VALID_FORMATS.has(q.format as QuizFormat)
      ? (q.format as QuizFormat)
      : 'multiple_choice';

  const sourceTitle =
    typeof q.sourceTitle === 'string' && q.sourceTitle.trim()
      ? q.sourceTitle.trim()
      : moduleName;
  const sourcePage =
    typeof q.sourcePage === 'number' &&
    Number.isInteger(q.sourcePage) &&
    q.sourcePage > 0
      ? q.sourcePage
      : undefined;

  if (rawFormat === 'multiple_choice') {
    if (
      !Array.isArray(q.choices) ||
      q.choices.length !== 4 ||
      !q.choices.every((c) => typeof c === 'string' && c.trim().length > 0)
    ) {
      return null;
    }
    const choices = q.choices.map((c) => (c as string).trim());
    if (new Set(choices.map((c) => c.toLowerCase())).size !== 4) return null;
    if (!choices.some((c) => c.trim().toLowerCase() === (q.answer as string).trim().toLowerCase())) {
      return null;
    }
    return {
      id,
      format: 'multiple_choice',
      prompt: q.prompt.trim(),
      answer: q.answer.trim(),
      choices,
      sourceTitle,
      sourceExcerpt: q.sourceExcerpt.trim(),
      sourceKind: 'pdf',
      ...(sourcePage !== undefined ? { sourcePage } : {}),
    };
  }

  if (rawFormat === 'matching') {
    if (!isValidMatchingPairs(q.matchingPairs)) return null;
    const matchingPairs = q.matchingPairs.map((p) => ({
      id: p.id.trim(),
      term: p.term.trim(),
      definition: p.definition.trim(),
    }));
    const canonicalAnswer = JSON.stringify(
      Object.fromEntries(matchingPairs.map((p) => [p.term, p.definition]))
    );
    return {
      id,
      format: 'matching',
      prompt: q.prompt.trim(),
      answer: canonicalAnswer,
      matchingPairs,
      sourceTitle,
      sourceExcerpt: q.sourceExcerpt.trim(),
      sourceKind: 'pdf',
      ...(sourcePage !== undefined ? { sourcePage } : {}),
    };
  }

  if (rawFormat === 'fill_blank' && !q.prompt.includes('_____')) {
    return null;
  }

  return {
    id,
    format: rawFormat,
    prompt: q.prompt.trim(),
    answer: q.answer.trim(),
    sourceTitle,
    sourceExcerpt: q.sourceExcerpt.trim(),
    sourceKind: 'pdf',
    ...(sourcePage !== undefined ? { sourcePage } : {}),
  };
}

function resolveEnvGeminiKey(): string {
  try {
    const val = (import.meta as unknown as { env?: Record<string, unknown> }).env
      ?.VITE_GEMINI_API_KEY;
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

async function fetchDirectGeminiQuestions(
  moduleName: string,
  text: string,
  count: number,
  apiKey: string,
  timeoutMs: number
): Promise<NoteQuizQuestion[] | null> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const instruction = [
    `Generate ${count} gentle, grounded study recall questions from the study module "${moduleName}".`,
    'Every question MUST be strictly based on the provided text. Ignore headers, page numbers, and raw code.',
    'Use a balanced mix of formats ("multiple_choice", "identification", "fill_blank", "matching").',
    'For "multiple_choice": provide exactly 4 distinct choices, one matching `answer` verbatim.',
    'For "fill_blank": replace the key term with "_____" and never repeat `answer` in `prompt`.',
    'For "matching": provide exactly 3 distinct { id, term, definition } pairs.',
    'Include a short verbatim `sourceExcerpt` and optional `sourcePage` when [Page N] appears.',
  ].join(' ');

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_DIRECT_MODEL}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${instruction}\n\n---\n${text}` }],
          },
        ],
        generationConfig: {
          thinkingConfig: { thinkingLevel: 'LOW' },
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              questions: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    format: {
                      type: 'STRING',
                      enum: [
                        'multiple_choice',
                        'identification',
                        'fill_blank',
                        'matching',
                      ],
                    },
                    prompt: { type: 'STRING' },
                    answer: { type: 'STRING' },
                    choices: {
                      type: 'ARRAY',
                      items: { type: 'STRING' },
                    },
                    matchingPairs: {
                      type: 'ARRAY',
                      items: {
                        type: 'OBJECT',
                        properties: {
                          id: { type: 'STRING' },
                          term: { type: 'STRING' },
                          definition: { type: 'STRING' },
                        },
                        required: ['id', 'term', 'definition'],
                      },
                    },
                    sourceExcerpt: { type: 'STRING' },
                    sourcePage: { type: 'INTEGER' },
                  },
                  required: ['format', 'prompt', 'answer', 'sourceExcerpt'],
                },
              },
            },
            required: ['questions'],
          },
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    };
    const parts = payload.candidates?.[0]?.content?.parts ?? [];
    const rawJson = parts.find(
      (p) => !p.thought && typeof p.text === 'string' && p.text.trim()
    )?.text;
    if (!rawJson) return null;
    const parsed = JSON.parse(rawJson) as { questions?: unknown };
    if (!Array.isArray(parsed.questions)) return null;

    const valid = parsed.questions
      .map((item, idx) => normalizeAiQuestion(item, moduleName, idx))
      .filter((q): q is NoteQuizQuestion => q !== null)
      .slice(0, count);

    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Dual Gemini API backend:
 * 1) Same-origin `/api/quiz` Cloudflare Worker (preferred in production)
 * 2) Optional direct Gemini API key (Settings input or `VITE_GEMINI_API_KEY`)
 * Returns `null` if neither succeeds.
 */
export async function fetchAiQuestions(
  moduleName: string,
  pages: readonly PdfPageText[],
  count = 10,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  directApiKey?: string
): Promise<NoteQuizQuestion[] | null> {
  const text = joinPagesForPrompt(pages);
  if (!text) return null;
  const clampedCount = Math.max(1, Math.min(15, Math.floor(count)));

  // 1. Try Cloudflare Worker `/api/quiz`
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        moduleName,
        text,
        count: clampedCount,
      }),
      signal: controller.signal,
    });

    if (res.ok) {
      const data = (await res.json()) as { questions?: unknown };
      if (Array.isArray(data.questions)) {
        const valid = data.questions
          .map((item, idx) => normalizeAiQuestion(item, moduleName, idx))
          .filter((q): q is NoteQuizQuestion => q !== null);
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    // Fall through to direct Gemini key or offline generator
  } finally {
    clearTimeout(timer);
  }

  // 2. Try optional direct Gemini API key (Settings or VITE_GEMINI_API_KEY)
  const effectiveKey = (directApiKey ?? '').trim() || resolveEnvGeminiKey();
  if (effectiveKey) {
    return fetchDirectGeminiQuestions(
      moduleName,
      text,
      clampedCount,
      effectiveKey,
      timeoutMs
    );
  }

  return null;
}

/**
 * Builds quiz questions for a study module: tries `/api/quiz`, optional direct
 * Gemini API key, and seamlessly falls back to the deterministic offline generator.
 */
export async function buildModuleQuestions(
  moduleName: string,
  pages: readonly PdfPageText[],
  count = 10,
  directApiKey?: string
): Promise<NoteQuizQuestion[]> {
  const ai = await fetchAiQuestions(
    moduleName,
    pages,
    count,
    DEFAULT_TIMEOUT_MS,
    directApiKey
  );
  if (ai && ai.length > 0) {
    return ai;
  }
  return generateOfflineQuestions(pages, moduleName);
}
