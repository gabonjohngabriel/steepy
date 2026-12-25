import { describe, expect, it } from 'vitest';
import {
  CAFE_TABLE_POSITIONS,
  COURTYARD_BOUNDS,
  COURTYARD_OBSTACLES,
  COURTYARD_STATIONS,
  INITIAL_PLAYER_STATE,
  PLAYER_MOVE_SPEED,
  PLAYER_RADIUS,
  computeGardenBloomStage,
  findNearestStation,
  resolveCircleAABB,
  stepPlayerMovement,
  stepWalkTowardTarget,
  type ObstacleAABB,
  type PlayerWorldState,
} from '../world25d';

function aabbGap(a: ObstacleAABB, b: ObstacleAABB): number {
  const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX);
  const dz = Math.max(0, a.minZ - b.maxZ, b.minZ - a.maxZ);
  return Math.hypot(dx, dz);
}

describe('world25d simulation seam (Steepy v6 Grand Lobby + Outdoor Patio)', () => {
  it('defines 6 walkable stations and 3 café tables (1 indoor Lobby + 2 outdoor Patio)', () => {
    expect(PLAYER_RADIUS).toBe(0.34);
    expect(PLAYER_MOVE_SPEED).toBe(5.2);
    expect(COURTYARD_STATIONS.length).toBe(6);
    expect(CAFE_TABLE_POSITIONS.length).toBe(3);
    // Table 1 is inside the Hotel Lobby Lounge (z < -1.8)
    expect(CAFE_TABLE_POSITIONS[1][2]).toBeLessThan(-1.8);
    expect(COURTYARD_STATIONS.map((s) => s.id)).toEqual([
      'brew_counter',
      'check_in_desk',
      'breathing_lantern',
      'journal_table',
      'cat_cart_shop',
      'herb_garden',
    ]);
  });

  it('guarantees >= 1.35 units walkable gap between every non-structural-pair obstacle', () => {
    for (let i = 0; i < COURTYARD_OBSTACLES.length; i++) {
      for (let j = i + 1; j < COURTYARD_OBSTACLES.length; j++) {
        const a = COURTYARD_OBSTACLES[i];
        const b = COURTYARD_OBSTACLES[j];
        // Skip two connected structural walls/counter that intentionally meet at corners
        if (a.structural && b.structural) continue;
        const gap = aabbGap(a, b);
        expect(
          gap,
          `gap between ${a.id} and ${b.id} (${gap.toFixed(2)}) must be >= 1.35`
        ).toBeGreaterThanOrEqual(1.35);
      }
    }
  });

  it('allows the Owl to walk smoothly from the Outdoor Patio straight INTO the Grand Hotel Lobby', () => {
    let state = { ...INITIAL_PLAYER_STATE };
    const lobbyCenter = { x: -0.5, z: -2.15 };
    let arrived = false;

    for (let i = 0; i < 60; i++) {
      const res = stepWalkTowardTarget(state, lobbyCenter, 0.05, 0.25);
      state = res.state;
      if (res.arrived) {
        arrived = true;
        break;
      }
    }

    expect(arrived).toBe(true);
    expect(state.z).toBeLessThan(-1.8);
    expect(findNearestStation(state)?.id).toBe('brew_counter');
  });

  it('starts the Owl at a safe central spawn outside all obstacles and station prompts', () => {
    for (const obs of COURTYARD_OBSTACLES) {
      const res = resolveCircleAABB(
        INITIAL_PLAYER_STATE.x,
        INITIAL_PLAYER_STATE.z,
        PLAYER_RADIUS,
        obs
      );
      expect(res.collided, `spawn should not overlap obstacle ${obs.id}`).toBe(
        false
      );
    }

    expect(findNearestStation(INITIAL_PLAYER_STATE)).toBeNull();
  });

  it('keeps every station interaction center walkable (outside all obstacle circles)', () => {
    for (const station of COURTYARD_STATIONS) {
      for (const obs of COURTYARD_OBSTACLES) {
        const res = resolveCircleAABB(station.x, station.z, PLAYER_RADIUS, obs);
        expect(
          res.collided,
          `station ${station.id} should not overlap obstacle ${obs.id}`
        ).toBe(false);
      }
    }
  });

  it('normalizes diagonal movement so diagonal speed does not exceed cardinal speed', () => {
    const dt = 0.05;
    const cardinal = stepPlayerMovement(INITIAL_PLAYER_STATE, { x: 1, z: 0 }, dt);
    const diagonal = stepPlayerMovement(INITIAL_PLAYER_STATE, { x: 1, z: 1 }, dt);

    const cardinalDist = Math.hypot(
      cardinal.x - INITIAL_PLAYER_STATE.x,
      cardinal.z - INITIAL_PLAYER_STATE.z
    );
    const diagonalDist = Math.hypot(
      diagonal.x - INITIAL_PLAYER_STATE.x,
      diagonal.z - INITIAL_PLAYER_STATE.z
    );

    expect(cardinalDist).toBeCloseTo(PLAYER_MOVE_SPEED * dt, 4);
    expect(diagonalDist).toBeCloseTo(PLAYER_MOVE_SPEED * dt, 4);
    expect(diagonal.speed).toBeCloseTo(PLAYER_MOVE_SPEED, 3);
    expect(diagonal.isMoving).toBe(true);
  });

  it('stops moving cleanly when input is zero', () => {
    const moving: PlayerWorldState = {
      ...INITIAL_PLAYER_STATE,
      speed: PLAYER_MOVE_SPEED,
      isMoving: true,
    };
    const next = stepPlayerMovement(moving, { x: 0, z: 0 }, 0.016);
    expect(next.isMoving).toBe(false);
    expect(next.speed).toBe(0);
    expect(next.x).toBe(moving.x);
    expect(next.z).toBe(moving.z);
  });

  it('uses smooth circle-vs-AABB resolution to glide around the Indoor Brew Bar without clipping', () => {
    const bar = COURTYARD_OBSTACLES.find((o) => o.id === 'indoor_brew_bar')!;
    let state: PlayerWorldState = {
      x: -0.5,
      z: bar.maxZ + PLAYER_RADIUS + 0.05,
      yaw: Math.PI,
      speed: 0,
      isMoving: false,
    };

    for (let i = 0; i < 15; i++) {
      state = stepPlayerMovement(state, { x: 1, z: -1 }, 0.05);
    }

    expect(state.x).toBeGreaterThan(0.2);
    if (state.x < bar.maxX) {
      expect(state.z).toBeGreaterThanOrEqual(bar.maxZ + PLAYER_RADIUS - 1e-4);
    }
  });

  it('clamps player position strictly inside COURTYARD_BOUNDS', () => {
    let state: PlayerWorldState = { ...INITIAL_PLAYER_STATE, x: 7.4, z: 5.5 };
    for (let i = 0; i < 30; i++) {
      state = stepPlayerMovement(state, { x: 1, z: 1 }, 0.05);
    }
    expect(state.x).toBeLessThanOrEqual(COURTYARD_BOUNDS.maxX);
    expect(state.z).toBeLessThanOrEqual(COURTYARD_BOUNDS.maxZ);

    state = { ...INITIAL_PLAYER_STATE, x: -7.4, z: -3.8 };
    for (let i = 0; i < 30; i++) {
      state = stepPlayerMovement(state, { x: -1, z: -1 }, 0.05);
    }
    expect(state.x).toBeGreaterThanOrEqual(COURTYARD_BOUNDS.minX);
    expect(state.z).toBeGreaterThanOrEqual(COURTYARD_BOUNDS.minZ);
  });

  it('detects the nearest station within proximity radius and returns null when far away', () => {
    for (const station of COURTYARD_STATIONS) {
      const found = findNearestStation({ x: station.x, z: station.z });
      expect(found?.id).toBe(station.id);
    }

    expect(findNearestStation({ x: 0, z: 5.6 })).toBeNull();
  });

  it('clamps computeGardenBloomStage cleanly across 0..7 active days', () => {
    expect(computeGardenBloomStage(-3)).toBe(0);
    expect(computeGardenBloomStage(0)).toBe(0);
    expect(computeGardenBloomStage(1)).toBe(1);
    expect(computeGardenBloomStage(4.8)).toBe(4);
    expect(computeGardenBloomStage(7)).toBe(7);
    expect(computeGardenBloomStage(14)).toBe(7);
    expect(computeGardenBloomStage(Number.NaN)).toBe(0);
  });
});
