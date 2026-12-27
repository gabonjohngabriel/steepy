/**
 * Pure TypeScript 3D Floor 1 Grand Hotel Lobby + Outdoor Patio simulation seam.
 * Zero DOM or WebGL imports so every movement, circle-vs-AABB collision,
 * hybrid click-to-walk, indoor/outdoor transition, proximity, and garden-bloom
 * rule is deterministically unit-testable.
 */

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

export const PLAYER_MOVE_SPEED = 5.2;
export const PLAYER_RADIUS = 0.34;
export const MAX_GARDEN_PLOTS = 7;

export const HOTEL_ROOMS_CENTER_X = 0.25;
export const HOTEL_ROOM_WIDTH = 2.0;

export function computeHotelWidthMetrics(slotsPerFloor: number): {
  slotsPerFloor: number;
  roomsLeftEdge: number;
  roomsRightEdge: number;
  elevatorCenterX: number;
  elevatorMinX: number;
  elevatorMaxX: number;
  lobbyMinX: number;
  lobbyMaxX: number;
} {
  const n = Math.max(
    3,
    Math.floor(Number.isFinite(slotsPerFloor) ? slotsPerFloor : 3)
  );
  const roomsLeftEdge = HOTEL_ROOMS_CENTER_X - n * 1.0;
  const roomsRightEdge = HOTEL_ROOMS_CENTER_X + n * 1.0;
  const elevatorCenterX = roomsLeftEdge - 0.6;
  const elevatorMinX = elevatorCenterX - 0.62;
  const elevatorMaxX = elevatorCenterX + 0.62;
  const lobbyMinX = roomsLeftEdge;
  const lobbyMaxX = roomsRightEdge + 0.25;
  return {
    slotsPerFloor: n,
    roomsLeftEdge,
    roomsRightEdge,
    elevatorCenterX,
    elevatorMinX,
    elevatorMaxX,
    lobbyMinX,
    lobbyMaxX,
  };
}

export function getCafePlotSpec(plotTier: number): CafePlotSpec {
  const tier = Math.max(
    0,
    Math.floor(Number.isFinite(plotTier) ? plotTier : 0)
  );
  if (tier === 0) {
    return {
      tier: 0,
      cols: 7,
      rows: 7,
      label: '7×7',
      tableCount: 3,
      halfWidth: 5.6,
      maxZ: 5.2,
    };
  }
  const cols = 12 + (tier - 1) * 3;
  const rows = 12 + (tier - 1) * 3;
  const tableCount = 3 + tier * 2;
  const halfWidth = Number((5.6 + tier * 1.6).toFixed(2));
  const maxZ = Number((-0.4 + rows * 0.8).toFixed(2));
  return {
    tier,
    cols,
    rows,
    label: `${cols}×${rows}`,
    tableCount,
    halfWidth,
    maxZ,
  };
}

export function getCafePlotExpansionCost(nextTier: number): number {
  const tier = Math.floor(Number.isFinite(nextTier) ? nextTier : 0);
  if (tier <= 0) return 0;
  if (tier === 1) return 95;
  if (tier === 2) return 165;
  return 165 + (tier - 2) * 95;
}

export const COURTYARD_BOUNDS: CourtyardBounds = {
  minX: -6.75,
  maxX: 6.75,
  minZ: -4.15,
  maxZ: 5.25,
};

/**
 * World coordinates for the 3 Floor 1 café tables (default 4-slot lobby):
 * - Table 0: Outdoor West Patio [-3.35, 0, 1.8]
 * - Table 1: Indoor Hotel Lobby Lounge [2.98, 0, -1.82]
 * - Table 2: Outdoor East Patio [3.35, 0, 1.8]
 */
export const CAFE_TABLE_POSITIONS: readonly [number, number, number][] = [
  [-3.35, 0, 1.8],
  [2.98, 0, -1.82],
  [3.35, 0, 1.8],
] as const;

