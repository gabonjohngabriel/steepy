import { describe, expect, it } from 'vitest';
import {
  allocateNextSeatIndex,
  ANCHOR_SLOTS,
  canPlaceDecor,
  canPlaceGridDecorDynamic,
  countOwnedSeatingTotal,
  createStarterOutdoorTables,
  DECOR_CATALOG,
  DEFAULT_TABLE_FINISH_ID,
  degToGridRotation,
  getActiveSeatIndices,
  getAnchorById,
  getDecorRotationDeg,
  getDecorRotationRad,
  getDynamicAnchorSlots,
  getFootprintCells,
  getFootprintSpan,
  getOccupiedGridCells,
  getPlacedSeatingEntries,
  getSeatingSpec,
  getStaticBlockedCellsDynamic,
  getTableFinishPreset,
  getTerraceGridConfig,
  gridCellToWorld,
  gridCellToWorldDynamic,
  INDOOR_LOBBY_SEAT_INDEX,
  isDecorAllowedAtAnchor,
  isSeatingDecorId,
  isWithinDynamicTerraceGrid,
  isWithinTerraceGrid,
  MAX_CUSTOMER_SEATS,
  migrateAllLegacyDecorToGrid,
  migrateLegacyGroundDecor,
  normalizeRotationDeg,
  parseGridKey,
  SEATING_CATALOG,
  snapRotationDeg45,
  STATIC_BLOCKED_CELLS,
  TABLE_FINISH_PRESETS,
  TERRACE_GRID_CONFIG,
  toGridKey,
  toPlacedSeatInputs,
  validateGridPlacement,
  worldToGridCell,
  worldToGridCellDynamic,
} from '../engine';
import type  { AnchorSlotId, DecorItemId, PlacedGridDecor } from '../types/decor.types';

describe('DECOR_CATALOG footprints & gridSize', () => {
  it('defines positive w and d footprint dimensions for every decor item', () => {
    for (const item of DECOR_CATALOG) {
      expect(item.footprint).toBeDefined();
      expect(item.footprint.w).toBeGreaterThan(0);
      expect(item.footprint.d).toBeGreaterThan(0);
    }
  });

  it('defines expected gridSize dimensions for every decor item', () => {
    const byId = new Map(DECOR_CATALOG.map((item) => [item.id, item]));
    expect(byId.get('parol')?.gridSize).toEqual({ cols: 1, rows: 1 });
    expect(byId.get('wind_chime')?.gridSize).toEqual({ cols: 1, rows: 1 });
    expect(byId.get('teapot')?.gridSize).toEqual({ cols: 1, rows: 1 });
    expect(byId.get('book_stack')?.gridSize).toEqual({ cols: 1, rows: 1 });
    expect(byId.get('cat_plush')?.gridSize).toEqual({ cols: 1, rows: 1 });
    expect(byId.get('poinsettia')?.gridSize).toEqual({ cols: 1, rows: 1 });
    expect(byId.get('lantern_post')?.gridSize).toEqual({ cols: 1, rows: 1 });
    expect(byId.get('tea_sign')?.gridSize).toEqual({ cols: 1, rows: 1 });
    expect(byId.get('herb_rack')?.gridSize).toEqual({ cols: 2, rows: 1 });
    expect(byId.get('flower_box')?.gridSize).toEqual({ cols: 2, rows: 1 });
    expect(byId.get('rug')?.gridSize).toEqual({ cols: 2, rows: 2 });
    expect(byId.get('fairy_arch')?.gridSize).toEqual({ cols: 2, rows: 2 });
  });
});

