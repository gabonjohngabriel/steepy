import type {
  AnchorSlot,
  AnchorSlotId,
  DecorItem,
  DecorItemId,
  GridCoord,
  GridRotation,
  PlacedGridDecor,
} from '../types/wellness';
import {
  computeHotelWidthMetrics,
  getCafePlotSpec,
  getDynamicCafeTablePositions,
  getOutdoorTrashPosition,
  getSideStationPositions,
} from './world25d';

export interface DecorFootprint {
  w: number;
  d: number;
}

export interface DecorGridSize {
  cols: number;
  rows: number;
}

export interface DecorCatalogItem extends DecorItem {
  footprint: DecorFootprint;
  gridSize: DecorGridSize;
}

export type GridCellKey = string;

export const TERRACE_GRID_CONFIG = {
  cellSize: 0.8,
  minX: -5.6,
  maxX: 5.6,
  minZ: -0.4,
  maxZ: 5.2,
  cols: 14,
  rows: 7,
} as const;

export interface DynamicTerraceGridConfig {
  cellSize: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cols: number;
  rows: number;
}

export function getTerraceGridConfig(plotTier: number): DynamicTerraceGridConfig {
  const tier = Math.max(
    0,
    Math.floor(Number.isFinite(plotTier) ? plotTier : 0)
  );
  if (tier === 0) {
    return {
      cellSize: TERRACE_GRID_CONFIG.cellSize,
      minX: TERRACE_GRID_CONFIG.minX,
      maxX: TERRACE_GRID_CONFIG.maxX,
      minZ: TERRACE_GRID_CONFIG.minZ,
      maxZ: TERRACE_GRID_CONFIG.maxZ,
      cols: TERRACE_GRID_CONFIG.cols,
      rows: TERRACE_GRID_CONFIG.rows,
    };
  }
  const spec = getCafePlotSpec(tier);
  const cellSize = TERRACE_GRID_CONFIG.cellSize;
  const minX = -spec.halfWidth;
  const maxX = spec.halfWidth;
  const minZ = TERRACE_GRID_CONFIG.minZ;
  const maxZ = spec.maxZ;
  const cols = Math.round((maxX - minX) / cellSize);
  const rows = spec.rows;
  return {
    cellSize,
    minX,
    maxX,
    minZ,
    maxZ,
    cols,
    rows,
  };
}

export function isWithinDynamicTerraceGrid(
  coord: GridCoord,
  plotTier: number
): boolean {
  const cfg = getTerraceGridConfig(plotTier);
  return (
    Number.isInteger(coord.col) &&
    Number.isInteger(coord.row) &&
    coord.col >= 0 &&
    coord.col < cfg.cols &&
    coord.row >= 0 &&
    coord.row < cfg.rows
  );
}

export function gridCellToWorldDynamic(
  col: number,
  row: number,
  plotTier: number,
  gridSize: DecorGridSize = { cols: 1, rows: 1 },
  rotation: GridRotation = 0,
  rotationDeg?: number
): [number, number] {
  const cfg = getTerraceGridConfig(plotTier);
  const { spanCols, spanRows } = getFootprintSpan(gridSize, rotation, rotationDeg);
  const x = cfg.minX + (col + spanCols / 2) * cfg.cellSize;
  const z = cfg.minZ + (row + spanRows / 2) * cfg.cellSize;
  return [Number(x.toFixed(4)), Number(z.toFixed(4))];
}

export function worldToGridCellDynamic(
  x: number,
  z: number,
  plotTier: number
): GridCoord | null {
  const cfg = getTerraceGridConfig(plotTier);
  if (x < cfg.minX || x >= cfg.maxX || z < cfg.minZ || z >= cfg.maxZ) {
    return null;
  }
  const eps = 1e-9;
  const col = Math.floor((x - cfg.minX) / cfg.cellSize + eps);
  const row = Math.floor((z - cfg.minZ) / cfg.cellSize + eps);
  if (col < 0 || col >= cfg.cols || row < 0 || row >= cfg.rows) {
    return null;
  }
  return { col, row };
}

export type GridPlacementCheck =
  | { ok: true; cells: GridCellKey[] }
  | {
      ok: false;
      reason: 'out_of_bounds' | 'blocked_static' | 'occupied_decor' | 'not_grid_item';
      withKey?: GridCellKey;
    };

export function toGridKey(col: number, row: number): GridCellKey {
  return `${col},${row}`;
}

export function parseGridKey(key: GridCellKey): GridCoord {
  const [colStr, rowStr] = key.split(',');
  return {
    col: Number(colStr),
    row: Number(rowStr),
  };
}

export function isWithinTerraceGrid(coord: GridCoord): boolean {
  return (
    Number.isInteger(coord.col) &&
    Number.isInteger(coord.row) &&
    coord.col >= 0 &&
    coord.col < TERRACE_GRID_CONFIG.cols &&
    coord.row >= 0 &&
    coord.row < TERRACE_GRID_CONFIG.rows
  );
}

