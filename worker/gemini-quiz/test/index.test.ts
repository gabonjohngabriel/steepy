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
    expect(calledUrl).toContain('models/gemini-4-hydrogen:generateContent');
    expect(calledUrl).not.toContain('test-secret-key');
    expect((calledInit.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'test-secret-key'
    );
    const sentBody = JSON.parse(String(calledInit.body)) as {
      generationConfig?: { thinkingConfig?: { thinkingLevel?: string } };
    };
    expect(sentBody.generationConfig?.thinkingConfig?.thinkingLevel).toBe('LOW');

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

  it('allows same-origin POST even when not explicitly listed in ALLOWED_ORIGINS', async () => {
    const req = new Request('https://steepy.gabonjohngabriel.workers.dev/api/quiz', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://steepy.gabonjohngabriel.workers.dev',
      },
      body: JSON.stringify({
        moduleName: 'Bio',
        text: 'Mitochondria produce ATP for cellular work.',
        count: 1,
      }),
    });

    const res = await worker.fetch(req, { ALLOWED_ORIGINS: 'http://localhost:5173' });
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ error: 'Quiz service not configured' });
  });

  it('delegates non-API requests to ASSETS binding when present', async () => {
    const assetFetch = vi.fn().mockResolvedValue(new Response('<h1>Steepy</h1>', { status: 200 }));
    const req = new Request('https://steepy.gabonjohngabriel.workers.dev/about');

    const res = await worker.fetch(req, {
      ...BASE_ENV,
      ASSETS: { fetch: assetFetch },
    });

    expect(assetFetch).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toBe('<h1>Steepy</h1>');
  });

  it('returns 404 JSON for unknown /api routes even when ASSETS is present', async () => {
    const assetFetch = vi.fn();
    const req = new Request('https://steepy.gabonjohngabriel.workers.dev/api/unknown');

    const res = await worker.fetch(req, {
      ...BASE_ENV,
      ASSETS: { fetch: assetFetch },
    });

    expect(assetFetch).not.toHaveBeenCalled();
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: 'Not found' });
  });

  it('skips thought parts when parsing Gemini 4 Hydrogen response JSON', async () => {
    const geminiPayload = {
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: 'Let me design a concise question.' },
              {
                text: JSON.stringify({
                  questions: [
                    {
                      format: 'multiple_choice',
                      prompt: 'What does a div element represent in HTML?',
                      answer: 'A generic block-level container',
                      choices: [
                        'A generic block-level container',
                        'An inline emphasis tag',
                        'A table header cell',
                        'A script loader',
                      ],
                      sourceExcerpt: 'A div is a block-level container element.',
                    },
                  ],
                }),
              },
            ],
          },
        },
      ],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(geminiPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );

    const res = await worker.fetch(
      makeRequest({
        moduleName: 'HTML_CSS',
        text: 'A div is a block-level container element.',
        count: 1,
      }),
      BASE_ENV
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { questions: Array<{ answer: string }> };
    expect(json.questions[0].answer).toBe('A generic block-level container');
  });
});
