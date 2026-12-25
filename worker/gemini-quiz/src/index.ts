export interface Env {
  GEMINI_API_KEY: string;
  ALLOWED_ORIGINS?: string;
  GEMINI_MODEL?: string;
}

interface QuizRequestBody {
  moduleName?: unknown;
  text?: unknown;
  count?: unknown;
}

interface GeminiQuestionItem {
  prompt?: unknown;
  answer?: unknown;
  choices?: unknown;
  sourceExcerpt?: unknown;
  sourcePage?: unknown;
}

export interface WorkerQuizQuestion {
  id: string;
  format: 'multiple_choice';
  prompt: string;
  answer: string;
  choices: string[];
  sourceTitle: string;
  sourceExcerpt: string;
  sourceKind: 'pdf';
  sourcePage?: number;
}

const DEFAULT_MODEL = 'gemini-2.5-flash';
const MAX_TEXT_LENGTH = 30_000;
const MIN_COUNT = 1;
const MAX_COUNT = 15;

function parseAllowedOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  origin: string | null = null
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(origin),
    },
  });
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'module'
  );
}

function mapGeminiQuestions(
  rawItems: unknown[],
  moduleName: string
): WorkerQuizQuestion[] {
  const slug = slugify(moduleName);
  const out: WorkerQuizQuestion[] = [];

  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i] as GeminiQuestionItem | null | undefined;
    if (!item || typeof item !== 'object') continue;

    const prompt = typeof item.prompt === 'string' ? item.prompt.trim() : '';
    const answer = typeof item.answer === 'string' ? item.answer.trim() : '';
    const sourceExcerpt =
      typeof item.sourceExcerpt === 'string' ? item.sourceExcerpt.trim() : '';
    const rawChoices = Array.isArray(item.choices)
      ? item.choices
          .filter((c): c is string => typeof c === 'string')
          .map((c) => c.trim())
          .filter(Boolean)
      : [];

    const uniqueChoices = Array.from(new Set(rawChoices));
    if (
      !prompt ||
      !answer ||
      !sourceExcerpt ||
      uniqueChoices.length !== 4 ||
      !uniqueChoices.includes(answer)
    ) {
      continue;
    }

    const pageNum =
      typeof item.sourcePage === 'number' &&
      Number.isInteger(item.sourcePage) &&
      item.sourcePage > 0
        ? item.sourcePage
        : undefined;

    out.push({
      id: `ai-${slug}-${out.length}`,
      format: 'multiple_choice',
      prompt,
      answer,
      choices: uniqueChoices,
      sourceTitle: moduleName,
      sourceExcerpt,
      sourceKind: 'pdf',
      ...(pageNum !== undefined ? { sourcePage: pageNum } : {}),
    });
  }

  return out;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/api/quiz') {
      return jsonResponse({ error: 'Not found' }, 404);
    }

    const origin = request.headers.get('Origin');
    const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS);
    if (!origin || !allowedOrigins.includes(origin)) {
      return jsonResponse({ error: 'Forbidden origin' }, 403);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, origin);
    }

    let body: QuizRequestBody;
    try {
      body = (await request.json()) as QuizRequestBody;
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
    }

    const moduleName =
      typeof body.moduleName === 'string' ? body.moduleName.trim() : '';
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    const rawCount = typeof body.count === 'number' ? body.count : 10;

    if (!moduleName || !rawText || !Number.isFinite(rawCount)) {
      return jsonResponse(
        { error: 'moduleName, text, and count are required' },
        400,
        origin
      );
    }

    const text = rawText.slice(0, MAX_TEXT_LENGTH);
    const count = Math.max(MIN_COUNT, Math.min(MAX_COUNT, Math.floor(rawCount)));

    if (!env.GEMINI_API_KEY) {
      return jsonResponse({ error: 'Quiz service not configured' }, 502, origin);
    }

    const model = env.GEMINI_MODEL || DEFAULT_MODEL;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const instruction = [
      `Generate ${count} grounded multiple-choice study questions from the provided study module "${moduleName}".`,
      'Every question MUST be strictly based on the provided text.',
      'Each question must have exactly 4 distinct choices, one of which matches `answer` verbatim.',
      'Include a short verbatim `sourceExcerpt` from the text and optional `sourcePage` if page markers like [Page N] appear.',
    ].join(' ');

    let upstreamRes: Response;
    try {
      upstreamRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${instruction}\n\n---\n${text}` }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                questions: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      prompt: { type: 'STRING' },
                      answer: { type: 'STRING' },
                      choices: {
                        type: 'ARRAY',
                        items: { type: 'STRING' },
                      },
                      sourceExcerpt: { type: 'STRING' },
                      sourcePage: { type: 'INTEGER' },
                    },
                    required: ['prompt', 'answer', 'choices', 'sourceExcerpt'],
                  },
                },
              },
              required: ['questions'],
            },
          },
        }),
      });
    } catch {
      return jsonResponse({ error: 'Upstream request failed' }, 502, origin);
    }

    if (!upstreamRes.ok) {
      return jsonResponse({ error: 'Upstream Gemini error' }, 502, origin);
    }

    try {
      const payload = (await upstreamRes.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawJson = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawJson) {
        return jsonResponse({ error: 'Empty upstream response' }, 502, origin);
      }
      const parsed = JSON.parse(rawJson) as { questions?: unknown[] };
      if (!Array.isArray(parsed.questions)) {
        return jsonResponse({ error: 'Malformed upstream JSON' }, 502, origin);
      }

      const questions = mapGeminiQuestions(parsed.questions, moduleName).slice(
        0,
        count
      );
      if (questions.length === 0) {
        return jsonResponse({ error: 'No valid questions returned' }, 502, origin);
      }

      return jsonResponse({ questions }, 200, origin);
    } catch {
      return jsonResponse({ error: 'Failed to parse upstream response' }, 502, origin);
    }
  },
};