export function normalizeRotationDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const wrapped = ((deg % 360) + 360) % 360;
  const rounded = Math.round(wrapped * 100) / 100;
  if (rounded >= 360 || rounded === 0) return 0;
  return rounded;
}

export function snapRotationDeg45(deg: number): number {
  return (Math.round(normalizeRotationDeg(deg) / 45) * 45) % 360;
}

export function degToGridRotation(deg: number): GridRotation {
  return (Math.round(normalizeRotationDeg(deg) / 90) % 4) as GridRotation;
}

export function getDecorRotationDeg(
  rotation: GridRotation,
  rotationDeg?: number
): number {
  if (typeof rotationDeg === 'number' && Number.isFinite(rotationDeg)) {
    return normalizeRotationDeg(rotationDeg);
  }
  return (((rotation % 4) + 4) % 4) * 90;
}

export function getDecorRotationRad(
  rotation: GridRotation,
  rotationDeg?: number
): number {
  return (getDecorRotationDeg(rotation, rotationDeg) * Math.PI) / 180;
}

export function getFootprintSpan(
  gridSize: DecorGridSize,
  rotation: GridRotation = 0,
  rotationDeg?: number
): { spanCols: number; spanRows: number } {
  if (gridSize.cols === gridSize.rows) {
    return { spanCols: gridSize.cols, spanRows: gridSize.rows };
  }
  const deg = getDecorRotationDeg(rotation, rotationDeg);
  const octant = Math.round(deg / 45) % 8;
  if (octant % 2 === 1) {
    const maxSpan = Math.max(gridSize.cols, gridSize.rows);
    return { spanCols: maxSpan, spanRows: maxSpan };
  }
  if ((octant / 2) % 2 === 1) {
    return { spanCols: gridSize.rows, spanRows: gridSize.cols };
  }
  return { spanCols: gridSize.cols, spanRows: gridSize.rows };
}

export function getFootprintCells(
  gridSize: DecorGridSize,
  origin: GridCoord,
  rotation: GridRotation = 0,
  rotationDeg?: number
): GridCoord[] {
  const { spanCols, spanRows } = getFootprintSpan(gridSize, rotation, rotationDeg);
  const cells: GridCoord[] = [];
  for (let dr = 0; dr < spanRows; dr += 1) {
    for (let dc = 0; dc < spanCols; dc += 1) {
      cells.push({ col: origin.col + dc, row: origin.row + dr });
    }
  }
  return cells;
}

export function gridCellToWorld(
  col: number,
  row: number,
  gridSize: DecorGridSize = { cols: 1, rows: 1 },
  rotation: GridRotation = 0,
  rotationDeg?: number
): [number, number] {
  const { spanCols, spanRows } = getFootprintSpan(gridSize, rotation, rotationDeg);
  const x = TERRACE_GRID_CONFIG.minX + (col + spanCols / 2) * TERRACE_GRID_CONFIG.cellSize;
  const z = TERRACE_GRID_CONFIG.minZ + (row + spanRows / 2) * TERRACE_GRID_CONFIG.cellSize;
  return [Number(x.toFixed(4)), Number(z.toFixed(4))];
}

export function worldToGridCell(x: number, z: number): GridCoord | null {
  const { cellSize, minX, maxX, minZ, maxZ, cols, rows } = TERRACE_GRID_CONFIG;
  if (x < minX || x >= maxX || z < minZ || z >= maxZ) {
    return null;
  }
  const eps = 1e-9;
  const col = Math.floor((x - minX) / cellSize + eps);
  const row = Math.floor((z - minZ) / cellSize + eps);
  if (col < 0 || col >= cols || row < 0 || row >= rows) {
    return null;
  }
  return { col, row };
}

const STATIC_BLOCKED_RECTS: ReadonlyArray<{
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}> = [
  // West outdoor café table & stool clearance
  { minX: -4.5, maxX: -2.1, minZ: 0.9, maxZ: 2.7 },
  // East outdoor café table & stool clearance
  { minX: 2.1, maxX: 4.5, minZ: 0.9, maxZ: 2.7 },
  // Central grand entryway walkway apron
  { minX: -1.35, maxX: 1.35, minZ: -0.4, maxZ: 5.2 },
  // Edge herb planter (west) & cart (east) footprints
  { minX: TERRACE_GRID_CONFIG.minX, maxX: -4.8, minZ: TERRACE_GRID_CONFIG.minZ, maxZ: 0.6 },
  { minX: 4.8, maxX: TERRACE_GRID_CONFIG.maxX, minZ: TERRACE_GRID_CONFIG.minZ, maxZ: 0.6 },
  // Front-left Breathing Lantern nook clearance
  { minX: -6.4, maxX: -4.8, minZ: 3.1, maxZ: 5.1 },
  // Front-right Notes Table clearance
  { minX: 4.8, maxX: 6.4, minZ: 3.1, maxZ: 5.1 },
];

