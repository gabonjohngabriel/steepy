import type  { VisitorId } from '@/shared/types';

export const HOTEL_MAX_ROOM_LEVEL = 3;

export type HotelRoomLevel = 1 | 2 | 3;

export type HotelBuildCategory =
  | 'rooms'
  | 'service'
  | 'lounges'
  | 'elevators'
  | 'wellness'
  | 'entertainment';

export type HotelRoomType =
  | 'lobby'
  // rooms
  | 'rest_room'
  | 'deluxe_room'
  | 'starlight_suite'
  // service
  | 'laundry_room'
  | 'linen_closet'
  // lounges
  | 'tea_lounge'
  | 'ramen_nook'
  // wellness
  | 'breathing_spa'
  | 'herbal_sauna'
  // entertainment
  | 'study_lounge'
  | 'music_lounge'
  | 'observatory';

export type BuildableHotelRoomType = Exclude<HotelRoomType, 'lobby'>;

export type HotelStaffId = 'housekeeper' | 'bellhop' | 'concierge';

export type HotelStaffRole = 'receptionist' | 'maid' | 'engineer';

export type HotelRoomStatusLight = 'green' | 'yellow' | 'red';

export type HotelStaffWorkState =
  | 'idle'
  | 'walking'
  | 'riding_elevator'
  | 'working';

export interface HotelColorTheme {
  presetId: string;
  wall: string;
  roof: string;
  trim: string;
  accent: string;
}

export interface HotelRoomSlot {
  id: string;
  floor: number;
  slotIndex: number;
  type: HotelRoomType | null;
  level: HotelRoomLevel;
  needsFluff: boolean;
  occupantGuestId: string | null;
  quizBellActive: boolean;
  quizBellElapsedSec: number;
  condition: number;
  messLevel: number;
  upkeepPerCycle: number;
  totalEarned: number;
  visitsCount: number;
  statusLight: HotelRoomStatusLight;
}

export type HotelGuestPhase =
  | 'awaiting_checkin'
  | 'lobby_wait'
  | 'riding_elevator'
  | 'walking_to_room'
  | 'staying'
  | 'going_to_amenity_elevator'
  | 'riding_to_amenity'
  | 'walking_to_amenity'
  | 'using_amenity'
  | 'returning_from_amenity_elevator'
  | 'riding_back_to_room'
  | 'leaving_to_elevator'
  | 'riding_down';

export interface HotelSocialBubble {
  emoji: string;
  text: string;
  expiresAtSec: number;
}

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
  deskWaitSec?: number;
  deskSlotIndex?: 0 | 1;
  hasUsedAmenity?: boolean;
  totalWaitSec?: number;
  activeAmenityRoomId?: string | null;
  amenitySlotIndex?: 0 | 1 | 2;
  amenityElapsedSec?: number;
  amenityDurationSec?: number;
  amenityTripsCompleted?: number;
  maxAmenityTrips?: number;
  visitedAmenityRoomIds?: string[];
  socialBubble?: HotelSocialBubble | null;
  socialPartnerId?: string | null;
}

export interface HotelStaffMember {
  id: HotelStaffId;
  instanceId: string;
  name: string;
  role: HotelStaffRole;
  salaryPerCycle: number;
  state: HotelStaffWorkState;
  floor: number;
  x: number;
  targetRoomId: string | null;
  targetLitterId?: string | null;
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

export type HotelReviewSentiment = 'positive' | 'mixed' | 'negative';
export type HotelReviewCategory =
  | 'cleanliness'
  | 'speed'
  | 'comfort'
  | 'cafe'
  | 'value';

export interface HotelReview {
  id: string;
  visitorId: VisitorId;
  guestName: string;
  rating: 1 | 2 | 3;
  sentiment: HotelReviewSentiment;
  quote: string;
  category: HotelReviewCategory;
  day: number;
  createdAtMs: number;
}

export interface HotelCycleLedger {
  roomIncome: number;
  serviceIncome: number;
  cafeIncome: number;
  staffSalaries: number;
  roomUpkeep: number;
  loanInterest: number;
}

export interface HotelFinancialCycle extends HotelCycleLedger {
  cycleNumber: number;
  dayLabel: string;
  netProfit: number;
  reputation: number;
  occupancyPct: number;
}

export interface HotelFloorLitter {
  id: string;
  floor: number;
  x: number;
}

export interface HotelCertificationRequirement {
  id: string;
  label: string;
  current: number;
  target: number;
  met: boolean;
  displayValue: string;
}

export interface HotelCertificationStatus {
  currentStars: 1 | 2 | 3 | 4 | 5;
  nextStars: 2 | 3 | 4 | 5 | null;
  requirements: HotelCertificationRequirement[];
  overallPct: number;
  canCertify: boolean;
  unlocksLabel: string;
}

export interface HotelState {
  hotelName: string;
  unlockedFloors: number;
  slotsPerFloor: number;
  elevatorMaxFloor: number;
  elevatorTier: 1 | 2;
  colorTheme: HotelColorTheme;
  rooms: HotelRoomSlot[];
  guests: HotelGuest[];
  hiredStaff: HotelStaffId[];
  staffPositions: HotelStaffMember[];
  elevatorFloor: number;
  speed: 0 | 1 | 2 | 4;
  stars: number;
  certifiedStars: 1 | 2 | 3 | 4 | 5;
  reputation: number;
  totalCheckouts: number;
  totalHotelQuizzes: number;
  floatingPopups: FloatingBeanPopup[];
  reviews: HotelReview[];
  financialHistory: HotelFinancialCycle[];
  currentCycleLedger: HotelCycleLedger;
  cycleElapsedSec: number;
  hotelDay: number;
  loanBalance: number;
  loanInterestRate: number;
  floorLitter: HotelFloorLitter[];
  autonomousSpawnCooldownSec: number;
  lastAutosaveAtMs?: number;
}
