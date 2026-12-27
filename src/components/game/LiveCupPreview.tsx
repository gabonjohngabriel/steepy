import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { DrinkModifierId } from '../../types/wellness';
import { FIGMA_FAST_SPRING } from '@/shared/ui/MotionPrimitives';

export interface LiveCupPreviewProps {
  fill01: number;
  liquidHex: string;
  sweetSpotRange: [number, number];
  isPouring: boolean;
  chosenBaseLabel: string | null;
  modifiers: readonly DrinkModifierId[];
  inSweetSpot: boolean;
  overSweetSpot: boolean;
}

const GARNISH_BADGE_META: Record<
  DrinkModifierId,
  { label: string; emoji: string; bgHex: string }
> = {
  mint: { label: 'Mint', emoji: '🌿', bgHex: '#E5F4E8' },
  cinnamon: { label: 'Cinnamon', emoji: '🪵', bgHex: '#F7E7DB' },
  lavender_buds: { label: 'Lavender', emoji: '🪻', bgHex: '#EFE8FA' },
  ginger_slice: { label: 'Ginger', emoji: '🫚', bgHex: '#FBF1D6' },
  honey: { label: 'Honey', emoji: '🍯', bgHex: '#FEF2CC' },
  oat_milk: { label: 'Oat Milk', emoji: '🥛', bgHex: '#FBF5EA' },
  whipped_cream: { label: 'Cream', emoji: '☁️', bgHex: '#FFFDF8' },
  ice: { label: 'Ice', emoji: '🧊', bgHex: '#E7F4FC' },
};

const GARNISH_IDS: readonly DrinkModifierId[] = [
  'mint',
  'cinnamon',
  'lavender_buds',
  'ginger_slice',
  'honey',
];

// Interior cup basin bounds inside the 260x218 SVG coordinate system
const CUP_INNER_TOP = 68;
const CUP_INNER_BOTTOM = 176;
const CUP_INNER_HEIGHT = CUP_INNER_BOTTOM - CUP_INNER_TOP; // 108px

