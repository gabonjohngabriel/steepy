import { describe, expect, it } from 'vitest';
import {
  CAFE_TABLE_POSITIONS,
  COURTYARD_BOUNDS,
  COURTYARD_OBSTACLES,
  COURTYARD_STATIONS,
  INDOOR_LOBBY_SEAT_INDEX,
  INITIAL_PLAYER_STATE,
  MAX_CUSTOMER_SEATS,
  OPEN_TERRACE_PLOT_SPEC,
  PLAYER_MOVE_SPEED,
  PLAYER_RADIUS,
  computeGardenBloomStage,
  computeHotelWidthMetrics,
  findNearestStation,
  getBrewBarLayout,
  getCafePlotExpansionCost,
  getCafePlotSpec,
  getCheckInDeskLayout,
  getDynamicCafeTablePositions,
  getDynamicCourtyardBounds,
  getDynamicCourtyardObstacles,
  getDynamicCourtyardStations,
  getDynamicGuestApproachSpots,
  getDynamicGuestSeatPositions,
  getIndoorLobbyTablePosition,
  getLegacyCafePlotSpec,
  getLegacyCafeTablePositions,
  getLobbyZoneMetrics,
  getOutdoorTrashPosition,
  getSideStationPositions,
  getWingPropLayouts,
  resolveCircleAABB,
  resolvePlacedCafeTables,
  stepPlayerMovement,
  stepWalkTowardTarget,
  type ObstacleAABB,
  type PlacedSeatInput,
  type PlayerWorldState,
} from '../engine/world25d';

function aabbGap(a: ObstacleAABB, b: ObstacleAABB): number {
  const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX);
  const dz = Math.max(0, a.minZ - b.maxZ, b.minZ - a.maxZ);
  return Math.hypot(dx, dz);
}

