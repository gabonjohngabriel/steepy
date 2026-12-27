import type { CourtyardStation, PlacedSeatInput, ResolvedCafeSeat } from './types';
import {
  INDOOR_LOBBY_SEAT_INDEX,
  OPEN_TERRACE_PLOT_SPEC,
  computeHotelWidthMetrics,
} from './plotSpecs';
import { getBrewBarLayout, getCheckInDeskLayout, getLobbyZoneMetrics } from './lobbyLayout';

/**
 * Permanent indoor Hotel Lobby lounge table position (seatIndex = 1).
 */
export function getIndoorLobbyTablePosition(
  slotsPerFloor = 4
): [number, number, number] {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const n = metrics.slotsPerFloor;
  let table1X: number;

  if (n === 3) {
    table1X = 2.38;
  } else if (n === 4) {
    table1X = 2.98;
  } else if (n === 5) {
    table1X = 3.82;
  } else {
    const zones = getLobbyZoneMetrics(n);
    const brewBar = getBrewBarLayout(n);
    const sofaMinX = Number((zones.innerRight - 0.48 - 0.46).toFixed(2));
    const rawX = Math.min(
      sofaMinX - 1.15 - 0.59,
      Math.max(brewBar.counterMaxX + 0.95 + 0.59, zones.rightZone.minX + 0.7)
    );
    table1X = Number(Math.min(rawX, sofaMinX - 1.05 - 0.59).toFixed(2));
  }

  return [table1X, 0, -1.82];
}

function appendExpansionTablePairs(
  tables: [number, number, number][],
  plotTier: number
): [number, number, number][] {
  const tier = Math.max(
    0,
    Math.floor(Number.isFinite(plotTier) ? plotTier : 0)
  );
  for (let pair = 1; pair <= tier; pair += 1) {
    let absX = 3.5;
    let z = 1.8;
    if (pair === 1) {
      absX = 3.5;
      z = 4.3;
    } else if (pair === 2) {
      absX = 3.5;
      z = 6.8;
    } else {
      const colIdx = Math.floor(pair / 3);
      const rowIdx = pair % 3;
      absX = Number((3.5 + colIdx * 2.6).toFixed(2));
      z = Number((6.8 + rowIdx * 2.5).toFixed(2));
    }
    tables.push([-absX, 0, z]);
    tables.push([absX, 0, z]);
  }
  return tables;
}

/**
 * Legacy café table coordinates prior to Open Terrace grid alignment (used by v9->v10 migration).
 */
export function getLegacyCafeTablePositions(
  plotTier: number,
  slotsPerFloor = 4
): [number, number, number][] {
  const indoorTable = getIndoorLobbyTablePosition(slotsPerFloor);
  return appendExpansionTablePairs(
    [[-3.35, 0, 1.8], indoorTable, [3.35, 0, 1.8]],
    plotTier
  );
}

export function getDynamicCafeTablePositions(
  plotTier: number,
  slotsPerFloor = 4
): [number, number, number][] {
  const indoorTable = getIndoorLobbyTablePosition(slotsPerFloor);
  return appendExpansionTablePairs(
    [[-3.2, 0, 2.0], indoorTable, [3.2, 0, 2.0]],
    plotTier
  );
}

/**
 * Resolves live placed outdoor café seats plus the permanent indoor lobby table (seatIndex = 1)
 * into world-space seat, cup, guest facing yaw, and clamped approach coordinates.
 */
