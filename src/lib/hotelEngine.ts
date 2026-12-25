import {
  HOTEL_MAX_ROOM_LEVEL,
  type BuildableHotelRoomType,
  type FloatingBeanPopup,
  type HotelBuffs,
  type HotelGuest,
  type HotelRoomLevel,
  type HotelRoomSlot,
  type HotelRoomType,
  type HotelStaffId,
  type HotelStaffMember,
  type HotelState,
} from '../types/hotel';
import type { SleepQuality, VisitorId } from '../types/wellness';
import { WOODLAND_VISITORS } from './cafeEngine';

export { HOTEL_MAX_ROOM_LEVEL };
export const MAX_HOTEL_FLOORS = 6;
export const SLOTS_PER_FLOOR = 4;

export const FLUFF_ROOM_BEANS = 4;
export const HOTEL_QUIZ_BASE_BEANS = 15;
export const HOTEL_QUIZ_CALM_BOOST = 5;
export const ROOM_BELL_TIMEOUT_SEC = 45;

export const ROOM_LEVEL_MULTIPLIER: Record<HotelRoomLevel, number> = {
  1: 1.0,
  2: 1.4,
  3: 1.85,
};

export const ROOM_UPGRADE_COSTS: Record<1 | 2, number> = {
  1: 55,
  2: 110,
};

/** Floor unlock costs keyed by floor number (Floors 3..6; Floor 2 starts unlocked). */
export const FLOOR_UNLOCK_COSTS: Record<number, number> = {
  3: 75,
  4: 130,
  5: 200,
  6: 290,
};

export interface HotelRoomCatalogItem {
  type: BuildableHotelRoomType;
  name: string;
  cost: number;
  stayBeans: number;
  stayDurationSec: number;
  bellChance: number;
  minStars?: number;
  description: string;
  buffSummary: string;
  accentHex: string;
  emoji: string;
}

export const HOTEL_ROOM_CATALOG: readonly HotelRoomCatalogItem[] = [
  {
    type: 'rest_room',
    name: 'Cozy Rest Room',
    cost: 45,
    stayBeans: 10,
    stayDurationSec: 26,
    bellChance: 0.35,
    description: 'Plush quilt, warm bedside lamp, and peaceful pine-scented pillows.',
    buffSummary: '+10 Beans/stay · Gentle passive Calm',
    accentHex: '#E5B84B',
    emoji: '🛏️',
  },
  {
    type: 'study_lounge',
    name: 'Quiet Study Lounge',
    cost: 75,
    stayBeans: 14,
    stayDurationSec: 30,
    bellChance: 0.65,
    description: 'Oak reading desks and warm green banker lamps for calm note reviews.',
    buffSummary: '+3 Quiz Beans · Higher Study Bell rate',
    accentHex: '#6FB07B',
    emoji: '📚',
  },
  {
    type: 'breathing_spa',
    name: 'Steam & Breathing Spa',
    cost: 85,
    stayBeans: 16,
    stayDurationSec: 30,
    bellChance: 0.35,
    description: 'Cedar hinoki steam and glowing lanterns that soften tense shoulders.',
    buffSummary: '+3 Calm/breath · +1.5 Calm/min regen',
    accentHex: '#5B8FB9',
    emoji: '♨️',
  },
  {
    type: 'tea_lounge',
    name: 'Tea & Pastry Lounge',
    cost: 90,
    stayBeans: 18,
    stayDurationSec: 28,
    bellChance: 0.4,
    description: 'Tiered pastry stands and endless decaf chamomile refills for guests.',
    buffSummary: '+15% Stay Beans across the hotel',
    accentHex: '#D47452',
    emoji: '🫖',
  },
  {
    type: 'starlight_suite',
    name: 'Starlight Sleep Suite',
    cost: 140,
    stayBeans: 25,
    stayDurationSec: 34,
    bellChance: 0.45,
    minStars: 3,
    description: 'Glass skylight roof for stargazing and deep restorative woodland sleep.',
    buffSummary: '+25% Morning Sleep Bonus · +25 Beans/stay',
    accentHex: '#5B6FA8',
    emoji: '🌙',
  },
] as const;

