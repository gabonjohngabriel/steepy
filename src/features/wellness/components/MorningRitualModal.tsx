import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, ChevronUp, HeartPulse, Sparkles } from 'lucide-react';
import { DEFAULT_RECOVERY_MILESTONE_LABELS } from '@/features/clinical/engine';
import { playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';
import type  { TaskOrder } from '../types';
import type   { MedicationLog, RecoveryComfortLevel, RecoveryDifficultyTag } from '@/features/clinical/types';
import type  { DailySleepHoursBucket } from '../types';
import type  { SleepQuality } from '../types';
import type  { StudyNote } from '@/features/study';
import { BeanIcon, SleepMoonIcon } from '@/shared/ui/icons';
import { AcDialogueBox } from '@/shared/ui/primitives';

export interface MorningRitualPayload {
  sleepHoursBucket: DailySleepHoursBucket;
  sleepQuality: SleepQuality;
  focusTaskIds: string[];
  customFocusItems: string[];
  justRestToday: boolean;
  morningVital?: { systolic?: number; diastolic?: number } | null;
  takenMedIds?: string[];
  recoveryCheckIn?: {
    comfortLevel: RecoveryComfortLevel;
    doneMilestoneIndices: number[];
    difficultyNote: string;
    difficultyTags: RecoveryDifficultyTag[];
  };
}

export interface MorningRitualModalProps {
  open: boolean;
  playerName: string;
  openScheduleTasks: readonly TaskOrder[];
  studyNotes: readonly StudyNote[];
  estimatedHotelBonus: { rested: number; okay: number; tired: number };
  todayMorningMeds?: readonly MedicationLog[];
  onComplete: (payload: MorningRitualPayload) => void;
}

const SLEEP_HOURS_OPTIONS: readonly {
  id: DailySleepHoursBucket;
  label: string;
}[] = [
  { id: '<5h', label: '< 5 hrs' },
  { id: '5-6h', label: '5–6 hrs' },
  { id: '7-8h', label: '7–8 hrs' },
  { id: '8h+', label: '8+ hrs' },
];

const SLEEP_QUALITY_OPTIONS: readonly {
  id: SleepQuality;
  label: string;
  tone: string;
}[] = [
  { id: 'rested', label: 'Rested', tone: '#D5EEDB' },
  { id: 'okay', label: 'Okay', tone: '#FFF1B8' },
  { id: 'tired', label: 'Tired', tone: '#FBD9CE' },
];

function OwlPortrait() {
  return (
    <svg
      width={56}
      height={56}
      viewBox="0 0 56 56"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="28" cy="28" r="25.5" fill="#F7EFE0" stroke="#4A3525" strokeWidth="2.8" />
      <path d="M13 20L11 10L21 15Z" fill="#A97B55" stroke="#4A3525" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M43 20L45 10L35 15Z" fill="#A97B55" stroke="#4A3525" strokeWidth="2.4" strokeLinejoin="round" />
      <ellipse cx="28" cy="29" rx="14.5" ry="12.5" fill="#B88961" stroke="#4A3525" strokeWidth="2.5" />
      <circle cx="22.5" cy="27.5" r="5.5" fill="#FFFBF0" stroke="#4A3525" strokeWidth="2" />
      <circle cx="33.5" cy="27.5" r="5.5" fill="#FFFBF0" stroke="#4A3525" strokeWidth="2" />
      <circle cx="22.5" cy="27.5" r="2.2" fill="#4A3525" />
      <circle cx="33.5" cy="27.5" r="2.2" fill="#4A3525" />
      <path d="M25.5 31L28 34.5L30.5 31Z" fill="#F6C453" stroke="#4A3525" strokeWidth="1.8" strokeLinejoin="round" />
      <path
        d="M16 42.5C19.5 39.5 36.5 39.5 40 42.5C37.5 47.5 33 50.5 28 50.5C23 50.5 18.5 47.5 16 42.5Z"
        fill="#6FB07B"
        stroke="#4A3525"
        strokeWidth="2.4"
      />
    </svg>
  );
}

const RECOVERY_DIFFICULTY_TAGS: readonly {
  id: RecoveryDifficultyTag;
  label: string;
}[] = [
  { id: 'fatigue', label: 'Fatigue' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'brain_fog', label: 'Brain fog' },
  { id: 'mobility', label: 'Mobility' },
  { id: 'stress', label: 'Stress' },
  { id: 'pain', label: 'Pain' },
];

export function MorningRitualModal({
  open,
  playerName,
  openScheduleTasks: _openScheduleTasks,
  studyNotes: _studyNotes,
  estimatedHotelBonus,
  todayMorningMeds = [],
  onComplete,
}: MorningRitualModalProps) {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const [step, setStep] = useState<1 | 2>(1);
  const [hoursBucket, setHoursBucket] = useState<DailySleepHoursBucket>('7-8h');
  const [quality, setQuality] = useState<SleepQuality>('rested');
  const [justRestToday, setJustRestToday] = useState(false);
  const [healthExpanded, setHealthExpanded] = useState(false);
  const [amSystolic, setAmSystolic] = useState('');
  const [amDiastolic, setAmDiastolic] = useState('');
  const [takenMedIds, setTakenMedIds] = useState<string[]>([]);
  const [doneMilestoneIndices, setDoneMilestoneIndices] = useState<number[]>([]);
  const [difficultyNote, setDifficultyNote] = useState('');
  const [difficultyTags, setDifficultyTags] = useState<RecoveryDifficultyTag[]>([]);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setHoursBucket('7-8h');
    setQuality('rested');
    setJustRestToday(false);
    setHealthExpanded(false);
    setAmSystolic('');
    setAmDiastolic('');
    setTakenMedIds([]);
    setDoneMilestoneIndices([]);
    setDifficultyNote('');
    setDifficultyTags([]);
  }, [open]);

  const isLowSleep =
    hoursBucket === '<5h' || hoursBucket === '5-6h' || quality === 'tired';
  const hotelBonusPreview = estimatedHotelBonus[quality];

  const toggleMilestoneIdx = (idx: number) => {
    playTapSound(soundEnabled);
    setDoneMilestoneIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const toggleDiffTag = (tag: RecoveryDifficultyTag) => {
    playTapSound(soundEnabled);
    setDifficultyTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleToggleMorningMed = (medId: string) => {
    playTapSound(soundEnabled);
    setTakenMedIds((prev) =>
      prev.includes(medId)
        ? prev.filter((id) => id !== medId)
        : [...prev, medId]
    );
  };

  const handleFinish = () => {
    playTapSound(soundEnabled);
    const parsedSys = amSystolic.trim() ? Number(amSystolic) : undefined;
    const parsedDia = amDiastolic.trim() ? Number(amDiastolic) : undefined;
    const hasValidSys =
      parsedSys !== undefined && Number.isFinite(parsedSys) && parsedSys > 0;
    const hasValidDia =
      parsedDia !== undefined && Number.isFinite(parsedDia) && parsedDia > 0;
    const morningVital =
      hasValidSys || hasValidDia
        ? {
            ...(hasValidSys ? { systolic: parsedSys } : {}),
            ...(hasValidDia ? { diastolic: parsedDia } : {}),
          }
        : null;
    const comfortLevel: RecoveryComfortLevel =
      quality === 'rested'
        ? 'rested'
        : quality === 'tired'
          ? 'low_energy'
          : 'steady';

    onComplete({
      sleepHoursBucket: hoursBucket,
      sleepQuality: quality,
      focusTaskIds: [],
      customFocusItems: [],
      justRestToday,
      ...(morningVital ? { morningVital } : {}),
      ...(takenMedIds.length > 0 ? { takenMedIds } : {}),
      recoveryCheckIn: {
        comfortLevel,
        doneMilestoneIndices,
        difficultyNote,
        difficultyTags,
      },
    });
  };

  const displayName = playerName.trim() || 'Traveler';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="morning-ritual-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6 [@media(max-height:480px)]:items-start [@media(max-height:480px)]:p-2"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#3B291C]/42 backdrop-blur-[2px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Good Morning Check-In Ritual"
            initial={{ opacity: 0, y: 28, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            className="relative z-10 w-full max-w-2xl"
          >
            {/* Step indicator pill */}
            <div className="mb-3 flex justify-center">
              <div className="cafe-pill inline-flex items-center gap-2 px-4 py-1 text-xs font-extrabold text-[#4A3525]">
                <SleepMoonIcon size={16} />
                <span>Morning Ritual · Step {step} of 2</span>
              </div>
            </div>

            {step === 1 ? (
              <AcDialogueBox
                speaker="Owl Herbalist"
                portrait={<OwlPortrait />}
                footer={
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3525] bg-[#FFF5E1] px-3 py-1 text-xs font-extrabold text-[#4A3525]">
                      <BeanIcon size={16} />
                      <span>
                        Morning Hotel Bonus: +{hotelBonusPreview} Beans
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setStep(2);
                      }}
                      className="ac-pill-btn cursor-pointer bg-[#F6C453] px-5 py-2 text-sm font-bold text-[#4A3525] hover:bg-[#FAD06C]"
                    >
                      Next: Today&apos;s Plan →
                    </button>
                  </div>
                }
              >
                <p className="font-display text-lg font-bold text-[#4A3525]">
                  Good morning, {displayName}! Did you get enough sleep?
                </p>

                {/* Sleep hours selector */}
                <div className="mt-3">
                  <p className="text-xs font-extrabold tracking-wide text-[#7D6452] uppercase">
                    Hours slept last night
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {SLEEP_HOURS_OPTIONS.map((opt) => {
                      const active = hoursBucket === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playTapSound(soundEnabled);
                            setHoursBucket(opt.id);
                          }}
                          className={`ac-pill-btn cursor-pointer px-3 py-2 text-xs font-extrabold ${
                            active
                              ? 'bg-[#F6C453] text-[#4A3525]'
                              : 'bg-[#FFFDF7] text-[#7D6452] hover:bg-[#FFF1B8]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sleep quality selector */}
                <div className="mt-3.5">
                  <p className="text-xs font-extrabold tracking-wide text-[#7D6452] uppercase">
                    How do you feel right now?
                  </p>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {SLEEP_QUALITY_OPTIONS.map((opt) => {
                      const active = quality === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playTapSound(soundEnabled);
                            setQuality(opt.id);
                          }}
                          style={{
                            backgroundColor: active ? opt.tone : '#FFFDF7',
                          }}
                          className={`ac-pill-btn cursor-pointer px-3 py-2 text-xs font-extrabold text-[#4A3525] ${
                            active ? 'ring-2 ring-[#4A3525]' : 'opacity-85 hover:opacity-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Empathetic zero-guilt guidance */}
                <div className="mt-3.5 rounded-2xl border-2 border-dashed border-[#4A3525]/25 bg-[#FFFDF7] px-3.5 py-2.5 text-xs font-semibold text-[#7D6452]">
                  {isLowSleep ? (
                    <span>
                      <strong className="text-[#4A3525]">
                        No worries at all —
                      </strong>{' '}
                      let&apos;s keep today gentle (max 2 focus goals) and start
                      with Relax Mode!
                    </span>
                  ) : (
                    <span>
                      <strong className="text-[#4E8B5A]">
                        Lovely rest!
                      </strong>{' '}
                      Your upstairs Hotel regulars woke up refreshed and left a
                      warm checkout bonus for you.
                    </span>
                  )}
                </div>

                {/* Lightweight Optional Morning Health Check (+15 Beans) */}
                <div className="mt-3 rounded-2xl border-2 border-[#4A3525]/25 bg-[#F4FBF5] px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound(soundEnabled);
                      setHealthExpanded((prev) => !prev);
                    }}
                    aria-expanded={healthExpanded}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-extrabold text-[#245130]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <HeartPulse className="h-3.5 w-3.5 shrink-0 text-[#3F8A52]" />
                      <span>Optional Morning Health Check (+15 Beans)</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#4A7A56]">
                      <span>{healthExpanded ? 'Hide' : 'Quick Log'}</span>
                      {healthExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>

                  {healthExpanded && (
                    <div className="mt-2.5 space-y-2.5 border-t border-[#4A3525]/15 pt-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[11px] font-extrabold text-[#4A3525]">
                          AM Systolic (mm Hg)
                          <input
                            type="number"
                            min={60}
                            max={260}
                            value={amSystolic}
                            onChange={(e) => setAmSystolic(e.target.value)}
                            placeholder="122"
                            className="mt-1 w-full rounded-xl border-2 border-[#4A3525]/30 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/60 focus:border-[#4A3525] focus:outline-none"
                          />
                        </label>
                        <label className="text-[11px] font-extrabold text-[#4A3525]">
                          AM Diastolic (mm Hg)
                          <input
                            type="number"
                            min={30}
                            max={160}
                            value={amDiastolic}
                            onChange={(e) => setAmDiastolic(e.target.value)}
                            placeholder="78"
                            className="mt-1 w-full rounded-xl border-2 border-[#4A3525]/30 bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/60 focus:border-[#4A3525] focus:outline-none"
                          />
                        </label>
                      </div>

                      {todayMorningMeds.length > 0 && (
                        <div>
                          <p className="text-[10.5px] font-extrabold tracking-wide text-[#4A3525] uppercase">
                            Morning Medications
                          </p>
                          <div className="mt-1.5 space-y-1">
                            {todayMorningMeds.map((med) => {
                              const checked = takenMedIds.includes(med.id);
                              return (
                                <button
                                  key={med.id}
                                  type="button"
                                  onClick={() => handleToggleMorningMed(med.id)}
                                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#4A3525]/25 bg-[#FFFDF7] px-2.5 py-1.5 text-left text-xs font-bold text-[#4A3525] hover:border-[#4A3525]/50"
                                >
                                  <span className="inline-flex items-center gap-2">
                                    <span
                                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${
                                        checked
                                          ? 'border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0]'
                                          : 'border-[#4A3525]/45 bg-[#FFFBF0]'
                                      }`}
                                    >
                                      {checked && (
                                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                                      )}
                                    </span>
                                    <span>
                                      {med.name}
                                      {med.dose ? ` (${med.dose})` : ''}
                                    </span>
                                  </span>
                                  <span className="text-[10px] font-bold text-[#7D6452] tabular-nums">
                                    {med.scheduledTime}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <p className="text-[10.5px] font-semibold text-[#4A7A56]">
                        100% optional — logs honestly with zero penalty, earning
                        +15 Beans &amp; +6 Calm per reading.
                      </p>
                    </div>
                  )}
                </div>
              </AcDialogueBox>
            ) : (
              <AcDialogueBox
                speaker="Owl Herbalist"
                portrait={<OwlPortrait />}
                footer={
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setStep(1);
                      }}
                      className="ac-pill-btn cursor-pointer bg-[#FFFDF7] px-4 py-2 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
                    >
                      ← Back
                    </button>

                    <button
                      type="button"
                      onClick={handleFinish}
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#6FB07B] px-6 py-2.5 text-sm font-bold text-[#FFFBF0] hover:bg-[#7BC088]"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Open Steepy!</span>
                    </button>
                  </div>
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-lg font-bold text-[#4A3525]">
                    Morning Recovery Check-In
                  </p>
                  <span className="rounded-full border-2 border-[#4A3525]/30 bg-[#E8F6EA] px-2.5 py-0.5 text-[11px] font-extrabold text-[#245130]">
                    Syncs to Health Hub
                  </span>
                </div>

                <p className="mt-1 text-xs font-semibold text-[#7D6452]">
                  Mark any small milestones you&apos;re aiming for or have done,
                  and note what still feels difficult today.
                </p>

                {/* Small Milestones */}
                <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                  {DEFAULT_RECOVERY_MILESTONE_LABELS.map((label, idx) => {
                    const checked = doneMilestoneIndices.includes(idx);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleMilestoneIdx(idx)}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition-colors ${
                          checked
                            ? 'border-[#6FB07B] bg-[#E8F6EA] text-[#245130]'
                            : 'border-[#4A3525]/25 bg-[#FFFDF7] text-[#4A3525] hover:border-[#4A3525]'
                        }`}
                      >
                        <span
                          className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border-2 ${
                            checked
                              ? 'border-[#2E7D46] bg-[#6FB07B] text-white'
                              : 'border-[#4A3525]/45 bg-[#FFFBF0]'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* What still feels difficult */}
                <div className="mt-3">
                  <p className="text-[10.5px] font-black tracking-wide text-[#7D6452] uppercase">
                    What still feels difficult today?
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {RECOVERY_DIFFICULTY_TAGS.map((tag) => {
                      const active = difficultyTags.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => toggleDiffTag(tag.id)}
                          className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                            active
                              ? 'border-[#4A3525] bg-[#FBE4D8] text-[#7D3A22]'
                              : 'border-[#4A3525]/25 bg-[#FFFDF7] text-[#7D6452]'
                          }`}
                        >
                          {tag.label}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={difficultyNote}
                    onChange={(e) => setDifficultyNote(e.target.value)}
                    placeholder="Optional note (e.g., low energy in the morning, stiff joints, anxious about tomorrow's quiz)..."
                    className="mt-2 w-full resize-none rounded-2xl border-2 border-[#4A3525]/30 bg-[#FFFDF7] px-3 py-2 text-xs font-semibold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:border-[#4A3525] focus:outline-none"
                  />
                </div>
              </AcDialogueBox>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
