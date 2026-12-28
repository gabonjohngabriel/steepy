import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BookOpen,
  CalendarDays,
  Check,
  Clock,
  Copy,
  FileText,
  Footprints,
  HeartPulse,
  Image as ImageIcon,
  Info,
  Moon,
  Pill,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CLINICAL_DISCLAIMER,
  DEFAULT_RECOVERY_MILESTONE_LABELS,
  KEY_EVIDENCE_CITATIONS,
  buildMedicationWeekMatrix,
  classifyBloodPressure,
  classifyGlucose,
  computeClinicalReport,
  getLastTakenDose,
} from '../../engine/clinical';
import {
  exportClinicalPdf,
  exportClinicalPng,
  formatVisitSummaryText,
} from '../../engine/clinicalExport';
import {
  WEARABLE_PROVIDERS,
  computeWearableSummary,
  getWearableProviderMeta,
} from '../../engine/wearableSim';
import { playCareChime, playTapSound } from '@/shared/utils/sound';
import { getLocalDateKey, useSteepStore } from '@/store/useSteepStore';
import type {
  RecoveryComfortLevel,
  RecoveryDifficultyTag,
  WearableProviderId,
} from '../../types';
import { FIGMA_COLORS } from '@/shared/ui/figmaTokens';
import { EkonsultaLogoSvg } from '@/shared/ui/icons';
import { KeybindPill } from '@/shared/ui/KeybindPill';

import { COMFORT_OPTIONS, DIFFICULTY_TAGS, METRIC_META, type HealthHubTab, type VitalMetricId } from './healthHubMeta';

export interface HealthHubViewProps {
  open: boolean;
  activeTab: HealthHubTab;
  onChangeTab: (tab: HealthHubTab) => void;
  onOpenSchedule: () => void;
  onOpenBreathe: () => void;
  onOpenCafe: () => void;
  onTakeQuickQuiz?: (eventId: string) => void;
}