function buildStaticBlockedCells(): ReadonlySet<GridCellKey> {
  const blocked = new Set<GridCellKey>();
  const { cellSize, minX, minZ, cols, rows } = TERRACE_GRID_CONFIG;
  const eps = 1e-6;

  for (let row = 0; row < rows; row += 1) {
    const cellMinZ = minZ + row * cellSize;
    const cellMaxZ = cellMinZ + cellSize;
    for (let col = 0; col < cols; col += 1) {
      const cellMinX = minX + col * cellSize;
      const cellMaxX = cellMinX + cellSize;

      const overlaps = STATIC_BLOCKED_RECTS.some(
        (rect) =>
          cellMaxX > rect.minX + eps &&
          cellMinX < rect.maxX - eps &&
          cellMaxZ > rect.minZ + eps &&
          cellMinZ < rect.maxZ - eps
      );
      if (overlaps) {
        blocked.add(toGridKey(col, row));
      }
    }
  }
  return blocked;
}

export const STATIC_BLOCKED_CELLS: ReadonlySet<GridCellKey> = buildStaticBlockedCells();

const staticBlockedDynamicCache = new Map<number, ReadonlySet<GridCellKey>>();

export function getStaticBlockedCellsDynamic(
  plotTier: number,
  slotsPerFloor = 4
): ReadonlySet<GridCellKey> {
  const tier = Math.max(
    0,
    Math.floor(Number.isFinite(plotTier) ? plotTier : 0)
  );
  if (tier === 0) {
    return STATIC_BLOCKED_CELLS;
  }
  const slots = Math.max(
    3,
    Math.floor(Number.isFinite(slotsPerFloor) ? slotsPerFloor : 4)
  );
  const cacheKey = tier * 100 + slots;
  const cached = staticBlockedDynamicCache.get(cacheKey);
  if (cached) return cached;

  const cfg = getTerraceGridConfig(tier);
  const spec = getCafePlotSpec(tier);
  const tables = getDynamicCafeTablePositions(tier, slots);
  const side = getSideStationPositions(slots, tier);
  const trash = getOutdoorTrashPosition(slots);
  const rects: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [
    // Central grand entryway walkway apron
    { minX: -1.35, maxX: 1.35, minZ: cfg.minZ, maxZ: cfg.maxZ },
    // Edge herb planter (west) & shifted cat cart (east) footprints
    { minX: cfg.minX, maxX: cfg.minX + 0.8, minZ: cfg.minZ, maxZ: 0.6 },
    { minX: cfg.maxX - 0.8, maxX: cfg.maxX, minZ: cfg.minZ, maxZ: 0.6 },
    {
      minX: side.catCartX - 0.95,
      maxX: side.catCartX + 0.95,
      minZ: side.catCartZ - 0.95,
      maxZ: side.catCartZ + 0.95,
    },
    // Apothecary Vitals & Meds Nook (fixed sunny front-left plaza) clearance
    {
      minX: side.apothecaryX - 0.6,
      maxX: side.apothecaryX + 0.7,
      minZ: side.apothecaryZ - 0.55,
      maxZ: side.apothecaryZ + 0.55,
    },
    // Outdoor trash bin clearance
    {
      minX: trash.x - 0.5,
      maxX: trash.x + 0.5,
      minZ: trash.z - 0.5,
      maxZ: trash.z + 0.5,
    },
    // Front-left Breathing Lantern nook clearance
    { minX: cfg.minX - 0.8, maxX: -spec.halfWidth + 0.8, minZ: cfg.maxZ - 2.1, maxZ: cfg.maxZ },
    // Front-right Notes Table clearance
    { minX: spec.halfWidth - 0.8, maxX: cfg.maxX + 0.8, minZ: cfg.maxZ - 2.1, maxZ: cfg.maxZ },
  ];

  // Add all outdoor café table clearance rectangles
  tables.forEach(([tx, , tz], idx) => {
    if (idx === 1) return; // indoor lobby lounge table is north of terrace grid
    rects.push({
      minX: tx - 0.95,
      maxX: tx + 0.95,
      minZ: tz - 0.85,
      maxZ: tz + 0.85,
    });
  });

  const blocked = new Set<GridCellKey>();
  const eps = 1e-6;
  for (let row = 0; row < cfg.rows; row += 1) {
    const cellMinZ = cfg.minZ + row * cfg.cellSize;
    const cellMaxZ = cellMinZ + cfg.cellSize;
    for (let col = 0; col < cfg.cols; col += 1) {
      const cellMinX = cfg.minX + col * cfg.cellSize;
      const cellMaxX = cellMinX + cfg.cellSize;
      const overlaps = rects.some(
        (rect) =>
          cellMaxX > rect.minX + eps &&
          cellMinX < rect.maxX - eps &&
          cellMaxZ > rect.minZ + eps &&
          cellMinZ < rect.maxZ - eps
      );
      if (overlaps) {
        blocked.add(toGridKey(col, row));
      }
    }
  }
  staticBlockedDynamicCache.set(cacheKey, blocked);
  return blocked;
}

