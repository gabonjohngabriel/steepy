import type { DrinkBaseId } from '@/shared/types';
import { COCOA, CREAM } from './iconConstants';

const DRINK_VISUALS: Record<
  DrinkBaseId,
  { liquid: string; foam: string; mug: string; steam: string }
> = {
  chamomile: { liquid: '#F3C856', foam: '#FFF7D6', mug: '#FFFBF0', steam: '#E3B04B' },
  matcha: { liquid: '#77B26B', foam: '#DCEFD2', mug: '#FFFBF0', steam: '#6FB07B' },
  hibiscus: { liquid: '#D45B72', foam: '#F9D6DC', mug: '#FFF8F4', steam: '#C96778' },
  ginger: { liquid: '#E0913F', foam: '#FCE5C2', mug: '#FFFBF0', steam: '#D47452' },
  lavender: { liquid: '#A389C9', foam: '#EDE4FA', mug: '#FBF8FF', steam: '#8F7BB5' },
  espresso: { liquid: '#5A3825', foam: '#D8A36D', mug: '#F7EFE0', steam: '#9C5623' },
  hojicha: { liquid: '#B87B49', foam: '#F3DFC5', mug: '#FFFBF0', steam: '#B87B49' },
  cocoa: { liquid: '#6E4432', foam: '#FFF5E6', mug: '#FBECE2', steam: '#A56C4C' },
  peppermint: { liquid: '#68BA9F', foam: '#DDF5EC', mug: '#F7FDFB', steam: '#5CA58C' },
  turmeric: { liquid: '#EBA934', foam: '#FFF0C4', mug: '#FFFBF0', steam: '#D99429' },
};

export interface DrinkCupSvgProps {
  base: DrinkBaseId;
  className?: string;
  size?: number;
}

/** Illustrated ceramic café mug with colored tea/coffee, crema/foam, and steam */
export function DrinkCupSvg({
  base,
  className = '',
  size = 40,
}: DrinkCupSvgProps) {
  const palette = DRINK_VISUALS[base] ?? DRINK_VISUALS.chamomile;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Gentle steam wisps */}
      <path
        d="M15.5 11.5C14.2 9.5 16.8 8 15.5 6"
        stroke={palette.steam}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M22.5 10.5C21.2 8.2 23.8 6.8 22.5 4.5"
        stroke={palette.steam}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Saucer */}
      <ellipse
        cx="19.5"
        cy="37"
        rx="14"
        ry="3.6"
        fill="#EDE2CE"
        stroke={COCOA}
        strokeWidth="2.4"
      />

      {/* Handle */}
      <path
        d="M30 20H33.5C36.3 20 38 22 38 24.8C38 27.6 36.3 29.6 33.5 29.6H29.8"
        stroke={COCOA}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M30.4 20.6H33.3C35.2 20.6 36.4 22.1 36.4 24.8C36.4 27.5 35.2 29 33.3 29H30.2"
        stroke={palette.mug}
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Mug body */}
      <path
        d="M8.5 16.5H30.5V27.5C30.5 32.8 26.2 36.5 20.8 36.5H18.2C12.8 36.5 8.5 32.8 8.5 27.5V16.5Z"
        fill={palette.mug}
        stroke={COCOA}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Colored liquid band peek / cozy stripe */}
      <path
        d="M10.8 22.5H28.2V27C28.2 30.8 24.9 33.8 20.6 33.8H18.4C14.1 33.8 10.8 30.8 10.8 27V22.5Z"
        fill={palette.liquid}
        opacity="0.22"
      />

      {/* Top rim & liquid ellipse */}
      <ellipse
        cx="19.5"
        cy="16.8"
        rx="11"
        ry="4.2"
        fill={palette.liquid}
        stroke={COCOA}
        strokeWidth="2.4"
      />

      {/* Foam / crema heart swirl */}
      <ellipse cx="18.5" cy="16.4" rx="5.6" ry="1.9" fill={palette.foam} opacity="0.92" />

      {/* Specular gloss on mug */}
      <path
        d="M12 22V28"
        stroke={CREAM}
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.9"
      />
    </svg>
  );
}
