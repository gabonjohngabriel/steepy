import type {
  PlacedGridDecor,
  SeatingDecorItemId,
  SeatingSpec,
  TableFinishId,
  TableFinishPreset,
} from '../types/decor.types';
import {
  getDecorRotationDeg,
  gridCellToWorld,
  type DecorCatalogItem,
} from './gridGeometry';

export const MAX_CUSTOMER_SEATS = 16;
export const INDOOR_LOBBY_SEAT_INDEX = 1;
export const DEFAULT_TABLE_FINISH_ID: TableFinishId = 'honey_oak';

export const TABLE_FINISH_PRESETS: readonly TableFinishPreset[] = [
  {
    id: 'honey_oak',
    name: 'Honey Oak',
    woodHex: '#9C6238',
    woodDarkHex: '#6B4226',
    accentHex: '#FBF3DF',
  },
  {
    id: 'matcha_cedar',
    name: 'Matcha Cedar',
    woodHex: '#A67249',
    woodDarkHex: '#6E462A',
    accentHex: '#78A87A',
  },
  {
    id: 'sakura_birch',
    name: 'Sakura Birch',
    woodHex: '#D6B48E',
    woodDarkHex: '#9C7756',
    accentHex: '#E6A4B4',
  },
  {
    id: 'walnut_amber',
    name: 'Walnut Amber',
    woodHex: '#5E3D2B',
    woodDarkHex: '#3E271B',
    accentHex: '#F2C14E',
  },
  {
    id: 'lavender_pine',
    name: 'Lavender Pine',
    woodHex: '#C29B72',
    woodDarkHex: '#876647',
    accentHex: '#B594D6',
  },
  {
    id: 'espresso_terracotta',
    name: 'Espresso Clay',
    woodHex: '#4E3426',
    woodDarkHex: '#332016',
    accentHex: '#D47452',
  },
] as const;

export function getTableFinishPreset(id?: TableFinishId | string | null): TableFinishPreset {
  if (id) {
    const found = TABLE_FINISH_PRESETS.find((preset) => preset.id === id);
    if (found) return found;
  }
  return TABLE_FINISH_PRESETS[0];
}

export const SEATING_CATALOG: readonly DecorCatalogItem[] = [
  {
    id: 'seating_bistro',
    name: 'Cozy Bistro Table',
    description: 'Compact wooden café table paired with a warm tufted seat.',
    modelFile: '',
    cost: 45,
    category: 'seating',
    allowedSlots: [],
    emoji: '🪑',
    footprint: { w: 1.4, d: 1.4 },
    gridSize: { cols: 2, rows: 2 },
  },
  {
    id: 'seating_study_desk',
    name: "Scholar's Study Desk",
    description: 'Quiet reading desk suited for journals, warm mugs, and long stays.',
    modelFile: '',
    cost: 60,
    category: 'seating',
    allowedSlots: [],
    emoji: '📚',
    footprint: { w: 1.4, d: 1.4 },
    gridSize: { cols: 2, rows: 2 },
  },
  {
    id: 'seating_lounge_table',
    name: 'Tea Lounge Low Table',
    description: 'Low-slung timber table made for slow herbal pours and floor cushions.',
    modelFile: '',
    cost: 70,
    category: 'seating',
    allowedSlots: [],
    emoji: '🍵',
    footprint: { w: 1.4, d: 1.4 },
    gridSize: { cols: 2, rows: 2 },
  },
  {
    id: 'seating_garden_picnic',
    name: 'Garden Booth Table',
    description: 'Inviting slatted outdoor booth built for breezy terrace afternoons.',
    modelFile: '',
    cost: 80,
    category: 'seating',
    allowedSlots: [],
    emoji: '🌿',
    footprint: { w: 1.4, d: 1.4 },
    gridSize: { cols: 2, rows: 2 },
  },
] as const;

export const SEATING_SPECS: Record<SeatingDecorItemId, SeatingSpec> = {
  seating_bistro: {
    tabletopY: 0.76,
    seatOffsetLocal: [0, 0.82],
    cupOffsetLocal: [0, 0.26],
    approachOffsetLocal: [0, -1.35],
    obstacleHalfSize: [0.68, 0.56],
  },
  seating_study_desk: {
    tabletopY: 0.78,
    seatOffsetLocal: [0, 0.82],
    cupOffsetLocal: [0, 0.24],
    approachOffsetLocal: [0, -1.35],
    obstacleHalfSize: [0.72, 0.54],
  },
  seating_lounge_table: {
    tabletopY: 0.62,
    seatOffsetLocal: [0, 0.82],
    cupOffsetLocal: [0, 0.26],
    approachOffsetLocal: [0, -1.35],
    obstacleHalfSize: [0.68, 0.68],
  },
  seating_garden_picnic: {
    tabletopY: 0.76,
    seatOffsetLocal: [0, 0.82],
    cupOffsetLocal: [0, 0.26],
    approachOffsetLocal: [0, -1.35],
    obstacleHalfSize: [0.76, 0.62],
  },
};

