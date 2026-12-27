import type {
  HotelColorTheme,
  HotelCycleLedger,
  HotelGuest,
  HotelRoomLevel,
  HotelRoomSlot,
  HotelRoomType,
  HotelStaffId,
  HotelStaffMember,
  HotelStaffRole,
  HotelState,
} from '../types';
import {
  DEFAULT_HOTEL_COLOR_THEME,
  LOAN_INTEREST_RATE,
  recoverGuestFromMissingAmenity,
  MAX_REVIEWS,
  MAX_FINANCIAL_HISTORY,
  MIN_SLOTS_PER_FLOOR,
  ROLE_BY_LEGACY_STAFF_ID,
  STAFF_NAME_BY_ROLE,
  clamp,
  createEmptyLedger,
  isGuestAmenityType,
  isGuestBedroomType,
} from './constants';
import { getHotelRoomMeta, getHotelStaffRoleMeta } from './catalog';
import { computeHotelStars, computeRoomStatusLight } from './buffsAndStars';

export function makeRoomId(floor: number, slotIndex: number): string {
  return `f${floor}-s${slotIndex}`;
}

export function createEmptySlot(
  floor: number,
  slotIndex: number,
  type: HotelRoomType | null = null
): HotelRoomSlot {
  const meta = getHotelRoomMeta(type);
  const slot: HotelRoomSlot = {
    id: makeRoomId(floor, slotIndex),
    floor,
    slotIndex,
    type,
    level: 1,
    needsFluff: false,
    occupantGuestId: null,
    quizBellActive: false,
    quizBellElapsedSec: 0,
    condition: 100,
    messLevel: 0,
    upkeepPerCycle: meta?.upkeepPerCycle ?? 0,
    totalEarned: 0,
    visitsCount: 0,
    statusLight: 'green',
  };
  return slot;
}

export function createFloorSlots(
  floor: number,
  slotsPerFloor = MIN_SLOTS_PER_FLOOR,
  starterFloor2 = false
): HotelRoomSlot[] {
  const slots: HotelRoomSlot[] = [];
  for (let i = 0; i < slotsPerFloor; i++) {
    let type: HotelRoomType | null = null;
    if (starterFloor2 && floor === 2 && (i === 0 || i === 1)) {
      type = 'rest_room';
    }
    slots.push(createEmptySlot(floor, i, type));
  }
  return slots;
}

export function slotToNormalizedX(
  slotIndex: number,
  slotsPerFloor = 4
): number {
  const count = Math.max(3, Math.floor(slotsPerFloor));
  const clamped = Math.max(0, Math.min(count - 1, slotIndex));
  return 0.14 + (clamped / (count - 1)) * (0.88 - 0.14);
}

export function createStaffMember(
  role: HotelStaffRole,
  instanceSeq: number,
  floor = role === 'receptionist' ? 1 : 2,
  x = role === 'receptionist' ? 0.16 : 0.25
): HotelStaffMember {
  const meta = getHotelStaffRoleMeta(role);
  const namePool = STAFF_NAME_BY_ROLE[role];
  const baseName = namePool[(instanceSeq - 1) % namePool.length];
  return {
    id: meta.staffId,
    instanceId: `staff-${role}-${instanceSeq}`,
    name: baseName,
    role,
    salaryPerCycle: meta.salaryPerCycle,
    state: 'idle',
    floor,
    x,
    targetRoomId: null,
    targetLitterId: null,
  };
}

