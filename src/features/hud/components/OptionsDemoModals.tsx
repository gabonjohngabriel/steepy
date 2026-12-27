import { useRef, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CloudRain,
  Download,
  FastForward,
  FlaskConical,
  Home,
  Moon,
  Music,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  User,
  Volume2,
} from 'lucide-react';
import { playTapSound, type AmbienceMode } from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';
import { BeanIcon } from '@/shared/ui/icons';
import { AcModalShell, CrCurrencyPill } from '@/shared/ui/primitives';

const AMBIENCE_OPTIONS: readonly {
  id: AmbienceMode;
  label: string;
  emoji: string;
}[] = [
  { id: 'off', label: 'Off', emoji: '🔇' },
  { id: 'rain', label: 'Gentle Rain', emoji: '🌧️' },
  { id: 'hearth', label: 'Café Hearth', emoji: '🔥' },
  { id: 'crickets', label: 'Night Crickets', emoji: '🌙' },
] as const;

/* ==========================================================================
   1. Options & Profile Modal
   ========================================================================== */

export interface OptionsModalProps {
  open: boolean;
  onClose: () => void;
  onReturnToTitle: () => void;
}

export function OptionsModal({
  open,
  onClose,
  onReturnToTitle,
}: OptionsModalProps) {
  const profile = useSteepStore((s) => s.profile);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const sfxVolume = useSteepStore((s) => s.sfxVolume);
  const ambienceVolume = useSteepStore((s) => s.ambienceVolume);
  const musicEnabled = useSteepStore((s) => s.musicEnabled);
  const musicVolume = useSteepStore((s) => s.musicVolume);
  const ambienceMode = useSteepStore((s) => s.ambienceMode);
  const geminiApiKey = useSteepStore((s) => s.geminiApiKey);
  const setPlayerName = useSteepStore((s) => s.setPlayerName);
  const toggleSound = useSteepStore((s) => s.toggleSound);
  const setSfxVolume = useSteepStore((s) => s.setSfxVolume);
  const setAmbienceVolume = useSteepStore((s) => s.setAmbienceVolume);
  const toggleMusic = useSteepStore((s) => s.toggleMusic);
  const setMusicVolume = useSteepStore((s) => s.setMusicVolume);
  const setAmbienceMode = useSteepStore((s) => s.setAmbienceMode);
  const setGeminiApiKey = useSteepStore((s) => s.setGeminiApiKey);
  const exportBackupJson = useSteepStore((s) => s.exportBackupJson);
  const importBackupJson = useSteepStore((s) => s.importBackupJson);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    playTapSound(soundEnabled);
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'steepy-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Backup JSON downloaded to your device.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = importBackupJson(text);
    setStatusMsg(
      ok
        ? 'Backup restored successfully!'
        : 'Could not read that backup file — please choose a valid Steepy JSON.'
    );
    e.target.value = '';
  };

  return (
    <AcModalShell
      open={open}
      onClose={() => {
        playTapSound(soundEnabled);
        onClose();
      }}
      title="Options & Profile"
      subtitle="Personalize your innkeeper name, cozy soundscape, and local private backup."
      icon={<User className="h-5 w-5 text-[#D47452]" />}
      accentColor="#FBE4D8"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {/* Nickname */}
        <div>
          <label className="text-xs font-extrabold uppercase tracking-wider text-[#4A3525]">
            Your Café &amp; Hotel Host Name
          </label>
          <input
            type="text"
            maxLength={32}
            value={profile.name}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Traveler"
            className="mt-1.5 w-full rounded-2xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3.5 py-2 text-sm font-bold text-[#4A3525] focus:outline-none focus:ring-2 focus:ring-[#F6C453]"
          />
        </div>

        {/* Background Music Toggle & Volume */}
        <div className="ac-card space-y-2.5 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3525]">
                <Music className="h-3.5 w-3.5 text-[#D47452]" />
                <span>Background Music</span>
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-[#7D6452]">
                Pastoral acoustic loops synced to time of day &amp; Café Lobby.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Background Music"
              aria-checked={musicEnabled}
              onClick={() => toggleMusic()}
              className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-[#4A3525] transition-colors ${
                musicEnabled ? 'bg-[#6FB07B]' : 'bg-[#E2D7C5]'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] transition-transform ${
                  musicEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(musicVolume * 100)}
              onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
              aria-label="Music volume"
              className={`h-2 w-full cursor-pointer accent-[#6FB07B] ${
                musicEnabled ? '' : 'opacity-45'
              }`}
            />
            <span className="w-9 shrink-0 text-right text-xs font-black text-[#4A3525] tabular-nums">
              {Math.round(musicVolume * 100)}%
            </span>
          </div>
          <p className="text-[10.5px] font-semibold text-[#7D6452]">
            CC0 1.0 tracks by Écrivain, cynicmusic &amp; Kistol via OpenGameArt
            (see <code>.licenses/ASSETS.md</code>).
          </p>
        </div>

        {/* Sound Toggle & SFX Volume */}
        <div className="ac-card space-y-2.5 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-[#4A3525]">
                Cozy Sound Effects
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-[#7D6452]">
                Soft pours, chimes, room bells, footsteps, and wooden tap feedback.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Cozy Sound Effects"
              aria-checked={soundEnabled}
              onClick={() => toggleSound()}
              className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-[#4A3525] transition-colors ${
                soundEnabled ? 'bg-[#6FB07B]' : 'bg-[#E2D7C5]'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] transition-transform ${
                  soundEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(sfxVolume * 100)}
              onChange={(e) => setSfxVolume(Number(e.target.value) / 100)}
              onPointerUp={() => playTapSound(soundEnabled)}
              onKeyUp={() => playTapSound(soundEnabled)}
              aria-label="SFX volume"
              className={`h-2 w-full cursor-pointer accent-[#6FB07B] ${
                soundEnabled ? '' : 'opacity-45'
              }`}
            />
            <span className="w-9 shrink-0 text-right text-xs font-black text-[#4A3525] tabular-nums">
              {Math.round(sfxVolume * 100)}%
            </span>
          </div>
        </div>

        {/* 100% Offline Cozy Ambience Selector & Volume */}
        <div className="ac-card space-y-2.5 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3525]">
            <Volume2 className="h-3.5 w-3.5 text-[#5B6FA8]" />
            <span>Cozy Ambience (100% Offline)</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {AMBIENCE_OPTIONS.map((opt) => {
              const active = ambienceMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    setAmbienceMode(opt.id);
                  }}
                  className={`ac-pill-btn flex cursor-pointer items-center justify-center gap-1.5 py-1.5 text-xs font-extrabold ${
                    active
                      ? 'bg-[#F6C453] text-[#4A3525]'
                      : 'bg-[#FFFDF7] text-[#4A3525] hover:bg-[#F8EFE0]'
                  }`}
                >
                  <span aria-hidden="true">{opt.emoji}</span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-extrabold text-[#7D6452]">
              Ambience
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(ambienceVolume * 100)}
              onChange={(e) => setAmbienceVolume(Number(e.target.value) / 100)}
              aria-label="Ambience volume"
              className={`h-2 w-full cursor-pointer accent-[#5B6FA8] ${
                soundEnabled ? '' : 'opacity-45'
              }`}
            />
            <span className="w-9 shrink-0 text-right text-xs font-black text-[#4A3525] tabular-nums">
              {Math.round(ambienceVolume * 100)}%
            </span>
          </div>
        </div>

        {/* Optional Local Gemini API Key */}
        <div className="ac-card space-y-1.5 p-3.5">
          <label
            htmlFor="settings-gemini-key"
            className="block text-xs font-extrabold text-[#4A3525]"
          >
            Gemini API Key (Optional Local Fallback)
          </label>
          <input
            id="settings-gemini-key"
            type="password"
            autoComplete="off"
            value={geminiApiKey}
            onChange={(e) => setGeminiApiKey(e.target.value)}
            placeholder="AIza... (stored only in your browser)"
            className="w-full rounded-xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold text-[#4A3525] focus:border-[#4A3525] focus:outline-none"
          />
          <p className="text-[10.5px] font-semibold text-[#7D6452]">
            App uses the <code>/api/quiz</code> Worker first, then this local
            key if running offline/dev, and falls back to offline question
            generation otherwise. Existing offline-cached modules need{' '}
            <strong>Regenerate with Gemini</strong> in the Modules Shelf.
          </p>
        </div>

        {/* Local JSON Backup / Restore */}
        <div className="ac-card space-y-2.5 p-3.5">
          <div className="text-xs font-extrabold text-[#4A3525]">
            Local Data Backup (100% Private)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="ac-pill-btn flex cursor-pointer items-center justify-center gap-1.5 bg-[#FFFDF7] py-2 text-xs font-extrabold text-[#4A3525]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="ac-pill-btn flex cursor-pointer items-center justify-center gap-1.5 bg-[#FFFDF7] py-2 text-xs font-extrabold text-[#4A3525]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import JSON</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="hidden"
            />
          </div>
          {statusMsg && (
            <p className="text-[11px] font-extrabold text-[#285433]">
              {statusMsg}
            </p>
          )}
        </div>

        {/* Return to Title */}
        <button
          type="button"
          onClick={() => {
            playTapSound(soundEnabled);
            onReturnToTitle();
          }}
          className="ac-pill-btn flex w-full cursor-pointer items-center justify-center gap-2 bg-[#F8EFE0] py-2.5 text-xs font-extrabold text-[#4A3525]"
        >
          <Home className="h-4 w-4" />
          <span>Return to Title Screen</span>
        </button>
      </div>
    </AcModalShell>
  );
}

/* ==========================================================================
   2. Demo Showcase Tools Modal
   ========================================================================== */

export interface DemoModalProps {
  open: boolean;
  onClose: () => void;
}

export function DemoModal({ open, onClose }: DemoModalProps) {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const beans = useSteepStore((s) => s.beans);
  const calm = useSteepStore((s) => s.calm);
  const cafeFlow = useSteepStore((s) => s.cafeFlow);
  const sleepSettings = useSteepStore((s) => s.sleepSettings);
  const simulateBedtimeLock = useSteepStore((s) => s.simulateBedtimeLock);

  const loadFinalsWeekDemo = useSteepStore((s) => s.loadFinalsWeekDemo);
  const loadJudgeDemoPreset = useSteepStore((s) => s.loadJudgeDemoPreset);
  const loadSampleNotes = useSteepStore((s) => s.loadSampleNotes);
  const replayMorningRitual = useSteepStore((s) => s.replayMorningRitual);
  const setSimulateBedtimeLock = useSteepStore((s) => s.setSimulateBedtimeLock);
  const updateSleepSettings = useSteepStore((s) => s.updateSleepSettings);
  const fastForwardShift = useSteepStore((s) => s.fastForwardShift);
  const addDemoBeans = useSteepStore((s) => s.addDemoBeans);
  const demoEditCalendar = useSteepStore((s) => s.demoEditCalendar);
  const demoFastForwardFocusSip = useSteepStore((s) => s.demoFastForwardFocusSip);
  const resetFresh = useSteepStore((s) => s.resetFresh);

  const [note, setNote] = useState<string | null>(null);

  const run = (fn: () => void) => () => {
    playTapSound(soundEnabled);
    fn();
  };

  const btn =
    'ac-pill-btn flex w-full cursor-pointer items-center justify-center gap-2 py-2.5 px-3 text-xs font-extrabold';

  return (
    <AcModalShell
      open={open}
      onClose={() => {
        playTapSound(soundEnabled);
        onClose();
      }}
      title="Demo Showcase Tools"
      subtitle="1-click judge shortcuts for Morning Ritual, Finals Week, Hotel, Quizzes & Bedtime Curfew."
      icon={<FlaskConical className="h-5 w-5 text-[#D47452]" />}
      accentColor="#FFF1B8"
      maxWidthClass="max-w-md"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <CrCurrencyPill amount={beans} size="sm" />
        <span className="rounded-full border-2 border-[#4A3525]/35 bg-[#F8EFE0] px-3 py-1 text-xs font-extrabold text-[#4A3525]">
          Calm {Math.round(calm)}% · Shift: {cafeFlow.mode}
        </span>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={run(() => {
            loadJudgeDemoPreset();
            setNote(
              'Loaded 3-floor automated Hotel, Overcooked! Café shift, 7-day Clinical Report, OOP PDF cards, and 240 Beans!'
            );
            onClose();
          })}
          className={`${btn} bg-[#2F7268] py-3 text-sm text-[#FFFBF0]`}
        >
          <FlaskConical className="h-4.5 w-4.5" /> 1-Click Judge Demo (3F Hotel + Café + Clinical)
        </button>

        <button
          type="button"
          onClick={run(() => {
            loadFinalsWeekDemo();
            setNote(
              'Loaded Finals Week schedule, 7-day sleep logs, Q&A notes, and 120 Beans!'
            );
            onClose();
          })}
          className={`${btn} bg-[#6FB07B] py-2.5 text-xs text-[#FFFBF0]`}
        >
          <Sparkles className="h-4 w-4" /> Load Finals Week Demo (120 Beans + Notes)
        </button>

        <button
          type="button"
          onClick={run(() => {
            replayMorningRitual();
            onClose();
          })}
          className={`${btn} bg-[#FFF1B8] text-[#4A3525]`}
        >
          <Sun className="h-4 w-4 text-[#D47452]" /> Replay Morning Sleep &amp; Today&apos;s Plan
        </button>

        <button
          type="button"
          onClick={run(() => {
            loadSampleNotes();
            setNote('Added 3 sample Study & Sleep Notes with Q&A cards to your shelf.');
          })}
          className={`${btn} bg-[#FFFDF7] text-[#4A3525]`}
        >
          <BookOpen className="h-4 w-4 text-[#5B6FA8]" /> Add Sample Study Notes (Q&amp;A Ready)
        </button>

        <button
          type="button"
          onClick={run(() => {
            const next = !simulateBedtimeLock;
            if (next && sleepSettings.judgeOverride) {
              updateSleepSettings({ judgeOverride: false });
            }
            setSimulateBedtimeLock(next);
            setNote(
              next
                ? 'Bedtime Curfew simulated ("Steepy Closed" active).'
                : 'Bedtime Curfew simulation turned off.'
            );
            if (next) onClose();
          })}
          className={`${btn} ${
            simulateBedtimeLock
              ? 'bg-[#5B6FA8] text-[#FFFBF0]'
              : 'bg-[#ECE7FA] text-[#4A3525]'
          }`}
        >
          <Moon className="h-4 w-4" />{' '}
          {simulateBedtimeLock
            ? 'Exit Simulated Bedtime Lock'
            : 'Simulate Bedtime Lock'}
        </button>

        <button
          type="button"
          onClick={run(() => {
            const nextOverride = !sleepSettings.judgeOverride;
            updateSleepSettings({ judgeOverride: nextOverride });
            setNote(
              nextOverride
                ? 'Judge Bedtime Override ON (shifts always open).'
                : 'Judge Bedtime Override OFF (real bedtime enforced).'
            );
          })}
          className={`${btn} ${
            sleepSettings.judgeOverride
              ? 'bg-[#F6C453] text-[#4A3525]'
              : 'bg-[#FFFDF7] text-[#4A3525]'
          }`}
        >
          <ShieldCheck className="h-4 w-4" /> Judge Bedtime Override:{' '}
          {sleepSettings.judgeOverride ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          onClick={run(() => {
            if (cafeFlow.mode === 'idle') {
              setNote('Start a Review or Relax shift at the Brew Counter first!');
              return;
            }
            fastForwardShift();
            setNote('Shift fast-forwarded — Cozy Paper Receipt incoming!');
            onClose();
          })}
          className={`${btn} bg-[#FFF1B8] text-[#4A3525]`}
        >
          <FastForward className="h-4 w-4" /> Fast-Forward Active Shift
        </button>

        <button
          type="button"
          onClick={run(() => {
            useSteepStore.setState({ calm: 25 });
            setNote('Calm set to 25% — breathing nudge is now active.');
          })}
          className={`${btn} bg-[#FBE4D8] text-[#7D3A22]`}
        >
          <CloudRain className="h-4 w-4" /> Simulate Low Calm (25%)
        </button>

        <button
          type="button"
          onClick={run(() => {
            addDemoBeans(100);
            setNote('Added +100 Demo Beans!');
          })}
          className={`${btn} bg-[#F6C453] text-[#4A3525]`}
        >
          <BeanIcon size={16} /> +100 Demo Beans
        </button>

        <hr className="ac-dashed-divider my-2" />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={run(() => setNote(demoEditCalendar()))}
            className={`${btn} bg-[#FFFDF7] text-[#4A3525]`}
          >
            <CalendarClock className="h-3.5 w-3.5" /> Edit Calendar
          </button>

          <button
            type="button"
            onClick={run(() => {
              demoFastForwardFocusSip();
              setNote('Focus Sip fast-forwarded to finish.');
            })}
            className={`${btn} bg-[#FFFDF7] text-[#4A3525]`}
          >
            <FastForward className="h-3.5 w-3.5" /> End Focus Sip
          </button>
        </div>

        <button
          type="button"
          onClick={run(() => {
            resetFresh();
            onClose();
          })}
          className={`${btn} bg-[#FCE4E8] text-[#8E3245]`}
        >
          <RotateCcw className="h-4 w-4" /> Reset Fresh (Day 1)
        </button>
      </div>

      {note && (
        <p
          className="mt-3 rounded-xl bg-[#E1F2E4] px-3 py-2 text-xs font-extrabold text-[#285433]"
          role="status"
        >
          {note}
        </p>
      )}
    </AcModalShell>
  );
}
