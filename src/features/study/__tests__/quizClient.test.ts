import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildModuleQuestions, fetchAiQuestions } from '../engine/quizClient';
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
    expect(directUrl).toContain('models/gemini-4-hydrogen:generateContent');
    const directBody = JSON.parse(String(directInit.body)) as {
      generationConfig?: { thinkingConfig?: { thinkingLevel?: string } };
    };
    expect(directBody.generationConfig?.thinkingConfig?.thinkingLevel).toBe('LOW');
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

    const pending = buildModuleQuestions('HTML_CSS', SAMPLE_PAGES, 5);
    await vi.advanceTimersByTimeAsync(8_100);
    const result = await pending;

    expect(result.length).toBeGreaterThan(0);
    expect(result.every((q) => q.id.startsWith('pdf-HTML_CSS-'))).toBe(true);
  });
});
