import type { AnchorSlot, AnchorSlotId } from '../types/decor.types';
import { computeHotelWidthMetrics, getCafePlotSpec, getDynamicCafeTablePositions, getOutdoorTrashPosition, getSideStationPositions } from '@/features/world3d/engine';
import { TERRACE_GRID_CONFIG, getTerraceGridConfig, toGridKey, type GridCellKey } from './gridGeometry';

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

