import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  Check,
  Gift,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';
import type { DailySleepHoursBucket } from '../../types/quiz';
import type { SleepQuality, WellnessMilestoneId } from '../../types/wellness';
import {
  computeHotelBuffs,
  computeMorningHotelBonus,
} from '../../lib/hotelEngine';
import {
  SLEEP_CHECKIN_BEANS,
  SLEEP_CHECKIN_CALM_DELTA,
  evaluateMilestones,
  formatMinutesToHoursMins,
  isEveningWindDown,
  isWithinBedtime,
  minutesUntilWake,
} from '../../lib/sleepEngine';
import { playCareChime, playOrderDelight, playTapSound } from '@/shared/utils/sound';
import { getLocalDateKey, useSteepStore } from '../../store/useSteepStore';
import {
  BeanIcon,
  BreatheWindIcon,
  CalmLeafIcon,
  DrinkCupSvg,
  NotesBookIcon,
  SleepMoonIcon,
  StarBadgeIcon,
  StopwatchIcon,
} from '@/shared/ui/icons';
import { UI_ASSETS } from '@/shared/ui/UiAssetImg';
import { AcModalShell, MilestoneBadgeCard } from '@/shared/ui/primitives';

export interface SleepWellnessModalProps {
  open: boolean;
  initialTab?: 'sleep' | 'milestones';
  onClose: () => void;
  onOpenSleepBreathing: () => void;
}

type MilestoneFilter = 'all' | 'wellness' | 'hotel';

const SLEEP_QUALITY_OPTIONS: readonly {
  id: SleepQuality;
  label: string;
  emoji: string;
  bg: string;
  hint: string;
}[] = [
  {
    id: 'rested',
    label: 'Rested',
    emoji: '☀️',
    bg: '#DCF0E0',
    hint: `+${SLEEP_CHECKIN_CALM_DELTA.rested} Calm`,
  },
  {
    id: 'okay',
    label: 'Okay',
    emoji: '🌤️',
    bg: '#FFF1B8',
    hint: `+${SLEEP_CHECKIN_CALM_DELTA.okay} Calm`,
  },
  {
    id: 'tired',
    label: 'Tired',
    emoji: '🌙',
    bg: '#DCE3F9',
    hint: `+${SLEEP_CHECKIN_CALM_DELTA.tired} Calm`,
  },
];

const HOURS_BUCKET_NUM: Record<DailySleepHoursBucket, number> = {
  '<5h': 4.5,
  '5-6h': 5.5,
  '7-8h': 7.5,
  '8h+': 8.5,
};

const MILESTONE_VISUALS: Record<
  WellnessMilestoneId,
  { icon: ReactNode; accentHex: string }
> = {
  first_shift: {
    icon: <StopwatchIcon size={30} />,
    accentHex: '#F6C453',
  },
  calm_breather: {
    icon: <BreatheWindIcon size={30} />,
    accentHex: '#6FB07B',
  },
  note_reader: {
    icon: <NotesBookIcon size={30} />,
    accentHex: '#D47452',
  },
  bedtime_keeper: {
    icon: <SleepMoonIcon size={30} />,
    accentHex: '#5B6FA8',
  },
  morning_check: {
    icon: <CalmLeafIcon size={30} />,
    accentHex: '#6FB07B',
  },
  relax_ritual: {
    icon: <DrinkCupSvg base="lavender" size={32} />,
    accentHex: '#8E75B0',
  },
  decor_cozy: {
    icon: <StarBadgeIcon size={30} />,
    accentHex: '#E0913F',
  },
  steady_barista: {
    icon: <BeanIcon size={28} />,
    accentHex: '#C87B3C',
  },
  innkeeper_first_floor: {
    icon: <Building2 className="h-7 w-7 text-[#D47452]" />,
    accentHex: '#D47452',
  },
  room_service_scholar: {
    icon: <NotesBookIcon size={30} />,
    accentHex: '#6FB07B',
  },
  sanctuary_architect: {
    icon: <BreatheWindIcon size={30} />,
    accentHex: '#5B8FB9',
  },
  five_star_inn: {
    icon: <StarBadgeIcon size={32} />,
    accentHex: '#F6C453',
  },
};

