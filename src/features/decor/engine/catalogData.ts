import type { AnchorSlot, AnchorSlotId, DecorItemId } from '../types/decor.types';
import { ANCHOR_SLOTS } from './anchorSlots';
import type { DecorCatalogItem } from './gridGeometry';
import { SEATING_CATALOG } from './seatingCatalog';

export const DECOR_CATALOG: readonly DecorCatalogItem[] = [
  {
    id: 'parol',
    name: 'Starlight Capiz Lantern',
    description: 'Warm glowing star lantern crafted to hang cleanly from the hotel archway.',
    modelFile: 'decor_parol.glb',
    cost: 15,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    seasonal: 'night',
    emoji: '⭐',
    footprint: { w: 0.7, d: 0.7 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'wind_chime',
    name: 'Bamboo Wind Chime',
    description: 'Soft ceramic and bamboo chimes that sway in the woodland breeze.',
    modelFile: 'decor_wind_chime.glb',
    cost: 20,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    emoji: '🎐',
    footprint: { w: 0.5, d: 0.5 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'teapot',
    name: 'Heirloom Teapot',
    description: 'Hand-thrown stoneware teapot glazed in warm honey cream.',
    modelFile: 'decor_teapot.glb',
    cost: 25,
    category: 'tabletop',
    allowedSlots: ['counter_corner', 'table_center', 'reading_nook'],
    emoji: '🫖',
    footprint: { w: 0.45, d: 0.45 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'book_stack',
    name: 'Cozy Journal Stack',
    description: 'Ribbon-bound herbal notebooks topped with a quiet teacup.',
    modelFile: 'decor_book_stack.glb',
    cost: 20,
    category: 'tabletop',
    allowedSlots: ['reading_nook', 'table_center', 'counter_corner'],
    emoji: '📚',
    footprint: { w: 0.45, d: 0.45 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'cat_plush',
    name: 'Sleepy Cat Figurine',
    description: 'A tiny curled-up ceramic cat keeping watch over the lobby brew bar.',
    modelFile: 'decor_cat_plush.glb',
    cost: 30,
    category: 'tabletop',
    allowedSlots: ['counter_corner', 'table_center', 'reading_nook'],
    emoji: '🐱',
    footprint: { w: 0.4, d: 0.4 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'poinsettia',
    name: 'Evening Crimson Bloom',
    description: 'Velvety crimson blooms nestled in a rustic terracotta pot.',
    modelFile: 'decor_poinsettia.glb',
    cost: 20,
    category: 'ground',
    allowedSlots: [
      'garden_edge_left',
      'garden_edge_right',
      'cottage_sign',
      'path_lantern_left',
      'path_lantern_right',
    ],
    seasonal: 'night',
    emoji: '🌺',
    footprint: { w: 0.65, d: 0.65 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'lantern_post',
    name: 'Terrace Lantern Post',
    description: 'Wrought-iron path lamp casting an amber evening glow.',
    modelFile: 'decor_lantern_post.glb',
    cost: 35,
    category: 'ground',
    allowedSlots: ['path_lantern_left', 'path_lantern_right', 'cottage_sign'],
    emoji: '🏮',
    footprint: { w: 0.65, d: 0.65 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'herb_rack',
    name: 'Drying Herb Rack',
    description: 'Cedar stand hung with fragrant chamomile, sage, and rosemary.',
    modelFile: 'decor_herb_rack.glb',
    cost: 30,
    category: 'ground',
    allowedSlots: ['garden_edge_left', 'garden_edge_right'],
    emoji: '🌿',
    footprint: { w: 1.0, d: 0.8 },
    gridSize: { cols: 2, rows: 1 },
  },
  {
    id: 'flower_box',
    name: 'Lavender Planter Box',
    description: 'Overflowing wooden window box filled with calming purple lavender.',
    modelFile: 'decor_flower_box.glb',
    cost: 25,
    category: 'ground',
    allowedSlots: ['garden_edge_left', 'garden_edge_right', 'cottage_sign'],
    emoji: '🪻',
    footprint: { w: 1.0, d: 0.75 },
    gridSize: { cols: 2, rows: 1 },
  },
  {
    id: 'rug',
    name: 'Woven Welcome Rug',
    description: 'Hand-braided circular rug welcoming guests into Steepy Hotel.',
    modelFile: 'decor_rug.glb',
    cost: 35,
    category: 'ground',
    allowedSlots: ['patio_rug'],
    emoji: '🧶',
    footprint: { w: 2.0, d: 1.4 },
    gridSize: { cols: 2, rows: 2 },
  },
  {
    id: 'tea_sign',
    name: 'Chalkboard Menu Sign',
    description: 'Hand-lettered wooden A-frame showcasing today’s herbal steep.',
    modelFile: 'decor_tea_sign.glb',
    cost: 25,
    category: 'ground',
    allowedSlots: ['cottage_sign', 'path_lantern_right', 'path_lantern_left'],
    emoji: '🪧',
    footprint: { w: 0.75, d: 0.6 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'fairy_arch',
    name: 'Twinkling Fairy Arch',
    description: 'Curved timber garden archway strung with warm firefly lights.',
    modelFile: 'decor_fairy_arch.glb',
    cost: 50,
    category: 'arch',
    allowedSlots: ['garden_arch'],
    emoji: '✨',
    footprint: { w: 1.4, d: 0.9 },
    gridSize: { cols: 2, rows: 2 },
  },
  // 10 New Cozy Expansion Decor Items (total: 22)
  {
    id: 'string_lights',
    name: 'Café String Lights',
    description: 'Warm amber fairy bulbs draped cleanly across the front archway.',
    modelFile: 'decor_string_lights.glb',
    cost: 22,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    seasonal: 'night',
    emoji: '💡',
    footprint: { w: 0.9, d: 0.4 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'hanging_fern',
    name: 'Hanging Boston Fern',
    description: 'Lush woven basket trailing soft emerald fronds beneath the eaves.',
    modelFile: 'decor_hanging_fern.glb',
    cost: 24,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    emoji: '🪴',
    footprint: { w: 0.55, d: 0.55 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'sky_lantern',
    name: 'Paper Sky Lantern',
    description: 'Rounded golden paper lantern casting gentle glow over late-night tea.',
    modelFile: 'decor_sky_lantern.glb',
    cost: 28,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    seasonal: 'night',
    emoji: '🏮',
    footprint: { w: 0.6, d: 0.6 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'wisteria_garland',
    name: 'Wisteria Garland',
    description: 'Cascading lilac blossoms woven along twine for a dreamy café fascia.',
    modelFile: 'decor_wisteria_garland.glb',
    cost: 34,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    emoji: '💜',
    footprint: { w: 0.85, d: 0.45 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'matcha_set',
    name: 'Ceremonial Matcha Set',
    description: 'Speckled ceramic bowl, bamboo whisk, and wooden tray ready to pour.',
    modelFile: 'decor_matcha_set.glb',
    cost: 26,
    category: 'tabletop',
    allowedSlots: ['counter_corner', 'table_center', 'reading_nook'],
    emoji: '🍵',
    footprint: { w: 0.45, d: 0.45 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'candle_trio',
    name: 'Beeswax Candle Trio',
    description: 'Three stepped honey-scented candles flickering warmly on a brass dish.',
    modelFile: 'decor_candle_trio.glb',
    cost: 18,
    category: 'tabletop',
    allowedSlots: ['counter_corner', 'table_center', 'reading_nook'],
    seasonal: 'night',
    emoji: '🕯️',
    footprint: { w: 0.4, d: 0.4 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'koi_fountain',
    name: 'Stone Koi Fountain',
    description: 'Peaceful carved basin with gentle rippling water and lotus petals.',
    modelFile: 'decor_koi_fountain.glb',
    cost: 65,
    category: 'ground',
    allowedSlots: ['path_lantern_left', 'path_lantern_right', 'patio_rug'],
    emoji: '⛲',
    footprint: { w: 1.5, d: 1.5 },
    gridSize: { cols: 2, rows: 2 },
  },
  {
    id: 'cafe_bench',
    name: 'Cedar Garden Bench',
    description: 'Slatted wooden waiting bench dressed with a soft cream seat cushion.',
    modelFile: 'decor_cafe_bench.glb',
    cost: 38,
    category: 'ground',
    allowedSlots: ['garden_edge_left', 'garden_edge_right', 'cottage_sign'],
    emoji: '🪑',
    footprint: { w: 1.4, d: 0.7 },
    gridSize: { cols: 2, rows: 1 },
  },
  {
    id: 'bonsai_pine',
    name: 'Sculpted Bonsai Pine',
    description: 'Tranquil miniature pine potted in glazed river-stone ceramic.',
    modelFile: 'decor_bonsai_pine.glb',
    cost: 42,
    category: 'ground',
    allowedSlots: ['garden_edge_left', 'garden_edge_right', 'path_lantern_left', 'path_lantern_right', 'cottage_sign'],
    emoji: '🌲',
    footprint: { w: 0.75, d: 0.75 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'moon_pergola',
    name: 'Moonbeam Timber Pergola',
    description: 'Graceful latticed arbor ideal for framing your expanded garden café.',
    modelFile: 'decor_moon_pergola.glb',
    cost: 80,
    category: 'arch',
    allowedSlots: ['garden_arch'],
    emoji: '🌙',
    footprint: { w: 1.8, d: 1.2 },
    gridSize: { cols: 2, rows: 2 },
  },
  ...SEATING_CATALOG,
] as const;

export function getDecorById(id: DecorItemId | string): DecorCatalogItem | undefined {
  return DECOR_CATALOG.find((item) => item.id === id);
}

export function getAnchorById(id: AnchorSlotId | string): AnchorSlot | undefined {
  return ANCHOR_SLOTS.find((slot) => slot.id === id);
}

export function isDecorAllowedAtAnchor(
  decorId: DecorItemId,
  anchorId: AnchorSlotId
): boolean {
  const item = getDecorById(decorId);
  if (!item) return false;
  if (item.allowedSlots.includes(anchorId)) return true;
  if (
    item.category === 'hanging' &&
    (anchorId.startsWith('fascia_hook_') ||
      anchorId === 'porch_hook_left' ||
      anchorId === 'porch_hook_right')
  ) {
    return true;
  }
  if (
    item.category === 'tabletop' &&
    (anchorId === 'lobby_table' || anchorId.startsWith('cafe_table_top_'))
  ) {
    return true;
  }
  return false;
}

export function getValidAnchorsForDecor(decorId: DecorItemId): AnchorSlot[] {
  const item = getDecorById(decorId);
  if (!item) return [];
  return ANCHOR_SLOTS.filter((slot) => item.allowedSlots.includes(slot.id));
}
