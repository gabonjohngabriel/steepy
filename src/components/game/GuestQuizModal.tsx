import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BookOpen, RotateCcw, Sparkles } from 'lucide-react';
import { checkQuizAnswer } from '../../lib/noteQuizEngine';
import { playQuizSuccess, playTapSound } from '@/shared/utils/sound';
import { useSteepStore } from '../../store/useSteepStore';
import type { NoteQuizQuestion, QuizFormat } from '../../types/quiz';
import type { DrinkBaseId, VisitorId } from '../../types/wellness';
import { AcDialogBox } from '@/shared/ui/AcDialogBox';
import { BeanIcon, CalmLeafIcon, DrinkCupSvg } from '@/shared/ui/icons';
import { FIGMA_ASSETS } from '@/shared/ui/figmaTokens';
import { UiAssetImg } from '@/shared/ui/UiAssetImg';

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
  matching: 'Matching Type',
};

const PAIR_COLORS = [
  { bg: '#FFF1B8', border: '#D99B30', text: '#5C3D12', badge: '1' },
  { bg: '#D5EEDB', border: '#4E8B5A', text: '#245130', badge: '2' },
  { bg: '#E6DDF7', border: '#7A63A8', text: '#422F6B', badge: '3' },
] as const;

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

/** Deterministic non-identity shuffle for the 3 definition chips */
function shuffleDefinitions(
  pairs: readonly { id: string; term: string; definition: string }[],
  seedStr: string
): { id: string; definition: string }[] {
  const items = pairs.map((p) => ({ id: p.id, definition: p.definition }));
  if (items.length <= 1) return items;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) | 0;
  }
  const offset = (Math.abs(hash) % (items.length - 1)) + 1;
  return [...items.slice(offset), ...items.slice(0, offset)];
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

  const isMatching =
    question?.format === 'matching' &&
    Boolean(question.matchingPairs && question.matchingPairs.length >= 2);
  const hasChoices =
    !isMatching && Boolean(question?.choices && question.choices.length >= 2);

  const [inputMode, setInputMode] = useState<'choices' | 'text'>('choices');
  const [hoveredChoiceIdx, setHoveredChoiceIdx] = useState<number | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [selectedLeftTerm, setSelectedLeftTerm] = useState<string | null>(null);
  const [selectedRightDef, setSelectedRightDef] = useState<string | null>(null);
  /** Map of term -> definition */
  const [pairsMap, setPairsMap] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<'pending' | 'correct' | 'review'>(
    'pending'
  );
  const inputRef = useRef<HTMLInputElement>(null);

  const matchingPairs = question?.matchingPairs ?? [];
  const shuffledDefs = useMemo(
    () =>
      isMatching
        ? shuffleDefinitions(matchingPairs, question?.id ?? 'match')
        : [],
    [isMatching, matchingPairs, question?.id]
  );

  const pairedTermsOrder = useMemo(() => Object.keys(pairsMap), [pairsMap]);
  const allPairsComplete =
    isMatching &&
    matchingPairs.length > 0 &&
    pairedTermsOrder.length === matchingPairs.length;

  useEffect(() => {
    if (!open) return;
    setOutcome('pending');
    setTypedAnswer('');
    setHoveredChoiceIdx(null);
    setSelectedLeftTerm(null);
    setSelectedRightDef(null);
    setPairsMap({});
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
    if (
      !open ||
      !question ||
      outcome !== 'pending' ||
      isMatching ||
      inputMode !== 'text'
    ) {
      return;
    }
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [open, question, outcome, inputMode, isMatching]);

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

  const assignPair = (term: string, definition: string) => {
    playTapSound(soundEnabled);
    setPairsMap((prev) => {
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (k !== term && v !== definition) {
          next[k] = v;
        }
      }
      next[term] = definition;
      return next;
    });
    setSelectedLeftTerm(null);
    setSelectedRightDef(null);
  };

  const handleTermClick = (term: string) => {
    if (pairsMap[term]) {
      playTapSound(soundEnabled);
      setPairsMap((prev) => {
        const next = { ...prev };
        delete next[term];
        return next;
      });
      return;
    }
    if (selectedRightDef) {
      assignPair(term, selectedRightDef);
      return;
    }
    playTapSound(soundEnabled);
    setSelectedLeftTerm((prev) => (prev === term ? null : term));
  };

  const handleDefClick = (definition: string) => {
    const existingTerm = Object.entries(pairsMap).find(
      ([, v]) => v === definition
    )?.[0];
    if (existingTerm) {
      playTapSound(soundEnabled);
      setPairsMap((prev) => {
        const next = { ...prev };
        delete next[existingTerm];
        return next;
      });
      return;
    }
    if (selectedLeftTerm) {
      assignPair(selectedLeftTerm, definition);
      return;
    }
    playTapSound(soundEnabled);
    setSelectedRightDef((prev) => (prev === definition ? null : definition));
  };

  const getColorForTerm = (term: string) => {
    const idx = pairedTermsOrder.indexOf(term);
    return idx >= 0 ? PAIR_COLORS[idx % PAIR_COLORS.length] : null;
  };

  const getColorForDef = (definition: string) => {
    const term = Object.entries(pairsMap).find(([, v]) => v === definition)?.[0];
    return term ? getColorForTerm(term) : null;
  };

  const continueLabel =
    mode === 'cafe_order'
      ? 'Head to Brew Counter'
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
                  className="ac-pill-btn cursor-pointer bg-[#FFFDF7] px-4 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFCC00]"
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onFinish({ answered: false, correct: false });
                  }}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#FFCC00] px-5 py-2 text-sm font-bold text-[#4A3525] hover:bg-[#FFD633]"
                >
                  {drinkBase && <DrinkCupSvg base={drinkBase} size={20} />}
                  <span>{continueLabel}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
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
              <p className="font-display text-base leading-snug font-bold text-[#4A3525] sm:text-lg">
                {question.prompt}
              </p>

              {/* ── 3-PAIR MATCHING UI ── */}
              {outcome === 'pending' && isMatching && (
                <div className="space-y-2 text-left">
                  <p className="text-center text-[11px] font-bold text-[#7D6452]">
                    Tap a term on the left, then its matching definition on the
                    right. Tap any paired chip to undo.
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {/* Left: 3 Term chips */}
                    <div className="space-y-1.5">
                      {matchingPairs.map((pair) => {
                        const pairColor = getColorForTerm(pair.term);
                        const isActive = selectedLeftTerm === pair.term;
                        return (
                          <button
                            key={pair.id}
                            type="button"
                            onClick={() => handleTermClick(pair.term)}
                            style={
                              pairColor
                                ? {
                                    backgroundColor: pairColor.bg,
                                    borderColor: pairColor.border,
                                    color: pairColor.text,
                                  }
                                : isActive
                                  ? {
                                      backgroundColor: '#FFCC00',
                                      borderColor: '#4A3525',
                                      color: '#4A3525',
                                    }
                                  : undefined
                            }
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 text-left text-xs font-extrabold transition-colors ${
                              pairColor || isActive
                                ? ''
                                : 'border-[#4A3525]/35 bg-[#FFFDF7] text-[#4A3525] hover:border-[#4A3525] hover:bg-[#FFF1B8]'
                            }`}
                          >
                            <span className="line-clamp-2">{pair.term}</span>
                            {pairColor ? (
                              <span
                                style={{
                                  backgroundColor: pairColor.border,
                                  color: '#FFFDF7',
                                }}
                                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black"
                              >
                                {pairColor.badge}
                              </span>
                            ) : isActive ? (
                              <UiAssetImg
                                src={FIGMA_ASSETS.dialog.pointerRight}
                                alt=""
                                fallback={<span className="text-xs">▸</span>}
                                className="h-4 w-4 shrink-0 object-contain"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>

                    {/* Right: 3 Shuffled Definition chips */}
                    <div className="space-y-1.5">
                      {shuffledDefs.map((defItem) => {
                        const pairColor = getColorForDef(defItem.definition);
                        const isActive = selectedRightDef === defItem.definition;
                        return (
                          <button
                            key={`def-${defItem.id}`}
                            type="button"
                            onClick={() => handleDefClick(defItem.definition)}
                            style={
                              pairColor
                                ? {
                                    backgroundColor: pairColor.bg,
                                    borderColor: pairColor.border,
                                    color: pairColor.text,
                                  }
                                : isActive
                                  ? {
                                      backgroundColor: '#FFCC00',
                                      borderColor: '#4A3525',
                                      color: '#4A3525',
                                    }
                                  : undefined
                            }
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 text-left text-[11px] leading-snug font-bold transition-colors ${
                              pairColor || isActive
                                ? ''
                                : 'border-[#4A3525]/35 bg-[#FFFDF7] text-[#4A3525] hover:border-[#4A3525] hover:bg-[#FFF1B8]'
                            }`}
                          >
                            <span className="line-clamp-2">
                              {defItem.definition}
                            </span>
                            {pairColor && (
                              <span
                                style={{
                                  backgroundColor: pairColor.border,
                                  color: '#FFFDF7',
                                }}
                                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black"
                              >
                                {pairColor.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-2 pt-1">
                    {pairedTermsOrder.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          setPairsMap({});
                          setSelectedLeftTerm(null);
                          setSelectedRightDef(null);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border-2 border-[#4A3525]/30 bg-[#FFFDF7] px-3 py-1 text-[11px] font-extrabold text-[#7D6452] hover:border-[#4A3525] hover:text-[#4A3525]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Clear</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!allPairsComplete}
                      onClick={() => submitAnswer(JSON.stringify(pairsMap))}
                      className="ac-pill-btn cursor-pointer bg-[#6FB07B] px-5 py-1.5 text-xs font-extrabold text-[#FFFBF0] hover:bg-[#7BC088] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Check ({pairedTermsOrder.length}/{matchingPairs.length})
                    </button>
                  </div>
                </div>
              )}

              {/* ── MULTIPLE CHOICE (Figma #FFCC00 highlight + pointer-right.png) ── */}
              {outcome === 'pending' &&
                !isMatching &&
                inputMode === 'choices' &&
                question.choices &&
                question.choices.length >= 2 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {question.choices.map((choiceText, idx) => {
                      const isActive = hoveredChoiceIdx === idx;
                      return (
                        <button
                          key={`${question.id}-choice-${idx}`}
                          type="button"
                          onMouseEnter={() => setHoveredChoiceIdx(idx)}
                          onMouseLeave={() => setHoveredChoiceIdx(null)}
                          onFocus={() => setHoveredChoiceIdx(idx)}
                          onBlur={() => setHoveredChoiceIdx(null)}
                          onClick={() => submitAnswer(choiceText)}
                          style={{
                            backgroundColor: isActive ? '#FFCC00' : '#FFFDF7',
                          }}
                          className="ac-pill-btn relative flex cursor-pointer items-center justify-center gap-2 px-3.5 py-2 text-center text-xs font-extrabold text-[#4A3525] transition-colors sm:text-sm"
                        >
                          {isActive && (
                            <UiAssetImg
                              src={FIGMA_ASSETS.dialog.pointerRight}
                              alt=""
                              fallback={<span aria-hidden="true">▸</span>}
                              className="h-4 w-4 shrink-0 object-contain"
                            />
                          )}
                          <span className="line-clamp-2">{choiceText}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

              {/* ── TEXT INPUT (Identification / Fill Blank) ── */}
              {outcome === 'pending' && !isMatching && inputMode === 'text' && (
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
                    className="flex-1 rounded-2xl border-2 border-[#4A3525] bg-[#FFFDF7] px-3.5 py-2 text-sm font-bold text-[#4A3525] placeholder:text-[#7D6452]/70 focus:ring-2 focus:ring-[#FFCC00] focus:outline-none"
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

              {/* Pending utility controls */}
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
                    {isMatching ? (
                      <div className="mt-1.5 flex flex-wrap justify-center gap-1.5 text-[11px] font-semibold text-[#285433]">
                        {matchingPairs.map((p) => (
                          <span
                            key={p.id}
                            className="rounded-full border border-[#4E8B5A]/40 bg-[#FFFDF7] px-2.5 py-0.5"
                          >
                            <strong>{p.term}</strong> → {p.definition.slice(0, 36)}
                            {p.definition.length > 36 ? '…' : ''}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-xs font-semibold text-[#285433]">
                        Answer: <strong>{question.answer}</strong>
                      </p>
                    )}
                  </div>

                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        onFinish({ answered: true, correct: true });
                      }}
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#FFCC00] px-5 py-2 text-sm font-bold text-[#4A3525] hover:bg-[#FFD633]"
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
                    {isMatching ? (
                      <div className="space-y-1">
                        <p className="font-display text-sm font-bold text-[#4A3525]">
                          Good refresh! Correct matches:
                        </p>
                        <ul className="mx-auto max-w-xl space-y-1 text-left text-[11px] font-semibold text-[#5E4738]">
                          {matchingPairs.map((p, idx) => (
                            <li
                              key={p.id}
                              style={{ backgroundColor: PAIR_COLORS[idx % PAIR_COLORS.length].bg }}
                              className="rounded-xl border border-[#4A3525]/25 px-2.5 py-1"
                            >
                              <strong className="text-[#4A3525]">{p.term}</strong>:{' '}
                              {p.definition}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <>
                        <p className="font-display text-sm font-bold text-[#4A3525]">
                          Good refresh! Correct answer:{' '}
                          <span className="text-[#C87B3C]">
                            {question.answer}
                          </span>
                        </p>
                        <p className="mt-1 rounded-xl border border-dashed border-[#4A3525]/30 bg-[#FFFDF7] px-3 py-1.5 text-xs leading-relaxed font-semibold text-[#7D6452]">
                          &ldquo;{question.sourceExcerpt}&rdquo;
                        </p>
                      </>
                    )}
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
                      className="ac-pill-btn inline-flex cursor-pointer items-center gap-2 bg-[#FFCC00] px-5 py-2 text-sm font-bold text-[#4A3525] hover:bg-[#FFD633]"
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