export function getLobbyZoneMetrics(slotsPerFloor: number): LobbyZoneMetrics {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const n = metrics.slotsPerFloor;
  const innerLeft = Number((metrics.elevatorMaxX + 0.12).toFixed(2));
  const innerRight = Number((metrics.lobbyMaxX - 0.42).toFixed(2));

  if (n >= 6) {
    const W = innerRight - innerLeft;
    const leftZoneMax = Number((innerLeft + W * 0.22).toFixed(2));
    const rightZoneMin = Number((innerRight - W * 0.32).toFixed(2));
    return {
      leftZone: { minX: innerLeft, maxX: leftZoneMax },
      centerZone: {
        minX: Number((leftZoneMax + 0.55).toFixed(2)),
        maxX: Number((rightZoneMin - 0.55).toFixed(2)),
      },
      rightZone: { minX: rightZoneMin, maxX: innerRight },
      innerLeft,
      innerRight,
    };
  }

  if (n === 3) {
    return {
      leftZone: { minX: innerLeft, maxX: -1.49 },
      centerZone: { minX: -1.28, maxX: 3.02 },
      rightZone: { minX: innerRight, maxX: innerRight },
      innerLeft,
      innerRight,
    };
  }

  if (n === 4) {
    return {
      leftZone: { minX: innerLeft, maxX: -2.25 },
      centerZone: { minX: -2.02, maxX: 3.08 },
      rightZone: { minX: 3.2, maxX: innerRight },
      innerLeft,
      innerRight,
    };
  }

  // n === 5
  return {
    leftZone: { minX: innerLeft, maxX: -3.08 },
    centerZone: { minX: -2.78, maxX: 3.28 },
    rightZone: { minX: 3.44, maxX: innerRight },
    innerLeft,
    innerRight,
  };
}

export function getBrewBarLayout(slotsPerFloor: number): BrewBarLayout {
  const n = Math.max(
    3,
    Math.floor(Number.isFinite(slotsPerFloor) ? slotsPerFloor : 4)
  );
  const counterMinZ = -4.28;
  const counterMaxZ = -3.32;
  // 0.52u clear in front of counter (-3.32) and 0.54u clear behind cafe_table_1.minZ (-2.26)
  // -> comfortably > PLAYER_RADIUS (0.34) on both sides.
  const interactZ = -2.8;
  const propZ = -3.6;

  let counterMinX: number;
  let counterMaxX: number;
  let xs: number[];
  let ids: StationId[];

  if (n === 3) {
    counterMinX = -1.28;
    counterMaxX = 3.02;
    xs = [-1.0, -0.18, 0.54, 1.26, 2.06, 2.74];
    ids = [
      'pantry',
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'garnish_counter',
      'dish_sink',
    ];
  } else if (n === 4) {
    counterMinX = -2.02;
    counterMaxX = 3.08;
    xs = [-1.74, -0.9, -0.16, 0.58, 1.32, 2.14, 2.84];
    ids = [
      'pantry',
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'kettle_3',
      'garnish_counter',
      'dish_sink',
    ];
  } else if (n === 5) {
    counterMinX = -2.78;
    counterMaxX = 3.28;
    ids = [
      'pantry',
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'kettle_3',
      'kettle_4',
      'garnish_counter',
      'dish_sink',
    ];
    const startX = counterMinX + 0.34;
    const endX = counterMaxX - 0.34;
    const zoneBuffer = 0.18;
    const baseStep = (endX - startX - 2 * zoneBuffer) / (ids.length - 1);
    xs = ids.map((_, idx) => {
      let extra = 0;
      if (idx >= 1) extra += zoneBuffer;
      if (idx >= 6) extra += zoneBuffer;
      return Number((startX + idx * baseStep + extra).toFixed(2));
    });
  } else {
    const zones = getLobbyZoneMetrics(n);
    const barAvailMin = zones.centerZone.minX;
    const barAvailMax = zones.centerZone.maxX;
    const counterWidth = Math.min(9.4, barAvailMax - barAvailMin);
    const barCenter = (barAvailMin + barAvailMax) * 0.5;
    counterMinX = Number((barCenter - counterWidth * 0.5).toFixed(2));
    counterMaxX = Number((barCenter + counterWidth * 0.5).toFixed(2));
    ids = [
      'pantry',
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'kettle_3',
      'kettle_4',
      'garnish_counter',
      'dish_sink',
    ];
    const startX = counterMinX + 0.34;
    const endX = counterMaxX - 0.34;
    const zoneBuffer = 0.24;
    const baseStep = (endX - startX - 2 * zoneBuffer) / (ids.length - 1);
    xs = ids.map((_, idx) => {
      let extra = 0;
      if (idx >= 1) extra += zoneBuffer;
      if (idx >= 6) extra += zoneBuffer;
      return Number((startX + idx * baseStep + extra).toFixed(2));
    });
  }

  // Tight non-stealing proximity radii derived from actual neighbor spacing.
  const radii = xs.map((x, i) => {
    const leftGap = i > 0 ? x - xs[i - 1] : Infinity;
    const rightGap = i < xs.length - 1 ? xs[i + 1] - x : Infinity;
    const minGap = Math.min(leftGap, rightGap);
    return Number(Math.max(0.28, Math.min(0.44, minGap * 0.48)).toFixed(2));
  });

  const lastKettleIdx = ids.length - 3;
  const dividerXs: number[] = [
    Number(((xs[0] + xs[1]) * 0.5).toFixed(2)),
    Number(((xs[lastKettleIdx] + xs[lastKettleIdx + 1]) * 0.5).toFixed(2)),
  ];

  const stations: BrewBarStationPlacement[] = ids.map((id, i) => {
    if (id === 'pantry') {
      return {
        id,
        x: xs[i],
        z: propZ,
        interactZ,
        radius: radii[i],
        label: 'Pantry',
        accentHex: '#A97B55',
      };
    }
    if (id === 'garnish_counter') {
      return {
        id,
        x: xs[i],
        z: -3.52,
        interactZ,
        radius: radii[i],
        label: 'Garnish Counter',
        accentHex: '#6FB07B',
      };
    }
    if (id === 'dish_sink') {
      return {
        id,
        x: xs[i],
        z: -3.48,
        interactZ,
        radius: radii[i],
        label: 'Dish Sink',
        accentHex: '#5B8FB9',
      };
    }
    const kettleIndex = Number(id.replace('kettle_', ''));
    return {
      id,
      x: xs[i],
      z: propZ,
      interactZ,
      radius: radii[i],
      label: `Kettle ${kettleIndex + 1}`,
      accentHex: '#D47452',
      kettleIndex,
    };
  });

  return {
    counterMinX,
    counterMaxX,
    counterMinZ,
    counterMaxZ,
    counterCenterX: Number(((counterMinX + counterMaxX) * 0.5).toFixed(2)),
    counterWidth: Number((counterMaxX - counterMinX).toFixed(2)),
    dividerXs,
    stations,
  };
}

