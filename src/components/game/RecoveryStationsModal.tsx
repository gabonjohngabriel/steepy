import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Heart,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { computeHotelBuffs } from '../../lib/hotelEngine';
import { playBreathCue, playCareChime, playTapSound } from '@/shared/utils/sound';
import {
  BREATHING_REWARD_BEANS,
  GRATITUDE_REWARD_BEANS,
  useSteepStore,
} from '../../store/useSteepStore';
import {
  BeanIcon,
  BreatheWindIcon,
  CalmLeafIcon,
  SleepMoonIcon,
} from '@/shared/ui/icons';
import { FIGMA_SPRING } from '@/shared/ui/MotionPrimitives';

export type RecoveryTab = 'breathe' | 'sleep_breathe' | 'jar';

interface BreathStep {
  id: string;
  label: string;
  hint: string;
  durationSec: number;
  orbScale: number;
  orbCoreHex: string;
  orbGlowHex: string;
  tone: 'inhale' | 'hold' | 'exhale' | 'rest';
}

interface BreathProtocol {
  name: string;
  shortLabel: string;
  patternText: string;
  targetCycles: number;
  cycleSeconds: number;
  accentBg: string;
  accentText: string;
  buttonBg: string;
  buttonText: string;
  scienceTitle: string;
  scienceBody: string;
  steps: readonly BreathStep[];
}

const PROTOCOLS: Record<'breathe' | 'sleep_breathe', BreathProtocol> = {
  breathe: {
    name: '60s Cyclic Sigh',
    shortLabel: 'Cyclic Sigh',
    patternText: 'Inhale 3s → Top-Up 1s → Long Exhale 6s',
    targetCycles: 6,
    cycleSeconds: 10,
    accentBg: '#EAF6EC',
    accentText: '#245130',
    buttonBg: '#6FB07B',
    buttonText: '#FFFBF0',
    scienceTitle: 'Fincham et al. (2023) & 2026 Cyclic Sighing Study:',
    scienceBody:
      'A double nasal inhale followed by a slow, extended exhale rapidly activates vagal calming and reduces acute stress in just 60 seconds.',
    steps: [
      {
        id: 'inhale_1',
        label: 'Inhale...',
        hint: 'Fill your lungs gently through your nose…',
        durationSec: 3,
        orbScale: 1.14,
        orbCoreHex: '#84C991',
        orbGlowHex: '#6FB07B',
        tone: 'inhale',
      },
      {
        id: 'inhale_2',
        label: 'Top-Up...',
        hint: 'One quick extra sip of air right at the top!',
        durationSec: 1,
        orbScale: 1.28,
        orbCoreHex: '#F9D36B',
        orbGlowHex: '#F6C453',
        tone: 'hold',
      },
      {
        id: 'exhale_long',
        label: 'Long Exhale...',
        hint: 'Sigh it out smoothly and completely through your mouth…',
        durationSec: 6,
        orbScale: 0.82,
        orbCoreHex: '#8BBAD8',
        orbGlowHex: '#6B9FC4',
        tone: 'exhale',
      },
    ],
  },
  sleep_breathe: {
    name: '4-7-8 Sleep Breath',
    shortLabel: '4-7-8 Sleep',
    patternText: 'Inhale 4s → Hold 7s → Long Exhale 8s',
    targetCycles: 4,
    cycleSeconds: 19,
    accentBg: '#E6EBFA',
    accentText: '#2F3F72',
    buttonBg: '#5B6FA8',
    buttonText: '#FFFBF0',
    scienceTitle: 'Bedtime Twilight Wind-Down:',
    scienceBody:
      'A 7-second gentle hold and 8-second exhale slows your pulse and quiets racing thoughts before sleep. All café & hotel timers pause while you breathe.',
    steps: [
      {
        id: 'sleep_inhale',
        label: 'Inhale...',
        hint: 'Breathe in softly through your nose for 4 seconds…',
        durationSec: 4,
        orbScale: 1.16,
        orbCoreHex: '#8FA5DE',
        orbGlowHex: '#6B82C4',
        tone: 'inhale',
      },
      {
        id: 'sleep_hold',
        label: 'Hold...',
        hint: 'Rest softly at the top — let your jaw and shoulders melt…',
        durationSec: 7,
        orbScale: 1.24,
        orbCoreHex: '#B19CD9',
        orbGlowHex: '#8D78BA',
        tone: 'hold',
      },
      {
        id: 'sleep_exhale',
        label: 'Long Exhale...',
        hint: 'Exhale in a long, soothing twilight stream for 8 seconds…',
        durationSec: 8,
        orbScale: 0.78,
        orbCoreHex: '#667BB8',
        orbGlowHex: '#4E629E',
        tone: 'exhale',
      },
    ],
  },
};

