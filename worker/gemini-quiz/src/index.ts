export interface AssetBinding {
    fetch(request: Request): Promise<Response>;
}

export interface Env {
    GEMINI_API_KEY?: string;
    ALLOWED_ORIGINS?: string;
    GEMINI_MODEL?: string;
    ASSETS?: AssetBinding;
}

type WorkerQuizFormat =
    | "multiple_choice"
    | "identification"
    | "fill_blank"
    | "matching";

interface WorkerMatchingPair {
    id: string;
    term: string;
    definition: string;
}

interface QuizRequestBody {
    moduleName?: unknown;
    text?: unknown;
    count?: unknown;
}

interface GeminiQuestionItem {
    format?: unknown;
    prompt?: unknown;
    answer?: unknown;
    choices?: unknown;
    matchingPairs?: unknown;
    sourceExcerpt?: unknown;
    sourcePage?: unknown;
}

export interface WorkerQuizQuestion {
    id: string;
    format: WorkerQuizFormat;
    prompt: string;
    answer: string;
    choices?: string[];
    matchingPairs?: WorkerMatchingPair[];
    sourceTitle: string;
    sourceExcerpt: string;
    sourceKind: "pdf";
    sourcePage?: number;
}

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_TEXT_LENGTH = 200_000;
const MIN_COUNT = 1;
const MAX_COUNT = 40;

const VALID_FORMATS = new Set<WorkerQuizFormat>([
    "multiple_choice",
    "identification",
    "fill_blank",
    "matching",
]);

function parseAllowedOrigins(raw: string | undefined): string[] {
    if (!raw) return [];
    return raw
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean);
}

function corsHeaders(origin: string | null): Record<string, string> {
    if (!origin) return {};
    return {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        Vary: "Origin",
    };
}

function jsonResponse(
    body: unknown,
    status: number,
    origin: string | null = null,
): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json",
            ...corsHeaders(origin),
        },
    });
}

function sanitizeErrorText(
    raw: string,
    apiKey: string,
    maxLen = 300,
): string {
    let cleaned = raw;
    if (apiKey) {
        cleaned = cleaned.split(apiKey).join("[REDACTED]");
    }
    return cleaned.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function slugify(value: string): string {
    return (
        value
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 32) || "module"
    );
}

function parseMatchingPairs(raw: unknown): WorkerMatchingPair[] | null {
    if (!Array.isArray(raw) || raw.length !== 3) return null;
    const pairs: WorkerMatchingPair[] = [];
    const seenTerms = new Set<string>();
    const seenDefs = new Set<string>();

    for (let i = 0; i < raw.length; i++) {
        const item = raw[i] as Record<string, unknown> | null | undefined;
        if (!item || typeof item !== "object") return null;

        const term = typeof item.term === "string" ? item.term.trim() : "";
        const definition =
            typeof item.definition === "string" ? item.definition.trim() : "";
        const id =
            typeof item.id === "string" && item.id.trim()
                ? item.id.trim()
                : `pair-${i}`;

        if (!term || !definition) return null;
        const tKey = term.toLowerCase();
        const dKey = definition.toLowerCase();
        if (seenTerms.has(tKey) || seenDefs.has(dKey)) return null;
        seenTerms.add(tKey);
        seenDefs.add(dKey);
        pairs.push({ id, term, definition });
    }

    return pairs;
}