export function getCheckInDeskLayout(slotsPerFloor: number): CheckInDeskLayout {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const n = metrics.slotsPerFloor;
  if (n === 3) {
    return {
      x: -2.14,
      z: -3.84,
      minX: -2.58,
      maxX: -1.7,
      minZ: -4.18,
      maxZ: -3.5,
      interactX: -2.14,
      interactZ: -2.84,
    };
  }
  if (n === 4) {
    return {
      x: -3.02,
      z: -3.84,
      minX: -3.57,
      maxX: -2.47,
      minZ: -4.18,
      maxZ: -3.5,
      interactX: -3.02,
      interactZ: -2.84,
    };
  }
  if (n === 5) {
    return {
      x: -3.96,
      z: -3.84,
      minX: -4.55,
      maxX: -3.37,
      minZ: -4.18,
      maxZ: -3.5,
      interactX: -3.96,
      interactZ: -2.84,
    };
  }
  const zones = getLobbyZoneMetrics(n);
  const x = Number((zones.innerLeft + 0.74).toFixed(2));
  return {
    x,
    z: -3.84,
    minX: Number((x - 0.62).toFixed(2)),
    maxX: Number((x + 0.62).toFixed(2)),
    minZ: -4.18,
    maxZ: -3.5,
    interactX: x,
    interactZ: -2.84,
  };
}