describe('TERRACE_GRID_CONFIG & coordinate helpers', () => {
  it('has exact grid extents matching cols/rows * cellSize', () => {
    const { cols, rows, cellSize, minX, maxX, minZ, maxZ } = TERRACE_GRID_CONFIG;
    expect(cols * cellSize).toBeCloseTo(maxX - minX, 6);
    expect(rows * cellSize).toBeCloseTo(maxZ - minZ, 6);
    expect(STATIC_BLOCKED_CELLS.size).toBeGreaterThan(0);
    const totalCells = cols * rows;
    const openCells = totalCells - STATIC_BLOCKED_CELLS.size;
    expect(openCells).toBeGreaterThanOrEqual(35);
  });

  it('round-trips gridCellToWorld and worldToGridCell across every valid cell', () => {
    for (let row = 0; row < TERRACE_GRID_CONFIG.rows; row += 1) {
      for (let col = 0; col < TERRACE_GRID_CONFIG.cols; col += 1) {
        const [x, z] = gridCellToWorld(col, row);
        expect(worldToGridCell(x, z)).toEqual({ col, row });
        expect(isWithinTerraceGrid({ col, row })).toBe(true);
        expect(parseGridKey(toGridKey(col, row))).toEqual({ col, row });
      }
    }
    expect(worldToGridCell(-99, 0)).toBeNull();
    expect(worldToGridCell(TERRACE_GRID_CONFIG.maxX, 1)).toBeNull();
    expect(isWithinTerraceGrid({ col: -1, row: 0 })).toBe(false);
    expect(isWithinTerraceGrid({ col: TERRACE_GRID_CONFIG.cols, row: 0 })).toBe(false);
  });
});

describe('validateGridPlacement', () => {
  it('allows all 26 decor items across ground, arch, tabletop, hanging, and seating categories on open grid cells', () => {
    expect(DECOR_CATALOG).toHaveLength(26);
    // (6, 5) .. (7, 6) is a clear 2x2 area in the southwest terrace
    for (const item of DECOR_CATALOG) {
      const check = validateGridPlacement(item.id, { col: 6, row: 5 }, 0, []);
      expect(check.ok, `${item.id} (${item.category}) should be grid-placeable`).toBe(true);
    }
  });

  it('blocks Breathing Lantern, Notes Table, and widened front doorway apron cells', () => {
    const lanternCell = worldToGridCell(-5.2, 4.0)!;
    expect(validateGridPlacement('poinsettia', lanternCell, 0, [])).toEqual({
      ok: false,
      reason: 'blocked_static',
      withKey: toGridKey(lanternCell.col, lanternCell.row),
    });

    const notesCell = worldToGridCell(5.2, 4.0)!;
    expect(validateGridPlacement('poinsettia', notesCell, 0, [])).toEqual({
      ok: false,
      reason: 'blocked_static',
      withKey: toGridKey(notesCell.col, notesCell.row),
    });

    const wideApronLeft = worldToGridCell(-1.2, 2.0)!;
    const wideApronRight = worldToGridCell(1.2, 2.0)!;
    expect(validateGridPlacement('lantern_post', wideApronLeft, 0, [])).toEqual({
      ok: false,
      reason: 'blocked_static',
      withKey: toGridKey(wideApronLeft.col, wideApronLeft.row),
    });
    expect(validateGridPlacement('lantern_post', wideApronRight, 0, [])).toEqual({
      ok: false,
      reason: 'blocked_static',
      withKey: toGridKey(wideApronRight.col, wideApronRight.row),
    });
  });

  it('rejects out-of-bounds, unknown items, static blocked, and occupied cells', () => {
    expect(
      validateGridPlacement('unknown_decor' as DecorItemId, { col: 1, row: 4 }, 0, [])
    ).toEqual({
      ok: false,
      reason: 'not_grid_item',
    });

    expect(
      validateGridPlacement('herb_rack', { col: TERRACE_GRID_CONFIG.cols - 1, row: 2 }, 0, [])
    ).toEqual({
      ok: false,
      reason: 'out_of_bounds',
    });

    const apothecaryCell = worldToGridCell(-5.95, 1.65)!;
    expect(validateGridPlacement('poinsettia', apothecaryCell, 0, [])).toEqual({
      ok: false,
      reason: 'blocked_static',
      withKey: toGridKey(apothecaryCell.col, apothecaryCell.row),
    });

    // Old hardcoded outdoor patio table coordinates are now open for player seating placement
    const westTableCell = worldToGridCell(-3.2, 2.0)!;
    expect(validateGridPlacement('poinsettia', westTableCell, 0, [])).toEqual({
      ok: true,
      cells: [toGridKey(westTableCell.col, westTableCell.row)],
    });

    const eastTableCell = worldToGridCell(3.2, 2.0)!;
    expect(validateGridPlacement('poinsettia', eastTableCell, 0, [])).toEqual({
      ok: true,
      cells: [toGridKey(eastTableCell.col, eastTableCell.row)],
    });

    const walkwayCell = worldToGridCell(0.0, 2.0)!;
    expect(validateGridPlacement('lantern_post', walkwayCell, 0, [])).toEqual({
      ok: false,
      reason: 'blocked_static',
      withKey: toGridKey(walkwayCell.col, walkwayCell.row),
    });

    const existing: PlacedGridDecor[] = [
      { id: 'd1', decorId: 'poinsettia', col: 1, row: 5, rotation: 0 },
    ];
    expect(validateGridPlacement('lantern_post', { col: 1, row: 5 }, 0, existing)).toEqual({
      ok: false,
      reason: 'occupied_decor',
      withKey: toGridKey(1, 5),
    });

    // Excluding self allows moving/updating in place
    expect(validateGridPlacement('poinsettia', { col: 1, row: 5 }, 0, existing, 'd1')).toEqual({
      ok: true,
      cells: [toGridKey(1, 5)],
    });
  });

  it('swaps 2x1 footprint when rotated 90 degrees and detects rotated collisions', () => {
    const unrotated = getFootprintCells({ cols: 2, rows: 1 }, { col: 6, row: 7 }, 0);
    expect(unrotated).toEqual([
      { col: 6, row: 7 },
      { col: 7, row: 7 },
    ]);

    const rotated = getFootprintCells({ cols: 2, rows: 1 }, { col: 6, row: 7 }, 1);
    expect(rotated).toEqual([
      { col: 6, row: 7 },
      { col: 6, row: 8 },
    ]);

    const existing: PlacedGridDecor[] = [
      { id: 'rack1', decorId: 'herb_rack', col: 6, row: 7, rotation: 1 },
    ];
    expect(getOccupiedGridCells(existing)).toEqual(new Set(['6,7', '6,8']));

    // Does not collide horizontally at (7, 7) because rack1 is rotated vertically
    expect(validateGridPlacement('poinsettia', { col: 7, row: 7 }, 0, existing)).toEqual({
      ok: true,
      cells: ['7,7'],
    });

    // Collides vertically at (6, 8)
    expect(validateGridPlacement('poinsettia', { col: 6, row: 8 }, 0, existing)).toEqual({
      ok: false,
      reason: 'occupied_decor',
      withKey: '6,8',
    });
  });
});

