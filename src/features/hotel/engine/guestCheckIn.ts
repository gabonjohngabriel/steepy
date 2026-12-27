import { getHotelRoomMeta } from './catalog';
import type {
  HotelGuest,
  HotelReview,
  HotelReviewCategory,
  HotelReviewSentiment,
  HotelRoomSlot,
  HotelState,
} from '../types';
import type { VisitorId } from '@/shared/types';
import {
  AMENITY_VISIT_DURATION_SEC,
  HOTEL_STAY_DURATION_SEC,
  MAX_DESK_QUEUE,
  MIXED_QUOTES,
  NEGATIVE_QUOTES,
  POSITIVE_QUOTES,
  isGuestBedroomType,
} from './constants';

export function getCleanReachableAvailableRooms(hotel: HotelState): HotelRoomSlot[] {
  return hotel.rooms
    .filter(
      (r) =>
        r.floor >= 2 &&
        r.floor <= hotel.elevatorMaxFloor &&
        isGuestBedroomType(r.type) &&
        !r.needsFluff &&
        r.occupantGuestId === null
    )
    .sort((a, b) => {
      if (b.condition !== a.condition) return b.condition - a.condition;
      if (a.messLevel !== b.messLevel) return a.messLevel - b.messLevel;
      if (a.floor !== b.floor) return a.floor - b.floor;
      return a.slotIndex - b.slotIndex;
    });
}

/**
 * Queues a café guest into Reception (`awaiting_checkin`, `targetRoomId: ''`).
 * Does NOT lock `occupantGuestId` prematurely before Reception checks them in!
 */
export function sendCafeGuestToHotel(
  hotel: HotelState,
  visitorId: VisitorId,
  name: string,
  nowMs: number = Date.now()
): { ok: boolean; hotel: HotelState; roomId?: string } {
  const deskGuests = hotel.guests.filter((g) => g.phase === 'awaiting_checkin');
  if (deskGuests.length >= MAX_DESK_QUEUE) {
    return { ok: false, hotel };
  }

  const cleanReachable = getCleanReachableAvailableRooms(hotel);
  if (cleanReachable.length <= deskGuests.length) {
    return { ok: false, hotel };
  }

  const usedSlots = new Set(deskGuests.map((g) => g.deskSlotIndex));
  const deskSlotIndex: 0 | 1 = usedSlots.has(0) ? 1 : 0;

  const guestId = `hg-${visitorId}-${nowMs.toString(36)}-${hotel.guests.length + 1}`;
  const guest: HotelGuest = {
    id: guestId,
    visitorId,
    name,
    targetRoomId: '',
    floor: 1,
    x: 0.08,
    phase: 'awaiting_checkin',
    stayElapsedSec: 0,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    hasTriggeredBell: false,
    deskSlotIndex,
    deskWaitSec: 0,
    hasUsedAmenity: false,
    totalWaitSec: 0,
    activeAmenityRoomId: null,
    amenityTripsCompleted: 0,
    maxAmenityTrips: 2,
    visitedAmenityRoomIds: [],
  };

  return {
    ok: true,
    hotel: {
      ...hotel,
      guests: [...hotel.guests, guest],
    },
  };
}

/**
 * Checks a waiting guest into the cleanest reachable unoccupied room.
 */
