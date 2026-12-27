import { describe, expect, it } from 'vitest';
import {
  cleanPdfPages,
  extractPdfStudyCards,
  generateOfflineQuestions,
  sanitizeQuizQuestion,
} from '../engine/pdfQuizOffline';
import type { PdfPageText } from '../engine/pdfText';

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

  it('strips BulSU headers, code noise, glued headings, and generates clean 4-format quizzes & study cards', () => {
    const repeatedFooter = 'All Rights Reserved Department of Information Technology Module';
    const pages: PdfPageText[] = [
      {
        page: 1,
        text: [
          'Bulacan State University IT 206 - Event-Driven Programming College of Information and Communication Technology 02 Handout 1 3 | P a g e Example int add(int a, int b) { return a + b; } III.',
          'Polymorphism Polymorphism allows one method to perform different actions depending on the object that calls it.',
          'Methods A method is a block of code defined inside a class that performs a specific task.',
          'Classes and Objects A class is a blueprint or template that defines the properties and behaviors of an object.',
          repeatedFooter,
        ].join('\n'),
      },
      {
        page: 2,
        text: [
          'Bulacan State University IT 206 - Event-Driven Programming College of Information and Communication Technology 02 Handout 1 4 | P a g e',
          'Encapsulation is the bundling of data and methods that operate on that data inside a single unit.',
          'Inheritance is a mechanism that enables a subclass to acquire properties and behaviors from a superclass.',
          'Abstraction is the process of hiding internal implementation details while exposing essential features.',
          'void render() => { return; }',
          repeatedFooter,
        ].join('\n'),
      },
      {
        page: 3,
        text: [
          'Bulacan State University IT 206 - Event-Driven Programming College of Information and Communication Technology 02 Handout 1 Page 5 of 10',
          'Constructor A constructor is a special method that initializes a newly created object instance.',
          'Event Handler An event handler is a callback routine that responds when a user triggers an interface event.',
          'Polymorphism enables objects of different subclasses to be treated through a shared parent interface.',
          repeatedFooter,
        ].join('\n'),
      },
    ];

    const cleaned = cleanPdfPages(pages);
    expect(cleaned.length).toBeGreaterThanOrEqual(2);
    const cleanedBlob = cleaned.map((p) => p.text).join('\n');
    expect(cleanedBlob).not.toMatch(/Bulacan|Handout|P\s*a\s*g\s*e|IT 206|return a \+ b|\{|All Rights Reserved/i);
    expect(cleanedBlob).not.toContain('Polymorphism Polymorphism');
    expect(cleanedBlob).not.toContain('Methods A method is');
    expect(cleanedBlob).not.toContain('Classes and Objects A class is');
    expect(cleanedBlob).not.toMatch(/\bIII\.?\s*$/m);

    const questions = generateOfflineQuestions(pages, 'IT206_OOP', 20);
    expect(questions.length).toBeGreaterThanOrEqual(12);

    const formats = new Set(questions.map((q) => q.format));
    expect(formats.has('multiple_choice')).toBe(true);
    expect(formats.has('identification')).toBe(true);
    expect(formats.has('fill_blank')).toBe(true);
    expect(formats.has('matching')).toBe(true);

    for (const q of questions) {
      expect(q.prompt).not.toMatch(/Bulacan|Handout|P\s*a\s*g\s*e|IT 206|return a \+ b|\{/i);
      expect(q.prompt).not.toContain('What is Methods A method');
      expect(q.prompt).not.toContain('_____ Polymorphism');

      if (q.format === 'multiple_choice') {
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices).toContain(q.answer);
      }

      if (q.format === 'fill_blank') {
        expect(q.prompt).toContain('_____');
        const escaped = q.answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        expect(new RegExp(`\\b${escaped}\\b`, 'i').test(q.prompt)).toBe(false);
        expect([
          'information',
          'communication',
          'technology',
          'university',
          'handout',
          'example',
          'college',
          'programming',
          'page',
          'bulacan',
          'state',
        ]).not.toContain(q.answer.toLowerCase());
      }

      if (q.format === 'matching') {
        expect(q.matchingPairs).toHaveLength(3);
        const terms = new Set(q.matchingPairs!.map((p) => p.term.toLowerCase()));
        const defs = new Set(q.matchingPairs!.map((p) => p.definition.toLowerCase()));
        expect(terms.size).toBe(3);
        expect(defs.size).toBe(3);
        const parsed = JSON.parse(q.answer) as Record<string, string>;
        expect(Object.keys(parsed)).toHaveLength(3);
      }
    }

    // No consecutive identical formats when multiple formats remain
    for (let i = 1; i < Math.min(8, questions.length); i++) {
      expect(questions[i].format).not.toBe(questions[i - 1].format);
    }

    const cards = extractPdfStudyCards(pages, 'IT206_OOP');
    expect(cards.length).toBeGreaterThanOrEqual(6);
    for (const card of cards) {
      expect(card.sourceTitle).toBe('IT206_OOP');
      expect(card.term).not.toMatch(/Bulacan|Handout|IT 206|Methods A method|Classes and Objects/i);
      expect(card.summary).not.toMatch(/Bulacan|Handout|P\s*a\s*g\s*e|IT 206|return a \+ b|\{/i);
      expect(card.summary.length).toBeGreaterThan(10);
    }

    // Single-line pdfjs output (no newlines) still preserves prose next to inline banner & code noise
    const singleLinePages: PdfPageText[] = [
      {
        page: 1,
        text: 'Bulacan State University IT 206 - Event-Driven Programming College of Information and Communication Technology 02 Handout 1 3 | P a g e Example int add(int a, int b) { return a + b; } III. Polymorphism Polymorphism allows one method to perform different actions depending on the object that calls it.',
      },
    ];
    const singleCleaned = cleanPdfPages(singleLinePages);
    expect(singleCleaned).toHaveLength(1);
    expect(singleCleaned[0].text).toBe(
      'Polymorphism allows one method to perform different actions depending on the object that calls it.'
    );
  });

  it('fixes duplicate words, glued headings, leaked fill-in-the-blank answers, and syllabus-verb cloze items', () => {
    const pages: PdfPageText[] = [
      {
        page: 1,
        text: [
          'Encapsulation Encapsulation bundles data and methods inside a single class unit.',
          'Introduction Object-Oriented Programming (OOP) is a paradigm organized around objects and classes.',
          'Classes and Objects A class is a reusable template that defines fields and behaviors.',
          'Differentiate between classes and objects during software architecture design.',
          'Inheritance Inheritance allows subclasses to reuse methods from a parent class.',
        ].join('\n'),
      },
    ];

    const cleaned = cleanPdfPages(pages);
    const cleanedBlob = cleaned.map((p) => p.text).join('\n');
    expect(cleanedBlob).not.toContain('Encapsulation Encapsulation');
    expect(cleanedBlob).not.toContain('Introduction Object-Oriented');
    expect(cleanedBlob).not.toContain('Classes and Objects A class');
    expect(cleanedBlob).not.toContain('Inheritance Inheritance');

    const questions = generateOfflineQuestions(pages, 'OOP_Clean', 20);
    for (const q of questions) {
      expect(q.prompt).not.toMatch(/\bEncapsulation\s+Encapsulation\b/i);
      expect(q.prompt).not.toMatch(/\bInheritance\s+Inheritance\b/i);
      expect(q.prompt).not.toMatch(/^What is Introduction\b/i);
      expect(q.prompt).not.toMatch(/^Differentiate\b/i);
      if (q.format === 'fill_blank') {
        const escaped = q.answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        expect(new RegExp(`\\b${escaped}\\b`, 'i').test(q.prompt)).toBe(false);
      }
    }

    // Direct sanitizeQuizQuestion regression checks
    const dupMc = sanitizeQuizQuestion({
      id: 't1',
      format: 'multiple_choice',
      prompt: 'What is Encapsulation Encapsulation?',
      answer: 'bundles data and methods.',
      choices: ['a', 'b', 'c', 'bundles data and methods.'],
      sourceKind: 'pdf',
      sourceTitle: 'OOP',
      sourceExcerpt: 'Encapsulation bundles data and methods.',
    });
    expect(dupMc?.prompt).toBe('What is Encapsulation?');

    const leakedFb = sanitizeQuizQuestion({
      id: 't2',
      format: 'fill_blank',
      prompt: '_____ Inheritance allows subclasses to reuse code.',
      answer: 'Inheritance',
      sourceKind: 'pdf',
      sourceTitle: 'OOP',
      sourceExcerpt: 'Inheritance allows subclasses to reuse code.',
    });
    expect(leakedFb).toBeNull();

    const introMc = sanitizeQuizQuestion({
      id: 't3',
      format: 'multiple_choice',
      prompt: 'What is Introduction Object-Oriented Programming?',
      answer: 'a paradigm.',
      choices: ['a paradigm.', 'b', 'c', 'd'],
      sourceKind: 'pdf',
      sourceTitle: 'OOP',
      sourceExcerpt: 'Object-Oriented Programming is a paradigm.',
    });
    expect(introMc).toBeNull();

    const longMc = sanitizeQuizQuestion({
      id: 't4',
      format: 'multiple_choice',
      prompt: 'What is One Two Three Four Five Six Seven?',
      answer: 'too long.',
      choices: ['too long.', 'b', 'c', 'd'],
      sourceKind: 'pdf',
      sourceTitle: 'OOP',
      sourceExcerpt: 'Too long subject.',
    });
    expect(longMc).toBeNull();
  });
});
