import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildModuleQuestions,
  buildModuleQuestionsDetailed,
  computeRecommendedQuizCount,
  fetchAiQuestions,
} from '../engine/quizClient';
import type { PdfPageText } from '../engine/pdfText';

const SAMPLE_PAGES: PdfPageText[] = [
  {
    page: 1,
    text: [
      'A div is a block-level container element.',
      'CSS refers to cascading style sheets used to style web documents.',
      'Flexbox is a one-dimensional layout method for arranging items in rows or columns.',
      'Semantic HTML means using markup elements that clearly describe their meaning.',
    ].join(' '),
  },
];

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('quizClient', () => {
  it('returns AI questions when ok', async () => {
    const aiQuestions = [
      {
        id: 'ai-html-0',
        format: 'multiple_choice' as const,
        prompt: 'What is a div?',
        answer: 'A block-level container element',
        choices: [
          'A block-level container element',
          'An inline link element',
          'A database index',
          'A network protocol',
        ],
        sourceTitle: 'HTML_CSS',
        sourceExcerpt: 'A div is a block-level container element.',
        sourceKind: 'pdf' as const,
        sourcePage: 1,
      },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ questions: aiQuestions }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );

    const res = await buildModuleQuestions('HTML_CSS', SAMPLE_PAGES, 5);
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe('ai-html-0');
    expect(res[0].sourceKind).toBe('pdf');
  });

  it('falls back on fetch failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network offline'))
    );

    const ai = await fetchAiQuestions('HTML_CSS', SAMPLE_PAGES, 5);
    expect(ai).toBeNull();

    const fallback = await buildModuleQuestions('HTML_CSS', SAMPLE_PAGES, 5);
    expect(fallback.length).toBeGreaterThan(0);
    expect(fallback.every((q) => q.sourceKind === 'pdf')).toBe(true);
    expect(fallback.every((q) => q.id.startsWith('pdf-HTML_CSS-'))).toBe(true);
  });

  it('falls back to direct Gemini API key when /api/quiz fails', async () => {
    const directPayload = {
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  questions: [
                    {
                      format: 'multiple_choice',
                      prompt: 'What does CSS stand for?',
                      answer: 'Cascading Style Sheets',
                      choices: [
                        'Cascading Style Sheets',
                        'Computer Style Syntax',
                        'Central Sheet Store',
                        'Color Script System',
                      ],
                      sourceExcerpt:
                        'CSS refers to cascading style sheets used to style web documents.',
                      sourcePage: 1,
                    },
                  ],
                }),
              },
            ],
          },
        },
      ],
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Not found', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(directPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const res = await buildModuleQuestions(
      'HTML_CSS',
      SAMPLE_PAGES,
      5,
      'AIzaFakeLocalTestKey'
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [directUrl, directInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(directUrl).toContain('models/gemini-3.5-flash-lite:generateContent');
    const directBody = JSON.parse(String(directInit.body)) as {
      generationConfig?: { thinkingConfig?: { thinkingLevel?: string } };
    };
    expect(directBody.generationConfig?.thinkingConfig?.thinkingLevel).toBe('minimal');
    expect(res).toHaveLength(1);
    expect(res[0].answer).toBe('Cascading Style Sheets');
  });

  it('falls back on timeout', async () => {
    vi.useFakeTimers();

    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      })
    );

    const pending = buildModuleQuestionsDetailed('HTML_CSS', SAMPLE_PAGES, 5);
    await vi.advanceTimersByTimeAsync(45_100);
    // Should still be waiting at 45.1s because DEFAULT_TIMEOUT_MS is 60_000
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(15_000);
    const result = await pending;

    expect(result.backend).toBe('offline');
    expect(result.error).toMatch(/timed out/i);
    expect(result.questions.length).toBeGreaterThan(0);
    expect(result.questions.every((q) => q.id.startsWith('pdf-HTML_CSS-'))).toBe(true);
  });

  it('returns backend metadata and captures worker error code/detail on offline fallback', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: 'Upstream Gemini error',
            code: 'FAILED_PRECONDITION',
            detail: 'User location is not supported',
          }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      )
    );

    const result = await buildModuleQuestionsDetailed('HTML_CSS', SAMPLE_PAGES, 5);
    expect(result.backend).toBe('offline');
    expect(result.error).toContain('FAILED_PRECONDITION');
    expect(result.error).toContain('User location is not supported');
    expect(result.questions.every((q) => q.id.startsWith('pdf-HTML_CSS-'))).toBe(true);
  });

  it('returns worker_gemini backend when /api/quiz succeeds', async () => {
    const aiQuestions = [
      {
        id: 'ai-html-0',
        format: 'multiple_choice' as const,
        prompt: 'What is a div?',
        answer: 'A block-level container element',
        choices: [
          'A block-level container element',
          'An inline link element',
          'A database index',
          'A network protocol',
        ],
        sourceTitle: 'HTML_CSS',
        sourceExcerpt: 'A div is a block-level container element.',
        sourceKind: 'pdf' as const,
        sourcePage: 1,
      },
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ questions: aiQuestions }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );

    const result = await buildModuleQuestionsDetailed('HTML_CSS', SAMPLE_PAGES, 5);
    expect(result.backend).toBe('worker_gemini');
    expect(result.error).toBeUndefined();
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0].id).toBe('ai-html-0');
  });

  it('direct Gemini joins multi-part text, guides identification, and rejects leaking fill_blank', async () => {
    const jsonText = JSON.stringify({
      questions: [
        {
          format: 'fill_blank',
          prompt: 'CSS stands for Cascading Style Sheets (_____).',
          answer: 'CSS',
          sourceExcerpt: 'CSS refers to cascading style sheets used to style web documents.',
        },
        {
          format: 'identification',
          prompt: 'Identify the concept: A one-dimensional layout method.',
          answer: 'Flexbox',
          sourceExcerpt:
            'Flexbox is a one-dimensional layout method for arranging items in rows or columns.',
          sourcePage: 1,
        },
      ],
    });
    const splitAt = Math.floor(jsonText.length / 2);
    const directPayload = {
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: 'reasoning draft' },
              { text: jsonText.slice(0, splitAt) },
              { text: jsonText.slice(splitAt) },
            ],
          },
        },
      ],
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(directPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const result = await buildModuleQuestionsDetailed(
      'HTML_CSS',
      SAMPLE_PAGES,
      5,
      'AIzaFakeLocalTestKey'
    );
    expect(result.backend).toBe('direct_gemini');
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0].format).toBe('identification');
    expect(result.questions[0].answer).toBe('Flexbox');

    const [, directInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    const body = JSON.parse(String(directInit.body)) as {
      contents: Array<{ parts: Array<{ text: string }> }>;
    };
    expect(body.contents[0].parts[0].text).toContain('"identification"');
  });

  it('sanitizes direct API key out of error messages on failure', async () => {
    const secret = 'AIzaSuperSecretKey12345';
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response('Unavailable', { status: 502 }))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: {
                status: 'INVALID_ARGUMENT',
                message: `API key not valid: ${secret}`,
              },
            }),
            {
              status: 400,
              headers: { 'Content-Type': 'application/json' },
            }
          )
        )
    );

    const result = await buildModuleQuestionsDetailed(
      'HTML_CSS',
      SAMPLE_PAGES,
      5,
      secret
    );
    expect(result.backend).toBe('offline');
    expect(result.error).toContain('INVALID_ARGUMENT');
    expect(result.error).not.toContain(secret);
    expect(result.error).toContain('[REDACTED]');
  });

  it('scales recommended quiz count across PDF length and clamps to [30, 50]', async () => {
    expect(computeRecommendedQuizCount([{ page: 1, text: 'Short page.' }])).toBe(30);
    expect(
      computeRecommendedQuizCount(
        Array.from({ length: 35 }, (_, i) => ({
          page: i + 1,
          text: 'x'.repeat(2000),
        }))
      )
    ).toBe(35);
    expect(
      computeRecommendedQuizCount(
        Array.from({ length: 60 }, (_, i) => ({
          page: i + 1,
          text: 'x'.repeat(3000),
        }))
      )
    ).toBe(50);

    // Ensure quizClient forwards count up to 50 without clamping to 15
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ questions: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    await buildModuleQuestionsDetailed('BigPDF', SAMPLE_PAGES, 50);
    const sent = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      count: number;
    };
    expect(sent.count).toBe(50);
  });
});
