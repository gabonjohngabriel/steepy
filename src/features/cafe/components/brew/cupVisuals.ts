import type { DrinkModifierId } from '../../types/cafe.types';

export const GARNISH_BADGE_META: Record<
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

export const GARNISH_IDS: readonly DrinkModifierId[] = [
  'mint',
  'cinnamon',
  'lavender_buds',
  'ginger_slice',
  'honey',
];

// Interior cup basin bounds inside the 260x218 SVG coordinate system
export const CUP_INNER_TOP = 68;
export const CUP_INNER_BOTTOM = 176;
export const CUP_INNER_HEIGHT = CUP_INNER_BOTTOM - CUP_INNER_TOP; // 108px