function mapGeminiQuestions(
    rawItems: unknown[],
    moduleName: string,
): WorkerQuizQuestion[] {
    const slug = slugify(moduleName);
    const out: WorkerQuizQuestion[] = [];

    for (let i = 0; i < rawItems.length; i++) {
        const item = rawItems[i] as GeminiQuestionItem | null | undefined;
        if (!item || typeof item !== "object") continue;

        const prompt =
            typeof item.prompt === "string" ? item.prompt.trim() : "";
        const answer =
            typeof item.answer === "string" ? item.answer.trim() : "";
        const sourceExcerpt =
            typeof item.sourceExcerpt === "string"
                ? item.sourceExcerpt.trim()
                : "";

        if (!prompt || !sourceExcerpt) continue;

        const format: WorkerQuizFormat =
            typeof item.format === "string" &&
            VALID_FORMATS.has(item.format as WorkerQuizFormat)
                ? (item.format as WorkerQuizFormat)
                : "multiple_choice";

        const pageNum =
            typeof item.sourcePage === "number" &&
            Number.isInteger(item.sourcePage) &&
            item.sourcePage > 0
                ? item.sourcePage
                : undefined;

        if (format === "multiple_choice") {
            const rawChoices = Array.isArray(item.choices)
                ? item.choices
                      .filter((c): c is string => typeof c === "string")
                      .map((c) => c.trim())
                      .filter(Boolean)
                : [];
            const uniqueChoices = Array.from(new Set(rawChoices));
            if (
                !answer ||
                uniqueChoices.length !== 4 ||
                !uniqueChoices.includes(answer)
            ) {
                continue;
            }

            out.push({
                id: `ai-${slug}-${out.length}`,
                format: "multiple_choice",
                prompt,
                answer,
                choices: uniqueChoices,
                sourceTitle: moduleName,
                sourceExcerpt,
                sourceKind: "pdf",
                ...(pageNum !== undefined ? { sourcePage: pageNum } : {}),
            });
            continue;
        }

        if (format === "matching") {
            const pairs = parseMatchingPairs(item.matchingPairs);
            if (!pairs) continue;
            const canonicalAnswer = JSON.stringify(
                Object.fromEntries(pairs.map((p) => [p.term, p.definition])),
            );

            out.push({
                id: `ai-${slug}-${out.length}`,
                format: "matching",
                prompt,
                answer: canonicalAnswer,
                matchingPairs: pairs,
                sourceTitle: moduleName,
                sourceExcerpt,
                sourceKind: "pdf",
                ...(pageNum !== undefined ? { sourcePage: pageNum } : {}),
            });
            continue;
        }

        if (!answer) continue;

        if (format === "fill_blank") {
            if (!prompt.includes("_____")) continue;
            const escaped = answer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            if (new RegExp(`\\b${escaped}\\b`, "i").test(prompt)) continue;
        }

        out.push({
            id: `ai-${slug}-${out.length}`,
            format,
            prompt,
            answer,
            sourceTitle: moduleName,
            sourceExcerpt,
            sourceKind: "pdf",
            ...(pageNum !== undefined ? { sourcePage: pageNum } : {}),
        });
    }

    return out;
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        const colo =
            (request as Request & { cf?: { colo?: string } }).cf?.colo ?? null;
        if (url.pathname !== "/api/quiz") {
            if (!url.pathname.startsWith("/api/") && env.ASSETS) {
                return env.ASSETS.fetch(request);
            }
            return jsonResponse({ error: "Not found" }, 404);
        }

        const origin = request.headers.get("Origin");
        const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS);
        const isAllowedOrigin = Boolean(
            origin &&
            (origin === url.origin || allowedOrigins.includes(origin)),
        );
        if (!isAllowedOrigin) {
            console.log(
                JSON.stringify({
                    event: "quiz_request_rejected",
                    reason: "forbidden_origin",
                    status: 403,
                    method: request.method,
                    path: url.pathname,
                }),
            );
            return jsonResponse({ error: "Forbidden origin" }, 403);
        }

        if (request.method === "OPTIONS") {
            return new Response(null, {
                status: 204,
                headers: corsHeaders(origin),
            });
        }

        if (request.method !== "POST") {
            return jsonResponse({ error: "Method not allowed" }, 405, origin);
        }

        let body: QuizRequestBody;
        try {
            body = (await request.json()) as QuizRequestBody;
        } catch {
            return jsonResponse({ error: "Invalid JSON body" }, 400, origin);
        }

        const moduleName =
            typeof body.moduleName === "string" ? body.moduleName.trim() : "";
        const rawText = typeof body.text === "string" ? body.text.trim() : "";
        const rawCount = typeof body.count === "number" ? body.count : 10;

        if (!moduleName || !rawText || !Number.isFinite(rawCount)) {
            return jsonResponse(
                { error: "moduleName, text, and count are required" },
                400,
                origin,
            );
        }

        const text = rawText.slice(0, MAX_TEXT_LENGTH);
        const count = Math.max(
            MIN_COUNT,
            Math.min(MAX_COUNT, Math.floor(rawCount)),
        );

        const apiKey = env.GEMINI_API_KEY?.trim() ?? "";
        if (!apiKey) {
            console.error(
                JSON.stringify({
                    event: "quiz_service_unconfigured",
                    status: 502,
                    path: url.pathname,
                }),
            );
            return jsonResponse(
                { error: "Quiz service not configured" },
                502,
                origin,
            );
        }

        const model = env.GEMINI_MODEL || DEFAULT_MODEL;
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model,
        )}:generateContent`;

        const instruction = [
            `Generate ${count} grounded study questions from the provided study module "${moduleName}".`,
            "Every question MUST be strictly based on the provided text. Ignore university headers, page numbers, handout banners, and raw code snippets.",
            "Cover ALL major sections, topics, and [Page N] ranges evenly from the very first page to the very last page — do NOT cluster questions on the opening pages. Every major topic or section in the document should be tested at least once.",
            'Use a balanced mix of formats (~35% "multiple_choice", ~25% "identification", ~25% "fill_blank", ~15% "matching").',
            'For "multiple_choice": provide exactly 4 distinct choices, one of which matches `answer` verbatim.',
            'For "identification": use prompt "Identify the concept: <clean definition>" with `answer` set to the concise term.',
            'For "fill_blank": replace the key term with "_____" and NEVER leave the answer word verbatim elsewhere in `prompt`.',
            'For "matching": set `prompt` to "Match each concept to its description.", provide `matchingPairs` with exactly 3 distinct { id, term, definition } pairs, and set `answer` to the JSON object mapping each term to its definition.',
            "Include a short verbatim `sourceExcerpt` from the text and optional `sourcePage` if page markers like [Page N] appear.",
        ].join(" ");

        let upstreamRes: Response;
        try {
            upstreamRes = await fetch(endpoint, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey,
                },
                body: JSON.stringify({
                    contents: [
                        {
                            role: "user",
                            parts: [{ text: `${instruction}\n\n---\n${text}` }],
                        },
                    ],
                    generationConfig: {
                        thinkingConfig: { thinkingLevel: "minimal" },
                        responseMimeType: "application/json",
                        responseSchema: {
                            type: "OBJECT",
                            properties: {
                                questions: {
                                    type: "ARRAY",
                                    items: {
                                        type: "OBJECT",
                                        properties: {
                                            format: {
                                                type: "STRING",
                                                enum: [
                                                    "multiple_choice",
                                                    "identification",
                                                    "fill_blank",
                                                    "matching",
                                                ],
                                            },
                                            prompt: { type: "STRING" },
                                            answer: { type: "STRING" },
                                            choices: {
                                                type: "ARRAY",
                                                items: { type: "STRING" },
                                            },
                                            matchingPairs: {
                                                type: "ARRAY",
                                                items: {
                                                    type: "OBJECT",
                                                    properties: {
                                                        id: { type: "STRING" },
                                                        term: {
                                                            type: "STRING",
                                                        },
                                                        definition: {
                                                            type: "STRING",
                                                        },
                                                    },
                                                    required: [
                                                        "id",
                                                        "term",
                                                        "definition",
                                                    ],
                                                },
                                            },
                                            sourceExcerpt: { type: "STRING" },
                                            sourcePage: { type: "INTEGER" },
                                        },
                                        required: [
                                            "format",
                                            "prompt",
                                            "answer",
                                            "sourceExcerpt",
                                        ],
                                    },
                                },
                            },
                            required: ["questions"],
                        },
                    },
                }),
            });
        } catch (err) {
            const errorMessage = sanitizeErrorText(
                err instanceof Error ? err.message : String(err),
                apiKey,
            );
            console.error(
                JSON.stringify({
                    event: "quiz_upstream_fetch_error",
                    status: 502,
                    model,
                    colo,
                    errorMessage,
                }),
            );
            return jsonResponse(
                { error: "Upstream request failed" },
                502,
                origin,
            );
        }

        if (!upstreamRes.ok) {
            const rawErrorBody = await upstreamRes.text().catch(() => "");
            let upstreamErrorStatus: string | null = null;
            let rawErrorMessage = rawErrorBody;
            try {
                const parsedError = JSON.parse(rawErrorBody) as {
                    error?: { status?: unknown; message?: unknown };
                };
                if (
                    typeof parsedError?.error?.status === "string" &&
                    parsedError.error.status.trim()
                ) {
                    upstreamErrorStatus = sanitizeErrorText(
                        parsedError.error.status,
                        apiKey,
                        100,
                    );
                }
                if (
                    typeof parsedError?.error?.message === "string" &&
                    parsedError.error.message.trim()
                ) {
                    rawErrorMessage = parsedError.error.message;
                }
            } catch {
                // Non-JSON upstream error body; fall back to rawErrorBody.
            }
            const upstreamErrorMessage = sanitizeErrorText(
                rawErrorMessage,
                apiKey,
            );
            const code = upstreamErrorStatus ?? `HTTP_${upstreamRes.status}`;
            console.error(
                JSON.stringify({
                    event: "quiz_upstream_http_error",
                    status: 502,
                    upstreamStatus: upstreamRes.status,
                    upstreamErrorStatus,
                    upstreamErrorMessage,
                    model,
                    colo,
                }),
            );
            return jsonResponse(
                {
                    error: "Upstream Gemini error",
                    code,
                    detail: upstreamErrorMessage,
                },
                502,
                origin,
            );
        }

        try {
            const payload = (await upstreamRes.json()) as {
                candidates?: Array<{
                    content?: {
                        parts?: Array<{ text?: string; thought?: boolean }>;
                    };
                }>;
            };
            const parts = payload.candidates?.[0]?.content?.parts ?? [];
            const rawJson = parts
                .filter(
                    (p): p is { text: string; thought?: boolean } =>
                        !p.thought && typeof p.text === "string",
                )
                .map((p) => p.text)
                .join("")
                .trim();
            if (!rawJson) {
                console.error(
                    JSON.stringify({
                        event: "quiz_upstream_empty",
                        status: 502,
                        model,
                    }),
                );
                return jsonResponse(
                    { error: "Empty upstream response" },
                    502,
                    origin,
                );
            }
            const parsed = JSON.parse(rawJson) as { questions?: unknown[] };
            if (!Array.isArray(parsed.questions)) {
                console.error(
                    JSON.stringify({
                        event: "quiz_upstream_malformed",
                        status: 502,
                        model,
                    }),
                );
                return jsonResponse(
                    { error: "Malformed upstream JSON" },
                    502,
                    origin,
                );
            }

            const questions = mapGeminiQuestions(
                parsed.questions,
                moduleName,
            ).slice(0, count);
            if (questions.length === 0) {
                console.error(
                    JSON.stringify({
                        event: "quiz_no_valid_questions",
                        status: 502,
                        model,
                        colo,
                        rawCount: parsed.questions.length,
                        dropCount: parsed.questions.length,
                    }),
                );
                return jsonResponse(
                    { error: "No valid questions returned" },
                    502,
                    origin,
                );
            }

            console.log(
                JSON.stringify({
                    event: "quiz_generated",
                    status: 200,
                    model,
                    colo,
                    questionCount: questions.length,
                }),
            );
            return jsonResponse({ questions }, 200, origin);
        } catch (err) {
            const errorMessage = sanitizeErrorText(
                err instanceof Error ? err.message : String(err),
                apiKey,
            );
            console.error(
                JSON.stringify({
                    event: "quiz_upstream_parse_error",
                    status: 502,
                    model,
                    colo,
                    errorMessage,
                }),
            );
            return jsonResponse(
                { error: "Failed to parse upstream response" },
                502,
                origin,
            );
        }
    },
};
