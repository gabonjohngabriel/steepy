import type {
  BuildableHotelRoomType,
  FloatingBeanPopup,
  HotelGuest,
  HotelRoomLevel,
  HotelRoomSlot,
  HotelState,
} from '../types';
import {
  FLUFF_ROOM_BEANS,
  recoverGuestFromMissingAmenity,
  HOTEL_MAX_ROOM_LEVEL,
  ROOM_UPGRADE_COSTS,
} from './constants';
import { getHotelRoomMeta } from './catalog';
import { computeHotelStars, computeRoomStatusLight } from './buffsAndStars';
import { createEmptySlot } from './stateMigration';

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
  const effectiveStars = Math.max(hotel.stars, hotel.certifiedStars ?? 1);
  if (meta.minStars && effectiveStars < meta.minStars) {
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
    condition: 100,
    messLevel: 0,
    upkeepPerCycle: meta.upkeepPerCycle,
    statusLight: 'green',
  };

  const nextHotel: HotelState = {
    ...hotel,
    rooms: nextRooms,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost: meta.cost, hotel: nextHotel };
}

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
    condition: Math.min(100, Math.max(room.condition, 90)),
    statusLight: computeRoomStatusLight({
      ...room,
      condition: Math.min(100, Math.max(room.condition, 90)),
    }),
  };

  const nextHotel: HotelState = {
    ...hotel,
    rooms: nextRooms,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost, newLevel, hotel: nextHotel };
}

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
  const effectiveStars = Math.max(hotel.stars, hotel.certifiedStars ?? 1);
  if (meta.minStars && effectiveStars < meta.minStars) {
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
    condition: 100,
    messLevel: 0,
    upkeepPerCycle: meta.upkeepPerCycle,
    statusLight: 'green',
  };

  const nextHotel: HotelState = {
    ...hotel,
    rooms: nextRooms,
    guests: nextGuests,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost, hotel: nextHotel };
}

export function demolishHotelRoom(
  hotel: HotelState,
  roomId: string
): { ok: boolean; refund: number; hotel: HotelState; reason?: string } {
  const idx = hotel.rooms.findIndex((r) => r.id === roomId);
  if (idx === -1) {
    return { ok: false, refund: 0, hotel, reason: 'Room not found' };
  }

  const room = hotel.rooms[idx];
  if (!room.type || room.type === 'lobby') {
    return { ok: false, refund: 0, hotel, reason: 'Slot is already empty' };
  }

  const meta = getHotelRoomMeta(room.type);
  const refund = meta ? Math.floor(meta.cost * 0.5) : 0;

  const nextGuests: HotelGuest[] = [];
  for (const g of hotel.guests) {
    if (g.id === room.occupantGuestId || g.targetRoomId === roomId) {
      continue;
    }
    if (g.activeAmenityRoomId === roomId) {
      const updated: HotelGuest = {
        ...g,
        visitedAmenityRoomIds: g.visitedAmenityRoomIds
          ? [...g.visitedAmenityRoomIds]
          : undefined,
      };
      const bedroom = hotel.rooms.find((r) => r.id === updated.targetRoomId);
      recoverGuestFromMissingAmenity(updated, bedroom);
      nextGuests.push(updated);
      continue;
    }
    nextGuests.push(g);
  }
  const nextStaff = hotel.staffPositions.map((s) =>
    s.targetRoomId === roomId
      ? { ...s, targetRoomId: null, state: 'idle' as const }
      : s
  );

  const nextRooms = [...hotel.rooms];
  nextRooms[idx] = createEmptySlot(room.floor, room.slotIndex, null);

  const nextHotel: HotelState = {
    ...hotel,
    rooms: nextRooms,
    guests: nextGuests,
    staffPositions: nextStaff,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, refund, hotel: nextHotel };
}

export function fluffHotelRoom(
  hotel: HotelState,
  roomId: string,
  nowMs: number = Date.now()
): { ok: boolean; beansEarned: number; hotel: HotelState } {
  const idx = hotel.rooms.findIndex((r) => r.id === roomId);
  if (idx === -1) return { ok: false, beansEarned: 0, hotel };

  const room = hotel.rooms[idx];
  if (!room.needsFluff && room.messLevel < 40) {
    return { ok: false, beansEarned: 0, hotel };
  }

  const updatedRoom: HotelRoomSlot = {
    ...room,
    needsFluff: false,
    messLevel: 0,
  };
  updatedRoom.statusLight = computeRoomStatusLight(updatedRoom);

  const nextRooms = [...hotel.rooms];
  nextRooms[idx] = updatedRoom;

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
      currentCycleLedger: {
        ...hotel.currentCycleLedger,
        serviceIncome: hotel.currentCycleLedger.serviceIncome + FLUFF_ROOM_BEANS,
      },
    },
  };
}

/**
 * Computes wear-scaled repair Bean cost (4-20 Beans based on missing condition).
 * Returns 0 when already at 100% condition.
 */
export function computeRepairBeanCost(condition: number): number {
  const missing = Math.max(0, 100 - Math.round(condition));
  if (missing === 0) return 0;
  return Math.max(4, Math.min(20, Math.ceil(missing * 0.2)));
}

export function repairHotelRoom(
  hotel: HotelState,
  roomId: string,
  nowMs: number = Date.now(),
  availableBeans?: number
): {
  ok: boolean;
  cost: number;
  repairedDelta: number;
  hotel: HotelState;
  reason?: string;
} {
  const idx = hotel.rooms.findIndex((r) => r.id === roomId);
  if (idx === -1) {
    return { ok: false, cost: 0, repairedDelta: 0, hotel, reason: 'Room not found' };
  }

  const room = hotel.rooms[idx];
  if (!room.type || room.type === 'lobby') {
    return { ok: false, cost: 0, repairedDelta: 0, hotel, reason: 'Slot is empty' };
  }
  if (room.condition >= 100) {
    return {
      ok: false,
      cost: 0,
      repairedDelta: 0,
      hotel,
      reason: 'Room is already at 100% condition',
    };
  }

  const cost = computeRepairBeanCost(room.condition);
  if (availableBeans !== undefined && availableBeans < cost) {
    return {
      ok: false,
      cost,
      repairedDelta: 0,
      hotel,
      reason: `Need ${cost} Beans to repair this room.`,
    };
  }

  const repairedDelta = Math.round(100 - room.condition);
  const updatedRoom: HotelRoomSlot = {
    ...room,
    condition: 100,
  };
  updatedRoom.statusLight = computeRoomStatusLight(updatedRoom);

  const nextRooms = [...hotel.rooms];
  nextRooms[idx] = updatedRoom;

  const popup: FloatingBeanPopup = {
    id: `repair-${roomId}-${nowMs}`,
    roomId,
    floor: room.floor,
    slotIndex: room.slotIndex,
    amount: -cost,
    label: `🔧 Repaired (-${cost})`,
    createdAtMs: nowMs,
  };

  return {
    ok: true,
    cost,
    repairedDelta,
    hotel: {
      ...hotel,
      rooms: nextRooms,
      floatingPopups: [...hotel.floatingPopups, popup].slice(-12),
    },
  };
}
