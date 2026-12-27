import type { StateStorage } from 'zustand/middleware';
import type { VisitorId, DayCycleMode, LightingMode } from '@/shared/types';
import type {
  CareAlertState,
  ClinicalVitalLog,
  CycleCheckIn,
  HealthTrackerId,
  MedicationLog,
} from '@/features/clinical/types';
import { DEFAULT_ENABLED_HEALTH_TRACKERS } from '@/features/clinical/engine';
import type { CheckInSlot, DailyCheckIn, TaskOrder } from '@/features/wellness/types';
import type { NoteQuizQuestion } from '@/features/study/types';
import { sanitizeQuizQuestion } from '@/features/study/engine';
import {
  buildShiftSummary,
  computeCafeLevel,
  createInitialCafeFlowState,
  getUnlockedRecipesForLevel,
  type CafeFlowState,
} from '@/features/cafe/engine';
import {
  DEFAULT_TABLE_FINISH_ID,
  INDOOR_LOBBY_SEAT_INDEX,
  TABLE_FINISH_PRESETS,
  isSeatingDecorId,
} from '@/features/decor/engine';
import type {
  PlacedGridDecor,
  SeatingDecorItemId,
  TableFinishId,
} from '@/features/decor/types';
import type { SteepStoreState } from './types';
import {
  DEFAULT_MUSIC_VOLUME,
  normalizeMusicVolume,
} from '@/shared/utils/music';
import {
  DEFAULT_AMBIENCE_VOLUME,
  DEFAULT_SFX_VOLUME,
  clampVolume01,
} from '@/shared/utils/sound';

export {
  DEFAULT_MUSIC_VOLUME,
  normalizeMusicVolume,
  DEFAULT_SFX_VOLUME,
  DEFAULT_AMBIENCE_VOLUME,
};

export function normalizeSfxVolume(value: unknown): number {
  return typeof value === 'number'
    ? clampVolume01(value, DEFAULT_SFX_VOLUME)
    : DEFAULT_SFX_VOLUME;
}

export function normalizeAmbienceVolume(value: unknown): number {
  return typeof value === 'number'
    ? clampVolume01(value, DEFAULT_AMBIENCE_VOLUME)
    : DEFAULT_AMBIENCE_VOLUME;
}

export const STEEP_STORAGE_KEY = 'steep_and_pause_v6';
export const LEGACY_V5_STORAGE_KEY = 'steep_and_pause_v5';
export const LEGACY_V4_STORAGE_KEY = 'steep_and_pause_v4';
export const LEGACY_V3_STORAGE_KEY = 'steep_and_pause_v3';
export const LEGACY_V2_STORAGE_KEY = 'steep_and_pause_v2';
export const STORE_VERSION = 10;

export const STARTING_BEANS = 40;
export const MIN_SIP_MINUTES = 10;
export const MAX_SIP_MINUTES = 25;
export const CHECKIN_DAILY_REWARD = 20;
export const BREATHING_REWARD_BEANS = 10;
export const GRATITUDE_REWARD_BEANS = 8;
export const NOTE_READ_BEANS = 5;
export const NOTE_READ_CALM_BOOST = 6;

const memoryFallback = new Map<string, string>();
export function readRaw(name: string): string | null {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.localStorage?.getItem === 'function'
    ) {
      return window.localStorage.getItem(name);
    }
  } catch {
    // fallback below
  }
  return memoryFallback.get(name) ?? null;
}

export const safeStorage: StateStorage = {
  // v6 falls back to untouched v5/v4/v3/v2 payloads once; `migrate` upgrades them.
  getItem: (name) =>
    readRaw(name) ??
    (name === STEEP_STORAGE_KEY
      ? readRaw(LEGACY_V5_STORAGE_KEY) ??
        readRaw(LEGACY_V4_STORAGE_KEY) ??
        readRaw(LEGACY_V3_STORAGE_KEY) ??
        readRaw(LEGACY_V2_STORAGE_KEY)
      : null),
  setItem: (name, value) => {
    try {
      if (
        typeof window !== 'undefined' &&
        typeof window.localStorage?.setItem === 'function'
      ) {
        window.localStorage.setItem(name, value);
        return;
      }
    } catch {
      // fallback below
    }
    memoryFallback.set(name, value);
  },
  removeItem: (name) => {
    try {
      if (
        typeof window !== 'undefined' &&
        typeof window.localStorage?.removeItem === 'function'
      ) {
        window.localStorage.removeItem(name);
        return;
      }
    } catch {
      // fallback below
    }
    memoryFallback.delete(name);
  },
};

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDefaultCheckInSlot(date: Date = new Date()): CheckInSlot {
  return date.getHours() < 15 ? 'am' : 'pm';
}