export function getWingPropLayouts(slotsPerFloor: number): WingPropLayout[] {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const n = metrics.slotsPerFloor;
  const zones = getLobbyZoneMetrics(n);
  const checkIn = getCheckInDeskLayout(n);
  const props: WingPropLayout[] = [];

  if (n === 4) {
    // Right back-wall alcove cleanly between indoor_brew_bar (3.08) and right wall (4.20)
    const x = Number((zones.innerRight - 0.38).toFixed(2));
    const z = -4.02;
    props.push({
      id: 'bookshelf',
      x,
      z,
      minX: Number((x - 0.36).toFixed(2)),
      maxX: Number((x + 0.36).toFixed(2)),
      minZ: Number((z - 0.18).toFixed(2)),
      maxZ: Number((z + 0.18).toFixed(2)),
      rotY: 0,
    });
  } else if (n === 5) {
    // Pastry oven along right back-wall alcove (3.28..innerRight)
    const px = Number(((3.28 + zones.innerRight) * 0.5).toFixed(2));
    const pz = -3.96;
    props.push({
      id: 'pastry_oven',
      x: px,
      z: pz,
      minX: Number((px - 0.58).toFixed(2)),
      maxX: Number((px + 0.58).toFixed(2)),
      minZ: Number((pz - 0.25).toFixed(2)),
      maxZ: Number((pz + 0.25).toFixed(2)),
      rotY: 0,
    });
    // Bookshelf rotated flush against right wall cleanly between pastry_oven and cafe_table_1
    const bx = Number((zones.innerRight - 0.22).toFixed(2));
    const bz = -2.95;
    props.push({
      id: 'bookshelf',
      x: bx,
      z: bz,
      minX: Number((bx - 0.18).toFixed(2)),
      maxX: Number((bx + 0.18).toFixed(2)),
      minZ: Number((bz - 0.36).toFixed(2)),
      maxZ: Number((bz + 0.36).toFixed(2)),
      rotY: -Math.PI * 0.5,
    });
  } else if (n >= 6) {
    // Left Zone: bookshelf along back wall, guaranteed >= 0.60u gap from check_in_desk
    // and clear of Brew Bar.
    const bx = Number(
      Math.max(checkIn.maxX + 0.6 + 0.38, zones.leftZone.maxX - 0.42).toFixed(2)
    );
    const bz = -4.02;
    props.push({
      id: 'bookshelf',
      x: bx,
      z: bz,
      minX: Number((bx - 0.38).toFixed(2)),
      maxX: Number((bx + 0.38).toFixed(2)),
      minZ: Number((bz - 0.19).toFixed(2)),
      maxZ: Number((bz + 0.19).toFixed(2)),
      rotY: 0,
    });

    // Right Back-Wall Appliance Row (single horizontal line at z=-3.96, ZERO front stacking)
    const rowSpecs: ReadonlyArray<{ id: WingPropId; w: number; d: number }> = [
      { id: 'extra_kitchenette', w: 1.04, d: 0.56 },
      { id: 'pastry_oven', w: 1.06, d: 0.5 },
      { id: 'prep_island', w: 0.98, d: 0.54 },
    ];
    const totalW = rowSpecs.reduce((sum, spec) => sum + spec.w, 0);
    const rightSpan = zones.rightZone.maxX - zones.rightZone.minX;
    const gap = Math.max(0.2, (rightSpan - totalW) / (rowSpecs.length - 1));
    let cursorX = zones.rightZone.minX;
    for (const spec of rowSpecs) {
      const cx = Number((cursorX + spec.w * 0.5).toFixed(2));
      const cz = -3.96;
      props.push({
        id: spec.id,
        x: cx,
        z: cz,
        minX: Number((cx - spec.w * 0.5).toFixed(2)),
        maxX: Number((cx + spec.w * 0.5).toFixed(2)),
        minZ: Number((cz - spec.d * 0.5).toFixed(2)),
        maxZ: Number((cz + spec.d * 0.5).toFixed(2)),
        rotY: 0,
      });
      cursorX += spec.w + gap;
    }

    // Right Foreground Lounge: sofa flush against right wall (z=-1.82)
    const sx = Number((zones.innerRight - 0.48).toFixed(2));
    const sz = -1.82;
    props.push({
      id: 'lounge_sofa',
      x: sx,
      z: sz,
      minX: Number((sx - 0.46).toFixed(2)),
      maxX: Number((sx + 0.46).toFixed(2)),
      minZ: Number((sz - 0.49).toFixed(2)),
      maxZ: Number((sz + 0.49).toFixed(2)),
      rotY: -Math.PI * 0.5,
    });
  }

  return props;
}

export function getDynamicCafeTablePositions(
  plotTier: number,
  slotsPerFloor = 4
): [number, number, number][] {
  const tier = Math.max(
    0,
    Math.floor(Number.isFinite(plotTier) ? plotTier : 0)
  );
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const n = metrics.slotsPerFloor;
  let table1X: number;

  if (n === 3) {
    table1X = 2.38;
  } else if (n === 4) {
    table1X = 2.98;
  } else if (n === 5) {
    table1X = 3.82;
  } else {
    const zones = getLobbyZoneMetrics(n);
    const brewBar = getBrewBarLayout(n);
    const sofaMinX = Number((zones.innerRight - 0.48 - 0.46).toFixed(2));
    const rawX = Math.min(
      sofaMinX - 1.15 - 0.59,
      Math.max(brewBar.counterMaxX + 0.95 + 0.59, zones.rightZone.minX + 0.7)
    );
    table1X = Number(Math.min(rawX, sofaMinX - 1.05 - 0.59).toFixed(2));
  }

  const tables: [number, number, number][] = [
    [-3.35, 0, 1.8],
    [table1X, 0, -1.82],
    [3.35, 0, 1.8],
  ];
  for (let pair = 1; pair <= tier; pair += 1) {
    let absX = 3.5;
    let z = 1.8;
    if (pair === 1) {
      absX = 3.5;
      z = 4.3;
    } else if (pair === 2) {
      absX = 3.5;
      z = 6.8;
    } else {
      const colIdx = Math.floor(pair / 3);
      const rowIdx = pair % 3;
      absX = Number((3.5 + colIdx * 2.6).toFixed(2));
      z = Number((6.8 + rowIdx * 2.5).toFixed(2));
    }
    tables.push([-absX, 0, z]);
    tables.push([absX, 0, z]);
  }
  return tables;
}