describe('migrateAllLegacyDecorToGrid & migrateLegacyGroundDecor', () => {
  it('migrates all legacy categories (ground, arch, tabletop, hanging) onto valid non-overlapping grid cells', () => {
    const legacy: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      porch_hook_left: 'parol',
      counter_corner: 'cat_plush',
      garden_arch: 'fairy_arch',
      garden_edge_left: 'herb_rack',
      garden_edge_right: 'flower_box',
      path_lantern_left: 'lantern_post',
      path_lantern_right: 'poinsettia',
      cottage_sign: 'tea_sign',
      patio_rug: 'rug',
    };

    const migrated = migrateLegacyGroundDecor(legacy);
    expect(migrated).toHaveLength(9);

    const migratedIds = new Set(migrated.map((entry) => entry.decorId));
    expect(migratedIds.has('parol')).toBe(true);
    expect(migratedIds.has('cat_plush')).toBe(true);

    const seen = new Set<string>();
    for (const entry of migrated) {
      const others = migrated.filter((other) => other.id !== entry.id);
      const check = validateGridPlacement(entry.decorId, { col: entry.col, row: entry.row }, entry.rotation, others);
      expect(check.ok).toBe(true);
      if (check.ok) {
        for (const key of check.cells) {
          expect(seen.has(key)).toBe(false);
          seen.add(key);
        }
      }
    }

    // Deterministic output on repeated calls
    expect(migrateLegacyGroundDecor(legacy)).toEqual(migrated);
    expect(migrateAllLegacyDecorToGrid(legacy)).toEqual(migrated);
  });

  it('deduplicates against existingGridDecor and avoids overlapping existing cells', () => {
    const existing: PlacedGridDecor[] = [
      { id: 'grid-parol', decorId: 'parol', col: 2, row: 5, rotation: 0 },
    ];
    const legacy: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      porch_hook_left: 'parol', // duplicate of existing
      table_center: 'teapot',
      path_lantern_left: 'lantern_post',
    };

    const migrated = migrateAllLegacyDecorToGrid(legacy, existing);
    expect(migrated).toHaveLength(3);
    expect(migrated.filter((e) => e.decorId === 'parol')).toEqual([
      { id: 'grid-parol', decorId: 'parol', col: 2, row: 5, rotation: 0 },
    ]);

    const seen = new Set<string>();
    for (const entry of migrated) {
      const others = migrated.filter((other) => other.id !== entry.id);
      const check = validateGridPlacement(entry.decorId, { col: entry.col, row: entry.row }, entry.rotation, others);
      expect(check.ok).toBe(true);
      if (check.ok) {
        for (const key of check.cells) {
          expect(seen.has(key)).toBe(false);
          seen.add(key);
        }
      }
    }

    // Idempotent when re-run with its own output
    expect(migrateAllLegacyDecorToGrid(legacy, migrated)).toEqual(migrated);
  });
});