export interface RecoveryStationsModalProps {
  open: boolean;
  initialTab?: RecoveryTab;
  onClose: () => void;
}

export function RecoveryStationsModal({
  open,
  initialTab = 'breathe',
  onClose,
}: RecoveryStationsModalProps) {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const hotel = useSteepStore((s) => s.hotel);
  const gratitudeNotes = useSteepStore((s) => s.gratitudeNotes);
  const completeBreathingSession = useSteepStore(
    (s) => s.completeBreathingSession
  );
  const addGratitudeNote = useSteepStore((s) => s.addGratitudeNote);

  const hotelBuffs = useMemo(() => computeHotelBuffs(hotel), [hotel]);
  const spaBonusCalm = hotelBuffs.breathBonusCalm;

  const [tab, setTab] = useState<RecoveryTab>(initialTab);

  // Breathing timer state
  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(
    PROTOCOLS.breathe.steps[0].durationSec
  );
  const [cyclesDone, setCyclesDone] = useState(0);
  const [totalSecElapsed, setTotalSecElapsed] = useState(0);
  const [breathRewardMsg, setBreathRewardMsg] = useState<string | null>(null);

  // Worry & Gratitude Jar state
  const [jarKind, setJarKind] = useState<'gratitude' | 'worry'>('gratitude');
  const [jarText, setJarText] = useState('');
  const [jarFeedback, setJarFeedback] = useState<string | null>(null);

  const phaseIdxRef = useRef(phaseIdx);
  phaseIdxRef.current = phaseIdx;

  const activeBreathTab: 'breathe' | 'sleep_breathe' =
    tab === 'sleep_breathe' ? 'sleep_breathe' : 'breathe';
  const activeBreathTabRef = useRef(activeBreathTab);
  activeBreathTabRef.current = activeBreathTab;

  // Escape key dismissal
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  // Reset state cleanly on open / initialTab change
  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setRunning(false);
      const proto =
        initialTab === 'sleep_breathe'
          ? PROTOCOLS.sleep_breathe
          : PROTOCOLS.breathe;
      setPhaseIdx(0);
      setSecondsLeft(proto.steps[0].durationSec);
      setCyclesDone(0);
      setTotalSecElapsed(0);
      setBreathRewardMsg(null);
      setJarFeedback(null);
    } else {
      setRunning(false);
    }
  }, [open, initialTab]);

  // 1-second breathing timer with gentle phase chime cues
  useEffect(() => {
    if (!open || !running || tab === 'jar') return;

    const timer = window.setInterval(() => {
      const protocol = PROTOCOLS[activeBreathTabRef.current];
      setTotalSecElapsed((prev) => prev + 1);

      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        const nextPhaseIdx = (phaseIdxRef.current + 1) % protocol.steps.length;
        const nextStep = protocol.steps[nextPhaseIdx];
        setPhaseIdx(nextPhaseIdx);
        playBreathCue(soundEnabled, nextStep.tone);

        if (nextPhaseIdx === 0) {
          setCyclesDone((c) => {
            const updated = c + 1;
            if (updated >= protocol.targetCycles) {
              setRunning(false);
              const res = completeBreathingSession(
                updated,
                updated * protocol.cycleSeconds
              );
              playCareChime(soundEnabled);
              setBreathRewardMsg(
                `${updated} calm cycles complete! +${res.beansAwarded} Beans · +${res.calmDelta} Calm${
                  spaBonusCalm > 0 ? ` (includes +${spaBonusCalm} Spa bonus)` : ''
                }.`
              );
            }
            return updated;
          });
        }
        return nextStep.durationSec;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [open, running, tab, soundEnabled, completeBreathingSession, spaBonusCalm]);

  const protocol = PROTOCOLS[activeBreathTab];
  const currentStep = protocol.steps[phaseIdx] ?? protocol.steps[0];
  const isSleepTheme = tab === 'sleep_breathe';

  const handleSelectTab = (nextTab: RecoveryTab) => {
    if (nextTab === tab) return;
    playTapSound(soundEnabled);
    setRunning(false);
    setTab(nextTab);
    setBreathRewardMsg(null);
    setJarFeedback(null);
    if (nextTab === 'breathe' || nextTab === 'sleep_breathe') {
      const proto = PROTOCOLS[nextTab];
      setPhaseIdx(0);
      setSecondsLeft(proto.steps[0].durationSec);
      setCyclesDone(0);
      setTotalSecElapsed(0);
    }
  };

  const handleToggleRun = () => {
    if (!running) {
      setBreathRewardMsg(null);
      playBreathCue(soundEnabled, currentStep.tone);
      setRunning(true);
    } else {
      playTapSound(soundEnabled);
      setRunning(false);
    }
  };

  const handleResetBreath = () => {
    playTapSound(soundEnabled);
    setRunning(false);
    setPhaseIdx(0);
    setSecondsLeft(protocol.steps[0].durationSec);
    setCyclesDone(0);
    setTotalSecElapsed(0);
    setBreathRewardMsg(null);
  };

  const handleFinishEarly = () => {
    setRunning(false);
    const res = completeBreathingSession(
      Math.max(1, cyclesDone),
      Math.max(protocol.cycleSeconds, totalSecElapsed)
    );
    playCareChime(soundEnabled);
    setBreathRewardMsg(
      `Session logged! +${res.beansAwarded} Beans · +${res.calmDelta} Calm.`
    );
  };

  const handleSaveJarNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jarText.trim()) return;
    const res = addGratitudeNote(jarKind, jarText.trim());
    if (!res) return;
    playCareChime(soundEnabled);
    setJarText('');
    setJarFeedback(
      jarKind === 'gratitude'
        ? `Tucked into your Gratitude Jar! +${res.beansAwarded} Beans · +${res.calmDelta} Calm.`
        : `Set down gently in the Worry Jar — you don’t have to carry it right now. +${res.beansAwarded} Beans · +${res.calmDelta} Calm.`
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          {/* Peaceful dark-tinted backdrop that visually calms & hides HUD clutter */}
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className={`fixed inset-0 backdrop-blur-[6px] transition-colors duration-500 ${
              isSleepTheme
                ? 'bg-[#11152A]/78'
                : 'bg-[#211A16]/68'
            }`}
          />

          {/* Centered Ultra-Calm Breathing & Mind Jar Modal */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Recovery & Breathing Sanctuary"
            initial={{ opacity: 0, scale: 0.93, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={FIGMA_SPRING}
            onClick={(e) => e.stopPropagation()}
            className={`ac-panel pattern-cafe-beans relative z-10 flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden transition-colors duration-500 ${
              isSleepTheme
                ? 'bg-[#F0F3FC] shadow-[0_14px_48px_rgba(32,46,98,0.45)]'
                : 'bg-[#FFFBF0] shadow-[0_14px_44px_rgba(36,24,16,0.42)]'
            }`}
          >
            {/* Header */}
            <div className="px-5 pt-5 pb-3 sm:px-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] bg-[#FFFDF7] shadow-[0_3px_0_rgba(74,53,37,0.22)]">
                    {isSleepTheme ? (
                      <SleepMoonIcon size={26} />
                    ) : (
                      <BreatheWindIcon size={26} />
                    )}
                  </div>
                  <div>
                    <div
                      className="inline-flex items-center rounded-full border-[2.5px] border-[#4A3525] px-3.5 py-0.5 shadow-[0_2.5px_0_rgba(74,53,37,0.22)]"
                      style={{
                        backgroundColor: isSleepTheme ? '#DCE3F9' : '#DCF0E0',
                      }}
                    >
                      <h2 className="font-display text-lg font-bold tracking-tight text-[#4A3525] sm:text-xl">
                        {isSleepTheme
                          ? 'Twilight Sleep Sanctuary'
                          : 'Calm Breathing Sanctuary'}
                      </h2>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#7D6452]">
                      All café &amp; hotel timers are gently paused while you
                      rest.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onClose();
                  }}
                  aria-label="Close Recovery Sanctuary"
                  className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#D47452] text-[10px] font-extrabold text-[#FFFBF0]">
                    <X className="h-3 w-3 stroke-[3]" />
                  </span>
                  <span>Close</span>
                </button>
              </div>

              {/* 3 Scalloped Tabs */}
              <div
                role="tablist"
                aria-label="Recovery exercises"
                className="ac-scalloped-tabs mt-4 grid w-full grid-cols-3"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'breathe'}
                  onClick={() => handleSelectTab('breathe')}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-extrabold transition-all sm:text-sm ${
                    tab === 'breathe'
                      ? 'border-2 border-[#4A3525] bg-[#DCF0E0] text-[#245130] shadow-[0_2.5px_0_#4A3525]'
                      : 'text-[#7D6452] hover:text-[#4A3525]'
                  }`}
                >
                  <BreatheWindIcon size={16} className="shrink-0" />
                  <span className="truncate">60s Cyclic Sigh</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'sleep_breathe'}
                  onClick={() => handleSelectTab('sleep_breathe')}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-extrabold transition-all sm:text-sm ${
                    tab === 'sleep_breathe'
                      ? 'border-2 border-[#4A3525] bg-[#DCE3F9] text-[#2F3F72] shadow-[0_2.5px_0_#4A3525]'
                      : 'text-[#7D6452] hover:text-[#4A3525]'
                  }`}
                >
                  <SleepMoonIcon size={16} className="shrink-0" />
                  <span className="truncate">4-7-8 Sleep</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'jar'}
                  onClick={() => handleSelectTab('jar')}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-extrabold transition-all sm:text-sm ${
                    tab === 'jar'
                      ? 'border-2 border-[#4A3525] bg-[#FFF1B8] text-[#4A3525] shadow-[0_2.5px_0_#4A3525]'
                      : 'text-[#7D6452] hover:text-[#4A3525]'
                  }`}
                >
                  <Heart className="h-4 w-4 shrink-0 text-[#D47452]" />
                  <span className="truncate">Mind Jar</span>
                </button>
              </div>
            </div>

            <div className="px-5 sm:px-6">
              <hr className="ac-dashed-divider" />
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
              {tab !== 'jar' ? (
                <div className="flex flex-col items-center gap-4 text-center">
                  {/* Active Steam & Breathing Spa Hotel Bonus Pill */}
                  {spaBonusCalm > 0 && (
                    <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#4A3525] bg-[#E3F1FA] px-3.5 py-1 text-xs font-extrabold text-[#274B6B] shadow-[0_2px_0_rgba(74,53,37,0.18)]">
                      <span>♨️</span>
                      <span>
                        Steam &amp; Breathing Spa Active: +{spaBonusCalm} Bonus
                        Calm per session!
                      </span>
                    </div>
                  )}

                  {/* Luminous Expanding / Contracting Glowing Breath Orb */}
                  <div className="relative my-2 flex h-56 w-56 items-center justify-center sm:h-60 sm:w-60">
                    {/* Outer luminous atmospheric glow */}
                    <motion.div
                      animate={{
                        scale: running ? currentStep.orbScale * 1.18 : 0.96,
                        opacity: running ? [0.42, 0.72, 0.42] : 0.32,
                      }}
                      transition={{
                        scale: {
                          duration: running
                            ? Math.min(currentStep.durationSec, 2.2)
                            : 0.6,
                          ease: 'easeInOut',
                        },
                        opacity: {
                          duration: 3.2,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        },
                      }}
                      style={{
                        background: `radial-gradient(circle, ${currentStep.orbGlowHex}66 0%, ${currentStep.orbGlowHex}22 55%, transparent 75%)`,
                      }}
                      className="pointer-events-none absolute inset-0 rounded-full"
                    />

                    {/* Mid translucent breathing halo */}
                    <motion.div
                      animate={{
                        scale: running ? currentStep.orbScale : 0.92,
                        backgroundColor: `${currentStep.orbCoreHex}44`,
                        boxShadow: `0 0 42px ${currentStep.orbGlowHex}66`,
                      }}
                      transition={{
                        duration: running
                          ? Math.min(currentStep.durationSec, 1.8)
                          : 0.45,
                        ease: 'easeInOut',
                      }}
                      className="absolute inset-6 rounded-full border-[3px] border-[#4A3525]/85"
                    />

                    {/* Inner luminous orb medallion */}
                    <motion.div
                      key={running ? currentStep.id : tab}
                      initial={{ scale: 0.94 }}
                      animate={{
                        scale: running
                          ? Math.max(0.92, currentStep.orbScale * 0.9)
                          : 1,
                      }}
                      transition={{
                        duration: running
                          ? Math.min(currentStep.durationSec, 1.8)
                          : 0.35,
                        ease: 'easeInOut',
                      }}
                      style={{
                        background: `radial-gradient(circle at 35% 30%, #FFFFFF 0%, ${currentStep.orbCoreHex}55 62%, ${currentStep.orbGlowHex}88 100%)`,
                      }}
                      className="relative z-10 flex h-36 w-36 flex-col items-center justify-center rounded-full border-[3px] border-[#4A3525] px-3 shadow-[0_6px_0_rgba(74,53,37,0.28),inset_0_3px_10px_rgba(255,255,255,0.85)]"
                    >
                      <span className="font-display text-4xl font-bold text-[#4A3525] tabular-nums drop-shadow-[0_1px_0_rgba(255,255,255,0.9)]">
                        {running
                          ? `${secondsLeft}s`
                          : `${protocol.steps[0].durationSec}s`}
                      </span>
                      <span className="font-display mt-0.5 text-sm font-bold text-[#4A3525]">
                        {running ? currentStep.label : protocol.shortLabel}
                      </span>
                    </motion.div>
                  </div>

                  {/* Phase guidance & cycle pill */}
                  <div className="space-y-1.5">
                    <p className="text-sm font-extrabold text-[#4A3525]">
                      {running ? currentStep.hint : protocol.patternText}
                    </p>
                    <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border-[1.8px] border-[#4A3525]/35 bg-[#FFFDF7] px-3.5 py-1 text-xs font-bold text-[#7D6452]">
                      <span>
                        Cycles: {cyclesDone} / {protocol.targetCycles}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-[#4A3525]">
                        <BeanIcon size={14} /> +{BREATHING_REWARD_BEANS} Beans
                      </span>
                      {spaBonusCalm > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-[#245130]">
                            +{spaBonusCalm} Spa Calm
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {breathRewardMsg && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={FIGMA_SPRING}
                      className="inline-flex items-center gap-2 rounded-full border-2 border-[#4A3525] bg-[#DCF0E0] px-4 py-1.5 text-xs font-extrabold text-[#245130]"
                    >
                      <CalmLeafIcon size={16} className="shrink-0" />
                      <span>{breathRewardMsg}</span>
                    </motion.div>
                  )}

                  {/* Primary controls */}
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleToggleRun}
                      style={{
                        backgroundColor: protocol.buttonBg,
                        color: protocol.buttonText,
                      }}
                      className="ac-pill-btn flex cursor-pointer items-center gap-2 px-6 py-2.5 text-sm font-extrabold"
                    >
                      {running ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                      <span>
                        {running
                          ? 'Pause'
                          : cyclesDone > 0
                            ? 'Resume'
                            : isSleepTheme
                              ? 'Begin 4-7-8 Sleep Breath'
                              : 'Begin 60s Cyclic Sigh'}
                      </span>
                    </button>

                    {cyclesDone >= 1 && !breathRewardMsg && (
                      <button
                        type="button"
                        onClick={handleFinishEarly}
                        className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#F6C453] px-4 py-2.5 text-xs font-extrabold text-[#4A3525]"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>Complete &amp; Claim</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleResetBreath}
                      className="ac-pill-btn flex cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-4 py-2.5 text-xs font-extrabold text-[#4A3525]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset</span>
                    </button>
                  </div>

                  {/* Evidence footnote card */}
                  <div
                    style={{ backgroundColor: protocol.accentBg }}
                    className="ac-card mt-1 w-full p-3 text-left text-[11px] leading-snug font-semibold text-[#4A3525]"
                  >
                    <span
                      style={{ color: protocol.accentText }}
                      className="font-extrabold"
                    >
                      {protocol.scienceTitle}
                    </span>{' '}
                    {protocol.scienceBody}
                  </div>
                </div>
              ) : (
                /* TAB 3: WORRY & GRATITUDE JAR */
                <div className="flex flex-col gap-3.5">
                  <p className="text-xs font-semibold text-[#7D6452]">
                    Drop a 1-line brain-dump to clear mental load before
                    studying or sleeping. Every note restores Calm &amp; earns +
                    {GRATITUDE_REWARD_BEANS} Beans.
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setJarKind('gratitude');
                      }}
                      className={`ac-pill-btn cursor-pointer px-3 py-2 text-xs font-extrabold ${
                        jarKind === 'gratitude'
                          ? 'bg-[#FFF1B8] text-[#5E420E]'
                          : 'bg-[#FFFDF7] text-[#7D6452]'
                      }`}
                    >
                      ✨ Gratitude to Keep
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setJarKind('worry');
                      }}
                      className={`ac-pill-btn cursor-pointer px-3 py-2 text-xs font-extrabold ${
                        jarKind === 'worry'
                          ? 'bg-[#DCE3F9] text-[#344575]'
                          : 'bg-[#FFFDF7] text-[#7D6452]'
                      }`}
                    >
                      🍃 Worry to Release
                    </button>
                  </div>

                  <form onSubmit={handleSaveJarNote} className="space-y-2.5">
                    <input
                      type="text"
                      maxLength={160}
                      value={jarText}
                      onChange={(e) => setJarText(e.target.value)}
                      placeholder={
                        jarKind === 'gratitude'
                          ? 'One small good thing from today…'
                          : 'Write a heavy thought to set down before bed or study…'
                      }
                      className="w-full rounded-2xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3.5 py-2.5 text-sm font-semibold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:ring-2 focus:ring-[#F6C453] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!jarText.trim()}
                      className="ac-pill-btn inline-flex w-full cursor-pointer items-center justify-center gap-1.5 bg-[#F6C453] py-2.5 text-xs font-extrabold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <BeanIcon size={15} />
                      <span>
                        {jarKind === 'gratitude'
                          ? `Drop into Gratitude Jar (+${GRATITUDE_REWARD_BEANS} Beans)`
                          : `Release into Worry Jar (+${GRATITUDE_REWARD_BEANS} Beans)`}
                      </span>
                    </button>
                  </form>

                  {jarFeedback && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={FIGMA_SPRING}
                      className="rounded-2xl border-2 border-[#4A3525] bg-[#DCF0E0] px-3.5 py-2 text-xs font-extrabold text-[#245130]"
                    >
                      {jarFeedback}
                    </motion.div>
                  )}

                  <div className="ac-card bg-[#FFFDF7] p-3.5">
                    <div className="flex items-center justify-between text-xs font-extrabold text-[#4A3525]">
                      <span>🫙 Inside Your Glass Jar</span>
                      <span className="text-[#7D6452]">
                        {gratitudeNotes.length} saved
                      </span>
                    </div>

                    {gratitudeNotes.length === 0 ? (
                      <p className="mt-3 text-center text-xs font-semibold text-[#7D6452]">
                        Your jar is waiting for its first folded paper star.
                      </p>
                    ) : (
                      <ul className="mt-2.5 max-h-52 space-y-2 overflow-y-auto pr-1">
                        {gratitudeNotes.slice(0, 8).map((n) => (
                          <li
                            key={n.id}
                            className="flex items-start gap-2 rounded-xl border border-[#4A3525]/20 bg-[#FFFBF0] px-3 py-2 text-xs"
                          >
                            <span className="mt-0.5 shrink-0">
                              {n.kind === 'gratitude' ? '✨' : '🍃'}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-[#4A3525]">
                                {n.text}
                              </p>
                              <span className="text-[10px] font-semibold text-[#7D6452]">
                                {n.kind === 'gratitude'
                                  ? 'Gratitude'
                                  : 'Released Worry'}{' '}
                                · {new Date(n.timestamp).toLocaleDateString()}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