export function getDynamicGuestApproachSpots(
  plotTier: number,
  slotsPerFloor = 4
): Array<{ x: number; z: number }> {
  const tables = getDynamicCafeTablePositions(plotTier, slotsPerFloor);
  return tables.map(([tx, , tz], idx) => {
    if (idx === 0) return { x: Number((tx + 1.4).toFixed(2)), z: 1.9 };
    if (idx === 1) return { x: Number((tx - 1.35).toFixed(2)), z: Number((tz + 0.1).toFixed(2)) };
    if (idx === 2) return { x: Number((tx - 1.4).toFixed(2)), z: 1.9 };
    return {
      x: Number((tx < 0 ? tx + 1.4 : tx - 1.4).toFixed(2)),
      z: Number((tz + 0.1).toFixed(2)),
    };
  });
}

export function getDynamicGuestSeatPositions(
  plotTier: number,
  slotsPerFloor = 4
): Array<{ x: number; z: number }> {
  const tables = getDynamicCafeTablePositions(plotTier, slotsPerFloor);
  return tables.map(([tx, , tz], idx) => {
    if (idx === 0) return { x: Number((tx + 0.85).toFixed(2)), z: 1.9 };
    if (idx === 1) return { x: Number((tx - 0.85).toFixed(2)), z: Number((tz + 0.1).toFixed(2)) };
    if (idx === 2) return { x: Number((tx - 0.85).toFixed(2)), z: 1.9 };
    return {
      x: Number((tx < 0 ? tx + 0.85 : tx - 0.85).toFixed(2)),
      z: Number((tz + 0.1).toFixed(2)),
    };
  });
}

export function getOutdoorTrashPosition(slotsPerFloor: number): {
  x: number;
  z: number;
  interactX: number;
  interactZ: number;
} {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const x = Number((metrics.lobbyMaxX + 0.65).toFixed(2));
  return {
    x,
    z: -3.05,
    interactX: x,
    interactZ: -2.12,
  };
}

export function getSideStationPositions(
  slotsPerFloor: number,
  _plotTier: number
): {
  herbGardenX: number;
  herbGardenZ: number;
  apothecaryX: number;
  apothecaryZ: number;
  catCartX: number;
  catCartZ: number;
  lanternX: number;
  journalX: number;
  frontZ: number;
} {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const herbGardenX = Number(
    Math.min(-6.1, metrics.elevatorMinX - 1.55).toFixed(2)
  );
  const herbGardenZ = -1.2;
  // Fixed sunny front-left plaza spot — ALWAYS visible inside camera frame at 3..8+ slots
  const apothecaryX = -5.95;
  const apothecaryZ = 1.65;
  const catCartX = Number(Math.max(7.2, metrics.lobbyMaxX + 3.45).toFixed(2));
  const catCartZ = -0.35;
  return {
    herbGardenX,
    herbGardenZ,
    apothecaryX,
    apothecaryZ,
    catCartX,
    catCartZ,
    lanternX: -5.8,
    journalX: 5.8,
    frontZ: 4.1,
  };
}