function toTimeInputValue(hour: number, minute: number): string {
  const hh = String(Math.max(0, Math.min(23, Math.floor(hour)))).padStart(
    2,
    '0'
  );
  const mm = String(Math.max(0, Math.min(59, Math.floor(minute)))).padStart(
    2,
    '0'
  );
  return `${hh}:${mm}`;
}

function parseTimeInput(value: string): { hour: number; minute: number } | null {
  const parts = value.split(':');
  if (parts.length !== 2) return null;
  const hour = Number(parts[0]);
  const minute = Number(parts[1]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  return {
    hour: Math.max(0, Math.min(23, Math.floor(hour))),
    minute: Math.max(0, Math.min(59, Math.floor(minute))),
  };
}

export function SleepWellnessModal({
  open,
  initialTab = 'sleep',
  onClose,
  onOpenSleepBreathing,
}: SleepWellnessModalProps) {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const sleepSettings = useSteepStore((s) => s.sleepSettings);
  const sleepCheckIns = useSteepStore((s) => s.sleepCheckIns);
  const simulateBedtimeLock = useSteepStore((s) => s.simulateBedtimeLock);
  const updateSleepSettings = useSteepStore((s) => s.updateSleepSettings);
  const logSleepCheckIn = useSteepStore((s) => s.logSleepCheckIn);
  const hotel = useSteepStore((s) => s.hotel);
  const dailyPlan = useSteepStore((s) => s.dailyPlan);

  // Milestone snapshot fields (v5 includes Steepy Hotel!)
  const shiftsCompleted = useSteepStore((s) => s.shiftsCompleted);
  const relaxShiftsCompleted = useSteepStore((s) => s.relaxShiftsCompleted);
  const totalBreathsCompleted = useSteepStore((s) => s.totalBreathsCompleted);
  const totalNotesRead = useSteepStore((s) => s.totalNotesRead);
  const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
  const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
  const claimedMilestones = useSteepStore((s) => s.claimedMilestones);
  const claimMilestone = useSteepStore((s) => s.claimMilestone);

  const [tab, setTab] = useState<'sleep' | 'milestones'>(initialTab);
  const [milestoneFilter, setMilestoneFilter] =
    useState<MilestoneFilter>('all');
  const [decafChecked, setDecafChecked] = useState(false);
  const [screensChecked, setScreensChecked] = useState(false);
  const [sleepToast, setSleepToast] = useState<string | null>(null);
  const [claimToast, setClaimToast] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSleepToast(null);
      setClaimToast(null);
    }
  }, [open, initialTab]);

  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const todayEntry = useMemo(
    () => sleepCheckIns.find((entry) => entry.dateKey === todayKey) ?? null,
    [sleepCheckIns, todayKey]
  );

  const inBedtime = isWithinBedtime(now, sleepSettings, simulateBedtimeLock);
  const inWindDown = isEveningWindDown(now, sleepSettings);
  const untilWakeText = formatMinutesToHoursMins(
    minutesUntilWake(now, sleepSettings)
  );

  const recent7Days = useMemo(() => {
    const byDate = new Map(sleepCheckIns.map((c) => [c.dateKey, c]));
    const days: {
      dateKey: string;
      dayLabel: string;
      quality: SleepQuality | null;
      hoursBucket?: DailySleepHoursBucket;
    }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = getLocalDateKey(d);
      const entry = byDate.get(key);
      days.push({
        dateKey: key,
        dayLabel: d.toLocaleDateString(undefined, { weekday: 'short' }),
        quality: entry ? entry.quality : null,
        hoursBucket: entry?.hoursBucket,
      });
    }
    return days;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleepCheckIns, todayKey]);

  const hotelBuffs = useMemo(() => computeHotelBuffs(hotel), [hotel]);
  const estimatedMorningBonus = useMemo(
    () =>
      computeMorningHotelBonus(
        hotel,
        todayEntry?.quality ?? 'rested',
        sleepSettings.curfewEnabled
      ),
    [hotel, todayEntry?.quality, sleepSettings.curfewEnabled]
  );

  // Encouraging non-punitive 7-day pattern insight
  const rhythmInsight = useMemo(() => {
    const logged = recent7Days.filter((d) => d.quality !== null);
    if (logged.length === 0) {
      return 'Log your first gentle sleep check-in below — every rested or tired morning helps Steepy pace your day kindly.';
    }
    const restedCount = logged.filter((d) => d.quality === 'rested').length;
    const withHours = logged.filter((d) => d.hoursBucket);
    const avgHoursText =
      withHours.length > 0
        ? ` (~${(
            withHours.reduce(
              (acc, d) =>
                acc +
                (d.hoursBucket ? HOURS_BUCKET_NUM[d.hoursBucket] : 7),
              0
            ) / withHours.length
          ).toFixed(1)}h avg)`
        : '';

    if (restedCount >= 4) {
      return `Wonderful rhythm! You logged ${logged.length}/7 days${avgHoursText} with ${restedCount} rested mornings — your Bedtime Curfew adds +6 bonus Beans each morning.`;
    }
    if (sleepSettings.curfewEnabled) {
      return `You checked in ${logged.length}/7 days${avgHoursText}. Bedtime Curfew is active to protect tonight’s rest and earn +${estimatedMorningBonus} Morning Hotel Beans!`;
    }
    return `You checked in ${logged.length}/7 days${avgHoursText}. Turning on Bedtime Curfew gently protects your wind-down and boosts tomorrow’s Morning Hotel Bonus.`;
  }, [recent7Days, sleepSettings.curfewEnabled, estimatedMorningBonus]);

  const hasStudyAndSpa = useMemo(() => {
    const hasStudy = hotel.rooms.some((r) => r.type === 'study_lounge');
    const hasSpa = hotel.rooms.some((r) => r.type === 'breathing_spa');
    return hasStudy && hasSpa;
  }, [hotel.rooms]);

  const milestones = useMemo(
    () =>
      evaluateMilestones({
        shiftsCompleted,
        relaxShiftsCompleted,
        breathsCompleted: totalBreathsCompleted,
        notesRead: totalNotesRead,
        sleepCheckInsCount: sleepCheckIns.length,
        bedtimeCurfewEnabled: sleepSettings.curfewEnabled,
        decorPlacedCount: placedGridDecor.length,
        totalCupsServed,
        claimedMilestones,
        unlockedFloors: hotel.unlockedFloors,
        totalHotelQuizzes: hotel.totalHotelQuizzes,
        hasStudyAndSpa,
        hotelStars: hotel.stars,
      }),
    [
      shiftsCompleted,
      relaxShiftsCompleted,
      totalBreathsCompleted,
      totalNotesRead,
      sleepCheckIns.length,
      sleepSettings.curfewEnabled,
      placedGridDecor.length,
      totalCupsServed,
      claimedMilestones,
      hotel.unlockedFloors,
      hotel.totalHotelQuizzes,
      hasStudyAndSpa,
      hotel.stars,
    ]
  );

  const unclaimedMilestones = useMemo(
    () => milestones.filter((m) => m.completed && !m.claimed),
    [milestones]
  );
  const unclaimedCount = unclaimedMilestones.length;
  const unclaimedTotalBeans = useMemo(
    () => unclaimedMilestones.reduce((sum, m) => sum + m.rewardBeans, 0),
    [unclaimedMilestones]
  );

  const filteredMilestones = useMemo(() => {
    if (milestoneFilter === 'all') return milestones;
    return milestones.filter((m) => m.category === milestoneFilter);
  }, [milestones, milestoneFilter]);

  const handleLogSleep = (quality: SleepQuality) => {
    const res = logSleepCheckIn(quality);
    if (res.alreadyLogged) {
      playTapSound(soundEnabled);
      setSleepToast('You already checked in for today — rest well tonight!');
    } else {
      playCareChime(soundEnabled);
      setSleepToast(
        `Sleep check-in logged! +${res.beansAwarded} Beans · +${res.calmDelta} Calm`
      );
    }
  };

  const handleClaimMilestone = (id: WellnessMilestoneId, title: string) => {
    const res = claimMilestone(id);
    if (res.ok) {
      playOrderDelight(soundEnabled);
      setClaimToast(`Claimed "${title}" — +${res.beansAwarded} Beans!`);
    } else {
      playTapSound(soundEnabled);
    }
  };

  const handleClaimAllReady = () => {
    let total = 0;
    let count = 0;
    for (const m of unclaimedMilestones) {
      const res = claimMilestone(m.id);
      if (res.ok) {
        total += res.beansAwarded;
        count += 1;
      }
    }
    if (count > 0) {
      playOrderDelight(soundEnabled);
      setClaimToast(
        `Claimed ${count} badge${count > 1 ? 's' : ''} — +${total} Beans!`
      );
    }
  };

  return (
    <AcModalShell
      open={open}
      onClose={onClose}
      title="Sleep & Wellness"
      subtitle="Protect your rest window and collect Nook-Miles style Bean rewards."
      icon={<SleepMoonIcon size={26} />}
      accentColor="#DCE3F9"
      maxWidthClass="max-w-3xl"
    >
      {/* 2 Scalloped Tabs (.ac-scalloped-tabs) */}
      <div
        role="tablist"
        aria-label="Sleep and wellness sections"
        className="ac-scalloped-tabs mb-4 grid w-full grid-cols-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'sleep'}
          onClick={() => {
            playTapSound(soundEnabled);
            setTab('sleep');
          }}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold transition-all sm:text-sm ${
            tab === 'sleep'
              ? 'border-2 border-[#4A3525] bg-[#DCE3F9] text-[#344575] shadow-[0_2.5px_0_#4A3525]'
              : 'text-[#7D6452] hover:text-[#4A3525]'
          }`}
        >
          <SleepMoonIcon size={18} />
          <span>Sleep &amp; Bedtime</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'milestones'}
          onClick={() => {
            playTapSound(soundEnabled);
            setTab('milestones');
          }}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold transition-all sm:text-sm ${
            tab === 'milestones'
              ? 'border-2 border-[#4A3525] bg-[#FFF1B8] text-[#4A3525] shadow-[0_2.5px_0_#4A3525]'
              : 'text-[#7D6452] hover:text-[#4A3525]'
          }`}
        >
          <StarBadgeIcon size={18} />
          <span className="truncate">Wellness &amp; Hotel Milestones</span>
          {unclaimedCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#F6C453] px-1.5 text-[10px] font-extrabold text-[#4A3525]">
              {unclaimedCount}
            </span>
          )}
        </button>
      </div>

      {/* ═══════════════════ TAB 1: SLEEP & BEDTIME ═══════════════════ */}
      {tab === 'sleep' && (
        <div className="space-y-4">
          {/* Status banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#4A3525] px-4 py-2.5 text-xs font-bold shadow-[0_2px_0_rgba(74,53,37,0.16)] ${
              inBedtime
                ? 'bg-[#DCE3F9] text-[#344575]'
                : inWindDown
                  ? 'bg-[#EFE7FA] text-[#4B396B]'
                  : 'bg-[#FFF5DF] text-[#4A3525]'
            }`}
          >
            <div className="flex items-center gap-2">
              {inBedtime ? (
                <Moon className="h-4 w-4 shrink-0" />
              ) : (
                <Sun className="h-4 w-4 shrink-0 text-[#D47452]" />
              )}
              <span>
                {inBedtime
                  ? 'Bedtime Curfew is active — Café Closed for your rest.'
                  : inWindDown
                    ? 'Evening Wind-Down window — great time for herbal tea & Relax Mode.'
                    : `Daytime hours · ${untilWakeText} until tomorrow’s wake time.`}
              </span>
            </div>
          </div>

          {/* 7-Day Sleep & Calm Rhythm Strip + Pattern Insight + 1-Tap Check-In */}
          <section className="ac-card space-y-3 bg-[#FFFDF7] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#4A3525] sm:text-base">
                  7-Day Sleep &amp; Calm Rhythm
                </h3>
                <p className="text-xs font-semibold text-[#7D6452]">
                  1-tap check-in earns +{SLEEP_CHECKIN_BEANS} Beans &amp; Calm
                  with zero guilt on tired days.
                </p>
              </div>
              {todayEntry && (
                <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#4A3525] bg-[#DCF0E0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#245130]">
                  <Check className="h-3 w-3" /> Logged today
                </span>
              )}
            </div>

            {/* 7 Moon/Sun Rhythm Pills */}
            <div className="grid grid-cols-7 gap-1.5">
              {recent7Days.map((day) => {
                const pillBg =
                  day.quality === 'rested'
                    ? '#DCF0E0'
                    : day.quality === 'okay'
                      ? '#FFF1B8'
                      : day.quality === 'tired'
                        ? '#DCE3F9'
                        : '#FFFBF0';
                const symbol =
                  day.quality === 'rested'
                    ? '☀️'
                    : day.quality === 'okay'
                      ? '🌤️'
                      : day.quality === 'tired'
                        ? '🌙'
                        : '·';
                const isToday = day.dateKey === todayKey;
                return (
                  <div
                    key={day.dateKey}
                    style={{ backgroundColor: pillBg }}
                    className={`flex flex-col items-center rounded-2xl border-2 py-2 text-center ${
                      isToday
                        ? 'border-[#4A3525] shadow-[0_2px_0_rgba(74,53,37,0.22)]'
                        : 'border-[#4A3525]/25'
                    }`}
                  >
                    <span className="text-[10px] font-extrabold text-[#7D6452]">
                      {day.dayLabel}
                    </span>
                    <span className="mt-0.5 text-base leading-none">
                      {symbol}
                    </span>
                    <span className="mt-1 text-[9px] font-extrabold text-[#4A3525]/80">
                      {day.hoursBucket ?? (day.quality ? day.quality : '—')}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Encouraging non-punitive insight */}
            <div className="flex items-start gap-2 rounded-2xl border border-[#4A3525]/20 bg-[#FFF9EA] px-3.5 py-2 text-xs font-semibold text-[#4A3525]">
              <CalmLeafIcon size={16} className="mt-0.5 shrink-0" />
              <span>{rhythmInsight}</span>
            </div>

            {/* 1-Tap Check-In Buttons */}
            <div className="grid grid-cols-3 gap-2 pt-0.5">
              {SLEEP_QUALITY_OPTIONS.map((opt) => {
                const isSelectedToday = todayEntry?.quality === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleLogSleep(opt.id)}
                    style={{
                      backgroundColor: isSelectedToday ? opt.bg : '#FFFBF0',
                    }}
                    className={`ac-pill-btn flex cursor-pointer flex-col items-center gap-0.5 py-2 text-center ${
                      isSelectedToday
                        ? 'ring-2 ring-[#4A3525]'
                        : 'hover:bg-[#FFF5DF]'
                    }`}
                  >
                    <span className="text-lg">{opt.emoji}</span>
                    <span className="text-xs font-extrabold text-[#4A3525]">
                      {opt.label}
                    </span>
                    <span className="text-[10px] font-bold text-[#7D6452]">
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {sleepToast && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2 rounded-xl border-2 border-[#4A3525] bg-[#DCF0E0] px-3 py-1.5 text-xs font-extrabold text-[#245130]"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>{sleepToast}</span>
              </motion.div>
            )}
          </section>

          {/* Morning Hotel Bonus Summary */}
          <section className="ac-card flex flex-wrap items-center justify-between gap-3 bg-[#FFF6DF] p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#4A3525] bg-[#FFFDF7]">
                <Gift className="h-5 w-5 text-[#D47452]" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#4A3525] sm:text-base">
                  Morning Hotel Sleep Bonus
                </h3>
                <p className="text-xs font-semibold text-[#7D6452]">
                  {hotel.hotelName} ({hotel.stars}★) multiplier:{' '}
                  <span className="font-extrabold text-[#4A3525]">
                    {Math.round(hotelBuffs.morningSleepMultiplier * 100)}%
                  </span>
                  {sleepSettings.curfewEnabled
                    ? ' · Curfew bonus active (+6 base)'
                    : ' · Enable curfew for +6 base'}
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] px-3.5 py-1.5 text-xs font-extrabold text-[#4A3525] shadow-[0_2.5px_0_rgba(74,53,37,0.22)]">
              <BeanIcon size={16} />
              <span>
                {dailyPlan?.dateKey === todayKey
                  ? `Collected +${dailyPlan.morningHotelBonusBeans} today`
                  : `~+${estimatedMorningBonus} Beans / morning`}
              </span>
            </div>
          </section>

          {/* Bedtime & Wake Time + Curfew Toggle */}
          <section className="ac-card space-y-3.5 bg-[#FFFDF7] p-4">
            <div>
              <h3 className="font-display text-sm font-bold text-[#4A3525] sm:text-base">
                Bedtime Schedule &amp; Curfew
              </h3>
              <p className="text-xs font-semibold text-[#7D6452]">
                Set a gentle nightly boundary so late-night cramming stops
                early.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block rounded-2xl border-2 border-[#4A3525]/25 bg-[#FFFBF0] p-3">
                <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#5B6FA8] uppercase">
                  <Moon className="h-3.5 w-3.5" /> Bedtime
                </span>
                <input
                  type="time"
                  value={toTimeInputValue(
                    sleepSettings.bedtimeHour,
                    sleepSettings.bedtimeMinute
                  )}
                  onChange={(e) => {
                    const parsed = parseTimeInput(e.target.value);
                    if (parsed) {
                      updateSleepSettings({
                        bedtimeHour: parsed.hour,
                        bedtimeMinute: parsed.minute,
                      });
                    }
                  }}
                  className="font-display mt-1.5 w-full rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-2.5 py-1.5 text-base font-bold text-[#4A3525] focus:ring-2 focus:ring-[#5B6FA8] focus:outline-none"
                />
              </label>

              <label className="block rounded-2xl border-2 border-[#4A3525]/25 bg-[#FFFBF0] p-3">
                <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#D47452] uppercase">
                  <Sun className="h-3.5 w-3.5" /> Wake Time
                </span>
                <input
                  type="time"
                  value={toTimeInputValue(
                    sleepSettings.wakeHour,
                    sleepSettings.wakeMinute
                  )}
                  onChange={(e) => {
                    const parsed = parseTimeInput(e.target.value);
                    if (parsed) {
                      updateSleepSettings({
                        wakeHour: parsed.hour,
                        wakeMinute: parsed.minute,
                      });
                    }
                  }}
                  className="font-display mt-1.5 w-full rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-2.5 py-1.5 text-base font-bold text-[#4A3525] focus:ring-2 focus:ring-[#F6C453] focus:outline-none"
                />
              </label>
            </div>

            {/* Bedtime Curfew ("Café Closed") Toggle */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#4A3525]/25 bg-[#F4F6FD] px-3.5 py-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#5B6FA8]" />
                <div>
                  <div className="text-xs font-extrabold text-[#344575] sm:text-sm">
                    Bedtime Curfew (“Café Closed”)
                  </div>
                  <p className="text-[11px] font-semibold text-[#5E6885]">
                    Gently dims the café during bedtime hours and offers 4-7-8
                    sleep breathing instead of shifts.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={sleepSettings.curfewEnabled}
                onClick={() => {
                  playTapSound(soundEnabled);
                  updateSleepSettings({
                    curfewEnabled: !sleepSettings.curfewEnabled,
                  });
                }}
                className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border-2 border-[#4A3525] p-0.5 transition-colors ${
                  sleepSettings.curfewEnabled ? 'bg-[#5B6FA8]' : 'bg-[#E5DCCD]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full border-[1.5px] border-[#4A3525] bg-[#FFFDF7] transition-transform ${
                    sleepSettings.curfewEnabled
                      ? 'translate-x-6'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Evening Wind-Down Checklist */}
          <section className="ac-card space-y-2.5 bg-[#FFFDF7] p-4">
            <h3 className="font-display text-sm font-bold text-[#4A3525] sm:text-base">
              Evening Wind-Down Checklist
            </h3>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  setDecafChecked((v) => !v);
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-[#4A3525]/20 bg-[#FFFBF0] px-3 py-2 text-left transition-colors hover:bg-[#FFF5DF]"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 border-[#4A3525] ${
                    decafChecked ? 'bg-[#6FB07B] text-[#FFFBF0]' : 'bg-[#FFFDF7]'
                  }`}
                >
                  {decafChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
                <span
                  className={`text-xs font-bold ${
                    decafChecked
                      ? 'text-[#7D6452] line-through'
                      : 'text-[#4A3525]'
                  }`}
                >
                  Decaf switch — pour chamomile, lavender, or warm herbal tea
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  setScreensChecked((v) => !v);
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-[#4A3525]/20 bg-[#FFFBF0] px-3 py-2 text-left transition-colors hover:bg-[#FFF5DF]"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 border-[#4A3525] ${
                    screensChecked
                      ? 'bg-[#6FB07B] text-[#FFFBF0]'
                      : 'bg-[#FFFDF7]'
                  }`}
                >
                  {screensChecked && (
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  )}
                </span>
                <span
                  className={`text-xs font-bold ${
                    screensChecked
                      ? 'text-[#7D6452] line-through'
                      : 'text-[#4A3525]'
                  }`}
                >
                  Screens down — park tomorrow’s tasks and dim bright tabs
                </span>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#5B6FA8]/45 bg-[#EDF1FC] px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#344575]">
                  <Wind className="h-4 w-4 shrink-0 text-[#5B6FA8]" />
                  <span>4-7-8 Sleep Breathing — slow your pulse for sleep</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onOpenSleepBreathing();
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#5B6FA8] px-3.5 py-1.5 text-xs font-bold text-[#FFFBF0]"
                >
                  <SleepMoonIcon size={14} />
                  <span>Start 4-7-8 Breath</span>
                </button>
              </div>
            </div>
          </section>

          {/* Research footnote */}
          <p className="rounded-xl border border-dashed border-[#4A3525]/25 bg-[#FFFBF0] px-3.5 py-2 text-[11px] leading-snug font-semibold text-[#7D6452]">
            Grounded in student sleep &amp; mental health research:{' '}
            <span className="font-extrabold text-[#4A3525]">
              Liu et al. (2023)
            </span>{' '}
            and{' '}
            <span className="font-extrabold text-[#4A3525]">
              Barbayannis et al. (2022)
            </span>{' '}
            link late-night academic routines and high perceived stress to
            poorer sleep quality and lower mental well-being.
          </p>
        </div>
      )}

      {/* ═══════════════════ TAB 2: NOOK MILES ACHIEVEMENTS ═══════════════════ */}
      {tab === 'milestones' && (
        <div
          className="nook-hill-backdrop relative overflow-hidden rounded-[26px] border-[3px] border-[#4A3525] p-4 shadow-[0_6px_0_rgba(74,53,37,0.22),inset_0_2px_0_rgba(255,255,255,0.85)] sm:p-5"
          style={{
            backgroundImage: `url('${UI_ASSETS.nookHillBg}'), radial-gradient(ellipse 120% 55% at 20% 108%, #9ad18b 0%, #9ad18b 54%, transparent 55%), radial-gradient(ellipse 115% 58% at 85% 112%, #7fbf77 0%, #7fbf77 52%, transparent 53%), linear-gradient(180deg, #cbeafa 0%, #e7f6fd 62%, #f4fae8 100%)`,
            backgroundSize: 'cover, 100% 100%, 100% 100%, 100% 100%',
            backgroundPosition: 'center bottom, center, center, center',
          }}
        >
          {/* Soft translucent sky scrim so medallions pop crisply over the painted hills */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FFFDF7]/25 via-transparent to-[#2D4A2E]/10"
          />

          {/* Celebratory Folded "Claim Beans!" Ribbon Banner */}
          <div className="relative z-10 mb-4 flex flex-col items-center gap-3">
            <div className="relative inline-flex items-center">
              {/* Left & right folded ribbon tails */}
              <span
                aria-hidden="true"
                className="hidden h-7 w-5 -mr-2.5 -skew-x-12 rounded-l-md border-[2.5px] border-[#4A3525] bg-[#D99B30] sm:inline-block"
              />
              <div className="relative z-10 inline-flex items-center gap-2.5 rounded-full border-[3px] border-[#4A3525] bg-gradient-to-b from-[#FFF8DC] to-[#F6C453] px-6 py-1.5 shadow-[0_4px_0_#4A3525]">
                <StarBadgeIcon size={22} />
                <span className="font-display text-base font-bold tracking-tight text-[#4A3525] sm:text-lg">
                  Steepy Miles · {claimedMilestones.length} / {milestones.length}
                </span>
              </div>
              <span
                aria-hidden="true"
                className="hidden h-7 w-5 -ml-2.5 skew-x-12 rounded-r-md border-[2.5px] border-[#4A3525] bg-[#D99B30] sm:inline-block"
              />
            </div>

            {unclaimedCount > 0 && (
              <motion.button
                type="button"
                onClick={handleClaimAllReady}
                animate={{ scale: [1, 1.03, 1] }}
                transition={{
                  repeat: Infinity,
                  duration: 1.8,
                  ease: 'easeInOut',
                }}
                className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#4A68B8] px-5 py-2 text-xs font-extrabold text-[#FFFBF0] sm:text-sm"
              >
                <BeanIcon size={18} />
                <span>
                  Claim Beans! (+{unclaimedTotalBeans} Ready Across{' '}
                  {unclaimedCount} Stamp{unclaimedCount > 1 ? 's' : ''})
                </span>
              </motion.button>
            )}
          </div>

          {/* Filter Tabs: All / Sleep & Calm / Steepy Hotel */}
          <div className="relative z-10 mb-4 flex flex-wrap items-center justify-center gap-2">
            {(
              [
                { id: 'all', label: `All (${milestones.length})` },
                {
                  id: 'wellness',
                  label: `Sleep & Calm (${
                    milestones.filter((m) => m.category === 'wellness').length
                  })`,
                },
                {
                  id: 'hotel',
                  label: `Steepy Hotel (${
                    milestones.filter((m) => m.category === 'hotel').length
                  })`,
                },
              ] as const
            ).map((f) => {
              const active = milestoneFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    setMilestoneFilter(f.id);
                  }}
                  className={`ac-pill-btn cursor-pointer px-3.5 py-1.5 text-xs font-extrabold ${
                    active
                      ? 'bg-[#FFF1B8] text-[#4A3525]'
                      : 'bg-[#FFFDF7]/95 text-[#7D6452]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {claimToast && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative z-10 mb-3 flex items-center justify-center gap-2 rounded-2xl border-2 border-[#4A3525] bg-[#FFF1B8] px-4 py-2 text-xs font-extrabold text-[#4A3525] shadow-[0_3px_0_rgba(74,53,37,0.2)]"
            >
              <BeanIcon size={16} />
              <span>{claimToast}</span>
            </motion.div>
          )}

          {/* 12 Organic Scalloped-Pebble Nook-Miles Milestone Badges */}
          <div className="relative z-10 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMilestones.map((m) => {
              const visual = MILESTONE_VISUALS[m.id];
              return (
                <MilestoneBadgeCard
                  key={m.id}
                  title={m.title}
                  description={m.description}
                  icon={visual.icon}
                  current={m.current}
                  target={m.target}
                  rewardBeans={m.rewardBeans}
                  claimed={m.claimed}
                  accentHex={visual.accentHex}
                  onClaim={() => handleClaimMilestone(m.id, m.title)}
                />
              );
            })}
          </div>
        </div>
      )}
    </AcModalShell>
  );
}
