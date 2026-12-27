
export type StationId =
  | 'brew_counter'
  | 'check_in_desk'
  | 'breathing_lantern'
  | 'journal_table'
  | 'cat_cart_shop'
  | 'herb_garden'
  | 'apothecary_station'
  | 'pantry'
  | 'kettle_0'
  | 'kettle_1'
  | 'kettle_2'
  | 'kettle_3'
  | 'kettle_4'
  | 'garnish_counter'
  | 'dish_sink'
  | 'trash_bin';

export interface BrewBarStationPlacement {
  id: StationId;
  x: number;
  z: number;
  interactZ: number;
  radius: number;
  label: string;
  accentHex: string;
  kettleIndex?: number;
}

export interface BrewBarLayout {
  counterMinX: number;
  counterMaxX: number;
  counterMinZ: number;
  counterMaxZ: number;
  counterCenterX: number;
  counterWidth: number;
  dividerXs: number[];
  stations: BrewBarStationPlacement[];
}

export interface LobbyZoneMetrics {
  leftZone: { minX: number; maxX: number };
  centerZone: { minX: number; maxX: number };
  rightZone: { minX: number; maxX: number };
  innerLeft: number;
  innerRight: number;
}

export interface CheckInDeskLayout {
  x: number;
  z: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  interactX: number;
  interactZ: number;
}

export type WingPropId =
  | 'bookshelf'
  | 'pastry_oven'
  | 'prep_island'
  | 'extra_kitchenette'
  | 'lounge_sofa';

export interface WingPropLayout {
  id: WingPropId;
  x: number;
  z: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  rotY?: number;
}

export interface CourtyardStation {
  id: StationId;
  /** World X coordinate of the interaction center & ground ring */
  x: number;
  /** World Z coordinate of the interaction center & ground ring */
  z: number;
  /** Proximity radius within which the Owl can interact via [E] */
  radius: number;
  /** World 3D anchor position for projecting the floating DOM [E] badge */
  badgeAnchor: { x: number; y: number; z: number };
  label: string;
  accentHex: string;
}

export interface ObstacleAABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** True for connected Hotel shell walls/counter that form the Lobby perimeter */
  structural?: boolean;
}

export interface CourtyardBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PlayerWorldState {
  x: number;
  z: number;
  /** Facing angle in radians (0 = +Z toward camera, PI = -Z toward Hotel Lobby) */
  yaw: number;
  /** Current linear speed in world units/sec */
  speed: number;
  isMoving: boolean;
}

export interface MovementInput {
  x: number;
  z: number;
}

export interface CafePlotSpec {
  tier: number;
  cols: number;
  rows: number;
  label: string;
  tableCount: number;
  halfWidth: number;
  maxZ: number;
}

export interface PlacedSeatInput {
  id: string;
  seatIndex: number;
  x: number;
  z: number;
  rotationDeg: number;
  tabletopY: number;
  seatOffsetLocal?: [number, number];
  cupOffsetLocal?: [number, number];
  approachOffsetLocal?: [number, number];
  obstacleHalfSize?: [number, number];
}

export interface ResolvedCafeSeat {
  seatIndex: number;
  id?: string;
  isIndoor: boolean;
  x: number;
  z: number;
  rotationDeg: number;
  tabletopY: number;
  seatPos: { x: number; z: number };
  guestYaw: number;
  cupPos: { x: number; y: number; z: number };
  approachPos: { x: number; z: number };
  obstacleHalfSize: [number, number];
}

