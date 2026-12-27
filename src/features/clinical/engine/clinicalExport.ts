import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type {
  ClinicalLanguage,
  ClinicalReportSummary,
  ClinicalVitalLog,
  CycleCheckIn,
  MedicationLog,
  RecoveryCheckIn,
  WearableSummary,
} from '../types';
import {
  CLINICAL_COPY,
  CLINICAL_DISCLAIMER,
  KEY_EVIDENCE_CITATIONS,
  classifyBloodPressure,
  classifyGlucose,
} from './clinical';

function safeFilenamePart(value: string): string {
  const cleaned = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return cleaned || 'patient';
}

function triggerDownload(url: string, filename: string): void {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generates and downloads a crisp 1-page A4 clinician-grade e-Consulta PDF report.
 */
export interface ClinicalExportExtras {
  wearableSummary?: WearableSummary | null;
  recoveryCheckIns?: readonly RecoveryCheckIn[];
}

export function formatVisitSummaryText(
  report: ClinicalReportSummary,
  patientName: string,
  extras?: ClinicalExportExtras
): string {
  const lines: string[] = [
    `Steepy Health — 7-Day Visit Summary (${report.periodStartKey} to ${report.periodEndKey})`,
    `Patient: ${patientName || 'Patient'}`,
    '',
  ];
  if (report.bpOverallMean) {
    lines.push(
      `Blood Pressure (7d avg): ${report.bpOverallMean.systolic}/${report.bpOverallMean.diastolic} mm Hg${
        report.bpOverallMean.pulse ? ` · HR ${report.bpOverallMean.pulse}` : ''
      } (n=${report.bpOverallMean.count})`
    );
  }
  if (report.glucoseFastingMean) {
    lines.push(
      `Glucose (fasting avg): ${report.glucoseFastingMean.meanMgDl} mg/dL (n=${report.glucoseFastingMean.count})`
    );
  }
  if (report.latestWeightKg !== null) {
    lines.push(`Latest Weight: ${report.latestWeightKg} kg`);
  }
  if (extras?.wearableSummary && extras.wearableSummary.daysCount > 0) {
    lines.push(
      `Connected Health (${extras.wearableSummary.provider}, simulated): ${extras.wearableSummary.avgSteps7d.toLocaleString()} avg steps/day · ${extras.wearableSummary.avgSleepHours7d}h avg sleep`
    );
  }
  if (report.medAdherencePercent !== null) {
    lines.push(
      `Medications: ${report.medsTakenCount}/${report.medsScheduledCount} doses taken (${report.medAdherencePercent}%)`
    );
  }
  const latestDifficult = (extras?.recoveryCheckIns ?? [])
    .filter((r) => r.difficultyNote.trim() || r.difficultyTags.length > 0)
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, 3);
  if (latestDifficult.length > 0) {
    lines.push('', 'What still feels difficult:');
    for (const item of latestDifficult) {
      const tags = item.difficultyTags.length
        ? `[${item.difficultyTags.join(', ')}] `
        : '';
      lines.push(`- ${item.dateKey}: ${tags}${item.difficultyNote.trim() || 'Noted'}`);
    }
  }
  lines.push('', CLINICAL_DISCLAIMER.en);
  return lines.join('\n');
}

/**
 * Draws the eKonsulta Medical Clinic vector emblem directly onto the jsPDF
 * letterhead so PDF export remains 100% synchronous and offline-safe.
 */