export function getActiveLoggedDaysCount(
  checkIns: readonly DailyCheckIn[]
): number {
  const uniqueDays = new Set(checkIns.map((c) => c.dateKey));
  return uniqueDays.size;
}

export function getActiveHealthDaysCount(
  checkIns: readonly DailyCheckIn[],
  clinicalVitals: readonly ClinicalVitalLog[],
  medicationLogs: readonly MedicationLog[],
  cycleCheckIns: readonly CycleCheckIn[] = []
): number {
  const uniqueDays = new Set<string>();
  for (const c of checkIns) {
    if (c.dateKey) uniqueDays.add(c.dateKey);
  }
  for (const v of clinicalVitals) {
    if (v.dateKey) uniqueDays.add(v.dateKey);
  }
  for (const m of medicationLogs) {
    if (m.taken && m.dateKey) uniqueDays.add(m.dateKey);
  }
  for (const cy of cycleCheckIns) {
    if (cy.dateKey) uniqueDays.add(cy.dateKey);
  }
  return uniqueDays.size;
}

export function sanitizeEnabledHealthTrackers(raw: unknown): HealthTrackerId[] {
  if (!Array.isArray(raw)) return [...DEFAULT_ENABLED_HEALTH_TRACKERS];
  const valid = new Set<string>(DEFAULT_ENABLED_HEALTH_TRACKERS);
  const filtered = Array.from(
    new Set(
      raw.filter(
        (id): id is HealthTrackerId => typeof id === 'string' && valid.has(id)
      )
    )
  );
  return filtered.length > 0 ? filtered : [...DEFAULT_ENABLED_HEALTH_TRACKERS];
}

export function sanitizeCareAlert(raw: unknown): CareAlertState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<CareAlertState>;
  if (
    typeof candidate.id === 'string' &&
    (candidate.severity === 'urgent' || candidate.severity === 'attention') &&
    (candidate.metric === 'bp_high' ||
      candidate.metric === 'bp_low' ||
      candidate.metric === 'glucose_low' ||
      candidate.metric === 'glucose_high') &&
    typeof candidate.readingLabel === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.calmSummary === 'string' &&
    Array.isArray(candidate.nextSteps) &&
    typeof candidate.citationPmid === 'string' &&
    typeof candidate.triggeredAt === 'string'
  ) {
    return candidate as CareAlertState;
  }
  return null;
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const DEFAULT_HEARTS: Record<VisitorId, number> = {
  hedgehog: 0,
  fox: 0,
  rabbit: 0,
  bear: 0,
  capybara: 0,
  calico_cat: 0,
  shiba: 0,
  tarsier: 0,
};

export function mergeVisitorHearts(raw: unknown): Record<VisitorId, number> {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    hedgehog: Number(src.hedgehog) || 0,
    fox: Number(src.fox) || 0,
    rabbit: Number(src.rabbit) || 0,
    bear: Number(src.bear) || 0,
    capybara: Number(src.capybara) || 0,
    calico_cat: Number(src.calico_cat) || 0,
    shiba: Number(src.shiba) || 0,
    tarsier: Number(src.tarsier) || 0,
  };
}

export function normalizeLightingMode(raw: unknown): LightingMode {
  if (raw === 'night' || raw === 'pasko') return 'night';
  return 'daylight';
}

export function normalizeDayCycleMode(raw: unknown): DayCycleMode {
  return raw === 'realtime' ? 'realtime' : 'auto';
}

export function sanitizeModuleQuestionsMap(
  raw: unknown
): Record<string, NoteQuizQuestion[]> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, NoteQuizQuestion[]> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    const cleaned = value
      .map((item) =>
        item && typeof item === 'object'
          ? sanitizeQuizQuestion(item as NoteQuizQuestion)
          : null
      )
      .filter((q): q is NoteQuizQuestion => q !== null);
    result[key] = cleaned;
  }
  return result;
}

const VALID_TABLE_FINISH_IDS = new Set<string>(
  TABLE_FINISH_PRESETS.map((p) => p.id)
);

export function sanitizeOwnedSeatingCounts(
  raw: unknown,
  fallback: Partial<Record<SeatingDecorItemId, number>> = {}
): Partial<Record<SeatingDecorItemId, number>> {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const result: Partial<Record<SeatingDecorItemId, number>> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isSeatingDecorId(key)) continue;
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
      result[key] = Math.floor(value);
    }
  }
  return result;
}

