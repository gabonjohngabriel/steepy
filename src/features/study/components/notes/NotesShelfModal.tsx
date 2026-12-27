import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Edit3,
  FileText,
  HelpCircle,
  Pin,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { QuizFormat, StudyNote, StudyNoteCategory } from '../../types/study.types';
import { deleteModuleBlob, saveModuleBlob } from '@/shared/utils/moduleStorage';
import { extractAllQuizQuestions } from '../../engine/noteQuizEngine';
import { CURATED_CALM_NOTES } from '../../engine/notesData';
import { SAMPLE_PDF_NAME, makeSampleStatisticsPdf } from '../../engine/samplePdf';
import { playCareChime, playTapSound } from '@/shared/utils/sound';
import { suggestModuleId } from '@/features/wellness';
import {
  GRATITUDE_REWARD_BEANS,
  MIN_SIP_MINUTES,
  NOTE_READ_BEANS,
  NOTE_READ_CALM_BOOST,
  getLocalDateKey,
  useSteepStore,
} from '@/store/useSteepStore';
import {
  BeanIcon,
  CalmLeafIcon,
  NotesBookIcon,
  SleepMoonIcon,
  StudiesIcon,
} from '@/shared/ui/icons';
import { AcModalShell } from '@/shared/ui/primitives';
import { PracticePanel } from '../PracticePanel';
import {
  CALM_GUIDE_TIPS,
  CATEGORY_META,
  EMPTY_READ_REWARD_DATES,
  QA_FORMAT_META,
  SIP_CHOICES,
  keywordsFromName,
  newModuleId,
  type NotesShelfTab,
} from './notesMeta';

export interface NotesShelfModalProps {
  open: boolean;
  pickForEventId?: string | null;
  initialTab?: NotesShelfTab;
  onClose: () => void;
  onSipStarted: () => void;
}

