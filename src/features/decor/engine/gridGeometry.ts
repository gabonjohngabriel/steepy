import type { DecorItem, GridCoord, GridRotation } from '../types/decor.types';
import { getCafePlotSpec } from '@/features/world3d/engine';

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