export function nextStaffSeq(staffPositions: readonly HotelStaffMember[], role: HotelStaffRole): number {
  let maxSeq = 0;
  const prefix = `staff-${role}-`;
  for (const s of staffPositions) {
    if (s.instanceId.startsWith(prefix)) {
      const parsed = Number.parseInt(s.instanceId.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return maxSeq + 1;
}

export function computeAutonomousSpawnInterval(
  reputation: number,
  reachableBuiltRooms = 2
): number {
  const repNorm = clamp(reputation, 0, 1000) / 1000;
  const base = 16 - repNorm * 9;
  const scale = Math.min(3.5, 1 + Math.max(0, reachableBuiltRooms - 2) * 0.25);
  return Math.max(2.2, Math.round((base / scale) * 10) / 10);
}

/**
 * Initializes Steepy Hotel:
 * - Floor 1 is the Grand Lobby & Reception ONLY (zero guest rooms in `hotel.rooms`)
 * - Floor 2 starts unlocked with 3 horizontal slots: 2 starter Cozy Rest Rooms + 1 open slot
 * - 1 starter hired Receptionist so the hotel runs autonomously from second 1
 */
export function createInitialHotelState(): HotelState {
  const rooms = createFloorSlots(2, MIN_SLOTS_PER_FLOOR, true);
  const starterReceptionist = createStaffMember('receptionist', 1, 1, 0.16);
  const initial: HotelState = {
    hotelName: 'Steepy Hotel',
    unlockedFloors: 2,
    slotsPerFloor: MIN_SLOTS_PER_FLOOR,
    elevatorMaxFloor: 2,
    elevatorTier: 1,
    colorTheme: { ...DEFAULT_HOTEL_COLOR_THEME },
    rooms,
    guests: [],
    hiredStaff: ['concierge'],
    staffPositions: [starterReceptionist],
    elevatorFloor: 1,
    speed: 1,
    stars: 1,
    certifiedStars: 1,
    reputation: 480,
    totalCheckouts: 0,
    totalHotelQuizzes: 0,
    floatingPopups: [],
    reviews: [],
    financialHistory: [],
    currentCycleLedger: createEmptyLedger(),
    cycleElapsedSec: 0,
    hotelDay: 1,
    loanBalance: 0,
    loanInterestRate: LOAN_INTEREST_RATE,
    floorLitter: [],
    autonomousSpawnCooldownSec: 6,
  };
  return {
    ...initial,
    stars: computeHotelStars(initial),
  };
}

/**
 * Safely upgrades any legacy persisted HotelState payload without losing rooms,
 * floors, stars, checkouts, or active guests.
 */
export function migrateHotelState(raw: unknown): HotelState {
  if (!raw || typeof raw !== 'object') {
    return createInitialHotelState();
  }

  const starter = createInitialHotelState();
  const prev = raw as Partial<HotelState> & {
    rooms?: Array<Partial<HotelRoomSlot>>;
    staffPositions?: Array<Partial<HotelStaffMember> & { role?: string }>;
    hiredStaff?: HotelStaffId[];
  };

  if (!Array.isArray(prev.rooms)) {
    return starter;
  }

  const hasFloor2Plus = prev.rooms.some((r) => (r.floor ?? 0) >= 2);
  let migratedRooms: HotelRoomSlot[] = [];

  if (hasFloor2Plus) {
    migratedRooms = prev.rooms
      .filter((r) => (r.floor ?? 0) >= 2)
      .map((r, idx) => {
        const floor = Math.max(2, Math.floor(r.floor ?? 2));
        const slotIndex = Math.max(0, Math.floor(r.slotIndex ?? idx % 4));
        const type = (r.type ?? null) as HotelRoomType | null;
        const meta = getHotelRoomMeta(type);
        const level: HotelRoomLevel =
          r.level === 3 ? 3 : r.level === 2 ? 2 : 1;
        const condition = clamp(
          typeof r.condition === 'number' && Number.isFinite(r.condition)
            ? r.condition
            : 100,
          0,
          100
        );
        const messLevel = clamp(
          typeof r.messLevel === 'number' && Number.isFinite(r.messLevel)
            ? r.messLevel
            : r.needsFluff
              ? 65
              : 0,
          0,
          100
        );
        const slot: HotelRoomSlot = {
          id: typeof r.id === 'string' && r.id ? r.id : makeRoomId(floor, slotIndex),
          floor,
          slotIndex,
          type,
          level,
          needsFluff: Boolean(r.needsFluff),
          occupantGuestId:
            typeof r.occupantGuestId === 'string' ? r.occupantGuestId : null,
          quizBellActive: Boolean(r.quizBellActive),
          quizBellElapsedSec:
            typeof r.quizBellElapsedSec === 'number' &&
            Number.isFinite(r.quizBellElapsedSec)
              ? Math.max(0, r.quizBellElapsedSec)
              : 0,
          condition,
          messLevel,
          upkeepPerCycle:
            typeof r.upkeepPerCycle === 'number' && Number.isFinite(r.upkeepPerCycle)
              ? r.upkeepPerCycle
              : (meta?.upkeepPerCycle ?? 0),
          totalEarned:
            typeof r.totalEarned === 'number' && Number.isFinite(r.totalEarned)
              ? Math.max(0, r.totalEarned)
              : 0,
          visitsCount:
            typeof r.visitsCount === 'number' && Number.isFinite(r.visitsCount)
              ? Math.max(0, Math.floor(r.visitsCount))
              : 0,
          statusLight: 'green',
        };
        slot.statusLight = computeRoomStatusLight(slot);
        return slot;
      });
  } else {
    const legacyBuilt = prev.rooms.filter(
      (r) => r.floor === 1 && r.type !== null && r.type !== 'lobby'
    );
    migratedRooms = starter.rooms.map((slot, idx) => {
      const legacy = legacyBuilt[idx];
      if (!legacy || !legacy.type) return slot;
      const meta = getHotelRoomMeta(legacy.type);
      const updated: HotelRoomSlot = {
        ...slot,
        type: legacy.type,
        level: legacy.level === 3 ? 3 : legacy.level === 2 ? 2 : 1,
        needsFluff: Boolean(legacy.needsFluff),
        messLevel: legacy.needsFluff ? 65 : 0,
        condition: 100,
        upkeepPerCycle: meta?.upkeepPerCycle ?? 0,
      };
      updated.statusLight = computeRoomStatusLight(updated);
      return updated;
    });
  }

  const maxSlotIdx = migratedRooms.reduce(
    (max, r) => Math.max(max, r.slotIndex),
    2
  );
  const rawSlotsPerFloor =
    typeof prev.slotsPerFloor === 'number' &&
    Number.isFinite(prev.slotsPerFloor) &&
    prev.slotsPerFloor >= MIN_SLOTS_PER_FLOOR
      ? Math.floor(prev.slotsPerFloor)
      : Math.max(MIN_SLOTS_PER_FLOOR, maxSlotIdx + 1);

  const unlockedFloors = Math.max(2, Math.floor(prev.unlockedFloors ?? 2));

  const elevatorMaxFloor = clamp(
    Math.floor(prev.elevatorMaxFloor ?? unlockedFloors),
    2,
    unlockedFloors
  );

  const elevatorTier: 1 | 2 = prev.elevatorTier === 2 ? 2 : 1;

  const rawTheme =
    prev.colorTheme && typeof prev.colorTheme === 'object'
      ? (prev.colorTheme as Partial<HotelColorTheme>)
      : {};
  const colorTheme: HotelColorTheme = {
    presetId:
      typeof rawTheme.presetId === 'string' && rawTheme.presetId.trim()
        ? rawTheme.presetId.trim()
        : DEFAULT_HOTEL_COLOR_THEME.presetId,
    wall:
      typeof rawTheme.wall === 'string' && rawTheme.wall.trim()
        ? rawTheme.wall.trim()
        : DEFAULT_HOTEL_COLOR_THEME.wall,
    roof:
      typeof rawTheme.roof === 'string' && rawTheme.roof.trim()
        ? rawTheme.roof.trim()
        : DEFAULT_HOTEL_COLOR_THEME.roof,
    trim:
      typeof rawTheme.trim === 'string' && rawTheme.trim.trim()
        ? rawTheme.trim.trim()
        : DEFAULT_HOTEL_COLOR_THEME.trim,
    accent:
      typeof rawTheme.accent === 'string' && rawTheme.accent.trim()
        ? rawTheme.accent.trim()
        : DEFAULT_HOTEL_COLOR_THEME.accent,
  };

  const rawCertified =
    typeof prev.certifiedStars === 'number' && Number.isFinite(prev.certifiedStars)
      ? prev.certifiedStars
      : Math.floor(prev.stars ?? 1);
  const certifiedStars = clamp(Math.floor(rawCertified), 1, 5) as
    | 1
    | 2
    | 3
    | 4
    | 5;

  const hiredStaff: HotelStaffId[] = Array.isArray(prev.hiredStaff)
    ? Array.from(
        new Set(
          prev.hiredStaff.filter(
            (id): id is HotelStaffId =>
              id === 'housekeeper' || id === 'bellhop' || id === 'concierge'
          )
        )
      )
    : [];

  let staffPositions: HotelStaffMember[] = [];
  if (Array.isArray(prev.staffPositions) && prev.staffPositions.length > 0) {
    staffPositions = prev.staffPositions.map((s, idx) => {
      const legacyId: HotelStaffId =
        s.id === 'housekeeper' || s.id === 'bellhop' || s.id === 'concierge'
          ? s.id
          : 'concierge';
      const role: HotelStaffRole =
        s.role === 'receptionist' || s.role === 'maid' || s.role === 'engineer'
          ? s.role
          : ROLE_BY_LEGACY_STAFF_ID[legacyId];
      const meta = getHotelStaffRoleMeta(role);
      const state =
        s.state === 'idle' ||
        s.state === 'walking' ||
        s.state === 'riding_elevator' ||
        s.state === 'working'
          ? s.state
          : 'idle';
      return {
        id: legacyId,
        instanceId:
          typeof s.instanceId === 'string' && s.instanceId
            ? s.instanceId
            : `staff-${role}-${idx + 1}`,
        name:
          typeof s.name === 'string' && s.name
            ? s.name
            : STAFF_NAME_BY_ROLE[role][idx % STAFF_NAME_BY_ROLE[role].length],
        role,
        salaryPerCycle:
          typeof s.salaryPerCycle === 'number' && Number.isFinite(s.salaryPerCycle)
            ? s.salaryPerCycle
            : meta.salaryPerCycle,
        state,
        floor:
          typeof s.floor === 'number' && Number.isFinite(s.floor)
            ? clamp(s.floor, 1, unlockedFloors)
            : role === 'receptionist'
              ? 1
              : 2,
        x:
          typeof s.x === 'number' && Number.isFinite(s.x)
            ? clamp(s.x, 0.05, 0.95)
            : 0.2,
        targetRoomId: typeof s.targetRoomId === 'string' ? s.targetRoomId : null,
        targetLitterId:
          typeof s.targetLitterId === 'string' ? s.targetLitterId : null,
      };
    });
  } else if (hiredStaff.length > 0) {
    staffPositions = hiredStaff.map((id, idx) =>
      createStaffMember(ROLE_BY_LEGACY_STAFF_ID[id], idx + 1)
    );
  }

  const speed: 0 | 1 | 2 | 4 =
    prev.speed === 0 || prev.speed === 1 || prev.speed === 2 || prev.speed === 4
      ? prev.speed
      : 1;

  const prevLedger = prev.currentCycleLedger;
  const currentCycleLedger: HotelCycleLedger = {
    roomIncome:
      typeof prevLedger?.roomIncome === 'number' && Number.isFinite(prevLedger.roomIncome)
        ? prevLedger.roomIncome
        : 0,
    serviceIncome:
      typeof prevLedger?.serviceIncome === 'number' &&
      Number.isFinite(prevLedger.serviceIncome)
        ? prevLedger.serviceIncome
        : 0,
    cafeIncome:
      typeof prevLedger?.cafeIncome === 'number' && Number.isFinite(prevLedger.cafeIncome)
        ? prevLedger.cafeIncome
        : 0,
    staffSalaries:
      typeof prevLedger?.staffSalaries === 'number' &&
      Number.isFinite(prevLedger.staffSalaries)
        ? prevLedger.staffSalaries
        : 0,
    roomUpkeep:
      typeof prevLedger?.roomUpkeep === 'number' && Number.isFinite(prevLedger.roomUpkeep)
        ? prevLedger.roomUpkeep
        : 0,
    loanInterest:
      typeof prevLedger?.loanInterest === 'number' &&
      Number.isFinite(prevLedger.loanInterest)
        ? prevLedger.loanInterest
        : 0,
  };

  const reputation = clamp(
    typeof prev.reputation === 'number' && Number.isFinite(prev.reputation)
      ? prev.reputation
      : 480,
    0,
    1000
  );

  const migratedRoomById = new Map(migratedRooms.map((r) => [r.id, r]));
  for (const room of migratedRooms) {
    if (!isGuestBedroomType(room.type)) {
      room.occupantGuestId = null;
      room.quizBellActive = false;
      room.quizBellElapsedSec = 0;
    }
  }

  const migratedGuests: HotelGuest[] = [];
  if (Array.isArray(prev.guests)) {
    for (const rawGuest of prev.guests) {
      if (
        !rawGuest ||
        typeof rawGuest.id !== 'string' ||
        typeof rawGuest.visitorId !== 'string'
      ) {
        continue;
      }
      if (rawGuest.targetRoomId) {
        const target = migratedRoomById.get(rawGuest.targetRoomId);
        if (!target || !isGuestBedroomType(target.type)) {
          continue;
        }
      }
      const g: HotelGuest = {
        ...rawGuest,
        visitedAmenityRoomIds: Array.isArray(rawGuest.visitedAmenityRoomIds)
          ? [...rawGuest.visitedAmenityRoomIds]
          : undefined,
      };
      if (g.activeAmenityRoomId) {
        const amenity = migratedRoomById.get(g.activeAmenityRoomId);
        if (!amenity || !isGuestAmenityType(amenity.type)) {
          const bedroom = g.targetRoomId
            ? migratedRoomById.get(g.targetRoomId)
            : undefined;
          recoverGuestFromMissingAmenity(g, bedroom);
        }
      }
      migratedGuests.push(g);
    }
  }

  const nextHotel: HotelState = {
    hotelName:
      typeof prev.hotelName === 'string' && prev.hotelName
        ? prev.hotelName
        : 'Steepy Hotel',
    unlockedFloors,
    slotsPerFloor: rawSlotsPerFloor,
    elevatorMaxFloor,
    elevatorTier,
    colorTheme,
    rooms: migratedRooms,
    guests: migratedGuests,
    hiredStaff,
    staffPositions,
    elevatorFloor:
      typeof prev.elevatorFloor === 'number' && Number.isFinite(prev.elevatorFloor)
        ? clamp(prev.elevatorFloor, 1, elevatorMaxFloor)
        : 1,
    speed,
    stars: typeof prev.stars === 'number' ? prev.stars : certifiedStars,
    certifiedStars,
    reputation,
    totalCheckouts:
      typeof prev.totalCheckouts === 'number' && Number.isFinite(prev.totalCheckouts)
        ? Math.max(0, Math.floor(prev.totalCheckouts))
        : 0,
    totalHotelQuizzes:
      typeof prev.totalHotelQuizzes === 'number' &&
      Number.isFinite(prev.totalHotelQuizzes)
        ? Math.max(0, Math.floor(prev.totalHotelQuizzes))
        : 0,
    floatingPopups: Array.isArray(prev.floatingPopups)
      ? prev.floatingPopups.slice(-12)
      : [],
    reviews: Array.isArray(prev.reviews) ? prev.reviews.slice(-MAX_REVIEWS) : [],
    financialHistory: Array.isArray(prev.financialHistory)
      ? prev.financialHistory.slice(-MAX_FINANCIAL_HISTORY)
      : [],
    currentCycleLedger,
    cycleElapsedSec:
      typeof prev.cycleElapsedSec === 'number' && Number.isFinite(prev.cycleElapsedSec)
        ? Math.max(0, prev.cycleElapsedSec)
        : 0,
    hotelDay:
      typeof prev.hotelDay === 'number' && Number.isFinite(prev.hotelDay)
        ? Math.max(1, Math.floor(prev.hotelDay))
        : 1,
    loanBalance:
      typeof prev.loanBalance === 'number' && Number.isFinite(prev.loanBalance)
        ? Math.max(0, Math.round(prev.loanBalance))
        : 0,
    loanInterestRate:
      typeof prev.loanInterestRate === 'number' &&
      Number.isFinite(prev.loanInterestRate)
        ? clamp(prev.loanInterestRate, 0, 0.5)
        : LOAN_INTEREST_RATE,
    floorLitter: Array.isArray(prev.floorLitter) ? [...prev.floorLitter] : [],
    autonomousSpawnCooldownSec:
      typeof prev.autonomousSpawnCooldownSec === 'number' &&
      Number.isFinite(prev.autonomousSpawnCooldownSec)
        ? Math.max(0, prev.autonomousSpawnCooldownSec)
        : computeAutonomousSpawnInterval(reputation),
    lastAutosaveAtMs:
      typeof prev.lastAutosaveAtMs === 'number' &&
      Number.isFinite(prev.lastAutosaveAtMs)
        ? prev.lastAutosaveAtMs
        : undefined,
  };

  nextHotel.stars = computeHotelStars(nextHotel);
  return nextHotel;
}
