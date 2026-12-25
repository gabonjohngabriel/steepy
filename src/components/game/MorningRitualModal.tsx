import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus, Sparkles, X } from 'lucide-react';
import { playTapSound } from '../../lib/sound';
import { TASK_TYPE_LABEL, friendlyDue } from '../../lib/taskOrders';
import { useSteepStore } from '../../store/useSteepStore';
import type { TaskOrder } from '../../types/brew';
import type { DailySleepHoursBucket } from '../../types/quiz';
import type { SleepQuality, StudyNote } from '../../types/wellness';
import { BeanIcon, CalmLeafIcon, NotesBookIcon, SleepMoonIcon } from './CafeIcons';
import { AcDialogueBox } from './UiPrimitives';

export interface MorningRitualPayload {
  sleepHoursBucket: DailySleepHoursBucket;
  sleepQuality: SleepQuality;
  focusTaskIds: string[];
  customFocusItems: string[];
  justRestToday: boolean;
}

export interface MorningRitualModalProps {
  open: boolean;
  playerName: string;
  openScheduleTasks: readonly TaskOrder[];
  studyNotes: readonly StudyNote[];
  estimatedHotelBonus: { rested: number; okay: number; tired: number };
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

export function MorningRitualModal({
  open,
  playerName,
  openScheduleTasks,
  studyNotes,
  estimatedHotelBonus,
  onComplete,
}: MorningRitualModalProps) {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const [step, setStep] = useState<1 | 2>(1);
  const [hoursBucket, setHoursBucket] = useState<DailySleepHoursBucket>('7-8h');
  const [quality, setQuality] = useState<SleepQuality>('rested');
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [customItems, setCustomItems] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState('');
  const [justRestToday, setJustRestToday] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setHoursBucket('7-8h');
    setQuality('rested');
    setSelectedTaskIds([]);
    setCustomItems([]);
    setCustomInput('');
    setJustRestToday(false);
  }, [open]);

  const isLowSleep =
    hoursBucket === '<5h' || hoursBucket === '5-6h' || quality === 'tired';
  const maxFocusCap = isLowSleep ? 2 : 3;
  const totalSelected = selectedTaskIds.length + customItems.length;
  const hotelBonusPreview = estimatedHotelBonus[quality];

  const toggleTask = (eventId: string) => {
    playTapSound(soundEnabled);
    setJustRestToday(false);
    setSelectedTaskIds((prev) => {
      if (prev.includes(eventId)) {
        return prev.filter((id) => id !== eventId);
      }
      if (prev.length + customItems.length >= maxFocusCap) {
        return prev;
      }
      return [...prev, eventId];
    });
  };

  const handleAddCustom = () => {
    const trimmed = customInput.trim();
    if (!trimmed || totalSelected >= maxFocusCap) return;
    playTapSound(soundEnabled);
    setJustRestToday(false);
    setCustomItems((prev) => [...prev, trimmed]);
    setCustomInput('');
  };

  const handleRemoveCustom = (idx: number) => {
    playTapSound(soundEnabled);
    setCustomItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleToggleJustRest = () => {
    playTapSound(soundEnabled);
    setJustRestToday((prev) => {
      const next = !prev;
      if (next) {
        setSelectedTaskIds([]);
        setCustomItems([]);
      }
      return next;
    });
  };

  const handleFinish = () => {
    playTapSound(soundEnabled);
    onComplete({
      sleepHoursBucket: hoursBucket,
      sleepQuality: quality,
      focusTaskIds: justRestToday ? [] : selectedTaskIds,
      customFocusItems: justRestToday ? [] : customItems,
      justRestToday,
    });
  };

  const displayName = playerName.trim() || 'Traveler';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6">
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
                    What should we gently focus on today?
                  </p>
                  <span className="rounded-full border-2 border-[#4A3525]/30 bg-[#FFF1B8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#4A3525] tabular-nums">
                    {justRestToday
                      ? 'Rest Day'
                      : `${totalSelected} / ${maxFocusCap} max`}
                  </span>
                </div>

                {/* Just Rest Today option */}
                <button
                  type="button"
                  onClick={handleToggleJustRest}
                  className={`mt-3 flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 border-[#4A3525] px-3.5 py-2.5 text-left text-xs font-extrabold transition ${
                    justRestToday
                      ? 'bg-[#D5EEDB] text-[#285433] shadow-[0_3px_0_#4A3525]'
                      : 'bg-[#FFFDF7] text-[#4A3525] hover:bg-[#EAF4EC]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <CalmLeafIcon size={18} />
                    <span>Just Rest Today (Burnout Recovery)</span>
                  </span>
                  {justRestToday && <Check className="h-4 w-4 shrink-0" />}
                </button>

                {/* Schedule tasks picker */}
                {openScheduleTasks.length > 0 && (
                  <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {openScheduleTasks.slice(0, 6).map((task) => {
                      const picked = selectedTaskIds.includes(task.eventId);
                      const capReached =
                        !picked && totalSelected >= maxFocusCap;
                      return (
                        <button
                          key={task.eventId}
                          type="button"
                          disabled={capReached}
                          onClick={() => toggleTask(task.eventId)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                            picked
                              ? 'border-[#4A3525] bg-[#FFF1B8] text-[#4A3525]'
                              : 'border-[#4A3525]/25 bg-[#FFFDF7] text-[#4A3525] hover:border-[#4A3525]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-extrabold">
                              {task.title}
                            </p>
                            <p className="text-[11px] font-semibold text-[#7D6452]">
                              {TASK_TYPE_LABEL[task.type]} ·{' '}
                              {friendlyDue(task.due, new Date())}
                            </p>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[#4A3525] ${
                              picked ? 'bg-[#6FB07B] text-[#FFFBF0]' : 'bg-[#FFFBF0]'
                            }`}
                          >
                            {picked && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Quick inline custom task input */}
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={customInput}
                    disabled={totalSelected >= maxFocusCap}
                    onChange={(e) => setCustomInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustom();
                      }
                    }}
                    placeholder={
                      totalSelected >= maxFocusCap
                        ? `Gentle cap of ${maxFocusCap} reached`
                        : 'Add a small custom goal for today...'
                    }
                    className="flex-1 rounded-full border-2 border-[#4A3525]/40 bg-[#FFFDF7] px-3.5 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/70 focus:border-[#4A3525] focus:outline-none disabled:opacity-55"
                  />
                  <button
                    type="button"
                    disabled={
                      !customInput.trim() || totalSelected >= maxFocusCap
                    }
                    onClick={handleAddCustom}
                    className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFF1B8] px-3.5 py-1.5 text-xs font-bold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {/* Custom item chips */}
                {customItems.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {customItems.map((item, idx) => (
                      <span
                        key={`${item}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] px-2.5 py-0.5 text-xs font-extrabold text-[#4A3525]"
                      >
                        <span>{item}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveCustom(idx)}
                          aria-label={`Remove ${item}`}
                          className="cursor-pointer rounded-full p-0.5 hover:bg-[#4A3525]/10"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {studyNotes.length > 0 && (
                  <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#7D6452]">
                    <NotesBookIcon size={14} />
                    <span>
                      {studyNotes.length} study note
                      {studyNotes.length === 1 ? '' : 's'} ready for gentle
                      café &amp; hotel recall.
                    </span>
                  </p>
                )}
              </AcDialogueBox>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