export function HealthHubView({
  open,
  activeTab,
  onChangeTab,
  onOpenSchedule,
  onOpenBreathe,
  onOpenCafe,
  onTakeQuickQuiz,
}: HealthHubViewProps) {
  const profile = useSteepStore((s) => s.profile);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const calm = useSteepStore((s) => s.calm);
  const wearableProvider = useSteepStore((s) => s.wearableProvider);
  const wearableReadings = useSteepStore((s) => s.wearableReadings);
  const recoveryCheckIns = useSteepStore((s) => s.recoveryCheckIns);
  const clinicalVitals = useSteepStore((s) => s.clinicalVitals);
  const medicationLogs = useSteepStore((s) => s.medicationLogs);
  const sleepCheckIns = useSteepStore((s) => s.sleepCheckIns);
  const sleepSettings = useSteepStore((s) => s.sleepSettings);
  const calendarEvents = useSteepStore((s) => s.calendarEvents);
  const taskOrders = useSteepStore((s) => s.taskOrders);
  const breathingSessions = useSteepStore((s) => s.breathingSessions);
  const gratitudeNotes = useSteepStore((s) => s.gratitudeNotes);
  const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
  const quizStats = useSteepStore((s) => s.quizStats);
  const dailyCheckIns = useSteepStore((s) => s.checkIns);
  const moduleQuestions = useSteepStore((s) => s.moduleQuestions);
  const moduleQuizMeta = useSteepStore((s) => s.moduleQuizMeta);

  const setWearableProvider = useSteepStore((s) => s.setWearableProvider);
  const syncWearableSimulated = useSteepStore((s) => s.syncWearableSimulated);
  const upsertTodayRecoveryCheckIn = useSteepStore(
    (s) => s.upsertTodayRecoveryCheckIn
  );
  const toggleRecoveryMilestone = useSteepStore(
    (s) => s.toggleRecoveryMilestone
  );
  const addCustomRecoveryMilestone = useSteepStore(
    (s) => s.addCustomRecoveryMilestone
  );
  const setRecoveryDifficulty = useSteepStore((s) => s.setRecoveryDifficulty);
  const addClinicalVital = useSteepStore((s) => s.addClinicalVital);
  const removeClinicalVital = useSteepStore((s) => s.removeClinicalVital);
  const toggleMedicationLog = useSteepStore((s) => s.toggleMedicationLog);
  const addMedicationSchedule = useSteepStore((s) => s.addMedicationSchedule);
  const loadJudgeDemoPreset = useSteepStore((s) => s.loadJudgeDemoPreset);

  const [metric, setMetric] = useState<VitalMetricId>('bp');
  const [newMilestoneText, setNewMilestoneText] = useState('');
  const [showAddMed, setShowAddMed] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medTime, setMedTime] = useState('08:00');
  const [medWithFood, setMedWithFood] = useState(false);

  // Minimal inline Vitals log state
  const [sysInput, setSysInput] = useState('');
  const [diaInput, setDiaInput] = useState('');
  const [pulseInput, setPulseInput] = useState('');
  const [gluInput, setGluInput] = useState('');
  const [gluCtx, setGluCtx] = useState<'fasting' | 'post_meal' | 'random'>(
    'fasting'
  );
  const [weightInput, setWeightInput] = useState('');

  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const visitCardRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  useEffect(() => {
    if (!open) setEvidenceOpen(false);
  }, [open]);

  const now = new Date();
  const todayKey = getLocalDateKey(now);

  const wearableSummary = useMemo(
    () => computeWearableSummary(wearableReadings, wearableProvider, todayKey),
    [wearableReadings, wearableProvider, todayKey]
  );
  const providerMeta = getWearableProviderMeta(wearableProvider);

  const todayRecovery = useMemo(() => {
    const found = recoveryCheckIns.find((r) => r.dateKey === todayKey);
    if (found) return found;
    return {
      dateKey: todayKey,
      updatedAt: now.toISOString(),
      comfortLevel: 'steady' as RecoveryComfortLevel,
      milestones: DEFAULT_RECOVERY_MILESTONE_LABELS.map((label, idx) => ({
        id: `m-${idx}`,
        label,
        done: false,
      })),
      difficultyNote: '',
      difficultyTags: [] as RecoveryDifficultyTag[],
    };
  }, [recoveryCheckIns, todayKey]);

  const [difficultyDraft, setDifficultyDraft] = useState(
    todayRecovery.difficultyNote
  );
  useEffect(() => {
    setDifficultyDraft(todayRecovery.difficultyNote);
  }, [todayRecovery.difficultyNote]);

  const todayMeds = useMemo(
    () =>
      medicationLogs
        .filter((m) => m.dateKey === todayKey)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    [medicationLogs, todayKey]
  );
  const lastTakenDose = useMemo(
    () => getLastTakenDose(medicationLogs),
    [medicationLogs]
  );
  const medWeekMatrix = useMemo(
    () => buildMedicationWeekMatrix(medicationLogs, now),
    [medicationLogs, todayKey]
  );

  const upcomingExam = useMemo(() => {
    const nowMs = Date.now();
    return (
      taskOrders
        .filter(
          (t) =>
            t.status === 'open' &&
            (t.type === 'exam' || t.type === 'quiz' || t.type === 'review') &&
            new Date(t.due).getTime() >= nowMs - 2 * 3600_000
        )
        .sort((a, b) => a.due.localeCompare(b.due))[0] ?? null
    );
  }, [taskOrders]);

  const upcomingQuestions = upcomingExam?.moduleId
    ? (moduleQuestions[upcomingExam.moduleId] ?? [])
    : [];
  const hasLinkedQuestionsForUpcoming = upcomingQuestions.length > 0;
  const upcomingBackend = upcomingExam?.moduleId
    ? (moduleQuizMeta?.[upcomingExam.moduleId]?.backend ??
      (upcomingQuestions[0]?.id.startsWith('ai-') ? 'worker_gemini' : 'offline'))
    : 'offline';
  const hasAiQuestionsForUpcoming =
    upcomingBackend === 'worker_gemini' || upcomingBackend === 'direct_gemini';

  const report = useMemo(
    () =>
      computeClinicalReport({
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
        language: 'en',
        now: new Date(),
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

  const chartData = useMemo(() => {
    const sorted = [...clinicalVitals].sort((a, b) =>
      a.timestamp.localeCompare(b.timestamp)
    );
    const byDay = new Map<
      string,
      {
        day: string;
        systolic?: number;
        diastolic?: number;
        glucose?: number;
        weight?: number;
      }
    >();

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dk = getLocalDateKey(d);
      byDay.set(dk, {
        day: d.toLocaleDateString(undefined, { weekday: 'short' }),
      });
    }

    for (const v of sorted) {
      const row = byDay.get(v.dateKey);
      if (!row) continue;
      if (v.systolic) row.systolic = v.systolic;
      if (v.diastolic) row.diastolic = v.diastolic;
      if (v.glucoseMgDl) row.glucose = v.glucoseMgDl;
      if (v.weightKg) row.weight = v.weightKg;
    }

    return Array.from(byDay.values());
  }, [clinicalVitals, todayKey]);

  const recentVitalsForMetric = useMemo(
    () =>
      [...clinicalVitals]
        .filter((v) =>
          metric === 'bp'
            ? Boolean(v.systolic && v.diastolic)
            : metric === 'glucose'
              ? Boolean(v.glucoseMgDl)
              : Boolean(v.weightKg)
        )
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 6),
    [clinicalVitals, metric]
  );

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMilestoneText.trim()) return;
    playTapSound(soundEnabled);
    addCustomRecoveryMilestone(newMilestoneText);
    setNewMilestoneText('');
  };

  const handleToggleDifficultyTag = (tag: RecoveryDifficultyTag) => {
    playTapSound(soundEnabled);
    const exists = todayRecovery.difficultyTags.includes(tag);
    const nextTags = exists
      ? todayRecovery.difficultyTags.filter((t) => t !== tag)
      : [...todayRecovery.difficultyTags, tag];
    setRecoveryDifficulty(difficultyDraft, nextTags);
  };

  const handleAddMed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    const added = addMedicationSchedule({
      name: medName.trim(),
      dose: medDose.trim() || undefined,
      scheduledTime: medTime || '08:00',
      dateKey: todayKey,
      withFood: medWithFood,
    });
    if (added) {
      playCareChime(soundEnabled);
      setMedName('');
      setMedDose('');
      setMedWithFood(false);
      setShowAddMed(false);
      showToast(`Added ${added.name} reminder for ${added.scheduledTime}.`);
    }
  };

  const handleQuickLogVital = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const slot: 'am' | 'pm' = new Date().getHours() < 15 ? 'am' : 'pm';

    if (metric === 'bp') {
      const s = Number(sysInput);
      const d = Number(diaInput);
      const p = pulseInput.trim() ? Number(pulseInput) : undefined;
      if (!Number.isFinite(s) || !Number.isFinite(d) || s < 50 || d < 30) {
        showToast('Enter both Systolic and Diastolic readings (e.g. 122 / 78).');
        return;
      }
      addClinicalVital({
        timestamp: nowIso,
        dateKey: todayKey,
        slot,
        systolic: Math.round(s),
        diastolic: Math.round(d),
        ...(p && Number.isFinite(p) ? { pulse: Math.round(p) } : {}),
        source: 'manual',
      });
      setSysInput('');
      setDiaInput('');
      setPulseInput('');
      playCareChime(soundEnabled);
      showToast(`Logged BP ${Math.round(s)}/${Math.round(d)} (+15 Beans, zero guilt).`);
      return;
    }

    if (metric === 'glucose') {
      const g = Number(gluInput);
      if (!Number.isFinite(g) || g < 20) {
        showToast('Enter a valid glucose reading in mg/dL.');
        return;
      }
      addClinicalVital({
        timestamp: nowIso,
        dateKey: todayKey,
        slot,
        glucoseMgDl: Math.round(g),
        glucoseContext: gluCtx,
        source: 'manual',
      });
      setGluInput('');
      playCareChime(soundEnabled);
      showToast(`Logged Glucose ${Math.round(g)} mg/dL (+15 Beans).`);
      return;
    }

    const w = Number(weightInput);
    if (!Number.isFinite(w) || w < 20) {
      showToast('Enter a valid weight in kg.');
      return;
    }
    addClinicalVital({
      timestamp: nowIso,
      dateKey: todayKey,
      slot,
      weightKg: Number(w.toFixed(1)),
      source: 'manual',
    });
    setWeightInput('');
    playCareChime(soundEnabled);
    showToast(`Logged Weight ${w.toFixed(1)} kg (+15 Beans).`);
  };

  const handleExportPdf = () => {
    playTapSound(soundEnabled);
    exportClinicalPdf(
      report,
      clinicalVitals,
      medicationLogs,
      profile.name,
      'en',
      undefined,
      { wearableSummary, recoveryCheckIns }
    );
    showToast('Downloaded 1-page Visit Report PDF.');
  };

  const handleExportPng = async () => {
    if (!visitCardRef.current) return;
    playTapSound(soundEnabled);
    setExportingPng(true);
    try {
      await exportClinicalPng(
        visitCardRef.current,
        `steepy-visit-summary-${todayKey}.png`
      );
      showToast('Saved shareable PNG card (ready for Messenger / Viber).');
    } catch {
      showToast('Could not generate PNG card in this browser.');
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopySummary = async () => {
    playTapSound(soundEnabled);
    const text = formatVisitSummaryText(report, profile.name, {
      wearableSummary,
      recoveryCheckIns,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied visit summary to clipboard!');
    } catch {
      showToast('Summary ready — use PDF or PNG export on this device.');
    }
  };

  const stepPct = wearableSummary.today
    ? Math.min(
        100,
        Math.round(
          (wearableSummary.today.steps / wearableSummary.today.stepGoal) * 100
        )
      )
    : 0;

  const latestDifficultyNotes = useMemo(
    () =>
      recoveryCheckIns
        .filter((r) => r.difficultyNote.trim() || r.difficultyTags.length > 0)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
        .slice(0, 2),
    [recoveryCheckIns]
  );

  const metricMeta = METRIC_META[metric];

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          key="health-hub-view"
          aria-label="Health Hub"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center px-2 pt-[calc(var(--top-hud-h,56px)+0.25rem)] pb-[max(0.5rem,var(--safe-bottom))] sm:px-6 sm:pt-[calc(var(--top-hud-h,56px)+0.5rem)] sm:pb-[max(0.75rem,var(--safe-bottom))] [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:pt-[calc(var(--top-hud-h,56px)+0.25rem)] [@media(max-height:500px)]:pb-[max(0.25rem,var(--safe-bottom))]"
        >
          {/* Semi-translucent warm scrim so the cozy 3D Café/Hotel gently breathes behind */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 -z-10 bg-[#FAF3E0]/58 backdrop-blur-[2.5px]"
          />

          <div className="pointer-events-auto ac-panel flex h-[min(740px,calc(100dvh-var(--top-hud-h,56px)-0.75rem-var(--safe-bottom)))] w-full max-w-5xl flex-col overflow-hidden bg-[#FFFBF0]/96 sm:h-[min(740px,calc(100dvh-var(--top-hud-h,56px)-1.5rem-var(--safe-bottom)))] [@media(max-height:500px)]:h-[calc(100dvh-var(--top-hud-h,56px)-0.5rem-var(--safe-bottom))]">
            {/* Compact Header + 2-Screen Switcher (balanced 3-column grid so tabs sit dead-center) */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 pt-2.5 pb-1.5 sm:gap-2 sm:px-5 sm:pt-3.5 sm:pb-2.5 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] [@media(max-height:500px)]:flex-nowrap [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1.5">
              <div className="flex min-w-0 items-center gap-2 sm:gap-2.5 sm:justify-self-start">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border-2 border-[#4A3525] bg-[#DFF2E3] shadow-[0_2px_0_rgba(74,53,37,0.2)] sm:h-9 sm:w-9 [@media(max-height:500px)]:h-7 [@media(max-height:500px)]:w-7">
                  <HeartPulse className="h-4.5 w-4.5 text-[#2E7D46] sm:h-5 sm:w-5 [@media(max-height:500px)]:h-4 [@media(max-height:500px)]:w-4" strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <h1 className="font-display truncate text-sm leading-tight font-bold text-[#4A3525] sm:text-lg [@media(max-height:500px)]:text-sm">
                    Steepy Health
                  </h1>
                  <p className="truncate text-[10px] font-semibold text-[#7D6452] sm:text-[11px] [@media(max-height:500px)]:hidden">
                    Zero-guilt recovery &amp; anti-burnout care · Calm{' '}
                    <span className="font-extrabold text-[#4A3525]">
                      {Math.round(calm)}
                    </span>
                  </p>
                </div>
              </div>

              {/* 2 Clean Health Tabs (dead-center) */}
              <div
                role="tablist"
                aria-label="Health Hub Screens"
                className="inline-flex shrink-0 items-center gap-1 justify-self-center rounded-full border-2 border-[#4A3525] bg-[#F4EAD5] p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'today'}
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onChangeTab('today');
                  }}
                  className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap transition-colors sm:px-3 sm:text-xs [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-0.5 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:top-1/2 [@media(pointer:coarse)]:after:left-1/2 [@media(pointer:coarse)]:after:h-[max(100%,44px)] [@media(pointer:coarse)]:after:w-[max(100%,44px)] [@media(pointer:coarse)]:after:-translate-x-1/2 [@media(pointer:coarse)]:after:-translate-y-1/2 [@media(pointer:coarse)]:after:content-[''] ${
                    activeTab === 'today'
                      ? 'border border-[#4A3525] bg-[#FFFBF0] text-[#4A3525] shadow-[0_1.5px_0_#4A3525]'
                      : 'text-[#7D6452] hover:text-[#4A3525]'
                  }`}
                >
                  <span className="sm:hidden [@media(max-height:500px)]:inline">
                    Today
                  </span>
                  <span className="hidden sm:inline [@media(max-height:500px)]:hidden">
                    Today&apos;s Check-In
                  </span>
                  <KeybindPill
                    keys="T"
                    subtle={activeTab !== 'today'}
                    className="touch-hide-kbd"
                  />
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'visit'}
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onChangeTab('visit');
                  }}
                  className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap transition-colors sm:px-3 sm:text-xs [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-0.5 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:top-1/2 [@media(pointer:coarse)]:after:left-1/2 [@media(pointer:coarse)]:after:h-[max(100%,44px)] [@media(pointer:coarse)]:after:w-[max(100%,44px)] [@media(pointer:coarse)]:after:-translate-x-1/2 [@media(pointer:coarse)]:after:-translate-y-1/2 [@media(pointer:coarse)]:after:content-[''] ${
                    activeTab === 'visit'
                      ? 'border border-[#4A3525] bg-[#FFFBF0] text-[#4A3525] shadow-[0_1.5px_0_#4A3525]'
                      : 'text-[#7D6452] hover:text-[#4A3525]'
                  }`}
                >
                  <span className="sm:hidden [@media(max-height:500px)]:inline">
                    Share
                  </span>
                  <span className="hidden sm:inline [@media(max-height:500px)]:hidden">
                    Share for Visit
                  </span>
                  <KeybindPill
                    keys="V"
                    subtle={activeTab !== 'visit'}
                    className="touch-hide-kbd"
                  />
                </button>
              </div>

              {/* Quick Demo / Companion Link */}
              <div className="flex shrink-0 items-center gap-1.5 justify-self-start sm:justify-self-end">
                {clinicalVitals.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playCareChime(soundEnabled);
                      loadJudgeDemoPreset();
                      showToast('Loaded 7-day patient & exam demo data!');
                    }}
                    className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFF1B8] px-2 py-1 text-[10.5px] font-extrabold whitespace-nowrap text-[#4A3525] sm:px-2.5 sm:text-[11px] [@media(max-height:500px)]:py-0.5"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#C87B3C]" />
                    <span className="sm:hidden [@media(max-height:500px)]:inline">
                      Demo
                    </span>
                    <span className="hidden sm:inline [@media(max-height:500px)]:hidden">
                      Load 7-Day Demo
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onOpenCafe();
                  }}
                  className="ac-pill-btn hidden cursor-pointer items-center gap-1 bg-[#FBE4D8] px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap text-[#4A3525] sm:inline-flex [@media(max-height:500px)]:inline-flex [@media(max-height:500px)]:py-0.5"
                >
                  <span>
                    <span className="[@media(max-height:500px)]:hidden">
                      Visit{' '}
                    </span>
                    Café
                  </span>
                  <KeybindPill keys="2" subtle className="touch-hide-kbd" />
                </button>
              </div>
            </div>

            {/* Toast inside Hub */}
            {statusBanner && (
              <div className="px-3 pb-1.5 sm:px-5">
                <div className="rounded-xl border-2 border-[#6FB07B] bg-[#E5F6E8] px-3 py-1.5 text-xs font-extrabold text-[#245130]">
                  {statusBanner}
                </div>
              </div>
            )}

            <div className="px-3 sm:px-5">
              <hr className="ac-dashed-divider" />
            </div>

            {/* Scrollable Screen Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2.5 sm:px-5 sm:py-4 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-2">
              {activeTab === 'today' ? (
                <div className="space-y-3.5">
                  {/* Upcoming Exam / Burnout Anti-Stress Strip */}
                  {(upcomingExam || calm < 55) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#4A3525]/25 bg-[#FFF6D6] px-3.5 py-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#4A3525]">
                        {upcomingExam ? (
                          <>
                            <BookOpen className="h-4 w-4 shrink-0 text-[#C87B3C]" />
                            <span>
                              Upcoming <strong>{upcomingExam.type}</strong>:{' '}
                              {upcomingExam.title}
                              {hasLinkedQuestionsForUpcoming
                                ? hasAiQuestionsForUpcoming
                                  ? ' · Gemini recall ready'
                                  : ' · Offline recall ready'
                                : ' · Attach module for auto-quizzes'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Wind className="h-4 w-4 shrink-0 text-[#3F8A52]" />
                            <span>
                              Your Calm meter is resting low — take a quick 60s
                              cyclic sigh anytime.
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {upcomingExam &&
                          hasLinkedQuestionsForUpcoming &&
                          onTakeQuickQuiz && (
                            <button
                              type="button"
                              onClick={() => onTakeQuickQuiz(upcomingExam.eventId)}
                              className="ac-pill-btn cursor-pointer bg-[#F6C453] px-2.5 py-1 text-[10.5px] font-extrabold text-[#4A3525]"
                            >
                              1-Q Auto-Quiz
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={onOpenSchedule}
                          className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFFDF7] px-2.5 py-1 text-[10.5px] font-extrabold text-[#4A3525]"
                        >
                          <CalendarDays className="h-3 w-3" />
                          <span>Schedule</span>
                          <KeybindPill keys="C" subtle className="touch-hide-kbd" />
                        </button>
                        <button
                          type="button"
                          onClick={onOpenBreathe}
                          className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#6FB07B] px-2.5 py-1 text-[10.5px] font-extrabold text-[#FFFBF0]"
                        >
                          <Wind className="h-3 w-3" />
                          <span>Breathe</span>
                          <KeybindPill keys="B" className="touch-hide-kbd" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* AIRY 3-CARD TODAY'S CHECK-IN GRID */}
                  <div className="grid gap-3.5 lg:grid-cols-12">
                    {/* CARD 1: CONNECTED HEALTH (Steps & Sleep Unified View) */}
                    <div className="ac-card flex flex-col bg-[#FFFDF7] p-4 lg:col-span-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="font-display text-sm font-bold text-[#4A3525]">
                            Connected Health
                          </h2>
                          <p className="text-[10.5px] font-semibold text-[#7D6452]">
                            {providerMeta.apiNote}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound(soundEnabled);
                            syncWearableSimulated('balanced');
                            showToast(
                              `Synced simulated ${providerMeta.name} readings.`
                            );
                          }}
                          className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center gap-1 bg-[#FFFDF7] px-2.5 py-1 text-[10px] font-extrabold text-[#4A3525] hover:bg-[#FFF1B8]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>Sync</span>
                        </button>
                      </div>

                      {/* Provider Switcher */}
                      <div
                        className="mt-2.5 grid grid-cols-3 gap-1"
                        role="group"
                        aria-label="Wearable source"
                      >
                        {WEARABLE_PROVIDERS.map((p) => {
                          const active = wearableProvider === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                playTapSound(soundEnabled);
                                setWearableProvider(p.id as WearableProviderId);
                              }}
                              style={{
                                backgroundColor: active ? p.badgeBg : '#FFFBF0',
                              }}
                              className={`cursor-pointer rounded-xl border-2 px-1.5 py-1 text-[10px] font-extrabold text-[#4A3525] transition-colors [@media(pointer:coarse)]:min-h-[44px] ${
                                active
                                  ? 'border-[#4A3525] shadow-[0_1.5px_0_#4A3525]'
                                  : 'border-[#4A3525]/20 opacity-80 hover:opacity-100'
                              }`}
                            >
                              {p.shortName}
                            </button>
                          );
                        })}
                      </div>

                      {/* Unified Steps + Sleep Readout */}
                      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                        <div className="rounded-2xl border-2 border-[#4A3525]/20 bg-[#F4FBF5] p-3">
                          <div className="flex items-center gap-1 text-[10px] font-black tracking-wide text-[#2E7D46] uppercase">
                            <Footprints className="h-3.5 w-3.5" />
                            <span>Steps Today</span>
                          </div>
                          <div className="font-display mt-1 text-2xl font-bold text-[#4A3525] tabular-nums">
                            {wearableSummary.today?.steps.toLocaleString() ?? '—'}
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full border border-[#4A3525]/30 bg-white">
                            <div
                              className="h-full bg-[#6FB07B] transition-all"
                              style={{ width: `${stepPct}%` }}
                            />
                          </div>
                          <div className="mt-1 text-[10px] font-bold text-[#7D6452]">
                            Goal {wearableSummary.today?.stepGoal.toLocaleString() ?? '8,000'} · 7d avg{' '}
                            {wearableSummary.avgSteps7d.toLocaleString()}
                          </div>
                        </div>

                        <div className="rounded-2xl border-2 border-[#4A3525]/20 bg-[#F0F4FD] p-3">
                          <div className="flex items-center gap-1 text-[10px] font-black tracking-wide text-[#3B4F8C] uppercase">
                            <Moon className="h-3.5 w-3.5" />
                            <span>Sleep</span>
                          </div>
                          <div className="font-display mt-1 text-2xl font-bold text-[#4A3525] tabular-nums">
                            {wearableSummary.today
                              ? `${wearableSummary.today.sleepHours}h`
                              : '—'}
                          </div>
                          <div className="mt-1 text-[10px] font-bold text-[#5E6885]">
                            Deep:{' '}
                            {wearableSummary.today?.deepSleepHours ?? '—'}h · HR{' '}
                            {wearableSummary.today?.restingHr ?? '—'}
                          </div>
                          <div className="mt-0.5 text-[10px] font-bold text-[#7D6452]">
                            7d avg {wearableSummary.avgSleepHours7d}h
                          </div>
                        </div>
                      </div>

                      {/* Quick Simulate Presets for Judges */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-[#7D6452]">
                        <span>Simulate day:</span>
                        <button
                          type="button"
                          onClick={() => {
                            syncWearableSimulated('rested');
                            showToast('Simulated a well-rested wearable week.');
                          }}
                          className="cursor-pointer rounded-full border border-[#4A3525]/30 bg-[#DCF0E0] px-2 py-0.5 font-extrabold text-[#245130] [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:px-3"
                        >
                          Rested
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            syncWearableSimulated('low_sleep');
                            showToast('Simulated low-sleep fatigue readings.');
                          }}
                          className="cursor-pointer rounded-full border border-[#4A3525]/30 bg-[#FBE4D8] px-2 py-0.5 font-extrabold text-[#7D3A22] [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:px-3"
                        >
                          Low Sleep
                        </button>
                      </div>
                    </div>

                    {/* CARD 2: RECOVERY CHECK-IN (Home Recovery Hero Card) */}
                    <div className="ac-card flex flex-col bg-[#FFFDF7] p-4 lg:col-span-7">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="font-display text-sm font-bold text-[#4A3525]">
                            Recovery Check-In
                          </h2>
                          <p className="text-[10.5px] font-semibold text-[#7D6452]">
                            Mark small milestones &amp; note what still feels
                            difficult today.
                          </p>
                        </div>
                        <span className="rounded-full border border-[#4A3525]/30 bg-[#FFF1B8] px-2.5 py-0.5 text-[10px] font-black text-[#4A3525]">
                          {todayRecovery.milestones.filter((m) => m.done).length}/
                          {todayRecovery.milestones.length} milestones
                        </span>
                      </div>

                      {/* Comfort / Energy Level */}
                      <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {COMFORT_OPTIONS.map((opt) => {
                          const active = todayRecovery.comfortLevel === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                playTapSound(soundEnabled);
                                upsertTodayRecoveryCheckIn({
                                  comfortLevel: opt.id,
                                });
                              }}
                              style={{
                                backgroundColor: active ? opt.bg : '#FFFBF0',
                              }}
                              className={`cursor-pointer rounded-xl border-2 px-2 py-1.5 text-[11px] font-extrabold text-[#4A3525] ${
                                active
                                  ? 'border-[#4A3525] shadow-[0_2px_0_#4A3525]'
                                  : 'border-[#4A3525]/20 hover:border-[#4A3525]/50'
                              }`}
                            >
                              <span aria-hidden="true" className="mr-1">
                                {opt.emoji}
                              </span>
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Small Milestones Checklist */}
                      <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                        {todayRecovery.milestones.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              playCareChime(soundEnabled);
                              toggleRecoveryMilestone(m.id);
                            }}
                            className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 px-2.5 py-1.5 text-left text-xs font-bold transition-colors ${
                              m.done
                                ? 'border-[#6FB07B] bg-[#E8F6EA] text-[#245130]'
                                : 'border-[#4A3525]/20 bg-[#FFFBF0] text-[#4A3525] hover:border-[#4A3525]/55'
                            }`}
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${
                                m.done
                                  ? 'border-[#2E7D46] bg-[#6FB07B] text-white'
                                  : 'border-[#4A3525]/45 bg-white'
                              }`}
                            >
                              {m.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                            </span>
                            <span className={m.done ? 'line-through opacity-85' : ''}>
                              {m.label}
                            </span>
                          </button>
                        ))}
                      </div>

                      <form onSubmit={handleAddMilestone} className="mt-2 flex gap-1.5">
                        <input
                          type="text"
                          value={newMilestoneText}
                          onChange={(e) => setNewMilestoneText(e.target.value)}
                          placeholder="Add a tiny win (e.g., folded laundry, called a friend)..."
                          className="flex-1 rounded-xl border-2 border-[#4A3525]/25 bg-[#FFFBF0] px-2.5 py-1 text-xs font-semibold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:border-[#4A3525] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!newMilestoneText.trim()}
                          className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFF1B8] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525] disabled:opacity-45"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </button>
                      </form>

                      {/* What Still Feels Difficult */}
                      <div className="mt-3 border-t border-dashed border-[#4A3525]/20 pt-2.5">
                        <label
                          htmlFor="recovery-difficulty-note"
                          className="block text-[10.5px] font-black tracking-wide text-[#7D6452] uppercase"
                        >
                          What still feels difficult today?
                        </label>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {DIFFICULTY_TAGS.map((tag) => {
                            const active = todayRecovery.difficultyTags.includes(
                              tag.id
                            );
                            return (
                              <button
                                key={tag.id}
                                type="button"
                                onClick={() => handleToggleDifficultyTag(tag.id)}
                                className={`cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                                  active
                                    ? 'border-[#4A3525] bg-[#FBE4D8] text-[#7D3A22]'
                                    : 'border-[#4A3525]/25 bg-[#FFFBF0] text-[#7D6452]'
                                }`}
                              >
                                {tag.label}
                              </button>
                            );
                          })}
                        </div>
                        <textarea
                          id="recovery-difficulty-note"
                          rows={2}
                          value={difficultyDraft}
                          onChange={(e) => setDifficultyDraft(e.target.value)}
                          onBlur={() =>
                            setRecoveryDifficulty(
                              difficultyDraft,
                              todayRecovery.difficultyTags
                            )
                          }
                          placeholder="Optional note to share at your next visit (e.g., stairs still feel heavy, brain fog after 2pm)..."
                          className="mt-2 w-full resize-none rounded-xl border-2 border-[#4A3525]/25 bg-[#FFFBF0] px-2.5 py-1.5 text-xs font-semibold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:border-[#4A3525] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* CARD 3: COMPACT MEDICATION TRACKER */}
                    <div className="ac-card bg-[#FFFDF7] p-4 lg:col-span-12">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#ECE7FA]">
                            <Pill className="h-4 w-4 text-[#4C3B78]" />
                          </span>
                          <div>
                            <h2 className="font-display text-sm font-bold text-[#4A3525]">
                              Medication Tracker
                            </h2>
                            <p className="text-[10.5px] font-semibold text-[#7D6452]">
                              1-tap reminders &amp; calm 7-day history (never
                              double-dose if missed).
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* Last Dose at a Glance */}
                          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3525]/30 bg-[#E8F6EA] px-3 py-1 text-[11px] font-extrabold text-[#245130]">
                            <Clock className="h-3.5 w-3.5" />
                            <span>
                              {lastTakenDose
                                ? `Last dose: ${lastTakenDose.name} at ${lastTakenDose.timeLabel}`
                                : 'Last dose: none logged yet'}
                            </span>
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              playTapSound(soundEnabled);
                              setShowAddMed((v) => !v);
                            }}
                            className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFF1B8] px-3 py-1 text-[11px] font-extrabold text-[#4A3525]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add Reminder</span>
                          </button>
                        </div>
                      </div>

                      {/* Collapsible + Reminder Form */}
                      {showAddMed && (
                        <form
                          onSubmit={handleAddMed}
                          className="mt-3 grid gap-2 rounded-2xl border-2 border-[#4A3525]/25 bg-[#FFFBF0] p-3 sm:grid-cols-12"
                        >
                          <input
                            type="text"
                            value={medName}
                            onChange={(e) => setMedName(e.target.value)}
                            placeholder="Medication name (e.g., Losartan)"
                            className="rounded-xl border-2 border-[#4A3525]/30 bg-white px-2.5 py-1.5 text-xs font-bold text-[#4A3525] sm:col-span-4"
                          />
                          <input
                            type="text"
                            value={medDose}
                            onChange={(e) => setMedDose(e.target.value)}
                            placeholder="Dose (e.g., 50 mg)"
                            className="rounded-xl border-2 border-[#4A3525]/30 bg-white px-2.5 py-1.5 text-xs font-bold text-[#4A3525] sm:col-span-3"
                          />
                          <input
                            type="time"
                            value={medTime}
                            onChange={(e) => setMedTime(e.target.value)}
                            className="rounded-xl border-2 border-[#4A3525]/30 bg-white px-2.5 py-1.5 text-xs font-bold text-[#4A3525] sm:col-span-2"
                          />
                          <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#4A3525] sm:col-span-1">
                            <input
                              type="checkbox"
                              checked={medWithFood}
                              onChange={(e) => setMedWithFood(e.target.checked)}
                            />
                            Food
                          </label>
                          <button
                            type="submit"
                            className="ac-pill-btn cursor-pointer bg-[#6FB07B] px-3 py-1.5 text-xs font-extrabold text-white sm:col-span-2"
                          >
                            Save
                          </button>
                        </form>
                      )}

                      {/* Today's 1-Tap Meds + Inline 7-Day Dot Matrix */}
                      <div className="mt-3 grid gap-3 lg:grid-cols-2">
                        <div className="space-y-1.5">
                          <div className="text-[10px] font-black tracking-wide text-[#7D6452] uppercase">
                            Today&apos;s Reminders
                          </div>
                          {todayMeds.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-[#4A3525]/25 bg-[#FFFBF0] px-3 py-2.5 text-xs font-semibold text-[#7D6452]">
                              No reminders set for today — add one above or load
                              the 7-day demo.
                            </p>
                          ) : (
                            todayMeds.map((med) => (
                              <button
                                key={med.id}
                                type="button"
                                onClick={() => {
                                  playCareChime(soundEnabled);
                                  toggleMedicationLog(med.id);
                                }}
                                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                                  med.taken
                                    ? 'border-[#6FB07B] bg-[#E8F6EA] text-[#245130]'
                                    : 'border-[#4A3525]/25 bg-[#FFFBF0] text-[#4A3525] hover:border-[#4A3525]'
                                }`}
                              >
                                <span className="inline-flex items-center gap-2 text-xs font-extrabold">
                                  <span
                                    className={`flex h-4.5 w-4.5 items-center justify-center rounded-md border-2 ${
                                      med.taken
                                        ? 'border-[#2E7D46] bg-[#6FB07B] text-white'
                                        : 'border-[#4A3525]/45 bg-white'
                                    }`}
                                  >
                                    {med.taken && (
                                      <Check className="h-3 w-3 stroke-[3]" />
                                    )}
                                  </span>
                                  <span>
                                    {med.name}
                                    {med.dose ? ` · ${med.dose}` : ''}
                                  </span>
                                </span>
                                <span className="text-[10.5px] font-bold tabular-nums opacity-80">
                                  {med.taken ? 'Taken' : med.scheduledTime}
                                </span>
                              </button>
                            ))
                          )}
                        </div>

                        {/* Simple 7-Day Dot History */}
                        <div>
                          <div className="mb-1.5 text-[10px] font-black tracking-wide text-[#7D6452] uppercase">
                            7-Day History (Mon–Sun)
                          </div>
                          {medWeekMatrix.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-[#4A3525]/25 bg-[#FFFBF0] px-3 py-2.5 text-xs font-semibold text-[#7D6452]">
                              7-day dots appear as you log doses.
                            </p>
                          ) : (
                            <div className="space-y-1.5 overflow-x-auto overscroll-contain">
                              {medWeekMatrix.slice(0, 4).map((row) => (
                                <div
                                  key={row.key}
                                  className="flex min-w-[260px] items-center justify-between gap-2 rounded-xl border border-[#4A3525]/20 bg-[#FFFBF0] px-2.5 py-1.5"
                                >
                                  <div className="min-w-0 truncate text-[11px] font-extrabold text-[#4A3525]">
                                    {row.name}
                                    <span className="ml-1 font-bold text-[#7D6452]">
                                      {row.scheduledTime}
                                    </span>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    {row.days.map((d) => (
                                      <div
                                        key={d.dateKey}
                                        title={`${d.label}: ${d.status}`}
                                        className="flex flex-col items-center"
                                      >
                                        <span className="text-[8px] font-bold text-[#7D6452]">
                                          {d.label}
                                        </span>
                                        <span
                                          className={`mt-0.5 h-3 w-3 rounded-full border ${
                                            d.status === 'taken'
                                              ? 'border-[#2E7D46] bg-[#6FB07B]'
                                              : d.status === 'missed'
                                                ? 'border-[#C98628] bg-[#FFF1CC]'
                                                : 'border-[#4A3525]/25 bg-white'
                                          }`}
                                        />
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* ═══════════════ SCREEN 2: SHARE FOR VISIT (FORMAL MEDICAL REPORT) ═══════════════ */
                <div className="space-y-3.5">
                  {/* Interactive Chart Metric Selector (kept outside printable report sheet) */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-[#4A3525]">
                      Select chart metric for report preview:
                    </div>
                    <div
                      className="inline-flex rounded-full border border-slate-300 bg-white p-0.5 shadow-xs"
                      role="group"
                      aria-label="Vital metric"
                    >
                      {(
                        [
                          ['bp', 'Blood Pressure'],
                          ['glucose', 'Glucose'],
                          ['weight', 'Weight'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            playTapSound(soundEnabled);
                            setMetric(id);
                          }}
                          className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                            metric === id
                              ? 'bg-[#1E3A5F] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Formal Medical Clinic Report Sheet (also captured by Save PNG Card) */}
                  <div className="overflow-x-auto overscroll-contain rounded-xl pb-1">
                  <div
                    ref={visitCardRef}
                    className="min-w-[520px] rounded-xl border border-slate-300 bg-white p-4 text-slate-900 shadow-sm sm:p-6"
                  >
                    {/* Clinic Letterhead (eKonsulta SVG + Formal Classification) */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#1E3A5F] pb-3">
                      <div className="shrink-0">
                        <EkonsultaLogoSvg className="h-9 w-auto sm:h-10" />
                      </div>
                      <div className="text-left sm:text-right">
                        <h2 className="text-[11px] font-extrabold tracking-[0.14em] text-[#1E3A5F] uppercase">
                          Outpatient Health Monitoring Report
                        </h2>
                        <p className="mt-0.5 text-[10.5px] font-semibold text-slate-600">
                          7-Day Person-Generated Health Data (PGD)
                        </p>
                        <p className="mt-0.5 text-[10px] font-medium text-slate-500 tabular-nums">
                          Report Date: {todayKey} · Ref: EK-
                          {todayKey.replace(/-/g, '')}
                        </p>
                      </div>
                    </div>
                    <div className="mt-[2px] border-t border-slate-300" />

                    {/* Structured Patient & Reporting Period Metadata Grid */}
                    <div className="mt-3 grid grid-cols-2 border border-slate-300 bg-slate-50/70 sm:grid-cols-4">
                      <div className="border-r border-b border-slate-300 px-3 py-2 sm:border-b-0">
                        <div className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                          Patient Name
                        </div>
                        <div className="mt-0.5 truncate text-xs font-bold text-slate-900">
                          {profile.name || 'Patient'}
                        </div>
                      </div>
                      <div className="border-b border-slate-300 px-3 py-2 sm:border-r sm:border-b-0">
                        <div className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                          Reporting Period
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 tabular-nums">
                          {report.periodStartKey} – {report.periodEndKey}
                        </div>
                      </div>
                      <div className="border-r border-slate-300 px-3 py-2">
                        <div className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                          Measurements Logged
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 tabular-nums">
                          {report.totalVitalsCount} vitals ·{' '}
                          {report.sleepDaysLogged} sleep nights
                        </div>
                      </div>
                      <div className="px-3 py-2">
                        <div className="text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                          Reference Standard
                        </div>
                        <div className="mt-0.5 truncate text-[11px] font-semibold text-slate-800">
                          {metricMeta.refLabel}
                        </div>
                      </div>
                    </div>

                    {/* Section 1: Clinical Summary Table */}
                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between border-b border-slate-200 pb-1">
                        <h3 className="text-[10px] font-extrabold tracking-[0.1em] text-[#1E3A5F] uppercase">
                          Section 1 — Clinical Summary (7-Day Averages)
                        </h3>
                        <span className="text-[9.5px] font-medium text-slate-500">
                          AHA/ACC &amp; ADA Guidance
                        </span>
                      </div>

                      <div className="grid grid-cols-2 border border-slate-300 sm:grid-cols-4">
                        <div className="border-r border-b border-slate-200 p-2.5 sm:border-b-0">
                          <div className="text-[9.5px] font-bold tracking-wide text-slate-500 uppercase">
                            Blood Pressure (Mean)
                          </div>
                          <div className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums">
                            {report.bpOverallMean
                              ? `${report.bpOverallMean.systolic}/${report.bpOverallMean.diastolic} mm Hg`
                              : '—'}
                          </div>
                          <div className="mt-0.5 text-[10px] font-medium text-slate-600 tabular-nums">
                            AM:{' '}
                            {report.bpAmMean
                              ? `${report.bpAmMean.systolic}/${report.bpAmMean.diastolic}`
                              : '—'}{' '}
                            · PM:{' '}
                            {report.bpPmMean
                              ? `${report.bpPmMean.systolic}/${report.bpPmMean.diastolic}`
                              : '—'}
                          </div>
                          <div className="mt-0.5 text-[9.5px] font-semibold text-slate-500 tabular-nums">
                            &lt;130/80 control:{' '}
                            {report.bpControlPercent !== null
                              ? `${report.bpControlPercent}%`
                              : '—'}
                          </div>
                        </div>

                        <div className="border-b border-slate-200 p-2.5 sm:border-r sm:border-b-0">
                          <div className="text-[9.5px] font-bold tracking-wide text-slate-500 uppercase">
                            Glucose &amp; Body Metrics
                          </div>
                          <div className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums">
                            {report.glucoseFastingMean
                              ? `${report.glucoseFastingMean.meanMgDl} mg/dL`
                              : report.glucoseRandomMean
                                ? `${report.glucoseRandomMean.meanMgDl} mg/dL`
                                : '—'}
                          </div>
                          <div className="mt-0.5 text-[10px] font-medium text-slate-600 tabular-nums">
                            {report.glucoseFastingMean
                              ? `Fasting avg (n=${report.glucoseFastingMean.count})`
                              : report.glucoseRandomMean
                                ? `Random avg (n=${report.glucoseRandomMean.count})`
                                : 'No glucose logs'}
                          </div>
                          <div className="mt-0.5 text-[9.5px] font-semibold text-slate-500 tabular-nums">
                            Weight: {report.latestWeightKg ?? '—'} kg · BMI:{' '}
                            {report.bmi ?? '—'}
                          </div>
                        </div>

                        <div className="border-r border-slate-200 p-2.5">
                          <div className="text-[9.5px] font-bold tracking-wide text-slate-500 uppercase">
                            Medication Adherence
                          </div>
                          <div className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums">
                            {report.medAdherencePercent !== null
                              ? `${report.medAdherencePercent}%`
                              : '—'}
                          </div>
                          <div className="mt-0.5 text-[10px] font-medium text-slate-600 tabular-nums">
                            {report.medsTakenCount}/{report.medsScheduledCount}{' '}
                            scheduled doses taken
                          </div>
                          <div className="mt-0.5 text-[9.5px] font-semibold text-slate-500">
                            7-day self-reported log
                          </div>
                        </div>

                        <div className="p-2.5">
                          <div className="text-[9.5px] font-bold tracking-wide text-slate-500 uppercase">
                            Activity &amp; Sleep
                          </div>
                          <div className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums">
                            {wearableSummary.avgSteps7d.toLocaleString()} steps
                          </div>
                          <div className="mt-0.5 text-[10px] font-medium text-slate-600 tabular-nums">
                            Sleep avg: {wearableSummary.avgSleepHours7d} h/night
                          </div>
                          <div className="mt-0.5 text-[9.5px] font-semibold text-slate-500">
                            {wearableSummary.provider} (simulated)
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: 7-Day Longitudinal Vital Trend Chart */}
                    <div className="mt-4 rounded-md border border-slate-300 bg-white p-3">
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-[10px] font-extrabold tracking-[0.1em] text-[#1E3A5F] uppercase">
                          Section 2 — 7-Day Longitudinal Trend ({metricMeta.label})
                        </h3>
                        <span className="text-[9.5px] font-semibold text-slate-500">
                          Shaded band: {metricMeta.refLabel}
                        </span>
                      </div>

                      <div className="mt-2 h-52 w-full min-w-[300px] sm:h-56">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            key={metric}
                            data={chartData}
                            margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis
                              dataKey="day"
                              tick={{ fill: '#334155', fontSize: 10.5, fontWeight: 600 }}
                            />
                            <YAxis
                              domain={
                                metric === 'weight'
                                  ? ['dataMin - 3', 'dataMax + 3']
                                  : metricMeta.yDomain
                              }
                              tick={{ fill: '#334155', fontSize: 10.5, fontWeight: 600 }}
                            />
                            {metric !== 'weight' && (
                              <ReferenceArea
                                y1={metricMeta.refMin}
                                y2={metricMeta.refMax}
                                fill="#DCFCE7"
                                fillOpacity={0.6}
                              />
                            )}
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#FFFFFF',
                                border: '1px solid #CBD5E1',
                                borderRadius: 6,
                                fontSize: 11.5,
                                fontWeight: 600,
                              }}
                            />
                            {metric === 'bp' && (
                              <Line
                                type="monotone"
                                dataKey="systolic"
                                name="Systolic (mm Hg)"
                                stroke="#B91C1C"
                                strokeWidth={2.2}
                                dot={{ r: 3.5, fill: '#B91C1C' }}
                                isAnimationActive={false}
                                connectNulls
                              />
                            )}
                            {metric === 'bp' && (
                              <Line
                                type="monotone"
                                dataKey="diastolic"
                                name="Diastolic (mm Hg)"
                                stroke="#1D4ED8"
                                strokeWidth={2.2}
                                dot={{ r: 3.5, fill: '#1D4ED8' }}
                                isAnimationActive={false}
                                connectNulls
                              />
                            )}
                            {metric === 'glucose' && (
                              <Line
                                type="monotone"
                                dataKey="glucose"
                                name="Glucose (mg/dL)"
                                stroke="#0F766E"
                                strokeWidth={2.2}
                                dot={{ r: 3.5, fill: '#0F766E' }}
                                isAnimationActive={false}
                                connectNulls
                              />
                            )}
                            {metric === 'weight' && (
                              <Line
                                type="monotone"
                                dataKey="weight"
                                name="Weight (kg)"
                                stroke="#1E3A5F"
                                strokeWidth={2.2}
                                dot={{ r: 3.5, fill: '#1E3A5F' }}
                                isAnimationActive={false}
                                connectNulls
                              />
                            )}
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Section 3: Clinical Attention Flags & Home Recovery Notes */}
                    <div className="mt-4">
                      <h3 className="mb-1.5 border-b border-slate-200 pb-1 text-[10px] font-extrabold tracking-[0.1em] text-[#1E3A5F] uppercase">
                        Section 3 — Clinical Attention Flags &amp; Patient Notes
                      </h3>
                      <div className="space-y-1.5">
                        {report.flags.slice(0, 4).map((flag) => {
                          const style =
                            flag.severity === 'urgent'
                              ? 'border-red-300 bg-red-50/70 text-red-950'
                              : flag.severity === 'attention'
                                ? 'border-amber-300 bg-amber-50/70 text-amber-950'
                                : 'border-slate-300 bg-slate-50 text-slate-800';
                          const badge =
                            flag.severity === 'urgent'
                              ? 'URGENT'
                              : flag.severity === 'attention'
                                ? 'DISCUSS AT VISIT'
                                : 'NOTE';
                          return (
                            <div
                              key={flag.id}
                              className={`flex flex-wrap items-start justify-between gap-2 rounded-lg border-2 px-3 py-1.5 text-[11px] ${style}`}
                            >
                              <div className="min-w-0 flex-1">
                                <span className="font-bold">{flag.title}</span>
                                <span className="text-slate-700">
                                  {' '}
                                  — {flag.detail}
                                </span>
                              </div>
                              <span className="shrink-0 rounded border border-current/25 bg-white/80 px-1.5 py-0.5 text-[8.5px] font-extrabold tracking-wider uppercase">
                                {badge}
                              </span>
                            </div>
                          );
                        })}

                        <div className="flex flex-wrap items-start justify-between gap-2 rounded border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-700">
                          <span className="font-bold text-slate-900">
                            Home Recovery Note:
                          </span>
                          <span className="min-w-0 flex-1">
                            {latestDifficultyNotes[0]?.difficultyNote ||
                              'No difficulties reported in the current 7-day window.'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Formal Non-Diagnostic Notice & Footer */}
                    <div className="mt-4 rounded border border-amber-300 bg-amber-50/70 px-3 py-2 text-[9.5px] leading-snug text-amber-950">
                      <span className="font-extrabold tracking-wide uppercase">
                        Clinical Reference Notice:{' '}
                      </span>
                      {CLINICAL_DISCLAIMER.en}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-[9px] font-medium text-slate-500">
                      <span>
                        Prepared for Clinician Review — eKonsulta Medical Clinic
                        PGD Summary
                      </span>
                      <span className="tabular-nums">
                        Ref: EK-{todayKey.replace(/-/g, '')} · Page 1 of 1
                      </span>
                    </div>
                  </div>
                  </div>

                  {/* Minimal Inline + Log Bar (active metric only) */}
                  <form
                    onSubmit={handleQuickLogVital}
                    className="ac-card flex flex-wrap items-center gap-2 bg-[#FFFDF7] p-3"
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#4A3525]">
                      <Activity className="h-4 w-4 text-[#2E7D46]" />
                      <span>Quick Log {metricMeta.label}:</span>
                    </span>
                    {metric === 'bp' && (
                      <>
                        <input
                          type="number"
                          placeholder="SYS"
                          value={sysInput}
                          onChange={(e) => setSysInput(e.target.value)}
                          className="w-20 rounded-xl border-2 border-[#4A3525]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#4A3525]"
                        />
                        <input
                          type="number"
                          placeholder="DIA"
                          value={diaInput}
                          onChange={(e) => setDiaInput(e.target.value)}
                          className="w-20 rounded-xl border-2 border-[#4A3525]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#4A3525]"
                        />
                        <input
                          type="number"
                          placeholder="HR (opt)"
                          value={pulseInput}
                          onChange={(e) => setPulseInput(e.target.value)}
                          className="w-24 rounded-xl border-2 border-[#4A3525]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#4A3525]"
                        />
                      </>
                    )}
                    {metric === 'glucose' && (
                      <>
                        <input
                          type="number"
                          placeholder="mg/dL"
                          value={gluInput}
                          onChange={(e) => setGluInput(e.target.value)}
                          className="w-24 rounded-xl border-2 border-[#4A3525]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#4A3525]"
                        />
                        <select
                          value={gluCtx}
                          onChange={(e) =>
                            setGluCtx(
                              e.target.value as 'fasting' | 'post_meal' | 'random'
                            )
                          }
                          className="rounded-xl border-2 border-[#4A3525]/30 bg-white px-2 py-1 text-xs font-bold text-[#4A3525]"
                        >
                          <option value="fasting">Fasting</option>
                          <option value="post_meal">Post-meal</option>
                          <option value="random">Random</option>
                        </select>
                      </>
                    )}
                    {metric === 'weight' && (
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Weight (kg)"
                        value={weightInput}
                        onChange={(e) => setWeightInput(e.target.value)}
                        className="w-28 rounded-xl border-2 border-[#4A3525]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#4A3525]"
                      />
                    )}
                    <button
                      type="submit"
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#6FB07B] px-3.5 py-1 text-xs font-extrabold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Log (+15 Beans)</span>
                    </button>
                  </form>

                  {/* Recent entries for active metric */}
                  {recentVitalsForMetric.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {recentVitalsForMetric.map((v) => {
                        const label =
                          metric === 'bp'
                            ? `${v.dateKey} · ${v.systolic}/${v.diastolic} (${classifyBloodPressure(
                                v.systolic!,
                                v.diastolic!
                              )})`
                            : metric === 'glucose'
                              ? `${v.dateKey} · ${v.glucoseMgDl} mg/dL (${classifyGlucose(
                                  v.glucoseMgDl!,
                                  v.glucoseContext ?? 'random'
                                )})`
                              : `${v.dateKey} · ${v.weightKg} kg`;
                        return (
                          <span
                            key={v.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#4A3525]/25 bg-[#FFFDF7] px-2.5 py-1 text-[10.5px] font-bold text-[#4A3525]"
                          >
                            <span>{label}</span>
                            <button
                              type="button"
                              aria-label="Delete reading"
                              onClick={() => removeClinicalVital(v.id)}
                              className="cursor-pointer text-[#7D6452] hover:text-[#B42318]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Share for Next Visit Bar + Tiny 4-Study Evidence Popover */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportPdf}
                        className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#4A3525] px-4 py-2 text-xs font-extrabold text-[#FFFBF0]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>Download 1-Page PDF</span>
                      </button>
                      <button
                        type="button"
                        disabled={exportingPng}
                        onClick={handleExportPng}
                        className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-4 py-2 text-xs font-extrabold text-[#4A3525] disabled:opacity-50"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        <span>{exportingPng ? 'Saving…' : 'Save PNG Card'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3.5 py-2 text-xs font-extrabold text-[#4A3525]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Summary</span>
                      </button>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          setEvidenceOpen((v) => !v);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#4A3525]/30 bg-[#FFFDF7] px-3 py-1.5 text-[11px] font-extrabold text-[#7D6452] hover:text-[#4A3525]"
                      >
                        <Info className="h-3.5 w-3.5" />
                        <span>Evidence (4 key studies)</span>
                      </button>

                      {evidenceOpen && (
                        <div className="ac-card absolute right-0 bottom-10 z-30 w-[min(22rem,88vw)] bg-[#FFFBF0] p-3.5 text-left shadow-xl sm:w-96">
                          <div className="flex items-center justify-between">
                            <span
                              className="font-display inline-flex items-center gap-1.5 text-xs font-bold text-[#4A3525]"
                              style={{ color: FIGMA_COLORS.selectedTextCharcoal }}
                            >
                              <Share2 className="h-3.5 w-3.5 text-[#3F8A52]" />
                              Evidence-Backed Design (4 Key Studies)
                            </span>
                            <button
                              type="button"
                              onClick={() => setEvidenceOpen(false)}
                              aria-label="Close evidence"
                              className="cursor-pointer rounded-full p-0.5 text-[#7D6452]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <ul className="mt-2 space-y-2">
                            {KEY_EVIDENCE_CITATIONS.map((c) => (
                              <li
                                key={c.id}
                                className="rounded-xl border border-[#4A3525]/18 bg-[#FFFDF7] p-2 text-[10.5px]"
                              >
                                <div className="font-extrabold text-[#4A3525]">
                                  {c.source} ({c.year})
                                  {c.pmid ? ` · PMID ${c.pmid}` : ''}
                                </div>
                                <p className="mt-0.5 leading-snug font-semibold text-[#7D6452]">
                                  {c.finding}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

