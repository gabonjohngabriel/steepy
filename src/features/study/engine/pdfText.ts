import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export type PdfPageText = {
  page: number;
  text: string;
};

const MIN_PAGE_CHARS = 40;

if (
  !pdfjs.GlobalWorkerOptions.workerSrc &&
  typeof import.meta !== 'undefined' &&
  !(import.meta as unknown as { env?: { VITEST?: unknown } }).env?.VITEST
) {
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
}

/**
 * Extracts normalized plain text per page from a PDF ArrayBuffer.
 * Drops pages with fewer than 40 characters so blank/image-only pages
 * are ignored (and scanned/textless PDFs return []).
 */
export async function extractPdfText(
  data: ArrayBuffer,
  maxPages = 200
): Promise<PdfPageText[]> {
  if (maxPages <= 0 || data.byteLength === 0) return [];

  const bytes = new Uint8Array(data.slice(0));
  const loadingTask = pdfjs.getDocument({
    data: bytes,
    useSystemFonts: true,
  });

  try {
    const doc = await loadingTask.promise;
    const limit = Math.min(doc.numPages, maxPages);
    const pages: PdfPageText[] = [];

    for (let pageNum = 1; pageNum <= limit; pageNum++) {
      const page = await doc.getPage(pageNum);
      try {
        const content = await page.getTextContent();
        const raw = content.items
          .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
          .join(' ');
        const normalized = raw.replace(/\s+/g, ' ').trim();
        if (normalized.length >= MIN_PAGE_CHARS) {
          pages.push({ page: pageNum, text: normalized });
        }
      } finally {
        page.cleanup();
      }
    }

    return pages;
  } finally {
    await loadingTask.destroy();
  }
}
