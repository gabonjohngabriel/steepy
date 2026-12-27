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
} from '../types/clinical';
import {
  CLINICAL_COPY,
  CLINICAL_DISCLAIMER,
  KEY_EVIDENCE_CITATIONS,
  classifyBloodPressure,
  classifyGlucose,
} from './clinicalEngine';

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
  let y = 10;

  // Header Bar
  doc.setFillColor(44, 62, 54);
  doc.rect(margin, y, contentWidth, 16, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(copy.reportTitle, margin + 4, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(copy.reportSubtitle, margin + 4, y + 12.5);
  doc.text(`${report.periodStartKey} to ${report.periodEndKey}`, pageWidth - margin - 4, y + 7, {
    align: 'right',
  });
  y += 19;

  // Mandatory Medical Disclaimer Banner
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(180, 83, 9);
  doc.setLineWidth(0.3);
  doc.rect(margin, y, contentWidth, 12, 'FD');
  doc.setTextColor(120, 53, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text(copy.disclaimerLabel, margin + 3, y + 4.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  const disclaimerLines = doc.splitTextToSize(
    CLINICAL_DISCLAIMER[resolvedLang],
    contentWidth - 6
  );
  doc.text(disclaimerLines.slice(0, 2), margin + 3, y + 8);
  y += 15;

  // Patient & Period Summary Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, contentWidth, 16, 'FD');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(copy.sectionPatientPeriod, margin + 3, y + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Patient: ${patientName || 'Patient'}`, margin + 3, y + 10.5);
  doc.text(`Generated: ${report.generatedAt.slice(0, 16).replace('T', ' ')} UTC`, margin + 62, y + 10.5);
  doc.text(`Vitals Logged: ${report.totalVitalsCount}`, pageWidth - margin - 3, y + 10.5, {
    align: 'right',
  });
  y += 19;

  // 2-Column KPI Summary: Blood Pressure/Glucose + Behavioral/Burnout
  const colGap = 4;
  const colW = (contentWidth - colGap) / 2;
  const driversText = report.burnoutDrivers.length > 0 ? report.burnoutDrivers.join(', ') : 'None flagged';
  const driverLines = doc.splitTextToSize(`Drivers: ${driversText}`, colW - 6);
  const shownDriverLines = driverLines.slice(0, 3);
  const extraDriverH = Math.max(0, shownDriverLines.length - 1) * 4.2;
  const cardH = 42 + extraDriverH;

  // Left: Vitals Summary
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, colW, cardH);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(copy.sectionBloodPressure, margin + 3, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  const fmtBp = (m: ClinicalReportSummary['bpOverallMean']) =>
    m ? `${m.systolic}/${m.diastolic} mm Hg${m.pulse ? ` · HR ${m.pulse}` : ''} (n=${m.count})` : copy.noDataDash;

  doc.text(`${copy.labelAmMean}: ${fmtBp(report.bpAmMean)}`, margin + 3, y + 11.5);
  doc.text(`${copy.labelPmMean}: ${fmtBp(report.bpPmMean)}`, margin + 3, y + 16.5);
  doc.text(`${copy.labelOverallMean}: ${fmtBp(report.bpOverallMean)}`, margin + 3, y + 21.5);
  doc.text(
    `${copy.labelControlRate}: ${report.bpControlPercent !== null ? `${report.bpControlPercent}%` : copy.noDataDash}`,
    margin + 3,
    y + 26.5
  );
  doc.text(
    `${copy.labelFasting}: ${report.glucoseFastingMean ? `${report.glucoseFastingMean.meanMgDl} mg/dL (n=${report.glucoseFastingMean.count})` : copy.noDataDash}`,
    margin + 3,
    y + 32.5
  );
  doc.text(
    `${copy.labelWeight}/${copy.labelHeight}/${copy.labelBmi}: ${report.latestWeightKg ?? '—'} kg / ${report.latestHeightCm ?? '—'} cm / ${report.bmi ?? '—'}`,
    margin + 3,
    y + 37.5
  );

  // Right: Behavioral, Burnout & Recovery
  const rightX = margin + colW + colGap;
  doc.rect(rightX, y, colW, cardH);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(copy.sectionSleepBurnout, rightX + 3, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `${copy.labelAdherence}: ${report.medAdherencePercent !== null ? `${report.medAdherencePercent}% (${report.medsTakenCount}/${report.medsScheduledCount})` : copy.noDataDash}`,
    rightX + 3,
    y + 11.5
  );
  doc.text(
    `${copy.labelSleepMean}: ${report.sleepMeanHours !== null ? `${report.sleepMeanHours} h` : copy.noDataDash} (${report.sleepDaysLogged} nights)`,
    rightX + 3,
    y + 16.5
  );
  doc.text(
    `${copy.labelBurnoutScore}: ${report.burnoutScore}/100 (${report.burnoutZone})`,
    rightX + 3,
    y + 21.5
  );
  doc.text(shownDriverLines, rightX + 3, y + 26.5);
  doc.text(
    `${copy.labelRecoveryMins}: ${report.breathworkSessionsCount} sessions (${report.breathworkTotalMinutes} min)`,
    rightX + 3,
    y + 32.5 + extraDriverH
  );
  doc.text(
    `${copy.labelQuizAccuracy}: ${report.quizAccuracyPercent !== null ? `${report.quizAccuracyPercent}% (${report.quizAttemptsCount} Qs)` : copy.noDataDash}`,
    rightX + 3,
    y + 37.5 + extraDriverH
  );
  y += 46 + extraDriverH;

  // Clinical Attention Flags
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(copy.sectionAttentionFlags, margin, y + 3);
  y += 5;

  const visibleFlags = report.flags.slice(0, 4);
  for (const flag of visibleFlags) {
    if (flag.severity === 'urgent') {
      doc.setFillColor(254, 226, 226);
      doc.setDrawColor(185, 28, 28);
      doc.setTextColor(127, 29, 29);
    } else if (flag.severity === 'attention') {
      doc.setFillColor(254, 249, 195);
      doc.setDrawColor(161, 98, 7);
      doc.setTextColor(113, 63, 18);
    } else {
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(148, 163, 184);
      doc.setTextColor(51, 65, 85);
    }
    doc.rect(margin, y, contentWidth, 10.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.text(
      `[${copy.severityLabels[flag.severity].toUpperCase()}] ${flag.title}${flag.citationPmid ? ` (PMID ${flag.citationPmid})` : ''}`,
      margin + 2.5,
      y + 4
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    const detailLine = doc.splitTextToSize(flag.detail, contentWidth - 5);
    doc.text(detailLine.slice(0, 1), margin + 2.5, y + 8);
    y += 12;
  }
  y += 2;

  // AM/PM Vitals & AHA/ADA Reference Table (up to 14 rows to fit cleanly on 1 A4 page)
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('7-Day Vitals Log (AHA/ACC & ADA Reference Bands)', margin, y + 3);
  y += 5;

  // Table header
  doc.setFillColor(226, 232, 240);
  doc.rect(margin, y, contentWidth, 6.5, 'F');
  doc.setFontSize(7.4);
  doc.text('Date', margin + 2, y + 4.3);
  doc.text('Slot', margin + 25, y + 4.3);
  doc.text('BP (mm Hg)', margin + 40, y + 4.3);
  doc.text('Pulse', margin + 68, y + 4.3);
  doc.text('Glucose', margin + 84, y + 4.3);
  doc.text('AHA/ADA Band', margin + 114, y + 4.3);
  doc.text('Src', pageWidth - margin - 2, y + 4.3, { align: 'right' });
  y += 6.5;

  const tableRows = [...vitals]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  if (tableRows.length === 0) {
    doc.rect(margin, y, contentWidth, 7);
    doc.text(copy.emptyVitals, margin + 2, y + 4.5);
    y += 7;
  } else {
    for (const v of tableRows) {
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 6.2);
      const bpText =
        v.systolic && v.diastolic ? `${v.systolic}/${v.diastolic}` : copy.noDataDash;
      const gluText = v.glucoseMgDl
        ? `${v.glucoseMgDl} mg/dL (${v.glucoseContext ?? 'random'})`
        : copy.noDataDash;
      let bandLabel = copy.noDataDash;
      if (v.systolic && v.diastolic) {
        bandLabel = copy.bpBands[classifyBloodPressure(v.systolic, v.diastolic)];
      } else if (v.glucoseMgDl) {
        bandLabel = copy.glucoseBands[
          classifyGlucose(v.glucoseMgDl, v.glucoseContext ?? 'random')
        ];
      }
      doc.text(v.dateKey, margin + 2, y + 4.2);
      doc.text(v.slot.toUpperCase(), margin + 25, y + 4.2);
      doc.text(bpText, margin + 40, y + 4.2);
      doc.text(v.pulse ? String(v.pulse) : '—', margin + 68, y + 4.2);
      doc.text(gluText, margin + 84, y + 4.2);
      doc.text(bandLabel.slice(0, 34), margin + 114, y + 4.2);
      doc.text(v.source, pageWidth - margin - 2, y + 4.2, { align: 'right' });
      y += 6.2;
    }
  }
  y += 3;

  // Compact Medication Safety & Cycle Tracking Summary
  if (y < 252) {
    const uniqueMedNames = Array.from(
      new Set(meds.map((m) => (m.dose ? `${m.name} (${m.dose})` : m.name)))
    );
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(
      `${copy.sectionMedications}: ${report.medsTakenCount}/${report.medsScheduledCount} doses taken`,
      margin,
      y + 3
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.text(
      uniqueMedNames.length > 0 ? uniqueMedNames.join(' · ') : copy.emptyMeds,
      margin,
      y + 7.2
    );
    y += 11;

    if (y < 262) {
      doc.setFontSize(6.8);
      doc.setTextColor(71, 85, 105);
      doc.text(
        'Adult Medication Safety (PMID 32347811): Never double-dose after a missed dose; verify food/timing notes and discuss recurring missed doses with your clinician.',
        margin,
        y + 1.5
      );
      y += 4.5;
    }

    if (extras?.wearableSummary && extras.wearableSummary.daysCount > 0 && y < 262) {
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(7.2);
      doc.text(
        `Connected Health (${extras.wearableSummary.provider}, simulated): ${extras.wearableSummary.avgSteps7d.toLocaleString()} avg steps/day · ${extras.wearableSummary.avgSleepHours7d}h avg sleep`,
        margin,
        y + 1.5
      );
      y += 4.5;
    }

    const latestRecovery = (extras?.recoveryCheckIns ?? [])
      .filter((r) => r.difficultyNote.trim() || r.difficultyTags.length > 0)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
    if (latestRecovery && y < 267) {
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(7.2);
      doc.text(
        `Home Recovery Note (${latestRecovery.dateKey}): ${
          latestRecovery.difficultyTags.length > 0
            ? `[${latestRecovery.difficultyTags.join(', ')}] `
            : ''
        }${latestRecovery.difficultyNote.slice(0, 90)}`,
        margin,
        y + 1.5
      );
      y += 4.5;
    }

    if (cycleCheckIns && cycleCheckIns.length > 0 && y < 268) {
      const latestCycle = [...cycleCheckIns].sort((a, b) =>
        b.timestamp.localeCompare(a.timestamp)
      )[0];
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(7.2);
      doc.text(
        `Cycle Tracking: ${cycleCheckIns.length} ${
          cycleCheckIns.length === 1 ? 'log' : 'logs'
        } (latest ${latestCycle.dateKey}: ${latestCycle.phase}, energy ${latestCycle.energyLevel}${
          latestCycle.symptomNote ? ` · ${latestCycle.symptomNote.slice(0, 40)}` : ''
        })`,
        margin,
        y + 1.5
      );
    }
  }

  // Footer: Cited Key Studies
  const pmids = KEY_EVIDENCE_CITATIONS.map((c) =>
    c.pmid ? `PMID ${c.pmid}` : c.source
  ).join(', ');
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, 274, pageWidth - margin, 274);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.text(`Key Evidence: ${pmids}`, margin, 278.5);
  doc.text(
    'References: AHA/ACC Blood Pressure Categories · ADA Glycemic Reference Ranges · Fincham et al. (2023)',
    margin,
    282.5
  );

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    doc.save(`econsulta-report-${safeFilenamePart(patientName)}-${report.periodEndKey}.pdf`);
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
