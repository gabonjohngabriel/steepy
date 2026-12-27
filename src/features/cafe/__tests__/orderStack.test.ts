import { describe, expect, it } from 'vitest';
import { patienceColor, visibleOrders } from '../engine/orderStack';

describe('visibleOrders', () => {
  it('returns empty shown and 0 overflow for 0 items', () => {
    expect(visibleOrders([])).toEqual({ shown: [], overflow: 0 });
  });

  it('returns all items and 0 overflow when within max', () => {
    expect(visibleOrders(['a', 'b', 'c'])).toEqual({
      shown: ['a', 'b', 'c'],
      overflow: 0,
    });
  });

  it('caps at 3 items and reports overflow 2 for 5 items', () => {
    expect(visibleOrders(['a', 'b', 'c', 'd', 'e'])).toEqual({
      shown: ['a', 'b', 'c'],
      overflow: 2,
    });
  });

  it('supports a custom max parameter', () => {
    expect(visibleOrders([1, 2, 3, 4], 2)).toEqual({
      shown: [1, 2],
      overflow: 2,
    });
  });
});

describe('patienceColor', () => {
  it('returns green above 0.5, yellow above 0.2 up to 0.5, and red at or below 0.2', () => {
    expect(patienceColor(0.51)).toBe('#6A9C78');
    expect(patienceColor(0.5)).toBe('#F2B84B');
    expect(patienceColor(0.21)).toBe('#F2B84B');
    expect(patienceColor(0.2)).toBe('#D96B52');
    expect(patienceColor(0)).toBe('#D96B52');
  });
});