export function canPlaceGridDecorDynamic(
  decorId: DecorItemId,
  origin: GridCoord,
  rotation: GridRotation,
  placedGrid: readonly PlacedGridDecor[],
  plotTier: number,
  rotationDeg?: number
): GridPlacementCheck {
  const item = getDecorById(decorId);
  if (!item) {
    return { ok: false, reason: 'not_grid_item' };
  }

  const cells = getFootprintCells(item.gridSize, origin, rotation, rotationDeg);
  const occupied = getOccupiedGridCells(placedGrid);
  const blocked = getStaticBlockedCellsDynamic(plotTier);
  const keys: GridCellKey[] = [];

  for (const cell of cells) {
    if (!isWithinDynamicTerraceGrid(cell, plotTier)) {
      return { ok: false, reason: 'out_of_bounds' };
    }
  }

  for (const cell of cells) {
    const key = toGridKey(cell.col, cell.row);
    if (blocked.has(key)) {
      return { ok: false, reason: 'blocked_static', withKey: key };
    }
    if (occupied.has(key)) {
      return { ok: false, reason: 'occupied_decor', withKey: key };
    }
    keys.push(key);
  }

  return { ok: true, cells: keys };
}

export function getDynamicAnchorSlots(
  slotsPerFloor: number,
  plotTier: number
): AnchorSlot[] {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const side = getSideStationPositions(slotsPerFloor, plotTier);
  const tables = getDynamicCafeTablePositions(plotTier, slotsPerFloor);

  const slots: AnchorSlot[] = [];

  // Overhead café fascia hanging hooks across the full hotel front archway at y=2.52, z=-1.58
  // Inset cleanly inside archLeftX (lobbyMinX + 0.56) and archRightX (lobbyMaxX - 0.12) pilasters/sconces
  const leftHookX = Number((metrics.lobbyMinX + 1.08).toFixed(2));
  const rightHookX = Number((metrics.lobbyMaxX - 0.64).toFixed(2));
  const span = Math.max(2.0, rightHookX - leftHookX);
  const hookCount = Math.max(4, Math.floor(span / 1.8) + 1);

  for (let i = 0; i < hookCount; i += 1) {
    const t = hookCount === 1 ? 0.5 : i / (hookCount - 1);
    const hx = Number((leftHookX + t * (rightHookX - leftHookX)).toFixed(2));
    const isLeft = i === 0;
    const isRight = i === hookCount - 1;
    slots.push({
      id: isLeft
        ? 'porch_hook_left'
        : isRight
          ? 'porch_hook_right'
          : `fascia_hook_${i}`,
      label: isLeft
        ? 'West Archway Hook'
        : isRight
          ? 'East Archway Hook'
          : `Archway Hook ${i}`,
      category: 'hanging',
      position: [hx, 2.52, -1.58],
      rotationY: 0,
    });
  }

  // Brew bar tabletop corner
  slots.push({
    id: 'counter_corner',
    label: 'Lobby Brew Bar Corner',
    category: 'tabletop',
    position: [-0.15, 1.02, -3.12],
    rotationY: -0.3,
  });

  // Tabletop slots for all dynamic café tables
  tables.forEach(([tx, , tz], idx) => {
    if (idx === 0) {
      slots.push({
        id: 'reading_nook',
        label: 'West Patio Table',
        category: 'tabletop',
        position: [-3.65, 0.78, 1.78],
        rotationY: 0.35,
      });
    } else if (idx === 1) {
      slots.push({
        id: 'lobby_table',
        label: 'Lobby Lounge Table',
        category: 'tabletop',
        position: [Number(tx.toFixed(2)), 0.78, Number(tz.toFixed(2))],
        rotationY: 0,
      });
    } else if (idx === 2) {
      slots.push({
        id: 'table_center',
        label: 'East Patio Table',
        category: 'tabletop',
        position: [3.65, 0.78, 1.78],
        rotationY: 0,
      });
    } else {
      slots.push({
        id: `cafe_table_top_${idx}`,
        label: `Yard Table ${idx + 1}`,
        category: 'tabletop',
        position: [Number(tx.toFixed(2)), 0.78, Number(tz.toFixed(2))],
        rotationY: 0,
      });
    }
  });

  // Ground & arch legacy slots adjusted softly to shifted side stations
  const gardenShiftX = side.herbGardenX + 6.5;
  slots.push(
    {
      id: 'garden_arch',
      label: 'Garden Planter Arch',
      category: 'arch',
      position: [Number((-5.1 + gardenShiftX).toFixed(2)), 0.0, 0.45],
      rotationY: Math.PI / 2,
    },
    {
      id: 'garden_edge_left',
      label: 'North Planter Edge',
      category: 'ground',
      position: [Number((-5.35 + gardenShiftX).toFixed(2)), 0.0, -2.05],
      rotationY: 0.25,
    },
    {
      id: 'garden_edge_right',
      label: 'South Planter Edge',
      category: 'ground',
      position: [Number((-5.35 + gardenShiftX).toFixed(2)), 0.0, -0.25],
      rotationY: -0.2,
    },
    {
      id: 'path_lantern_left',
      label: 'West Terrace Lantern',
      category: 'ground',
      position: [-2.15, 0.0, 0.4],
      rotationY: 0.2,
    },
    {
      id: 'path_lantern_right',
      label: 'East Terrace Lantern',
      category: 'ground',
      position: [2.15, 0.0, 0.4],
      rotationY: -0.2,
    },
    {
      id: 'cottage_sign',
      label: 'Hotel Entryway Sign',
      category: 'ground',
      position: [3.65, 0.0, -1.35],
      rotationY: -0.4,
    },
    {
      id: 'patio_rug',
      label: 'Grand Entryway Mat',
      category: 'ground',
      position: [0.0, 0.02, 0.25],
      rotationY: 0,
    }
  );

  return slots;
}