export interface HotelStaffCatalogItem {
  id: HotelStaffId;
  name: string;
  role: string;
  cost: number;
  description: string;
  emoji: string;
}

export const HOTEL_STAFF_CATALOG: readonly HotelStaffCatalogItem[] = [
  {
    id: 'housekeeper',
    name: 'Pippa the Housekeeper',
    role: 'Auto-Fluffs Checked-Out Rooms',
    cost: 70,
    description: 'Automatically fluffs pillows after guests check out and collects +4 Beans for you.',
    emoji: '🧹',
  },
  {
    id: 'bellhop',
    name: 'Bramble the Bellhop',
    role: 'Express Elevator & Tips',
    cost: 85,
    description: 'Speeds up the 3D elevator and adds +10% bonus Beans on every guest checkout.',
    emoji: '🛎️',
  },
  {
    id: 'concierge',
    name: 'Mochi the Concierge',
    role: 'Warm Welcome & Calm Aura',
    cost: 95,
    description: 'Welcomes guests faster, boosts passive Calm regeneration, and increases morning sleep bonuses.',
    emoji: '🦉',
  },
] as const;

export function getHotelRoomMeta(
  type: HotelRoomType | null
): HotelRoomCatalogItem | undefined {
  if (!type || type === 'lobby') return undefined;
  return HOTEL_ROOM_CATALOG.find((r) => r.type === type);
}

export function getHotelStaffMeta(
  id: HotelStaffId
): HotelStaffCatalogItem | undefined {
  return HOTEL_STAFF_CATALOG.find((s) => s.id === id);
}

export function getRoomLevelMultiplier(level: number | undefined): number {
  if (level === 3) return ROOM_LEVEL_MULTIPLIER[3];
  if (level === 2) return ROOM_LEVEL_MULTIPLIER[2];
  return ROOM_LEVEL_MULTIPLIER[1];
}

function makeRoomId(floor: number, slotIndex: 0 | 1 | 2 | 3): string {
  return `f${floor}-s${slotIndex}`;
}

function createFloorSlots(floor: number, starterFloor2 = false): HotelRoomSlot[] {
  const slots: HotelRoomSlot[] = [];
  for (const slotIndex of [0, 1, 2, 3] as const) {
    let type: HotelRoomType | null = null;
    if (starterFloor2 && floor === 2 && (slotIndex === 0 || slotIndex === 1)) {
      type = 'rest_room';
    }
    slots.push({
      id: makeRoomId(floor, slotIndex),
      floor,
      slotIndex,
      type,
      level: 1,
      needsFluff: false,
      occupantGuestId: null,
      quizBellActive: false,
      quizBellElapsedSec: 0,
    });
  }
  return slots;
}

/**
 * Initializes Steepy Hotel (v6):
 * - Floor 1 is the Grand Lobby & Indoor Brew Bar ONLY (zero guest rooms in `hotel.rooms`)
 * - Floor 2 starts unlocked with 2 starter Cozy Rest Rooms (Lv.1) + 2 open buildable slots!
 */
export function createInitialHotelState(): HotelState {
  const rooms = createFloorSlots(2, true);
  const initial: HotelState = {
    hotelName: 'Steepy Hotel',
    unlockedFloors: 2,
    rooms,
    guests: [],
    hiredStaff: [],
    staffPositions: [],
    elevatorFloor: 1,
    speed: 1,
    stars: 1,
    totalCheckouts: 0,
    totalHotelQuizzes: 0,
    floatingPopups: [],
  };
  return {
    ...initial,
    stars: computeHotelStars(initial),
  };
}

