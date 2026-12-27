import type { CourtyardBounds, CourtyardStation, MovementInput, ObstacleAABB, PlayerWorldState } from './types';
import { COURTYARD_BOUNDS, MAX_GARDEN_PLOTS, PLAYER_MOVE_SPEED, PLAYER_RADIUS } from './plotSpecs';
import { COURTYARD_OBSTACLES, COURTYARD_STATIONS } from './collisionBounds';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerpAngle(current: number, target: number, alpha: number): number {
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