export type PlaceDecorResult =
  | { ok: true }
  | { ok: false; reason: 'occupied' | 'overlaps'; withAnchorId?: AnchorSlotId };

/**
 * 12 curated, physically grounded 3D anchor slots anchored onto the Steepy Hotel
 * Floor 1 Grand Lobby & Outdoor Garden Patio layout:
 * - Hotel Grand Archway hooks: (-2.67, 2.52, -1.58) and (3.86, 2.52, -1.58)
 * - Indoor Lobby Brew Bar corner: (-0.15, 1.02, -3.12)
 * - Outdoor West & East Patio tables: (-3.65, 0.78, 1.78) and (3.65, 0.78, 1.78)
 * - Herb Planter: (-6.5, 0, -1.2), Cat Cart: (6.5, 0, -1.2)
 */
export const ANCHOR_SLOTS: readonly AnchorSlot[] = [
  {
    id: 'porch_hook_left',
    label: 'West Archway Hook',
    category: 'hanging',
    position: [-2.67, 2.52, -1.58],
    rotationY: 0,
  },
  {
    id: 'porch_hook_right',
    label: 'East Archway Hook',
    category: 'hanging',
    position: [3.86, 2.52, -1.58],
    rotationY: 0,
  },
  {
    id: 'counter_corner',
    label: 'Lobby Brew Bar Corner',
    category: 'tabletop',
    position: [-0.15, 1.02, -3.12],
    rotationY: -0.3,
  },
  {
    id: 'table_center',
    label: 'East Patio Table',
    category: 'tabletop',
    position: [3.65, 0.78, 1.78],
    rotationY: 0,
  },
  {
    id: 'reading_nook',
    label: 'West Patio Table',
    category: 'tabletop',
    position: [-3.65, 0.78, 1.78],
    rotationY: 0.35,
  },
  {
    id: 'garden_arch',
    label: 'Garden Planter Arch',
    category: 'arch',
    position: [-5.1, 0.0, 0.45],
    rotationY: Math.PI / 2,
  },
  {
    id: 'garden_edge_left',
    label: 'North Planter Edge',
    category: 'ground',
    position: [-5.35, 0.0, -2.05],
    rotationY: 0.25,
  },
  {
    id: 'garden_edge_right',
    label: 'South Planter Edge',
    category: 'ground',
    position: [-5.35, 0.0, -0.25],
    rotationY: -0.2,
  },
  {
    id: 'path_lantern_left',
    label: 'West Terrace Lantern',
    category: 'ground',
    position: [-2.15, 0.0, 0.4],
    rotationY: 0.2,
  },
  {
    id: 'path_lantern_right',
    label: 'East Terrace Lantern',
    category: 'ground',
    position: [2.15, 0.0, 0.4],
    rotationY: -0.2,
  },
  {
    id: 'cottage_sign',
    label: 'Hotel Entryway Sign',
    category: 'ground',
    position: [3.65, 0.0, -1.35],
    rotationY: -0.4,
  },
  {
    id: 'patio_rug',
    label: 'Grand Entryway Mat',
    category: 'ground',
    position: [0.0, 0.02, 0.25],
    rotationY: 0,
  },
] as const;

/**
 * 12 hero decor props matching the Blender 5.2 `.glb` models in `public/models/`.
 */