export function computeHotelBuffs(hotel: HotelState): HotelBuffs {
  let studyPower = 0;
  let spaPower = 0;
  let teaPower = 0;
  let starlightPower = 0;
  let restPower = 0;

  for (const room of hotel.rooms) {
    if (!room.type || room.type === 'lobby') continue;
    const mult = getRoomLevelMultiplier(room.level);
    if (room.type === 'study_lounge') studyPower += mult;
    else if (room.type === 'breathing_spa') spaPower += mult;
    else if (room.type === 'tea_lounge') teaPower += mult;
    else if (room.type === 'starlight_suite') starlightPower += mult;
    else if (room.type === 'rest_room') restPower += mult;
  }

  const hasBellhop = hotel.hiredStaff.includes('bellhop');
  const hasConcierge = hotel.hiredStaff.includes('concierge');

  return {
    quizBonusBeans: Math.round(studyPower * 3),
    calmRegenPerMin:
      Math.round(
        (restPower * 0.25 + spaPower * 1.5 + (hasConcierge ? 1.0 : 0)) * 100
      ) / 100,
    breathBonusCalm: Math.round(spaPower * 3),
    morningSleepMultiplier:
      Math.round(
        (1 + starlightPower * 0.25 + (hasConcierge ? 0.15 : 0)) * 100
      ) / 100,
    stayBeanMultiplier:
      Math.round(
        (1 + teaPower * 0.15 + (hasBellhop ? 0.1 : 0)) * 100
      ) / 100,
  };
}

export function computeHotelStars(hotel: HotelState): number {
  const builtRooms = hotel.rooms.filter(
    (r) => r.type !== null && r.type !== 'lobby'
  );
  const distinctTypes = new Set(builtRooms.map((r) => r.type)).size;
  const upgradeBonus = builtRooms.reduce(
    (acc, r) => acc + Math.max(0, (r.level ?? 1) - 1) * 0.15,
    0
  );

  // Floor 2 starts unlocked, so expansions above Floor 2 count toward star growth
  const extraFloors = Math.max(0, hotel.unlockedFloors - 2);
  const score =
    1 +
    extraFloors * 0.55 +
    Math.min(10, builtRooms.length) * 0.15 +
    distinctTypes * 0.2 +
    upgradeBonus +
    hotel.hiredStaff.length * 0.35 +
    Math.min(1, hotel.totalCheckouts / 12) * 0.4;

  const rounded = Math.round(score * 2) / 2;
  return Math.max(1, Math.min(5, rounded));
}

export function computeMorningHotelBonus(
  hotel: HotelState,
  quality: SleepQuality,
  curfewKept: boolean
): number {
  const builtRooms = hotel.rooms.filter(
    (r) => r.type !== null && r.type !== 'lobby'
  );
  const buffs = computeHotelBuffs(hotel);
  const qualityBase = quality === 'rested' ? 14 : quality === 'okay' ? 10 : 8;
  const roomBonus = builtRooms.reduce(
    (sum, r) => sum + Math.round(3 * getRoomLevelMultiplier(r.level)),
    0
  );
  const curfewBonus = curfewKept ? 6 : 0;
  return Math.max(
    8,
    Math.round((qualityBase + roomBonus + curfewBonus) * buffs.morningSleepMultiplier)
  );
}

export function buildHotelRoom(
  hotel: HotelState,
  roomId: string,
  type: BuildableHotelRoomType
): { ok: boolean; cost: number; hotel: HotelState; reason?: string } {
  const meta = getHotelRoomMeta(type);
  if (!meta) return { ok: false, cost: 0, hotel, reason: 'Unknown room type' };

  const idx = hotel.rooms.findIndex((r) => r.id === roomId);
  if (idx === -1) return { ok: false, cost: 0, hotel, reason: 'Room slot not found' };

  const slot = hotel.rooms[idx];
  if (slot.floor < 2) {
    return { ok: false, cost: 0, hotel, reason: 'Floor 1 is the Grand Lobby' };
  }
  if (slot.type !== null) {
    return { ok: false, cost: 0, hotel, reason: 'Slot already occupied' };
  }
  if (meta.minStars && hotel.stars < meta.minStars) {
    return {
      ok: false,
      cost: 0,
      hotel,
      reason: `Requires ${meta.minStars}★ Steepy Hotel`,
    };
  }

  const nextRooms = [...hotel.rooms];
  nextRooms[idx] = {
    ...slot,
    type,
    level: 1,
    needsFluff: false,
    occupantGuestId: null,
    quizBellActive: false,
    quizBellElapsedSec: 0,
  };

  const nextHotel: HotelState = {
    ...hotel,
    rooms: nextRooms,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost: meta.cost, hotel: nextHotel };
}

/**
 * Upgrades an existing built room's level (1 -> 2 -> 3), boosting stay Beans & room buff output
 * by 1.0x / 1.4x / 1.85x.
 */