describe('recentered ANCHOR_SLOTS', () => {
  it('keeps counter_corner safely inset on the lobby brew bar top', () => {
    const slot = getAnchorById('counter_corner');
    expect(slot?.position).toEqual([-0.15, 1.02, -3.12]);
  });

  it('recenters patio tables and archway hooks while preserving all 12 slot ids', () => {
    expect(ANCHOR_SLOTS).toHaveLength(12);
    expect(getAnchorById('table_center')?.position).toEqual([3.65, 0.78, 1.78]);
    expect(getAnchorById('reading_nook')?.position).toEqual([-3.65, 0.78, 1.78]);
    expect(getAnchorById('porch_hook_left')?.position).toEqual([-2.67, 2.52, -1.58]);
    expect(getAnchorById('porch_hook_right')?.position).toEqual([3.86, 2.52, -1.58]);
  });
});

describe('canPlaceDecor', () => {
  it('returns occupied when the target anchor already holds a decor item', () => {
    const placed: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      path_lantern_left: 'lantern_post',
    };
    const res = canPlaceDecor('poinsettia', 'path_lantern_left', placed);
    expect(res).toEqual({ ok: false, reason: 'occupied' });
  });

  it('returns overlaps with the colliding anchor id when neighbor footprints intersect', () => {
    // garden_arch [-5.1, 0, 0.45] and garden_edge_right [-5.35, 0, -0.25] are 0.25m x 0.70m apart
    const placed: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      garden_arch: 'fairy_arch',
    };
    const res = canPlaceDecor('herb_rack', 'garden_edge_right', placed);
    expect(res).toEqual({
      ok: false,
      reason: 'overlaps',
      withAnchorId: 'garden_arch',
    });
  });

  it('returns ok when placing on far non-overlapping anchors', () => {
    const placed: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      path_lantern_left: 'lantern_post',
      garden_edge_left: 'flower_box',
    };
    const res = canPlaceDecor('tea_sign', 'path_lantern_right', placed);
    expect(res).toEqual({ ok: true });
  });

  it('allows ground decor beneath an elevated hanging decor on a nearby archway hook', () => {
    // porch_hook_right is at y=2.55 while cottage_sign is on the ground at y=0
    const placed: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      porch_hook_right: 'parol',
    };
    const res = canPlaceDecor('tea_sign', 'cottage_sign', placed);
    expect(res).toEqual({ ok: true });
  });
});

