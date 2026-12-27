import type { HotelRoomSlot, HotelState } from '../types';
import {
  ELEVATOR_CAPACITY_T1,
  ELEVATOR_CAPACITY_T2,
  ELEVATOR_UPGRADE_COST,
  MIN_SLOTS_PER_FLOOR,
  ELEVATOR_UPGRADE_MIN_STARS,
  getElevatorShaftCost,
  getFloorUnlockCost,
  getWingExpansionCost,
} from './constants';
import { createEmptySlot, createFloorSlots } from './stateMigration';
import { computeHotelStars } from './buffsAndStars';

export function expandHorizontalWing(hotel: HotelState): {
  ok: boolean;
  cost: number;
  slotsPerFloor: number;
  hotel: HotelState;
  reason?: string;
} {
  const nextSlotsPerFloor = Math.max(MIN_SLOTS_PER_FLOOR, hotel.slotsPerFloor) + 1;
  const cost = getWingExpansionCost(nextSlotsPerFloor);
  const newSlotIndex = nextSlotsPerFloor - 1;

  const addedSlots: HotelRoomSlot[] = [];
  for (let floor = 2; floor <= hotel.unlockedFloors; floor++) {
    const exists = hotel.rooms.some(
      (r) => r.floor === floor && r.slotIndex === newSlotIndex
    );
    if (!exists) {
      addedSlots.push(createEmptySlot(floor, newSlotIndex, null));
    }
  }

  const nextRooms = [...hotel.rooms, ...addedSlots].sort((a, b) =>
    a.floor !== b.floor ? a.floor - b.floor : a.slotIndex - b.slotIndex
  );

  const nextHotel: HotelState = {
    ...hotel,
    slotsPerFloor: nextSlotsPerFloor,
    rooms: nextRooms,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost, slotsPerFloor: nextSlotsPerFloor, hotel: nextHotel };
}

export function expandElevatorShaft(hotel: HotelState): {
  ok: boolean;
  cost: number;
  elevatorMaxFloor: number;
  hotel: HotelState;
  reason?: string;
} {
  if (hotel.elevatorMaxFloor >= hotel.unlockedFloors) {
    return {
      ok: false,
      cost: 0,
      elevatorMaxFloor: hotel.elevatorMaxFloor,
      hotel,
      reason: 'Elevator already serves all unlocked floors',
    };
  }

  const targetFloor = hotel.elevatorMaxFloor + 1;
  const cost = getElevatorShaftCost(targetFloor);
  const nextHotel: HotelState = {
    ...hotel,
    elevatorMaxFloor: targetFloor,
  };

  return {
    ok: true,
    cost,
    elevatorMaxFloor: targetFloor,
    hotel: nextHotel,
  };
}

export function upgradeElevator(hotel: HotelState): {
  ok: boolean;
  cost: number;
  elevatorTier: 1 | 2;
  capacity: number;
  hotel: HotelState;
  reason?: string;
} {
  if (hotel.elevatorTier >= 2) {
    return {
      ok: false,
      cost: 0,
      elevatorTier: 2,
      capacity: ELEVATOR_CAPACITY_T2,
      hotel,
      reason: 'Elevator is already Tier 2',
    };
  }
  const hasStarGate =
    hotel.certifiedStars >= ELEVATOR_UPGRADE_MIN_STARS ||
    hotel.stars >= ELEVATOR_UPGRADE_MIN_STARS;
  if (!hasStarGate) {
    return {
      ok: false,
      cost: 0,
      elevatorTier: 1,
      capacity: ELEVATOR_CAPACITY_T1,
      hotel,
      reason: `Requires ${ELEVATOR_UPGRADE_MIN_STARS}★ certification`,
    };
  }

  const nextHotel: HotelState = {
    ...hotel,
    elevatorTier: 2,
  };

  return {
    ok: true,
    cost: ELEVATOR_UPGRADE_COST,
    elevatorTier: 2,
    capacity: ELEVATOR_CAPACITY_T2,
    hotel: nextHotel,
  };
}

export function unlockNextFloor(hotel: HotelState): {
  ok: boolean;
  cost: number;
  floor: number;
  hotel: HotelState;
} {
  const nextFloor = hotel.unlockedFloors + 1;
  const cost = getFloorUnlockCost(nextFloor);
  const newSlots = createFloorSlots(nextFloor, hotel.slotsPerFloor, false);

  const nextHotel: HotelState = {
    ...hotel,
    unlockedFloors: nextFloor,
    rooms: [...hotel.rooms, ...newSlots],
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost, floor: nextFloor, hotel: nextHotel };
}