export function upgradeHotelRoom(
  hotel: HotelState,
  roomId: string
): {
  ok: boolean;
  cost: number;
  newLevel: HotelRoomLevel;
  hotel: HotelState;
  reason?: string;
} {
  const idx = hotel.rooms.findIndex((r) => r.id === roomId);
  if (idx === -1) {
    return { ok: false, cost: 0, newLevel: 1, hotel, reason: 'Room not found' };
  }

  const room = hotel.rooms[idx];
  if (!room.type || room.type === 'lobby') {
    return { ok: false, cost: 0, newLevel: 1, hotel, reason: 'Build a room first' };
  }

  const currentLevel: HotelRoomLevel = room.level ?? 1;
  if (currentLevel >= HOTEL_MAX_ROOM_LEVEL) {
    return {
      ok: false,
      cost: 0,
      newLevel: 3,
      hotel,
      reason: 'Room is already max level (Lv.3)',
    };
  }

  const cost = ROOM_UPGRADE_COSTS[currentLevel as 1 | 2];
  const newLevel = (currentLevel + 1) as HotelRoomLevel;

  const nextRooms = [...hotel.rooms];
  nextRooms[idx] = {
    ...room,
    level: newLevel,
  };

  const nextHotel: HotelState = {
    ...hotel,
    rooms: nextRooms,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost, newLevel, hotel: nextHotel };
}

/**
 * Swaps an existing built room into a new buildable room type (resets to Lv.1).
 * Charges `Math.max(15, newType.cost - Math.floor(oldType.cost * 0.5))` (half-refund credit).
 */
export function swapHotelRoomType(
  hotel: HotelState,
  roomId: string,
  newType: BuildableHotelRoomType
): { ok: boolean; cost: number; hotel: HotelState; reason?: string } {
  const meta = getHotelRoomMeta(newType);
  if (!meta) return { ok: false, cost: 0, hotel, reason: 'Unknown room type' };

  const idx = hotel.rooms.findIndex((r) => r.id === roomId);
  if (idx === -1) return { ok: false, cost: 0, hotel, reason: 'Room not found' };

  const room = hotel.rooms[idx];
  if (!room.type || room.type === 'lobby') {
    return buildHotelRoom(hotel, roomId, newType);
  }
  if (room.type === newType) {
    return { ok: false, cost: 0, hotel, reason: 'Room is already that type' };
  }
  if (meta.minStars && hotel.stars < meta.minStars) {
    return {
      ok: false,
      cost: 0,
      hotel,
      reason: `Requires ${meta.minStars}★ Steepy Hotel`,
    };
  }

  const oldMeta = getHotelRoomMeta(room.type);
  const credit = oldMeta ? Math.floor(oldMeta.cost * 0.5) : 0;
  const cost = Math.max(15, meta.cost - credit);

  // If a guest was occupying this room, gracefully clear them
  const nextGuests = room.occupantGuestId
    ? hotel.guests.filter((g) => g.id !== room.occupantGuestId)
    : hotel.guests;

  const nextRooms = [...hotel.rooms];
  nextRooms[idx] = {
    ...room,
    type: newType,
    level: 1,
    needsFluff: false,
    occupantGuestId: null,
    quizBellActive: false,
    quizBellElapsedSec: 0,
  };

  const nextHotel: HotelState = {
    ...hotel,
    rooms: nextRooms,
    guests: nextGuests,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost, hotel: nextHotel };
}

export function unlockNextFloor(hotel: HotelState): {
  ok: boolean;
  cost: number;
  floor: number;
  hotel: HotelState;
} {
  const nextFloor = hotel.unlockedFloors + 1;
  if (nextFloor > MAX_HOTEL_FLOORS) {
    return { ok: false, cost: 0, floor: hotel.unlockedFloors, hotel };
  }
  const cost = FLOOR_UNLOCK_COSTS[nextFloor] ?? 290;
  const newSlots = createFloorSlots(nextFloor, false);

  const nextHotel: HotelState = {
    ...hotel,
    unlockedFloors: nextFloor,
    rooms: [...hotel.rooms, ...newSlots],
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost, floor: nextFloor, hotel: nextHotel };
}