export function getDynamicCourtyardStations(
  slotsPerFloor: number,
  plotTier: number
): CourtyardStation[] {
  const brewBar = getBrewBarLayout(slotsPerFloor);
  const checkIn = getCheckInDeskLayout(slotsPerFloor);
  const side = getSideStationPositions(slotsPerFloor, plotTier);
  const trash = getOutdoorTrashPosition(slotsPerFloor);

  const stations: CourtyardStation[] = [
    {
      id: 'brew_counter',
      x: brewBar.counterCenterX,
      z: -2.15,
      radius: 1.65,
      badgeAnchor: { x: brewBar.counterCenterX, y: 2.55, z: -3.45 },
      label: 'Lobby Brew Bar',
      accentHex: '#D47452',
    },
    {
      id: 'check_in_desk',
      x: checkIn.interactX,
      z: checkIn.interactZ,
      radius: 1.35,
      badgeAnchor: { x: checkIn.x, y: 2.2, z: checkIn.z },
      label: 'Schedule Desk',
      accentHex: '#F6C453',
    },
    {
      id: 'breathing_lantern',
      x: Number((side.lanternX + 0.95).toFixed(2)),
      z: side.frontZ,
      radius: 1.5,
      badgeAnchor: { x: side.lanternX, y: 2.2, z: side.frontZ },
      label: 'Breathing Lantern',
      accentHex: '#5B8FB9',
    },
    {
      id: 'journal_table',
      x: Number((side.journalX - 0.95).toFixed(2)),
      z: side.frontZ,
      radius: 1.5,
      badgeAnchor: { x: side.journalX, y: 2.1, z: side.frontZ },
      label: 'Notes Table',
      accentHex: '#9C7AB8',
    },
    {
      id: 'cat_cart_shop',
      x: Number((side.catCartX - 1.35).toFixed(2)),
      z: side.catCartZ,
      radius: 1.65,
      badgeAnchor: { x: side.catCartX, y: 2.5, z: side.catCartZ },
      label: 'Cat Cart Decor Shop',
      accentHex: '#C96778',
    },
    {
      id: 'herb_garden',
      x: side.herbGardenX,
      z: 0.15,
      radius: 1.15,
      badgeAnchor: { x: side.herbGardenX, y: 1.85, z: side.herbGardenZ },
      label: 'Herb Planter',
      accentHex: '#6FB07B',
    },
    {
      id: 'apothecary_station',
      x: Number((side.apothecaryX + 1.0).toFixed(2)),
      z: side.apothecaryZ,
      radius: 1.55,
      badgeAnchor: { x: side.apothecaryX, y: 2.25, z: side.apothecaryZ },
      label: 'Apothecary Vitals',
      accentHex: '#4CAF6E',
    },
    ...brewBar.stations.map((st) => ({
      id: st.id,
      x: st.x,
      z: st.interactZ,
      radius: st.radius,
      badgeAnchor: {
        x: st.x,
        y: st.kettleIndex !== undefined ? 1.9 : 1.75,
        z: st.z,
      },
      label: st.label,
      accentHex: st.accentHex,
    })),
    {
      id: 'trash_bin',
      x: trash.interactX,
      z: trash.interactZ,
      radius: 0.95,
      badgeAnchor: { x: trash.x, y: 1.55, z: trash.z },
      label: 'Trash Bin',
      accentHex: '#8C7A6B',
    },
  ];

  return stations;
}

export function getDynamicCourtyardBounds(
  slotsPerFloor: number,
  plotTier: number
): CourtyardBounds {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const spec = getCafePlotSpec(plotTier);
  const side = getSideStationPositions(slotsPerFloor, plotTier);
  const trash = getOutdoorTrashPosition(slotsPerFloor);
  return {
    minX: Number(
      Math.min(
        -6.75,
        metrics.elevatorMinX - 1.6,
        side.herbGardenX - 0.4,
        side.apothecaryX - 0.4,
        -spec.halfWidth - 1.15
      ).toFixed(2)
    ),
    maxX: Number(
      Math.max(
        6.75,
        metrics.lobbyMaxX + 1.6,
        trash.interactX + 0.5,
        side.catCartX + 0.4,
        spec.halfWidth + 1.15
      ).toFixed(2)
    ),
    minZ: -4.15,
    maxZ: Number(Math.max(5.25, spec.maxZ + 0.05).toFixed(2)),
  };
}

