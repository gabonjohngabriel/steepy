import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BookOpen, Sparkles } from 'lucide-react';
import { checkQuizAnswer } from '../../lib/noteQuizEngine';
import { playQuizSuccess, playTapSound } from '../../lib/sound';
import { useSteepStore } from '../../store/useSteepStore';
import type { NoteQuizQuestion, QuizFormat } from '../../types/quiz';
import type { DrinkBaseId, VisitorId } from '../../types/wellness';
import { AcDialogBox } from './AcDialogBox';
import { BeanIcon, CalmLeafIcon, DrinkCupSvg } from './CafeIcons';

export interface GuestQuizModalProps {
  open: boolean;
  mode: 'cafe_order' | 'hotel_bell' | 'hotel_fluff';
  visitorId: VisitorId;
  guestName: string;
  drinkRecipeName?: string;
  drinkBase?: DrinkBaseId;
  question: NoteQuizQuestion | null;
  studyLoungeBonusBeans?: number;
  onFinish: (result: { answered: boolean; correct: boolean }) => void;
  onClose: () => void;
}

const FORMAT_LABELS: Record<QuizFormat, string> = {
  multiple_choice: 'Multiple Choice',
  fill_blank: 'Fill in the Blank',
  identification: 'Identification',
};

function formatSourceLabel(question: NoteQuizQuestion): string {
  const pageSuffix =
    question.sourcePage !== undefined ? ` · p. ${question.sourcePage}` : '';
  if (question.sourceKind === 'pdf') {
    return `PDF: ${question.sourceTitle}${pageSuffix}`;
  }
  if (question.sourceKind === 'note') {
    return `Note: ${question.sourceTitle}${pageSuffix}`;
  }
  return `Schedule: ${question.sourceTitle}${pageSuffix}`;
}