export function sanitizePlacedSeatingEntries(
  entries: readonly PlacedGridDecor[]
): PlacedGridDecor[] {
  const usedSeatIndices = new Set<number>([INDOOR_LOBBY_SEAT_INDEX]);
  const sanitized: PlacedGridDecor[] = [];

  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    if (
      typeof entry.decorId !== 'string' ||
      !Number.isFinite(entry.col) ||
      !Number.isFinite(entry.row)
    ) {
      continue;
    }

    const baseEntry: PlacedGridDecor =
      entry.rotationDeg !== undefined && !Number.isFinite(entry.rotationDeg)
        ? (() => {
            const copy = { ...entry };
            delete copy.rotationDeg;
            return copy;
          })()
        : entry;

    if (!isSeatingDecorId(baseEntry.decorId)) {
      sanitized.push(baseEntry);
      continue;
    }

    let seatIndex: number;
    if (
      typeof baseEntry.seatIndex === 'number' &&
      Number.isInteger(baseEntry.seatIndex) &&
      baseEntry.seatIndex >= 0 &&
      baseEntry.seatIndex !== INDOOR_LOBBY_SEAT_INDEX &&
      !usedSeatIndices.has(baseEntry.seatIndex)
    ) {
      seatIndex = baseEntry.seatIndex;
    } else {
      let candidate = 0;
      while (
        candidate === INDOOR_LOBBY_SEAT_INDEX ||
        usedSeatIndices.has(candidate)
      ) {
        candidate += 1;
      }
      seatIndex = candidate;
    }
    usedSeatIndices.add(seatIndex);

    const finishId: TableFinishId =
      baseEntry.finishId && VALID_TABLE_FINISH_IDS.has(baseEntry.finishId)
        ? baseEntry.finishId
        : DEFAULT_TABLE_FINISH_ID;

    sanitized.push({
      ...baseEntry,
      seatIndex,
      finishId,
    });
  }

  return sanitized;
}

export function pickCustomer(
  orders: readonly TaskOrder[],
  now: Date,
  excludeId?: string | null
): string | null {
  const open = orders.filter((o) => o.status === 'open' && o.eventId !== excludeId);
  const upcoming = open.find(
    (o) => new Date(o.due).getTime() >= now.getTime() - 2 * 3600_000
  );
  return (upcoming ?? open[0])?.eventId ?? null;
}

export function withoutModule(order: TaskOrder): TaskOrder {
  const rest = { ...order };
  delete rest.moduleId;
  return rest;
}

/** Computes patch to mark an order done and advance the customer seat without circular store imports. */
export function buildFinishOrderPatch(
  state: Pick<SteepStoreState, 'taskOrders' | 'customerEventId'>,
  eventId: string
): Partial<SteepStoreState> {
  const taskOrders = state.taskOrders.map((o) =>
    o.eventId === eventId ? { ...o, status: 'done' as const } : o
  );
  const wasCurrent = state.customerEventId === eventId;
  return {
    taskOrders,
    ...(wasCurrent
      ? {
          customerEventId: pickCustomer(taskOrders, new Date()),
          customerServed: false,
        }
      : {}),
  };
}

export function finalizeShiftState(
  state: SteepStoreState,
  completedFlow: CafeFlowState
): Partial<SteepStoreState> {
  const summary = buildShiftSummary(completedFlow);
  const nextDayNumber = state.dayNumber + 1;
  const nextLevel = computeCafeLevel(state.totalCupsServed);
  const levelRecipes = getUnlockedRecipesForLevel(nextLevel).map((r) => r.id);
  const nextUnlocked = Array.from(
    new Set([...state.unlockedRecipeIds, ...levelRecipes])
  );

  const nextConsecutiveReview =
    summary.mode === 'review' ? state.consecutiveReviewShifts + 1 : 0;
  const nextBestShiftBeans = Math.max(
    state.bestShiftBeans,
    summary.beansEarned + state.shiftQuizBonusBeans
  );

  return {
    dayNumber: nextDayNumber,
    shiftsCompleted: state.shiftsCompleted + 1,
    relaxShiftsCompleted:
      state.relaxShiftsCompleted + (summary.mode === 'relax' ? 1 : 0),
    consecutiveReviewShifts: nextConsecutiveReview,
    bestShiftBeans: nextBestShiftBeans,
    cafeStars: state.hotel.stars,
    cafeLevel: nextLevel,
    unlockedRecipeIds: nextUnlocked,
    lastShiftSummary: summary,
    cafeFlow: createInitialCafeFlowState('idle', nextUnlocked, nextDayNumber),
    carryingCup: null,
    activeOrderId: null,
  };
}
