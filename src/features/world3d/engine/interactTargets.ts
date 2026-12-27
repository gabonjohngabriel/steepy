export type InteractTarget =
  | { kind: 'guest'; id: string; x: number; z: number }
  | { kind: 'station'; id: string; x: number; z: number }
  | { kind: 'hotel_desk'; id: 'front_desk'; x: number; z: number }
  | { kind: 'hotel_room'; id: string; x: number; z: number };

const TIE_EPSILON = 1e-9;

export function pickInteractTarget(
  owl: { x: number; z: number },
  targets: readonly InteractTarget[],
  radius = 1.6
): InteractTarget | null {
  let best: InteractTarget | null = null;
  let bestDist = Infinity;

  for (const target of targets) {
    const dist = Math.hypot(target.x - owl.x, target.z - owl.z);
    if (dist > radius) continue;

    if (best === null || dist < bestDist - TIE_EPSILON) {
      best = target;
      bestDist = dist;
    } else if (
      Math.abs(dist - bestDist) <= TIE_EPSILON &&
      target.kind === 'guest' &&
      best.kind !== 'guest'
    ) {
      best = target;
      bestDist = dist;
    }
  }

  return best;
}
