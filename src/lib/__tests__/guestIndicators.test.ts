import { describe, expect, it } from 'vitest';
import { patienceColor } from '../three/guestIndicators';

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
