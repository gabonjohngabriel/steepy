import type { NoteQuizQuestion } from '../types/quiz';
import { generateOfflineQuestions } from './pdfQuizOffline';
import type { PdfPageText } from './pdfText';

const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_TEXT_CHARS = 30_000;

function joinPagesForPrompt(pages: readonly PdfPageText[]): string {
  const joined = pages
    .map((p) => `[Page ${p.page}]\n${p.text}`)
    .join('\n\n')
    .trim();
  return joined.slice(0, MAX_TEXT_CHARS);
}

function isValidQuestion(item: unknown): item is NoteQuizQuestion {
  if (!item || typeof item !== 'object') return false;
  const q = item as Record<string, unknown>;
  return (
    typeof q.id === 'string' &&
    q.id.trim().length > 0 &&
    typeof q.prompt === 'string' &&
    q.prompt.trim().length > 0 &&
    typeof q.answer === 'string' &&
    q.answer.trim().length > 0 &&
    typeof q.sourceExcerpt === 'string' &&
    Array.isArray(q.choices) &&
    q.choices.length === 4 &&
    q.choices.every((c) => typeof c === 'string' && c.trim().length > 0)
  );
}

/**
 * Calls the same-origin `/api/quiz` Worker with an 8 s AbortController timeout.
 * Returns `null` on any network error, timeout, non-2xx status, or invalid payload.
 */
export async function fetchAiQuestions(
  moduleName: string,
  pages: readonly PdfPageText[],
  count = 10,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<NoteQuizQuestion[] | null> {
  const text = joinPagesForPrompt(pages);
  if (!text) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        moduleName,
        text,
        count: Math.max(1, Math.min(15, Math.floor(count))),
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;

    const data = (await res.json()) as { questions?: unknown };
    if (!Array.isArray(data.questions)) return null;

    const valid = data.questions.filter(isValidQuestion).map((q) => ({
      ...q,
      format: 'multiple_choice' as const,
      sourceKind: 'pdf' as const,
      sourceTitle: q.sourceTitle || moduleName,
    }));

    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Builds quiz questions for a PDF module: tries the Gemini Worker first and
 * seamlessly falls back to the deterministic offline generator on any failure.
 */
export async function buildModuleQuestions(
  moduleName: string,
  pages: readonly PdfPageText[],
  count = 10
): Promise<NoteQuizQuestion[]> {
  const ai = await fetchAiQuestions(moduleName, pages, count);
  if (ai && ai.length > 0) {
    return ai;
  }
  return generateOfflineQuestions(pages, moduleName);
}
