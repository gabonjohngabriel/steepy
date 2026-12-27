import type {
  BrewBarLayout,
  BrewBarStationPlacement,
  CheckInDeskLayout,
  LobbyZoneMetrics,
  StationId,
  WingPropId,
  WingPropLayout,
} from './types';
import { computeHotelWidthMetrics } from './plotSpecs';

export function getLobbyZoneMetrics(slotsPerFloor: number): LobbyZoneMetrics {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const n = metrics.slotsPerFloor;
  const innerLeft = Number((metrics.elevatorMaxX + 0.12).toFixed(2));
  const innerRight = Number((metrics.lobbyMaxX - 0.42).toFixed(2));

  if (n >= 6) {
    const W = innerRight - innerLeft;
    const leftZoneMax = Number((innerLeft + W * 0.22).toFixed(2));
    const rightZoneMin = Number((innerRight - W * 0.32).toFixed(2));
    return {
      leftZone: { minX: innerLeft, maxX: leftZoneMax },
      centerZone: {
        minX: Number((leftZoneMax + 0.55).toFixed(2)),
        maxX: Number((rightZoneMin - 0.55).toFixed(2)),
      },
      rightZone: { minX: rightZoneMin, maxX: innerRight },
      innerLeft,
      innerRight,
    };
  }

  if (n === 3) {
    return {
      leftZone: { minX: innerLeft, maxX: -1.49 },
      centerZone: { minX: -1.28, maxX: 3.02 },
      rightZone: { minX: innerRight, maxX: innerRight },
      innerLeft,
      innerRight,
    };
  }

  if (n === 4) {
    return {
      leftZone: { minX: innerLeft, maxX: -2.25 },
      centerZone: { minX: -2.02, maxX: 3.08 },
      rightZone: { minX: 3.2, maxX: innerRight },
      innerLeft,
      innerRight,
    };
  }

  // n === 5
  return {
    leftZone: { minX: innerLeft, maxX: -3.08 },
    centerZone: { minX: -2.78, maxX: 3.28 },
    rightZone: { minX: 3.44, maxX: innerRight },
    innerLeft,
    innerRight,
  };
}

