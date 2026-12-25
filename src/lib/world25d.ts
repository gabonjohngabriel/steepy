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
  | 'herb_garden';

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

export const PLAYER_MOVE_SPEED = 5.2;
export const PLAYER_RADIUS = 0.34;
export const MAX_GARDEN_PLOTS = 7;

export const COURTYARD_BOUNDS: CourtyardBounds = {
  minX: -7.8,
  maxX: 7.8,
  minZ: -4.2,
  maxZ: 5.8,
};

/**
 * World coordinates for the 3 Floor 1 café tables:
 * - Table 0: Outdoor West Patio [-3.5, 0, 1.8]
 * - Table 1: Indoor Hotel Lobby Lounge [2.4, 0, -2.5]
 * - Table 2: Outdoor East Patio [3.5, 0, 1.8]
 */
export const CAFE_TABLE_POSITIONS: readonly [number, number, number][] = [
  [-3.5, 0, 1.8],
  [2.4, 0, -2.5],
  [3.5, 0, 1.8],
] as const;

/**
 * 6 walkable Floor 1 stations (Indoor Lobby Brew Bar & Schedule Desk + Outdoor Patio Nooks):
 * The Owl can walk smoothly inside the grand Hotel Lobby archway (x: -3.8..4.2, z: -4.1..-1.6).
 */
export const COURTYARD_STATIONS: readonly CourtyardStation[] = [
  {
    id: 'brew_counter',
    x: -0.5,
    z: -2.15,
    radius: 1.65,
    badgeAnchor: { x: -0.5, y: 2.55, z: -3.45 },
    label: 'Lobby Brew Bar',
    accentHex: '#D47452',
  },
  {
    id: 'check_in_desk',
    x: -2.65,
    z: -2.55,
    radius: 1.55,
    badgeAnchor: { x: -2.8, y: 2.2, z: -3.8 },
    label: 'Schedule Desk',
    accentHex: '#F6C453',
  },
  {
    id: 'breathing_lantern',
    x: -4.45,
    z: 3.65,
    radius: 1.85,
    badgeAnchor: { x: -5.8, y: 2.2, z: 4.1 },
    label: 'Breathing Lantern',
    accentHex: '#5B8FB9',
  },
  {
    id: 'journal_table',
    x: 4.45,
    z: 3.65,
    radius: 1.85,
    badgeAnchor: { x: 5.8, y: 2.1, z: 4.1 },
    label: 'Notes Table',
    accentHex: '#9C7AB8',
  },
  {
    id: 'cat_cart_shop',
    x: 5.15,
    z: -0.2,
    radius: 1.85,
    badgeAnchor: { x: 6.5, y: 2.5, z: -1.2 },
    label: 'Cat Cart Decor Shop',
    accentHex: '#C96778',
  },
  {
    id: 'herb_garden',
    x: -5.15,
    z: -0.2,
    radius: 1.85,
    badgeAnchor: { x: -6.5, y: 1.85, z: -1.2 },
    label: 'Herb Planter',
    accentHex: '#6FB07B',
  },
] as const;

/**
 * 2D AABB collision boxes for Floor 1 Grand Hotel Lobby + Outdoor Patio.
 * - The Lobby interior (x: -3.8..4.25, z: -4.25..-1.6) is open and walkable!
 * - Every non-connected obstacle pair has >= 1.35 units of clear walkable gap.
 */
export const COURTYARD_OBSTACLES: readonly ObstacleAABB[] = [
  // Hotel Lobby Back Wall (structural)
  {
    id: 'hotel_back_wall',
    minX: -4.9,
    maxX: 4.55,
    minZ: -5.4,
    maxZ: -4.35,
    structural: true,
  },
  // Left Elevator Shaft (structural)
  {
    id: 'hotel_elevator_shaft',
    minX: -4.9,
    maxX: -3.8,
    minZ: -4.35,
    maxZ: -1.8,
    structural: true,
  },
  // Right Hotel Side Wall (structural)
  {
    id: 'hotel_right_wall',
    minX: 4.25,
    maxX: 4.55,
    minZ: -4.35,
    maxZ: -1.8,
    structural: true,
  },
  // Compact Indoor Brew Bar flush against back wall (structural)
  {
    id: 'indoor_brew_bar',
    minX: -1.6,
    maxX: 0.5,
    minZ: -4.35,
    maxZ: -2.95,
    structural: true,
  },
  // 3 Café Tables: West Patio, Indoor Lobby Lounge, East Patio
  { id: 'cafe_table_0', minX: -4.0, maxX: -3.0, minZ: 1.3, maxZ: 2.3 },
  { id: 'cafe_table_1', minX: 1.95, maxX: 2.85, minZ: -2.95, maxZ: -2.05 },
  { id: 'cafe_table_2', minX: 3.0, maxX: 4.0, minZ: 1.3, maxZ: 2.3 },
  // Left Neat Herb Planter at (-6.5, 0, -1.2)
  { id: 'herb_garden', minX: -7.3, maxX: -6.3, minZ: -1.9, maxZ: -0.5 },
  // Front-Left Breathing Lantern Nook at (-5.8, 0, 4.1)
  { id: 'breathing_lantern', minX: -6.3, maxX: -5.3, minZ: 3.6, maxZ: 4.6 },
  // Front-Right Notes Table at (5.8, 0, 4.1)
  { id: 'journal_table', minX: 5.3, maxX: 6.3, minZ: 3.6, maxZ: 4.6 },
  // Right Cat-with-a-Cart Decor Stall at (6.5, 0, -1.2)
  { id: 'cat_cart', minX: 5.95, maxX: 7.3, minZ: -1.9, maxZ: -0.5 },
] as const;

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