describe('rotation angle helpers & backward compatibility', () => {
  it('normalizes negative, overflow, non-finite, and -0 angles into [0, 360)', () => {
    expect(normalizeRotationDeg(-45)).toBe(315);
    expect(normalizeRotationDeg(360)).toBe(0);
    expect(normalizeRotationDeg(405)).toBe(45);
    expect(normalizeRotationDeg(NaN)).toBe(0);
    expect(normalizeRotationDeg(Infinity)).toBe(0);
    expect(normalizeRotationDeg(-Infinity)).toBe(0);
    expect(Object.is(normalizeRotationDeg(-0), 0)).toBe(true);
    expect(normalizeRotationDeg(359.999)).toBe(0);
    expect(normalizeRotationDeg(12.3456)).toBe(12.35);
  });

  it('snaps degrees to nearest 45-degree increment', () => {
    expect(snapRotationDeg45(67)).toBe(45);
    expect(snapRotationDeg45(68)).toBe(90);
    expect(snapRotationDeg45(-45)).toBe(315);
    expect(snapRotationDeg45(338)).toBe(0);
    expect(snapRotationDeg45(360)).toBe(0);
  });

  it('maps degrees to GridRotation and resolves legacy rotation values', () => {
    expect(degToGridRotation(0)).toBe(0);
    expect(degToGridRotation(45)).toBe(1);
    expect(degToGridRotation(90)).toBe(1);
    expect(degToGridRotation(180)).toBe(2);
    expect(degToGridRotation(270)).toBe(3);
    expect(degToGridRotation(359)).toBe(0);

    // Explicit rotationDeg overrides legacy rotation
    expect(getDecorRotationDeg(0, 137)).toBe(137);
    expect(getDecorRotationRad(0, 90)).toBeCloseTo(Math.PI / 2, 10);
    expect(getDecorRotationDeg(1, NaN)).toBe(90);

    // Legacy PlacedGridDecor omitting rotationDeg falls back to rotation * 90
    const legacy: PlacedGridDecor = {
      id: 'legacy-rack',
      decorId: 'herb_rack',
      col: 2,
      row: 4,
      rotation: 1,
    };
    expect(getDecorRotationDeg(legacy.rotation, legacy.rotationDeg)).toBe(90);
    expect(getDecorRotationRad(legacy.rotation, legacy.rotationDeg)).toBeCloseTo(
      Math.PI / 2,
      10
    );
    expect(getFootprintSpan({ cols: 2, rows: 1 }, legacy.rotation, legacy.rotationDeg)).toEqual({
      spanCols: 1,
      spanRows: 2,
    });
    expect(getOccupiedGridCells([legacy])).toEqual(new Set(['2,4', '2,5']));
  });
});

describe('diagonal 2x1 and square footprints', () => {
  it('expands rectangular 2x1 herb_rack to 2x2 on all four diagonal octants and checks bounds/collisions', () => {
    for (const deg of [45, 135, 225, 315]) {
      const rot = degToGridRotation(deg);
      expect(getFootprintSpan({ cols: 2, rows: 1 }, rot, deg)).toEqual({
        spanCols: 2,
        spanRows: 2,
      });
      const cells = getFootprintCells({ cols: 2, rows: 1 }, { col: 6, row: 7 }, rot, deg);
      expect(cells).toEqual([
        { col: 6, row: 7 },
        { col: 7, row: 7 },
        { col: 6, row: 8 },
        { col: 7, row: 8 },
      ]);

      // Out of bounds at right edge (col = cols - 1) and bottom edge (row = rows - 1)
      expect(
        validateGridPlacement(
          'herb_rack',
          { col: TERRACE_GRID_CONFIG.cols - 1, row: 7 },
          rot,
          [],
          undefined,
          deg
        )
      ).toEqual({ ok: false, reason: 'out_of_bounds' });
      expect(
        validateGridPlacement(
          'herb_rack',
          { col: 6, row: TERRACE_GRID_CONFIG.rows - 1 },
          rot,
          [],
          undefined,
          deg
        )
      ).toEqual({ ok: false, reason: 'out_of_bounds' });

      // Occupied cells cover all 4 diagonal tiles
      const placed: PlacedGridDecor[] = [
        { id: 'diag-rack', decorId: 'herb_rack', col: 6, row: 7, rotation: rot, rotationDeg: deg },
      ];
      expect(getOccupiedGridCells(placed)).toEqual(new Set(['6,7', '7,7', '6,8', '7,8']));
      for (const cell of cells) {
        expect(validateGridPlacement('parol', cell, 0, placed)).toEqual({
          ok: false,
          reason: 'occupied_decor',
          withKey: toGridKey(cell.col, cell.row),
        });
      }
    }
  });

  it('keeps square 1x1 (parol) and 2x2 (rug) spans unchanged at 45 and 137 degrees', () => {
    for (const deg of [45, 137]) {
      const rot = degToGridRotation(deg);
      expect(getFootprintSpan({ cols: 1, rows: 1 }, rot, deg)).toEqual({
        spanCols: 1,
        spanRows: 1,
      });
      expect(getFootprintCells({ cols: 1, rows: 1 }, { col: 2, row: 5 }, rot, deg)).toHaveLength(1);

      expect(getFootprintSpan({ cols: 2, rows: 2 }, rot, deg)).toEqual({
        spanCols: 2,
        spanRows: 2,
      });
      expect(getFootprintCells({ cols: 2, rows: 2 }, { col: 2, row: 5 }, rot, deg)).toHaveLength(4);
    }
  });
});

