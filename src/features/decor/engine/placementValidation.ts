import type { AnchorSlotId, DecorItemId, GridCoord, GridRotation, PlacedGridDecor } from '../types/decor.types';
import {
  TERRACE_GRID_CONFIG,
  getFootprintCells,
  gridCellToWorld,
  isWithinDynamicTerraceGrid,
  isWithinTerraceGrid,
  toGridKey,
  type GridCellKey,
  type GridPlacementCheck,
} from './gridGeometry';
import { ANCHOR_SLOTS, getStaticBlockedCellsDynamic, STATIC_BLOCKED_CELLS, type PlaceDecorResult } from './anchorSlots';
import { getAnchorById, getDecorById } from './catalogData';

export function canPlaceGridDecorDynamic(
  decorId: DecorItemId,
  origin: GridCoord,
  rotation: GridRotation,
  placedGrid: readonly PlacedGridDecor[],
  plotTier: number,
  rotationDeg?: number,
  excludeId?: string
): GridPlacementCheck {
  const item = getDecorById(decorId);
  if (!item) {
    return { ok: false, reason: 'not_grid_item' };
  }

  const cells = getFootprintCells(item.gridSize, origin, rotation, rotationDeg);
  const occupied = getOccupiedGridCells(placedGrid, excludeId);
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