export function resolvePlacedCafeTables(
  placedSeats: readonly PlacedSeatInput[],
  slotsPerFloor = 4
): Map<number, ResolvedCafeSeat> {
  const result = new Map<number, ResolvedCafeSeat>();
  const [table1X, , table1Z] = getIndoorLobbyTablePosition(slotsPerFloor);

  result.set(INDOOR_LOBBY_SEAT_INDEX, {
    seatIndex: INDOOR_LOBBY_SEAT_INDEX,
    isIndoor: true,
    x: table1X,
    z: table1Z,
    rotationDeg: 0,
    tabletopY: 0.78,
    seatPos: { x: Number((table1X - 0.85).toFixed(2)), z: -1.72 },
    guestYaw: 1.45,
    cupPos: { x: Number((table1X - 0.25).toFixed(2)), y: 0.82, z: -1.8 },
    approachPos: { x: Number((table1X - 1.35).toFixed(2)), z: -1.72 },
    obstacleHalfSize: [0.59, 0.44],
  });

  // Compute Open Terrace courtyard clamp bounds directly to avoid circular imports with collisionBounds.ts
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const side = getSideStationPositions(slotsPerFloor, 0);
  const trash = getOutdoorTrashPosition(slotsPerFloor);
  const margin = 0.5;
  const minX =
    Math.min(
      -6.75,
      metrics.elevatorMinX - 1.6,
      side.herbGardenX - 0.4,
      side.apothecaryX - 0.4,
      -OPEN_TERRACE_PLOT_SPEC.halfWidth - 1.15
    ) + margin;
  const maxX =
    Math.max(
      6.75,
      metrics.lobbyMaxX + 1.6,
      trash.interactX + 0.5,
      side.catCartX + 0.4,
      OPEN_TERRACE_PLOT_SPEC.halfWidth + 1.15
    ) - margin;
  const minZ = -4.15 + margin;
  const maxZ = Math.max(5.25, OPEN_TERRACE_PLOT_SPEC.maxZ + 0.05) - margin;

  for (const seat of placedSeats) {
    if (seat.seatIndex === INDOOR_LOBBY_SEAT_INDEX) continue;

    const rad = (seat.rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const [seatLx, seatLz] = seat.seatOffsetLocal ?? [0, 0.82];
    const [cupLx, cupLz] = seat.cupOffsetLocal ?? [0, 0.26];
    const [appLx, appLz] = seat.approachOffsetLocal ?? [0, -1.35];
    const obstacleHalfSize: [number, number] = seat.obstacleHalfSize
      ? [seat.obstacleHalfSize[0], seat.obstacleHalfSize[1]]
      : [0.68, 0.56];

    const rotateLocal = (lx: number, lz: number) => ({
      x: Number((seat.x + lx * cos + lz * sin).toFixed(4)),
      z: Number((seat.z - lx * sin + lz * cos).toFixed(4)),
    });

    const seatPos = rotateLocal(seatLx, seatLz);
    const cupXZ = rotateLocal(cupLx, cupLz);
    const rawApproach = rotateLocal(appLx, appLz);
    const approachPos = {
      x: Number(Math.max(minX, Math.min(maxX, rawApproach.x)).toFixed(4)),
      z: Number(Math.max(minZ, Math.min(maxZ, rawApproach.z)).toFixed(4)),
    };
    const guestYaw = Math.atan2(seat.x - seatPos.x, seat.z - seatPos.z);

    result.set(seat.seatIndex, {
      seatIndex: seat.seatIndex,
      id: seat.id,
      isIndoor: false,
      x: seat.x,
      z: seat.z,
      rotationDeg: seat.rotationDeg,
      tabletopY: seat.tabletopY,
      seatPos,
      guestYaw,
      cupPos: {
        x: cupXZ.x,
        y: Number((seat.tabletopY + 0.04).toFixed(4)),
        z: cupXZ.z,
      },
      approachPos,
      obstacleHalfSize,
    });
  }

  return result;
}

export function getDynamicGuestApproachSpots(
  plotTier: number,
  slotsPerFloor = 4
): Array<{ x: number; z: number }> {
  const tables = getDynamicCafeTablePositions(plotTier, slotsPerFloor);
  return tables.map(([tx, , tz], idx) => {
    if (idx === 0) return { x: Number((tx + 1.4).toFixed(2)), z: 1.9 };
    if (idx === 1) return { x: Number((tx - 1.35).toFixed(2)), z: Number((tz + 0.1).toFixed(2)) };
    if (idx === 2) return { x: Number((tx - 1.4).toFixed(2)), z: 1.9 };
    return {
      x: Number((tx < 0 ? tx + 1.4 : tx - 1.4).toFixed(2)),
      z: Number((tz + 0.1).toFixed(2)),
    };
  });
}

export function getDynamicGuestSeatPositions(
  plotTier: number,
  slotsPerFloor = 4
): Array<{ x: number; z: number }> {
  const tables = getDynamicCafeTablePositions(plotTier, slotsPerFloor);
  return tables.map(([tx, , tz], idx) => {
    if (idx === 0) return { x: Number((tx + 0.85).toFixed(2)), z: 1.9 };
    if (idx === 1) return { x: Number((tx - 0.85).toFixed(2)), z: Number((tz + 0.1).toFixed(2)) };
    if (idx === 2) return { x: Number((tx - 0.85).toFixed(2)), z: 1.9 };
    return {
      x: Number((tx < 0 ? tx + 0.85 : tx - 0.85).toFixed(2)),
      z: Number((tz + 0.1).toFixed(2)),
    };
  });
}

export function getOutdoorTrashPosition(slotsPerFloor: number): {
  x: number;
  z: number;
  interactX: number;
  interactZ: number;
} {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const x = Number((metrics.lobbyMaxX + 0.65).toFixed(2));
  return {
    x,
    z: -3.05,
    interactX: x,
    interactZ: -2.12,
  };
}

export function getSideStationPositions(
  slotsPerFloor: number,
  _plotTier: number
): {
  herbGardenX: number;
  herbGardenZ: number;
  apothecaryX: number;
  apothecaryZ: number;
  catCartX: number;
  catCartZ: number;
  lanternX: number;
  journalX: number;
  frontZ: number;
} {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const herbGardenX = Number(
    Math.min(-6.1, metrics.elevatorMinX - 1.55).toFixed(2)
  );
  const herbGardenZ = -1.2;
  // Fixed sunny front-left plaza spot — ALWAYS visible inside camera frame at 3..8+ slots
  const apothecaryX = -5.95;
  const apothecaryZ = 1.65;
  const catCartX = Number(Math.max(7.2, metrics.lobbyMaxX + 3.45).toFixed(2));
  const catCartZ = -0.35;
  return {
    herbGardenX,
    herbGardenZ,
    apothecaryX,
    apothecaryZ,
    catCartX,
    catCartZ,
    lanternX: -5.8,
    journalX: 5.8,
    frontZ: 4.1,
  };
}

export function getDynamicCourtyardStations(
  slotsPerFloor: number,
  plotTier: number
): CourtyardStation[] {
  const brewBar = getBrewBarLayout(slotsPerFloor);
  const checkIn = getCheckInDeskLayout(slotsPerFloor);
  const side = getSideStationPositions(slotsPerFloor, plotTier);
  const trash = getOutdoorTrashPosition(slotsPerFloor);

  const stations: CourtyardStation[] = [
    {
      id: 'brew_counter',
      x: brewBar.counterCenterX,
      z: -2.15,
      radius: 1.65,
      badgeAnchor: { x: brewBar.counterCenterX, y: 2.55, z: -3.45 },
      label: 'Lobby Brew Bar',
      accentHex: '#D47452',
    },
    {
      id: 'check_in_desk',
      x: checkIn.interactX,
      z: checkIn.interactZ,
      radius: 1.35,
      badgeAnchor: { x: checkIn.x, y: 2.2, z: checkIn.z },
      label: 'Schedule Desk',
      accentHex: '#F6C453',
    },
    {
      id: 'breathing_lantern',
      x: Number((side.lanternX + 0.95).toFixed(2)),
      z: side.frontZ,
      radius: 1.5,
      badgeAnchor: { x: side.lanternX, y: 2.2, z: side.frontZ },
      label: 'Breathing Lantern',
      accentHex: '#5B8FB9',
    },
    {
      id: 'journal_table',
      x: Number((side.journalX - 0.95).toFixed(2)),
      z: side.frontZ,
      radius: 1.5,
      badgeAnchor: { x: side.journalX, y: 2.1, z: side.frontZ },
      label: 'Notes Table',
      accentHex: '#9C7AB8',
    },
    {
      id: 'cat_cart_shop',
      x: Number((side.catCartX - 1.35).toFixed(2)),
      z: side.catCartZ,
      radius: 1.65,
      badgeAnchor: { x: side.catCartX, y: 2.5, z: side.catCartZ },
      label: 'Cat Cart Decor Shop',
      accentHex: '#C96778',
    },
    {
      id: 'herb_garden',
      x: side.herbGardenX,
      z: 0.15,
      radius: 1.15,
      badgeAnchor: { x: side.herbGardenX, y: 1.85, z: side.herbGardenZ },
      label: 'Herb Planter',
      accentHex: '#6FB07B',
    },
    {
      id: 'apothecary_station',
      x: Number((side.apothecaryX + 1.0).toFixed(2)),
      z: side.apothecaryZ,
      radius: 1.55,
      badgeAnchor: { x: side.apothecaryX, y: 2.25, z: side.apothecaryZ },
      label: 'Apothecary Vitals',
      accentHex: '#4CAF6E',
    },
    ...brewBar.stations.map((st) => ({
      id: st.id,
      x: st.x,
      z: st.interactZ,
      radius: st.radius,
      badgeAnchor: {
        x: st.x,
        y: st.kettleIndex !== undefined ? 1.9 : 1.75,
        z: st.z,
      },
      label: st.label,
      accentHex: st.accentHex,
    })),
    {
      id: 'trash_bin',
      x: trash.interactX,
      z: trash.interactZ,
      radius: 0.95,
      badgeAnchor: { x: trash.x, y: 1.55, z: trash.z },
      label: 'Trash Bin',
      accentHex: '#8C7A6B',
    },
  ];

  return stations;
}
