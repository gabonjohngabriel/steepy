import * as THREE from 'three';

export interface AuditBoxItem {
  id: string;
  box: THREE.Box3;
}

export function findOverlaps(
  items: readonly AuditBoxItem[],
  tolerance = 0.01
): [string, string][] {
  const overlaps: [string, string][] = [];

  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      const overlapX =
        Math.min(a.box.max.x, b.box.max.x) - Math.max(a.box.min.x, b.box.min.x);
      if (overlapX <= tolerance) continue;

      const overlapY =
        Math.min(a.box.max.y, b.box.max.y) - Math.max(a.box.min.y, b.box.min.y);
      if (overlapY <= tolerance) continue;

      const overlapZ =
        Math.min(a.box.max.z, b.box.max.z) - Math.max(a.box.min.z, b.box.min.z);
      if (overlapZ <= tolerance) continue;

      overlaps.push([a.id, b.id]);
    }
  }

  return overlaps;
}