export function hireHotelStaff(
  hotel: HotelState,
  staffId: HotelStaffId
): { ok: boolean; cost: number; hotel: HotelState } {
  if (hotel.hiredStaff.includes(staffId)) {
    return { ok: false, cost: 0, hotel };
  }
  const meta = getHotelStaffMeta(staffId);
  if (!meta) return { ok: false, cost: 0, hotel };

  const member: HotelStaffMember = {
    id: staffId,
    name: meta.name,
    role: meta.role,
    floor: 2,
    x: 0.25,
    targetRoomId: null,
  };

  const nextHotel: HotelState = {
    ...hotel,
    hiredStaff: [...hotel.hiredStaff, staffId],
    staffPositions: [...hotel.staffPositions, member],
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost: meta.cost, hotel: nextHotel };
}

export function fluffHotelRoom(
  hotel: HotelState,
  roomId: string,
  nowMs: number = Date.now()
): { ok: boolean; beansEarned: number; hotel: HotelState } {
  const idx = hotel.rooms.findIndex((r) => r.id === roomId);
  if (idx === -1) return { ok: false, beansEarned: 0, hotel };

  const room = hotel.rooms[idx];
  if (!room.needsFluff) return { ok: false, beansEarned: 0, hotel };

  const nextRooms = [...hotel.rooms];
  nextRooms[idx] = { ...room, needsFluff: false };

  const popup: FloatingBeanPopup = {
    id: `fluff-${roomId}-${nowMs}`,
    roomId,
    floor: room.floor,
    slotIndex: room.slotIndex,
    amount: FLUFF_ROOM_BEANS,
    label: 'Fluffed!',
    createdAtMs: nowMs,
  };

  return {
    ok: true,
    beansEarned: FLUFF_ROOM_BEANS,
    hotel: {
      ...hotel,
      rooms: nextRooms,
      floatingPopups: [...hotel.floatingPopups, popup].slice(-12),
    },
  };
}

function slotToNormalizedX(slotIndex: 0 | 1 | 2 | 3): number {
  return 0.18 + slotIndex * 0.22;
}

function findCleanAvailableRoom(hotel: HotelState): HotelRoomSlot | null {
  return (
    hotel.rooms.find(
      (r) =>
        r.floor >= 2 &&
        r.type !== null &&
        r.type !== 'lobby' &&
        !r.needsFluff &&
        r.occupantGuestId === null
    ) ?? null
  );
}

export function sendCafeGuestToHotel(
  hotel: HotelState,
  visitorId: VisitorId,
  name: string,
  nowMs: number = Date.now()
): { ok: boolean; hotel: HotelState; roomId?: string } {
  const room = findCleanAvailableRoom(hotel);
  if (!room) return { ok: false, hotel };

  const meta = getHotelRoomMeta(room.type);
  const guestId = `hg-${visitorId}-${nowMs.toString(36)}-${hotel.guests.length + 1}`;
  const guest: HotelGuest = {
    id: guestId,
    visitorId,
    name,
    targetRoomId: room.id,
    floor: 1,
    x: 0.08,
    phase: 'lobby_wait',
    stayElapsedSec: 0,
    stayDurationSec: meta?.stayDurationSec ?? 26,
    hasTriggeredBell: false,
  };

  const nextRooms = hotel.rooms.map((r) =>
    r.id === room.id ? { ...r, occupantGuestId: guestId } : r
  );

  return {
    ok: true,
    roomId: room.id,
    hotel: {
      ...hotel,
      rooms: nextRooms,
      guests: [...hotel.guests, guest],
    },
  };
}

export interface StepHotelOptions {
  paused: boolean;
  hasQuizMaterial: boolean;
  nowMs?: number;
  rng?: () => number;
}

export interface StepHotelOutcome {
  hotel: HotelState;
  beansEarned: number;
  calmDelta: number;
}

/**
 * Pure step for the 3D Cutaway Steepy Hotel simulation (Floors 2..6):
 * - Guests enter at Floor 1 Elevator, ride up to Floors 2..6, stay, ring optional golden '?' Room Bells
 * - Checkout awards stay Beans scaled by room level (1.0x / 1.4x / 1.85x) & Tea Lounge / Bellhop buffs
 * - Guests ride back down to Floor 1; Housekeeper auto-fluffs checked-out rooms for +4 Beans
 */
