import type  { DrinkBaseId } from '@/shared/types';
import type  { DrinkModifierId, DrinkRecipe } from '../types/cafe.types';

export interface DrinkBaseMeta {
  id: DrinkBaseId;
  label: string;
  colorHex: string;
  emoji: string;
}

export interface DrinkModifierMeta {
  id: DrinkModifierId;
  label: string;
  colorHex: string;
  emoji: string;
}

export const DRINK_BASES: readonly DrinkBaseMeta[] = [
  { id: 'chamomile', label: 'Chamomile', colorHex: '#E8C563', emoji: '🌼' },
  { id: 'matcha', label: 'Matcha', colorHex: '#76A665', emoji: '🍵' },
  { id: 'hibiscus', label: 'Hibiscus', colorHex: '#C95B6B', emoji: '🌺' },
  { id: 'ginger', label: 'Ginger', colorHex: '#D99B43', emoji: '🫚' },
  { id: 'lavender', label: 'Lavender', colorHex: '#9C84B8', emoji: '🪻' },
  { id: 'espresso', label: 'Espresso', colorHex: '#5C3A28', emoji: '☕' },
  { id: 'hojicha', label: 'Hojicha', colorHex: '#9E6B43', emoji: '🍂' },
  { id: 'cocoa', label: 'Cocoa', colorHex: '#6E4230', emoji: '🍫' },
  { id: 'peppermint', label: 'Peppermint', colorHex: '#5DA68A', emoji: '🌿' },
  { id: 'turmeric', label: 'Turmeric', colorHex: '#E09D2B', emoji: '✨' },
] as const;

export const DRINK_MODIFIERS: readonly DrinkModifierMeta[] = [
  { id: 'oat_milk', label: 'Oat Milk', colorHex: '#F4ECDC', emoji: '🥛' },
  { id: 'honey', label: 'Wild Honey', colorHex: '#E8A938', emoji: '🍯' },
  { id: 'ice', label: 'Crystal Ice', colorHex: '#C8E6F2', emoji: '🧊' },
  { id: 'mint', label: 'Fresh Mint', colorHex: '#68B07B', emoji: '🍃' },
  { id: 'cinnamon', label: 'Cinnamon', colorHex: '#A65B38', emoji: '🪵' },
  { id: 'lavender_buds', label: 'Lavender Buds', colorHex: '#B296D4', emoji: '💜' },
  { id: 'ginger_slice', label: 'Ginger Slice', colorHex: '#E3B962', emoji: '🍋' },
  { id: 'whipped_cream', label: 'Cloud Cream', colorHex: '#FFF9F0', emoji: '☁️' },
] as const;

