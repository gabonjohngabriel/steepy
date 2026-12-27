import * as THREE from 'three';
import type { DecorItemId } from '@/features/decor/types';
import type { HotelRoomStatusLight } from '@/features/hotel/types';
import type { VisitorId } from '@/shared/types';

export const BOTTOM_ENTRANCE = new THREE.Vector3(0, 0, 6.2);
export const TIMEOUT_POLITE_PAUSE_SEC = 0.45;
export const BEDTIME_OWL_POS = new THREE.Vector3(0, 0, -1.6);

// Unified 3D Cutaway Steepy Boutique Hotel Tower constants
export const HOTEL_FLOOR_HEIGHT = 2.6;
export const HOTEL_TOWER_Z = -3.1;
export const HOTEL_ROOM_WIDTH = 2.0;
export const HOTEL_ROOM_DEPTH = 2.5;
export const HOTEL_ROOMS_CENTER_X = 0.25;

export function computeHotelSlotXs(slotsPerFloor = 4): number[] {
  const n = Math.max(3, Math.floor(Number.isFinite(slotsPerFloor) ? slotsPerFloor : 4));
  const leftEdge = HOTEL_ROOMS_CENTER_X - (n * HOTEL_ROOM_WIDTH) * 0.5;
  const xs: number[] = [];
  for (let i = 0; i < n; i++) {
    xs.push(leftEdge + (i + 0.5) * HOTEL_ROOM_WIDTH);
  }
  return xs;
}

export function computeHotelElevatorX(slotsPerFloor = 4): number {
  const slotXs = computeHotelSlotXs(slotsPerFloor);
  return slotXs[0] - HOTEL_ROOM_WIDTH * 0.5 - 0.6;
}

export const NEW_PROCEDURAL_DECOR_IDS = new Set<DecorItemId>([
  'tea_sign',
  'string_lights',
  'hanging_fern',
  'sky_lantern',
  'wisteria_garland',
  'matcha_set',
  'candle_trio',
  'koi_fountain',
  'cafe_bench',
  'bonsai_pine',
  'moon_pergola',
]);


export const HOTEL_STATUS_LIGHT_HEX: Record<HotelRoomStatusLight, number> = {
  green: 0x4caf6e,
  yellow: 0xf6c453,
  red: 0xd9534f,
};

export const VISITOR_COLOR_HEX: Record<VisitorId, number> = {
  hedgehog: 0xb68a64,
  fox: 0xd97448,
  rabbit: 0xf4ead8,
  bear: 0x855a3c,
  capybara: 0xb88c63,
  calico_cat: 0xedd9c0,
  shiba: 0xd99b4a,
  tarsier: 0x8e7c6a,
};

export const DRINK_BASE_COLOR_HEX: Record<string, number> = {
  chamomile: 0xf4c85b,
  lavender: 0x9b82c4,
  mint: 0x62b07d,
  hibiscus: 0xc95a6f,
  matcha: 0x6ea85b,
  rosemary: 0x7b9e6c,
  cocoa: 0x6e4736,
  ginger: 0xd99b43,
};

export const HOTEL_STAFF_MODEL_FILE: Record<string, string> = {
  receptionist: 'visitor_rabbit.glb',
  maid: 'visitor_calico_cat.glb',
  engineer: 'visitor_shiba.glb',
  housekeeper: 'visitor_calico_cat.glb',
  bellhop: 'visitor_shiba.glb',
  concierge: 'visitor_rabbit.glb',
};

