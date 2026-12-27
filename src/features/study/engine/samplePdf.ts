/** Build a tiny valid single-page PDF (ASCII only) so the demo works without a real module. */
export function makeSamplePdf(title: string, lines: readonly string[]): Blob {
  const esc = (s: string) =>
    s.replace(/[^\x20-\x7E]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const text: string[] = ['BT', '/F1 22 Tf', '56 740 Td', `(${esc(title)}) Tj`, '/F1 13 Tf'];
  for (const line of lines) {
    text.push('0 -22 Td', `(${esc(line)}) Tj`);
  }
  text.push('ET');
  const stream = text.join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 5 0 R /Resources << /Font << /F1 4 0 R >> >> >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export const SAMPLE_PDF_NAME = 'Sample Study Module - Statistics.pdf';

export function makeSampleStatisticsPdf(): Blob {
  return makeSamplePdf('Statistics: Quick Review', [
    '1. Mean, median and mode summarise the centre of data.',
    '2. Standard deviation measures how spread out values are.',
    '3. A p-value below 0.05 is commonly called significant.',
    '4. Correlation does not imply causation.',
    '5. Confidence intervals show a plausible range for a mean.',
    '',
    'Tip: take a slow breath between sections.',
  ]);
}
