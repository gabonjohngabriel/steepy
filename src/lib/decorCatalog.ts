import type { AnchorSlot, AnchorSlotId, DecorItem, DecorItemId } from '../types/wellness';

export interface DecorFootprint {
  w: number;
  d: number;
}

export interface DecorCatalogItem extends DecorItem {
  footprint: DecorFootprint;
}

export type PlaceDecorResult =
  | { ok: true }
  | { ok: false; reason: 'occupied' | 'overlaps'; withAnchorId?: AnchorSlotId };

/**
 * 12 curated, physically grounded 3D anchor slots anchored onto the Steepy Hotel
 * Floor 1 Grand Lobby & Outdoor Garden Patio layout:
 * - Hotel Grand Archway hooks: (-2.2, 2.5, -1.65) and (2.2, 2.5, -1.65)
 * - Indoor Lobby Brew Bar corner: (0.45, 1.05, -3.15)
 * - Outdoor West & East Patio tables: (-3.5, 0, 1.8) and (3.5, 0, 1.8)
 * - Indoor Lobby Lounge table: (2.4, 0, -2.5)
 * - Herb Planter: (-6.5, 0, -1.2), Cat Cart: (6.5, 0, -1.2)
 */
export const ANCHOR_SLOTS: readonly AnchorSlot[] = [
  {
    id: 'porch_hook_left',
    label: 'West Archway Hook',
    category: 'hanging',
    position: [-3.2, 2.55, -1.65],
    rotationY: 0,
  },
  {
    id: 'porch_hook_right',
    label: 'East Archway Hook',
    category: 'hanging',
    position: [3.65, 2.55, -1.65],
    rotationY: 0,
  },
  {
    id: 'counter_corner',
    label: 'Lobby Brew Bar Corner',
    category: 'tabletop',
    position: [0.45, 1.05, -3.15],
    rotationY: -0.3,
  },
  {
    id: 'table_center',
    label: 'East Patio Table',
    category: 'tabletop',
    position: [3.5, 0.78, 1.8],
    rotationY: 0,
  },
  {
    id: 'reading_nook',
    label: 'West Patio Table',
    category: 'tabletop',
    position: [-3.5, 0.78, 1.8],
    rotationY: 0.35,
  },
  {
    id: 'garden_arch',
    label: 'Garden Planter Arch',
    category: 'arch',
    position: [-5.1, 0.0, 0.45],
    rotationY: Math.PI / 2,
  },
  {
    id: 'garden_edge_left',
    label: 'North Planter Edge',
    category: 'ground',
    position: [-5.35, 0.0, -2.05],
    rotationY: 0.25,
  },
  {
    id: 'garden_edge_right',
    label: 'South Planter Edge',
    category: 'ground',
    position: [-5.35, 0.0, -0.25],
    rotationY: -0.2,
  },
  {
    id: 'path_lantern_left',
    label: 'West Terrace Lantern',
    category: 'ground',
    position: [-2.15, 0.0, 0.4],
    rotationY: 0.2,
  },
  {
    id: 'path_lantern_right',
    label: 'East Terrace Lantern',
    category: 'ground',
    position: [2.15, 0.0, 0.4],
    rotationY: -0.2,
  },
  {
    id: 'cottage_sign',
    label: 'Hotel Entryway Sign',
    category: 'ground',
    position: [3.65, 0.0, -1.35],
    rotationY: -0.4,
  },
  {
    id: 'patio_rug',
    label: 'Grand Entryway Mat',
    category: 'ground',
    position: [0.0, 0.02, 0.25],
    rotationY: 0,
  },
] as const;

/**
 * 12 hero decor props matching the Blender 5.2 `.glb` models in `public/models/`.
 */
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
  },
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
  return item.allowedSlots.includes(anchorId);
}

export function getValidAnchorsForDecor(decorId: DecorItemId): AnchorSlot[] {
  const item = getDecorById(decorId);
  if (!item) return [];
  return ANCHOR_SLOTS.filter((slot) => item.allowedSlots.includes(slot.id));
}

export function canPlaceDecor(
  decorId: DecorItemId,
  anchorId: AnchorSlotId,
  placed: Partial<Record<AnchorSlotId, DecorItemId | null>>
): PlaceDecorResult {
  if (placed[anchorId]) {
    return { ok: false, reason: 'occupied' };
  }

  const item = getDecorById(decorId);
  const targetAnchor = getAnchorById(anchorId);
  if (!item || !targetAnchor) {
    return { ok: false, reason: 'occupied' };
  }

  const [tx, ty, tz] = targetAnchor.position;

  for (const [otherIdRaw, otherDecorId] of Object.entries(placed)) {
    if (!otherDecorId) continue;
    const otherAnchorId = otherIdRaw as AnchorSlotId;
    if (otherAnchorId === anchorId) continue;

    const otherAnchor = getAnchorById(otherAnchorId);
    const otherItem = getDecorById(otherDecorId);
    if (!otherAnchor || !otherItem) continue;

    const [ox, oy, oz] = otherAnchor.position;
    // Ignore items on clearly separated vertical layers (e.g. hanging archway hooks vs ground)
    if (Math.abs(ty - oy) >= 1.5) continue;

    const overlapX =
      Math.abs(tx - ox) < (item.footprint.w + otherItem.footprint.w) / 2;
    const overlapZ =
      Math.abs(tz - oz) < (item.footprint.d + otherItem.footprint.d) / 2;

    if (overlapX && overlapZ) {
      return { ok: false, reason: 'overlaps', withAnchorId: otherAnchorId };
    }
  }

  return { ok: true };
}
