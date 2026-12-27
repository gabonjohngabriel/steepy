import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Camera,
  Check,
  Download,
  FileJson,
  FileText,
  FlaskConical,
  HeartPulse,
  Image as ImageIcon,
  Moon,
  Pill,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CLINICAL_COPY,
  CLINICAL_DISCLAIMER,
  CLINICAL_RESEARCH_CITATIONS,
  classifyBloodPressure,
  classifyGlucose,
  computeClinicalReport,
  computeDailyHealthPulse,
  getMedicationSafetyGuidance,
  type ClinicalResearchCitation,
} from '../../lib/clinicalEngine';
import {
  exportClinicalJson,
  exportClinicalPdf,
  exportClinicalPng,
} from '../../lib/clinicalExport';
import { playCareChime, playTapSound } from '../../lib/sound';
import { scanVitalsImageOffline } from '../../lib/vitalsOcr';
import { getLocalDateKey, useSteepStore } from '../../store/useSteepStore';
import type {
  ClinicalVitalLog,
  CyclePhase,
  HealthTrackerId,
} from '../../types/clinical';

export type ClinicalTab = 'brief' | 'vitals' | 'evidence';

export interface ClinicalReportModalProps {
  open: boolean;
  initialTab?: ClinicalTab;
  onClose: () => void;
}

const EVIDENCE_FILTERS: readonly {
  id: 'all' | ClinicalResearchCitation['category'];
  label: string;
}[] = [
  { id: 'all', label: 'All (16)' },
  { id: 'clinical_pgd', label: 'Clinical PGD' },
  { id: 'adherence_design', label: 'Adherence & Design' },
  { id: 'burnout_recovery', label: 'Burnout & Breathwork' },
] as const;

const EVIDENCE_CATEGORY_META: Record<
  ClinicalResearchCitation['category'],
  { label: string; className: string }
> = {
  clinical_pgd: {
    label: 'Clinical PGD',
    className: 'border-[#6FB07B] bg-[#E1F2E4] text-[#245130]',
  },
  adherence_design: {
    label: 'Adherence',
    className: 'border-[#9C7AB8]/60 bg-[#ECE7FA] text-[#4C3B78]',
  },
  burnout_recovery: {
    label: 'Burnout & Recovery',
    className: 'border-[#D99B30] bg-[#FFF1B8] text-[#5C3D12]',
  },
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function bandBadgeClass(band: string): string {
  if (band === 'crisis' || band === 'low') {
    return 'border-[#C95647] bg-[#FCE4DF] text-[#7D2418]';
  }
  if (band === 'stage2' || band === 'diabetes_range') {
    return 'border-[#D47452] bg-[#F9DDD0] text-[#7D3A22]';
  }
  if (band === 'stage1' || band === 'elevated' || band === 'prediabetes') {
    return 'border-[#D99B30] bg-[#FFF1B8] text-[#5C3D12]';
  }
  return 'border-[#6FB07B] bg-[#E1F2E4] text-[#245130]';
}

const TRACKER_SHELF_ITEMS: readonly {
  id: HealthTrackerId;
  label: string;
}[] = [
  { id: 'bp', label: 'BP' },
  { id: 'glucose', label: 'Glucose' },
  { id: 'weight', label: 'Weight' },
  { id: 'medications', label: 'Meds' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'cycle', label: 'Cycle' },
] as const;

const CYCLE_PHASE_OPTIONS: readonly { id: CyclePhase; label: string }[] = [
  { id: 'menstrual', label: 'Menstrual' },
  { id: 'follicular', label: 'Follicular' },
  { id: 'ovulation', label: 'Ovulation' },
  { id: 'luteal', label: 'Luteal' },
  { id: 'tracking', label: 'Tracking' },
] as const;

const CYCLE_ENERGY_OPTIONS: readonly {
  id: 'low' | 'steady' | 'high';
  label: string;
}[] = [
  { id: 'low', label: 'Low' },
  { id: 'steady', label: 'Steady' },
  { id: 'high', label: 'High' },
] as const;

async function buildSampleBpMonitorBlob(): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#E8EFE6';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#2A3A2E';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
    ctx.fillStyle = '#18241B';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('SYS / DIA  (mm Hg)', 34, 58);
    ctx.font = 'bold 64px monospace';
    ctx.fillText('128 / 82', 34, 132);
    ctx.font = 'bold 34px monospace';
    ctx.fillText('PUL 72', 34, 196);
    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    );
  } catch {
    return null;
  }
}