export const DECOR_CATALOG: readonly DecorCatalogItem[] = [
  {
    id: 'parol',
    name: 'Starlight Capiz Lantern',
    description: 'Warm glowing star lantern crafted to hang cleanly from the hotel archway.',
    modelFile: 'decor_parol.glb',
    cost: 15,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    seasonal: 'night',
    emoji: '⭐',
    footprint: { w: 0.7, d: 0.7 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'wind_chime',
    name: 'Bamboo Wind Chime',
    description: 'Soft ceramic and bamboo chimes that sway in the woodland breeze.',
    modelFile: 'decor_wind_chime.glb',
    cost: 20,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    emoji: '🎐',
    footprint: { w: 0.5, d: 0.5 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'teapot',
    name: 'Heirloom Teapot',
    description: 'Hand-thrown stoneware teapot glazed in warm honey cream.',
    modelFile: 'decor_teapot.glb',
    cost: 25,
    category: 'tabletop',
    allowedSlots: ['counter_corner', 'table_center', 'reading_nook'],
    emoji: '🫖',
    footprint: { w: 0.45, d: 0.45 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'book_stack',
    name: 'Cozy Journal Stack',
    description: 'Ribbon-bound herbal notebooks topped with a quiet teacup.',
    modelFile: 'decor_book_stack.glb',
    cost: 20,
    category: 'tabletop',
    allowedSlots: ['reading_nook', 'table_center', 'counter_corner'],
    emoji: '📚',
    footprint: { w: 0.45, d: 0.45 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'cat_plush',
    name: 'Sleepy Cat Figurine',
    description: 'A tiny curled-up ceramic cat keeping watch over the lobby brew bar.',
    modelFile: 'decor_cat_plush.glb',
    cost: 30,
    category: 'tabletop',
    allowedSlots: ['counter_corner', 'table_center', 'reading_nook'],
    emoji: '🐱',
    footprint: { w: 0.4, d: 0.4 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'poinsettia',
    name: 'Evening Crimson Bloom',
    description: 'Velvety crimson blooms nestled in a rustic terracotta pot.',
    modelFile: 'decor_poinsettia.glb',
    cost: 20,
    category: 'ground',
    allowedSlots: [
      'garden_edge_left',
      'garden_edge_right',
      'cottage_sign',
      'path_lantern_left',
      'path_lantern_right',
    ],
    seasonal: 'night',
    emoji: '🌺',
    footprint: { w: 0.65, d: 0.65 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'lantern_post',
    name: 'Terrace Lantern Post',
    description: 'Wrought-iron path lamp casting an amber evening glow.',
    modelFile: 'decor_lantern_post.glb',
    cost: 35,
    category: 'ground',
    allowedSlots: ['path_lantern_left', 'path_lantern_right', 'cottage_sign'],
    emoji: '🏮',
    footprint: { w: 0.65, d: 0.65 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'herb_rack',
    name: 'Drying Herb Rack',
    description: 'Cedar stand hung with fragrant chamomile, sage, and rosemary.',
    modelFile: 'decor_herb_rack.glb',
    cost: 30,
    category: 'ground',
    allowedSlots: ['garden_edge_left', 'garden_edge_right'],
    emoji: '🌿',
    footprint: { w: 1.0, d: 0.8 },
    gridSize: { cols: 2, rows: 1 },
  },
  {
    id: 'flower_box',
    name: 'Lavender Planter Box',
    description: 'Overflowing wooden window box filled with calming purple lavender.',
    modelFile: 'decor_flower_box.glb',
    cost: 25,
    category: 'ground',
    allowedSlots: ['garden_edge_left', 'garden_edge_right', 'cottage_sign'],
    emoji: '🪻',
    footprint: { w: 1.0, d: 0.75 },
    gridSize: { cols: 2, rows: 1 },
  },
  {
    id: 'rug',
    name: 'Woven Welcome Rug',
    description: 'Hand-braided circular rug welcoming guests into Steepy Hotel.',
    modelFile: 'decor_rug.glb',
    cost: 35,
    category: 'ground',
    allowedSlots: ['patio_rug'],
    emoji: '🧶',
    footprint: { w: 2.0, d: 1.4 },
    gridSize: { cols: 2, rows: 2 },
  },
  {
    id: 'tea_sign',
    name: 'Chalkboard Menu Sign',
    description: 'Hand-lettered wooden A-frame showcasing today’s herbal steep.',
    modelFile: 'decor_tea_sign.glb',
    cost: 25,
    category: 'ground',
    allowedSlots: ['cottage_sign', 'path_lantern_right', 'path_lantern_left'],
    emoji: '🪧',
    footprint: { w: 0.75, d: 0.6 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'fairy_arch',
    name: 'Twinkling Fairy Arch',
    description: 'Curved timber garden archway strung with warm firefly lights.',
    modelFile: 'decor_fairy_arch.glb',
    cost: 50,
    category: 'arch',
    allowedSlots: ['garden_arch'],
    emoji: '✨',
    footprint: { w: 1.4, d: 0.9 },
    gridSize: { cols: 2, rows: 2 },
  },
  // 10 New Cozy Expansion Decor Items (total: 22)
  {
    id: 'string_lights',
    name: 'Café String Lights',
    description: 'Warm amber fairy bulbs draped cleanly across the front archway.',
    modelFile: 'decor_string_lights.glb',
    cost: 22,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    seasonal: 'night',
    emoji: '💡',
    footprint: { w: 0.9, d: 0.4 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'hanging_fern',
    name: 'Hanging Boston Fern',
    description: 'Lush woven basket trailing soft emerald fronds beneath the eaves.',
    modelFile: 'decor_hanging_fern.glb',
    cost: 24,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    emoji: '🪴',
    footprint: { w: 0.55, d: 0.55 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'sky_lantern',
    name: 'Paper Sky Lantern',
    description: 'Rounded golden paper lantern casting gentle glow over late-night tea.',
    modelFile: 'decor_sky_lantern.glb',
    cost: 28,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    seasonal: 'night',
    emoji: '🏮',
    footprint: { w: 0.6, d: 0.6 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'wisteria_garland',
    name: 'Wisteria Garland',
    description: 'Cascading lilac blossoms woven along twine for a dreamy café fascia.',
    modelFile: 'decor_wisteria_garland.glb',
    cost: 34,
    category: 'hanging',
    allowedSlots: ['porch_hook_left', 'porch_hook_right'],
    emoji: '💜',
    footprint: { w: 0.85, d: 0.45 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'matcha_set',
    name: 'Ceremonial Matcha Set',
    description: 'Speckled ceramic bowl, bamboo whisk, and wooden tray ready to pour.',
    modelFile: 'decor_matcha_set.glb',
    cost: 26,
    category: 'tabletop',
    allowedSlots: ['counter_corner', 'table_center', 'reading_nook'],
    emoji: '🍵',
    footprint: { w: 0.45, d: 0.45 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'candle_trio',
    name: 'Beeswax Candle Trio',
    description: 'Three stepped honey-scented candles flickering warmly on a brass dish.',
    modelFile: 'decor_candle_trio.glb',
    cost: 18,
    category: 'tabletop',
    allowedSlots: ['counter_corner', 'table_center', 'reading_nook'],
    seasonal: 'night',
    emoji: '🕯️',
    footprint: { w: 0.4, d: 0.4 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'koi_fountain',
    name: 'Stone Koi Fountain',
    description: 'Peaceful carved basin with gentle rippling water and lotus petals.',
    modelFile: 'decor_koi_fountain.glb',
    cost: 65,
    category: 'ground',
    allowedSlots: ['path_lantern_left', 'path_lantern_right', 'patio_rug'],
    emoji: '⛲',
    footprint: { w: 1.5, d: 1.5 },
    gridSize: { cols: 2, rows: 2 },
  },
  {
    id: 'cafe_bench',
    name: 'Cedar Garden Bench',
    description: 'Slatted wooden waiting bench dressed with a soft cream seat cushion.',
    modelFile: 'decor_cafe_bench.glb',
    cost: 38,
    category: 'ground',
    allowedSlots: ['garden_edge_left', 'garden_edge_right', 'cottage_sign'],
    emoji: '🪑',
    footprint: { w: 1.4, d: 0.7 },
    gridSize: { cols: 2, rows: 1 },
  },
  {
    id: 'bonsai_pine',
    name: 'Sculpted Bonsai Pine',
    description: 'Tranquil miniature pine potted in glazed river-stone ceramic.',
    modelFile: 'decor_bonsai_pine.glb',
    cost: 42,
    category: 'ground',
    allowedSlots: ['garden_edge_left', 'garden_edge_right', 'path_lantern_left', 'path_lantern_right', 'cottage_sign'],
    emoji: '🌲',
    footprint: { w: 0.75, d: 0.75 },
    gridSize: { cols: 1, rows: 1 },
  },
  {
    id: 'moon_pergola',
    name: 'Moonbeam Timber Pergola',
    description: 'Graceful latticed arbor ideal for framing your expanded garden café.',
    modelFile: 'decor_moon_pergola.glb',
    cost: 80,
    category: 'arch',
    allowedSlots: ['garden_arch'],
    emoji: '🌙',
    footprint: { w: 1.8, d: 1.2 },
    gridSize: { cols: 2, rows: 2 },
  },
] as const;

export function getDecorById(id: DecorItemId | string): DecorCatalogItem | undefined {
  return DECOR_CATALOG.find((item) => item.id === id);
}

export function getAnchorById(id: AnchorSlotId | string): AnchorSlot | undefined {
  return ANCHOR_SLOTS.find((slot) => slot.id === id);
}

export function isDecorAllowedAtAnchor(
  decorId: DecorItemId,
  anchorId: AnchorSlotId
): boolean {
  const item = getDecorById(decorId);
  if (!item) return false;
  if (item.allowedSlots.includes(anchorId)) return true;
  if (
    item.category === 'hanging' &&
    (anchorId.startsWith('fascia_hook_') ||
      anchorId === 'porch_hook_left' ||
      anchorId === 'porch_hook_right')
  ) {
    return true;
  }
  if (
    item.category === 'tabletop' &&
    (anchorId === 'lobby_table' || anchorId.startsWith('cafe_table_top_'))
  ) {
    return true;
  }
  return false;
}

export function getValidAnchorsForDecor(decorId: DecorItemId): AnchorSlot[] {
  const item = getDecorById(decorId);
  if (!item) return [];
  return ANCHOR_SLOTS.filter((slot) => item.allowedSlots.includes(slot.id));
}

export function canPlaceDecor(
  decorId: DecorItemId,
  anchorId: AnchorSlotId,
  placed: Partial<Record<AnchorSlotId, DecorItemId | null>>
): PlaceDecorResult {
  if (placed[anchorId]) {
    return { ok: false, reason: 'occupied' };
  }

  const item = getDecorById(decorId);
  const targetAnchor = getAnchorById(anchorId);
  if (!item || !targetAnchor) {
    return { ok: false, reason: 'occupied' };
  }

  const [tx, ty, tz] = targetAnchor.position;

  for (const [otherIdRaw, otherDecorId] of Object.entries(placed)) {
    if (!otherDecorId) continue;
    const otherAnchorId = otherIdRaw as AnchorSlotId;
    if (otherAnchorId === anchorId) continue;

    const otherAnchor = getAnchorById(otherAnchorId);
    const otherItem = getDecorById(otherDecorId);
    if (!otherAnchor || !otherItem) continue;

    const [ox, oy, oz] = otherAnchor.position;
    // Ignore items on clearly separated vertical layers (e.g. hanging archway hooks vs ground)
    if (Math.abs(ty - oy) >= 1.5) continue;

    const overlapX =
      Math.abs(tx - ox) < (item.footprint.w + otherItem.footprint.w) / 2;
    const overlapZ =
      Math.abs(tz - oz) < (item.footprint.d + otherItem.footprint.d) / 2;

    if (overlapX && overlapZ) {
      return { ok: false, reason: 'overlaps', withAnchorId: otherAnchorId };
    }
  }

  return { ok: true };
}

export function getOccupiedGridCells(
  placed: readonly PlacedGridDecor[],
  excludeId?: string
): Set<GridCellKey> {
  const occupied = new Set<GridCellKey>();
  for (const entry of placed) {
    if (excludeId && entry.id === excludeId) continue;
    const item = getDecorById(entry.decorId);
    if (!item) continue;
    const cells = getFootprintCells(
      item.gridSize,
      { col: entry.col, row: entry.row },
      entry.rotation,
      entry.rotationDeg
    );
    for (const cell of cells) {
      occupied.add(toGridKey(cell.col, cell.row));
    }
  }
  return occupied;
}

export function validateGridPlacement(
  decorId: DecorItemId,
  origin: GridCoord,
  rotation: GridRotation,
  placed: readonly PlacedGridDecor[],
  excludeId?: string,
  rotationDeg?: number
): GridPlacementCheck {
  const item = getDecorById(decorId);
  if (!item) {
    return { ok: false, reason: 'not_grid_item' };
  }

  const cells = getFootprintCells(item.gridSize, origin, rotation, rotationDeg);
  const occupied = getOccupiedGridCells(placed, excludeId);
  const keys: GridCellKey[] = [];

  for (const cell of cells) {
    if (!isWithinTerraceGrid(cell)) {
      return { ok: false, reason: 'out_of_bounds' };
    }
  }

  for (const cell of cells) {
    const key = toGridKey(cell.col, cell.row);
    if (STATIC_BLOCKED_CELLS.has(key)) {
      return { ok: false, reason: 'blocked_static', withKey: key };
    }
    if (occupied.has(key)) {
      return { ok: false, reason: 'occupied_decor', withKey: key };
    }
    keys.push(key);
  }

  return { ok: true, cells: keys };
}

export function migrateAllLegacyDecorToGrid(
  placedDecor: Partial<Record<AnchorSlotId, DecorItemId | null>>,
  existingGridDecor: readonly PlacedGridDecor[] = []
): PlacedGridDecor[] {
  const migrated: PlacedGridDecor[] = existingGridDecor.map((entry) => ({
    ...entry,
  }));
  const existingDecorIds = new Set<DecorItemId>(
    existingGridDecor.map((entry) => entry.decorId)
  );
  const existingIds = new Set<string>(existingGridDecor.map((entry) => entry.id));
  const { cols, rows } = TERRACE_GRID_CONFIG;

  for (const anchor of ANCHOR_SLOTS) {
    const decorId = placedDecor[anchor.id];
    if (!decorId) continue;
    if (existingDecorIds.has(decorId)) continue;
    const legacyId = `legacy_${anchor.id}`;
    if (existingIds.has(legacyId)) continue;
    const item = getDecorById(decorId);
    if (!item) continue;

    const [tx, , tz] = anchor.position;
    let bestCol = -1;
    let bestRow = -1;
    let bestRotation: GridRotation = 0;
    let bestDistSq = Infinity;

    for (const rotation of [0, 1] as const) {
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const check = validateGridPlacement(decorId, { col, row }, rotation, migrated);
          if (!check.ok) continue;

          const [wx, wz] = gridCellToWorld(col, row, item.gridSize, rotation);
          const dx = wx - tx;
          const dz = wz - tz;
          const distSq = dx * dx + dz * dz;

          if (distSq < bestDistSq - 1e-9) {
            bestCol = col;
            bestRow = row;
            bestRotation = rotation;
            bestDistSq = distSq;
          }
        }
      }
      if (bestCol >= 0) break;
    }

    if (bestCol >= 0) {
      migrated.push({
        id: legacyId,
        decorId,
        col: bestCol,
        row: bestRow,
        rotation: bestRotation,
      });
      existingDecorIds.add(decorId);
      existingIds.add(legacyId);
    }
  }

  return migrated;
}

export function migrateLegacyGroundDecor(
  placedDecor: Partial<Record<AnchorSlotId, DecorItemId | null>>
): PlacedGridDecor[] {
  return migrateAllLegacyDecorToGrid(placedDecor);
}
