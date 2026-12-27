import { useMemo, useState } from 'react';
import { Check, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  checkQuizAnswer,
  extractAllQuizQuestions,
} from '../engine/noteQuizEngine';
import { questionWeight, type QuizStat } from '../engine/reviewScheduler';
import { playQuizSuccess, playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '@/store/useSteepStore';
import type  { NoteQuizQuestion } from '../types/study.types';

type PracticeMode = 'flashcards' | 'quiz';

interface MissedItem {
  question: NoteQuizQuestion;
  given: string;
}

function pickWeightedQuizSet(
  pool: readonly NoteQuizQuestion[],
  stats: Record<string, QuizStat>,
  limit = 10
): NoteQuizQuestion[] {
  const remaining = [...pool];
  const chosen: NoteQuizQuestion[] = [];
  const count = Math.min(limit, remaining.length);

  for (let i = 0; i < count; i++) {
    const total = remaining.reduce(
      (sum, q) => sum + questionWeight(stats[q.id]),
      0
    );
    let cursor = Math.random() * total;
    let pickedIdx = remaining.length - 1;
    for (let j = 0; j < remaining.length; j++) {
      cursor -= questionWeight(stats[remaining[j].id]);
      if (cursor < 0) {
        pickedIdx = j;
        break;
      }
    }
    chosen.push(remaining[pickedIdx]);
    remaining.splice(pickedIdx, 1);
  }

  return chosen;
}

export function PracticePanel() {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const studyNotes = useSteepStore((s) => s.studyNotes);
  const taskOrders = useSteepStore((s) => s.taskOrders);
  const shelf = useSteepStore((s) => s.shelf);
  const moduleQuestions = useSteepStore((s) => s.moduleQuestions);
  const quizStats = useSteepStore((s) => s.quizStats);
  const recordQuizAnswer = useSteepStore((s) => s.recordQuizAnswer);

  const [mode, setMode] = useState<PracticeMode>('flashcards');
  const [selectedFilter, setSelectedFilter] = useState<string>('all');

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // 10-question quiz state
  const [quizSession, setQuizSession] = useState<NoteQuizQuestion[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizMisses, setQuizMisses] = useState<MissedItem[]>([]);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [quizFinished, setQuizFinished] = useState(false);

  const notesAndScheduleQuestions = useMemo(
    () => extractAllQuizQuestions(studyNotes, taskOrders),
    [studyNotes, taskOrders]
  );

  const filterOptions = useMemo(() => {
    const opts: { id: string; label: string; count: number }[] = [];
    let total = notesAndScheduleQuestions.length;

    for (const mod of shelf) {
      const qs = moduleQuestions[mod.id] ?? [];
      total += qs.length;
      opts.push({ id: mod.id, label: mod.name, count: qs.length });
    }

    if (notesAndScheduleQuestions.length > 0) {
      opts.push({
        id: '__notes__',
        label: 'Study Notes & Schedule',
        count: notesAndScheduleQuestions.length,
      });
    }

    return [{ id: 'all', label: 'All Modules & Notes', count: total }, ...opts];
  }, [shelf, moduleQuestions, notesAndScheduleQuestions]);

  const filteredPool = useMemo(() => {
    if (selectedFilter === 'all') {
      return [
        ...Object.values(moduleQuestions).flat(),
        ...notesAndScheduleQuestions,
      ];
    }
    if (selectedFilter === '__notes__') {
      return notesAndScheduleQuestions;
    }
    return moduleQuestions[selectedFilter] ?? [];
  }, [selectedFilter, moduleQuestions, notesAndScheduleQuestions]);

  // Order flashcards so higher-weight (box 1 / unseen) cards appear first
  const orderedFlashcards = useMemo(() => {
    return [...filteredPool].sort(
      (a, b) => questionWeight(quizStats[b.id]) - questionWeight(quizStats[a.id])
    );
  }, [filteredPool, quizStats]);

  const currentCard =
    orderedFlashcards.length > 0
      ? orderedFlashcards[cardIndex % orderedFlashcards.length]
      : null;

  const startQuiz = () => {
    playTapSound(soundEnabled);
    const drawn = pickWeightedQuizSet(filteredPool, quizStats, 10);
    setQuizSession(drawn);
    setQuizIdx(0);
    setQuizScore(0);
    setQuizMisses([]);
    setTypedAnswer('');
    setQuizFinished(false);
    setMode('quiz');
  };

  const handleFlashcardMark = (gotIt: boolean) => {
    if (!currentCard) return;
    recordQuizAnswer(currentCard.id, gotIt);
    if (gotIt) {
      playQuizSuccess(soundEnabled);
    } else {
      playTapSound(soundEnabled);
    }
    setFlipped(false);
    setCardIndex((i) => i + 1);
  };

  const handleQuizSubmit = (rawInput: string) => {
    const q = quizSession[quizIdx];
    if (!q) return;
    const isCorrect = checkQuizAnswer(q, rawInput);
    recordQuizAnswer(q.id, isCorrect);
    if (isCorrect) {
      playQuizSuccess(soundEnabled);
      setQuizScore((s) => s + 1);
    } else {
      playTapSound(soundEnabled);
      setQuizMisses((prev) => [...prev, { question: q, given: rawInput }]);
    }
    setTypedAnswer('');

    if (quizIdx + 1 >= quizSession.length) {
      setQuizFinished(true);
    } else {
      setQuizIdx((i) => i + 1);
    }
  };

  if (filteredPool.length === 0) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-extrabold text-[#4A3525]">
            <span>Filter:</span>
            <select
              value={selectedFilter}
              onChange={(e) => {
                setSelectedFilter(e.target.value);
                setCardIndex(0);
                setFlipped(false);
              }}
              className="rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-2.5 py-1 text-xs font-bold text-[#4A3525]"
            >
              {filterOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.count})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="ac-card flex flex-col items-center gap-2 bg-[#FFFDF7] p-6 text-center">
          <Sparkles className="h-7 w-7 text-[#D47452]" />
          <h3 className="font-display text-base font-bold text-[#4A3525]">
            No practice questions yet
          </h3>
          <p className="text-xs font-semibold text-[#7D6452]">
            Upload a text-based PDF in the PDF Modules tab or add Study Notes to
            start practicing with flashcards and quizzes.
          </p>
        </div>
      </div>
    );
  }

  const activeQuizQ = quizSession[quizIdx] ?? null;

  return (
    <div className="space-y-3">
      {/* Mode switcher + module filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              setMode('flashcards');
              setFlipped(false);
            }}
            className={`ac-pill-btn cursor-pointer px-3.5 py-1.5 text-xs font-extrabold ${
              mode === 'flashcards'
                ? 'bg-[#F6C453] text-[#4A3525]'
                : 'bg-[#FFFDF7] text-[#7D6452]'
            }`}
          >
            Flashcards
          </button>
          <button
            type="button"
            onClick={startQuiz}
            className={`ac-pill-btn cursor-pointer px-3.5 py-1.5 text-xs font-extrabold ${
              mode === 'quiz'
                ? 'bg-[#F6C453] text-[#4A3525]'
                : 'bg-[#FFFDF7] text-[#7D6452]'
            }`}
          >
            10-Question Quiz
          </button>
        </div>

        <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3525]">
          <span>Module:</span>
          <select
            aria-label="Filter practice questions by module"
            value={selectedFilter}
            onChange={(e) => {
              setSelectedFilter(e.target.value);
              setCardIndex(0);
              setFlipped(false);
              setQuizSession([]);
              setQuizFinished(false);
            }}
            className="max-w-[210px] truncate rounded-xl border-2 border-[#4A3525] bg-[#FFFDF7] px-2.5 py-1 text-xs font-bold text-[#4A3525]"
          >
            {filterOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} ({opt.count})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* ── FLASHCARDS MODE ── */}
      {mode === 'flashcards' && currentCard && (
        <div className="ac-card space-y-3 bg-[#FFFDF7] p-5 text-center">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-[#7D6452]">
            <span>
              Card {(cardIndex % orderedFlashcards.length) + 1} /{' '}
              {orderedFlashcards.length}
            </span>
            <span>
              {currentCard.sourceTitle}
              {currentCard.sourcePage !== undefined
                ? ` · p. ${currentCard.sourcePage}`
                : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              setFlipped((f) => !f);
            }}
            className="w-full cursor-pointer rounded-2xl border-2 border-[#4A3525] bg-[#FFFBF0] p-6 text-center transition-colors hover:bg-[#FFF5DC]"
          >
            <span className="block text-[10px] font-extrabold tracking-wide text-[#7D6452] uppercase">
              {flipped ? 'Answer (click to flip back)' : 'Question (click to flip)'}
            </span>
            <p className="font-display mt-2 text-base font-bold text-[#4A3525] sm:text-lg">
              {flipped ? currentCard.answer : currentCard.prompt}
            </p>
            {flipped && (
              <p className="mt-3 rounded-xl border border-dashed border-[#4A3525]/30 bg-[#FFFDF7] px-3 py-2 text-xs font-semibold text-[#7D6452]">
                &ldquo;{currentCard.sourceExcerpt}&rdquo;
              </p>
            )}
          </button>

          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => handleFlashcardMark(false)}
              className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FCE8DF] px-4 py-2 text-xs font-extrabold text-[#8E3C22]"
            >
              <X className="h-4 w-4" />
              <span>Again</span>
            </button>
            <button
              type="button"
              onClick={() => handleFlashcardMark(true)}
              className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-4 py-2 text-xs font-extrabold text-[#FFFBF0]"
            >
              <Check className="h-4 w-4" />
              <span>Got it</span>
            </button>
          </div>
        </div>
      )}

      {/* ── QUIZ MODE ── */}
      {mode === 'quiz' && quizFinished && (
        <div className="ac-card space-y-3 bg-[#FFFDF7] p-5">
          <div className="text-center">
            <h3 className="font-display text-lg font-bold text-[#4A3525]">
              Practice Score: {quizScore} / {quizSession.length}
            </h3>
            <p className="mt-0.5 text-xs font-semibold text-[#7D6452]">
              Missed items automatically move back to Box 1 so you see them more
              often.
            </p>
          </div>

          {quizMisses.length > 0 ? (
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold tracking-wide text-[#8E3C22] uppercase">
                Review Misses ({quizMisses.length})
              </h4>
              <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {quizMisses.map(({ question, given }, idx) => (
                  <li
                    key={`${question.id}-miss-${idx}`}
                    className="rounded-xl border-2 border-[#4A3525]/25 bg-[#FFF5E1] p-3 text-xs"
                  >
                    <p className="font-bold text-[#4A3525]">{question.prompt}</p>
                    <p className="mt-1 font-semibold text-[#8E3C22]">
                      Your answer: {given}
                    </p>
                    <p className="font-extrabold text-[#245130]">
                      Correct: {question.answer}
                    </p>
                    <p className="mt-1 rounded-lg border border-dashed border-[#4A3525]/25 bg-[#FFFDF7] px-2.5 py-1.5 text-[11px] font-semibold text-[#7D6452]">
                      &ldquo;{question.sourceExcerpt}&rdquo; —{' '}
                      {question.sourceTitle}
                      {question.sourcePage !== undefined
                        ? ` (p. ${question.sourcePage})`
                        : ''}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="rounded-xl border-2 border-[#4A3525]/25 bg-[#DCF0E0] p-3 text-center text-xs font-extrabold text-[#245130]">
              Perfect run! Every question moved up a review box.
            </p>
          )}

          <div className="flex justify-center">
            <button
              type="button"
              onClick={startQuiz}
              className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#F6C453] px-4 py-2 text-xs font-extrabold text-[#4A3525]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Practice Again</span>
            </button>
          </div>
        </div>
      )}

      {mode === 'quiz' && !quizFinished && activeQuizQ && (
        <div className="ac-card space-y-3 bg-[#FFFDF7] p-5 text-center">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-[#7D6452]">
            <span>
              Question {quizIdx + 1} / {quizSession.length}
            </span>
            <span>Score: {quizScore}</span>
          </div>

          <p className="font-display text-base font-bold text-[#4A3525]">
            {activeQuizQ.prompt}
          </p>

          {activeQuizQ.format === 'multiple_choice' &&
          activeQuizQ.choices &&
          activeQuizQ.choices.length >= 2 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {activeQuizQ.choices.map((choice, idx) => (
                <button
                  key={`${activeQuizQ.id}-opt-${idx}`}
                  type="button"
                  onClick={() => handleQuizSubmit(choice)}
                  className="ac-pill-btn cursor-pointer bg-[#FFFBF0] px-3 py-2 text-xs font-extrabold text-[#4A3525] hover:bg-[#FFF1B8]"
                >
                  {choice}
                </button>
              ))}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (typedAnswer.trim()) {
                  handleQuizSubmit(typedAnswer);
                }
              }}
              className="mx-auto flex max-w-md gap-2"
            >
              <input
                type="text"
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                placeholder="Type your answer..."
                className="flex-1 rounded-xl border-2 border-[#4A3525] bg-[#FFFBF0] px-3 py-2 text-xs font-bold text-[#4A3525]"
              />
              <button
                type="submit"
                disabled={!typedAnswer.trim()}
                className="ac-pill-btn cursor-pointer bg-[#6FB07B] px-4 py-2 text-xs font-extrabold text-[#FFFBF0] disabled:opacity-50"
              >
                Submit
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