export function isSeatingDecorId(id: string): id is SeatingDecorItemId {
  return Object.prototype.hasOwnProperty.call(SEATING_SPECS, id);
}

export function getSeatingSpec(id: string): SeatingSpec | undefined {
  return isSeatingDecorId(id) ? SEATING_SPECS[id] : undefined;
}

export function getPlacedSeatingEntries(
  placedGridDecor: readonly PlacedGridDecor[]
): PlacedGridDecor[] {
  return placedGridDecor.filter((entry) => isSeatingDecorId(entry.decorId));
}

function isValidOutdoorSeatIndex(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value !== INDOOR_LOBBY_SEAT_INDEX
  );
}

export function allocateNextSeatIndex(
  placedGridDecor: readonly PlacedGridDecor[]
): number {
  const used = new Set<number>();
  for (const entry of getPlacedSeatingEntries(placedGridDecor)) {
    if (isValidOutdoorSeatIndex(entry.seatIndex)) {
      used.add(entry.seatIndex);
    }
  }
  let candidate = 0;
  while (candidate === INDOOR_LOBBY_SEAT_INDEX || used.has(candidate)) {
    candidate += 1;
  }
  return candidate;
}

export function createStarterOutdoorTables(): PlacedGridDecor[] {
  return [
    {
      id: 'starter_table_west',
      decorId: 'seating_bistro',
      col: 6,
      row: 2,
      rotation: 0,
      rotationDeg: 0,
      finishId: DEFAULT_TABLE_FINISH_ID,
      seatIndex: 0,
    },
    {
      id: 'starter_table_east',
      decorId: 'seating_bistro',
      col: 14,
      row: 2,
      rotation: 0,
      rotationDeg: 0,
      finishId: DEFAULT_TABLE_FINISH_ID,
      seatIndex: 2,
    },
  ];
}

export function countOwnedSeatingTotal(
  ownedSeatingCounts: Partial<Record<string, number>>
): number {
  let total = 0;
  for (const [id, count] of Object.entries(ownedSeatingCounts)) {
    if (!isSeatingDecorId(id)) continue;
    if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
      total += Math.floor(count);
    }
  }
  return total;
}

export function getActiveSeatIndices(
  placedGridDecor: readonly PlacedGridDecor[]
): number[] {
  const indices: number[] = [INDOOR_LOBBY_SEAT_INDEX];
  const seen = new Set<number>([INDOOR_LOBBY_SEAT_INDEX]);
  for (const entry of getPlacedSeatingEntries(placedGridDecor)) {
    if (isValidOutdoorSeatIndex(entry.seatIndex) && !seen.has(entry.seatIndex)) {
      seen.add(entry.seatIndex);
      indices.push(entry.seatIndex);
    }
  }
  return indices;
}

export interface DecorPlacedSeatInput {
  id: string;
  seatIndex: number;
  x: number;
  z: number;
  rotationDeg: number;
  tabletopY: number;
  seatOffsetLocal?: [number, number];
  cupOffsetLocal?: [number, number];
  approachOffsetLocal?: [number, number];
  obstacleHalfSize?: [number, number];
}

export function toPlacedSeatInputs(
  placedGridDecor: readonly PlacedGridDecor[]
): DecorPlacedSeatInput[] {
  if (!Array.isArray(placedGridDecor)) return [];
  const entries = getPlacedSeatingEntries(
    placedGridDecor.filter(
      (entry): entry is PlacedGridDecor =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        Number.isFinite(entry.col) &&
        Number.isFinite(entry.row)
    )
  );
  const used = new Set<number>();
  for (const entry of entries) {
    if (isValidOutdoorSeatIndex(entry.seatIndex)) {
      used.add(entry.seatIndex);
    }
  }

  const results: DecorPlacedSeatInput[] = [];
  for (const entry of entries) {
    const spec = getSeatingSpec(entry.decorId);
    if (!spec) continue;
    const item = SEATING_CATALOG.find((c) => c.id === entry.decorId);
    const gridSize = item ? item.gridSize : { cols: 2, rows: 2 };
    const [x, z] = gridCellToWorld(
      entry.col,
      entry.row,
      gridSize,
      entry.rotation,
      entry.rotationDeg
    );
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const rotationDeg = getDecorRotationDeg(entry.rotation, entry.rotationDeg);

    let seatIndex: number;
    if (isValidOutdoorSeatIndex(entry.seatIndex)) {
      seatIndex = entry.seatIndex;
    } else {
      let candidate = 0;
      while (candidate === INDOOR_LOBBY_SEAT_INDEX || used.has(candidate)) {
        candidate += 1;
      }
      used.add(candidate);
      seatIndex = candidate;
    }

    results.push({
      id: entry.id,
      seatIndex,
      x,
      z,
      rotationDeg,
      tabletopY: spec.tabletopY,
      seatOffsetLocal: [...spec.seatOffsetLocal] as [number, number],
      cupOffsetLocal: [...spec.cupOffsetLocal] as [number, number],
      approachOffsetLocal: [...spec.approachOffsetLocal] as [number, number],
      obstacleHalfSize: [...spec.obstacleHalfSize] as [number, number],
    });
  }
  return results;
}