describe('dynamic terrace grid & overhead hanging anchors', () => {
  it('includes all 10 expansion decor items in DECOR_CATALOG', () => {
    const ids = new Set(DECOR_CATALOG.map((item) => item.id));
    for (const expectedId of [
      'string_lights',
      'hanging_fern',
      'sky_lantern',
      'wisteria_garland',
      'matcha_set',
      'candle_trio',
      'koi_fountain',
      'cafe_bench',
      'bonsai_pine',
      'moon_pergola',
    ]) {
      expect(ids.has(expectedId as DecorItemId)).toBe(true);
    }
  });

  it('uses unified 22x15 open terrace grid config across plot tiers', () => {
    expect(TERRACE_GRID_CONFIG).toEqual({
      cellSize: 0.8,
      minX: -8.8,
      maxX: 8.8,
      minZ: -0.4,
      maxZ: 11.6,
      cols: 22,
      rows: 15,
    });
    expect(getTerraceGridConfig(0)).toEqual(TERRACE_GRID_CONFIG);
    expect(getTerraceGridConfig(1)).toEqual(TERRACE_GRID_CONFIG);
    expect(getTerraceGridConfig(2)).toEqual(TERRACE_GRID_CONFIG);

    const sampleCoord = { col: 18, row: 12 };
    expect(isWithinDynamicTerraceGrid(sampleCoord, 0)).toBe(true);
    expect(isWithinDynamicTerraceGrid(sampleCoord, 2)).toBe(true);
    const [wx, wz] = gridCellToWorldDynamic(sampleCoord.col, sampleCoord.row, 2);
    expect(worldToGridCellDynamic(wx, wz, 2)).toEqual(sampleCoord);

    const blocked0 = getStaticBlockedCellsDynamic(0);
    expect(blocked0.size).toBe(STATIC_BLOCKED_CELLS.size);
    expect(canPlaceGridDecorDynamic('bonsai_pine', sampleCoord, 0, [], 0).ok).toBe(true);
    expect(canPlaceGridDecorDynamic('bonsai_pine', sampleCoord, 0, [], 2).ok).toBe(true);
    expect(
      canPlaceGridDecorDynamic('bonsai_pine', { col: 22, row: 0 }, 0, [], 2)
    ).toEqual({ ok: false, reason: 'out_of_bounds' });
  });

  it('generates overhead café fascia hanging hooks scaling with hotel width and tabletop anchors for dynamic seating', () => {
    const hooks3 = getDynamicAnchorSlots(3, 0).filter((s) => s.category === 'hanging');
    const hooks7 = getDynamicAnchorSlots(7, 2).filter((s) => s.category === 'hanging');
    expect(hooks3.length).toBeGreaterThanOrEqual(4);
    expect(hooks7.length).toBeGreaterThan(hooks3.length);
    for (const hook of hooks7) {
      expect(hook.position[1]).toBe(2.52);
      expect(hook.position[2]).toBe(-1.58);
      expect(isDecorAllowedAtAnchor('wisteria_garland', hook.id)).toBe(true);
    }

    // Default (omitted placedGridDecor): 1 brew bar counter + 1 indoor lobby table + 2 starter outdoor tables = 4
    const defaultTops = getDynamicAnchorSlots(3, 2).filter((s) => s.category === 'tabletop');
    expect(defaultTops).toHaveLength(4);
    expect(defaultTops.map((s) => s.id)).toEqual([
      'counter_corner',
      'lobby_table',
      'cafe_table_top_starter_table_west',
      'cafe_table_top_starter_table_east',
    ]);
    expect(isDecorAllowedAtAnchor('matcha_set', 'cafe_table_top_6')).toBe(true);
    expect(isDecorAllowedAtAnchor('matcha_set', 'lobby_table')).toBe(true);

    // Dynamic placed seating updates anchor id, position, tabletopY, and rotationY
    const placed: PlacedGridDecor[] = [
      {
        id: 'study_1',
        decorId: 'seating_study_desk',
        col: 14,
        row: 6,
        rotation: 1,
        rotationDeg: 90,
        finishId: 'walnut_amber',
        seatIndex: 3,
      },
      {
        id: 'lounge_1',
        decorId: 'seating_lounge_table',
        col: 5,
        row: 7,
        rotation: 0,
        rotationDeg: 45,
        finishId: 'sakura_birch',
        seatIndex: 4,
      },
    ];
    const dynamicTops = getDynamicAnchorSlots(4, 0, placed).filter(
      (s) => s.category === 'tabletop'
    );
    expect(dynamicTops).toHaveLength(4); // counter + lobby + 2 placed seating
    const studyAnchor = dynamicTops.find((s) => s.id === 'cafe_table_top_study_1');
    const [sx, sz] = gridCellToWorld(14, 6, { cols: 2, rows: 2 }, 1, 90);
    expect(studyAnchor?.position).toEqual([sx, 0.78, sz]);
    expect(studyAnchor?.rotationY).toBeCloseTo(Math.PI / 2, 10);

    const loungeAnchor = dynamicTops.find((s) => s.id === 'cafe_table_top_lounge_1');
    const [lx, lz] = gridCellToWorld(5, 7, { cols: 2, rows: 2 }, 0, 45);
    expect(loungeAnchor?.position).toEqual([lx, 0.62, lz]);
    expect(loungeAnchor?.rotationY).toBeCloseTo(Math.PI / 4, 10);
  });
});