function drawEkonsultaLogoPdf(
  doc: jsPDF,
  x: number,
  y: number,
  heightMm = 11.5
): void {
  // Base coordinate system mirrors public/ui/brand/ekonsulta.svg (319 x 73)
  const s = heightMm / 73;
  const px = (vx: number) => x + vx * s;
  const py = (vy: number) => y + vy * s;

  // 1) Mint-green stethoscope curve wrapping from top dot around bottom-left
  doc.setDrawColor(89, 245, 158);
  doc.setLineWidth(4.8 * s);
  doc.setLineCap('round');
  const cx = 36.8;
  const cy = 36.5;
  const r = 29.2;
  const steps = 36;
  // Arc from ~ -92 deg clockwise around to ~ +172 deg (leaving open upper-left gap)
  const startDeg = -90;
  const endDeg = 175;
  for (let i = 0; i < steps; i++) {
    const a1 = ((startDeg + ((endDeg - startDeg) * i) / steps) * Math.PI) / 180;
    const a2 =
      ((startDeg + ((endDeg - startDeg) * (i + 1)) / steps) * Math.PI) / 180;
    doc.line(
      px(cx + Math.cos(a1) * r),
      py(cy + Math.sin(a1) * r),
      px(cx + Math.cos(a2) * r),
      py(cy + Math.sin(a2) * r)
    );
  }
  // Right-bottom stethoscope chest corner bar (square-rounded bottom-right accent)
  doc.line(px(cx + r), py(cy), px(cx + r), py(cy + r));
  doc.line(px(cx + 2), py(cy + r), px(cx + r), py(cy + r));
  // Mint-green ear-tip nodes
  doc.setFillColor(89, 245, 158);
  doc.circle(px(36.8), py(7.3), 4.0 * s, 'F');
  doc.circle(px(7.9), py(35.0), 4.0 * s, 'F');

  // 2) Blue rounded 'e' emblem with centered '+' cross
  doc.setDrawColor(27, 155, 255);
  doc.setLineWidth(7.6 * s);
  doc.setLineCap('round');
  const er = 18.8;
  const eSteps = 32;
  const eStart = 42;
  const eEnd = 360;
  for (let i = 0; i < eSteps; i++) {
    const a1 = ((eStart + ((eEnd - eStart) * i) / eSteps) * Math.PI) / 180;
    const a2 =
      ((eStart + ((eEnd - eStart) * (i + 1)) / eSteps) * Math.PI) / 180;
    doc.line(
      px(cx + Math.cos(a1) * er),
      py(cy + Math.sin(a1) * er),
      px(cx + Math.cos(a2) * er),
      py(cy + Math.sin(a2) * er)
    );
  }
  // Horizontal bar of 'e' + vertical stem forming '+'
  doc.setFillColor(27, 155, 255);
  doc.rect(px(17.5), py(33.3), 38.8 * s, 6.8 * s, 'F');
  doc.rect(px(33.4), py(27.5), 7.0 * s, 18.4 * s, 'F');
  doc.setLineCap('butt');

  // 3) Bold dark clinical navy uppercase wordmark "E-KONSULTA"
  const targetWidthMm = 220 * s;
  doc.setTextColor(30, 58, 95);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize((22.6 * s * 2.83464567) / 0.718);
  const wordmark = 'E-KONSULTA';
  const wordmarkNaturalW = doc.getTextWidth(wordmark);
  const wordmarkCharSpace = Math.max(
    0,
    (targetWidthMm - wordmarkNaturalW) / (wordmark.length - 1)
  );
  let wmCursorX = px(80.8);
  const wmBaselineY = py(39.2);
  for (const ch of wordmark) {
    doc.text(ch, wmCursorX, wmBaselineY);
    wmCursorX += doc.getTextWidth(ch) + wordmarkCharSpace;
  }

  // 4) Crisp slate-gray uppercase wordmark "MEDICAL CLINIC" + ®
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(Math.max(6.8, (14.5 * s * 2.83464567) / 0.718));
  const label = 'MEDICAL CLINIC';
  const labelNaturalW = doc.getTextWidth(label);
  const labelCharSpace = Math.max(
    0,
    (targetWidthMm - labelNaturalW) / (label.length - 1)
  );
  let cursorX = px(80.8);
  const baselineY = py(59.5);
  for (const ch of label) {
    doc.text(ch, cursorX, baselineY);
    cursorX += doc.getTextWidth(ch) + labelCharSpace;
  }

  // Registered mark ®
  const regX = px(311);
  const regY = py(17.5);
  doc.setDrawColor(71, 85, 105);
  doc.setLineWidth(0.28);
  doc.circle(regX, regY, 4.8 * s, 'S');
  doc.setFontSize(Math.max(4, 7.2 * s * 2.55));
  doc.text('R', regX, regY + 2.2 * s, { align: 'center' });
}