export function NotesShelfModal({
  open,
  pickForEventId = null,
  initialTab = 'study',
  onClose,
  onSipStarted,
}: NotesShelfModalProps) {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);

  // Study notes, pinning & Q&A slice
  const studyNotes = useSteepStore((s) => s.studyNotes);
  const readNoteIds = useSteepStore((s) => s.readNoteIds);
  const readRewardDates = useSteepStore(
    (s) =>
      (s as unknown as { readRewardDates?: Record<string, string> })
        .readRewardDates ?? EMPTY_READ_REWARD_DATES
  );
  const pinnedNoteId = useSteepStore((s) => s.pinnedNoteId);
  const setPinnedNoteId = useSteepStore((s) => s.setPinnedNoteId);
  const addStudyNote = useSteepStore((s) => s.addStudyNote);
  const updateStudyNote = useSteepStore((s) => s.updateStudyNote);
  const deleteStudyNote = useSteepStore((s) => s.deleteStudyNote);
  const addNoteQaCard = useSteepStore((s) => s.addNoteQaCard);
  const deleteNoteQaCard = useSteepStore((s) => s.deleteNoteQaCard);
  const markNoteRead = useSteepStore((s) => s.markNoteRead);
  const loadSampleNotes = useSteepStore((s) => s.loadSampleNotes);

  // PDF modules & orders slice
  const shelf = useSteepStore((s) => s.shelf);
  const orders = useSteepStore((s) => s.taskOrders);
  const moduleQuestions = useSteepStore((s) => s.moduleQuestions);
  const moduleTextless = useSteepStore((s) => s.moduleTextless);
  const moduleQuizMeta = useSteepStore((s) => s.moduleQuizMeta);
  const addModule = useSteepStore((s) => s.addModule);
  const removeModule = useSteepStore((s) => s.removeModule);
  const setModuleKeywords = useSteepStore((s) => s.setModuleKeywords);
  const generateModuleQuestions = useSteepStore(
    (s) => s.generateModuleQuestions
  );
  const startFocusSip = useSteepStore((s) => s.startFocusSip);

  // Gratitude / future-self notes slice
  const gratitudeNotes = useSteepStore((s) => s.gratitudeNotes);
  const addGratitudeNote = useSteepStore((s) => s.addGratitudeNote);

  const [tab, setTab] = useState<NotesShelfTab>(
    pickForEventId ? 'pdfs' : initialTab
  );

  // Study notes reader & editor state
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<'none' | 'create' | 'edit'>(
    'none'
  );
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<StudyNoteCategory>('study');
  const [draftTags, setDraftTags] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [noteToast, setNoteToast] = useState<string | null>(null);

  // Q&A Card builder state (inside reader/editor)
  const [showQaBuilder, setShowQaBuilder] = useState(false);
  const [qaFormat, setQaFormat] = useState<QuizFormat>('multiple_choice');
  const [qaPrompt, setQaPrompt] = useState('');
  const [qaAnswer, setQaAnswer] = useState('');
  const [qaChoicesRaw, setQaChoicesRaw] = useState('');

  // Curated calm note expanded reader
  const [selectedCuratedId, setSelectedCuratedId] = useState<string | null>(
    null
  );
  const [futureSelfText, setFutureSelfText] = useState('');
  const [calmToast, setCalmToast] = useState<string | null>(null);

  // PDF upload state
  const [minutes, setMinutes] = useState<number>(MIN_SIP_MINUTES);
  const [pdfMessage, setPdfMessage] = useState<string | null>(null);
  const [generatingIds, setGeneratingIds] = useState<Record<string, boolean>>(
    {}
  );
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab(pickForEventId ? 'pdfs' : initialTab);
      setSelectedNoteId(null);
      setEditorMode('none');
      setShowQaBuilder(false);
      setSelectedCuratedId(null);
      setNoteToast(null);
      setCalmToast(null);
      setPdfMessage(null);
    }
  }, [open, pickForEventId, initialTab]);

  // Auto-generate questions for existing PDF modules on first open of the shelf
  useEffect(() => {
    if (!open || shelf.length === 0) return;
    const missing = shelf.filter(
      (m) =>
        moduleQuestions[m.id] === undefined &&
        !moduleTextless[m.id] &&
        !generatingIds[m.id]
    );
    if (missing.length === 0) return;

    let cancelled = false;
    for (const mod of missing) {
      setGeneratingIds((prev) => ({ ...prev, [mod.id]: true }));
      void generateModuleQuestions(mod.id).finally(() => {
        if (!cancelled) {
          setGeneratingIds((prev) => {
            const next = { ...prev };
            delete next[mod.id];
            return next;
          });
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [open, shelf, moduleQuestions, moduleTextless, generatingIds, generateModuleQuestions]);

  const selectedNote = useMemo(
    () => studyNotes.find((n) => n.id === selectedNoteId) ?? null,
    [studyNotes, selectedNoteId]
  );

  const selectedCurated = useMemo(
    () => CURATED_CALM_NOTES.find((n) => n.id === selectedCuratedId) ?? null,
    [selectedCuratedId]
  );

  const pdfQuestionCount = useMemo(
    () =>
      Object.values(moduleQuestions).reduce((sum, qs) => sum + qs.length, 0),
    [moduleQuestions]
  );

  const quizQuestionCount = useMemo(
    () => extractAllQuizQuestions(studyNotes, orders).length + pdfQuestionCount,
    [studyNotes, orders, pdfQuestionCount]
  );

  const order = pickForEventId
    ? orders.find((o) => o.eventId === pickForEventId)
    : undefined;

  const suggestedId = useMemo(
    () => (order ? (order.moduleId ?? suggestModuleId(order, shelf)) : null),
    [order, shelf]
  );

  const readSet = useMemo(() => new Set(readNoteIds), [readNoteIds]);
  const todayKey = getLocalDateKey(new Date());
  const isRewardedToday = (noteId: string) =>
    readRewardDates[noteId] === todayKey;

  // ── Study Note handlers ─────────────────────────────────────────────
  const openCreateEditor = () => {
    playTapSound(soundEnabled);
    setSelectedNoteId(null);
    setShowQaBuilder(false);
    setDraftTitle('');
    setDraftCategory('study');
    setDraftTags('');
    setDraftContent('');
    setEditorMode('create');
    setNoteToast(null);
  };

  const openEditEditor = (note: StudyNote) => {
    playTapSound(soundEnabled);
    setDraftTitle(note.title);
    setDraftCategory(note.category);
    setDraftTags(note.tags.join(', '));
    setDraftContent(note.content);
    setSelectedNoteId(note.id);
    setShowQaBuilder(false);
    setEditorMode('edit');
    setNoteToast(null);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = draftTitle.trim();
    const cleanContent = draftContent.trim();
    if (!cleanTitle || !cleanContent) return;

    const tags = draftTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (editorMode === 'edit' && selectedNoteId) {
      updateStudyNote(selectedNoteId, {
        title: cleanTitle,
        content: cleanContent,
        category: draftCategory,
        tags,
      });
      playCareChime(soundEnabled);
      setEditorMode('none');
      setNoteToast('Note updated!');
    } else {
      const created = addStudyNote(cleanTitle, cleanContent, draftCategory, tags);
      playCareChime(soundEnabled);
      setEditorMode('none');
      if (created) {
        setSelectedNoteId(created.id);
      }
      setNoteToast('Saved to your Study Notes!');
    }
  };

  const handleDeleteNote = (id: string) => {
    playTapSound(soundEnabled);
    deleteStudyNote(id);
    if (selectedNoteId === id) {
      setSelectedNoteId(null);
    }
    setEditorMode('none');
    setNoteToast('Note removed.');
  };

  const handleTogglePin = (noteId: string) => {
    playTapSound(soundEnabled);
    if (pinnedNoteId === noteId) {
      setPinnedNoteId(null);
      setNoteToast('Unpinned from Brew Counter.');
    } else {
      setPinnedNoteId(noteId);
      setNoteToast('Pinned to Brew Counter — it will appear while you brew!');
    }
  };

  const handleAddQaCard = (e: React.FormEvent, noteId: string) => {
    e.preventDefault();
    const cleanPrompt = qaPrompt.trim();
    const cleanAnswer = qaAnswer.trim();
    if (!cleanPrompt || !cleanAnswer) return;

    let choices: string[] | undefined;
    if (qaFormat === 'multiple_choice') {
      const parsed = qaChoicesRaw
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      const unique = Array.from(new Set([cleanAnswer, ...parsed]));
      choices = unique.slice(0, 4);
    }

    const added = addNoteQaCard(noteId, {
      format: qaFormat,
      prompt: cleanPrompt,
      answer: cleanAnswer,
      choices,
    });
    if (!added) return;

    playCareChime(soundEnabled);
    setQaPrompt('');
    setQaAnswer('');
    setQaChoicesRaw('');
    setShowQaBuilder(false);
    setNoteToast('Q&A Card added to your quiz pool!');
  };

  const handleDeleteQaCard = (noteId: string, cardId: string) => {
    playTapSound(soundEnabled);
    deleteNoteQaCard(noteId, cardId);
    setNoteToast('Q&A Card removed.');
  };

  const handleMarkNoteRead = (noteId: string, source: 'study' | 'calm') => {
    if (isRewardedToday(noteId)) {
      const msg =
        "Already claimed today's read reward — feel free to re-read anytime!";
      if (source === 'study') {
        setNoteToast(msg);
      } else {
        setCalmToast(msg);
      }
      return;
    }
    const res = markNoteRead(noteId) as {
      beansAwarded: number;
      calmDelta: number;
      alreadyRewardedToday?: boolean;
    };
    const claimedAlready =
      Boolean(res.alreadyRewardedToday) || res.beansAwarded === 0;
    const msg = claimedAlready
      ? "Already claimed today's read reward — feel free to re-read anytime!"
      : `Marked read! +${res.calmDelta} Calm · +${res.beansAwarded} Beans`;
    if (!claimedAlready) {
      playCareChime(soundEnabled);
    }
    if (source === 'study') {
      setNoteToast(msg);
    } else {
      setCalmToast(msg);
    }
  };

  const handleLoadSamples = () => {
    playCareChime(soundEnabled);
    loadSampleNotes();
    setNoteToast('Loaded 3 cozy sample notes with Q&A cards!');
  };

  // ── Future-self note handler ────────────────────────────────────────
  const handleAddFutureSelf = (e: React.FormEvent) => {
    e.preventDefault();
    if (!futureSelfText.trim()) return;
    const res = addGratitudeNote('gratitude', futureSelfText.trim());
    if (!res) return;
    playCareChime(soundEnabled);
    setFutureSelfText('');
    setCalmToast(
      `Saved note to future self! +${res.beansAwarded} Beans · +${res.calmDelta} Calm`
    );
  };

  // ── PDF module handlers (preserved from ModuleShelfModal) ───────────
  const addFile = async (file: File | Blob, name: string) => {
    const id = newModuleId();
    await saveModuleBlob(id, file);
    addModule({
      id,
      name,
      sizeBytes: file.size,
      keywords: keywordsFromName(name),
      addedAt: new Date().toISOString(),
    });
    setGeneratingIds((prev) => ({ ...prev, [id]: true }));
    try {
      return await generateModuleQuestions(id);
    } finally {
      setGeneratingIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    try {
      let added = 0;
      let textlessCount = 0;
      for (const file of files) {
        if (
          file.type !== 'application/pdf' &&
          !file.type.startsWith('text/') &&
          !/\.(pdf|txt|md)$/i.test(file.name)
        ) {
          continue;
        }
        const res = await addFile(file, file.name);
        added += 1;
        if (res.textless) textlessCount += 1;
      }
      if (added === 0) {
        setPdfMessage('Please choose PDF, TXT, or MD files.');
      } else if (textlessCount === added) {
        setPdfMessage('No readable text in this module');
      } else {
        setPdfMessage(
          `Added ${added} module${added > 1 ? 's' : ''} to your shelf.`
        );
      }
    } catch (err) {
      setPdfMessage(
        err instanceof Error ? err.message : 'Could not store that file.'
      );
    }
  };

  const handleSamplePdf = async () => {
    try {
      await addFile(makeSampleStatisticsPdf(), SAMPLE_PDF_NAME);
      playCareChime(soundEnabled);
      setPdfMessage('Sample PDF added with quiz questions ready!');
    } catch (err) {
      setPdfMessage(
        err instanceof Error ? err.message : 'Could not store the sample.'
      );
    }
  };

  const handleRegenerateModule = async (id: string, name: string) => {
    playTapSound(soundEnabled);
    setGeneratingIds((prev) => ({ ...prev, [id]: true }));
    setPdfMessage(`Generating Gemini questions for "${name}"…`);
    try {
      const res = await generateModuleQuestions(id);
      if (res.textless) {
        setPdfMessage(`No readable text found in "${name}".`);
      } else if (
        res.backend === 'worker_gemini' ||
        res.backend === 'direct_gemini'
      ) {
        const label =
          res.backend === 'worker_gemini' ? 'Gemini Worker' : 'Gemini Direct';
        setPdfMessage(
          `Generated ${res.count} Gemini question${res.count === 1 ? '' : 's'} for "${name}" (${label}).`
        );
      } else {
        setPdfMessage(
          `Fell back to ${res.count} offline question${res.count === 1 ? '' : 's'} for "${name}"${res.error ? ` — ${res.error}` : ''}.`
        );
      }
    } finally {
      setGeneratingIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleRemovePdf = async (id: string) => {
    playTapSound(soundEnabled);
    removeModule(id);
    try {
      await deleteModuleBlob(id);
    } catch {
      // Stray blob cleanup failure is harmless.
    }
  };

  const handleStartSip = (moduleId: string) => {
    if (!pickForEventId) return;
    playTapSound(soundEnabled);
    if (startFocusSip(pickForEventId, moduleId, minutes)) {
      onSipStarted();
      onClose();
    }
  };

  const tabs: {
    id: NotesShelfTab;
    label: string;
    count?: number;
    accent: string;
  }[] = [
    {
      id: 'study',
      label: 'Study Notes',
      count: studyNotes.length,
      accent: '#FFF1B8',
    },
    {
      id: 'pdfs',
      label: 'PDF Modules',
      count: shelf.length,
      accent: '#FCE2D6',
    },
    {
      id: 'practice',
      label: 'Practice',
      count: quizQuestionCount,
      accent: '#E8E0FA',
    },
    {
      id: 'calm',
      label: 'Calm & Sleep',
      count: CURATED_CALM_NOTES.length,
      accent: '#DCF0E0',
    },
  ];

  const renderQaSection = (note: StudyNote) => {
    const qaCards = note.qaCards ?? [];
    return (
      <div className="space-y-2.5 rounded-2xl border-2 border-[#4A3525]/25 bg-[#FFF9EA] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <HelpCircle className="h-4 w-4 text-[#D47452]" />
            <h4 className="font-display text-sm font-bold text-[#4A3525]">
              Q&amp;A Quiz Cards ({qaCards.length})
            </h4>
          </div>
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              setShowQaBuilder((v) => !v);
            }}
            className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFF1B8] px-3 py-1 text-xs font-extrabold text-[#4A3525]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showQaBuilder ? 'Close Builder' : '+ Add Q&A Card'}</span>
          </button>
        </div>

        {showQaBuilder && (
          <form
            onSubmit={(e) => handleAddQaCard(e, note.id)}
            className="space-y-2.5 rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] p-3"
          >
            <div>
              <span className="block text-[10px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                Question Format
              </span>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {(
                  [
                    'multiple_choice',
                    'fill_blank',
                    'identification',
                  ] as const
                ).map((fmt) => {
                  const meta = QA_FORMAT_META[fmt];
                  const active = qaFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setQaFormat(fmt);
                      }}
                      style={{
                        backgroundColor: active ? meta.bg : '#FFFBF0',
                      }}
                      className={`ac-pill-btn cursor-pointer px-2 py-1 text-[11px] font-extrabold ${
                        active ? 'text-[#4A3525]' : 'text-[#7D6452]'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[10px] font-semibold text-[#7D6452]">
                {QA_FORMAT_META[qaFormat].hint}
              </p>
            </div>

            <div>
              <label className="block text-[10px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                Prompt / Question
              </label>
              <input
                type="text"
                required
                value={qaPrompt}
                onChange={(e) => setQaPrompt(e.target.value)}
                placeholder={
                  qaFormat === 'fill_blank'
                    ? 'e.g., Dijkstra uses a _____ to pick the next closest vertex.'
                    : 'e.g., Which algorithm handles negative edge weights?'
                }
                className="mt-1 w-full rounded-xl border-2 border-[#4A3525]/80 bg-[#FFFBF0] px-3 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/60 focus:border-[#4A3525] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                Correct Answer
              </label>
              <input
                type="text"
                required
                value={qaAnswer}
                onChange={(e) => setQaAnswer(e.target.value)}
                placeholder={
                  qaFormat === 'fill_blank'
                    ? 'e.g., min-heap'
                    : 'e.g., Bellman-Ford'
                }
                className="mt-1 w-full rounded-xl border-2 border-[#4A3525]/80 bg-[#FFFBF0] px-3 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/60 focus:border-[#4A3525] focus:outline-none"
              />
            </div>

            {qaFormat === 'multiple_choice' && (
              <div>
                <label className="block text-[10px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                  Other Choices (comma separated, up to 3)
                </label>
                <input
                  type="text"
                  value={qaChoicesRaw}
                  onChange={(e) => setQaChoicesRaw(e.target.value)}
                  placeholder="e.g., BFS, Prim's, Kruskal's"
                  className="mt-1 w-full rounded-xl border-2 border-[#4A3525]/80 bg-[#FFFBF0] px-3 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/60 focus:border-[#4A3525] focus:outline-none"
                />
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-4 py-1.5 text-xs font-extrabold text-[#FFFBF0]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Save Q&amp;A Card</span>
              </button>
            </div>
          </form>
        )}

        {qaCards.length === 0 ? (
          <p className="text-[11px] font-semibold text-[#7D6452]">
            No custom Q&amp;A cards yet — add one above to quiz yourself during
            café brews and hotel Room Bells!
          </p>
        ) : (
          <ul className="space-y-1.5">
            {qaCards.map((card) => {
              const fmtMeta = QA_FORMAT_META[card.format];
              return (
                <li
                  key={card.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-[#4A3525]/25 bg-[#FFFDF7] px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        style={{
                          backgroundColor: fmtMeta.bg,
                          color: fmtMeta.text,
                        }}
                        className="rounded-full border border-[#4A3525]/60 px-2 py-0.5 text-[10px] font-extrabold uppercase"
                      >
                        {fmtMeta.shortLabel}
                      </span>
                      <span className="font-bold text-[#4A3525]">
                        {card.prompt}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-[#245130]">
                      Answer: <span className="font-extrabold">{card.answer}</span>
                      {card.choices && card.choices.length > 0 && (
                        <span className="ml-1.5 text-[#7D6452]">
                          ({card.choices.join(' · ')})
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete Q&A card"
                    onClick={() => handleDeleteQaCard(note.id, card.id)}
                    className="shrink-0 cursor-pointer rounded-full p-1 text-[#8E3C22] hover:bg-[#FCE8DF]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  return (
    <AcModalShell
      open={open}
      onClose={onClose}
      title="Notes & Study Shelf"
      subtitle="Pin a study sheet to the Brew Counter & turn notes into cozy quizzes."
      icon={<NotesBookIcon size={26} />}
      accentColor="#FFF1B8"
      maxWidthClass="max-w-2xl"
    >
      {/* Calm pause banner + live quiz pool pill */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#4A3525] bg-[#EAF6EC] px-3.5 py-2 text-xs font-bold text-[#245130] shadow-[0_2px_0_rgba(74,53,37,0.16)]">
        <div className="flex items-center gap-2">
          <CalmLeafIcon size={18} className="shrink-0" />
          <span>Shift timers are paused while you read.</span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border-[1.8px] border-[#4A3525] bg-[#FFF1B8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#4A3525]">
          <Sparkles className="h-3 w-3 text-[#D47452]" />
          <span>{quizQuestionCount} Quiz Questions Ready</span>
        </span>
      </div>

      {/* Animal Crossing wavy scalloped tabs (.ac-scalloped-tabs) */}
      <div
        role="tablist"
        aria-label="Notes shelf sections"
        className="ac-scalloped-tabs mb-4 grid w-full grid-cols-4"
      >
        {tabs.map((t) => {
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
              style={{
                backgroundColor: active ? t.accent : 'transparent',
              }}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-extrabold transition-all sm:text-sm ${
                active
                  ? 'border-2 border-[#4A3525] text-[#4A3525] shadow-[0_2.5px_0_#4A3525]'
                  : 'text-[#7D6452] hover:text-[#4A3525]'
              }`}
            >
              <span className="truncate">{t.label}</span>
              {t.count !== undefined && (
                <span className="inline-flex min-w-[20px] items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#FFFDF7] px-1.5 text-[10px] font-extrabold text-[#4A3525]">
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ═══════════════════ TAB 1: STUDY NOTES ═══════════════════ */}
      {tab === 'study' && (
        <div className="space-y-3">
          {noteToast && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 rounded-2xl border-2 border-[#4A3525] bg-[#DCF0E0] px-3.5 py-2 text-xs font-extrabold text-[#245130]"
            >
              <Check className="h-4 w-4 shrink-0" />
              <span>{noteToast}</span>
            </motion.div>
          )}

          {editorMode !== 'none' ? (
            /* Create / Edit Note Form */
            <div className="space-y-3">
              <form
                onSubmit={handleSaveNote}
                className="ac-card space-y-3 bg-[#FFFDF7] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#4A3525]">
                    {editorMode === 'edit' ? 'Edit Note' : 'New Study Note'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound(soundEnabled);
                      setEditorMode('none');
                    }}
                    className="ac-pill-btn cursor-pointer bg-[#FFFBF0] px-3 py-1 text-xs font-bold text-[#7D6452]"
                  >
                    Cancel
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={90}
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="e.g., Bio 101 — Cell Respiration Summary"
                    className="mt-1 w-full rounded-xl border-2 border-[#4A3525] bg-[#FFFBF0] px-3 py-2 text-sm font-bold text-[#4A3525] placeholder:text-[#7D6452]/60 focus:ring-2 focus:ring-[#F6C453] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <span className="block text-[11px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                      Category
                    </span>
                    <div className="mt-1 flex gap-1.5">
                      {(['study', 'calm', 'sleep'] as const).map((cat) => {
                        const meta = CATEGORY_META[cat];
                        const active = draftCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              playTapSound(soundEnabled);
                              setDraftCategory(cat);
                            }}
                            style={{
                              backgroundColor: active ? meta.bg : '#FFFBF0',
                            }}
                            className={`ac-pill-btn flex-1 cursor-pointer px-2.5 py-1 text-xs font-bold ${
                              active ? 'text-[#4A3525]' : 'text-[#7D6452]'
                            }`}
                          >
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                      Tags (comma separated)
                    </label>
                    <input
                      type="text"
                      value={draftTags}
                      onChange={(e) => setDraftTags(e.target.value)}
                      placeholder="Finals, Chapter 4"
                      className="mt-1 w-full rounded-xl border-2 border-[#4A3525] bg-[#FFFBF0] px-3 py-1.5 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/60 focus:ring-2 focus:ring-[#F6C453] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                    Notes (plain text or markdown)
                  </label>
                  <textarea
                    required
                    rows={5}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    placeholder="Jot key formulas, definitions (Term: Definition), or reminders..."
                    className="mt-1 w-full resize-y rounded-xl border-2 border-[#4A3525] bg-[#FFFBF0] px-3 py-2 text-sm leading-relaxed font-semibold text-[#4A3525] placeholder:text-[#7D6452]/60 focus:ring-2 focus:ring-[#F6C453] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-5 py-2 text-xs font-bold text-[#FFFBF0]"
                  >
                    <Check className="h-4 w-4" />
                    <span>
                      {editorMode === 'edit' ? 'Save Changes' : 'Save Note'}
                    </span>
                  </button>
                </div>
              </form>

              {editorMode === 'edit' && selectedNote && renderQaSection(selectedNote)}
            </div>
          ) : selectedNote ? (
            /* Clean Warm Reader View + Q&A Builder */
            <div className="ac-card space-y-4 bg-[#FFFDF7] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    setSelectedNoteId(null);
                    setShowQaBuilder(false);
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFFBF0] px-3 py-1 text-xs font-bold text-[#4A3525]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>All Notes</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleTogglePin(selectedNote.id)}
                    className={`ac-pill-btn inline-flex cursor-pointer items-center gap-1 px-3 py-1 text-xs font-extrabold ${
                      pinnedNoteId === selectedNote.id
                        ? 'bg-[#F6C453] text-[#4A3525]'
                        : 'bg-[#FFFBF0] text-[#7D6452]'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span>
                      {pinnedNoteId === selectedNote.id
                        ? 'Pinned to Brew Counter'
                        : 'Pin to Brew Counter'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditEditor(selectedNote)}
                    className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FFF1B8] px-3 py-1 text-xs font-bold text-[#4A3525]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${selectedNote.title}`}
                    onClick={() => handleDeleteNote(selectedNote.id)}
                    className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FCE8DF] px-2.5 py-1 text-xs font-bold text-[#8E3C22]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    style={{
                      backgroundColor: CATEGORY_META[selectedNote.category].bg,
                      color: CATEGORY_META[selectedNote.category].text,
                    }}
                    className="rounded-full border-[1.5px] border-[#4A3525] px-2.5 py-0.5 text-[10px] font-extrabold uppercase"
                  >
                    {CATEGORY_META[selectedNote.category].label}
                  </span>
                  {selectedNote.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[#4A3525]/35 bg-[#FFFBF0] px-2 py-0.5 text-[10px] font-bold text-[#7D6452]"
                    >
                      #{tag}
                    </span>
                  ))}
                  {selectedNote.readCount > 0 && (
                    <span className="rounded-full border border-[#4A3525]/35 bg-[#EAF6EC] px-2 py-0.5 text-[10px] font-extrabold text-[#245130]">
                      Read {selectedNote.readCount}×
                    </span>
                  )}
                </div>

                <h3 className="font-display mt-2 text-lg font-bold text-[#4A3525] sm:text-xl">
                  {selectedNote.title}
                </h3>
              </div>

              <hr className="ac-dashed-divider" />

              <div className="whitespace-pre-wrap rounded-2xl border-2 border-[#4A3525]/15 bg-[#FFFBF0] p-4 text-sm leading-relaxed font-semibold text-[#4A3525]">
                {selectedNote.content}
              </div>

              {/* Custom Q&A Cards Section */}
              {renderQaSection(selectedNote)}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-bold text-[#7D6452]">
                  Updated{' '}
                  {new Date(selectedNote.updatedAt).toLocaleDateString()}
                </span>
                {isRewardedToday(selectedNote.id) ? (
                  <button
                    type="button"
                    disabled
                    className="ac-pill-btn inline-flex cursor-not-allowed items-center gap-1.5 border-[#4A3525]/35 bg-[#DCE9DE] px-4 py-2 text-xs font-extrabold text-[#496950] opacity-90"
                  >
                    <span>✓ Read Today (Reward Claimed)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMarkNoteRead(selectedNote.id, 'study')}
                    className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#F6C453] px-4 py-2 text-xs font-extrabold text-[#4A3525]"
                  >
                    <CalmLeafIcon size={16} />
                    <span>
                      Mark Read (+{NOTE_READ_CALM_BOOST} Calm, +{NOTE_READ_BEANS}{' '}
                      Beans)
                    </span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Study Notes List */
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#7D6452]">
                  Click a note to read or add Q&amp;A cards. Pin any note to see
                  it right inside the Brew Counter!
                </p>
                <button
                  type="button"
                  onClick={openCreateEditor}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-3.5 py-1.5 text-xs font-bold text-[#FFFBF0]"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Note</span>
                </button>
              </div>

              {studyNotes.length === 0 ? (
                <div className="ac-card flex flex-col items-center gap-3 bg-[#FFFDF7] p-6 text-center">
                  <NotesBookIcon size={38} />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#4A3525]">
                      Your notebook is fresh and waiting
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-[#7D6452]">
                      Write a quick study card or load our cozy sample notes to
                      unlock brew-time quizzes.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadSamples}
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#F6C453] px-4 py-2 text-xs font-extrabold text-[#4A3525]"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Load Sample Notes</span>
                    </button>
                    <button
                      type="button"
                      onClick={openCreateEditor}
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFFBF0] px-4 py-2 text-xs font-bold text-[#4A3525]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Write First Note</span>
                    </button>
                  </div>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {studyNotes.map((note) => {
                    const meta = CATEGORY_META[note.category];
                    const isRead =
                      readSet.has(note.id) || note.readCount > 0;
                    const isPinned = pinnedNoteId === note.id;
                    const qaCount = note.qaCards?.length ?? 0;
                    return (
                      <li
                        key={note.id}
                        className={`ac-card bg-[#FFFDF7] p-3.5 transition-transform hover:-translate-y-0.5 ${
                          isPinned ? 'ring-2 ring-[#F6C453]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound(soundEnabled);
                              setSelectedNoteId(note.id);
                              setShowQaBuilder(false);
                              setNoteToast(null);
                            }}
                            className="min-w-0 flex-1 cursor-pointer text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                style={{
                                  backgroundColor: meta.bg,
                                  color: meta.text,
                                }}
                                className="rounded-full border-[1.5px] border-[#4A3525] px-2 py-0.5 text-[10px] font-extrabold uppercase"
                              >
                                {meta.label}
                              </span>
                              {isPinned && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525] bg-[#FFF1B8] px-2 py-0.5 text-[10px] font-extrabold text-[#5E420E]">
                                  <Pin className="h-2.5 w-2.5" /> Pinned
                                </span>
                              )}
                              {qaCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525]/35 bg-[#F4EFFA] px-2 py-0.5 text-[10px] font-extrabold text-[#4B396B]">
                                  {qaCount} Q&amp;A
                                </span>
                              )}
                              {isRead && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525]/35 bg-[#EAF6EC] px-2 py-0.5 text-[10px] font-extrabold text-[#245130]">
                                  <Check className="h-3 w-3" /> Read
                                </span>
                              )}
                              {note.tags.slice(0, 3).map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] font-bold text-[#7D6452]"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                            <h4 className="font-display mt-1.5 truncate text-sm font-bold text-[#4A3525] sm:text-base">
                              {note.title}
                            </h4>
                            <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-[#7D6452]">
                              {note.content}
                            </p>
                          </button>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              title={
                                isPinned
                                  ? 'Unpin from Brew Counter'
                                  : 'Pin to Brew Counter'
                              }
                              aria-label={
                                isPinned
                                  ? `Unpin ${note.title} from Brew Counter`
                                  : `Pin ${note.title} to Brew Counter`
                              }
                              aria-pressed={isPinned}
                              onClick={() => handleTogglePin(note.id)}
                              className={`cursor-pointer rounded-full p-1.5 transition-colors ${
                                isPinned
                                  ? 'bg-[#F6C453] text-[#4A3525]'
                                  : 'text-[#7D6452] hover:bg-[#FFF1B8] hover:text-[#4A3525]'
                              }`}
                            >
                              <Pin className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit ${note.title}`}
                              onClick={() => openEditEditor(note)}
                              className="cursor-pointer rounded-full p-1.5 text-[#7D6452] hover:bg-[#FFF1B8] hover:text-[#4A3525]"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${note.title}`}
                              onClick={() => handleDeleteNote(note.id)}
                              className="cursor-pointer rounded-full p-1.5 text-[#8E3C22] hover:bg-[#FCE8DF]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      {/* ═══════════════════ TAB 2: PDF MODULES ═══════════════════ */}
      {tab === 'pdfs' && (
        <div className="space-y-3">
          {order ? (
            <div className="ac-card bg-[#FFF4D6] p-3.5 text-xs font-bold text-[#4A3525]">
              Pick the PDF module for{' '}
              <span className="underline">{order.title}</span>, choose a Focus
              Sip length, and start. Pause or stop any time with zero penalty.
              <div
                className="mt-2.5 flex flex-wrap gap-1.5"
                role="group"
                aria-label="Focus Sip length"
              >
                {SIP_CHOICES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={minutes === m}
                    onClick={() => {
                      playTapSound(soundEnabled);
                      setMinutes(m);
                    }}
                    className={`ac-pill-btn cursor-pointer px-3.5 py-1 text-xs font-extrabold ${
                      minutes === m
                        ? 'bg-[#F6C453] text-[#4A3525]'
                        : 'bg-[#FFFDF7] text-[#7D6452]'
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[#7D6452]">
              Upload your course PDFs once. They stay private in this browser
              (IndexedDB) and match your calendar tasks by keyword.
            </p>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="ac-pill-btn flex cursor-pointer items-center justify-center gap-1.5 bg-[#6FB07B] py-2.5 text-xs font-extrabold text-[#FFFBF0]"
            >
              <Plus className="h-4 w-4" />
              <span>Upload PDF</span>
            </button>
            <button
              type="button"
              onClick={handleSamplePdf}
              className="ac-pill-btn flex cursor-pointer items-center justify-center gap-1.5 bg-[#FFFDF7] py-2.5 text-xs font-extrabold text-[#4A3525]"
            >
              <Sparkles className="h-4 w-4 text-[#D47452]" />
              <span>Add Sample PDF</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
              multiple
              className="hidden"
              onChange={handleUpload}
            />
          </div>

          {pdfMessage && (
            <p className="rounded-xl border-2 border-[#4A3525]/25 bg-[#EAF6EC] px-3 py-1.5 text-xs font-bold text-[#245130]">
              {pdfMessage}
            </p>
          )}

          {shelf.length === 0 ? (
            <div className="ac-card flex flex-col items-center gap-2 bg-[#FFFDF7] p-6 text-center">
              <BookOpen className="h-7 w-7 text-[#D47452]" />
              <p className="text-xs font-semibold text-[#7D6452]">
                Your PDF shelf is empty. Upload a syllabus or lecture PDF, or
                add the sample statistics module.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {shelf.map((m) => {
                const qs = moduleQuestions[m.id] ?? [];
                const meta = moduleQuizMeta?.[m.id];
                const inferredBackend =
                  meta?.backend ??
                  (qs[0]?.id.startsWith('ai-') ? 'worker_gemini' : 'offline');
                const isAi =
                  inferredBackend === 'worker_gemini' ||
                  inferredBackend === 'direct_gemini';

                return (
                <li
                  key={m.id}
                  className={`ac-card bg-[#FFFDF7] p-3.5 ${
                    m.id === suggestedId ? 'ring-2 ring-[#F6C453]' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] bg-[#FCE8DF]">
                      <FileText className="h-4 w-4 text-[#C86A4B]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-extrabold text-[#4A3525]">
                        {m.name}
                      </div>
                      <div className="text-[11px] font-semibold text-[#7D6452]">
                        {Math.max(1, Math.round(m.sizeBytes / 1024))} KB
                        {m.id === suggestedId && order
                          ? ' · Suggested match'
                          : ''}
                        {generatingIds[m.id] ? (
                          <span className="ml-1.5 text-[#5E420E]">
                            · Generating questions…
                          </span>
                        ) : moduleTextless[m.id] ? (
                          <span className="ml-1.5 font-extrabold text-[#8E3C22]">
                            · No readable text in this file
                          </span>
                        ) : (
                          <>
                            <span
                              className={`ml-1.5 font-extrabold ${
                                isAi ? 'text-[#245130]' : 'text-[#7D5A1C]'
                              }`}
                            >
                              · {qs.length}{' '}
                              {isAi ? 'Gemini' : 'offline'} question
                              {qs.length === 1 ? '' : 's'}
                            </span>
                            {!isAi && meta?.error && (
                              <span
                                className="ml-1.5 text-[10.5px] font-bold text-[#8E3C22]"
                                title={meta.error}
                              >
                                ({meta.error})
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {!moduleTextless[m.id] && (
                      <button
                        type="button"
                        disabled={Boolean(generatingIds[m.id])}
                        onClick={() => void handleRegenerateModule(m.id, m.name)}
                        title="Regenerate quiz questions with Gemini"
                        className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center gap-1 bg-[#FFF1B8] px-2.5 py-1 text-[10.5px] font-extrabold text-[#4A3525] hover:bg-[#F6C453] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${
                            generatingIds[m.id] ? 'animate-spin' : ''
                          }`}
                        />
                        <span>Regenerate with Gemini</span>
                      </button>
                    )}

                    {order && (
                      <button
                        type="button"
                        onClick={() => handleStartSip(m.id)}
                        className="ac-pill-btn flex shrink-0 cursor-pointer items-center gap-1 bg-[#F6C453] px-3.5 py-1.5 text-xs font-extrabold text-[#4A3525]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Start Sip</span>
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={`Remove ${m.name}`}
                      onClick={() => void handleRemovePdf(m.id)}
                      className="cursor-pointer rounded-full p-1.5 text-[#8E3C22] hover:bg-[#FCE8DF]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <label className="mt-2.5 block text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                    Keywords (course or event words)
                    <input
                      type="text"
                      defaultValue={m.keywords.join(', ')}
                      onBlur={(e) =>
                        setModuleKeywords(m.id, e.target.value.split(','))
                      }
                      className="mt-1 w-full rounded-xl border-2 border-[#4A3525]/70 bg-[#FFFBF0] px-2.5 py-1.5 text-xs font-bold tracking-normal text-[#4A3525] normal-case focus:border-[#4A3525] focus:outline-none"
                    />
                  </label>
                </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* ═══════════════════ TAB 3: PRACTICE ═══════════════════ */}
      {tab === 'practice' && <PracticePanel />}

      {/* ═══════════════════ TAB 4: CALM & SLEEP NOTES ═══════════════════ */}
      {tab === 'calm' && (
        <div className="space-y-4">
          {calmToast && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 rounded-2xl border-2 border-[#4A3525] bg-[#DCF0E0] px-3.5 py-2 text-xs font-extrabold text-[#245130]"
            >
              <Check className="h-4 w-4 shrink-0" />
              <span>{calmToast}</span>
            </motion.div>
          )}

          {/* Curated Evidence-Backed Micro-Guides */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <StudiesIcon size={20} />
              <h3 className="font-display text-sm font-bold text-[#4A3525] sm:text-base">
                Evidence-Backed Calm &amp; Sleep Guides
              </h3>
            </div>

            {selectedCurated ? (
              <div className="ac-card space-y-3 bg-[#FFFDF7] p-4">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    setSelectedCuratedId(null);
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFFBF0] px-3 py-1 text-xs font-bold text-[#4A3525]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Guides</span>
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    style={{
                      backgroundColor:
                        CATEGORY_META[selectedCurated.category].bg,
                      color: CATEGORY_META[selectedCurated.category].text,
                    }}
                    className="rounded-full border-[1.5px] border-[#4A3525] px-2.5 py-0.5 text-[10px] font-extrabold uppercase"
                  >
                    {CATEGORY_META[selectedCurated.category].label}
                  </span>
                  {selectedCurated.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[#4A3525]/35 bg-[#FFF1B8]/65 px-2 py-0.5 text-[10px] font-extrabold text-[#4A3525]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <h4 className="font-display text-base font-bold text-[#4A3525] sm:text-lg">
                  {selectedCurated.title}
                </h4>

                <ul className="list-disc space-y-1.5 rounded-2xl border-2 border-[#4A3525]/15 bg-[#FFFBF0] py-3 pr-4 pl-7 text-xs font-bold text-[#4A3525]">
                  {(CALM_GUIDE_TIPS[selectedCurated.id] ?? []).slice(0, 3).map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>

                <details className="rounded-xl border border-[#4A3525]/25 bg-[#FFFBF0] px-3.5 py-2 text-xs text-[#7D6452]">
                  <summary className="cursor-pointer font-extrabold text-[#4A3525]">
                    Why (evidence)
                  </summary>
                  <p className="mt-1.5 leading-relaxed font-semibold">
                    {selectedCurated.content}
                  </p>
                </details>

                <div className="flex justify-end">
                  {isRewardedToday(selectedCurated.id) ? (
                    <button
                      type="button"
                      disabled
                      className="ac-pill-btn inline-flex cursor-not-allowed items-center gap-1.5 border-[#4A3525]/35 bg-[#DCE9DE] px-4 py-2 text-xs font-extrabold text-[#496950] opacity-90"
                    >
                      <span>✓ Read Today (Reward Claimed)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleMarkNoteRead(selectedCurated.id, 'calm')
                      }
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#F6C453] px-4 py-2 text-xs font-extrabold text-[#4A3525]"
                    >
                      <CalmLeafIcon size={16} />
                      <span>
                        Read (+{NOTE_READ_CALM_BOOST} Calm, +{NOTE_READ_BEANS}{' '}
                        Beans)
                      </span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {CURATED_CALM_NOTES.map((guide) => {
                  const isRead = readSet.has(guide.id);
                  const isSleep = guide.category === 'sleep';
                  return (
                    <li key={guide.id} className="ac-card bg-[#FFFDF7] p-3.5">
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound(soundEnabled);
                            setSelectedCuratedId(guide.id);
                          }}
                          className="min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isSleep ? (
                              <SleepMoonIcon size={15} />
                            ) : (
                              <CalmLeafIcon size={15} />
                            )}
                            {guide.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full border border-[#4A3525]/30 bg-[#FFF5DF] px-2 py-0.5 text-[10px] font-extrabold text-[#5E420E]"
                              >
                                {tag}
                              </span>
                            ))}
                            {isRead && (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525]/35 bg-[#EAF6EC] px-2 py-0.5 text-[10px] font-extrabold text-[#245130]">
                                <Check className="h-3 w-3" /> Read
                              </span>
                            )}
                          </div>
                          <h4 className="font-display mt-1 text-sm font-bold text-[#4A3525]">
                            {guide.title}
                          </h4>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs font-semibold text-[#4A3525]">
                            {(CALM_GUIDE_TIPS[guide.id] ?? [])
                              .slice(0, 3)
                              .map((tip, idx) => (
                                <li key={idx}>{tip}</li>
                              ))}
                          </ul>
                        </button>

                        {isRewardedToday(guide.id) ? (
                          <button
                            type="button"
                            disabled
                            className="ac-pill-btn inline-flex shrink-0 cursor-not-allowed items-center justify-center gap-1.5 border-[#4A3525]/35 bg-[#DCE9DE] px-3 py-1.5 text-[11px] font-extrabold text-[#496950] opacity-90"
                          >
                            <span>✓ Read Today (Reward Claimed)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleMarkNoteRead(guide.id, 'calm')}
                            className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-[#F6C453] px-3 py-1.5 text-[11px] font-extrabold text-[#4A3525]"
                          >
                            <BeanIcon size={14} />
                            <span>
                              Read (+{NOTE_READ_CALM_BOOST} Calm, +
                              {NOTE_READ_BEANS} Beans)
                            </span>
                          </button>
                        )}
                      </div>

                      <details className="mt-2 rounded-xl border border-[#4A3525]/20 bg-[#FFFBF0] px-3 py-1.5 text-xs text-[#7D6452]">
                        <summary className="cursor-pointer font-extrabold text-[#4A3525]">
                          Why (evidence)
                        </summary>
                        <p className="mt-1 leading-relaxed font-semibold">
                          {guide.content}
                        </p>
                      </details>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <hr className="ac-dashed-divider" />

          {/* Personal Affirmations & Notes to Future Self */}
          <section className="ac-card space-y-3 bg-[#FFFDF7] p-4">
            <div>
              <h3 className="font-display text-sm font-bold text-[#4A3525] sm:text-base">
                Notes to Future Self &amp; Calm Affirmations
              </h3>
              <p className="text-xs font-semibold text-[#7D6452]">
                Leave a kind reminder for your next study break or tonight’s
                wind-down (+{GRATITUDE_REWARD_BEANS} Beans).
              </p>
            </div>

            <form
              onSubmit={handleAddFutureSelf}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                maxLength={160}
                value={futureSelfText}
                onChange={(e) => setFutureSelfText(e.target.value)}
                placeholder="Add a note to future self…"
                className="flex-1 rounded-full border-2 border-[#4A3525] bg-[#FFFBF0] px-3.5 py-2 text-xs font-bold text-[#4A3525] placeholder:text-[#7D6452]/65 focus:ring-2 focus:ring-[#F6C453] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!futureSelfText.trim()}
                className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-[#6FB07B] px-4 py-2 text-xs font-extrabold text-[#FFFBF0] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Note to Future Self</span>
              </button>
            </form>

            {gratitudeNotes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#4A3525]/25 bg-[#FFFBF0] p-3 text-center text-xs font-semibold text-[#7D6452]">
                No personal notes yet — write one gentle line above.
              </p>
            ) : (
              <ul className="max-h-44 space-y-2 overflow-y-auto pr-1">
                {gratitudeNotes.slice(0, 8).map((n) => (
                  <li
                    key={n.id}
                    className="flex items-start gap-2 rounded-xl border border-[#4A3525]/20 bg-[#FFFBF0] px-3 py-2 text-xs"
                  >
                    <span className="mt-0.5 shrink-0">
                      {n.kind === 'gratitude' ? '✨' : '🍃'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#4A3525]">{n.text}</p>
                      <span className="text-[10px] font-semibold text-[#7D6452]">
                        {n.kind === 'gratitude'
                          ? 'Calm Affirmation'
                          : 'Released Worry'}{' '}
                        · {new Date(n.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AcModalShell>
  );
}

