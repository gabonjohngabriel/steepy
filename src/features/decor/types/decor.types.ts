export type LegacyAnchorSlotId =
  | 'porch_hook_left'
  | 'porch_hook_right'
  | 'counter_corner'
  | 'table_center'
  | 'garden_arch'
  | 'garden_edge_left'
  | 'garden_edge_right'
  | 'path_lantern_left'
  | 'path_lantern_right'
  | 'cottage_sign'
  | 'patio_rug'
  | 'reading_nook';

export type AnchorSlotId = LegacyAnchorSlotId | (string & {});

export type DecorCategory = 'hanging' | 'tabletop' | 'ground' | 'arch' | 'seating';

export type SeatingDecorItemId =
  | 'seating_bistro'
  | 'seating_study_desk'
  | 'seating_lounge_table'
  | 'seating_garden_picnic';

export type TableFinishId =
  | 'honey_oak'
  | 'matcha_cedar'
  | 'sakura_birch'
  | 'walnut_amber'
  | 'lavender_pine'
  | 'espresso_terracotta';

export type BuildToolMode = 'select' | 'place' | 'remove';

export interface TableFinishPreset {
  id: TableFinishId;
  name: string;
  woodHex: string;
  woodDarkHex: string;
  accentHex: string;
}

export interface SeatingSpec {
  tabletopY: number;
  seatOffsetLocal: [number, number];
  cupOffsetLocal: [number, number];
  approachOffsetLocal: [number, number];
  obstacleHalfSize: [number, number];
}

export interface AnchorSlot {
  id: AnchorSlotId;
  label: string;
  category: DecorCategory;
  /** Physically grounded world [x, y, z] mount coordinates */
  position: [number, number, number];
  rotationY: number;
}

export interface GridCoord {
  col: number;
  row: number;
}

export type GridRotation = 0 | 1 | 2 | 3;

export type BuildRotationMode = 'snap45' | 'free';

export interface PlacedGridDecor {
  id: string;
  decorId: DecorItemId;
  col: number;
  row: number;
  rotation: GridRotation;
  /** Optional explicit angle in degrees [0, 360). Legacy saves omit this and fall back to rotation * 90. */
  rotationDeg?: number;
  /** Optional wood/accent finish preset for seating items. */
  finishId?: TableFinishId;
  /** Optional customer seat slot index for seating items (never 1, which is the indoor lobby table). */
  seatIndex?: number;
}

export type DecorItemId =
  | 'parol'
  | 'teapot'
  | 'poinsettia'
  | 'lantern_post'
  | 'herb_rack'
  | 'wind_chime'
  | 'flower_box'
  | 'rug'
  | 'book_stack'
  | 'tea_sign'
  | 'fairy_arch'
  | 'cat_plush'
  | 'string_lights'
  | 'hanging_fern'
  | 'sky_lantern'
  | 'wisteria_garland'
  | 'matcha_set'
  | 'candle_trio'
  | 'koi_fountain'
  | 'cafe_bench'
  | 'bonsai_pine'
  | 'moon_pergola'
  | SeatingDecorItemId;

export interface DecorItem {
  id: DecorItemId;
  name: string;
  description: string;
  modelFile: string;
  cost: number;
  category: DecorCategory;
  allowedSlots: readonly AnchorSlotId[];
  seasonal?: 'night';
  emoji: string;
}
