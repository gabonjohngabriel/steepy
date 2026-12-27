import { describe, expect, it } from 'vitest';
import { pickInteractTarget, type InteractTarget } from '../engine/interactTargets';

describe('pickInteractTarget', () => {
  it('returns null outside radius', () => {
    const targets: InteractTarget[] = [
      { kind: 'guest', id: 'g1', x: 3, z: 0 },
      { kind: 'station', id: 'brew_counter', x: 0, z: 2.5 },
    ];
    expect(pickInteractTarget({ x: 0, z: 0 }, targets, 1.6)).toBeNull();
  });

  it('picks closest target within radius', () => {
    const targets: InteractTarget[] = [
      { kind: 'station', id: 'brew_counter', x: 1.4, z: 0 },
      { kind: 'guest', id: 'g1', x: 0.8, z: 0 },
      { kind: 'hotel_desk', id: 'front_desk', x: 1.2, z: 0 },
    ];
    const picked = pickInteractTarget({ x: 0, z: 0 }, targets, 1.6);
    expect(picked).toEqual({ kind: 'guest', id: 'g1', x: 0.8, z: 0 });
  });

  it('picks closest station when station is strictly closer than guest', () => {
    const targets: InteractTarget[] = [
      { kind: 'guest', id: 'g1', x: 1.2, z: 0 },
      { kind: 'station', id: 'brew_counter', x: 0.5, z: 0 },
    ];
    const picked = pickInteractTarget({ x: 0, z: 0 }, targets, 1.6);
    expect(picked).toEqual({ kind: 'station', id: 'brew_counter', x: 0.5, z: 0 });
  });

  it('guest wins exact tie', () => {
    const targetsStationFirst: InteractTarget[] = [
      { kind: 'station', id: 'brew_counter', x: 1.0, z: 0 },
      { kind: 'guest', id: 'g1', x: -1.0, z: 0 },
    ];
    expect(pickInteractTarget({ x: 0, z: 0 }, targetsStationFirst, 1.6)).toEqual({
      kind: 'guest',
      id: 'g1',
      x: -1.0,
      z: 0,
    });

    const targetsGuestFirst: InteractTarget[] = [
      { kind: 'guest', id: 'g1', x: 0, z: 1.0 },
      { kind: 'station', id: 'brew_counter', x: 0, z: -1.0 },
    ];
    expect(pickInteractTarget({ x: 0, z: 0 }, targetsGuestFirst, 1.6)).toEqual({
      kind: 'guest',
      id: 'g1',
      x: 0,
      z: 1.0,
    });
  });
});
