import { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Building2,
  Check,
  Coffee,
  FlaskConical,
  Moon,
  MoreHorizontal,
  Pencil,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { calmBand } from '../../lib/calm';
import { getVisitorInfo } from '../../lib/cafeEngine';
import {
  getDrinkBaseMeta,
  getDrinkModifierMeta,
  getRecipeById,
} from '../../lib/recipes';
import { evaluateMilestones } from '../../lib/sleepEngine';
import { type AmbienceMode, playTapSound } from '../../lib/sound';
import { useSteepStore } from '../../store/useSteepStore';
import {
  BeanIcon,
  BreatheWindIcon,
  CalmLeafIcon,
  DrinkCupSvg,
  GuestPortraitSvg,
  NotesBookIcon,
  OwlPhoneIcon,
  SleepMoonIcon,
  StarBadgeIcon,
  StopwatchIcon,
} from './CafeIcons';
import { UI_ASSETS, UiAssetImg } from './UiAssetImg';
import { CrCurrencyPill } from './UiPrimitives';

const CALM_STYLE = {
  bright: { bar: 'bg-[#6FB07B]', label: 'Calm' },
  dim: { bar: 'bg-[#F6C453]', label: 'Dimming' },
  low: { bar: 'bg-[#D47452]', label: 'Low' },
} as const;

const AMBIENCE_OPTIONS: readonly {
  mode: AmbienceMode;
  label: string;
  emoji: string;
}[] = [
  { mode: 'off', label: 'Off', emoji: '🔇' },
  { mode: 'rain', label: 'Gentle Rain', emoji: '🌧️' },
  { mode: 'hearth', label: 'Café Hearth', emoji: '🔥' },
  { mode: 'crickets', label: 'Night Crickets', emoji: '🌙' },
];

function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface SteepHudOverlayProps {
  owlToast: string | null;
  onDismissOwlToast: () => void;
  onOpenPhone: () => void;
  onOpenBrewStation: () => void;
  onOpenBrewGuest: (guestId: string) => void;
  onClickSeatedGuest: (guestId: string) => void;
  onOpenNotes: () => void;
  onOpenBreathe: () => void;
  onOpenSleep: () => void;
  onOpenDemo: () => void;
  onResumeStudy: () => void;
  cameraViewMode: 'cafe' | 'tower';
  onToggleCameraView: (mode: 'cafe' | 'tower') => void;
}

export function SteepHudOverlay({
  owlToast,
  onDismissOwlToast,
  onOpenPhone,
  onOpenBrewStation,
  onOpenBrewGuest,
  onClickSeatedGuest,
  onOpenNotes,
  onOpenBreathe,
  onOpenSleep,
  onOpenDemo,
  onResumeStudy,
  cameraViewMode,
  onToggleCameraView,
}: SteepHudOverlayProps) {
  const beans = useSteepStore((s) => s.beans);
  const calm = useSteepStore((s) => s.calm);
  const focusSip = useSteepStore((s) => s.focusSip);
  const cafeLevel = useSteepStore((s) => s.cafeLevel);
  const cafeFlow = useSteepStore((s) => s.cafeFlow);
  const hotel = useSteepStore((s) => s.hotel);
  const carryingCup = useSteepStore((s) => s.carryingCup);
  const studyNotes = useSteepStore((s) => s.studyNotes);
  const sleepCheckIns = useSteepStore((s) => s.sleepCheckIns);
  const sleepSettings = useSteepStore((s) => s.sleepSettings);
  const shiftsCompleted = useSteepStore((s) => s.shiftsCompleted);
  const relaxShiftsCompleted = useSteepStore((s) => s.relaxShiftsCompleted);
  const totalBreathsCompleted = useSteepStore((s) => s.totalBreathsCompleted);
  const totalNotesRead = useSteepStore((s) => s.totalNotesRead);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
  const claimedMilestones = useSteepStore((s) => s.claimedMilestones);
  const lightingMode = useSteepStore((s) => s.lightingMode);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const ambienceMode = useSteepStore((s) => s.ambienceMode);

  const setLightingMode = useSteepStore((s) => s.setLightingMode);
  const toggleSound = useSteepStore((s) => s.toggleSound);
  const setAmbienceMode = useSteepStore((s) => s.setAmbienceMode);
  const endCafeShift = useSteepStore((s) => s.endCafeShift);
  const renameHotel = useSteepStore((s) => s.renameHotel);

  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [editingHotelName, setEditingHotelName] = useState(false);
  const [hotelNameDraft, setHotelNameDraft] = useState(hotel.hotelName);

  const seatedOrderedGuests = useMemo(
    () => cafeFlow.guests.filter((g) => g.phase === 'seated_ordered'),
    [cafeFlow.guests]
  );

  const seatedUnorderedGuests = useMemo(
    () => cafeFlow.guests.filter((g) => g.phase === 'seated_unordered'),
    [cafeFlow.guests]
  );

  const walkingInGuests = useMemo(
    () => cafeFlow.guests.filter((g) => g.phase === 'walking_in'),
    [cafeFlow.guests]
  );

  const activeQuizBellsCount = useMemo(
    () => hotel.rooms.filter((r) => r.floor >= 2 && r.quizBellActive).length,
    [hotel.rooms]
  );

  const claimableMilestonesCount = useMemo(() => {
    const hasStudy = hotel.rooms.some((r) => r.type === 'study_lounge');
    const hasSpa = hotel.rooms.some((r) => r.type === 'breathing_spa');
    const progress = evaluateMilestones({
      shiftsCompleted,
      relaxShiftsCompleted,
      breathsCompleted: totalBreathsCompleted,
      notesRead: totalNotesRead,
      sleepCheckInsCount: sleepCheckIns.length,
      bedtimeCurfewEnabled: sleepSettings.curfewEnabled,
      decorPlacedCount: Object.values(placedDecor).filter(Boolean).length,
      totalCupsServed,
      claimedMilestones,
      unlockedFloors: hotel.unlockedFloors,
      totalHotelQuizzes: hotel.totalHotelQuizzes,
      hasStudyAndSpa: hasStudy && hasSpa,
      hotelStars: hotel.stars,
    });
    return progress.filter((m) => m.completed && !m.claimed).length;
  }, [
    shiftsCompleted,
    relaxShiftsCompleted,
    totalBreathsCompleted,
    totalNotesRead,
    sleepCheckIns.length,
    sleepSettings.curfewEnabled,
    placedDecor,
    totalCupsServed,
    claimedMilestones,
    hotel.rooms,
    hotel.unlockedFloors,
    hotel.totalHotelQuizzes,
    hotel.stars,
  ]);

  const calmStyle = CALM_STYLE[calmBand(calm)];
  const calmIsLow = calm < 60;
  const remainingSec = Math.max(
    0,
    cafeFlow.shiftDurationSec - cafeFlow.shiftElapsedSec
  );
  const isFinalCountdown =
    cafeFlow.mode === 'review' && remainingSec <= 20 && remainingSec > 0;

  const tap = (fn: () => void) => () => {
    playTapSound(soundEnabled);
    fn();
  };

  const commitHotelName = () => {
    const trimmed = hotelNameDraft.trim();
    if (trimmed) {
      renameHotel(trimmed);
    } else {
      setHotelNameDraft(hotel.hotelName);
    }
    setEditingHotelName(false);
  };

  const filledStars = Math.max(1, Math.min(5, Math.round(hotel.stars)));
  const isNight = lightingMode === 'night';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* SINGLE-ROW NON-WRAPPING 3-ZONE TOP HUD (Zero wrapping on 1280×800) */}
      <div className="flex flex-nowrap items-start justify-between gap-2">
        {/* TOP-LEFT (max-w-[34vw]): Compact Order Tickets / '?' Waiting Chips / Idle Hint */}
        <div className="flex min-w-0 max-w-[34vw] flex-col items-start gap-1.5">
          {cafeFlow.mode === 'idle' && cameraViewMode === 'cafe' && (
            <button
              type="button"
              onClick={tap(onOpenBrewStation)}
              className="ac-pill-btn pointer-events-auto inline-flex max-w-full cursor-pointer items-center gap-2 bg-[#FFFBF0]/96 px-3 py-1.5 text-left text-xs font-extrabold text-[#4A3525]"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFF1B8]">
                <Coffee className="h-3.5 w-3.5 text-[#D47452]" strokeWidth={2.6} />
              </span>
              <span className="truncate">Open Lobby Brew Bar!</span>
            </button>
          )}

          {cafeFlow.mode !== 'idle' && seatedOrderedGuests.length > 0 && (
            <div className="pointer-events-auto flex max-w-full items-start gap-1.5 overflow-x-auto pb-1">
              {seatedOrderedGuests.map((guest) => {
                const recipe = getRecipeById(guest.recipeId);
                if (!recipe) return null;
                const baseMeta = getDrinkBaseMeta(recipe.base);
                const remainingRatio =
                  guest.maxSec > 0
                    ? Math.max(
                        0,
                        Math.min(1, 1 - guest.elapsedSec / guest.maxSec)
                      )
                    : 1;
                const isRelax = cafeFlow.mode === 'relax';
                const isLowPatience = !isRelax && remainingRatio < 0.2;
                const isMidPatience =
                  !isRelax && remainingRatio >= 0.2 && remainingRatio <= 0.5;
                const barColor = isLowPatience
                  ? 'bg-[#D47452]'
                  : isMidPatience
                    ? 'bg-[#F6C453]'
                    : 'bg-[#6FB07B]';

                return (
                  <button
                    key={guest.id}
                    type="button"
                    onClick={tap(() => onOpenBrewGuest(guest.id))}
                    className={`cr-ticket group flex w-[148px] shrink-0 cursor-pointer flex-col text-left ${
                      isLowPatience ? 'animate-patience-pulse' : ''
                    }`}
                  >
                    {/* Thick top patience bar */}
                    <div className="h-2.5 w-full overflow-hidden border-b-2 border-[#4A3525] bg-[#EDE2CE]">
                      {isRelax ? (
                        <div
                          className="animate-cozy-flow h-full w-full"
                          style={{
                            backgroundImage:
                              'linear-gradient(90deg, #6FB07B, #F6C453, #6FB07B)',
                          }}
                        />
                      ) : (
                        <div
                          className={`h-full transition-all duration-300 ${barColor}`}
                          style={{
                            width: `${Math.round(remainingRatio * 100)}%`,
                          }}
                        />
                      )}
                    </div>

                    {/* Upper Tier: Portrait + Drink + +1m badge + Recipe name */}
                    <div className="flex flex-col gap-0.5 px-2 pt-1.5 pb-1">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <GuestPortraitSvg
                            visitorId={guest.visitorId}
                            size={28}
                            className="shrink-0"
                          />
                          <DrinkCupSvg
                            base={recipe.base}
                            size={28}
                            className="shrink-0"
                          />
                        </div>
                        {guest.patienceTier === 'patient' && (
                          <span
                            title="Patient woodland friend (+1 extra minute)"
                            className="inline-flex shrink-0 items-center rounded-full border-[1.6px] border-[#4A3525] bg-[#FFF1B8] px-1.5 py-0.2 text-[9px] font-black text-[#4A3525]"
                          >
                            +1m
                          </span>
                        )}
                      </div>
                      <div className="font-display truncate text-[11px] font-bold text-[#4A3525]">
                        {recipe.name}
                      </div>
                    </div>

                    {/* Lower Tier: Ingredient-dot tray */}
                    <div className="flex flex-wrap items-center gap-1 border-t-2 border-dashed border-[#4A3525]/25 bg-[#F7EFE0] px-2 py-1">
                      <span
                        title={`Base: ${baseMeta.label}`}
                        className="h-3 w-3 rounded-full border-[1.6px] border-[#4A3525]"
                        style={{ backgroundColor: baseMeta.colorHex }}
                      />
                      {recipe.modifiers.map((modId) => {
                        const mod = getDrinkModifierMeta(modId);
                        return (
                          <span
                            key={modId}
                            title={mod.label}
                            className="inline-flex h-4 min-w-4 items-center justify-center rounded-full border border-[#4A3525]/60 bg-[#FFFDF7] px-0.5 text-[9px] leading-none"
                          >
                            {mod.emoji}
                          </span>
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Compact Seated Unordered '?' Chips */}
          {cafeFlow.mode !== 'idle' && seatedUnorderedGuests.length > 0 && (
            <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1.5">
              {seatedUnorderedGuests.map((guest) => {
                const info = getVisitorInfo(guest.visitorId);
                return (
                  <button
                    key={guest.id}
                    type="button"
                    onClick={tap(() => onClickSeatedGuest(guest.id))}
                    className="ac-pill-btn animate-patience-pulse inline-flex max-w-full cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525]"
                  >
                    <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-[1.8px] border-[#4A3525] bg-[#F6C453] text-[10px] font-black text-[#4A3525]">
                      ?
                    </span>
                    <GuestPortraitSvg
                      visitorId={guest.visitorId}
                      size={20}
                      className="shrink-0"
                    />
                    <span className="truncate">
                      {info.name.split(' ')[0]} · Take Order
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Subtle Walking-In Chips */}
          {cafeFlow.mode !== 'idle' && walkingInGuests.length > 0 && (
            <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1">
              {walkingInGuests.map((guest) => {
                const info = getVisitorInfo(guest.visitorId);
                return (
                  <div
                    key={guest.id}
                    className="cafe-pill inline-flex max-w-full items-center gap-1 bg-[#FFFBF0]/92 px-2 py-0.5 text-[10px] font-extrabold text-[#4A3525]"
                  >
                    <GuestPortraitSvg
                      visitorId={guest.visitorId}
                      size={18}
                      className="shrink-0"
                    />
                    <span className="truncate">
                      {info.name.split(' ')[0]} walking in…
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Active Focus Sip Resume Pill */}
          {focusSip && (
            <button
              type="button"
              onClick={tap(onResumeStudy)}
              className="ac-pill-btn pointer-events-auto inline-flex max-w-full cursor-pointer items-center gap-1.5 bg-[#F6C453] px-3 py-1 text-[11px] font-extrabold text-[#4A3525]"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Focus Sip active</span>
            </button>
          )}
        </div>

        {/* TOP-CENTER (shrink-0): Compact Steepy Hotel Banner + 1★–5★ + Lobby & Terrace ⇄ Hotel Tower */}
        <div className="pointer-events-auto shrink-0">
          <div className="hotel-banner flex flex-nowrap items-center gap-2 px-2.5 py-1.5">
            {/* Editable Hotel Name */}
            {editingHotelName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitHotelName();
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="text"
                  value={hotelNameDraft}
                  onChange={(e) => setHotelNameDraft(e.target.value)}
                  onBlur={commitHotelName}
                  maxLength={24}
                  autoFocus
                  aria-label="Edit hotel name"
                  className="w-28 rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] px-2 py-0.5 text-xs font-extrabold text-[#4A3525] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Save hotel name"
                  className="flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#6FB07B] text-[#FFFBF0]"
                >
                  <Check className="h-3 w-3 stroke-[3]" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setHotelNameDraft(hotel.hotelName);
                  setEditingHotelName(true);
                }}
                title="Click to rename your Steepy Hotel"
                className="group inline-flex cursor-pointer items-center gap-1 rounded-full px-1 py-0.5 transition-colors hover:bg-[#FFF1B8]/70"
              >
                <span className="font-display max-w-[125px] truncate text-xs font-bold text-[#4A3525] sm:text-[13px]">
                  {hotel.hotelName}
                </span>
                <Pencil className="h-2.5 w-2.5 shrink-0 text-[#7D6452] opacity-65 group-hover:opacity-100" />
              </button>
            )}

            {/* Unified 1★–5★ Golden Stars */}
            <div
              className="flex shrink-0 items-center gap-0.5"
              title={`Steepy Hotel Rating: ${hotel.stars.toFixed(1)} / 5 stars`}
              aria-label={`${hotel.stars.toFixed(1)} out of 5 stars`}
            >
              {[1, 2, 3, 4, 5].map((starIdx) => (
                <span
                  key={starIdx}
                  className={`text-[11px] leading-none ${
                    starIdx <= filledStars
                      ? 'text-[#E39D1E]'
                      : 'text-[#4A3525]/20'
                  }`}
                  aria-hidden="true"
                >
                  ★
                </span>
              ))}
            </div>

            {/* Lobby & Terrace ⇄ Hotel Tower Switcher */}
            <div className="inline-flex shrink-0 items-center rounded-full border-2 border-[#4A3525] bg-[#F7EFE0] p-0.5">
              <button
                type="button"
                onClick={tap(() => onToggleCameraView('cafe'))}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                  cameraViewMode === 'cafe'
                    ? 'border border-[#4A3525] bg-[#D47452] text-[#FFFBF0] shadow-[0_1.5px_0_#4A3525]'
                    : 'text-[#7D6452] hover:text-[#4A3525]'
                }`}
              >
                <Coffee className="h-3 w-3 shrink-0" strokeWidth={2.6} />
                <span>Lobby &amp; Terrace</span>
              </button>

              <button
                type="button"
                onClick={tap(() => onToggleCameraView('tower'))}
                className={`relative inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                  cameraViewMode === 'tower'
                    ? 'border border-[#4A3525] bg-[#5B6FA8] text-[#FFFBF0] shadow-[0_1.5px_0_#4A3525]'
                    : 'text-[#7D6452] hover:text-[#4A3525]'
                }`}
              >
                <Building2 className="h-3 w-3 shrink-0" strokeWidth={2.6} />
                <span>Hotel Tower</span>
                {activeQuizBellsCount > 0 && (
                  <span
                    title={`${activeQuizBellsCount} upstairs room quiz bell${activeQuizBellsCount > 1 ? 's' : ''} ringing!`}
                    className="animate-patience-pulse ml-0.5 inline-flex h-4 min-w-4 items-center justify-center gap-0.5 rounded-full border-[1.5px] border-[#4A3525] bg-[#F6C453] px-1 text-[9px] font-black text-[#4A3525]"
                  >
                    <Bell className="h-2.5 w-2.5 fill-[#4A3525]" />
                    {activeQuizBellsCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* TOP-RIGHT (shrink-0): Calm Bar · Breathe [B] · Audio/Ambience · ⋯ Quick Menu · Phone [Tab] */}
        <div className="pointer-events-auto flex shrink-0 flex-nowrap items-center gap-1.5">
          {/* Compact Cookie Run Nano Banana Calm Bar */}
          <div
            className="relative flex h-9 w-[124px] shrink-0 items-center"
            title={`Calm ${Math.round(calm)} / 100 (${calmStyle.label}) — read notes or breathe to refill`}
          >
            <UiAssetImg
              src={UI_ASSETS.calmBar}
              alt=""
              className="pointer-events-none h-9 w-[124px] object-contain drop-shadow-[0_2px_0_rgba(74,53,37,0.3)]"
              fallback={
                <div className="cafe-pill flex h-9 w-[124px] items-center gap-1 bg-[#FFFBF0]/96 px-2">
                  <CalmLeafIcon size={18} className="shrink-0" />
                </div>
              }
            />
            <div className="pointer-events-none absolute inset-0 flex items-center pr-2.5 pl-8">
              <div className="flex-1">
                <div className="flex items-center justify-between text-[9px] leading-none font-black text-[#4A3525]">
                  <span>{calmStyle.label}</span>
                  <span className="tabular-nums">{Math.round(calm)}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Calm"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(calm)}
                  className="mt-0.5 h-1.5 overflow-hidden rounded-full border-[1.5px] border-[#4A3525] bg-[#EDE2CE]"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${calmStyle.bar}`}
                    style={{ width: `${Math.round(calm)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Breathe [B] */}
          <button
            type="button"
            onClick={tap(onOpenBreathe)}
            title="Take a 60-second calming breathing break (Shortcut: B)"
            className={`ac-pill-btn flex h-9 shrink-0 cursor-pointer items-center gap-1 px-2.5 text-xs font-bold text-[#4A3525] ${
              calmIsLow
                ? 'animate-patience-pulse bg-[#DFF2E3] ring-2 ring-[#6FB07B]'
                : 'bg-[#FFFBF0] hover:bg-[#DFF2E3]'
            }`}
          >
            <BreatheWindIcon size={18} />
            <span className="hidden lg:inline">Breathe</span>
            <kbd className="hidden rounded border border-[#4A3525]/40 bg-[#F7EFE0] px-1 text-[9px] font-black text-[#7D6452] xl:inline">
              B
            </kbd>
          </button>

          {/* Audio + Ambience Popover */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                setQuickMenuOpen(false);
                setAudioMenuOpen((prev) => !prev);
              }}
              aria-label="Audio and Ambience settings"
              aria-expanded={audioMenuOpen}
              title="Audio & Cozy Ambience"
              className={`ac-pill-btn flex h-9 w-9 cursor-pointer items-center justify-center ${
                ambienceMode !== 'off'
                  ? 'bg-[#DFF2E3] text-[#245130]'
                  : 'bg-[#FFFBF0] text-[#4A3525]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" strokeWidth={2.5} />
              ) : (
                <VolumeX className="h-4 w-4 text-[#C96778]" strokeWidth={2.5} />
              )}
            </button>

            {audioMenuOpen && (
              <div className="ac-card absolute top-11 right-0 z-40 w-56 bg-[#FFFBF0] p-3 text-left">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-[#4A3525]">
                    Sound &amp; Ambience
                  </span>
                  <button
                    type="button"
                    onClick={() => setAudioMenuOpen(false)}
                    aria-label="Close audio menu"
                    className="cursor-pointer rounded-full p-0.5 text-[#7D6452] hover:bg-[#F7EFE0]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => toggleSound()}
                  className="mt-2 flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-extrabold text-[#4A3525]"
                >
                  <span>Café Sound Effects</span>
                  <span
                    className={`rounded-full border border-[#4A3525] px-2 py-0.5 text-[10px] font-black ${
                      soundEnabled
                        ? 'bg-[#6FB07B] text-[#FFFBF0]'
                        : 'bg-[#F7EFE0] text-[#7D6452]'
                    }`}
                  >
                    {soundEnabled ? 'ON' : 'MUTED'}
                  </span>
                </button>

                <hr className="ac-dashed-divider my-2.5" />

                <div className="text-[10px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                  Background Ambience
                </div>
                <div className="mt-1.5 grid grid-cols-1 gap-1">
                  {AMBIENCE_OPTIONS.map((opt) => {
                    const active = ambienceMode === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          setAmbienceMode(opt.mode);
                        }}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border-2 px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          active
                            ? 'border-[#4A3525] bg-[#FFF1B8] text-[#4A3525]'
                            : 'border-transparent bg-[#FFFDF7] text-[#7D6452] hover:border-[#4A3525]/35 hover:text-[#4A3525]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span aria-hidden="true">{opt.emoji}</span>
                          <span>{opt.label}</span>
                        </span>
                        {active && (
                          <Check className="h-3.5 w-3.5 text-[#245130]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ⋯ Quick Menu Popover (Day ⇄ Night, Notes [N], Demo Controls) */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                setAudioMenuOpen(false);
                setQuickMenuOpen((prev) => !prev);
              }}
              aria-label="Quick Menu (Lighting, Notes, Demo)"
              aria-expanded={quickMenuOpen}
              title="Lighting, Notes & Demo Controls"
              className="ac-pill-btn relative flex h-9 w-9 cursor-pointer items-center justify-center bg-[#FFFBF0] text-[#4A3525] hover:bg-[#FFF1B8]"
            >
              <MoreHorizontal className="h-4.5 w-4.5" strokeWidth={2.6} />
              {studyNotes.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#F6C453] px-1 text-[9px] font-black text-[#4A3525]">
                  {studyNotes.length}
                </span>
              )}
            </button>

            {quickMenuOpen && (
              <div className="ac-card absolute top-11 right-0 z-40 w-56 bg-[#FFFBF0] p-2.5 text-left">
                <div className="flex items-center justify-between px-1 pb-1">
                  <span className="font-display text-xs font-bold text-[#4A3525]">
                    Quick Menu
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickMenuOpen(false)}
                    aria-label="Close quick menu"
                    className="cursor-pointer rounded-full p-0.5 text-[#7D6452] hover:bg-[#F7EFE0]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-1 flex flex-col gap-1.5">
                  {/* Day ⇄ Night Lighting Toggle */}
                  <button
                    type="button"
                    onClick={tap(() => {
                      setLightingMode(isNight ? 'daylight' : 'night');
                    })}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-[#4A3525] px-2.5 py-2 text-xs font-extrabold ${
                      isNight
                        ? 'bg-[#3C2E52] text-[#FFFBF0]'
                        : 'bg-[#FFF1B8] text-[#4A3525]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {isNight ? (
                        <Moon className="h-3.5 w-3.5 text-[#F6C453]" />
                      ) : (
                        <Sun className="h-3.5 w-3.5 text-[#D47452]" />
                      )}
                      <span>{isNight ? 'Night Lighting' : 'Day Lighting'}</span>
                    </span>
                    <span className="rounded-full border border-current/40 px-1.5 py-0.2 text-[10px] font-black">
                      {isNight ? 'Switch Day' : 'Switch Night'}
                    </span>
                  </button>

                  {/* Notes [N] */}
                  <button
                    type="button"
                    onClick={tap(() => {
                      setQuickMenuOpen(false);
                      onOpenNotes();
                    })}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-2 text-xs font-extrabold text-[#4A3525] hover:border-[#4A3525] hover:bg-[#FFF1B8]"
                  >
                    <span className="flex items-center gap-2">
                      <NotesBookIcon size={17} />
                      <span>Study &amp; Calm Notes</span>
                    </span>
                    <span className="flex items-center gap-1">
                      {studyNotes.length > 0 && (
                        <span className="rounded-full border border-[#4A3525] bg-[#F6C453] px-1.5 text-[10px] font-black">
                          {studyNotes.length}
                        </span>
                      )}
                      <kbd className="rounded border border-[#4A3525]/40 bg-[#F7EFE0] px-1 text-[9px] font-black text-[#7D6452]">
                        N
                      </kbd>
                    </span>
                  </button>

                  {/* Demo Controls */}
                  <button
                    type="button"
                    onClick={tap(() => {
                      setQuickMenuOpen(false);
                      onOpenDemo();
                    })}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-2.5 py-2 text-xs font-extrabold text-[#4A3525] hover:border-[#4A3525] hover:bg-[#F6C453]/35"
                  >
                    <span className="flex items-center gap-2">
                      <FlaskConical
                        className="h-3.5 w-3.5 text-[#D47452]"
                        strokeWidth={2.5}
                      />
                      <span>Demo Controls</span>
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* OwlPhone Trigger Button [Tab] */}
          <button
            type="button"
            onClick={tap(onOpenPhone)}
            aria-label="Open OwlPhone"
            title="Open OwlPhone Menu (Shortcut: Tab)"
            className="ac-pill-btn relative flex h-9 shrink-0 cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-2.5 text-xs font-bold text-[#4A3525] hover:bg-[#FDE692]"
          >
            <OwlPhoneIcon size={21} />
            <span className="font-display text-xs font-bold sm:text-sm">
              Phone
            </span>
            <kbd className="hidden rounded border border-[#4A3525]/45 bg-[#FFFDF7] px-1 text-[9px] font-black text-[#7D6452] xl:inline">
              Tab
            </kbd>
            {claimableMilestonesCount > 0 && (
              <span
                aria-label={`${claimableMilestonesCount} claimable milestones`}
                className="absolute -top-1.5 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#D47452] px-1 text-[9px] font-black text-[#FFFBF0]"
              >
                {claimableMilestonesCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* CENTER-LOWER FLOATING ALERTS: Carrying Cup Banner + Fleeting Owl Toast */}
      <div className="flex flex-col items-center gap-2">
        {carryingCup && (
          <button
            type="button"
            onClick={tap(() => onClickSeatedGuest(carryingCup.guestId))}
            className="ac-pill-btn animate-patience-pulse pointer-events-auto inline-flex cursor-pointer items-center gap-2 bg-[#FFF1B8] px-4 py-2 text-xs font-extrabold text-[#4A3525] ring-4 ring-[#F6C453]/60 sm:text-sm"
          >
            <span aria-hidden="true">☕</span>
            <span>
              Carrying <strong>{carryingCup.recipeName}</strong> → Walk/Click{' '}
              <strong>{carryingCup.guestName}&apos;s</strong> table to deliver!
            </span>
          </button>
        )}

        {owlToast && (
          <div className="pointer-events-auto mx-auto max-w-md animate-pop-in">
            <div className="ac-card flex items-start gap-2.5 bg-[#FFFBF0]/96 px-4 py-2.5 text-xs font-semibold text-[#4A3525]">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] text-sm"
                aria-hidden="true"
              >
                🦉
              </span>
              <p className="flex-1 pt-0.5 leading-relaxed">{owlToast}</p>
              <button
                type="button"
                onClick={onDismissOwlToast}
                aria-label="Dismiss tip"
                className="cursor-pointer rounded-full p-1 text-[#7D6452] hover:bg-[#F7EFE0] hover:text-[#4A3525]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM BAR: Nano Banana Beans Bar + Unified Hotel Stars (Left) · Stopwatch / Open Shift CTA (Right, café view only) */}
      <div className="flex flex-nowrap items-end justify-between gap-2">
        {/* BOTTOM-LEFT: Cookie Run Nano Banana Beans Bar + Unified Hotel Stars Pill */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div
            data-testid="beans"
            className="relative inline-flex h-12 items-center"
            title={`${Math.max(0, Math.round(beans)).toLocaleString()} Beans`}
          >
            <UiAssetImg
              src={UI_ASSETS.beansBar}
              alt=""
              className="pointer-events-none h-12 w-auto max-w-[175px] object-contain drop-shadow-[0_3px_0_rgba(74,53,37,0.32)]"
              fallback={<CrCurrencyPill amount={beans} size="md" />}
            />
            <div className="pointer-events-none absolute inset-0 flex items-center gap-1.5 pr-4 pl-2">
              <UiAssetImg
                src={UI_ASSETS.beanMedallion}
                alt=""
                className="h-8 w-8 shrink-0 object-contain drop-shadow-[0_1.5px_0_rgba(74,53,37,0.35)]"
                fallback={<BeanIcon size={24} />}
              />
              <div className="flex items-baseline gap-1">
                <span className="font-display text-lg font-extrabold tracking-tight text-[#4A3525] tabular-nums drop-shadow-[0_1px_0_rgba(255,255,255,0.9)]">
                  {Math.max(0, Math.round(beans)).toLocaleString()}
                </span>
                <span className="text-[10px] font-black tracking-wide text-[#7D6452] uppercase">
                  Beans
                </span>
              </div>
            </div>
          </div>

          <div
            className="cafe-pill flex items-center gap-1.5 bg-[#FFFBF0]/96 px-3 py-1.5 text-xs font-extrabold text-[#4A3525]"
            title={`Steepy Hotel Star Rating ${hotel.stars.toFixed(1)} · Barista Lv.${cafeLevel}`}
          >
            <StarBadgeIcon size={21} />
            <span className="font-display text-sm font-bold tabular-nums">
              {hotel.stars.toFixed(1)}★
            </span>
            <span className="rounded-full border-[1.8px] border-[#4A3525] bg-[#F6C453] px-2 py-0.5 text-[10px] font-black text-[#4A3525]">
              Lv.{cafeLevel}
            </span>
          </div>
        </div>

        {/* BOTTOM-RIGHT (Café View Only): Overcooked Stopwatch / Relax Pill / Open Shift CTA */}
        {cameraViewMode === 'cafe' && (
          <div className="pointer-events-auto flex items-center gap-2">
            {cafeFlow.mode === 'review' && (
              <>
                <div
                  className={`relative flex h-16 w-16 items-center justify-center ${
                    isFinalCountdown ? 'animate-patience-pulse' : ''
                  }`}
                  title="Review Shift Time Remaining"
                >
                  <UiAssetImg
                    src={UI_ASSETS.stopwatch}
                    alt="Shift Stopwatch"
                    className="pointer-events-none h-16 w-16 object-contain drop-shadow-[0_3px_0_rgba(74,53,37,0.35)]"
                    fallback={
                      <div className="ac-card flex h-14 w-14 items-center justify-center rounded-full bg-[#FFFBF0]">
                        <StopwatchIcon size={30} />
                      </div>
                    }
                  />
                  <span
                    className="font-display pointer-events-none absolute bottom-2.5 text-sm font-black tracking-tight text-[#4A3525] tabular-nums"
                    style={{
                      textShadow:
                        '-1.5px -1.5px 0 #FFFDF7, 1.5px -1.5px 0 #FFFDF7, -1.5px 1.5px 0 #FFFDF7, 1.5px 1.5px 0 #FFFDF7',
                    }}
                  >
                    {formatMmSs(remainingSec)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={tap(() => {
                    endCafeShift();
                  })}
                  className="ac-pill-btn cursor-pointer bg-[#F7EFE0] px-3.5 py-2.5 text-xs font-extrabold text-[#4A3525] hover:bg-[#EDE2CE]"
                >
                  End
                </button>

                {seatedOrderedGuests.length > 0 && (
                  <button
                    type="button"
                    onClick={tap(() =>
                      onOpenBrewGuest(seatedOrderedGuests[0].id)
                    )}
                    className="ac-pill-btn flex cursor-pointer items-center gap-2 bg-[#D47452] px-4 py-2.5 text-sm font-bold text-[#FFFBF0]"
                  >
                    <Coffee className="h-4.5 w-4.5" strokeWidth={2.6} />
                    <span>Brew</span>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#F6C453] px-1 text-[11px] font-black text-[#4A3525]">
                      {seatedOrderedGuests.length}
                    </span>
                  </button>
                )}
              </>
            )}

            {cafeFlow.mode === 'relax' && (
              <>
                <button
                  type="button"
                  onClick={tap(onOpenSleep)}
                  title="Relax Mode — untimed & pressure-free. Click to view Sleep & Curfew."
                  className="ac-pill-btn flex cursor-pointer items-center gap-2 bg-[#E9E4FA] px-3.5 py-2 text-xs font-bold text-[#4A3525]"
                >
                  <SleepMoonIcon size={21} />
                  <div className="flex flex-col text-left leading-tight">
                    <span className="font-display text-xs font-bold">Relax</span>
                    <span className="text-[10px] font-extrabold text-[#5B6FA8]">
                      Untimed
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={tap(() => {
                    endCafeShift();
                  })}
                  className="ac-pill-btn cursor-pointer bg-[#F7EFE0] px-3.5 py-2.5 text-xs font-extrabold text-[#4A3525] hover:bg-[#EDE2CE]"
                >
                  Finish
                </button>

                {seatedOrderedGuests.length > 0 && (
                  <button
                    type="button"
                    onClick={tap(() =>
                      onOpenBrewGuest(seatedOrderedGuests[0].id)
                    )}
                    className="ac-pill-btn flex cursor-pointer items-center gap-2 bg-[#6FB07B] px-4 py-2.5 text-sm font-bold text-[#FFFBF0]"
                  >
                    <Coffee className="h-4.5 w-4.5" strokeWidth={2.6} />
                    <span>Brew</span>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#F6C453] px-1 text-[11px] font-black text-[#4A3525]">
                      {seatedOrderedGuests.length}
                    </span>
                  </button>
                )}
              </>
            )}

            {cafeFlow.mode === 'idle' && (
              <button
                type="button"
                onClick={tap(onOpenBrewStation)}
                className="ac-pill-btn flex cursor-pointer items-center gap-2 bg-[#D47452] px-5 py-2.5 text-sm font-bold tracking-wide text-[#FFFBF0] sm:text-base"
              >
                <Coffee className="h-5 w-5" strokeWidth={2.6} />
                <span>Open Shift</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
