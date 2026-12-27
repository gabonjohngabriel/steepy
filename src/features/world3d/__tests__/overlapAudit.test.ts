import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { findOverlaps } from '../three/overlapAudit';

function makeBox(
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number
): THREE.Box3 {
  return new THREE.Box3(
    new THREE.Vector3(minX, minY, minZ),
    new THREE.Vector3(maxX, maxY, maxZ)
  );
}

describe('findOverlaps', () => {
  it('reports one pair when two boxes overlap by 0.1', () => {
    const items = [
      { id: 'bed', box: makeBox(0, 0, 0, 1, 1, 1) },
      { id: 'quilt', box: makeBox(0.9, 0.2, 0.2, 1.9, 0.8, 0.8) },
    ];
    expect(findOverlaps(items)).toEqual([['bed', 'quilt']]);
  });

  it('reports no overlaps when faces are merely touching', () => {
    const items = [
      { id: 'bed', box: makeBox(0, 0, 0, 1, 1, 1) },
      { id: 'pillow', box: makeBox(0, 1, 0, 0.5, 1.2, 0.5) },
      { id: 'nightstand', box: makeBox(1, 0, 0, 1.5, 0.6, 0.5) },
    ];
    expect(findOverlaps(items)).toEqual([]);
  });

  it('ignores overlaps within tolerance', () => {
    const items = [
      { id: 'a', box: makeBox(0, 0, 0, 1, 1, 1) },
      { id: 'b', box: makeBox(0.995, 0, 0, 2, 1, 1) },
    ];
    expect(findOverlaps(items, 0.01)).toEqual([]);
  });
});