export function exportClinicalPdf(
  report: ClinicalReportSummary,
  vitals: readonly ClinicalVitalLog[],
  meds: readonly MedicationLog[],
  patientName: string,
  lang: ClinicalLanguage = 'en',
  cycleCheckIns?: readonly CycleCheckIn[],
  extras?: ClinicalExportExtras
): jsPDF {
  void lang;
  const resolvedLang: ClinicalLanguage = 'en';
  const copy = CLINICAL_COPY[resolvedLang];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  const refCode = `EK-${report.periodEndKey.replace(/-/g, '')}`;
  let y = 10;

  // ── Formal White Clinic Letterhead (eKonsulta Vector Logo + Doc Info) ──
  drawEkonsultaLogoPdf(doc, margin, y + 1, 11.5);
  doc.setTextColor(30, 58, 95);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('OUTPATIENT CLINICAL MONITORING REPORT', pageWidth - margin, y + 4.5, {
    align: 'right',
  });
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.text(
    '7-Day Person-Generated Health Data (PGD)',
    pageWidth - margin,
    y + 8.5,
    { align: 'right' }
  );
  doc.text(
    `Ref: ${refCode}  |  Period: ${report.periodStartKey} to ${report.periodEndKey}`,
    pageWidth - margin,
    y + 12.2,
    { align: 'right' }
  );
  y += 14.5;

  // Double-rule navy medical letterhead divider
  doc.setDrawColor(30, 58, 95);
  doc.setLineWidth(0.75);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.line(margin, y + 1.1, pageWidth - margin, y + 1.1);
  y += 3.5;

  // ── Patient & Encounter Information Grid ──
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.setLineWidth(0.25);
  doc.rect(margin, y, contentWidth, 12.5, 'FD');
  const col4 = contentWidth / 4;
  for (let i = 1; i < 4; i++) {
    doc.line(margin + col4 * i, y, margin + col4 * i, y + 12.5);
  }

  const metaCells = [
    ['PATIENT NAME', patientName || 'Patient'],
    ['REPORTING PERIOD', `${report.periodStartKey} – ${report.periodEndKey}`],
    ['GENERATED (UTC)', report.generatedAt.slice(0, 16).replace('T', ' ')],
    [
      'LOGS RECORDED',
      `${report.totalVitalsCount} vitals · ${report.sleepDaysLogged} sleep nights`,
    ],
  ] as const;

  metaCells.forEach(([label, value], i) => {
    const cx = margin + col4 * i + 2.5;
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.text(label, cx, y + 4.3);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.text(value.slice(0, 28), cx, y + 9.2);
  });
  y += 15.5;

  // ── Section 1: Vital Signs, Adherence & Recovery Summary ──
  doc.setTextColor(30, 58, 95);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('SECTION 1 — CLINICAL SUMMARY (7-DAY AVERAGES)', margin, y + 2.5);
  y += 4;

  const colGap = 4;
  const colW = (contentWidth - colGap) / 2;
  const driversText =
    report.burnoutDrivers.length > 0
      ? report.burnoutDrivers.join(', ')
      : 'None flagged';
  const driverLines = doc.splitTextToSize(`Drivers: ${driversText}`, colW - 6);
  const shownDriverLines = driverLines.slice(0, 2);
  const extraDriverH = Math.max(0, shownDriverLines.length - 1) * 3.8;
  const cardH = 38 + extraDriverH;

  // Left box: Cardiopulmonary & Metabolic
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, colW, cardH, 'FD');
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, colW, 6.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(30, 58, 95);
  doc.text(copy.sectionBloodPressure, margin + 3, y + 4.3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(30, 41, 59);

  const fmtBp = (m: ClinicalReportSummary['bpOverallMean']) =>
    m
      ? `${m.systolic}/${m.diastolic} mm Hg${m.pulse ? ` · HR ${m.pulse}` : ''} (n=${m.count})`
      : copy.noDataDash;

  doc.text(`${copy.labelAmMean}: ${fmtBp(report.bpAmMean)}`, margin + 3, y + 11.2);
  doc.text(`${copy.labelPmMean}: ${fmtBp(report.bpPmMean)}`, margin + 3, y + 16);
  doc.text(
    `${copy.labelOverallMean}: ${fmtBp(report.bpOverallMean)}`,
    margin + 3,
    y + 20.8
  );
  doc.text(
    `${copy.labelControlRate}: ${report.bpControlPercent !== null ? `${report.bpControlPercent}%` : copy.noDataDash}`,
    margin + 3,
    y + 25.6
  );
  doc.text(
    `${copy.labelFasting}: ${report.glucoseFastingMean ? `${report.glucoseFastingMean.meanMgDl} mg/dL (n=${report.glucoseFastingMean.count})` : copy.noDataDash}`,
    margin + 3,
    y + 30.4
  );
  doc.text(
    `${copy.labelWeight} / ${copy.labelHeight} / ${copy.labelBmi}: ${report.latestWeightKg ?? '—'} kg / ${report.latestHeightCm ?? '—'} cm / ${report.bmi ?? '—'}`,
    margin + 3,
    y + 35.2
  );

  // Right box: Adherence, Sleep & Recovery
  const rightX = margin + colW + colGap;
  doc.setFillColor(255, 255, 255);
  doc.rect(rightX, y, colW, cardH, 'FD');
  doc.setFillColor(241, 245, 249);
  doc.rect(rightX, y, colW, 6.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(30, 58, 95);
  doc.text(copy.sectionSleepBurnout, rightX + 3, y + 4.3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `${copy.labelAdherence}: ${report.medAdherencePercent !== null ? `${report.medAdherencePercent}% (${report.medsTakenCount}/${report.medsScheduledCount})` : copy.noDataDash}`,
    rightX + 3,
    y + 11.2
  );
  doc.text(
    `${copy.labelSleepMean}: ${report.sleepMeanHours !== null ? `${report.sleepMeanHours} h` : copy.noDataDash} (${report.sleepDaysLogged} nights)`,
    rightX + 3,
    y + 16
  );
  doc.text(
    `${copy.labelBurnoutScore}: ${report.burnoutScore}/100 (${report.burnoutZone})`,
    rightX + 3,
    y + 20.8
  );
  doc.text(shownDriverLines, rightX + 3, y + 25.6);
  doc.text(
    `${copy.labelRecoveryMins}: ${report.breathworkSessionsCount} sessions (${report.breathworkTotalMinutes} min)`,
    rightX + 3,
    y + 30.4 + extraDriverH
  );
  doc.text(
    `${copy.labelQuizAccuracy}: ${report.quizAccuracyPercent !== null ? `${report.quizAccuracyPercent}% (${report.quizAttemptsCount} Qs)` : copy.noDataDash}`,
    rightX + 3,
    y + 35.2 + extraDriverH
  );
  y += cardH + 4;

  // ── Section 2: Non-Diagnostic Clinical Attention Flags ──
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 58, 95);
  doc.text(
    'SECTION 2 — CLINICAL ATTENTION FLAGS (NON-DIAGNOSTIC)',
    margin,
    y + 2.5
  );
  y += 4;

  const visibleFlags = report.flags.slice(0, 4);
  for (const flag of visibleFlags) {
    if (flag.severity === 'urgent') {
      doc.setFillColor(254, 242, 242);
      doc.setDrawColor(220, 38, 38);
      doc.setTextColor(127, 29, 29);
    } else if (flag.severity === 'attention') {
      doc.setFillColor(255, 251, 235);
      doc.setDrawColor(217, 119, 6);
      doc.setTextColor(120, 53, 15);
    } else {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(148, 163, 184);
      doc.setTextColor(51, 65, 85);
    }
    doc.setLineWidth(0.25);
    doc.rect(margin, y, contentWidth, 9.2, 'FD');
    // Left clinical severity accent bar
    doc.setFillColor(
      flag.severity === 'urgent' ? 185 : flag.severity === 'attention' ? 217 : 100,
      flag.severity === 'urgent' ? 28 : flag.severity === 'attention' ? 119 : 116,
      flag.severity === 'urgent' ? 28 : flag.severity === 'attention' ? 6 : 139
    );
    doc.rect(margin, y, 1.4, 9.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text(
      `[${copy.severityLabels[flag.severity].toUpperCase()}] ${flag.title}${flag.citationPmid ? ` (PMID ${flag.citationPmid})` : ''}`,
      margin + 3.2,
      y + 3.6
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    const detailLine = doc.splitTextToSize(flag.detail, contentWidth - 6);
    doc.text(detailLine.slice(0, 1), margin + 3.2, y + 7.2);
    y += 10.2;
  }
  y += 2;

  // ── Section 3: 7-Day Vital Signs Log Table ──
  doc.setTextColor(30, 58, 95);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text(
    'SECTION 3 — 7-DAY VITAL SIGNS LOG (AHA/ACC & ADA REFERENCE BANDS)',
    margin,
    y + 2.5
  );
  y += 4;

  // Table header
  doc.setFillColor(30, 58, 95);
  doc.rect(margin, y, contentWidth, 6, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.text('Date', margin + 2, y + 4);
  doc.text('Slot', margin + 25, y + 4);
  doc.text('BP (mm Hg)', margin + 40, y + 4);
  doc.text('Pulse', margin + 68, y + 4);
  doc.text('Glucose', margin + 84, y + 4);
  doc.text('AHA/ADA Band', margin + 114, y + 4);
  doc.text('Src', pageWidth - margin - 2, y + 4, { align: 'right' });
  y += 6;

  const tableRows = [...vitals]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.9);
  if (tableRows.length === 0) {
    doc.setDrawColor(203, 213, 225);
    doc.setTextColor(71, 85, 105);
    doc.rect(margin, y, contentWidth, 6.5);
    doc.text(copy.emptyVitals, margin + 2, y + 4.3);
    y += 6.5;
  } else {
    tableRows.forEach((v, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 5.4, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 5.4);
      doc.setTextColor(30, 41, 59);
      const bpText =
        v.systolic && v.diastolic
          ? `${v.systolic}/${v.diastolic}`
          : copy.noDataDash;
      const gluText = v.glucoseMgDl
        ? `${v.glucoseMgDl} mg/dL (${v.glucoseContext ?? 'random'})`
        : copy.noDataDash;
      let bandLabel = copy.noDataDash;
      if (v.systolic && v.diastolic) {
        bandLabel = copy.bpBands[classifyBloodPressure(v.systolic, v.diastolic)];
      } else if (v.glucoseMgDl) {
        bandLabel =
          copy.glucoseBands[
            classifyGlucose(v.glucoseMgDl, v.glucoseContext ?? 'random')
          ];
      }
      doc.text(v.dateKey, margin + 2, y + 3.7);
      doc.text(v.slot.toUpperCase(), margin + 25, y + 3.7);
      doc.text(bpText, margin + 40, y + 3.7);
      doc.text(v.pulse ? String(v.pulse) : '—', margin + 68, y + 3.7);
      doc.text(gluText, margin + 84, y + 3.7);
      doc.text(bandLabel.slice(0, 34), margin + 114, y + 3.7);
      doc.text(v.source, pageWidth - margin - 2, y + 3.7, { align: 'right' });
      y += 5.4;
    });
  }
  y += 3.5;

  // ── Section 4: Medications, Connected Activity & Patient Notes ──
  if (y < 252) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(30, 58, 95);
    doc.text(
      `SECTION 4 — ${copy.sectionMedications.toUpperCase()} & NOTES`,
      margin,
      y + 2.5
    );
    y += 4;

    const uniqueMedNames = Array.from(
      new Set(meds.map((m) => (m.dose ? `${m.name} (${m.dose})` : m.name)))
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Doses Taken: ${report.medsTakenCount}/${report.medsScheduledCount} · Regimen: ${
        uniqueMedNames.length > 0 ? uniqueMedNames.join(' · ').slice(0, 95) : copy.emptyMeds
      }`,
      margin,
      y + 2.5
    );
    y += 4.2;

    doc.setFontSize(6.6);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Medication Safety (PMID 32347811): Never double-dose after a missed dose; verify food/timing notes and discuss recurring missed doses with your clinician.',
      margin,
      y + 2.2
    );
    y += 4;

    if (
      extras?.wearableSummary &&
      extras.wearableSummary.daysCount > 0 &&
      y < 250
    ) {
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(7);
      doc.text(
        `Connected Health (${extras.wearableSummary.provider}, simulated): ${extras.wearableSummary.avgSteps7d.toLocaleString()} avg steps/day · ${extras.wearableSummary.avgSleepHours7d}h avg sleep`,
        margin,
        y + 2.2
      );
      y += 4;
    }

    const latestRecovery = (extras?.recoveryCheckIns ?? [])
      .filter((r) => r.difficultyNote.trim() || r.difficultyTags.length > 0)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
    if (latestRecovery && y < 252) {
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(7);
      doc.text(
        `Home Recovery Note (${latestRecovery.dateKey}): ${
          latestRecovery.difficultyTags.length > 0
            ? `[${latestRecovery.difficultyTags.join(', ')}] `
            : ''
        }${latestRecovery.difficultyNote.slice(0, 90)}`,
        margin,
        y + 2.2
      );
      y += 4;
    }

    if (cycleCheckIns && cycleCheckIns.length > 0 && y < 254) {
      const latestCycle = [...cycleCheckIns].sort((a, b) =>
        b.timestamp.localeCompare(a.timestamp)
      )[0];
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(7);
      doc.text(
        `Cycle Tracking: ${cycleCheckIns.length} ${
          cycleCheckIns.length === 1 ? 'log' : 'logs'
        } (latest ${latestCycle.dateKey}: ${latestCycle.phase}, energy ${latestCycle.energyLevel}${
          latestCycle.symptomNote ? ` · ${latestCycle.symptomNote.slice(0, 40)}` : ''
        })`,
        margin,
        y + 2.2
      );
    }
  }

  // ── Formal Medical Disclaimer Box ──
  const discY = 256;
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.25);
  doc.rect(margin, discY, contentWidth, 10.5, 'FD');
  doc.setTextColor(120, 53, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.text(copy.disclaimerLabel, margin + 2.5, discY + 3.6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  const disclaimerLines = doc.splitTextToSize(
    CLINICAL_DISCLAIMER[resolvedLang],
    contentWidth - 5
  );
  doc.text(disclaimerLines.slice(0, 2), margin + 2.5, discY + 7);

  // ── Clinician Review Signature Line & Evidence Footer ──
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.text(
    'Clinician Review / Notes: ____________________________________________________    Signature / Date: ________________________',
    margin,
    272.5
  );

  const pmids = KEY_EVIDENCE_CITATIONS.map((c) =>
    c.pmid ? `PMID ${c.pmid}` : c.source
  ).join(', ');
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, 276, pageWidth - margin, 276);
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(6.3);
  doc.text(`Key Evidence: ${pmids}`, margin, 280);
  doc.text(
    `References: AHA/ACC Blood Pressure Categories · ADA Glycemic Reference Ranges · Fincham et al. (2023)   |   Ref: ${refCode} · Page 1 of 1`,
    margin,
    283.8
  );

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    doc.save(
      `econsulta-report-${safeFilenamePart(patientName)}-${report.periodEndKey}.pdf`
    );
  }
  return doc;
}

/**
 * Captures the rendered clinical summary card as a crisp 2x PNG suitable for
 * Messenger/Viber e-Consulta sharing and triggers a browser download.
 */
export async function exportClinicalPng(
  element: HTMLElement,
  filename?: string
): Promise<string> {
  const dataUrl = await toPng(element, {
    pixelRatio: 2,
    backgroundColor: '#FFFFFF',
  });
  const outName = filename ?? `econsulta-summary-${new Date().toISOString().slice(0, 10)}.png`;
  triggerDownload(dataUrl, outName);
  return dataUrl;
}

/**
 * Downloads the full structured Person-Generated Data (PGD) payload as JSON,
 * including mandatory clinician disclaimer and cited evidence records.
 */
export function exportClinicalJson(
  report: ClinicalReportSummary,
  vitals: readonly ClinicalVitalLog[],
  meds: readonly MedicationLog[],
  patientName: string,
  cycleCheckIns?: readonly CycleCheckIn[]
): string {
  const payload = {
    schema: 'econsulta_pgd_v1',
    exportedAt: new Date().toISOString(),
    patientName,
    disclaimer: CLINICAL_DISCLAIMER.en,
    report: {
      ...report,
      language: 'en' as ClinicalLanguage,
      disclaimer: CLINICAL_DISCLAIMER.en,
    },
    vitals,
    medications: meds,
    cycleCheckIns: cycleCheckIns ?? [],
    citations: KEY_EVIDENCE_CITATIONS,
  };
  const json = JSON.stringify(payload, null, 2);

  if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    triggerDownload(
      url,
      `econsulta-pgd-${safeFilenamePart(patientName)}-${report.periodEndKey}.json`
    );
    setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup errors
      }
    }, 1000);
  }

  return json;
}
