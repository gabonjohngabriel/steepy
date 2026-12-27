import { describe, expect, it } from 'vitest';
import { patienceColor, resolveIndicatorState } from '../three/guestIndicators';

describe('patienceColor', () => {
  it('returns sage green when ratio is strictly above 0.5', () => {
    expect(patienceColor(1)).toBe('#6A9C78');
    expect(patienceColor(0.51)).toBe('#6A9C78');
  });

  it('returns amber yellow when ratio is at 0.5 or above 0.2', () => {
    expect(patienceColor(0.5)).toBe('#F2B84B');
    expect(patienceColor(0.21)).toBe('#F2B84B');
  });

  it('returns coral red when ratio is at or below 0.2', () => {
    expect(patienceColor(0.2)).toBe('#D96B52');
    expect(patienceColor(0)).toBe('#D96B52');
    expect(patienceColor(-0.1)).toBe('#D96B52');
  });
});

describe('resolveIndicatorState', () => {
  it('replaces order indicator with interact prompt', () => {
    expect(resolveIndicatorState({ kind: 'order' }, 'Order')).toEqual({
      kind: 'interact',
      label: 'Order',
    });
  });

  it('replaces drink indicator with interact prompt', () => {
    expect(
      resolveIndicatorState({ kind: 'drink', base: 'matcha', ratio: 0.7 }, 'Deliver')
    ).toEqual({
      kind: 'interact',
      label: 'Deliver',
    });
  });

  it('preserves desk_wait when interactLabel is null', () => {
    expect(resolveIndicatorState({ kind: 'desk_wait' }, null)).toEqual({
      kind: 'desk_wait',
    });
  });

  it('shows interact prompt when baseState is null', () => {
    expect(resolveIndicatorState(null, 'Brew')).toEqual({
      kind: 'interact',
      label: 'Brew',
    });
  });

  it('preserves order indicator when interactLabel is null', () => {
    expect(resolveIndicatorState({ kind: 'order' }, null)).toEqual({
      kind: 'order',
    });
  });

  it('trims interactLabel and ignores empty/whitespace labels', () => {
    expect(resolveIndicatorState({ kind: 'order' }, '  Check In  ')).toEqual({
      kind: 'interact',
      label: 'Check In',
    });
    expect(resolveIndicatorState({ kind: 'order' }, '   ')).toEqual({
      kind: 'order',
    });
    expect(resolveIndicatorState(null, null)).toBeNull();
  });
});