export function stepHotelSimulation(
  hotel: HotelState,
  deltaSec: number,
  options: StepHotelOptions
): StepHotelOutcome {
  if (
    options.paused ||
    hotel.speed === 0 ||
    !Number.isFinite(deltaSec) ||
    deltaSec <= 0
  ) {
    return { hotel, beansEarned: 0, calmDelta: 0 };
  }

  const dt = deltaSec * hotel.speed;
  const nowMs = options.nowMs ?? Date.now();
  const rng = options.rng ?? Math.random;
  const buffs = computeHotelBuffs(hotel);
  const hasHousekeeper = hotel.hiredStaff.includes('housekeeper');
  const hasBellhop = hotel.hiredStaff.includes('bellhop');
  const elevatorSpeed = hasBellhop ? 2.4 : 1.5;
  const walkSpeed = 0.28;

  let beansEarned = 0;
  let totalCheckouts = hotel.totalCheckouts;
  let rooms = hotel.rooms.map((r) => ({ ...r }));
  let popups = hotel.floatingPopups.filter((p) => nowMs - p.createdAtMs < 4000);
  let elevatorFloor = hotel.elevatorFloor;

  // 1. Spawn a hotel guest at Floor 1 Elevator if a clean room on Floors 2..6 is available
  let guests = hotel.guests.map((g) => ({ ...g }));
  const openRoom = rooms.find(
    (r) =>
      r.floor >= 2 &&
      r.type !== null &&
      r.type !== 'lobby' &&
      !r.needsFluff &&
      r.occupantGuestId === null
  );
  const totalBuiltRooms = rooms.filter((r) => r.type && r.type !== 'lobby').length;
  if (openRoom && guests.length < totalBuiltRooms) {
    const spawnChance = hotel.hiredStaff.includes('concierge') ? 0.35 : 0.2;
    if (guests.length === 0 || rng() < spawnChance * dt) {
      const visitor =
        WOODLAND_VISITORS[(totalCheckouts + guests.length) % WOODLAND_VISITORS.length];
      const meta = getHotelRoomMeta(openRoom.type);
      const guestId = `hg-${visitor.id}-${nowMs.toString(36)}-${guests.length + 1}`;
      openRoom.occupantGuestId = guestId;
      guests.push({
        id: guestId,
        visitorId: visitor.id,
        name: visitor.name,
        targetRoomId: openRoom.id,
        floor: 1,
        x: 0.08,
        phase: 'lobby_wait',
        stayElapsedSec: 0,
        stayDurationSec: meta?.stayDurationSec ?? 26,
        hasTriggeredBell: false,
      });
    }
  }

  // 2. Move elevator toward waiting/riding guests
  const elevatorRider = guests.find(
    (g) =>
      g.phase === 'riding_elevator' ||
      g.phase === 'riding_down' ||
      g.phase === 'lobby_wait'
  );
  if (elevatorRider) {
    const targetRoom = rooms.find((r) => r.id === elevatorRider.targetRoomId);
    const desiredFloor =
      elevatorRider.phase === 'lobby_wait' || elevatorRider.phase === 'riding_down'
        ? 1
        : (targetRoom?.floor ?? 2);
    const diff = desiredFloor - elevatorFloor;
    if (Math.abs(diff) <= elevatorSpeed * dt) {
      elevatorFloor = desiredFloor;
    } else {
      elevatorFloor += Math.sign(diff) * elevatorSpeed * dt;
    }
  }

  // 3. Advance guests
  const remainingGuests: HotelGuest[] = [];
  for (const g of guests) {
    const room = rooms.find((r) => r.id === g.targetRoomId);
    if (!room) continue;
    const roomX = slotToNormalizedX(room.slotIndex);

    if (g.phase === 'lobby_wait') {
      if (Math.abs(elevatorFloor - 1) <= 0.08) {
        g.phase = 'riding_elevator';
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'riding_elevator') {
      g.floor = elevatorFloor;
      g.x = 0.06;
      if (Math.abs(elevatorFloor - room.floor) <= 0.08) {
        g.floor = room.floor;
        g.phase = 'walking_to_room';
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'walking_to_room') {
      const dx = roomX - g.x;
      if (Math.abs(dx) <= walkSpeed * dt) {
        g.x = roomX;
        g.phase = 'staying';
      } else {
        g.x += Math.sign(dx) * walkSpeed * dt;
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'staying') {
      g.stayElapsedSec += dt;

      if (
        !g.hasTriggeredBell &&
        options.hasQuizMaterial &&
        g.stayElapsedSec >= g.stayDurationSec * 0.35
      ) {
        g.hasTriggeredBell = true;
        const meta = getHotelRoomMeta(room.type);
        const bellChance = meta?.bellChance ?? 0.4;
        if (rng() < bellChance) {
          room.quizBellActive = true;
          room.quizBellElapsedSec = 0;
        }
      }

      if (g.stayElapsedSec >= g.stayDurationSec) {
        const meta = getHotelRoomMeta(room.type);
        const levelMult = getRoomLevelMultiplier(room.level);
        const stayReward = Math.max(
          8,
          Math.round((meta?.stayBeans ?? 10) * levelMult * buffs.stayBeanMultiplier)
        );
        beansEarned += stayReward;
        totalCheckouts += 1;

        room.occupantGuestId = null;
        room.quizBellActive = false;
        room.quizBellElapsedSec = 0;
        room.needsFluff = true;

        popups.push({
          id: `stay-${room.id}-${nowMs}-${totalCheckouts}`,
          roomId: room.id,
          floor: room.floor,
          slotIndex: room.slotIndex,
          amount: stayReward,
          label: 'Checkout',
          createdAtMs: nowMs,
        });

        g.phase = 'leaving_to_elevator';
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'leaving_to_elevator') {
      const dx = 0.06 - g.x;
      if (Math.abs(dx) <= walkSpeed * dt) {
        g.x = 0.06;
        if (g.floor <= 1.05) {
          continue;
        }
        g.phase = 'riding_down';
      } else {
        g.x += Math.sign(dx) * walkSpeed * dt;
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'riding_down') {
      g.floor = Math.max(1, g.floor - elevatorSpeed * dt);
      if (g.floor <= 1.05) {
        continue;
      }
      remainingGuests.push(g);
    }
  }

  // 4. Gently fade unanswered Room Bells after ROOM_BELL_TIMEOUT_SEC (zero penalty)
  for (const room of rooms) {
    if (room.quizBellActive) {
      room.quizBellElapsedSec += dt;
      if (room.quizBellElapsedSec >= ROOM_BELL_TIMEOUT_SEC) {
        room.quizBellActive = false;
        room.quizBellElapsedSec = 0;
      }
    }
  }

  // 5. Housekeeper helper auto-fluffs checked-out rooms & collects +4 Beans
  const nextStaffPositions = hotel.staffPositions.map((s) => ({ ...s }));
  if (hasHousekeeper) {
    const hk = nextStaffPositions.find((s) => s.id === 'housekeeper');
    const dirtyRoom = rooms.find((r) => r.needsFluff);
    if (dirtyRoom) {
      dirtyRoom.needsFluff = false;
      beansEarned += FLUFF_ROOM_BEANS;
      popups.push({
        id: `hk-${dirtyRoom.id}-${nowMs}`,
        roomId: dirtyRoom.id,
        floor: dirtyRoom.floor,
        slotIndex: dirtyRoom.slotIndex,
        amount: FLUFF_ROOM_BEANS,
        label: 'Fluffed!',
        createdAtMs: nowMs,
      });
      if (hk) {
        hk.floor = dirtyRoom.floor;
        hk.x = slotToNormalizedX(dirtyRoom.slotIndex);
        hk.targetRoomId = dirtyRoom.id;
      }
    } else if (hk) {
      hk.targetRoomId = null;
    }
  }

  const calmDelta = (buffs.calmRegenPerMin / 60) * dt;

  const nextHotel: HotelState = {
    ...hotel,
    rooms,
    guests: remainingGuests,
    staffPositions: nextStaffPositions,
    elevatorFloor,
    totalCheckouts,
    floatingPopups: popups.slice(-12),
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return {
    hotel: nextHotel,
    beansEarned,
    calmDelta,
  };
}
