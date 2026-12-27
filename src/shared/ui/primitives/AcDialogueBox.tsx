import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { AcChoiceBubble, type AcDialogueChoice } from './AcChoiceBubble';

export interface AcDialogueBoxProps {
  speaker: string;
  speakerColor?: string;
  portrait?: ReactNode;
  children?: ReactNode;
  /** Optional text revealed with a cozy typewriter effect; click bubble to skip */
  typewriterText?: string;
  /** Docks cleanly at bottom-center so the 3D scene remains visible above */
  anchor?: 'inline' | 'bottom';
  /** Vertical alignment of the speech bubble relative to right-side choice buttons on md+ */
  align?: 'end' | 'center' | 'stretch';
  /** Renders tighter, single-line choice bubbles on the right side */
  compactChoices?: boolean;
  choices?: readonly AcDialogueChoice[];
  footer?: ReactNode;
  className?: string;
}

const DIALOGUE_ALIGN_CLASSES: Record<
  NonNullable<AcDialogueBoxProps['align']>,
  string
> = {
  end: 'md:items-end',
  center: 'md:items-center',
  stretch: 'md:items-stretch',
};

export function AcDialogueBox({
  speaker,
  speakerColor,
  portrait,
  children,
  typewriterText,
  anchor = 'inline',
  align = 'end',
  compactChoices = false,
  choices,
  footer,
  className = '',
}: AcDialogueBoxProps) {
  const [revealedCount, setRevealedCount] = useState(
    typewriterText ? 0 : Number.MAX_SAFE_INTEGER
  );

  useEffect(() => {
    if (!typewriterText) {
      setRevealedCount(Number.MAX_SAFE_INTEGER);
      return;
    }
    setRevealedCount(0);
    const id = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= typewriterText.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 18);
    return () => window.clearInterval(id);
  }, [typewriterText]);

  const isTyping =
    Boolean(typewriterText) && revealedCount < (typewriterText?.length ?? 0);

  const handleBubbleClick = () => {
    if (isTyping && typewriterText) {
      setRevealedCount(typewriterText.length);
    }
  };

  const anchorClass =
    anchor === 'bottom'
      ? 'mx-auto w-full max-w-3xl pb-1'
      : '';

  return (
    <div
      className={`flex flex-col gap-3 md:flex-row ${DIALOGUE_ALIGN_CLASSES[align]} ${anchorClass} ${className}`}
    >
      {/* Main organic cloud dialogue box */}
      <div
        onClick={handleBubbleClick}
        className={`ac-dialogue pattern-cafe-beans relative flex-1 px-5 pt-7 pb-5 sm:px-6 ${
          align === 'stretch' ? 'flex flex-col justify-center' : ''
        }`}
      >
        {/* Perched tilted speaker name pill */}
        <div
          className="ac-speaker-pill absolute -top-4 left-5 text-sm sm:text-base"
          style={speakerColor ? { background: speakerColor } : undefined}
        >
          <span>{speaker}</span>
        </div>

        <div className="flex items-start gap-3.5">
          {portrait && <div className="shrink-0">{portrait}</div>}
          <div className="min-w-0 flex-1 text-sm leading-relaxed font-semibold text-[#4A3525] sm:text-[15px]">
            {typewriterText && (
              <p className="font-display mb-1.5 text-base font-bold text-[#4A3525] sm:text-lg">
                {typewriterText.slice(0, revealedCount)}
              </p>
            )}
            {children}
          </div>
        </div>

        {footer && <div className="mt-4">{footer}</div>}

        {/* Tiny Animal Crossing bouncing continue triangle */}
        <motion.span
          aria-hidden="true"
          animate={{ y: [0, 3.5, 0] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute right-5 bottom-2.5 text-xs font-extrabold text-[#D47452]"
        >
          ▼
        </motion.span>
      </div>

      {/* Optional right-side floating Animal Crossing choice bubbles */}
      {choices && choices.length > 0 && (
        <div
          className={`flex w-full shrink-0 flex-col ${
            compactChoices ? 'gap-2 md:w-[19.5rem]' : 'gap-2.5 md:w-72'
          }`}
        >
          {choices.map((choice) => (
            <AcChoiceBubble
              key={choice.id}
              choice={choice}
              compact={compactChoices}
            />
          ))}
        </div>
      )}
    </div>
  );
}