describe('seating catalog, starter tables, and seat index allocation', () => {
  it('exposes expected constants, 4 seating items, and 6 table finish presets', () => {
    expect(MAX_CUSTOMER_SEATS).toBe(16);
    expect(INDOOR_LOBBY_SEAT_INDEX).toBe(1);
    expect(DEFAULT_TABLE_FINISH_ID).toBe('honey_oak');
    expect(SEATING_CATALOG).toHaveLength(4);
    expect(TABLE_FINISH_PRESETS).toHaveLength(6);
    expect(getTableFinishPreset('walnut_amber').name).toBe('Walnut Amber');
    expect(getTableFinishPreset('missing_finish').id).toBe('honey_oak');
    expect(isSeatingDecorId('seating_bistro')).toBe(true);
    expect(isSeatingDecorId('teapot')).toBe(false);
    expect(getSeatingSpec('seating_lounge_table')?.tabletopY).toBe(0.62);
    expect(getSeatingSpec('teapot')).toBeUndefined();
    expect(
      countOwnedSeatingTotal({
        seating_bistro: 2,
        seating_study_desk: 1,
        teapot: 99,
      })
    ).toBe(3);
  });

  it('places both starter outdoor tables at exact world coords with zero collisions or static blocks', () => {
    const starters = createStarterOutdoorTables();
    expect(starters).toHaveLength(2);

    const [west, east] = starters;
    expect(gridCellToWorld(west.col, west.row, { cols: 2, rows: 2 }, west.rotation, west.rotationDeg)).toEqual([
      -3.2, 2.0,
    ]);
    expect(gridCellToWorld(east.col, east.row, { cols: 2, rows: 2 }, east.rotation, east.rotationDeg)).toEqual([
      3.2, 2.0,
    ]);

    for (const entry of starters) {
      const others = starters.filter((other) => other.id !== entry.id);
      expect(
        validateGridPlacement(entry.decorId, { col: entry.col, row: entry.row }, entry.rotation, others).ok
      ).toBe(true);
      expect(
        canPlaceGridDecorDynamic(entry.decorId, { col: entry.col, row: entry.row }, entry.rotation, others, 0).ok
      ).toBe(true);
    }

    expect(getActiveSeatIndices(starters)).toEqual([1, 0, 2]);
    expect(getPlacedSeatingEntries([...starters, { id: 'p1', decorId: 'poinsettia', col: 1, row: 7, rotation: 0 }])).toHaveLength(2);

    const seatInputs = toPlacedSeatInputs(starters);
    expect(seatInputs).toHaveLength(2);
    expect(seatInputs[0]).toMatchObject({
      id: 'starter_table_west',
      seatIndex: 0,
      x: -3.2,
      z: 2.0,
      rotationDeg: 0,
      tabletopY: 0.76,
    });
    expect(seatInputs[1]).toMatchObject({
      id: 'starter_table_east',
      seatIndex: 2,
      x: 3.2,
      z: 2.0,
      rotationDeg: 0,
      tabletopY: 0.76,
    });
  });

  it('supports moving a 2x2 table by 1 tile onto its old footprint via excludeId while blocking other overlaps', () => {
    const starters = createStarterOutdoorTables();
    const placed: PlacedGridDecor[] = [
      ...starters,
      { id: 'neighbor', decorId: 'poinsettia', col: 5, row: 2, rotation: 0 },
    ];

    // Shifting starter_table_west right by 1 cell (col 6 -> 7) overlaps its own cells (7,2)-(7,3)
    expect(
      canPlaceGridDecorDynamic('seating_bistro', { col: 7, row: 2 }, 0, placed, 0, 0, 'starter_table_west').ok
    ).toBe(true);
    // Without excludeId, moving onto self is rejected
    expect(
      canPlaceGridDecorDynamic('seating_bistro', { col: 7, row: 2 }, 0, placed, 0, 0).ok
    ).toBe(false);
    // Moving left onto 'neighbor' at col 5 is still rejected even with excludeId
    expect(
      canPlaceGridDecorDynamic('seating_bistro', { col: 5, row: 2 }, 0, placed, 0, 0, 'starter_table_west')
    ).toEqual({ ok: false, reason: 'occupied_decor', withKey: toGridKey(5, 2) });
  });

  it('allocates smallest unused non-negative seatIndex skipping indoor lobby index 1 and filling gaps', () => {
    expect(allocateNextSeatIndex([])).toBe(0);
    expect(
      allocateNextSeatIndex([
        { id: 't0', decorId: 'seating_bistro', col: 6, row: 2, rotation: 0, seatIndex: 0 },
      ])
    ).toBe(2);
    expect(
      allocateNextSeatIndex([
        { id: 't0', decorId: 'seating_bistro', col: 6, row: 2, rotation: 0, seatIndex: 0 },
        { id: 't2', decorId: 'seating_bistro', col: 14, row: 2, rotation: 0, seatIndex: 2 },
      ])
    ).toBe(3);
    // Fills gap at 0 before moving past 3
    expect(
      allocateNextSeatIndex([
        { id: 't2', decorId: 'seating_bistro', col: 14, row: 2, rotation: 0, seatIndex: 2 },
        { id: 't3', decorId: 'seating_study_desk', col: 14, row: 6, rotation: 0, seatIndex: 3 },
      ])
    ).toBe(0);
    // Fills gap at 2 while still skipping 1
    expect(
      allocateNextSeatIndex([
        { id: 't0', decorId: 'seating_bistro', col: 6, row: 2, rotation: 0, seatIndex: 0 },
        { id: 't3', decorId: 'seating_study_desk', col: 14, row: 6, rotation: 0, seatIndex: 3 },
      ])
    ).toBe(2);
  });

  it('toPlacedSeatInputs returns [] for non-array input and skips null/non-finite entries without producing NaN', () => {
    expect(toPlacedSeatInputs(null as unknown as PlacedGridDecor[])).toEqual([]);
    expect(toPlacedSeatInputs(undefined as unknown as PlacedGridDecor[])).toEqual([]);
    expect(toPlacedSeatInputs({} as unknown as PlacedGridDecor[])).toEqual([]);

    const mixed = [
      null,
      undefined,
      'bad',
      { id: 'nan_col', decorId: 'seating_bistro', col: Number.NaN, row: 2, rotation: 0, seatIndex: 0 },
      { id: 'inf_row', decorId: 'seating_bistro', col: 6, row: Number.POSITIVE_INFINITY, rotation: 0, seatIndex: 2 },
      { id: 'undef_col', decorId: 'seating_bistro', col: undefined, row: 2, rotation: 0, seatIndex: 3 },
      {
        id: 'valid_west',
        decorId: 'seating_bistro',
        col: 6,
        row: 2,
        rotation: 0,
        rotationDeg: 0,
        seatIndex: 4,
      },
    ] as unknown as PlacedGridDecor[];

    const result = toPlacedSeatInputs(mixed);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('valid_west');
    expect(Number.isFinite(result[0].x)).toBe(true);
    expect(Number.isFinite(result[0].z)).toBe(true);
  });
});
