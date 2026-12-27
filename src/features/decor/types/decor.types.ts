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

export type DecorCategory = 'hanging' | 'tabletop' | 'ground' | 'arch';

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
  | 'moon_pergola';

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
