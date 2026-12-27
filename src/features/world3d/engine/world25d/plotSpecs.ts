import type { CafePlotSpec, CourtyardBounds } from './types';

export const PLAYER_MOVE_SPEED = 5.2;
export const PLAYER_RADIUS = 0.34;
export const MAX_GARDEN_PLOTS = 7;
export const MAX_CUSTOMER_SEATS = 16;
export const INDOOR_LOBBY_SEAT_INDEX = 1;

export const OPEN_TERRACE_PLOT_SPEC: CafePlotSpec = {
  tier: 0,
  cols: 22,
  rows: 15,
  label: 'Open Terrace',
  tableCount: 3,
  halfWidth: 8.8,
  maxZ: 11.6,
};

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

/**
 * Legacy plot dimensions prior to the Open Terrace expansion (used by save migrations).
 */
export function getLegacyCafePlotSpec(plotTier: number): CafePlotSpec {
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

export function getCafePlotSpec(plotTier: number): CafePlotSpec {
  const tier = Math.max(
    0,
    Math.floor(Number.isFinite(plotTier) ? plotTier : 0)
  );
  if (tier === 0) {
    return { ...OPEN_TERRACE_PLOT_SPEC };
  }
  const legacy = getLegacyCafePlotSpec(tier);
  return {
    ...legacy,
    halfWidth: Math.max(OPEN_TERRACE_PLOT_SPEC.halfWidth, legacy.halfWidth),
    maxZ: Math.max(OPEN_TERRACE_PLOT_SPEC.maxZ, legacy.maxZ),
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
  minX: -9.95,
  maxX: 9.95,
  minZ: -4.15,
  maxZ: 11.65,
};

/**
 * World coordinates for the 3 Floor 1 café tables (default 4-slot lobby):
 * - Table 0: Outdoor West Patio [-3.2, 0, 2.0]
 * - Table 1: Indoor Hotel Lobby Lounge [2.98, 0, -1.82]
 * - Table 2: Outdoor East Patio [3.2, 0, 2.0]
 */
export const CAFE_TABLE_POSITIONS: readonly [number, number, number][] = [
  [-3.2, 0, 2.0],
  [2.98, 0, -1.82],
  [3.2, 0, 2.0],
] as const;
