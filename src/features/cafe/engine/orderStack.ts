export function visibleOrders<T>(
  items: readonly T[],
  max = 3
): { shown: T[]; overflow: number } {
  const safeMax = Math.max(0, max);
  const shown = items.slice(0, safeMax);
  const overflow = Math.max(0, items.length - shown.length);
  return { shown, overflow };
}

export function patienceColor(
  ratio: number
): '#6A9C78' | '#F2B84B' | '#D96B52' {
  if (ratio > 0.5) return '#6A9C78';
  if (ratio > 0.2) return '#F2B84B';
  return '#D96B52';
}
