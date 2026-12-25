import type { VisitorId } from './wellness';

export const HOTEL_MAX_ROOM_LEVEL = 3;

export type HotelRoomLevel = 1 | 2 | 3;

export type HotelRoomType =
  | 'lobby'
  | 'rest_room'
  | 'study_lounge'
  | 'breathing_spa'
  | 'tea_lounge'
  | 'starlight_suite';

export type BuildableHotelRoomType = Exclude<HotelRoomType, 'lobby'>;

export type HotelStaffId = 'housekeeper' | 'bellhop' | 'concierge';

export interface HotelRoomSlot {
  id: string;
  floor: number;
  slotIndex: 0 | 1 | 2 | 3;
  type: HotelRoomType | null;
  level: HotelRoomLevel;
  needsFluff: boolean;
  occupantGuestId: string | null;
  quizBellActive: boolean;
  quizBellElapsedSec: number;
}

export type HotelGuestPhase =
  | 'awaiting_checkin'
  | 'lobby_wait'
  | 'riding_elevator'
  | 'walking_to_room'
  | 'staying'
  | 'leaving_to_elevator'
  | 'riding_down';

export interface HotelGuest {
  id: string;
  visitorId: VisitorId;
  name: string;
  targetRoomId: string;
  floor: number;
  x: number;
  phase: HotelGuestPhase;
  stayElapsedSec: number;
  stayDurationSec: number;
  hasTriggeredBell: boolean;
}

export interface HotelStaffMember {
  id: HotelStaffId;
  name: string;
  role: string;
  floor: number;
  x: number;
  targetRoomId: string | null;
}

export interface FloatingBeanPopup {
  id: string;
  roomId: string;
  floor: number;
  slotIndex: number;
  amount: number;
  label?: string;
  createdAtMs: number;
}

export interface HotelBuffs {
  quizBonusBeans: number;
  calmRegenPerMin: number;
  breathBonusCalm: number;
  morningSleepMultiplier: number;
  stayBeanMultiplier: number;
}

export interface HotelState {
  hotelName: string;
  unlockedFloors: number;
  rooms: HotelRoomSlot[];
  guests: HotelGuest[];
  hiredStaff: HotelStaffId[];
  staffPositions: HotelStaffMember[];
  elevatorFloor: number;
  speed: 0 | 1 | 2;
  stars: number;
  totalCheckouts: number;
  totalHotelQuizzes: number;
  floatingPopups: FloatingBeanPopup[];
}
