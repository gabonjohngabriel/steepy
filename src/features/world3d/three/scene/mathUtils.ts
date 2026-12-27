import * as THREE from 'three';

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

export function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Evaluates a smooth quadratic Bezier path from `start` -> `waypoint` -> `end`
 * at parameter `u` in [0, 1], writing position to `outPos` and facing yaw to return value.
 */
export function sampleWalkPath(
  start: THREE.Vector3,
  waypoint: THREE.Vector3,
  end: THREE.Vector3,
  u: number,
  outPos: THREE.Vector3
): number {
  const t = clamp01(u);
  const inv = 1 - t;
  const x = inv * inv * start.x + 2 * inv * t * waypoint.x + t * t * end.x;
  const z = inv * inv * start.z + 2 * inv * t * waypoint.z + t * t * end.z;
  outPos.set(x, 0, z);

  // Derivative of quadratic Bezier for smooth facing direction
  const dx = 2 * inv * (waypoint.x - start.x) + 2 * t * (end.x - waypoint.x);
  const dz = 2 * inv * (waypoint.z - start.z) + 2 * t * (end.z - waypoint.z);
  return Math.atan2(dx, dz);
}

export const VISITOR_SEAT_LAYOUT: Record<
  '-1' | '0' | '1' | '2',
  {
    pos: [number, number, number];
    rotY: number;
    cupPos: [number, number, number];
  }
> = {
  // Table 0: Outdoor West Patio [-3.5, 0, 1.8]
  '0': {
    pos: [-2.65, 0, 1.9],
    rotY: -1.45,
    cupPos: [-3.25, 0.78, 1.82],
  },
  // Table 1: Indoor Hotel Lobby Lounge [2.4, 0, -2.5]
  '1': {
    pos: [1.55, 0, -2.42],
    rotY: 1.45,
    cupPos: [2.15, 0.78, -2.48],
  },
  // Table 2: Outdoor East Patio [3.5, 0, 1.8]
  '2': {
    pos: [2.65, 0, 1.9],
    rotY: 1.45,
    cupPos: [3.25, 0.78, 1.82],
  },
  '-1': {
    pos: [-0.5, 0, -2.35],
    rotY: -2.85,
    cupPos: [-0.5, 1.05, -3.15],
  },
};

export function tagInteractiveRecursive(
  root: THREE.Object3D,
  key: string,
  value: unknown
): void {
  root.userData[key] = value;
  root.traverse((child) => {
    if (!child.userData.isOutlineMesh) {
      child.userData[key] = value;
    }
  });
}