export function checkInHotelGuest(
  hotel: HotelState,
  guestId: string
): { ok: boolean; hotel: HotelState; roomId?: string } {
  const idx = hotel.guests.findIndex((g) => g.id === guestId);
  if (idx === -1) return { ok: false, hotel };
  const guest = hotel.guests[idx];
  if (guest.phase !== 'awaiting_checkin') {
    return { ok: false, hotel };
  }

  let room: HotelRoomSlot | undefined;
  if (guest.targetRoomId) {
    const candidate = hotel.rooms.find((r) => r.id === guest.targetRoomId);
    if (
      candidate &&
      isGuestBedroomType(candidate.type) &&
      !candidate.needsFluff &&
      candidate.floor <= hotel.elevatorMaxFloor &&
      (candidate.occupantGuestId === null || candidate.occupantGuestId === guest.id)
    ) {
      room = candidate;
    }
  }
  if (!room) {
    room = getCleanReachableAvailableRooms(hotel)[0];
  }
  if (!room) return { ok: false, hotel };

  const meta = getHotelRoomMeta(room.type);
  const nextRooms = hotel.rooms.map((r) =>
    r.id === room!.id ? { ...r, occupantGuestId: guest.id } : r
  );
  const nextGuests = hotel.guests.map((g, i) =>
    i === idx
      ? {
          ...g,
          targetRoomId: room!.id,
          stayDurationSec: meta?.stayDurationSec ?? HOTEL_STAY_DURATION_SEC,
          phase: 'lobby_wait' as const,
          deskWaitSec: undefined,
          deskSlotIndex: undefined,
          activeAmenityRoomId: null,
          amenitySlotIndex: undefined,
          amenityElapsedSec: 0,
          amenityDurationSec: AMENITY_VISIT_DURATION_SEC,
          amenityTripsCompleted: g.amenityTripsCompleted ?? 0,
          maxAmenityTrips: g.maxAmenityTrips ?? 2,
          visitedAmenityRoomIds: g.visitedAmenityRoomIds
            ? [...g.visitedAmenityRoomIds]
            : [],
        }
      : g
  );

  return {
    ok: true,
    roomId: room.id,
    hotel: {
      ...hotel,
      rooms: nextRooms,
      guests: nextGuests,
    },
  };
}

export function buildGuestReview(
  guest: HotelGuest,
  room: HotelRoomSlot,
  floorLitterCount: number,
  hotelDay: number,
  nowMs: number,
  rng: () => number,
  seq: number
): { review: HotelReview; reputationDelta: number } {
  const meta = getHotelRoomMeta(room.type);
  const waitSec = guest.totalWaitSec ?? 0;

  let score = 0;
  // Cleanliness
  if (room.messLevel < 35 && floorLitterCount === 0) score += 1;
  else if (room.messLevel >= 70 || floorLitterCount >= 4) score -= 1;

  // Room condition & comfort
  if (room.condition >= 70 && (meta?.comfortScore ?? 10) >= 10) score += 1;
  else if (room.condition < 40) score -= 1;

  // Check-in & elevator wait speed
  if (waitSec <= 12) score += 1;
  else if (waitSec >= 35) score -= 1;

  let rating: 1 | 2 | 3 = 2;
  let sentiment: HotelReviewSentiment = 'mixed';
  let reputationDelta = 1;
  if (score >= 2) {
    rating = 3;
    sentiment = 'positive';
    reputationDelta = 10;
  } else if (score <= -1) {
    rating = 1;
    sentiment = 'negative';
    reputationDelta = -6;
  }

  let category: HotelReviewCategory = 'comfort';
  if (room.messLevel >= 70 || floorLitterCount >= 3) {
    category = 'cleanliness';
  } else if (waitSec >= 25) {
    category = 'speed';
  } else if (guest.hasUsedAmenity) {
    category = 'cafe';
  } else if (room.condition >= 85 && (meta?.stayBeans ?? 10) >= 14) {
    category = 'value';
  }

  const pool =
    sentiment === 'positive'
      ? POSITIVE_QUOTES[category]
      : sentiment === 'mixed'
        ? MIXED_QUOTES[category]
        : NEGATIVE_QUOTES[category];
  const quote = pool[Math.floor(rng() * pool.length) % pool.length];

  return {
    review: {
      id: `rev-${nowMs}-${seq}`,
      visitorId: guest.visitorId,
      guestName: guest.name,
      rating,
      sentiment,
      quote,
      category,
      day: hotelDay,
      createdAtMs: nowMs,
    },
    reputationDelta,
  };
}