export function getBrewBarLayout(slotsPerFloor: number): BrewBarLayout {
  const n = Math.max(
    3,
    Math.floor(Number.isFinite(slotsPerFloor) ? slotsPerFloor : 4)
  );
  const counterMinZ = -4.28;
  const counterMaxZ = -3.32;
  // 0.52u clear in front of counter (-3.32) and 0.54u clear behind cafe_table_1.minZ (-2.26)
  // -> comfortably > PLAYER_RADIUS (0.34) on both sides.
  const interactZ = -2.8;
  const propZ = -3.6;

  let counterMinX: number;
  let counterMaxX: number;
  let xs: number[];
  let ids: StationId[];

  if (n === 3) {
    counterMinX = -1.28;
    counterMaxX = 3.02;
    xs = [-1.0, -0.18, 0.54, 1.26, 2.06, 2.74];
    ids = [
      'pantry',
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'garnish_counter',
      'dish_sink',
    ];
  } else if (n === 4) {
    counterMinX = -2.02;
    counterMaxX = 3.08;
    xs = [-1.74, -0.9, -0.16, 0.58, 1.32, 2.14, 2.84];
    ids = [
      'pantry',
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'kettle_3',
      'garnish_counter',
      'dish_sink',
    ];
  } else if (n === 5) {
    counterMinX = -2.78;
    counterMaxX = 3.28;
    ids = [
      'pantry',
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'kettle_3',
      'kettle_4',
      'garnish_counter',
      'dish_sink',
    ];
    const startX = counterMinX + 0.34;
    const endX = counterMaxX - 0.34;
    const zoneBuffer = 0.18;
    const baseStep = (endX - startX - 2 * zoneBuffer) / (ids.length - 1);
    xs = ids.map((_, idx) => {
      let extra = 0;
      if (idx >= 1) extra += zoneBuffer;
      if (idx >= 6) extra += zoneBuffer;
      return Number((startX + idx * baseStep + extra).toFixed(2));
    });
  } else {
    const zones = getLobbyZoneMetrics(n);
    const barAvailMin = zones.centerZone.minX;
    const barAvailMax = zones.centerZone.maxX;
    const counterWidth = Math.min(9.4, barAvailMax - barAvailMin);
    const barCenter = (barAvailMin + barAvailMax) * 0.5;
    counterMinX = Number((barCenter - counterWidth * 0.5).toFixed(2));
    counterMaxX = Number((barCenter + counterWidth * 0.5).toFixed(2));
    ids = [
      'pantry',
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'kettle_3',
      'kettle_4',
      'garnish_counter',
      'dish_sink',
    ];
    const startX = counterMinX + 0.34;
    const endX = counterMaxX - 0.34;
    const zoneBuffer = 0.24;
    const baseStep = (endX - startX - 2 * zoneBuffer) / (ids.length - 1);
    xs = ids.map((_, idx) => {
      let extra = 0;
      if (idx >= 1) extra += zoneBuffer;
      if (idx >= 6) extra += zoneBuffer;
      return Number((startX + idx * baseStep + extra).toFixed(2));
    });
  }

  // Tight non-stealing proximity radii derived from actual neighbor spacing.
  const radii = xs.map((x, i) => {
    const leftGap = i > 0 ? x - xs[i - 1] : Infinity;
    const rightGap = i < xs.length - 1 ? xs[i + 1] - x : Infinity;
    const minGap = Math.min(leftGap, rightGap);
    return Number(Math.max(0.28, Math.min(0.44, minGap * 0.48)).toFixed(2));
  });

  const lastKettleIdx = ids.length - 3;
  const dividerXs: number[] = [
    Number(((xs[0] + xs[1]) * 0.5).toFixed(2)),
    Number(((xs[lastKettleIdx] + xs[lastKettleIdx + 1]) * 0.5).toFixed(2)),
  ];

  const stations: BrewBarStationPlacement[] = ids.map((id, i) => {
    if (id === 'pantry') {
      return {
        id,
        x: xs[i],
        z: propZ,
        interactZ,
        radius: radii[i],
        label: 'Pantry',
        accentHex: '#A97B55',
      };
    }
    if (id === 'garnish_counter') {
      return {
        id,
        x: xs[i],
        z: -3.52,
        interactZ,
        radius: radii[i],
        label: 'Garnish Counter',
        accentHex: '#6FB07B',
      };
    }
    if (id === 'dish_sink') {
      return {
        id,
        x: xs[i],
        z: -3.48,
        interactZ,
        radius: radii[i],
        label: 'Dish Sink',
        accentHex: '#5B8FB9',
      };
    }
    const kettleIndex = Number(id.replace('kettle_', ''));
    return {
      id,
      x: xs[i],
      z: propZ,
      interactZ,
      radius: radii[i],
      label: `Kettle ${kettleIndex + 1}`,
      accentHex: '#D47452',
      kettleIndex,
    };
  });

  return {
    counterMinX,
    counterMaxX,
    counterMinZ,
    counterMaxZ,
    counterCenterX: Number(((counterMinX + counterMaxX) * 0.5).toFixed(2)),
    counterWidth: Number((counterMaxX - counterMinX).toFixed(2)),
    dividerXs,
    stations,
  };
}

export function getCheckInDeskLayout(slotsPerFloor: number): CheckInDeskLayout {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const n = metrics.slotsPerFloor;
  if (n === 3) {
    return {
      x: -2.14,
      z: -3.84,
      minX: -2.58,
      maxX: -1.7,
      minZ: -4.18,
      maxZ: -3.5,
      interactX: -2.14,
      interactZ: -2.84,
    };
  }
  if (n === 4) {
    return {
      x: -3.02,
      z: -3.84,
      minX: -3.57,
      maxX: -2.47,
      minZ: -4.18,
      maxZ: -3.5,
      interactX: -3.02,
      interactZ: -2.84,
    };
  }
  if (n === 5) {
    return {
      x: -3.96,
      z: -3.84,
      minX: -4.55,
      maxX: -3.37,
      minZ: -4.18,
      maxZ: -3.5,
      interactX: -3.96,
      interactZ: -2.84,
    };
  }
  const zones = getLobbyZoneMetrics(n);
  const x = Number((zones.innerLeft + 0.74).toFixed(2));
  return {
    x,
    z: -3.84,
    minX: Number((x - 0.62).toFixed(2)),
    maxX: Number((x + 0.62).toFixed(2)),
    minZ: -4.18,
    maxZ: -3.5,
    interactX: x,
    interactZ: -2.84,
  };
}