export const DRINK_RECIPES: readonly DrinkRecipe[] = [
  {
    id: 'chamomile-honey',
    name: 'Chamomile Honey',
    description: 'Golden blossoms steeped gentle and sweet for busy minds.',
    base: 'chamomile',
    sweetSpotRange: [0.55, 0.82],
    modifiers: ['honey'],
    accentColor: '#E5B84B',
    cupLiquidHex: '#EBC865',
    unlockLevel: 1,
    emoji: '🌼',
  },
  {
    id: 'matcha-oat',
    name: 'Matcha Oat Latte',
    description: 'Velvety stone-ground green tea swirled with warm oat milk.',
    base: 'matcha',
    sweetSpotRange: [0.52, 0.8],
    modifiers: ['oat_milk'],
    accentColor: '#6CA074',
    cupLiquidHex: '#7EB06E',
    unlockLevel: 1,
    emoji: '🍵',
  },
  {
    id: 'iced-hibiscus',
    name: 'Iced Hibiscus Mint',
    description: 'Bright ruby petals over crystal ice and crushed garden mint.',
    base: 'hibiscus',
    sweetSpotRange: [0.5, 0.78],
    modifiers: ['ice', 'mint'],
    accentColor: '#C85A6A',
    cupLiquidHex: '#D15C6E',
    unlockLevel: 1,
    emoji: '🌺',
  },
  {
    id: 'spiced-salabat',
    name: 'Spiced Ginger Salabat',
    description: 'Warming woodland ginger broth with honey and a fresh slice.',
    base: 'ginger',
    sweetSpotRange: [0.6, 0.86],
    modifiers: ['honey', 'ginger_slice'],
    accentColor: '#D48A3B',
    cupLiquidHex: '#DCA049',
    unlockLevel: 2,
    emoji: '🫚',
  },
  {
    id: 'lavender-moon',
    name: 'Lavender Moon Milk',
    description: 'Dreamy twilight infusion topped with oat milk and blossoms.',
    base: 'lavender',
    sweetSpotRange: [0.55, 0.82],
    modifiers: ['oat_milk', 'lavender_buds'],
    accentColor: '#8E75B0',
    cupLiquidHex: '#A78EC7',
    unlockLevel: 2,
    emoji: '🪻',
  },
  {
    id: 'honey-espresso',
    name: 'Honey Espresso Tonic',
    description: 'Crisp iced espresso softened with golden woodland honey.',
    base: 'espresso',
    sweetSpotRange: [0.48, 0.75],
    modifiers: ['ice', 'honey'],
    accentColor: '#6D4834',
    cupLiquidHex: '#633F2B',
    unlockLevel: 3,
    emoji: '☕',
  },
  {
    id: 'roasted-hojicha',
    name: 'Roasted Hojicha',
    description: 'Toasty, low-caffeine roasted green tea with creamy oat milk.',
    base: 'hojicha',
    sweetSpotRange: [0.56, 0.84],
    modifiers: ['oat_milk', 'cinnamon'],
    accentColor: '#9C6842',
    cupLiquidHex: '#A6724B',
    unlockLevel: 3,
    emoji: '🍂',
  },
  {
    id: 'cinnamon-cocoa',
    name: 'Cinnamon Cocoa',
    description: 'Fireside dark cocoa dusted with cinnamon and cloud cream.',
    base: 'cocoa',
    sweetSpotRange: [0.58, 0.86],
    modifiers: ['cinnamon', 'whipped_cream'],
    accentColor: '#7C4936',
    cupLiquidHex: '#6E412F',
    unlockLevel: 4,
    emoji: '🍫',
  },
  {
    id: 'peppermint-clarity',
    name: 'Peppermint Clarity Tea',
    description: 'Cooling garden peppermint over ice to clear afternoon fog.',
    base: 'peppermint',
    sweetSpotRange: [0.5, 0.78],
    modifiers: ['mint', 'ice'],
    accentColor: '#569D82',
    cupLiquidHex: '#64B395',
    unlockLevel: 4,
    emoji: '🌿',
  },
  {
    id: 'golden-turmeric',
    name: 'Golden Turmeric Chai',
    description: 'Luminous spiced turmeric latte with oat milk, cinnamon, and honey.',
    base: 'turmeric',
    sweetSpotRange: [0.6, 0.88],
    modifiers: ['oat_milk', 'cinnamon', 'honey'],
    accentColor: '#DB9A28',
    cupLiquidHex: '#E6AA35',
    unlockLevel: 5,
    emoji: '✨',
  },
] as const;

export function getRecipeById(recipeId: string): DrinkRecipe | undefined {
  return DRINK_RECIPES.find((r) => r.id === recipeId);
}

export function getUnlockedRecipesForLevel(level: number): DrinkRecipe[] {
  return DRINK_RECIPES.filter((r) => r.unlockLevel <= level);
}

export function getDrinkBaseMeta(baseId: DrinkBaseId): DrinkBaseMeta {
  return DRINK_BASES.find((b) => b.id === baseId) ?? DRINK_BASES[0];
}

export function getDrinkModifierMeta(modId: DrinkModifierId): DrinkModifierMeta {
  return DRINK_MODIFIERS.find((m) => m.id === modId) ?? DRINK_MODIFIERS[0];
}