export function LiveCupPreview({
  fill01,
  liquidHex,
  sweetSpotRange,
  isPouring,
  chosenBaseLabel,
  modifiers,
  inSweetSpot,
  overSweetSpot,
}: LiveCupPreviewProps) {
  const uid = useId();
  const clipId = `live-cup-interior-${uid}`;

  const [vesselImgLoaded, setVesselImgLoaded] = useState(false);
  const [vesselImgFailed, setVesselImgFailed] = useState(false);

  const clampedFill = Math.max(0, Math.min(1, fill01));
  const fillPercent = Math.round(clampedFill * 100);

  // Y coordinate of the liquid surface (176 at 0%, 68 at 100%)
  const surfaceY = CUP_INNER_BOTTOM - clampedFill * CUP_INNER_HEIGHT;

  // Sweet-spot bracket Y coordinates (higher fill = smaller Y)
  const sweetMin = Math.max(0, Math.min(1, sweetSpotRange[0]));
  const sweetMax = Math.max(sweetMin, Math.min(1, sweetSpotRange[1]));
  const sweetTopY = CUP_INNER_BOTTOM - sweetMax * CUP_INNER_HEIGHT;
  const sweetBottomY = CUP_INNER_BOTTOM - sweetMin * CUP_INNER_HEIGHT;
  const sweetHeight = Math.max(6, sweetBottomY - sweetTopY);

  const hasOatMilk = modifiers.includes('oat_milk');
  const hasWhippedCream = modifiers.includes('whipped_cream');
  const hasIce = modifiers.includes('ice');
  const hasMint = modifiers.includes('mint');
  const hasCinnamon = modifiers.includes('cinnamon');
  const hasLavender = modifiers.includes('lavender_buds');
  const hasGinger = modifiers.includes('ginger_slice');
  const hasHoney = modifiers.includes('honey');

  const activeGarnishes = GARNISH_IDS.filter((id) => modifiers.includes(id));

  const bracketColor = inSweetSpot
    ? '#3F8450'
    : overSweetSpot
      ? '#C85547'
      : '#B77B22';

  const statusPillBg = inSweetSpot
    ? 'bg-[#E3F3E6] text-[#214D2C] border-[#241C18]'
    : overSweetSpot
      ? 'bg-[#FCE6E2] text-[#7D261D] border-[#241C18]'
      : 'bg-[#FFFDF8] text-[#241C18] border-[#241C18]';

  const showSteam = clampedFill > 0.25;

  return (
    <div className="relative flex flex-col items-center w-full select-none">
      {/* Main illustrated teacup stage */}
      <div className="relative w-full max-w-[276px] aspect-[260/218]">
        {/* Layered SVG: steam, pour stream, clipped liquid + waves + modifiers, sweet-spot bracket, and fallback mug */}
        <svg
          viewBox="0 0 260 218"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label={`Tea cup filled to ${fillPercent} percent${chosenBaseLabel ? ` with ${chosenBaseLabel}` : ''}`}
        >
          <defs>
            {/* Interior glass/ceramic basin clip mask aligned to vessel */}
            <clipPath id={clipId}>
              <path d="M 52 68 L 160 68 L 154 154 C 152 169 140 176 124 176 L 88 176 C 72 176 60 169 58 154 Z" />
            </clipPath>
          </defs>

          {/* Soft table shadow under saucer */}
          <ellipse
            cx="106"
            cy="196"
            rx="68"
            ry="10"
            fill="#3B261C"
            opacity="0.18"
          />

          {/* Gentle rising steam wisps when fill01 > 0.25 */}
          <AnimatePresence>
            {showSteam && (
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                {[
                  { x: 82, delay: 0, dx: 4 },
                  { x: 106, delay: 0.75, dx: -5 },
                  { x: 130, delay: 1.45, dx: 4 },
                ].map((wisp, idx) => (
                  <motion.path
                    key={idx}
                    d={`M ${wisp.x} 54 C ${wisp.x - 6} 42, ${wisp.x + 7} 32, ${wisp.x - 2} 18`}
                    fill="none"
                    stroke="#8A7A6B"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    initial={{ opacity: 0, y: 8, x: 0 }}
                    animate={{
                      opacity: [0, 0.55, 0.38, 0],
                      y: [8, -4, -14, -22],
                      x: [0, wisp.dx, -wisp.dx * 0.6, 0],
                    }}
                    transition={{
                      duration: 2.7,
                      repeat: Infinity,
                      delay: wisp.delay,
                      ease: 'easeInOut',
                    }}
                  />
                ))}
              </motion.g>
            )}
          </AnimatePresence>

          {/* Back rim of fallback vessel (visible behind liquid when PNG not loaded) */}
          {!vesselImgLoaded && (
            <ellipse
              cx="106"
              cy="66"
              rx="56"
              ry="9"
              fill="#F3EAD9"
              stroke="#241C18"
              strokeWidth="2.6"
            />
          )}

          {/* Cup interior background fill (warm glass tint) */}
          <path
            d="M 52 68 L 160 68 L 154 154 C 152 169 140 176 124 176 L 88 176 C 72 176 60 169 58 154 Z"
            fill="#FFFDF8"
            opacity={vesselImgLoaded ? 0.88 : 0.96}
          />

          {/* Sweet-spot subtle interior guide band */}
          <g clipPath={`url(#${clipId})`}>
            <rect
              x="46"
              y={sweetTopY}
              width="120"
              height={sweetHeight}
              fill={bracketColor}
              opacity={inSweetSpot ? 0.16 : 0.08}
            />
          </g>

          {/* Pouring tea stream descending into the cup */}
          <AnimatePresence>
            {isPouring && (
              <motion.g
                initial={{ opacity: 0, scaleY: 0.2 }}
                animate={{ opacity: 1, scaleY: 1 }}
                exit={{ opacity: 0, scaleY: 0.2 }}
                transition={{ duration: 0.14 }}
                style={{ transformOrigin: '106px 6px' }}
              >
                {/* Main pouring stream */}
                <path
                  d={`M 102 4 Q 106 ${Math.max(36, surfaceY * 0.5)} 103 ${Math.max(72, surfaceY + 4)} L 109 ${Math.max(72, surfaceY + 4)} Q 110 ${Math.max(36, surfaceY * 0.5)} 110 4 Z`}
                  fill={liquidHex}
                  stroke="#241C18"
                  strokeWidth="1.6"
                />
                {/* Glossy highlight streak on stream */}
                <motion.line
                  x1="105"
                  y1="8"
                  x2="105"
                  y2={Math.max(72, surfaceY)}
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                  strokeDasharray="6 6"
                  opacity="0.65"
                  animate={{ strokeDashoffset: [0, -24] }}
                  transition={{ duration: 0.35, repeat: Infinity, ease: 'linear' }}
                />
                {/* Splash droplets at liquid surface */}
                <motion.circle
                  cx="98"
                  cy={Math.max(70, surfaceY - 2)}
                  r="2.6"
                  fill={liquidHex}
                  animate={{ y: [0, -8, -2], x: [0, -5, -8], opacity: [0.9, 0.7, 0] }}
                  transition={{ duration: 0.45, repeat: Infinity, ease: 'easeOut' }}
                />
                <motion.circle
                  cx="114"
                  cy={Math.max(70, surfaceY - 2)}
                  r="2.2"
                  fill={liquidHex}
                  animate={{ y: [0, -9, -1], x: [0, 6, 9], opacity: [0.9, 0.7, 0] }}
                  transition={{
                    duration: 0.45,
                    repeat: Infinity,
                    delay: 0.18,
                    ease: 'easeOut',
                  }}
                />
              </motion.g>
            )}
          </AnimatePresence>

          {/* Clipped Liquid + Wave Crest + Milk/Foam Swirl + Ice Cubes + In-Cup Garnishes */}
          <g clipPath={`url(#${clipId})`}>
            {clampedFill > 0.004 && (
              <motion.g
                initial={false}
                animate={{ y: surfaceY }}
                transition={
                  isPouring
                    ? { duration: 0.06, ease: 'linear' }
                    : FIGMA_FAST_SPRING
                }
              >
                {/* Back wave crest (subtle depth layer) */}
                <motion.path
                  d="M 20 0 Q 45 -5 70 0 T 120 0 T 170 0 T 220 0 L 220 130 L 20 130 Z"
                  fill={liquidHex}
                  opacity="0.6"
                  animate={{ x: [0, -50] }}
                  transition={{
                    duration: isPouring ? 1.1 : 2.6,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                />

                {/* Primary animated liquid body with wave crest */}
                <motion.path
                  d="M 20 1 Q 45 6 70 1 T 120 1 T 170 1 T 220 1 L 220 130 L 20 130 Z"
                  fill={liquidHex}
                  animate={{ x: [-50, 0] }}
                  transition={{
                    duration: isPouring ? 0.95 : 2.1,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                />

                {/* Honey golden ribbon glow at bottom/middle when honey is added */}
                {hasHoney && (
                  <path
                    d="M 52 24 Q 82 34 108 24 T 162 28 L 162 120 L 52 120 Z"
                    fill="#F2B84B"
                    opacity="0.28"
                  />
                )}

                {/* Creamy oat milk / foam swirl layer */}
                {(hasOatMilk || hasWhippedCream) && (
                  <motion.g
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={FIGMA_FAST_SPRING}
                  >
                    <motion.path
                      d="M 22 2 Q 52 -3 82 4 T 142 3 T 202 3 L 202 18 Q 160 24 118 16 T 22 18 Z"
                      fill="#FFF8EB"
                      opacity={hasOatMilk ? 0.82 : 0.65}
                      animate={{ x: [-18, 0, -18] }}
                      transition={{
                        duration: 3.4,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                    />
                    <path
                      d="M 60 22 Q 86 15 112 24 T 156 19"
                      fill="none"
                      stroke="#FFFDF8"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                  </motion.g>
                )}

                {/* Floating hand-inked ice cubes */}
                {hasIce && (
                  <g>
                    {[
                      { x: 70, y: 2, rot: -14, delay: 0 },
                      { x: 102, y: 5, rot: 11, delay: 0.45 },
                      { x: 130, y: 1, rot: -8, delay: 0.9 },
                    ].map((cube, idx) => (
                      <motion.g
                        key={idx}
                        animate={{ y: [0, 3.5, 0], rotate: [cube.rot, cube.rot + 4, cube.rot] }}
                        transition={{
                          duration: 2.3,
                          repeat: Infinity,
                          delay: cube.delay,
                          ease: 'easeInOut',
                        }}
                        style={{ transformOrigin: `${cube.x + 8}px ${cube.y + 8}px` }}
                      >
                        <rect
                          x={cube.x}
                          y={cube.y}
                          width="17"
                          height="16"
                          rx="4"
                          fill="#EBF7FF"
                          fillOpacity="0.86"
                          stroke="#241C18"
                          strokeWidth="1.8"
                        />
                        <path
                          d={`M ${cube.x + 3.5} ${cube.y + 4.5} L ${cube.x + 10} ${cube.y + 4.5} M ${cube.x + 3.5} ${cube.y + 8} L ${cube.x + 7} ${cube.y + 8}`}
                          stroke="#FFFFFF"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </motion.g>
                    ))}
                  </g>
                )}

                {/* Floating lavender buds */}
                {hasLavender && (
                  <g>
                    {[
                      { cx: 78, cy: 5, r: 2.6 },
                      { cx: 92, cy: 3, r: 2.2 },
                      { cx: 116, cy: 6, r: 2.7 },
                      { cx: 134, cy: 4, r: 2.3 },
                    ].map((bud, idx) => (
                      <ellipse
                        key={idx}
                        cx={bud.cx}
                        cy={bud.cy}
                        rx={bud.r}
                        ry={bud.r * 0.65}
                        fill="#8E75B0"
                        stroke="#241C18"
                        strokeWidth="1.2"
                      />
                    ))}
                  </g>
                )}

                {/* Whipped cream cloud dollop resting on top of the liquid */}
                {hasWhippedCream && (
                  <motion.path
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={FIGMA_FAST_SPRING}
                    style={{ transformOrigin: '106px 0px' }}
                    d="M 74 3 C 74 -7 86 -10 92 -6 C 96 -15 114 -16 119 -6 C 127 -9 138 -5 138 3 Z"
                    fill="#FFFDF9"
                    stroke="#241C18"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                )}

                {/* Subtle surface rim highlight */}
                <line
                  x1="56"
                  y1="3"
                  x2="156"
                  y2="3"
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                  opacity="0.45"
                />
              </motion.g>
            )}
          </g>

          {/* Rim-level garnishes (cinnamon stick, ginger slice, mint sprig) */}
          {hasCinnamon && (
            <motion.g
              initial={{ opacity: 0, y: -6, rotate: 8 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={FIGMA_FAST_SPRING}
            >
              <path
                d="M 134 46 L 144 49 L 130 92 L 120 89 Z"
                fill="#A7623E"
                stroke="#241C18"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <line
                x1="138"
                y1="50"
                x2="127"
                y2="86"
                stroke="#D4956E"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </motion.g>
          )}

          {hasGinger && (
            <motion.g
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={FIGMA_FAST_SPRING}
              style={{ transformOrigin: '58px 66px' }}
            >
              <circle
                cx="56"
                cy="65"
                r="11"
                fill="#F2C864"
                stroke="#241C18"
                strokeWidth="2.1"
              />
              <circle
                cx="56"
                cy="65"
                r="6.5"
                fill="#FCE7A8"
                stroke="#C99B3B"
                strokeWidth="1.2"
              />
            </motion.g>
          )}

          {hasMint && (
            <motion.g
              initial={{ scale: 0.65, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={FIGMA_FAST_SPRING}
              style={{ transformOrigin: '80px 64px' }}
            >
              <path
                d="M 78 66 C 68 56 68 47 80 46 C 86 52 84 61 78 66 Z"
                fill="#6CA074"
                stroke="#241C18"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M 80 66 C 85 55 96 52 100 60 C 94 67 86 68 80 66 Z"
                fill="#7FB587"
                stroke="#241C18"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </motion.g>
          )}

          {/* Crisp hand-inked SVG glass mug fallback (rendered when vessel PNG isn't loaded) */}
          {!vesselImgLoaded && (
            <g>
              {/* Mug handle on the right */}
              <path
                d="M 158 84 C 183 84 185 138 154 142"
                fill="none"
                stroke="#241C18"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M 158 84 C 183 84 185 138 154 142"
                fill="none"
                stroke="#FBF6EC"
                strokeWidth="5"
                strokeLinecap="round"
              />

              {/* Saucer beneath the mug */}
              <path
                d="M 38 178 C 46 194 166 194 174 178 C 162 183 50 183 38 178 Z"
                fill="#FFF8E7"
                stroke="#3B261C"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />

              {/* Mug body outer espresso ink silhouette */}
              <path
                d="M 50 66 L 162 66 L 155 155 C 153 171 141 178 124 178 L 88 178 C 71 178 59 171 57 155 Z"
                fill="none"
                stroke="#241C18"
                strokeWidth="3"
                strokeLinejoin="round"
              />

              {/* Front rim lip */}
              <path
                d="M 50 66 C 64 74 148 74 162 66"
                fill="none"
                stroke="#241C18"
                strokeWidth="2.4"
                strokeLinecap="round"
              />

              {/* Subtle glass highlight glare */}
              <path
                d="M 64 86 L 67 146"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.58"
              />
              <circle cx="68" cy="156" r="2.2" fill="#FFFFFF" opacity="0.65" />
            </g>
          )}

          {/* Dashed Sweet-Spot Target Bracket on the right side */}
          <g>
            {/* Full 0..100% subtle scale rail */}
            <line
              x1="194"
              y1={CUP_INNER_TOP}
              x2="194"
              y2={CUP_INNER_BOTTOM}
              stroke="#241C18"
              strokeWidth="1.4"
              strokeDasharray="3 4"
              opacity="0.28"
            />

            {/* Dashed sweet-spot bracket */}
            <path
              d={`M 188 ${sweetTopY} L 198 ${sweetTopY} L 198 ${sweetBottomY} L 188 ${sweetBottomY}`}
              fill="none"
              stroke={bracketColor}
              strokeWidth="2.6"
              strokeDasharray="4 3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Target range micro-label */}
            <text
              x="204"
              y={sweetTopY + sweetHeight / 2 + 3.5}
              fill={bracketColor}
              fontSize="10"
              fontWeight="800"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              {Math.round(sweetMin * 100)}–{Math.round(sweetMax * 100)}%
            </text>

            {/* Live fill pointer triangle */}
            <motion.polygon
              points="184,0 192,-4.5 192,4.5"
              fill={inSweetSpot ? '#3F8450' : overSweetSpot ? '#C85547' : '#241C18'}
              animate={{ y: surfaceY }}
              transition={
                isPouring ? { duration: 0.06, ease: 'linear' } : FIGMA_FAST_SPRING
              }
            />
          </g>
        </svg>

        {/* Optional illustrated vessel PNG composited cleanly over the interior liquid mask */}
        {!vesselImgFailed && (
          <img
            src="/assets/cup/tea_cup_vessel.png"
            alt=""
            aria-hidden="true"
            onLoad={() => setVesselImgLoaded(true)}
            onError={() => setVesselImgFailed(true)}
            className={`absolute inset-0 w-full h-full object-contain pointer-events-none select-none mix-blend-multiply transition-opacity duration-200 ${
              vesselImgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {/* Live percentage pill floating near top-right */}
        <div
          className={`absolute top-1.5 right-0 px-2.5 py-1 rounded-full border-2 text-xs font-extrabold tabular-nums shadow-[2px_2.5px_0px_#241C18] transition-colors ${statusPillBg}`}
        >
          <span>{fillPercent}%</span>
          {inSweetSpot && (
            <span className="ml-1 text-[10px] font-bold">★ Sweet</span>
          )}
          {overSweetSpot && (
            <span className="ml-1 text-[10px] font-bold">Over</span>
          )}
        </div>
      </div>

      {/* Chosen Tea Base Label & Active Garnish Badges */}
      <div className="mt-1 flex flex-col items-center gap-1.5 w-full">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDF8] border-2 border-[#241C18] shadow-[2px_2.5px_0px_#241C18] text-xs font-bold text-[#241C18]">
          <span
            className="w-2.5 h-2.5 rounded-full border border-[#241C18] shrink-0"
            style={{ backgroundColor: chosenBaseLabel ? liquidHex : '#E6DCC8' }}
          />
          <span>{chosenBaseLabel ?? 'Pick a tea base'}</span>
        </div>

        {/* Garnish badges (mint, cinnamon, lavender_buds, ginger_slice, honey) */}
        <AnimatePresence>
          {activeGarnishes.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={FIGMA_FAST_SPRING}
              className="flex flex-wrap items-center justify-center gap-1"
            >
              {activeGarnishes.map((modId) => {
                const meta = GARNISH_BADGE_META[modId];
                return (
                  <motion.span
                    key={modId}
                    initial={{ scale: 0.75, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.75, opacity: 0 }}
                    transition={FIGMA_FAST_SPRING}
                    style={{ backgroundColor: meta.bgHex }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border-[1.5px] border-[#241C18] text-[11px] font-bold text-[#241C18] shadow-[1.5px_2px_0px_rgba(36,28,24,0.85)]"
                  >
                    <span aria-hidden="true">{meta.emoji}</span>
                    <span>{meta.label}</span>
                  </motion.span>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
