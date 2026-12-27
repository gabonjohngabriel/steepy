export interface ParsedOcrVitals {
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  glucoseMgDl?: number;
  rawText: string;
}

const MMOL_TO_MGDL = 18.0182;

function inRange(val: number, min: number, max: number): boolean {
  return Number.isFinite(val) && val >= min && val <= max;
}

/**
 * Pure parser that extracts blood pressure (SYS/DIA), pulse (PUL/HR/BPM),
 * and blood glucose (mg/dL or mmol/L → mg/dL) from offline OCR text.
 */
export function parseVitalsFromOcrText(rawText: string): ParsedOcrVitals {
  const result: ParsedOcrVitals = { rawText };
  if (!rawText || typeof rawText !== 'string') return result;

  const normalized = rawText.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();

  // 1. Labeled SYS / DIA (e.g. "SYS 128 DIA 82 HR 68")
  const sysMatch = normalized.match(/\b(?:SYS|SYSTOLIC)\s*[:=]?\s*(\d{2,3})\b/i);
  const diaMatch = normalized.match(/\b(?:DIA|DIASTOLIC)\s*[:=]?\s*(\d{2,3})\b/i);
  if (sysMatch && diaMatch) {
    const sys = Number(sysMatch[1]);
    const dia = Number(diaMatch[1]);
    if (inRange(sys, 60, 260) && inRange(dia, 30, 160) && sys > dia) {
      result.systolic = sys;
      result.diastolic = dia;
    }
  }

  // 2. Slash BP format (e.g. "132 / 84 PUL 72" or "120/78")
  if (result.systolic === undefined || result.diastolic === undefined) {
    const slashMatch = normalized.match(/\b(\d{2,3})\s*\/\s*(\d{2,3})\b/);
    if (slashMatch) {
      const sys = Number(slashMatch[1]);
      const dia = Number(slashMatch[2]);
      if (inRange(sys, 60, 260) && inRange(dia, 30, 160) && sys > dia) {
        result.systolic = sys;
        result.diastolic = dia;
      }
    }
  }

  // 3. Pulse / Heart Rate (e.g. "PUL 72", "HR 68", "72 bpm", "PR 70")
  const pulseLabeled = normalized.match(
    /\b(?:PUL|PULSE|HR|PR)\s*[:=]?\s*(\d{2,3})\b/i
  );
  const pulseUnit = normalized.match(/\b(\d{2,3})\s*(?:BPM|\/MIN)\b/i);
  const pulseCandidate = pulseLabeled
    ? Number(pulseLabeled[1])
    : pulseUnit
      ? Number(pulseUnit[1])
      : undefined;
  if (pulseCandidate !== undefined && inRange(pulseCandidate, 35, 220)) {
    result.pulse = pulseCandidate;
  }

  // 4. Glucose in mmol/L (explicitly labeled → convert using 18.0182)
  const mmolMatch = normalized.match(/(\d{1,2}(?:\.\d{1,2})?)\s*mmol\s*\/?\s*l\b/i);
  if (mmolMatch) {
    const mmol = Number(mmolMatch[1]);
    const mgDl = Math.round(mmol * MMOL_TO_MGDL);
    if (inRange(mgDl, 20, 600)) {
      result.glucoseMgDl = mgDl;
    }
  }

  // 5. Glucose in mg/dL (explicitly labeled)
  if (result.glucoseMgDl === undefined) {
    const mgDlMatch = normalized.match(/(\d{2,3})\s*mg\s*\/?\s*d[l1]\b/i);
    if (mgDlMatch) {
      const mgDl = Number(mgDlMatch[1]);
      if (inRange(mgDl, 20, 600)) {
        result.glucoseMgDl = mgDl;
      }
    }
  }

  return result;
}

export type OfflineOcrResult =
  | { ok: true; data: ParsedOcrVitals }
  | { ok: false; error: string };

/**
 * Runs fully local, offline OCR on a BP monitor, glucometer, or scale image using
 * lazy-imported `tesseract.js` so the main bundle stays lean.
 */
export async function scanVitalsImageOffline(
  file: File | Blob
): Promise<OfflineOcrResult> {
  let worker: {
    recognize: (image: File | Blob) => Promise<{ data?: { text?: string } }>;
    terminate: () => Promise<unknown>;
  } | null = null;

  try {
    const tesseract = await import('tesseract.js');
    worker = await tesseract.createWorker('eng');
    const output = await worker.recognize(file);
    const rawText = output?.data?.text ?? '';
    const data = parseVitalsFromOcrText(rawText);
    return { ok: true, data };
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Offline OCR could not read the image. Please enter your readings manually.';
    return { ok: false, error: message };
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