export function getWingPropLayouts(slotsPerFloor: number): WingPropLayout[] {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const n = metrics.slotsPerFloor;
  const zones = getLobbyZoneMetrics(n);
  const checkIn = getCheckInDeskLayout(n);
  const props: WingPropLayout[] = [];

  if (n === 4) {
    // Right back-wall alcove cleanly between indoor_brew_bar (3.08) and right wall (4.20)
    const x = Number((zones.innerRight - 0.38).toFixed(2));
    const z = -4.02;
    props.push({
      id: 'bookshelf',
      x,
      z,
      minX: Number((x - 0.36).toFixed(2)),
      maxX: Number((x + 0.36).toFixed(2)),
      minZ: Number((z - 0.18).toFixed(2)),
      maxZ: Number((z + 0.18).toFixed(2)),
      rotY: 0,
    });
  } else if (n === 5) {
    // Pastry oven along right back-wall alcove (3.28..innerRight)
    const px = Number(((3.28 + zones.innerRight) * 0.5).toFixed(2));
    const pz = -3.96;
    props.push({
      id: 'pastry_oven',
      x: px,
      z: pz,
      minX: Number((px - 0.58).toFixed(2)),
      maxX: Number((px + 0.58).toFixed(2)),
      minZ: Number((pz - 0.25).toFixed(2)),
      maxZ: Number((pz + 0.25).toFixed(2)),
      rotY: 0,
    });
    // Bookshelf rotated flush against right wall cleanly between pastry_oven and cafe_table_1
    const bx = Number((zones.innerRight - 0.22).toFixed(2));
    const bz = -2.95;
    props.push({
      id: 'bookshelf',
      x: bx,
      z: bz,
      minX: Number((bx - 0.18).toFixed(2)),
      maxX: Number((bx + 0.18).toFixed(2)),
      minZ: Number((bz - 0.36).toFixed(2)),
      maxZ: Number((bz + 0.36).toFixed(2)),
      rotY: -Math.PI * 0.5,
    });
  } else if (n >= 6) {
    // Left Zone: bookshelf along back wall, guaranteed >= 0.60u gap from check_in_desk
    // and clear of Brew Bar.
    const bx = Number(
      Math.max(checkIn.maxX + 0.6 + 0.38, zones.leftZone.maxX - 0.42).toFixed(2)
    );
    const bz = -4.02;
    props.push({
      id: 'bookshelf',
      x: bx,
      z: bz,
      minX: Number((bx - 0.38).toFixed(2)),
      maxX: Number((bx + 0.38).toFixed(2)),
      minZ: Number((bz - 0.19).toFixed(2)),
      maxZ: Number((bz + 0.19).toFixed(2)),
      rotY: 0,
    });

    // Right Back-Wall Appliance Row (single horizontal line at z=-3.96, ZERO front stacking)
    const rowSpecs: ReadonlyArray<{ id: WingPropId; w: number; d: number }> = [
      { id: 'extra_kitchenette', w: 1.04, d: 0.56 },
      { id: 'pastry_oven', w: 1.06, d: 0.5 },
      { id: 'prep_island', w: 0.98, d: 0.54 },
    ];
    const totalW = rowSpecs.reduce((sum, spec) => sum + spec.w, 0);
    const rightSpan = zones.rightZone.maxX - zones.rightZone.minX;
    const gap = Math.max(0.2, (rightSpan - totalW) / (rowSpecs.length - 1));
    let cursorX = zones.rightZone.minX;
    for (const spec of rowSpecs) {
      const cx = Number((cursorX + spec.w * 0.5).toFixed(2));
      const cz = -3.96;
      props.push({
        id: spec.id,
        x: cx,
        z: cz,
        minX: Number((cx - spec.w * 0.5).toFixed(2)),
        maxX: Number((cx + spec.w * 0.5).toFixed(2)),
        minZ: Number((cz - spec.d * 0.5).toFixed(2)),
        maxZ: Number((cz + spec.d * 0.5).toFixed(2)),
        rotY: 0,
      });
      cursorX += spec.w + gap;
    }

    // Right Foreground Lounge: sofa flush against right wall (z=-1.82)
    const sx = Number((zones.innerRight - 0.48).toFixed(2));
    const sz = -1.82;
    props.push({
      id: 'lounge_sofa',
      x: sx,
      z: sz,
      minX: Number((sx - 0.46).toFixed(2)),
      maxX: Number((sx + 0.46).toFixed(2)),
      minZ: Number((sz - 0.49).toFixed(2)),
      maxZ: Number((sz + 0.49).toFixed(2)),
      rotY: -Math.PI * 0.5,
    });
  }

  return props;
}
