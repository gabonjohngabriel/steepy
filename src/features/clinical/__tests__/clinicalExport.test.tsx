import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { exportClinicalPdf } from '../engine/clinicalExport';
import { computeClinicalReport } from '../engine/clinical';
import { HealthHubView } from '../components/healthHub';

vi.mock('jspdf', async (importOriginal) => {
  const actual = await importOriginal<typeof import('jspdf')>();
  class MockedJsPDF extends actual.jsPDF {
    override save = (() => this) as unknown as typeof actual.jsPDF.prototype.save;
  }
  return { ...actual, jsPDF: MockedJsPDF };
});

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
});

describe('Formal eKonsulta clinical report & PDF export', () => {
  afterEach(() => {
    cleanup();
  });

  it('generates a synchronous 1-page A4 jsPDF with empty data', () => {
    const report = computeClinicalReport({
      language: 'en',
      vitals: [],
      medicationLogs: [],
      sleepCheckIns: [],
      breathingSessions: [],
      now: new Date('2026-12-26T10:00:00Z'),
    });

    const doc = exportClinicalPdf(report, [], [], 'Alex');
    expect(doc.getNumberOfPages()).toBe(1);
    const pdfRaw = doc.output();
    // Letterhead draws E-KONSULTA glyphs individually in dark clinical navy (#1E3A5F)
    // above slate-gray (#475569) MEDICAL CLINIC + ®
    expect(pdfRaw).toContain('0.118 0.227 0.373 rg');
    expect(pdfRaw).toContain('0.278 0.333 0.412 rg');
    for (const ch of 'E-KONSULTA') {
      expect(pdfRaw).toContain(`(${ch}) Tj`);
    }
  });

  it('generates a synchronous 1-page A4 jsPDF with populated 7-day data', () => {
    const vitals = Array.from({ length: 14 }, (_, i) => ({
      id: `v-${i}`,
      timestamp: `2026-12-${String(14 + Math.floor(i / 2)).padStart(2, '0')}T${i % 2 === 0 ? '08' : '20'}:00:00.000Z`,
      dateKey: `2026-12-${String(14 + Math.floor(i / 2)).padStart(2, '0')}`,
      slot: (i % 2 === 0 ? 'am' : 'pm') as 'am' | 'pm',
      systolic: 122 + (i % 5) * 3,
      diastolic: 78 + (i % 4) * 2,
      pulse: 72,
      source: 'manual' as const,
    }));

    const meds = [
      {
        id: 'm-1',
        name: 'Amlodipine',
        dose: '5 mg',
        dateKey: '2026-12-20',
        scheduledTime: '08:00',
        taken: true,
      },
    ];

    const report = computeClinicalReport({
      language: 'en',
      vitals,
      medicationLogs: meds,
      sleepCheckIns: [],
      breathingSessions: [],
      now: new Date('2026-12-20T18:00:00Z'),
    });

    const doc = exportClinicalPdf(
      report,
      vitals,
      meds,
      'Alex',
      'en',
      [
        {
          id: 'c-1',
          dateKey: '2026-12-20',
          timestamp: '2026-12-20T09:00:00.000Z',
          phase: 'follicular',
          energyLevel: 'steady',
        },
      ],
      {
        wearableSummary: {
          provider: 'garmin',
          daysCount: 7,
          avgSteps7d: 7420,
          avgSleepHours7d: 7.2,
          avgRestingHr7d: 68,
          today: null,
          lastSyncedAt: '2026-12-20T18:00:00.000Z',
        },
        recoveryCheckIns: [
          {
            dateKey: '2026-12-20',
            comfortLevel: 'steady',
            milestones: [],
            difficultyTags: ['fatigue'],
            difficultyNote: 'Stairs felt slightly tiring in the evening.',
            updatedAt: '2026-12-20T18:00:00.000Z',
          },
        ],
      }
    );
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('renders eKonsulta SVG logo and formal report headings on HealthHubView visit tab', () => {
    render(
      <HealthHubView
        open
        activeTab="visit"
        onChangeTab={vi.fn()}
        onOpenSchedule={vi.fn()}
        onOpenBreathe={vi.fn()}
        onOpenCafe={vi.fn()}
      />
    );

    const logo = screen.getByRole('img', { name: 'eKonsulta Medical Clinic' });
    expect(logo).toBeDefined();
    const wordmarkPath = logo.querySelector('path[data-wordmark="E-KONSULTA"]');
    expect(wordmarkPath).not.toBeNull();
    expect(wordmarkPath?.getAttribute('fill')).toBe('#1E3A5F');
    const subtitle = logo.querySelector('text');
    expect(subtitle?.textContent).toBe('MEDICAL CLINIC');
    expect(subtitle?.getAttribute('fill')).toBe('#475569');
    expect(
      screen.getByText(/Outpatient Health Monitoring Report/i)
    ).toBeDefined();
    expect(
      screen.getByText(/Section 1 — Clinical Summary/i)
    ).toBeDefined();
    expect(screen.queryByText(/My Vitals — 7-Day Visit Chart/i)).toBeNull();
  });
});