export function ClinicalReportModal({
  open,
  initialTab = 'brief',
  onClose,
}: ClinicalReportModalProps) {
  const profile = useSteepStore((s) => s.profile);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const clinicalVitals = useSteepStore((s) => s.clinicalVitals);
  const medicationLogs = useSteepStore((s) => s.medicationLogs);
  const sleepCheckIns = useSteepStore((s) => s.sleepCheckIns);
  const cycleCheckIns = useSteepStore((s) => s.cycleCheckIns);
  const enabledHealthTrackers = useSteepStore((s) => s.enabledHealthTrackers);
  const activeCareAlert = useSteepStore((s) => s.activeCareAlert);
  const lastHealthInsight = useSteepStore((s) => s.lastHealthInsight);
  const dailyCheckIns = useSteepStore((s) => s.checkIns);
  const sleepSettings = useSteepStore((s) => s.sleepSettings);
  const calendarEvents = useSteepStore((s) => s.calendarEvents);
  const breathingSessions = useSteepStore((s) => s.breathingSessions);
  const gratitudeNotes = useSteepStore((s) => s.gratitudeNotes);
  const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
  const quizStats = useSteepStore((s) => s.quizStats);

  const addClinicalVital = useSteepStore((s) => s.addClinicalVital);
  const removeClinicalVital = useSteepStore((s) => s.removeClinicalVital);
  const toggleMedicationLog = useSteepStore((s) => s.toggleMedicationLog);
  const addMedicationSchedule = useSteepStore((s) => s.addMedicationSchedule);
  const toggleHealthTracker = useSteepStore((s) => s.toggleHealthTracker);
  const addCycleCheckIn = useSteepStore((s) => s.addCycleCheckIn);
  const simulateCriticalBpDemo = useSteepStore(
    (s) => s.simulateCriticalBpDemo
  );
  const loadJudgeDemoPreset = useSteepStore((s) => s.loadJudgeDemoPreset);

  const [tab, setTab] = useState<ClinicalTab>(initialTab);
  const [evidenceFilter, setEvidenceFilter] = useState<
    'all' | ClinicalResearchCitation['category']
  >('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  // Vitals form state
  const [slot, setSlot] = useState<'am' | 'pm'>(() =>
    new Date().getHours() < 15 ? 'am' : 'pm'
  );
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
  const [glucose, setGlucose] = useState('');
  const [glucoseContext, setGlucoseContext] = useState<
    'fasting' | 'post_meal' | 'random'
  >('fasting');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [vitalNote, setVitalNote] = useState('');
  const [vitalSource, setVitalSource] = useState<'manual' | 'ocr'>('manual');
  const [ocrScanning, setOcrScanning] = useState(false);
  const [ocrFeedback, setOcrFeedback] = useState<string | null>(null);

  // Medication form state
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medTime, setMedTime] = useState('08:00');
  const [medWithFood, setMedWithFood] = useState(false);
  const [medSafetyNote, setMedSafetyNote] = useState('');

  // Cycle check-in form state
  const [cyclePhase, setCyclePhase] = useState<CyclePhase>('follicular');
  const [cycleEnergy, setCycleEnergy] = useState<'low' | 'steady' | 'high'>(
    'steady'
  );
  const [cycleNote, setCycleNote] = useState('');

  const reportCardRef = useRef<HTMLDivElement>(null);
  const ocrInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setStatusMsg(null);
      setOcrFeedback(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (activeCareAlert) return;
      if (isTypingTarget(e.target)) return;
      if (e.key === 'Escape' || e.key.toLowerCase() === 'b') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, onClose, activeCareAlert]);

  const copy = CLINICAL_COPY.en;

  const isTrackerEnabled = (id: HealthTrackerId) =>
    enabledHealthTrackers.includes(id);

  const healthPulse = useMemo(
    () =>
      computeDailyHealthPulse({
        vitals: clinicalVitals,
        medicationLogs,
        sleepCheckIns,
        cycleCheckIns,
        enabledTrackers: enabledHealthTrackers,
        activeCareAlert,
      }),
    [
      clinicalVitals,
      medicationLogs,
      sleepCheckIns,
      cycleCheckIns,
      enabledHealthTrackers,
      activeCareAlert,
    ]
  );

  const medSafetyTips = useMemo(
    () => getMedicationSafetyGuidance(medicationLogs),
    [medicationLogs]
  );

  const report = useMemo(
    () =>
      computeClinicalReport({
        language: 'en',
        vitals: clinicalVitals,
        medicationLogs,
        sleepCheckIns,
        dailyCheckIns,
        sleepSettings,
        calendarEvents,
        breathingSessions,
        gratitudeNotes,
        totalCupsServed,
        quizStats,
      }),
    [
      clinicalVitals,
      medicationLogs,
      sleepCheckIns,
      dailyCheckIns,
      sleepSettings,
      calendarEvents,
      breathingSessions,
      gratitudeNotes,
      totalCupsServed,
      quizStats,
    ]
  );

  // Build 7-day trend chart series (oldest → newest)
  const trendData = useMemo(() => {
    const today = new Date();
    const rows: Array<{
      date: string;
      day: string;
      systolic: number | null;
      diastolic: number | null;
      sleepHours: number | null;
      recoveryMin: number;
      burnoutLoad: number;
    }> = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - i
      );
      const dateKey = getLocalDateKey(d);
      const label = d.toLocaleDateString(undefined, { weekday: 'short' });

      const dayVitals = clinicalVitals.filter(
        (v) => v.dateKey === dateKey && v.systolic && v.diastolic
      );
      const sysAvg =
        dayVitals.length > 0
          ? Math.round(
              dayVitals.reduce((s, v) => s + (v.systolic ?? 0), 0) /
                dayVitals.length
            )
          : null;
      const diaAvg =
        dayVitals.length > 0
          ? Math.round(
              dayVitals.reduce((s, v) => s + (v.diastolic ?? 0), 0) /
                dayVitals.length
            )
          : null;

      const sleepEntry = sleepCheckIns.find((s) => s.dateKey === dateKey);
      const sleepHours = sleepEntry
        ? sleepEntry.hoursBucket === '<5h'
          ? 4.5
          : sleepEntry.hoursBucket === '5-6h'
            ? 5.5
            : sleepEntry.hoursBucket === '7-8h'
              ? 7.5
              : 8.5
        : null;

      const recoverySec = breathingSessions
        .filter((b) => getLocalDateKey(new Date(b.timestamp)) === dateKey)
        .reduce((s, b) => s + b.durationSec, 0);

      rows.push({
        date: dateKey,
        day: label,
        systolic: sysAvg,
        diastolic: diaAvg,
        sleepHours,
        recoveryMin: Math.round((recoverySec / 60) * 10) / 10,
        burnoutLoad: Math.max(
          10,
          Math.min(100, Math.round(report.burnoutScore - (6 - i) * 1.5))
        ),
      });
    }
    return rows;
  }, [clinicalVitals, sleepCheckIns, breathingSessions, report.burnoutScore]);

  const hasBpSeries = trendData.some((r) => r.systolic !== null);

  const filteredCitations = useMemo(
    () =>
      evidenceFilter === 'all'
        ? CLINICAL_RESEARCH_CITATIONS
        : CLINICAL_RESEARCH_CITATIONS.filter((c) => c.category === evidenceFilter),
    [evidenceFilter]
  );

  const handleSaveVital = (e: React.FormEvent) => {
    e.preventDefault();
    const numSys = systolic.trim() ? Number(systolic) : undefined;
    const numDia = diastolic.trim() ? Number(diastolic) : undefined;
    const numPul = pulse.trim() ? Number(pulse) : undefined;
    const numGlu = glucose.trim() ? Number(glucose) : undefined;
    const numW = weightKg.trim() ? Number(weightKg) : undefined;
    const numH = heightCm.trim() ? Number(heightCm) : undefined;

    if (!numSys && !numDia && !numGlu && !numW && !numH) {
      setStatusMsg('Enter at least one reading (BP, glucose, weight, or height).');
      return;
    }

    const now = new Date();
    addClinicalVital({
      timestamp: now.toISOString(),
      dateKey: getLocalDateKey(now),
      slot,
      ...(numSys ? { systolic: numSys } : {}),
      ...(numDia ? { diastolic: numDia } : {}),
      ...(numPul ? { pulse: numPul } : {}),
      ...(numGlu ? { glucoseMgDl: numGlu, glucoseContext } : {}),
      ...(numW ? { weightKg: numW } : {}),
      ...(numH ? { heightCm: numH } : {}),
      source: vitalSource,
      ...(vitalNote.trim() ? { note: vitalNote.trim() } : {}),
    });

    playCareChime(soundEnabled);
    setSystolic('');
    setDiastolic('');
    setPulse('');
    setGlucose('');
    setWeightKg('');
    setHeightCm('');
    setVitalNote('');
    setVitalSource('manual');
    setOcrFeedback(null);
    setStatusMsg('+15 Beans · +6 Calm · Herb Planter bloomed! Saved locally.');
  };

  const handleSampleOcrDemo = async () => {
    setOcrScanning(true);
    setOcrFeedback('Generating synthetic sample BP monitor photo ("128 / 82  PUL 72")…');
    try {
      const sampleBlob = await buildSampleBpMonitorBlob();
      const res = sampleBlob
        ? await scanVitalsImageOffline(sampleBlob)
        : { ok: false as const, error: 'Canvas unavailable' };

      if (
        res.ok &&
        res.data.systolic !== undefined &&
        res.data.diastolic !== undefined
      ) {
        setSystolic(String(res.data.systolic));
        setDiastolic(String(res.data.diastolic));
        setPulse(String(res.data.pulse ?? 72));
        setVitalSource('ocr');
        setOcrFeedback(
          `Sample OCR demo detected ${res.data.systolic}/${res.data.diastolic} (Pulse ${res.data.pulse ?? 72}) — verify before saving.`
        );
      } else {
        setSystolic('128');
        setDiastolic('82');
        setPulse('72');
        setVitalSource('ocr');
        setOcrFeedback(
          'Sample OCR demo prefilled 128/82 (Pulse 72) — offline OCR engine fallback. Verify before saving.'
        );
      }
      playCareChime(soundEnabled);
    } finally {
      setOcrScanning(false);
    }
  };

  const handleSaveCycle = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date();
    addCycleCheckIn({
      dateKey: getLocalDateKey(now),
      timestamp: now.toISOString(),
      phase: cyclePhase,
      energyLevel: cycleEnergy,
      ...(cycleNote.trim() ? { symptomNote: cycleNote.trim() } : {}),
    });
    playCareChime(soundEnabled);
    setCycleNote('');
    setStatusMsg('+15 Beans · +6 Calm · Herb Planter bloomed! Cycle check-in saved.');
  };

  const handleOcrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setOcrScanning(true);
    setOcrFeedback('Scanning image 100% offline on this device…');
    const res = await scanVitalsImageOffline(file);
    setOcrScanning(false);

    if (!res.ok) {
      setOcrFeedback(res.error);
      return;
    }

    const { systolic: s, diastolic: d, pulse: p, glucoseMgDl: g } = res.data;
    let found = 0;
    if (s !== undefined) {
      setSystolic(String(s));
      found++;
    }
    if (d !== undefined) {
      setDiastolic(String(d));
      found++;
    }
    if (p !== undefined) {
      setPulse(String(p));
      found++;
    }
    if (g !== undefined) {
      setGlucose(String(g));
      found++;
    }

    if (found > 0) {
      setVitalSource('ocr');
      setOcrFeedback(
        `Detected ${found} value${found > 1 ? 's' : ''} — please verify numbers below before saving.`
      );
      playCareChime(soundEnabled);
    } else {
      setOcrFeedback(
        'No clear BP/glucose numbers detected. Try a brighter close-up or enter manually.'
      );
    }
  };

  const handleAddMed = (e: React.FormEvent) => {
    e.preventDefault();
    const added = addMedicationSchedule({
      name: medName,
      dose: medDose,
      scheduledTime: medTime,
      ...(medWithFood ? { withFood: true } : {}),
      ...(medSafetyNote.trim() ? { safetyNote: medSafetyNote.trim() } : {}),
    });
    if (!added) return;
    playCareChime(soundEnabled);
    setMedName('');
    setMedDose('');
    setMedWithFood(false);
    setMedSafetyNote('');
    setStatusMsg(`Added ${added.name} (${added.scheduledTime}) to today’s checklist.`);
  };

  const handleExportPng = async () => {
    if (!reportCardRef.current || exportingPng) return;
    playTapSound(soundEnabled);
    setExportingPng(true);
    try {
      await exportClinicalPng(
        reportCardRef.current,
        `econsulta-summary-${report.periodEndKey}.png`
      );
      setStatusMsg('Saved crisp PNG card for Messenger/Viber sharing!');
    } catch {
      setStatusMsg('Could not render PNG image in this browser.');
    } finally {
      setExportingPng(false);
    }
  };

  const handleExportPdf = () => {
    playTapSound(soundEnabled);
    exportClinicalPdf(
      report,
      clinicalVitals,
      medicationLogs,
      profile.name,
      'en',
      cycleCheckIns
    );
    setStatusMsg('Downloaded 1-page A4 clinical PDF report.');
  };

  const handleExportJson = () => {
    playTapSound(soundEnabled);
    exportClinicalJson(
      report,
      clinicalVitals,
      medicationLogs,
      profile.name,
      cycleCheckIns
    );
    setStatusMsg('Downloaded structured PGD JSON export.');
  };

  const sortedVitals = useMemo(
    () => [...clinicalVitals].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [clinicalVitals]
  );

  const sortedMeds = useMemo(
    () =>
      [...medicationLogs].sort((a, b) =>
        b.dateKey.localeCompare(a.dateKey) ||
        a.scheduledTime.localeCompare(b.scheduledTime)
      ),
    [medicationLogs]
  );

  const sortedCycles = useMemo(
    () => [...cycleCheckIns].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [cycleCheckIns]
  );

  const sortedSleeps = useMemo(
    () => [...sleepCheckIns].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [sleepCheckIns]
  );

  const anyVitalInputEnabled =
    isTrackerEnabled('bp') ||
    isTrackerEnabled('glucose') ||
    isTrackerEnabled('weight');

  const inputClass =
    'mt-1 w-full rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:border-[#4A3525] focus:outline-none';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="clinical-modal-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
          onClick={onClose}
        >
          {/* Warm cocoa scrim */}
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#2A1C12]/50 backdrop-blur-[2px]"
          />

          {/* Cozy Steepy Storybook Clinical PGD Container */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Clinical Report & Evidence"
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex max-h-[93dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border-[3.5px] border-[#4A3525] bg-[#FFFBF0] text-[#4A3525] shadow-[0_14px_40px_rgba(42,28,18,0.35)]"
          >
            {/* Header Bar */}
            <header className="flex flex-wrap items-center justify-between gap-2.5 border-b-[2.5px] border-[#4A3525]/25 bg-[#F7EFE0] px-4 py-3.5 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] bg-[#DFF2E3] text-[#245130] shadow-[0_3px_0_rgba(74,53,37,0.18)]">
                  <HeartPulse className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold leading-tight text-[#4A3525] sm:text-lg">
                    {copy.reportTitle}
                  </h2>
                  <p className="text-[11px] font-semibold text-[#7D6452]">
                    {copy.reportSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* 1-Click Judge Demo Preset */}
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    loadJudgeDemoPreset();
                    setStatusMsg('Loaded 7-day clinical & finals demo dataset!');
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-3 py-1.5 text-xs font-extrabold text-[#4A3525] hover:bg-[#F6C453]"
                >
                  <FlaskConical className="h-3.5 w-3.5 text-[#5C3D12]" />
                  <span>1-Click Demo</span>
                </button>

                {/* 1-Click Simulate Critical BP Alert */}
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    simulateCriticalBpDemo();
                    setStatusMsg(
                      'Logged sample 186/122 mm Hg reading (+15 Beans · +6 Calm) — Care Alert opened.'
                    );
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FCE4DF] px-3 py-1.5 text-xs font-extrabold text-[#7D2418] hover:bg-[#F7CFC7]"
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-[#A5392B]" />
                  <span>Simulate Critical BP</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onClose();
                  }}
                  aria-label="Close Clinical Report"
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#D47452] text-[10px] font-extrabold text-[#FFFBF0]">
                    <X className="h-3 w-3 stroke-[3]" />
                  </span>
                  <span>Close</span>
                </button>
              </div>
            </header>

            {/* Mandatory Prominent Clinical Disclaimer Banner */}
            <div className="flex items-start gap-2.5 border-b-2 border-[#4A3525]/25 bg-[#FFF1B8] px-4 py-2 text-xs text-[#5C3D12] sm:px-6">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8F5C10]" />
              <p className="leading-snug font-bold">
                {CLINICAL_DISCLAIMER.en}
              </p>
            </div>

            {/* 7-Day e-Consulta Readiness Progress Strip + Non-Punitive Reward Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#4A3525]/15 bg-[#F4FBF5] px-4 py-2 text-xs sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="font-extrabold whitespace-nowrap text-[#245130]">
                  7-Day e-Consulta Readiness
                </span>
                <div className="flex items-center gap-1" aria-hidden="true">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-4 rounded-full border border-[#4A3525]/35 ${
                        i < healthPulse.readinessDays
                          ? 'bg-[#4CAF6E]'
                          : 'bg-[#FFFDF7]'
                      }`}
                    />
                  ))}
                </div>
                <span className="rounded-full border border-[#4A3525]/25 bg-[#FFFDF7] px-2 py-0.5 text-[10.5px] font-black text-[#245130] tabular-nums">
                  {healthPulse.readinessDays} / 7 days logged
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#245130]">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#3F8A52]" />
                <span>
                  {lastHealthInsight ??
                    'Every honest check-in earns +15 Beans & +6 Calm and blooms your Herb Planter.'}
                </span>
              </div>
            </div>

            {/* 3 Main Tabs */}
            <nav
              role="tablist"
              aria-label="Clinical Report Sections"
              className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#4A3525]/15 bg-[#FFFBF0] px-4 py-2.5 sm:px-6"
            >
              <div className="inline-flex flex-wrap items-center gap-1 rounded-full border-2 border-[#4A3525]/25 bg-[#F7EFE0] p-1">
                {(
                  [
                    { id: 'brief', label: 'Clinical Brief', icon: FileText },
                    { id: 'vitals', label: 'Vitals & Meds', icon: Activity },
                    { id: 'evidence', label: 'Research & Evidence', icon: ShieldCheck },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setTab(t.id);
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
                        active
                          ? 'border-2 border-[#4A3525] bg-[#F6C453] text-[#4A3525] shadow-[0_2px_0_#4A3525]'
                          : 'border-2 border-transparent text-[#7D6452] hover:text-[#4A3525]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {statusMsg && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#6FB07B] bg-[#E1F2E4] px-3 py-1 text-[11px] font-extrabold text-[#245130]">
                  <Check className="h-3 w-3 shrink-0" />
                  <span>{statusMsg}</span>
                </span>
              )}
            </nav>

            {/* Scrollable Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {/* ══════════ TAB 1: CLINICAL BRIEF (Clinician View) ══════════ */}
              {tab === 'brief' && (
                <div className="space-y-4">
                  {/* 1-Tap Export Toolbar */}
                  <div className="ac-card flex flex-wrap items-center justify-between gap-2.5 bg-[#FFFDF7] px-4 py-3">
                    <div className="text-xs font-semibold text-[#7D6452]">
                      Period:{' '}
                      <strong className="text-[#4A3525] tabular-nums">
                        {report.periodStartKey} – {report.periodEndKey}
                      </strong>{' '}
                      · Patient:{' '}
                      <strong className="text-[#4A3525]">{profile.name}</strong>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportPdf}
                        className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#4A3525] px-3.5 py-1.5 text-xs font-extrabold text-[#FFFBF0] hover:bg-[#5E4430]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Export PDF</span>
                      </button>
                      <button
                        type="button"
                        disabled={exportingPng}
                        onClick={() => void handleExportPng()}
                        className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-3.5 py-1.5 text-xs font-extrabold text-[#FFFBF0] hover:bg-[#5FA06B] disabled:opacity-50"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        <span>
                          {exportingPng ? 'Rendering…' : 'Save PNG (Messenger/Viber)'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-3.5 py-1.5 text-xs font-extrabold text-[#4A3525] hover:bg-[#F6C453]"
                      >
                        <FileJson className="h-3.5 w-3.5" />
                        <span>Export JSON</span>
                      </button>
                    </div>
                  </div>

                  {/* Printable / PNG-exportable warm parchment share card */}
                  <div
                    ref={reportCardRef}
                    className="space-y-4 rounded-[22px] border-[2.5px] border-[#4A3525] bg-[#FFFDF7] p-4 text-[#4A3525] shadow-[0_4px_0_rgba(74,53,37,0.14)] sm:p-5"
                  >
                    {/* Inside-card Banner */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#4A3525] sm:text-lg">
                          {profile.name} — 7-Day Patient-Generated Summary
                        </h3>
                        <p className="mt-0.5 text-[11px] font-semibold text-[#7D5618]">
                          {CLINICAL_DISCLAIMER.en}
                        </p>
                      </div>
                      <span className="rounded-full border-2 border-[#4A3525]/30 bg-[#FFF1B8] px-3 py-0.5 text-[11px] font-extrabold text-[#4A3525] tabular-nums">
                        {report.totalVitalsCount} vitals logged
                      </span>
                    </div>

                    <hr className="ac-dashed-divider" />

                    {/* KPI Cards Grid */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-2xl border-2 border-[#4A3525]/30 bg-[#FFFBF0] p-3">
                        <div className="text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                          BP Mean (AM / PM)
                        </div>
                        <div className="font-display mt-1 text-base font-bold text-[#4A3525] tabular-nums">
                          {report.bpOverallMean
                            ? `${report.bpOverallMean.systolic}/${report.bpOverallMean.diastolic}`
                            : '—'}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-[#7D6452] tabular-nums">
                          AM: {report.bpAmMean ? `${report.bpAmMean.systolic}/${report.bpAmMean.diastolic}` : '—'} · PM: {report.bpPmMean ? `${report.bpPmMean.systolic}/${report.bpPmMean.diastolic}` : '—'}
                        </div>
                        <div className="mt-1 text-[10px] font-extrabold text-[#245130]">
                          &lt;130/80 control:{' '}
                          {report.bpControlPercent !== null
                            ? `${report.bpControlPercent}%`
                            : '—'}
                        </div>
                      </div>

                      <div className="rounded-2xl border-2 border-[#4A3525]/30 bg-[#FFFBF0] p-3">
                        <div className="text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                          Glucose &amp; BMI
                        </div>
                        <div className="font-display mt-1 text-base font-bold text-[#4A3525] tabular-nums">
                          {report.glucoseFastingMean
                            ? `${report.glucoseFastingMean.meanMgDl} mg/dL`
                            : report.glucoseRandomMean
                              ? `${report.glucoseRandomMean.meanMgDl} mg/dL`
                              : '—'}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-[#7D6452] tabular-nums">
                          Fasting n={report.glucoseFastingMean?.count ?? 0} · Post n={report.glucosePostMealMean?.count ?? 0}
                        </div>
                        <div className="mt-1 text-[10px] font-extrabold text-[#4A3525] tabular-nums">
                          BMI: {report.bmi ?? '—'}{' '}
                          {report.latestWeightKg ? `(${report.latestWeightKg} kg)` : ''}
                        </div>
                      </div>

                      <div className="rounded-2xl border-2 border-[#4A3525]/30 bg-[#FFFBF0] p-3">
                        <div className="text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                          Sleep &amp; Meds
                        </div>
                        <div className="font-display mt-1 text-base font-bold text-[#4A3525] tabular-nums">
                          {report.sleepMeanHours !== null
                            ? `${report.sleepMeanHours} h/night`
                            : '—'}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-[#7D6452] tabular-nums">
                          Curfew:{' '}
                          {report.sleepCurfewAdherencePercent !== null
                            ? `${report.sleepCurfewAdherencePercent}%`
                            : '—'}
                        </div>
                        <div className="mt-1 text-[10px] font-extrabold text-[#4C3B78] tabular-nums">
                          Med Adherence:{' '}
                          {report.medAdherencePercent !== null
                            ? `${report.medAdherencePercent}% (${report.medsTakenCount}/${report.medsScheduledCount})`
                            : '—'}
                        </div>
                      </div>

                      <div className="rounded-2xl border-2 border-[#4A3525]/30 bg-[#FFFBF0] p-3">
                        <div className="text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                          Burnout &amp; Recovery
                        </div>
                        <div className="font-display mt-1 text-base font-bold text-[#4A3525] tabular-nums">
                          {report.burnoutScore}/100
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-[#7D6452]">
                          Zone: <strong className="text-[#4A3525]">{report.burnoutZone}</strong>
                        </div>
                        <div className="mt-1 text-[10px] font-extrabold text-[#245130] tabular-nums">
                          Breathwork: {report.breathworkTotalMinutes} min ({report.breathworkSessionsCount}×)
                        </div>
                      </div>
                    </div>

                    {/* Non-Diagnostic Clinical Attention Flags */}
                    <div className="space-y-2">
                      <h4 className="font-display text-xs font-bold tracking-wider text-[#7D6452] uppercase">
                        {copy.sectionAttentionFlags}
                      </h4>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {report.flags.map((flag) => {
                          const style =
                            flag.severity === 'urgent'
                              ? 'border-[#C95647] bg-[#FCE4DF] text-[#7D2418]'
                              : flag.severity === 'attention'
                                ? 'border-[#D99B30] bg-[#FFF1B8] text-[#5C3D12]'
                                : 'border-[#6FB07B] bg-[#E1F2E4] text-[#245130]';
                          return (
                            <div
                              key={flag.id}
                              className={`rounded-2xl border-2 px-3 py-2.5 text-xs ${style}`}
                            >
                              <div className="flex items-center justify-between gap-2 font-extrabold">
                                <span>{flag.title}</span>
                                <span className="shrink-0 rounded-full border border-current/25 bg-[#FFFDF7]/85 px-2 py-0.5 text-[9px] font-black uppercase">
                                  {copy.severityLabels[flag.severity]}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] leading-snug font-semibold opacity-95">
                                {flag.detail}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Recharts 7-Day Trend Chart */}
                    <div className="rounded-2xl border-2 border-[#4A3525]/25 bg-[#FFFBF0] p-3.5">
                      <h4 className="font-display mb-2 text-xs font-bold tracking-wider text-[#7D6452] uppercase">
                        7-Day Trend: {hasBpSeries ? 'Blood Pressure (mm Hg) & Sleep' : 'Burnout Load vs Sleep & Recovery'}
                      </h4>
                      <div className="h-[220px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={trendData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E6D6BE" />
                            <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7D6452' }} />
                            <YAxis
                              yAxisId="left"
                              tick={{ fontSize: 11, fill: '#7D6452' }}
                              domain={hasBpSeries ? [60, 160] : [0, 100]}
                            />
                            <YAxis
                              yAxisId="right"
                              orientation="right"
                              tick={{ fontSize: 11, fill: '#245130' }}
                              domain={[0, 10]}
                            />
                            <Tooltip
                              contentStyle={{
                                fontSize: '11px',
                                borderRadius: '14px',
                                backgroundColor: '#FFFDF7',
                                borderColor: '#4A3525',
                                borderWidth: '2px',
                                color: '#4A3525',
                                boxShadow: '0 4px 12px rgba(74, 53, 37, 0.14)',
                              }}
                              labelStyle={{ fontWeight: 800, color: '#4A3525' }}
                            />
                            <Legend wrapperStyle={{ fontSize: '11px', color: '#4A3525' }} />
                            {hasBpSeries ? (
                              <>
                                <Line
                                  yAxisId="left"
                                  type="monotone"
                                  dataKey="systolic"
                                  name="Systolic (mm Hg)"
                                  stroke="#C95647"
                                  strokeWidth={2.5}
                                  dot={{ r: 3.5, fill: '#C95647' }}
                                  connectNulls
                                />
                                <Line
                                  yAxisId="left"
                                  type="monotone"
                                  dataKey="diastolic"
                                  name="Diastolic (mm Hg)"
                                  stroke="#5B6FA8"
                                  strokeWidth={2.5}
                                  dot={{ r: 3.5, fill: '#5B6FA8' }}
                                  connectNulls
                                />
                              </>
                            ) : (
                              <Line
                                yAxisId="left"
                                type="monotone"
                                dataKey="burnoutLoad"
                                name="Burnout Load"
                                stroke="#D47452"
                                strokeWidth={2.5}
                                dot={{ r: 3.5, fill: '#D47452' }}
                              />
                            )}
                            <Line
                              yAxisId="right"
                              type="monotone"
                              dataKey="sleepHours"
                              name="Sleep (h)"
                              stroke="#6FB07B"
                              strokeWidth={2.2}
                              strokeDasharray="4 3"
                              dot={{ r: 3, fill: '#6FB07B' }}
                              connectNulls
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ══════════ TAB 2: VITALS & MEDS ══════════ */}
              {tab === 'vitals' && (
                <div className="space-y-4">
                  {/* Modular Health Shelf */}
                  <div className="ac-card flex flex-wrap items-center justify-between gap-2.5 bg-[#FFFDF7] px-4 py-3">
                    <div>
                      <h3 className="font-display text-xs font-bold tracking-wider text-[#7D6452] uppercase">
                        Modular Health Shelf
                      </h3>
                      <p className="text-[11px] font-semibold text-[#7D6452]">
                        Show only the trackers that fit your care routine right now.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {TRACKER_SHELF_ITEMS.map((item) => {
                        const active = isTrackerEnabled(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              playTapSound(soundEnabled);
                              toggleHealthTracker(item.id);
                            }}
                            className={`cursor-pointer rounded-full border-2 px-3 py-1 text-xs font-extrabold transition-all ${
                              active
                                ? 'border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0] shadow-[0_2px_0_#4A3525]'
                                : 'border-[#4A3525]/25 bg-[#F7EFE0] text-[#7D6452] hover:border-[#4A3525] hover:text-[#4A3525]'
                            }`}
                          >
                            {active ? '✓ ' : ''}
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {/* Left: Manual Entry + Offline Camera OCR + Add Medication + Cycle Check-In */}
                    <div className="space-y-4 lg:col-span-5">
                      {anyVitalInputEnabled && (
                        <form
                          onSubmit={handleSaveVital}
                          className="ac-card space-y-3 bg-[#FFFDF7] p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-display text-sm font-bold text-[#4A3525]">
                              10-Second Vitals Entry
                            </h3>
                            <div className="inline-flex rounded-full border-2 border-[#4A3525]/25 bg-[#F7EFE0] p-0.5 text-[11px] font-extrabold">
                              {(['am', 'pm'] as const).map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => setSlot(s)}
                                  className={`cursor-pointer rounded-full px-3 py-0.5 uppercase transition-colors ${
                                    slot === s
                                      ? 'border border-[#4A3525] bg-[#F6C453] text-[#4A3525]'
                                      : 'border border-transparent text-[#7D6452] hover:text-[#4A3525]'
                                  }`}
                                >
                                  {s}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Offline OCR Banner */}
                          {(isTrackerEnabled('bp') || isTrackerEnabled('glucose')) && (
                            <div className="rounded-2xl border-2 border-[#4A3525]/35 bg-[#E1F2E4] p-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={ocrScanning}
                                  onClick={() => ocrInputRef.current?.click()}
                                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-3 py-1.5 text-xs font-extrabold text-[#FFFBF0] hover:bg-[#5FA06B] disabled:opacity-60"
                                >
                                  <Camera className="h-3.5 w-3.5" />
                                  <span>
                                    {ocrScanning
                                      ? 'Scanning offline…'
                                      : 'Scan Monitor Photo (OCR)'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  disabled={ocrScanning}
                                  onClick={() => void handleSampleOcrDemo()}
                                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-3 py-1.5 text-xs font-extrabold text-[#4A3525] hover:bg-[#F6C453] disabled:opacity-60"
                                >
                                  <Sparkles className="h-3.5 w-3.5 text-[#5C3D12]" />
                                  <span>Try Sample BP Photo (OCR)</span>
                                </button>
                              </div>
                              <p className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-extrabold text-[#245130]">
                                <ShieldCheck className="h-3 w-3 shrink-0" />
                                100% offline OCR — image never leaves your device (sample demo reads 128 / 82 PUL 72)
                              </p>
                              <input
                                ref={ocrInputRef}
                                type="file"
                                accept="image/*"
                                onChange={(e) => void handleOcrFile(e)}
                                className="hidden"
                              />
                              {ocrFeedback && (
                                <p className="mt-1.5 text-[11px] font-bold text-[#245130]">
                                  {ocrFeedback}
                                </p>
                              )}
                            </div>
                          )}

                          {isTrackerEnabled('bp') && (
                            <div className="grid grid-cols-3 gap-2">
                              <label className="text-[11px] font-extrabold text-[#7D6452]">
                                SYS (mm Hg)
                                <input
                                  type="number"
                                  min={60}
                                  max={260}
                                  value={systolic}
                                  onChange={(e) => setSystolic(e.target.value)}
                                  placeholder="124"
                                  className={inputClass}
                                />
                              </label>
                              <label className="text-[11px] font-extrabold text-[#7D6452]">
                                DIA (mm Hg)
                                <input
                                  type="number"
                                  min={30}
                                  max={160}
                                  value={diastolic}
                                  onChange={(e) => setDiastolic(e.target.value)}
                                  placeholder="80"
                                  className={inputClass}
                                />
                              </label>
                              <label className="text-[11px] font-extrabold text-[#7D6452]">
                                Pulse (bpm)
                                <input
                                  type="number"
                                  min={35}
                                  max={220}
                                  value={pulse}
                                  onChange={(e) => setPulse(e.target.value)}
                                  placeholder="70"
                                  className={inputClass}
                                />
                              </label>
                            </div>
                          )}

                          {isTrackerEnabled('glucose') && (
                            <div className="grid grid-cols-2 gap-2">
                              <label className="text-[11px] font-extrabold text-[#7D6452]">
                                Glucose (mg/dL)
                                <input
                                  type="number"
                                  min={20}
                                  max={600}
                                  value={glucose}
                                  onChange={(e) => setGlucose(e.target.value)}
                                  placeholder="96"
                                  className={inputClass}
                                />
                              </label>
                              <label className="text-[11px] font-extrabold text-[#7D6452]">
                                Context
                                <select
                                  value={glucoseContext}
                                  onChange={(e) =>
                                    setGlucoseContext(
                                      e.target.value as 'fasting' | 'post_meal' | 'random'
                                    )
                                  }
                                  className={inputClass}
                                >
                                  <option value="fasting">Fasting</option>
                                  <option value="post_meal">Post-Meal</option>
                                  <option value="random">Random</option>
                                </select>
                              </label>
                            </div>
                          )}

                          {isTrackerEnabled('weight') && (
                            <div className="grid grid-cols-2 gap-2">
                              <label className="text-[11px] font-extrabold text-[#7D6452]">
                                Weight (kg)
                                <input
                                  type="number"
                                  step="0.1"
                                  min={10}
                                  max={350}
                                  value={weightKg}
                                  onChange={(e) => setWeightKg(e.target.value)}
                                  placeholder="64.5"
                                  className={inputClass}
                                />
                              </label>
                              <label className="text-[11px] font-extrabold text-[#7D6452]">
                                Height (cm)
                                <input
                                  type="number"
                                  step="0.5"
                                  min={50}
                                  max={260}
                                  value={heightCm}
                                  onChange={(e) => setHeightCm(e.target.value)}
                                  placeholder="168"
                                  className={inputClass}
                                />
                              </label>
                            </div>
                          )}

                          <input
                            type="text"
                            value={vitalNote}
                            onChange={(e) => setVitalNote(e.target.value)}
                            placeholder="Optional note (e.g., rested 5 min before reading)"
                            className="w-full rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-semibold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:border-[#4A3525] focus:outline-none"
                          />

                          <button
                            type="submit"
                            className="ac-pill-btn inline-flex w-full cursor-pointer items-center justify-center gap-1.5 bg-[#4A3525] px-4 py-2 text-xs font-extrabold text-[#FFFBF0] hover:bg-[#5E4430]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{copy.btnAddVital} (+15 Beans)</span>
                          </button>
                        </form>
                      )}

                      {/* Add Medication Schedule Form */}
                      {isTrackerEnabled('medications') && (
                        <form
                          onSubmit={handleAddMed}
                          className="ac-card space-y-2.5 bg-[#FFFDF7] p-4"
                        >
                          <h3 className="font-display flex items-center gap-1.5 text-sm font-bold text-[#4A3525]">
                            <Pill className="h-4 w-4 text-[#245130]" />
                            <span>{copy.btnAddMed}</span>
                          </h3>
                          <div className="grid grid-cols-3 gap-2">
                            <input
                              type="text"
                              required
                              value={medName}
                              onChange={(e) => setMedName(e.target.value)}
                              placeholder="Medication"
                              className="col-span-2 rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:border-[#4A3525] focus:outline-none"
                            />
                            <input
                              type="time"
                              required
                              value={medTime}
                              onChange={(e) => setMedTime(e.target.value)}
                              className="rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2 py-1.5 text-xs font-bold text-[#4A3525] focus:border-[#4A3525] focus:outline-none"
                            />
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={medDose}
                              onChange={(e) => setMedDose(e.target.value)}
                              placeholder="Dose (e.g., 50 mg)"
                              className="flex-1 rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:border-[#4A3525] focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="ac-pill-btn cursor-pointer bg-[#6FB07B] px-4 py-1.5 text-xs font-extrabold text-[#FFFBF0] hover:bg-[#5FA06B]"
                            >
                              Add
                            </button>
                          </div>
                          <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-bold text-[#4A3525]">
                            <input
                              type="checkbox"
                              checked={medWithFood}
                              onChange={(e) => setMedWithFood(e.target.checked)}
                              className="h-3.5 w-3.5 accent-[#4A3525]"
                            />
                            <span>Take with food</span>
                          </label>
                          <input
                            type="text"
                            value={medSafetyNote}
                            onChange={(e) => setMedSafetyNote(e.target.value)}
                            placeholder="Optional safety note (e.g., avoid grapefruit, drink water)"
                            className="w-full rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-semibold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:border-[#4A3525] focus:outline-none"
                          />
                        </form>
                      )}

                      {/* Cycle Tracking Quick Check-In Card */}
                      {isTrackerEnabled('cycle') && (
                        <form
                          onSubmit={handleSaveCycle}
                          className="ac-card space-y-2.5 bg-[#FFFDF7] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-sm font-bold text-[#4A3525]">
                              Cycle Tracking Check-In
                            </h3>
                            <span className="rounded-full border border-[#4A3525]/25 bg-[#FDEEF2] px-2 py-0.5 text-[10px] font-extrabold text-[#7D3A4F]">
                              {sortedCycles.length} logged
                            </span>
                          </div>
                          <div>
                            <p className="text-[10.5px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                              Phase
                            </p>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {CYCLE_PHASE_OPTIONS.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => setCyclePhase(p.id)}
                                  className={`cursor-pointer rounded-full border-2 px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                                    cyclePhase === p.id
                                      ? 'border-[#4A3525] bg-[#F6D6E0] text-[#4A3525]'
                                      : 'border-[#4A3525]/20 bg-[#FFFBF0] text-[#7D6452] hover:border-[#4A3525]/50'
                                  }`}
                                >
                                  {p.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <p className="text-[10.5px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                              Energy Level
                            </p>
                            <div className="mt-1 grid grid-cols-3 gap-1.5">
                              {CYCLE_ENERGY_OPTIONS.map((lvl) => (
                                <button
                                  key={lvl.id}
                                  type="button"
                                  onClick={() => setCycleEnergy(lvl.id)}
                                  className={`cursor-pointer rounded-full border-2 px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                                    cycleEnergy === lvl.id
                                      ? 'border-[#4A3525] bg-[#FFF1B8] text-[#4A3525]'
                                      : 'border-[#4A3525]/20 bg-[#FFFBF0] text-[#7D6452] hover:border-[#4A3525]/50'
                                  }`}
                                >
                                  {lvl.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            type="text"
                            value={cycleNote}
                            onChange={(e) => setCycleNote(e.target.value)}
                            placeholder="Optional symptom note (e.g., mild cramps, restful)"
                            className="w-full rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-semibold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:border-[#4A3525] focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="ac-pill-btn inline-flex w-full cursor-pointer items-center justify-center gap-1.5 bg-[#4A3525] px-4 py-2 text-xs font-extrabold text-[#FFFBF0] hover:bg-[#5E4430]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Save Cycle Check-In (+15 Beans)</span>
                          </button>
                          {sortedCycles.length > 0 && (
                            <p className="text-[11px] font-semibold text-[#7D6452]">
                              Latest: <strong className="text-[#4A3525] capitalize">{sortedCycles[0].phase}</strong> · Energy{' '}
                              <strong className="text-[#4A3525] capitalize">{sortedCycles[0].energyLevel}</strong> ({sortedCycles[0].dateKey})
                            </p>
                          )}
                        </form>
                      )}
                    </div>

                    {/* Right: Medication Checklist + Safety Card + Sleep + Vitals Log Table */}
                    <div className="space-y-4 lg:col-span-7">
                      {/* Medication Checklist & Adult Safety Card */}
                      {isTrackerEnabled('medications') && (
                        <>
                          <div className="ac-card bg-[#FFFDF7] p-4">
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <h3 className="font-display text-sm font-bold text-[#4A3525]">
                                {copy.sectionMedications}
                              </h3>
                              <span className="rounded-full border-2 border-[#4A3525]/25 bg-[#ECE7FA] px-2.5 py-0.5 text-[11px] font-extrabold text-[#4C3B78] tabular-nums">
                                {report.medAdherencePercent !== null
                                  ? `${report.medAdherencePercent}%`
                                  : '—'}
                              </span>
                            </div>
                            {sortedMeds.length === 0 ? (
                              <p className="text-xs font-semibold text-[#7D6452]">{copy.emptyMeds}</p>
                            ) : (
                              <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                                {sortedMeds.map((med) => (
                                  <li
                                    key={med.id}
                                    className="flex items-start justify-between gap-2 rounded-xl border-2 border-[#4A3525]/20 bg-[#FFFBF0] px-3 py-2 text-xs"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playTapSound(soundEnabled);
                                        toggleMedicationLog(med.id);
                                      }}
                                      className="flex flex-1 cursor-pointer items-start gap-2.5 text-left"
                                    >
                                      <span
                                        className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border-2 ${
                                          med.taken
                                            ? 'border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0]'
                                            : 'border-[#4A3525]/50 bg-[#FFFDF7]'
                                        }`}
                                      >
                                        {med.taken && <Check className="h-3 w-3 stroke-[3]" />}
                                      </span>
                                      <span className="min-w-0">
                                        <span
                                          className={
                                            med.taken
                                              ? 'font-semibold text-[#7D6452] line-through'
                                              : 'font-extrabold text-[#4A3525]'
                                          }
                                        >
                                          {med.name} {med.dose ? `(${med.dose})` : ''}
                                        </span>
                                        {(med.withFood || med.safetyNote) && (
                                          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-[#5C3D12]">
                                            {med.withFood && (
                                              <span className="rounded-full border border-[#D99B30]/60 bg-[#FFF1B8] px-1.5 py-px">
                                                With food
                                              </span>
                                            )}
                                            {med.safetyNote && (
                                              <span className="text-[#7D6452]">
                                                {med.safetyNote}
                                              </span>
                                            )}
                                          </span>
                                        )}
                                      </span>
                                    </button>
                                    <span className="shrink-0 text-[11px] font-bold text-[#7D6452] tabular-nums">
                                      {med.dateKey} · {med.scheduledTime}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          {/* Adult Medication Safety Card (PMID 32347811) */}
                          <div className="ac-card bg-[#F7EFE0] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="font-display flex items-center gap-1.5 text-sm font-bold text-[#4A3525]">
                                <ShieldCheck className="h-4 w-4 text-[#245130]" />
                                <span>Adult Medication Safety</span>
                              </h3>
                              <span className="rounded-full border border-[#4A3525]/25 bg-[#E1F2E4] px-2 py-0.5 text-[10px] font-black text-[#245130] tabular-nums">
                                PMID 32347811
                              </span>
                            </div>
                            <p className="mt-1.5 rounded-xl border border-[#6FB07B]/60 bg-[#E1F2E4] px-3 py-1.5 text-[11.5px] font-extrabold text-[#245130]">
                              Missed a dose? Never double-dose — log honestly with zero penalty.
                            </p>
                            <ul className="mt-2 space-y-1.5 text-xs font-semibold text-[#4A3525]">
                              {medSafetyTips.map((tip, idx) => (
                                <li
                                  key={`med-tip-${idx}`}
                                  className="flex items-start gap-2"
                                >
                                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6FB07B]" />
                                  <span>{tip}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </>
                      )}

                      {/* Sleep Check-Ins Summary Card */}
                      {isTrackerEnabled('sleep') && (
                        <div className="ac-card bg-[#FFFDF7] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display flex items-center gap-1.5 text-sm font-bold text-[#4A3525]">
                              <Moon className="h-4 w-4 text-[#4C3B78]" />
                              <span>Sleep Check-Ins</span>
                            </h3>
                            <span className="rounded-full border border-[#4A3525]/25 bg-[#ECE7FA] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#4C3B78] tabular-nums">
                              {report.sleepMeanHours !== null
                                ? `${report.sleepMeanHours} h avg`
                                : 'No logs yet'}
                            </span>
                          </div>
                          {sortedSleeps.length === 0 ? (
                            <p className="mt-1.5 text-xs font-semibold text-[#7D6452]">
                              Complete your Morning Ritual sleep check or visit Sleep &amp; Curfew to populate sleep trends.
                            </p>
                          ) : (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {sortedSleeps.slice(0, 7).map((s) => (
                                <span
                                  key={s.dateKey}
                                  className="rounded-full border border-[#4A3525]/20 bg-[#F7EFE0] px-2.5 py-1 text-[11px] font-bold text-[#4A3525] tabular-nums"
                                >
                                  {s.dateKey}: {s.hoursBucket} ({s.quality})
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 7-Day Vitals Log Table */}
                      {anyVitalInputEnabled && (
                        <div className="ac-card bg-[#FFFDF7] p-4">
                          <h3 className="font-display mb-2.5 text-sm font-bold text-[#4A3525]">
                            Vitals History ({sortedVitals.length})
                          </h3>
                          {sortedVitals.length === 0 ? (
                            <p className="text-xs font-semibold text-[#7D6452]">{copy.emptyVitals}</p>
                          ) : (
                            <div className="max-h-72 overflow-x-auto overflow-y-auto rounded-xl border-2 border-[#4A3525]/20">
                              <table className="w-full min-w-[520px] text-left text-xs">
                                <thead className="sticky top-0 bg-[#F7EFE0] text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                                  <tr>
                                    <th className="px-2.5 py-2">Date / Slot</th>
                                    <th className="px-2.5 py-2">BP / Pulse</th>
                                    <th className="px-2.5 py-2">Glucose</th>
                                    <th className="px-2.5 py-2">Band</th>
                                    <th className="px-2.5 py-2 text-right">Action</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#4A3525]/15 bg-[#FFFDF7]">
                                  {sortedVitals.map((v: ClinicalVitalLog) => {
                                    const bpBand =
                                      v.systolic && v.diastolic
                                        ? classifyBloodPressure(v.systolic, v.diastolic)
                                        : null;
                                    const gluBand = v.glucoseMgDl
                                      ? classifyGlucose(
                                          v.glucoseMgDl,
                                          v.glucoseContext ?? 'random'
                                        )
                                      : null;
                                    const activeBand = bpBand ?? gluBand;
                                    const bandText = bpBand
                                      ? copy.bpBands[bpBand]
                                      : gluBand
                                        ? copy.glucoseBands[gluBand]
                                        : '—';

                                    return (
                                      <tr key={v.id} className="hover:bg-[#FFFBF0]">
                                        <td className="px-2.5 py-2 font-bold text-[#4A3525] tabular-nums">
                                          {v.dateKey}{' '}
                                          <span className="rounded-full border border-[#4A3525]/25 bg-[#F7EFE0] px-1.5 py-0.5 text-[9px] font-black text-[#4A3525] uppercase">
                                            {v.slot}
                                          </span>
                                        </td>
                                        <td className="px-2.5 py-2 font-extrabold text-[#4A3525] tabular-nums">
                                          {v.systolic && v.diastolic
                                            ? `${v.systolic}/${v.diastolic}`
                                            : '—'}
                                          {v.pulse ? (
                                            <span className="ml-1 text-[10px] font-semibold text-[#7D6452]">
                                              ({v.pulse} bpm)
                                            </span>
                                          ) : null}
                                        </td>
                                        <td className="px-2.5 py-2 font-bold text-[#4A3525] tabular-nums">
                                          {v.glucoseMgDl
                                            ? `${v.glucoseMgDl} mg/dL`
                                            : '—'}
                                        </td>
                                        <td className="px-2.5 py-2">
                                          {activeBand ? (
                                            <span
                                              className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${bandBadgeClass(activeBand)}`}
                                            >
                                              {bandText}
                                            </span>
                                          ) : (
                                            '—'
                                          )}
                                        </td>
                                        <td className="px-2.5 py-2 text-right">
                                          <button
                                            type="button"
                                            aria-label={`Delete reading from ${v.dateKey}`}
                                            onClick={() => {
                                              playTapSound(soundEnabled);
                                              removeClinicalVital(v.id);
                                            }}
                                            className="cursor-pointer rounded-full p-1 text-[#C95647] hover:bg-[#FCE4DF]"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ══════════ TAB 3: RESEARCH & EVIDENCE (All 10 PMIDs + 6 Burnout Studies) ══════════ */}
              {tab === 'evidence' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {EVIDENCE_FILTERS.map((f) => {
                        const active = evidenceFilter === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              playTapSound(soundEnabled);
                              setEvidenceFilter(f.id);
                            }}
                            className={`cursor-pointer rounded-full border-2 px-3.5 py-1 text-xs font-extrabold transition-all ${
                              active
                                ? 'border-[#4A3525] bg-[#F6C453] text-[#4A3525] shadow-[0_2px_0_#4A3525]'
                                : 'border-[#4A3525]/25 bg-[#FFFDF7] text-[#7D6452] hover:border-[#4A3525] hover:text-[#4A3525]'
                            }`}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-xs font-bold text-[#7D6452]">
                      Showing {filteredCitations.length} peer-reviewed studies
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {filteredCitations.map((cite) => {
                      const catMeta = EVIDENCE_CATEGORY_META[cite.category];
                      return (
                        <article
                          key={cite.id}
                          className="ac-card flex flex-col justify-between bg-[#FFFDF7] p-4"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {cite.pmid && (
                                  <span className="rounded-full border border-[#4A3525]/35 bg-[#E1F2E4] px-2 py-0.5 text-[10px] font-black text-[#245130] tabular-nums">
                                    PMID {cite.pmid}
                                  </span>
                                )}
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${catMeta.className}`}
                                >
                                  {catMeta.label}
                                </span>
                                <span className="rounded-full border border-[#4A3525]/20 bg-[#F7EFE0] px-2 py-0.5 text-[10px] font-bold text-[#7D6452]">
                                  {cite.source}
                                </span>
                              </div>
                              <span className="text-[11px] font-extrabold text-[#7D6452] tabular-nums">
                                {cite.year}
                              </span>
                            </div>
                            <h3 className="font-display mt-2 text-sm font-bold leading-snug text-[#4A3525]">
                              {cite.title}
                            </h3>
                            <p className="mt-1.5 text-xs leading-relaxed font-semibold text-[#7D6452]">
                              <strong className="text-[#4A3525]">Finding:</strong>{' '}
                              {cite.finding}
                            </p>
                            <p className="mt-2 rounded-xl border border-[#4A3525]/15 bg-[#FFFBF0] px-3 py-1.5 text-[11px] leading-snug font-semibold text-[#4A3525]">
                              <strong className="text-[#245130]">How we apply it:</strong>{' '}
                              {cite.howApplied}
                            </p>
                          </div>

                          <div className="mt-3 flex items-center justify-end gap-2 text-[11px] font-extrabold">
                            {cite.pubmedUrl && (
                              <a
                                href={cite.pubmedUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-full border-2 border-[#4A3525]/40 bg-[#E1F2E4] px-2.5 py-0.5 text-[#245130] transition-colors hover:border-[#4A3525]"
                              >
                                PubMed ↗
                              </a>
                            )}
                            {cite.doiUrl && (
                              <a
                                href={cite.doiUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-full border-2 border-[#4A3525]/40 bg-[#FFF1B8] px-2.5 py-0.5 text-[#4A3525] transition-colors hover:border-[#4A3525]"
                              >
                                DOI ↗
                              </a>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