export function getDynamicCourtyardObstacles(
  slotsPerFloor: number,
  plotTier: number
): ObstacleAABB[] {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const brewBar = getBrewBarLayout(slotsPerFloor);
  const checkIn = getCheckInDeskLayout(slotsPerFloor);
  const wingProps = getWingPropLayouts(slotsPerFloor);
  const side = getSideStationPositions(slotsPerFloor, plotTier);
  const trash = getOutdoorTrashPosition(slotsPerFloor);
  const tables = getDynamicCafeTablePositions(plotTier, slotsPerFloor);

  const obstacles: ObstacleAABB[] = [
    {
      id: 'hotel_back_wall',
      minX: metrics.elevatorMinX,
      maxX: metrics.lobbyMaxX,
      minZ: -5.4,
      maxZ: -4.35,
      structural: true,
    },
    {
      id: 'hotel_elevator_shaft',
      minX: metrics.elevatorMinX,
      maxX: metrics.elevatorMaxX,
      minZ: -4.35,
      maxZ: -1.8,
      structural: true,
    },
    {
      id: 'hotel_right_wall',
      minX: Number((metrics.lobbyMaxX - 0.3).toFixed(2)),
      maxX: metrics.lobbyMaxX,
      minZ: -4.35,
      maxZ: -1.8,
      structural: true,
    },
    {
      id: 'check_in_desk',
      minX: checkIn.minX,
      maxX: checkIn.maxX,
      minZ: checkIn.minZ,
      maxZ: checkIn.maxZ,
      structural: true,
    },
    {
      id: 'indoor_brew_bar',
      minX: brewBar.counterMinX,
      maxX: brewBar.counterMaxX,
      minZ: brewBar.counterMinZ,
      maxZ: brewBar.counterMaxZ,
      structural: true,
    },
  ];

  for (const prop of wingProps) {
    obstacles.push({
      id: `wing_${prop.id}`,
      minX: prop.minX,
      maxX: prop.maxX,
      minZ: prop.minZ,
      maxZ: prop.maxZ,
      structural: true,
    });
  }

  tables.forEach(([tx, , tz], idx) => {
    const halfX = idx === 1 ? 0.59 : 0.68;
    const halfZ = idx === 1 ? 0.44 : 0.56;
    obstacles.push({
      id: `cafe_table_${idx}`,
      minX: Number((tx - halfX).toFixed(2)),
      maxX: Number((tx + halfX).toFixed(2)),
      minZ: Number((tz - halfZ).toFixed(2)),
      maxZ: Number((tz + halfZ).toFixed(2)),
    });
  });

  obstacles.push(
    {
      id: 'herb_garden',
      minX: Number((side.herbGardenX - 0.85).toFixed(2)),
      maxX: Number((side.herbGardenX + 0.55).toFixed(2)),
      minZ: Number((side.herbGardenZ - 0.85).toFixed(2)),
      maxZ: Number((side.herbGardenZ + 0.85).toFixed(2)),
    },
    {
      id: 'apothecary_station',
      minX: Number((side.apothecaryX - 0.55).toFixed(2)),
      maxX: Number((side.apothecaryX + 0.55).toFixed(2)),
      minZ: Number((side.apothecaryZ - 0.5).toFixed(2)),
      maxZ: Number((side.apothecaryZ + 0.5).toFixed(2)),
    },
    {
      id: 'breathing_lantern',
      minX: Number((side.lanternX - 0.5).toFixed(2)),
      maxX: Number((side.lanternX + 0.5).toFixed(2)),
      minZ: Number((side.frontZ - 0.5).toFixed(2)),
      maxZ: Number((side.frontZ + 0.5).toFixed(2)),
    },
    {
      id: 'journal_table',
      minX: Number((side.journalX - 0.5).toFixed(2)),
      maxX: Number((side.journalX + 0.5).toFixed(2)),
      minZ: Number((side.frontZ - 0.5).toFixed(2)),
      maxZ: Number((side.frontZ + 0.5).toFixed(2)),
    },
    {
      id: 'cat_cart',
      minX: Number((side.catCartX - 0.85).toFixed(2)),
      maxX: Number((side.catCartX + 0.85).toFixed(2)),
      minZ: Number((side.catCartZ - 0.85).toFixed(2)),
      maxZ: Number((side.catCartZ + 0.85).toFixed(2)),
    },
    {
      id: 'outdoor_trash_bin',
      minX: Number((trash.x - 0.34).toFixed(2)),
      maxX: Number((trash.x + 0.34).toFixed(2)),
      minZ: Number((trash.z - 0.34).toFixed(2)),
      maxZ: Number((trash.z + 0.34).toFixed(2)),
    }
  );

  return obstacles;
}

/**
 * Default walkable Floor 1 stations (matching the default 4-slot Lobby + Patio layout).
 */
export const COURTYARD_STATIONS: readonly CourtyardStation[] =
  getDynamicCourtyardStations(4, 0);

/**
 * Default 2D AABB collision boxes (matching the default 4-slot Lobby + Patio layout).
 */
export const COURTYARD_OBSTACLES: readonly ObstacleAABB[] =
  getDynamicCourtyardObstacles(4, 0);

export const INITIAL_PLAYER_STATE: PlayerWorldState = {
  x: 0.0,
  z: 0.65,
  yaw: 0,
  speed: 0,
  isMoving: false,
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Smooth circle-vs-AABB collision resolution.
 * Pushes the circle center out along the closest surface normal so the Owl
 * glides around table corners and the Hotel Lobby arch without snagging.
 */
export function resolveCircleAABB(
  x: number,
  z: number,
  radius: number,
  box: ObstacleAABB
): { x: number; z: number; collided: boolean } {
  const closestX = clamp(x, box.minX, box.maxX);
  const closestZ = clamp(z, box.minZ, box.maxZ);
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: x + (dx / dist) * push,
      z: z + (dz / dist) * push,
      collided: true,
    };
  }

  const distLeft = Math.abs(x - box.minX);
  const distRight = Math.abs(box.maxX - x);
  const distTop = Math.abs(z - box.minZ);
  const distBottom = Math.abs(box.maxZ - z);
  const minEdge = Math.min(distLeft, distRight, distTop, distBottom);

  if (minEdge === distLeft) return { x: box.minX - radius, z, collided: true };
  if (minEdge === distRight) return { x: box.maxX + radius, z, collided: true };
  if (minEdge === distTop) return { x, z: box.minZ - radius, collided: true };
  return { x, z: box.maxZ + radius, collided: true };
}