export function GuestQuizModal({
  open,
  mode,
  guestName,
  drinkRecipeName,
  drinkBase,
  question,
  studyLoungeBonusBeans = 0,
  onFinish,
  onClose,
}: GuestQuizModalProps) {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
  const recordQuizAnswer = useSteepStore((s) => s.recordQuizAnswer);

  const hasChoices = Boolean(question?.choices && question.choices.length >= 2);
  const [inputMode, setInputMode] = useState<'choices' | 'text'>('choices');
  const [typedAnswer, setTypedAnswer] = useState('');
  const [outcome, setOutcome] = useState<'pending' | 'correct' | 'review'>(
    'pending'
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setOutcome('pending');
    setTypedAnswer('');
    if (
      question &&
      question.format === 'multiple_choice' &&
      question.choices &&
      question.choices.length >= 2
    ) {
      setInputMode('choices');
    } else {
      setInputMode('text');
    }
  }, [open, question?.id]);

  useEffect(() => {
    if (!open || !question || outcome !== 'pending' || inputMode !== 'text') {
      return;
    }
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [open, question, outcome, inputMode]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const submitAnswer = (rawInput: string) => {
    if (!question || outcome !== 'pending') return;
    const isCorrect = checkQuizAnswer(question, rawInput);
    recordQuizAnswer(question.id, isCorrect);
    if (isCorrect) {
      playQuizSuccess(soundEnabled);
      setOutcome('correct');
    } else {
      playTapSound(soundEnabled);
      setOutcome('review');
    }
  };

  const handlePeek = () => {
    if (!question || outcome !== 'pending') return;
    recordQuizAnswer(question.id, false);
    playTapSound(soundEnabled);
    setOutcome('review');
  };

  const continueLabel =
    mode === 'cafe_order'
      ? 'Start Brewing'
      : mode === 'hotel_fluff'
        ? 'Tidy Room'
        : 'Back to Hotel';

  const correctBeans =
    (mode === 'hotel_bell' ? 12 : 10) + Math.max(0, studyLoungeBonusBeans);

  const greetingText = drinkRecipeName
    ? `Hello there! Could I please have a warm ${drinkRecipeName}? Take your time — I'm happy to relax here!`
    : 'Hello there! Thanks for checking in on me at Steepy Hotel!';

  const tagColor =
    mode === 'cafe_order'
      ? 'orange'
      : mode === 'hotel_fluff'
        ? 'pink'
        : 'subtleOrange';

  return (
    <AnimatePresence>
      {open && (
        <AcDialogBox
          speaker={guestName}
          tagColor={tagColor}
          onContinue={
            !question
              ? () => {
                  playTapSound(soundEnabled);
                  onFinish({ answered: false, correct: false });
                }
              : outcome !== 'pending'
                ? () => {
                    playTapSound(soundEnabled);
                    onFinish({
                      answered: true,
                      correct: outcome === 'correct',
                    });
                  }
                : undefined
          }
        >
          {!question ? (
            <div className="space-y-3">
              <p className="text-sm font-bold text-[#4A3525] sm:text-base">
                {greetingText}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onClose();
                  }}
                  className="ac-pill-btn cursor-pointer bg-[#FFFDF7] px-4 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8]"
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onFinish({ answered: false, correct: false });
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#F6C453] px-5 py-2 text-sm font-bold text-[#4A3525] hover:bg-[#FAD06C]"
                >
                  {drinkBase && <DrinkCupSvg base={drinkBase} size={20} />}
                  <span>{continueLabel}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Source & Format badges */}
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border-[1.8px] border-[#4A3525] bg-[#FFF1B8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#4A3525]">
                  {formatSourceLabel(question)}
                </span>
                <span className="inline-flex items-center rounded-full border-[1.5px] border-[#4A3525]/40 bg-[#F7EFE0] px-2 py-0.5 text-[10px] font-extrabold text-[#7D6452]">
                  {FORMAT_LABELS[question.format]}
                </span>
                {mode === 'cafe_order' && drinkRecipeName && (
                  <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#4A3525]/35 bg-[#EAF4EC] px-2 py-0.5 text-[10px] font-extrabold text-[#285433]">
                    Order: {drinkRecipeName}
                  </span>
                )}
              </div>

              {/* Question prompt */}
              <p className="font-display text-base font-bold text-[#4A3525] sm:text-lg">
                {question.prompt}
              </p>

              {/* Multiple choice options */}
              {outcome === 'pending' &&
                inputMode === 'choices' &&
                question.choices &&
                question.choices.length >= 2 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {question.choices.map((choiceText, idx) => (
                      <button
                        key={`${question.id}-choice-${idx}`}
                        type="button"
                        onClick={() => submitAnswer(choiceText)}
                        className="ac-pill-btn cursor-pointer bg-[#FFFDF7] px-3.5 py-2 text-center text-xs font-extrabold text-[#4A3525] transition-colors hover:bg-[#FFF1B8] sm:text-sm"
                      >
                        {choiceText}
                      </button>
                    ))}
                  </div>
                )}

              {/* Text input mode */}
              {outcome === 'pending' && inputMode === 'text' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (typedAnswer.trim()) {
                      submitAnswer(typedAnswer);
                    }
                  }}
                  className="mx-auto flex max-w-lg gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={typedAnswer}
                    onChange={(e) => setTypedAnswer(e.target.value)}
                    placeholder="Type your answer..."
                    className="flex-1 rounded-2xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3.5 py-2 text-sm font-bold text-[#4A3525] placeholder:text-[#7D6452]/70 focus:ring-2 focus:ring-[#F6C453] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!typedAnswer.trim()}
                    className="ac-pill-btn cursor-pointer bg-[#6FB07B] px-4 py-2 text-xs font-bold text-[#FFFBF0] hover:bg-[#7BC088] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Check
                  </button>
                </form>
              )}

              {/* Pending controls */}
              {outcome === 'pending' && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                  {hasChoices && (
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        setInputMode((m) =>
                          m === 'choices' ? 'text' : 'choices'
                        );
                      }}
                      className="cursor-pointer rounded-full border-2 border-[#4A3525]/30 bg-[#FFFDF7] px-3 py-1 text-[11px] font-extrabold text-[#4A3525] hover:border-[#4A3525] hover:bg-[#FFF1B8]"
                    >
                      {inputMode === 'choices'
                        ? 'Type Answer'
                        : 'Show Choices'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePeek}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border-2 border-dashed border-[#4A3525]/35 bg-[#FFFBF0] px-3 py-1 text-[11px] font-extrabold text-[#7D6452] hover:border-[#4A3525] hover:text-[#4A3525]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Reveal Answer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound(soundEnabled);
                      onClose();
                    }}
                    className="ac-pill-btn cursor-pointer bg-[#FFFDF7] px-3.5 py-1 text-xs font-bold text-[#4A3525]"
                  >
                    Close
                  </button>
                </div>
              )}

              {/* Correct feedback */}
              {outcome === 'correct' && (
                <div className="space-y-2.5">
                  <div className="rounded-2xl border-2 border-[#4A3525] bg-[#D5EEDB] px-4 py-2.5 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <span className="font-display inline-flex items-center gap-1 text-sm font-bold text-[#285433]">
                        <Sparkles className="h-4 w-4" />
                        Spot on!
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#FFF5E1] px-2.5 py-0.5 text-[11px] font-extrabold text-[#4A3525]">
                        <BeanIcon size={14} />+{correctBeans} Beans
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#FFFBF0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#285433]">
                        <CalmLeafIcon size={14} />
                        +Calm
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#285433]">
                      Answer: <strong>{question.answer}</strong>
                    </p>
                  </div>

                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        onFinish({ answered: true, correct: true });
                      }}
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#F6C453] px-5 py-2 text-sm font-bold text-[#4A3525] hover:bg-[#FAD06C]"
                    >
                      {mode === 'cafe_order' && drinkBase && (
                        <DrinkCupSvg base={drinkBase} size={20} />
                      )}
                      <span>{continueLabel}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Wrong / Review reveal — never blocks brewing */}
              {outcome === 'review' && (
                <div className="space-y-2.5">
                  <div className="rounded-2xl border-2 border-[#4A3525] bg-[#FFF5E1] px-4 py-2.5 text-center">
                    <p className="font-display text-sm font-bold text-[#4A3525]">
                      Good refresh! Correct answer:{' '}
                      <span className="text-[#C87B3C]">{question.answer}</span>
                    </p>
                    <p className="mt-1 rounded-xl border border-dashed border-[#4A3525]/30 bg-[#FFFDF7] px-3 py-1.5 text-xs leading-relaxed font-semibold text-[#7D6452]">
                      &ldquo;{question.sourceExcerpt}&rdquo;
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-[#7D6452]">
                      Source: {question.sourceTitle}
                      {question.sourcePage !== undefined
                        ? ` (Page ${question.sourcePage})`
                        : ''}
                    </p>
                  </div>

                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        onFinish({ answered: true, correct: false });
                      }}
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#F6C453] px-5 py-2 text-sm font-bold text-[#4A3525] hover:bg-[#FAD06C]"
                    >
                      {mode === 'cafe_order' && drinkBase && (
                        <DrinkCupSvg base={drinkBase} size={20} />
                      )}
                      <span>{continueLabel}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </AcDialogBox>
      )}
    </AnimatePresence>
  );
}
