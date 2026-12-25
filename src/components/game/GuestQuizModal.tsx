import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Sparkles } from 'lucide-react';
import { checkQuizAnswer } from '../../lib/noteQuizEngine';
import { playQuizSuccess, playTapSound } from '../../lib/sound';
import { useSteepStore } from '../../store/useSteepStore';
import type { NoteQuizQuestion, QuizFormat } from '../../types/quiz';
import type { DrinkBaseId, VisitorId } from '../../types/wellness';
import {
  BeanIcon,
  CalmLeafIcon,
  DrinkCupSvg,
  GuestPortraitSvg,
} from './CafeIcons';
import { AcDialogueBox, type AcDialogueChoice } from './UiPrimitives';

export interface GuestQuizModalProps {
  open: boolean;
  mode: 'cafe_order' | 'hotel_bell';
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

export function GuestQuizModal({
  open,
  mode,
  visitorId,
  guestName,
  drinkRecipeName,
  drinkBase,
  question,
  studyLoungeBonusBeans = 0,
  onFinish,
  onClose,
}: GuestQuizModalProps) {
  const soundEnabled = useSteepStore((s) => s.soundEnabled);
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
    if (isCorrect) {
      playQuizSuccess(soundEnabled);
      setOutcome('correct');
    } else {
      playTapSound(soundEnabled);
      setOutcome('review');
    }
  };

  const handlePeek = () => {
    playTapSound(soundEnabled);
    setOutcome('review');
  };

  const continueLabel =
    mode === 'cafe_order' ? 'Take Order! (Start Brewing)' : 'Back to Hotel';

  const correctBeans =
    (mode === 'hotel_bell' ? 12 : 10) + Math.max(0, studyLoungeBonusBeans);

  const mcChoices: AcDialogueChoice[] | undefined =
    question &&
    outcome === 'pending' &&
    inputMode === 'choices' &&
    question.choices &&
    question.choices.length >= 2
      ? question.choices.map((choiceText, idx) => ({
          id: `choice-${idx}`,
          label: choiceText,
          accent: 'honey',
          onSelect: () => submitAnswer(choiceText),
        }))
      : undefined;

  const greetingText = drinkRecipeName
    ? `Hello there! It smells wonderful in Steepy today. Could I please have a warm ${drinkRecipeName}? Take your time — I'm happy to relax here!`
    : 'Hello there! Thanks for checking in on me at Steepy Hotel!';

  return (
    <AnimatePresence>
      {open && (
        /* Bottom-anchored AC dialogue overlay so the 3D Steepy Hotel & woodland guest stay visible above */
        <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center p-3 pb-5 sm:p-6 sm:pb-7">
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-auto fixed inset-0 bg-gradient-to-t from-[#2A1C12]/48 via-[#2A1C12]/14 to-transparent"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${guestName} dialogue`}
            initial={{ opacity: 0, y: 36, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto relative z-10 w-full max-w-4xl"
          >
            {/* Case A: No quiz question — cozy order greeting with typewriter reveal */}
            {!question ? (
              <AcDialogueBox
                anchor="bottom"
                speaker={guestName}
                portrait={<GuestPortraitSvg visitorId={visitorId} size={58} />}
                typewriterText={greetingText}
                footer={
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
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
                      {drinkBase && <DrinkCupSvg base={drinkBase} size={22} />}
                      <span>{continueLabel}</span>
                    </button>
                  </div>
                }
              />
            ) : (
              /* Case B: Strict Note / Schedule Recall Quiz with bottom-anchored cloud & PawCursor choices */
              <AcDialogueBox
                anchor="bottom"
                speaker={guestName}
                speakerColor={
                  mode === 'hotel_bell'
                    ? 'linear-gradient(180deg, #F6C453 0%, #D99B30 100%)'
                    : undefined
                }
                portrait={<GuestPortraitSvg visitorId={visitorId} size={58} />}
                typewriterText={question.prompt}
                choices={mcChoices}
                footer={
                  outcome === 'pending' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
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
                              ? 'Switch to Type Answer'
                              : 'Show Choices'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handlePeek}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border-2 border-dashed border-[#4A3525]/35 bg-[#FFFBF0] px-3 py-1 text-[11px] font-extrabold text-[#7D6452] hover:border-[#4A3525] hover:text-[#4A3525]"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>Peek at Note (No Penalty)</span>
                        </button>
                      </div>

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
                  ) : (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          onFinish({
                            answered: true,
                            correct: outcome === 'correct',
                          });
                        }}
                        className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#F6C453] px-5 py-2 text-sm font-bold text-[#4A3525] hover:bg-[#FAD06C]"
                      >
                        {mode === 'cafe_order' && drinkBase && (
                          <DrinkCupSvg base={drinkBase} size={22} />
                        )}
                        <span>{continueLabel}</span>
                      </button>
                    </div>
                  )
                }
              >
                {/* Source & Format badges */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border-[1.8px] border-[#4A3525] bg-[#FFF1B8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#4A3525]">
                    {question.sourceKind === 'note'
                      ? `From Note: ${question.sourceTitle}`
                      : `From Schedule: ${question.sourceTitle}`}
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

                {/* Text input mode (for fill_blank, identification, or toggled active recall) */}
                {outcome === 'pending' && inputMode === 'text' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (typedAnswer.trim()) {
                        submitAnswer(typedAnswer);
                      }
                    }}
                    className="mt-3 flex gap-2"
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

                {/* Correct feedback */}
                {outcome === 'correct' && (
                  <div className="mt-3 rounded-2xl border-2 border-[#4A3525] bg-[#D5EEDB] px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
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
                    <p className="mt-1.5 text-xs font-semibold text-[#285433]">
                      Answer: <strong>{question.answer}</strong>
                    </p>
                  </div>
                )}

                {/* Zero-penalty Review / Peek reveal */}
                {outcome === 'review' && (
                  <div className="mt-3 rounded-2xl border-2 border-[#4A3525] bg-[#FFF5E1] px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#4A3525]">
                        Good refresh! Here&apos;s your note:
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#4A3525] bg-[#EAF4EC] px-2.5 py-0.5 text-[11px] font-extrabold text-[#285433]">
                        <BeanIcon size={14} />
                        +3 Beans · Zero Penalty
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-extrabold text-[#C87B3C]">
                      Answer: {question.answer}
                    </p>
                    <p className="mt-1 rounded-xl border border-dashed border-[#4A3525]/30 bg-[#FFFDF7] px-3 py-2 text-xs leading-relaxed font-semibold text-[#7D6452]">
                      &ldquo;{question.sourceExcerpt}&rdquo;
                    </p>
                  </div>
                )}
              </AcDialogueBox>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
