import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type Env } from '../src/index';

const BASE_ENV: Env = {
  GEMINI_API_KEY: 'test-secret-key',
  ALLOWED_ORIGINS: 'http://localhost:5173,https://steepy.example',
};

function makeRequest(body: unknown, origin = 'http://localhost:5173') {
  return new Request('http://127.0.0.1:8787/api/quiz', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(origin ? { Origin: origin } : {}),
    },
    body: JSON.stringify(body),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('gemini-quiz worker', () => {
  it('403 on foreign origin', async () => {
    const req = makeRequest(
      { moduleName: 'Bio', text: 'Mitochondria produce ATP for cellular work.', count: 2 },
      'https://evil.attacker.example'
    );
    const res = await worker.fetch(req, BASE_ENV);
    expect(res.status).toBe(403);
  });

  it('400 on empty text', async () => {
    const req = makeRequest({ moduleName: 'Bio', text: '   ', count: 5 });
    const res = await worker.fetch(req, BASE_ENV);
    expect(res.status).toBe(400);
  });

  it('maps gemini JSON to questions', async () => {
    const geminiPayload = {
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  questions: [
                    {
                      prompt: 'What does a div element represent in HTML?',
                      answer: 'A generic block-level container',
                      choices: [
                        'A generic block-level container',
                        'An inline emphasis tag',
                        'A table header cell',
                        'A script loader',
                      ],
                      sourceExcerpt: 'A div is a block-level container element.',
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

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(geminiPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const req = makeRequest({
      moduleName: 'HTML_CSS',
      text: 'A div is a block-level container element.',
      count: 3,
    });
    const res = await worker.fetch(req, BASE_ENV);

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toContain('generativelanguage.googleapis.com');
    expect(calledUrl).not.toContain('test-secret-key');
    expect((calledInit.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'test-secret-key'
    );

    const json = (await res.json()) as {
      questions: Array<{
        id: string;
        format: string;
        prompt: string;
        answer: string;
        choices: string[];
        sourceTitle: string;
        sourceExcerpt: string;
        sourceKind: string;
        sourcePage?: number;
      }>;
    };
    expect(json.questions).toHaveLength(1);
    expect(json.questions[0]).toMatchObject({
      format: 'multiple_choice',
      prompt: 'What does a div element represent in HTML?',
      answer: 'A generic block-level container',
      sourceTitle: 'HTML_CSS',
      sourceExcerpt: 'A div is a block-level container element.',
      sourceKind: 'pdf',
      sourcePage: 1,
    });
    expect(json.questions[0].choices).toHaveLength(4);
    expect(json.questions[0].id).toBeTruthy();
  });

  it('returns 502 on upstream failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('rate limited', { status: 429 }))
    );

    const req = makeRequest({
      moduleName: 'HTML_CSS',
      text: 'A div is a block-level container element.',
      count: 2,
    });
    const res = await worker.fetch(req, BASE_ENV);
    expect(res.status).toBe(502);
  });
});
