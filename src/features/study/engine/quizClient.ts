import type { MatchingPair, NoteQuizQuestion, QuizFormat } from '../types/study.types';
import { generateOfflineQuestions } from './pdfQuizOffline';
import { extractPdfText, type PdfPageText } from './pdfText';

const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_TEXT_CHARS = 200_000;
const GEMINI_DIRECT_MODEL = 'gemini-3.5-flash-lite';
const MIN_RECOMMENDED_COUNT = 30;
const MAX_QUIZ_COUNT = 50;

/**
 * Scales the target question count with PDF size so multi-page reviewers
 * are covered from start to finish (clamped between 30 and 50).
 */
export function computeRecommendedQuizCount(pages: readonly PdfPageText[]): number {
  const totalChars = pages.reduce((sum, p) => sum + p.text.trim().length, 0);
  const byChars = Math.ceil(totalChars / 2_500);
  return Math.min(MAX_QUIZ_COUNT, Math.max(MIN_RECOMMENDED_COUNT, pages.length, byChars));
}

export type QuizBackend = 'worker_gemini' | 'direct_gemini' | 'offline';

export interface QuizGenerationResult {
  questions: NoteQuizQuestion[];
  backend: QuizBackend;
  error?: string;
}

function sanitizeClientErrorText(
  raw: string,
  secretToRedact?: string,
  maxLen = 200
): string {
  let text = raw;
  const cleanSecret = secretToRedact?.trim();
  if (cleanSecret) {
    text = text.split(cleanSecret).join('[REDACTED]');
  }
  text = text.replace(/\s+/g, ' ').trim();
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

function extractErrorDetail(
  rawBody: string,
  status: number,
  secretToRedact?: string
): string {
  const trimmed = rawBody.trim();
  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: string | { status?: string; message?: string };
        code?: string;
        detail?: string;
      };
      if (parsed.error && typeof parsed.error === 'object') {
        const code =
          typeof parsed.error.status === 'string'
            ? parsed.error.status.trim()
            : '';
        const msg =
          typeof parsed.error.message === 'string'
            ? parsed.error.message.trim()
            : '';
        const combined = code && msg ? `${code}: ${msg}` : msg || code;
        if (combined) return sanitizeClientErrorText(combined, secretToRedact);
      }
      const code = typeof parsed.code === 'string' ? parsed.code.trim() : '';
      const detail =
        typeof parsed.detail === 'string' ? parsed.detail.trim() : '';
      const errorStr =
        typeof parsed.error === 'string' ? parsed.error.trim() : '';
      const combined =
        code && detail ? `${code}: ${detail}` : detail || code || errorStr;
      if (combined) return sanitizeClientErrorText(combined, secretToRedact);
    } catch {
      return sanitizeClientErrorText(trimmed, secretToRedact);
    }
  }
  return `HTTP ${status}`;
}

function formatFetchError(err: unknown, secretToRedact?: string): string {
  if (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  ) {
    return 'Timed out';
  }
  if (err instanceof Error && err.message.trim()) {
    return sanitizeClientErrorText(
      `Network error (${err.message.trim()})`,
      secretToRedact
    );
  }
  return 'Network error';
}

const VALID_FORMATS = new Set<QuizFormat>([
  'multiple_choice',
  'identification',
  'fill_blank',
  'matching',
]);