export function stepPlayerMovement(
  state: PlayerWorldState,
  input: MovementInput,
  dtSec: number,
  obstacles: readonly ObstacleAABB[] = COURTYARD_OBSTACLES,
  bounds: CourtyardBounds = COURTYARD_BOUNDS
): PlayerWorldState {
  const dt = clamp(dtSec, 0, 0.1);
  const rawLen = Math.hypot(input.x, input.z);

  if (rawLen < 0.001 || dt <= 0) {
    return {
      ...state,
      speed: 0,
      isMoving: false,
    };
  }

  const scale = rawLen > 1 ? 1 / rawLen : 1;
  const moveX = input.x * scale;
  const moveZ = input.z * scale;

  let nextX = clamp(state.x + moveX * PLAYER_MOVE_SPEED * dt, bounds.minX, bounds.maxX);
  let nextZ = clamp(state.z + moveZ * PLAYER_MOVE_SPEED * dt, bounds.minZ, bounds.maxZ);

  for (let pass = 0; pass < 2; pass++) {
    for (const box of obstacles) {
      const resolved = resolveCircleAABB(nextX, nextZ, PLAYER_RADIUS, box);
      if (resolved.collided) {
        nextX = resolved.x;
        nextZ = resolved.z;
      }
    }
    nextX = clamp(nextX, bounds.minX, bounds.maxX);
    nextZ = clamp(nextZ, bounds.minZ, bounds.maxZ);
  }

  const targetYaw = Math.atan2(moveX, moveZ);
  const turnAlpha = 1 - Math.exp(-14 * dt);
  const nextYaw = lerpAngle(state.yaw, targetYaw, turnAlpha);

  const actualDist = Math.hypot(nextX - state.x, nextZ - state.z);
  const actualSpeed = dt > 0 ? actualDist / dt : 0;

  return {
    x: nextX,
    z: nextZ,
    yaw: nextYaw,
    speed: actualSpeed,
    isMoving: true,
  };
}

export function stepWalkTowardTarget(
  state: PlayerWorldState,
  target: { x: number; z: number },
  dtSec: number,
  arrivalRadius = 0.25,
  obstacles: readonly ObstacleAABB[] = COURTYARD_OBSTACLES,
  bounds: CourtyardBounds = COURTYARD_BOUNDS
): { state: PlayerWorldState; arrived: boolean } {
  const dx = target.x - state.x;
  const dz = target.z - state.z;
  const dist = Math.hypot(dx, dz);

  if (dist <= arrivalRadius) {
    return {
      state: { ...state, speed: 0, isMoving: false },
      arrived: true,
    };
  }

  const stepDist = PLAYER_MOVE_SPEED * clamp(dtSec, 0, 0.1);
  const mag = dist < stepDist && stepDist > 0 ? dist / stepDist : 1;
  const nextState = stepPlayerMovement(
    state,
    { x: (dx / dist) * mag, z: (dz / dist) * mag },
    dtSec,
    obstacles,
    bounds
  );

  const postDist = Math.hypot(target.x - nextState.x, target.z - nextState.z);
  const arrived = postDist <= arrivalRadius;

  return {
    state: arrived ? { ...nextState, speed: 0, isMoving: false } : nextState,
    arrived,
  };
}

export function findNearestStation(
  pos: { x: number; z: number },
  stations: readonly CourtyardStation[] = COURTYARD_STATIONS
): CourtyardStation | null {
  let nearest: CourtyardStation | null = null;
  let bestDist = Infinity;

  for (const station of stations) {
    const dist = Math.hypot(pos.x - station.x, pos.z - station.z);
    if (dist <= station.radius && dist < bestDist) {
      bestDist = dist;
      nearest = station;
    }
  }

  return nearest;
}

export function computeGardenBloomStage(activeDaysCount: number): number {
  if (!Number.isFinite(activeDaysCount)) return 0;
  return clamp(Math.floor(activeDaysCount), 0, MAX_GARDEN_PLOTS);
}