describe('world25d simulation seam (Steepy v6 Grand Lobby + Outdoor Patio)', () => {
  it('defines 15 walkable stations at default 4-slot lobby (7 core incl. apothecary_station + 8 kitchen stations) and 3 café tables', () => {
    expect(PLAYER_RADIUS).toBe(0.34);
    expect(PLAYER_MOVE_SPEED).toBe(5.2);
    expect(COURTYARD_STATIONS.length).toBe(15);
    expect(CAFE_TABLE_POSITIONS.length).toBe(3);
    // Table 1 is inside the Hotel Lobby Lounge (z < -1.8)
    expect(CAFE_TABLE_POSITIONS[1][2]).toBeLessThan(-1.8);
    expect(COURTYARD_STATIONS.map((s) => s.id)).toEqual([
      'brew_counter',
      'check_in_desk',
      'breathing_lantern',
      'journal_table',
      'cat_cart_shop',
      'herb_garden',
      'apothecary_station',
      'pantry',
      'kettle_0',
      'kettle_1',
      'kettle_2',
      'kettle_3',
      'garnish_counter',
      'dish_sink',
      'trash_bin',
    ]);
  });

  it('guarantees >= 1.25 units walkable gap between interior non-structural obstacle pairs (and > Owl diameter on outer side corridors & lobby brew aisle)', () => {
    for (let i = 0; i < COURTYARD_OBSTACLES.length; i++) {
      for (let j = i + 1; j < COURTYARD_OBSTACLES.length; j++) {
        const a = COURTYARD_OBSTACLES[i];
        const b = COURTYARD_OBSTACLES[j];
        // Skip two connected structural walls/counter/alcove props that intentionally meet along walls
        if (a.structural && b.structural) continue;
        const gap = aabbGap(a, b);
        const isOuterCorridor =
          (a.structural || b.structural) &&
          (a.id === 'herb_garden' ||
            b.id === 'herb_garden' ||
            a.id === 'apothecary_station' ||
            b.id === 'apothecary_station' ||
            a.id === 'cat_cart' ||
            b.id === 'cat_cart');
        const isTrashVsExterior =
          a.id === 'outdoor_trash_bin' || b.id === 'outdoor_trash_bin';
        const isIndoorTableVsShell =
          (a.id === 'cafe_table_1' && b.structural) ||
          (b.id === 'cafe_table_1' && a.structural);
        const isBrewBarAisle =
          (a.id === 'cafe_table_1' && b.id === 'indoor_brew_bar') ||
          (b.id === 'cafe_table_1' && a.id === 'indoor_brew_bar');
        const minGap = isBrewBarAisle
          ? 2 * PLAYER_RADIUS
          : isIndoorTableVsShell
            ? 0.45
            : isTrashVsExterior
              ? 0.25
              : isOuterCorridor
                ? 1.0
                : 1.25;
        expect(
          gap,
          `gap between ${a.id} and ${b.id} (${gap.toFixed(2)}) must be >= ${minGap}`
        ).toBeGreaterThanOrEqual(minGap - 1e-9);
      }
    }
  });

  it('allows the Owl to walk smoothly from the Outdoor Patio straight INTO the Grand Hotel Lobby', () => {
    let state = { ...INITIAL_PLAYER_STATE };
    const brewCenter = getBrewBarLayout(4).counterCenterX;
    const lobbyCenter = { x: brewCenter, z: -2.15 };
    let arrived = false;

    for (let i = 0; i < 60; i++) {
      const res = stepWalkTowardTarget(state, lobbyCenter, 0.05, 0.25);
      state = res.state;
      if (res.arrived) {
        arrived = true;
        break;
      }
    }

    expect(arrived).toBe(true);
    expect(state.z).toBeLessThan(-1.8);
    expect(findNearestStation(state)?.id).toBe('brew_counter');
  });

  it('starts the Owl at a safe central spawn outside all obstacles and station prompts', () => {
    for (const obs of COURTYARD_OBSTACLES) {
      const res = resolveCircleAABB(
        INITIAL_PLAYER_STATE.x,
        INITIAL_PLAYER_STATE.z,
        PLAYER_RADIUS,
        obs
      );
      expect(res.collided, `spawn should not overlap obstacle ${obs.id}`).toBe(
        false
      );
    }

    expect(findNearestStation(INITIAL_PLAYER_STATE)).toBeNull();
  });

  it('keeps every station interaction center walkable (outside all obstacle circles)', () => {
    for (const station of COURTYARD_STATIONS) {
      for (const obs of COURTYARD_OBSTACLES) {
        const res = resolveCircleAABB(station.x, station.z, PLAYER_RADIUS, obs);
        expect(
          res.collided,
          `station ${station.id} should not overlap obstacle ${obs.id}`
        ).toBe(false);
      }
    }
  });

  it('normalizes diagonal movement so diagonal speed does not exceed cardinal speed', () => {
    const dt = 0.05;
    const cardinal = stepPlayerMovement(INITIAL_PLAYER_STATE, { x: 1, z: 0 }, dt);
    const diagonal = stepPlayerMovement(INITIAL_PLAYER_STATE, { x: 1, z: 1 }, dt);

    const cardinalDist = Math.hypot(
      cardinal.x - INITIAL_PLAYER_STATE.x,
      cardinal.z - INITIAL_PLAYER_STATE.z
    );
    const diagonalDist = Math.hypot(
      diagonal.x - INITIAL_PLAYER_STATE.x,
      diagonal.z - INITIAL_PLAYER_STATE.z
    );

    expect(cardinalDist).toBeCloseTo(PLAYER_MOVE_SPEED * dt, 4);
    expect(diagonalDist).toBeCloseTo(PLAYER_MOVE_SPEED * dt, 4);
    expect(diagonal.speed).toBeCloseTo(PLAYER_MOVE_SPEED, 3);
    expect(diagonal.isMoving).toBe(true);
  });

  it('stops moving cleanly when input is zero', () => {
    const moving: PlayerWorldState = {
      ...INITIAL_PLAYER_STATE,
      speed: PLAYER_MOVE_SPEED,
      isMoving: true,
    };
    const next = stepPlayerMovement(moving, { x: 0, z: 0 }, 0.016);
    expect(next.isMoving).toBe(false);
    expect(next.speed).toBe(0);
    expect(next.x).toBe(moving.x);
    expect(next.z).toBe(moving.z);
  });

  it('uses smooth circle-vs-AABB resolution to glide around the Indoor Brew Bar without clipping', () => {
    const bar = COURTYARD_OBSTACLES.find((o) => o.id === 'indoor_brew_bar')!;
    let state: PlayerWorldState = {
      x: (bar.minX + bar.maxX) * 0.5,
      z: bar.maxZ + PLAYER_RADIUS + 0.05,
      yaw: Math.PI,
      speed: 0,
      isMoving: false,
    };

    for (let i = 0; i < 15; i++) {
      state = stepPlayerMovement(state, { x: 1, z: -1 }, 0.05);
    }

    expect(state.x).toBeGreaterThan((bar.minX + bar.maxX) * 0.5);
    if (state.x < bar.maxX) {
      expect(state.z).toBeGreaterThanOrEqual(bar.maxZ + PLAYER_RADIUS - 1e-4);
    }
  });

  it('clamps player position strictly inside open terrace COURTYARD_BOUNDS matching getDynamicCourtyardBounds(4, 0)', () => {
    expect(COURTYARD_BOUNDS).toEqual({
      minX: -9.95,
      maxX: 9.95,
      minZ: -4.15,
      maxZ: 11.65,
    });
    expect(COURTYARD_BOUNDS).toEqual(getDynamicCourtyardBounds(4, 0));

    let state: PlayerWorldState = { ...INITIAL_PLAYER_STATE, x: 9.5, z: 11.2 };
    for (let i = 0; i < 30; i++) {
      state = stepPlayerMovement(state, { x: 1, z: 1 }, 0.05);
    }
    expect(state.x).toBeLessThanOrEqual(COURTYARD_BOUNDS.maxX);
    expect(state.z).toBeLessThanOrEqual(COURTYARD_BOUNDS.maxZ);

    state = { ...INITIAL_PLAYER_STATE, x: -9.5, z: -3.8 };
    for (let i = 0; i < 30; i++) {
      state = stepPlayerMovement(state, { x: -1, z: -1 }, 0.05);
    }
    expect(state.x).toBeGreaterThanOrEqual(COURTYARD_BOUNDS.minX);
    expect(state.z).toBeGreaterThanOrEqual(COURTYARD_BOUNDS.minZ);
  });

  it('prevents the Owl from clipping into the shifted Cat Cart footprint', () => {
    const side = getSideStationPositions(4, 0);
    const cart = COURTYARD_OBSTACLES.find((o) => o.id === 'cat_cart')!;
    expect(cart).toEqual({
      id: 'cat_cart',
      minX: Number((side.catCartX - 0.85).toFixed(2)),
      maxX: Number((side.catCartX + 0.85).toFixed(2)),
      minZ: Number((side.catCartZ - 0.85).toFixed(2)),
      maxZ: Number((side.catCartZ + 0.85).toFixed(2)),
    });

    let state: PlayerWorldState = {
      x: side.catCartX - 1.35,
      z: side.catCartZ,
      yaw: Math.PI / 2,
      speed: 0,
      isMoving: false,
    };
    for (let i = 0; i < 20; i++) {
      state = stepPlayerMovement(state, { x: 1, z: 0 }, 0.05);
    }
    expect(state.x).toBeLessThanOrEqual(cart.minX - PLAYER_RADIUS + 1e-4);
  });

  it('detects the nearest station within proximity radius and returns null when far away', () => {
    for (const station of COURTYARD_STATIONS) {
      const found = findNearestStation({ x: station.x, z: station.z });
      expect(found?.id).toBe(station.id);
    }

    expect(findNearestStation({ x: 0, z: 5.2 })).toBeNull();
  });

  it('clamps computeGardenBloomStage cleanly across 0..7 active days', () => {
    expect(computeGardenBloomStage(-3)).toBe(0);
    expect(computeGardenBloomStage(0)).toBe(0);
    expect(computeGardenBloomStage(1)).toBe(1);
    expect(computeGardenBloomStage(4.8)).toBe(4);
    expect(computeGardenBloomStage(7)).toBe(7);
    expect(computeGardenBloomStage(14)).toBe(7);
    expect(computeGardenBloomStage(Number.NaN)).toBe(0);
  });

  it('prevents the Owl from clipping into the dynamic elevator shaft at 3, 5, and 7 slots', () => {
    for (const slots of [3, 5, 7]) {
      const metrics = computeHotelWidthMetrics(slots);
      const obstacles = getDynamicCourtyardObstacles(slots, 0);
      const bounds = getDynamicCourtyardBounds(slots, 0);
      const shaft = obstacles.find((o) => o.id === 'hotel_elevator_shaft')!;
      expect(shaft.minX).toBeCloseTo(metrics.elevatorMinX, 6);
      expect(shaft.maxX).toBeCloseTo(metrics.elevatorMaxX, 6);
      expect(shaft.minZ).toBe(-4.35);
      expect(shaft.maxZ).toBe(-1.8);

      // Start inside Floor 1 lobby just to the right of the elevator shaft, walk hard left
      let state: PlayerWorldState = {
        x: metrics.elevatorMaxX + 1.2,
        z: -2.6,
        yaw: -Math.PI / 2,
        speed: 0,
        isMoving: false,
      };
      for (let i = 0; i < 40; i++) {
        state = stepPlayerMovement(state, { x: -1, z: 0 }, 0.05, obstacles, bounds);
      }
      expect(
        state.x,
        `at ${slots} slots, Owl x=${state.x.toFixed(3)} must stay outside shaft maxX=${shaft.maxX.toFixed(3)}`
      ).toBeGreaterThanOrEqual(shaft.maxX + PLAYER_RADIUS - 1e-4);

      const hit = resolveCircleAABB(state.x, state.z, PLAYER_RADIUS, shaft);
      expect(Math.hypot(hit.x - state.x, hit.z - state.z)).toBeLessThan(1e-6);
    }
  });

  it('scales café plot spec, expansion costs, tables, approach/seat spots, side stations, and bounds endlessly', () => {
    expect(MAX_CUSTOMER_SEATS).toBe(16);
    expect(INDOOR_LOBBY_SEAT_INDEX).toBe(1);
    expect(OPEN_TERRACE_PLOT_SPEC).toEqual({
      tier: 0,
      cols: 22,
      rows: 15,
      label: 'Open Terrace',
      tableCount: 3,
      halfWidth: 8.8,
      maxZ: 11.6,
    });
    expect(getCafePlotSpec(0)).toEqual(OPEN_TERRACE_PLOT_SPEC);
    expect(getLegacyCafePlotSpec(0)).toMatchObject({ tier: 0, cols: 7, rows: 7, label: '7×7', tableCount: 3, halfWidth: 5.6, maxZ: 5.2 });
    expect(getCafePlotSpec(1)).toMatchObject({ tier: 1, cols: 12, rows: 12, label: '12×12', tableCount: 5, halfWidth: 8.8, maxZ: 11.6 });
    expect(getCafePlotSpec(2)).toMatchObject({ tier: 2, cols: 15, rows: 15, label: '15×15', tableCount: 7, halfWidth: 8.8, maxZ: 11.6 });
    expect(getCafePlotSpec(3)).toMatchObject({ tier: 3, cols: 18, rows: 18, label: '18×18', tableCount: 9, halfWidth: 10.4, maxZ: 14 });

    expect(getCafePlotExpansionCost(1)).toBe(95);
    expect(getCafePlotExpansionCost(2)).toBe(165);
    expect(getCafePlotExpansionCost(3)).toBe(260);
    expect(getCafePlotExpansionCost(4)).toBe(355);

    const t0 = getDynamicCafeTablePositions(0);
    expect(t0).toEqual(CAFE_TABLE_POSITIONS);
    const t2 = getDynamicCafeTablePositions(2);
    expect(t2).toHaveLength(7);
    expect(t2.slice(0, 3)).toEqual(CAFE_TABLE_POSITIONS);
    expect(getDynamicGuestApproachSpots(2)).toHaveLength(7);
    expect(getDynamicGuestSeatPositions(2)).toHaveLength(7);

    // Side stations stay consistent & reachable across plot tiers 0, 1, 2
    // and only nudge herbGardenX/catCartX when widened hotel wings need room
    const sideSmall = getSideStationPositions(3, 0);
    const sideTier2 = getSideStationPositions(3, 2);
    expect(sideTier2).toEqual(sideSmall);
    expect(sideSmall.lanternX).toBe(-5.8);
    expect(sideSmall.journalX).toBe(5.8);
    expect(sideSmall.frontZ).toBe(4.1);

    const sideLarge = getSideStationPositions(7, 2);
    expect(sideLarge.herbGardenX).toBeLessThan(sideSmall.herbGardenX);
    expect(sideLarge.catCartX).toBeGreaterThan(sideSmall.catCartX);
    expect(sideLarge.lanternX).toBe(-5.8);
    expect(sideLarge.journalX).toBe(5.8);
    expect(sideLarge.frontZ).toBe(4.1);

    const boundsLarge = getDynamicCourtyardBounds(7, 2);
    const metrics7 = computeHotelWidthMetrics(7);
    expect(boundsLarge.minX).toBeLessThan(metrics7.elevatorMinX);
    expect(boundsLarge.maxX).toBeGreaterThan(metrics7.lobbyMaxX);
    expect(boundsLarge.maxZ).toBeGreaterThan(getCafePlotSpec(2).maxZ);
  });

  it('aligns outdoor tables in clean left/right columns with an unobstructed central walkway', () => {
    for (const tier of [0, 1, 2, 3, 4]) {
      const tables = getDynamicCafeTablePositions(tier);
      // Indoor Lobby table sits inside the 4-slot lobby archway (z < -1.8)
      expect(tables[1]).toEqual([2.98, 0, -1.82]);
      // Row 1 aligned to Open Terrace grid centers
      expect(tables[0]).toEqual([-3.2, 0, 2.0]);
      expect(tables[2]).toEqual([3.2, 0, 2.0]);
      if (tier === 0) {
        const legacy = getLegacyCafeTablePositions(0);
        expect(legacy[0]).toEqual([-3.35, 0, 1.8]);
        expect(legacy[2]).toEqual([3.35, 0, 1.8]);
      }
      if (tier >= 1) {
        expect(tables[3]).toEqual([-3.5, 0, 4.3]);
        expect(tables[4]).toEqual([3.5, 0, 4.3]);
      }
      if (tier >= 2) {
        expect(tables[5]).toEqual([-3.5, 0, 6.8]);
        expect(tables[6]).toEqual([3.5, 0, 6.8]);
      }
      // Every outdoor table leaves the central walkway x ∈ [-1.6, +1.6] completely clear
      tables.forEach(([tx], idx) => {
        if (idx === 1) return;
        const half = 0.68;
        const overlapsWalkway = tx + half > -1.6 && tx - half < 1.6;
        expect(overlapsWalkway, `tier ${tier} table ${idx} at x=${tx} overlaps walkway`).toBe(false);
      });
      // Outer columns stay symmetrical
      for (let i = 3; i < tables.length; i += 2) {
        expect(tables[i][0]).toBe(-tables[i + 1][0]);
        expect(tables[i][2]).toBe(tables[i + 1][2]);
      }
    }
  });

  it('enforces proportional 3-zone lobby, open lounge aisle, fixed in-frame apothecary, and zero overlaps across slots 3..8 and tiers 0..2', () => {
    const barWidths6to8: number[] = [];

    for (const slots of [3, 4, 5, 6, 7, 8]) {
      const metrics = computeHotelWidthMetrics(slots);
      const zones = getLobbyZoneMetrics(slots);
      const brewBar = getBrewBarLayout(slots);
      const checkIn = getCheckInDeskLayout(slots);
      const wingProps = getWingPropLayouts(slots);
      const trash = getOutdoorTrashPosition(slots);

      // Divider trim coordinates cleanly bracket the kettle group
      expect(brewBar.dividerXs).toHaveLength(2);
      expect(brewBar.dividerXs[0]).toBeGreaterThan(brewBar.stations[0].x);
      expect(brewBar.dividerXs[0]).toBeLessThan(brewBar.stations[1].x);
      const lastKettleIdx = brewBar.stations.length - 3;
      expect(brewBar.dividerXs[1]).toBeGreaterThan(brewBar.stations[lastKettleIdx].x);
      expect(brewBar.dividerXs[1]).toBeLessThan(brewBar.stations[lastKettleIdx + 1].x);

      // Slimmer Brew Bar depth + centered interact aisle > PLAYER_RADIUS on both sides
      expect(brewBar.counterMinZ).toBe(-4.28);
      expect(brewBar.counterMaxZ).toBe(-3.32);
      for (const st of brewBar.stations) {
        expect(st.interactZ).toBe(-2.8);
        expect(st.interactZ - brewBar.counterMaxZ).toBeGreaterThan(PLAYER_RADIUS);
      }

      // Zone metrics stay ordered inside inner lobby walls
      expect(zones.leftZone.minX).toBeCloseTo(zones.innerLeft, 2);
      expect(zones.rightZone.maxX).toBeCloseTo(zones.innerRight, 2);
      expect(zones.leftZone.maxX).toBeLessThanOrEqual(zones.centerZone.minX);
      expect(zones.centerZone.maxX).toBeLessThanOrEqual(zones.rightZone.minX);

      if (slots >= 6) {
        barWidths6to8.push(brewBar.counterWidth);
      }

      expect(trash.x).toBeGreaterThan(metrics.lobbyMaxX);
      expect(trash.interactX).toBe(trash.x);
      expect(trash.z).toBe(-3.05);
      expect(trash.interactZ).toBe(-2.12);

      // Adjacent kitchen stations stay separated & radii never steal [E] at neighbor centers
      for (let i = 1; i < brewBar.stations.length; i++) {
        const prev = brewBar.stations[i - 1];
        const curr = brewBar.stations[i];
        const dx = curr.x - prev.x;
        expect(
          dx,
          `slots=${slots}: gap between ${prev.id} and ${curr.id} = ${dx.toFixed(2)}`
        ).toBeGreaterThan(0.4);
        expect(dx, `slots=${slots}: ${prev.id} radius steals ${curr.id}`).toBeGreaterThan(prev.radius);
        expect(dx, `slots=${slots}: ${curr.id} radius steals ${prev.id}`).toBeGreaterThan(curr.radius);
      }

      // Check-in desk has zero overlap with elevator shaft and >= 0.40u gap to brew bar
      const elevGap = checkIn.minX - metrics.elevatorMaxX;
      const barGap = brewBar.counterMinX - checkIn.maxX;
      expect(elevGap, `slots=${slots} checkIn vs elevator gap`).toBeGreaterThan(0);
      expect(barGap, `slots=${slots} checkIn vs brewBar gap`).toBeGreaterThanOrEqual(0.4 - 1e-6);

      for (const tier of [0, 1, 2]) {
        const side = getSideStationPositions(slots, tier);
        const stations = getDynamicCourtyardStations(slots, tier);
        const obstacles = getDynamicCourtyardObstacles(slots, tier);
        const bounds = getDynamicCourtyardBounds(slots, tier);

        // Flush Floor 1 structural walls match hotel width metrics (no overhang)
        const backWall = obstacles.find((o) => o.id === 'hotel_back_wall')!;
        const shaft = obstacles.find((o) => o.id === 'hotel_elevator_shaft')!;
        const rightWall = obstacles.find((o) => o.id === 'hotel_right_wall')!;
        expect(backWall.minX).toBeCloseTo(metrics.elevatorMinX, 6);
        expect(backWall.maxX).toBeCloseTo(metrics.lobbyMaxX, 6);
        expect(shaft.minX).toBeCloseTo(metrics.elevatorMinX, 6);
        expect(rightWall.maxX).toBeCloseTo(metrics.lobbyMaxX, 6);

        // Outdoor Trash Bin vs Cat Cart AABB gap >= 2.20 units
        const trashObs = obstacles.find((o) => o.id === 'outdoor_trash_bin')!;
        const catObs = obstacles.find((o) => o.id === 'cat_cart')!;
        const trashToCatGap = aabbGap(trashObs, catObs);
        expect(
          trashToCatGap,
          `slots=${slots} tier=${tier}: trash-to-cat gap ${trashToCatGap.toFixed(3)} must be >= 2.20`
        ).toBeGreaterThanOrEqual(2.2 - 1e-6);

        // Apothecary Vitals & Meds Nook stays FIXED at (-5.95, 1.65) with >= 1.35u clearance
        expect(side.apothecaryX).toBe(-5.95);
        expect(side.apothecaryZ).toBe(1.65);
        const apothObs = obstacles.find((o) => o.id === 'apothecary_station')!;
        const herbObs = obstacles.find((o) => o.id === 'herb_garden')!;
        const lanternObs = obstacles.find((o) => o.id === 'breathing_lantern')!;
        const table0Obs = obstacles.find((o) => o.id === 'cafe_table_0')!;
        expect(apothObs).toEqual({
          id: 'apothecary_station',
          minX: -6.5,
          maxX: -5.4,
          minZ: 1.15,
          maxZ: 2.15,
        });
        expect(aabbGap(apothObs, herbObs)).toBeGreaterThanOrEqual(1.35 - 1e-6);
        expect(aabbGap(apothObs, lanternObs)).toBeGreaterThanOrEqual(1.35 - 1e-6);
        expect(aabbGap(apothObs, table0Obs)).toBeGreaterThanOrEqual(1.35 - 1e-6);

        // 1:1 station coordinates with getSideStationPositions, getOutdoorTrashPosition & apothecary_station
        const trashStation = stations.find((s) => s.id === 'trash_bin')!;
        expect(trashStation.x).toBe(trash.interactX);
        expect(trashStation.z).toBe(trash.interactZ);
        expect(trashStation.badgeAnchor.x).toBe(trash.x);
        expect(trashStation.badgeAnchor.z).toBe(trash.z);

        const lantern = stations.find((s) => s.id === 'breathing_lantern')!;
        const journal = stations.find((s) => s.id === 'journal_table')!;
        const herb = stations.find((s) => s.id === 'herb_garden')!;
        const apothecary = stations.find((s) => s.id === 'apothecary_station')!;
        const cat = stations.find((s) => s.id === 'cat_cart_shop')!;
        expect(lantern.badgeAnchor.x).toBe(side.lanternX);
        expect(lantern.badgeAnchor.z).toBe(side.frontZ);
        expect(journal.badgeAnchor.x).toBe(side.journalX);
        expect(journal.badgeAnchor.z).toBe(side.frontZ);
        expect(herb.badgeAnchor.x).toBe(side.herbGardenX);
        expect(apothecary.x).toBe(-4.95);
        expect(apothecary.z).toBe(1.65);
        expect(apothecary.badgeAnchor.x).toBe(side.apothecaryX);
        expect(apothecary.badgeAnchor.z).toBe(side.apothecaryZ);
        expect(cat.badgeAnchor.x).toBe(side.catCartX);
        expect(cat.badgeAnchor.z).toBe(side.catCartZ);

        // Wing props present and zero overlap against check_in_desk, indoor_brew_bar, cafe_table_1, and walls
        expect(obstacles.filter((o) => o.id.startsWith('wing_')).length).toBe(wingProps.length);
        const barObs = obstacles.find((o) => o.id === 'indoor_brew_bar')!;
        const deskObs = obstacles.find((o) => o.id === 'check_in_desk')!;
        const table1Obs = obstacles.find((o) => o.id === 'cafe_table_1')!;
        for (const wp of wingProps) {
          const wpObs = obstacles.find((o) => o.id === `wing_${wp.id}`)!;
          expect(aabbGap(wpObs, barObs), `slots=${slots}: ${wp.id} vs brew_bar`).toBeGreaterThan(0);
          expect(aabbGap(wpObs, deskObs), `slots=${slots}: ${wp.id} vs check_in_desk`).toBeGreaterThan(0);
          expect(aabbGap(wpObs, table1Obs), `slots=${slots}: ${wp.id} vs cafe_table_1`).toBeGreaterThan(0);
          expect(aabbGap(wpObs, shaft), `slots=${slots}: ${wp.id} vs elevator`).toBeGreaterThan(0);
          expect(aabbGap(wpObs, rightWall), `slots=${slots}: ${wp.id} vs right_wall`).toBeGreaterThan(0);
        }

        // At 6, 7, 8 slots: check_in_desk -> bookshelf >= 0.55u, bookshelf -> brewBar >= 0.40u,
        // and open foreground lounge aisle >= 1.25u between back-wall appliances & cafe_table_1.
        if (slots >= 6) {
          const bookshelfObs = obstacles.find((o) => o.id === 'wing_bookshelf')!;
          expect(
            bookshelfObs.minX - deskObs.maxX,
            `slots=${slots}: check_in_desk -> bookshelf gap`
          ).toBeGreaterThanOrEqual(0.55 - 1e-6);
          expect(
            barObs.minX - bookshelfObs.maxX,
            `slots=${slots}: bookshelf -> brew_bar gap`
          ).toBeGreaterThanOrEqual(0.4 - 1e-6);

          for (const applianceId of [
            'wing_extra_kitchenette',
            'wing_pastry_oven',
            'wing_prep_island',
          ]) {
            const appObs = obstacles.find((o) => o.id === applianceId)!;
            expect(appObs.maxZ).toBeLessThanOrEqual(-3.68 + 1e-6);
            expect(
              table1Obs.minZ - appObs.maxZ,
              `slots=${slots}: ${applianceId} -> cafe_table_1 aisle`
            ).toBeGreaterThanOrEqual(1.25 - 1e-6);
          }

          const sofaObs = obstacles.find((o) => o.id === 'wing_lounge_sofa')!;
          expect(
            sofaObs.minX - table1Obs.maxX,
            `slots=${slots}: cafe_table_1 -> lounge_sofa gap`
          ).toBeGreaterThanOrEqual(1.05 - 1e-6);
        }

        // Conditional Kettle 4 & Kettle 5 stations
        expect(Boolean(stations.find((s) => s.id === 'kettle_3'))).toBe(slots >= 4);
        expect(Boolean(stations.find((s) => s.id === 'kettle_4'))).toBe(slots >= 5);

        // Every dynamic station sits inside bounds & outside every dynamic obstacle
        for (const st of stations) {
          expect(st.x).toBeGreaterThanOrEqual(bounds.minX);
          expect(st.x).toBeLessThanOrEqual(bounds.maxX);
          expect(st.z).toBeGreaterThanOrEqual(bounds.minZ);
          expect(st.z).toBeLessThanOrEqual(bounds.maxZ);
          for (const obs of obstacles) {
            const hit = resolveCircleAABB(st.x, st.z, PLAYER_RADIUS, obs);
            expect(
              hit.collided,
              `slots=${slots} tier=${tier}: station ${st.id} (${st.x},${st.z}) overlaps obstacle ${obs.id}`
            ).toBe(false);
          }
        }

        // Zero obstacle-vs-obstacle overlap across ALL Floor 1 obstacles (incl. wing props)
        for (let i = 0; i < obstacles.length; i++) {
          for (let j = i + 1; j < obstacles.length; j++) {
            const a = obstacles[i];
            const b = obstacles[j];
            if (a.structural && b.structural && !a.id.startsWith('wing_') && !b.id.startsWith('wing_')) {
              continue;
            }
            const gap = aabbGap(a, b);
            expect(
              gap,
              `slots=${slots} tier=${tier}: ${a.id} overlaps ${b.id} (gap=${gap.toFixed(3)})`
            ).toBeGreaterThan(0);
          }
        }
      }
    }

    // Brew Bar width strictly increases from 6 -> 7 -> 8 slots (never capped at 6!)
    expect(barWidths6to8).toHaveLength(3);
    expect(barWidths6to8[1]).toBeGreaterThan(barWidths6to8[0]);
    expect(barWidths6to8[2]).toBeGreaterThan(barWidths6to8[1]);
  });

  it('resolves placed cafe tables at 0°, 90°, 180°, and 45° with yaw facing table center and clamped approachPos', () => {
    const seats: PlacedSeatInput[] = [
      { id: 't0', seatIndex: 0, x: 0, z: 4, rotationDeg: 0, tabletopY: 0.72 },
      { id: 't2', seatIndex: 2, x: 0, z: 4, rotationDeg: 90, tabletopY: 0.72 },
      { id: 't3', seatIndex: 3, x: 0, z: 4, rotationDeg: 180, tabletopY: 0.72 },
      { id: 't4', seatIndex: 4, x: 9.2, z: 11.0, rotationDeg: 45, tabletopY: 0.8 },
      // Accidental seatIndex 1 override must be ignored in favor of permanent indoor table
      { id: 'bad', seatIndex: 1, x: -5, z: 8, rotationDeg: 0, tabletopY: 0.5 },
    ];

    const resolved = resolvePlacedCafeTables(seats, 4);
    const [indoorX, , indoorZ] = getIndoorLobbyTablePosition(4);

    // Permanent indoor table always preserved
    const indoor = resolved.get(INDOOR_LOBBY_SEAT_INDEX)!;
    expect(indoor.isIndoor).toBe(true);
    expect(indoor.x).toBe(indoorX);
    expect(indoor.z).toBe(indoorZ);
    expect(indoor.cupPos).toEqual({ x: Number((indoorX - 0.25).toFixed(2)), y: 0.82, z: -1.8 });

    // 0°: local (0, +0.82) -> (x, z + 0.82); guest faces -Z (PI)
    const s0 = resolved.get(0)!;
    expect(s0.seatPos.x).toBeCloseTo(0, 4);
    expect(s0.seatPos.z).toBeCloseTo(4.82, 4);
    expect(s0.cupPos.x).toBeCloseTo(0, 4);
    expect(s0.cupPos.y).toBeCloseTo(0.76, 4);
    expect(s0.cupPos.z).toBeCloseTo(4.26, 4);
    expect(s0.approachPos.x).toBeCloseTo(0, 4);
    expect(s0.approachPos.z).toBeCloseTo(2.65, 4);
    expect(Math.abs(s0.guestYaw)).toBeCloseTo(Math.PI, 4);

    // 90°: local (0, +0.82) -> (x + 0.82, z); guest faces -X (-PI/2)
    const s2 = resolved.get(2)!;
    expect(s2.seatPos.x).toBeCloseTo(0.82, 4);
    expect(s2.seatPos.z).toBeCloseTo(4, 4);
    expect(s2.cupPos.x).toBeCloseTo(0.26, 4);
    expect(s2.cupPos.z).toBeCloseTo(4, 4);
    expect(s2.approachPos.x).toBeCloseTo(-1.35, 4);
    expect(s2.approachPos.z).toBeCloseTo(4, 4);
    expect(s2.guestYaw).toBeCloseTo(-Math.PI / 2, 4);

    // 180°: local (0, +0.82) -> (x, z - 0.82); guest faces +Z (0)
    const s3 = resolved.get(3)!;
    expect(s3.seatPos.x).toBeCloseTo(0, 4);
    expect(s3.seatPos.z).toBeCloseTo(3.18, 4);
    expect(s3.cupPos.x).toBeCloseTo(0, 4);
    expect(s3.cupPos.z).toBeCloseTo(3.74, 4);
    expect(s3.approachPos.x).toBeCloseTo(0, 4);
    expect(s3.approachPos.z).toBeCloseTo(5.35, 4);
    expect(s3.guestYaw).toBeCloseTo(0, 4);

    // 45° near edge: seat & cup rotated by PI/4; approachPos clamped inside bounds - 0.5u margin
    const s4 = resolved.get(4)!;
    const d = Math.SQRT1_2;
    expect(s4.seatPos.x).toBeCloseTo(9.2 + 0.82 * d, 3);
    expect(s4.seatPos.z).toBeCloseTo(11.0 + 0.82 * d, 3);
    expect(s4.cupPos.x).toBeCloseTo(9.2 + 0.26 * d, 3);
    expect(s4.cupPos.z).toBeCloseTo(11.0 + 0.26 * d, 3);
    expect(s4.cupPos.y).toBeCloseTo(0.84, 3);
    expect(s4.guestYaw).toBeCloseTo(Math.atan2(s4.x - s4.seatPos.x, s4.z - s4.seatPos.z), 4);
    expect(s4.approachPos.x).toBeLessThanOrEqual(9.45);
    expect(s4.approachPos.z).toBeLessThanOrEqual(11.15);
    expect(s4.approachPos.x).toBeGreaterThanOrEqual(-9.45);
    expect(s4.approachPos.z).toBeGreaterThanOrEqual(-3.65);
  });

  it('builds dynamic courtyard obstacles from live placedSeats with rotated AABBs and omits stashed tables', () => {
    const seats: PlacedSeatInput[] = [
      {
        id: 't5',
        seatIndex: 5,
        x: 2.0,
        z: 6.0,
        rotationDeg: 90,
        tabletopY: 0.72,
        obstacleHalfSize: [0.8, 0.4],
      },
      {
        id: 't6',
        seatIndex: 6,
        x: -2.0,
        z: 6.0,
        rotationDeg: 45,
        tabletopY: 0.72,
        obstacleHalfSize: [0.8, 0.4],
      },
      {
        id: 'ignored-indoor',
        seatIndex: 1,
        x: 0,
        z: 9,
        rotationDeg: 0,
        tabletopY: 0.72,
      },
    ];

    const obstacles = getDynamicCourtyardObstacles(4, 0, seats);
    // Permanent indoor table remains present at lobby location
    const indoor = obstacles.find((o) => o.id === 'cafe_table_1')!;
    expect(indoor).toEqual({
      id: 'cafe_table_1',
      minX: 2.39,
      maxX: 3.57,
      minZ: -2.26,
      maxZ: -1.38,
    });
    // Default starter tables 0 and 2 are NOT emitted when placedSeats overrides them
    expect(obstacles.find((o) => o.id === 'cafe_table_0')).toBeUndefined();
    expect(obstacles.find((o) => o.id === 'cafe_table_2')).toBeUndefined();

    // 90° rotation swaps half-extents [0.8, 0.4] -> [0.4, 0.8]
    const obs5 = obstacles.find((o) => o.id === 'cafe_table_5')!;
    expect(obs5).toEqual({
      id: 'cafe_table_5',
      minX: 1.6,
      maxX: 2.4,
      minZ: 5.2,
      maxZ: 6.8,
    });

    // 45° rotation expands AABB symmetrically to |0.8*cos| + |0.4*sin| = 1.2 / sqrt(2) ≈ 0.85
    const obs6 = obstacles.find((o) => o.id === 'cafe_table_6')!;
    expect(obs6.minX).toBeCloseTo(-2.85, 2);
    expect(obs6.maxX).toBeCloseTo(-1.15, 2);
    expect(obs6.minZ).toBeCloseTo(5.15, 2);
    expect(obs6.maxZ).toBeCloseTo(6.85, 2);

    // Passing empty placedSeats keeps only the permanent indoor table
    const emptyObs = getDynamicCourtyardObstacles(4, 0, []);
    expect(emptyObs.filter((o) => o.id.startsWith('cafe_table_')).map((o) => o.id)).toEqual([
      'cafe_table_1',
    ]);
  });
});
