import { describe, expect, it } from 'vitest';
import { extractPdfText } from '../engine/pdfText';
import { makeSamplePdf, makeSampleStatisticsPdf } from '../engine/samplePdf';

async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
    reader.readAsArrayBuffer(blob);
  });
}

describe('extractPdfText', () => {
  it('extracts text from sample pdf', async () => {
    const buf = await blobToArrayBuffer(makeSampleStatisticsPdf());
    const pages = await extractPdfText(buf);

    expect(pages).toHaveLength(1);
    expect(pages[0].page).toBe(1);
    expect(pages[0].text).toContain('Statistics: Quick Review');
    expect(pages[0].text).toContain('Standard deviation');
    expect(pages[0].text).toContain('Correlation does not imply causation.');
    // Whitespace collapsed to single spaces
    expect(pages[0].text).not.toMatch(/\s{2,}/);
  });

  it('returns empty pages for textless pdf', async () => {
    const textless = makeSamplePdf('', []);
    const buf = await blobToArrayBuffer(textless);
    const pages = await extractPdfText(buf);

    expect(pages).toEqual([]);
  });

  it('drops pages with fewer than 40 characters', async () => {
    const shortPdf = makeSamplePdf('Hi', ['Tiny text.']);
    const buf = await blobToArrayBuffer(shortPdf);
    const pages = await extractPdfText(buf);

    expect(pages).toEqual([]);
  });

  it('respects maxPages limit', async () => {
    const buf = await blobToArrayBuffer(makeSampleStatisticsPdf());
    const pages = await extractPdfText(buf, 0);

    expect(pages).toEqual([]);
  });
});