function joinPagesForPrompt(pages: readonly PdfPageText[]): string {
  const formatted = pages
    .map((p) => `[Page ${p.page}]\n${p.text.trim()}`)
    .filter((block) => block.length > 0);
  if (formatted.length === 0) return '';

  const full = formatted.join('\n\n');
  if (full.length <= MAX_TEXT_CHARS) return full;

  const picked = new Set<number>();
  let usedChars = 0;

  const stride = Math.max(1, Math.floor(formatted.length / 8));
  for (let i = 0; i < formatted.length; i += stride) {
    const cost = formatted[i].length + (picked.size > 0 ? 2 : 0);
    if (usedChars + cost > MAX_TEXT_CHARS) continue;
    picked.add(i);
    usedChars += cost;
  }
  for (let i = 0; i < formatted.length; i++) {
    if (picked.has(i)) continue;
    const cost = formatted[i].length + (picked.size > 0 ? 2 : 0);
    if (usedChars + cost > MAX_TEXT_CHARS) continue;
    picked.add(i);
    usedChars += cost;
  }

  if (picked.size === 0) {
    return formatted[0].slice(0, MAX_TEXT_CHARS);
  }
  return Array.from(picked)
    .sort((a, b) => a - b)
    .map((idx) => formatted[idx])
    .join('\n\n');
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

  if (rawFormat === 'fill_blank') {
    if (!q.prompt.includes('_____')) {
      return null;
    }
    const escaped = q.answer.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (escaped && new RegExp(`\\b${escaped}\\b`, 'i').test(q.prompt)) {
      return null;
    }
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
): Promise<{ questions: NoteQuizQuestion[] | null; error?: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) return { questions: null, error: 'Missing Gemini API key' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const instruction = [
    `Generate ${count} gentle, grounded study recall questions from the study module "${moduleName}".`,
    'Cover ALL major sections, topics, and [Page N] ranges evenly from the very first page to the very last page — do NOT cluster questions on the opening pages.',
    'Every question MUST be strictly based on the provided text. Ignore headers, page numbers, and raw code.',
    'Use a balanced mix of formats ("multiple_choice", "identification", "fill_blank", "matching").',
    'For "multiple_choice": provide exactly 4 distinct choices, one matching `answer` verbatim.',
    'For "identification": use prompt "Identify the concept: <clean definition>" with `answer` set to the concise term.',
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
          thinkingConfig: { thinkingLevel: 'minimal' },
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

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      return {
        questions: null,
        error: extractErrorDetail(bodyText, res.status, cleanKey),
      };
    }
    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    };
    const parts = payload.candidates?.[0]?.content?.parts ?? [];
    const rawJson = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text as string)
      .join('')
      .trim();
    if (!rawJson) {
      return { questions: null, error: 'Empty Gemini response' };
    }
    const parsed = JSON.parse(rawJson) as { questions?: unknown };
    if (!Array.isArray(parsed.questions)) {
      return { questions: null, error: 'Malformed Gemini JSON' };
    }

    const valid = parsed.questions
      .map((item, idx) => normalizeAiQuestion(item, moduleName, idx))
      .filter((q): q is NoteQuizQuestion => q !== null)
      .slice(0, count);

    return valid.length > 0
      ? { questions: valid }
      : { questions: null, error: 'No valid Gemini questions returned' };
  } catch (err) {
    return { questions: null, error: formatFetchError(err, cleanKey) };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAiQuestionsDetailed(
  moduleName: string,
  pages: readonly PdfPageText[],
  count = MIN_RECOMMENDED_COUNT,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  directApiKey?: string
): Promise<{
  questions: NoteQuizQuestion[] | null;
  backend?: Exclude<QuizBackend, 'offline'>;
  error?: string;
}> {
  const text = joinPagesForPrompt(pages);
  if (!text) return { questions: null, error: 'No readable text' };
  const clampedCount = Math.max(1, Math.min(MAX_QUIZ_COUNT, Math.floor(count)));

  // 1. Try Cloudflare Worker `/api/quiz`
  let workerError: string | undefined;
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
        if (valid.length > 0) {
          return { questions: valid, backend: 'worker_gemini' };
        }
        workerError = 'No valid questions returned by /api/quiz';
      } else {
        workerError = 'Malformed /api/quiz response';
      }
    } else {
      const bodyText = await res.text().catch(() => '');
      workerError = extractErrorDetail(bodyText, res.status);
    }
  } catch (err) {
    workerError = formatFetchError(err);
  } finally {
    clearTimeout(timer);
  }

  // 2. Try optional direct Gemini API key (Settings or VITE_GEMINI_API_KEY)
  const effectiveKey = (directApiKey ?? '').trim() || resolveEnvGeminiKey();
  if (effectiveKey) {
    const directRes = await fetchDirectGeminiQuestions(
      moduleName,
      text,
      clampedCount,
      effectiveKey,
      timeoutMs
    );
    if (directRes.questions && directRes.questions.length > 0) {
      return { questions: directRes.questions, backend: 'direct_gemini' };
    }
    return { questions: null, error: directRes.error ?? workerError };
  }

  return { questions: null, error: workerError };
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
  count = MIN_RECOMMENDED_COUNT,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  directApiKey?: string
): Promise<NoteQuizQuestion[] | null> {
  const res = await fetchAiQuestionsDetailed(
    moduleName,
    pages,
    count,
    timeoutMs,
    directApiKey
  );
  return res.questions;
}

/**
 * Builds quiz questions for a study module and reports which backend generated them
 * plus a sanitized error reason if Gemini fell back to offline generation.
 */
export async function buildModuleQuestionsDetailed(
  moduleName: string,
  pages: readonly PdfPageText[],
  count = MIN_RECOMMENDED_COUNT,
  directApiKey?: string,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<QuizGenerationResult> {
  const ai = await fetchAiQuestionsDetailed(
    moduleName,
    pages,
    count,
    timeoutMs,
    directApiKey
  );
  if (ai.questions && ai.questions.length > 0 && ai.backend) {
    return { questions: ai.questions, backend: ai.backend };
  }
  return {
    questions: generateOfflineQuestions(pages, moduleName),
    backend: 'offline',
    ...(ai.error ? { error: ai.error } : {}),
  };
}

/**
 * Builds quiz questions for a study module: tries `/api/quiz`, optional direct
 * Gemini API key, and seamlessly falls back to the deterministic offline generator.
 */
export async function buildModuleQuestions(
  moduleName: string,
  pages: readonly PdfPageText[],
  count = MIN_RECOMMENDED_COUNT,
  directApiKey?: string
): Promise<NoteQuizQuestion[]> {
  const result = await buildModuleQuestionsDetailed(
    moduleName,
    pages,
    count,
    directApiKey,
    DEFAULT_TIMEOUT_MS
  );
  return result.questions;
}
