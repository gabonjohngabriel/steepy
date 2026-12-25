import { describe, expect, it } from 'vitest';
import { generateOfflineQuestions } from '../pdfQuizOffline';
import type { PdfPageText } from '../pdfText';

describe('generateOfflineQuestions', () => {
  it('turns definition sentences into multiple-choice questions with normalized term and 4 unique choices', () => {
    const pages: PdfPageText[] = [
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

    const questions = generateOfflineQuestions(pages, 'HTML_CSS');
    const divQ = questions.find((q) => q.prompt === 'What is div?');

    expect(divQ).toBeDefined();
    expect(divQ?.format).toBe('multiple_choice');
    expect(divQ?.answer).toBe('a block-level container element.');
    expect(divQ?.choices).toHaveLength(4);
    expect(new Set(divQ?.choices).size).toBe(4);
    expect(divQ?.choices).toContain(divQ?.answer);
    expect(divQ?.sourceKind).toBe('pdf');
    expect(divQ?.sourceTitle).toBe('HTML_CSS');
    expect(divQ?.sourcePage).toBe(1);
    expect(divQ?.sourceExcerpt).toBe('A div is a block-level container element.');
  });

  it('produces fill-in-the-blank cloze questions for non-definition sentences and avoids stop words', () => {
    const pages: PdfPageText[] = [
      {
        page: 2,
        text: 'Browsers parse stylesheets carefully before painting pixels onto the viewport.',
      },
    ];

    const questions = generateOfflineQuestions(pages, 'Rendering');
    expect(questions).toHaveLength(1);
    expect(questions[0].format).toBe('fill_blank');
    expect(questions[0].prompt).toContain('_____');
    expect(questions[0].answer).toBe('stylesheets');
    expect(questions[0].sourceKind).toBe('pdf');
    expect(questions[0].sourcePage).toBe(2);
    expect(questions[0].id).toBe('pdf-Rendering-2-0');
  });

  it('generates deterministic unique ids and respects max limit', () => {
    const sentences = Array.from(
      { length: 30 },
      (_, i) =>
        `Concept${i} is a distinct foundational principle number ${i} in software engineering.`
    );
    const pages: PdfPageText[] = [
      { page: 1, text: sentences.slice(0, 15).join(' ') },
      { page: 2, text: sentences.slice(15).join(' ') },
    ];

    const q1 = generateOfflineQuestions(pages, 'SE101', 12);
    const q2 = generateOfflineQuestions(pages, 'SE101', 12);

    expect(q1).toHaveLength(12);
    expect(new Set(q1.map((q) => q.id)).size).toBe(12);
    expect(q1.map((q) => q.id)).toEqual(q2.map((q) => q.id));
  });

  it('returns empty array when pages are empty or max is 0', () => {
    expect(generateOfflineQuestions([], 'Empty')).toEqual([]);
    expect(
      generateOfflineQuestions(
        [{ page: 1, text: 'A div is a block-level container element.' }],
        'HTML',
        0
      )
    ).toEqual([]);
  });
});
