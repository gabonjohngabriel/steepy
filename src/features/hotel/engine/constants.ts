import {
  HOTEL_MAX_ROOM_LEVEL,
  type HotelColorTheme,
  type HotelCycleLedger,
  type HotelGuest,
  type HotelReviewCategory,
  type HotelRoomLevel,
  type HotelRoomSlot,
  type HotelRoomType,
  type HotelState,
  type HotelStaffId,
  type HotelStaffRole,
} from '../types';
import type { VisitorId } from '@/shared/types';

export { HOTEL_MAX_ROOM_LEVEL };

export const MAX_HOTEL_FLOORS = 6;
export const MIN_SLOTS_PER_FLOOR = 3;
export const MAX_SLOTS_PER_FLOOR = 5;
/** Legacy default constant retained for backward compatibility. */
export const SLOTS_PER_FLOOR = 4;

export const CYCLE_DURATION_SEC = 45;
export const ELEVATOR_CAPACITY_T1 = 5;
export const ELEVATOR_CAPACITY_T2 = 8;
export const ELEVATOR_UPGRADE_COST = 180;
export const ELEVATOR_UPGRADE_MIN_STARS = 2;
export const WING_EXPANSION_COSTS: Record<4 | 5, number> = {
  4: 120,
  5: 220,
};
export const LOAN_INTEREST_RATE = 0.1;
export const MAX_REVIEWS = 30;
export const MAX_FINANCIAL_HISTORY = 24;
export const AUTOSAVE_INTERVAL_MS = 60_000;

export const FLUFF_ROOM_BEANS = 4;
export const LITTER_CLEAN_BEANS = 2;
export const HOTEL_QUIZ_BASE_BEANS = 15;
export const HOTEL_QUIZ_CALM_BOOST = 5;
export const ROOM_BELL_TIMEOUT_SEC = 45;
export const HOTEL_STAY_DURATION_SEC = 45;
export const MAX_DESK_QUEUE = 2;
export const FULL_HOTEL_WAIT_TIMEOUT_SEC = 20;
export const REPAIR_NEEDED_CONDITION = 65;
export const MAX_AMENITY_VISITORS = 3;
export const AMENITY_VISIT_DURATION_SEC = 6.5;

export const AMENITY_SOCIAL_BUBBLES: Record<string, { emoji: string; text: string }> = {
  laundry_room: { emoji: '🧺', text: 'Fresh linens!' },
  breathing_spa: { emoji: '♨️', text: 'So relaxing!' },
  herbal_sauna: { emoji: '🌿', text: 'Warm steam!' },
  tea_lounge: { emoji: '🫖', text: 'Tea break?' },
  ramen_nook: { emoji: '🍜', text: 'Cozy noodles!' },
  music_lounge: { emoji: '🎵', text: 'Lovely tune!' },
  study_lounge: { emoji: '📖', text: 'Quiet focus!' },
  observatory: { emoji: '🔭', text: 'Starry sky!' },
};

export const HALLWAY_SOCIAL_PHRASES: readonly { emoji: string; text: string }[] = [
  { emoji: '💬', text: "How's your rest?" },
  { emoji: '💛', text: 'So peaceful here!' },
  { emoji: '🫖', text: 'Tea together later?' },
  { emoji: '✨', text: 'Good morning!' },
];

export function isGuestBedroomType(type: HotelRoomType | null): boolean {
  return (
    type === 'rest_room' ||
    type === 'deluxe_room' ||
    type === 'starlight_suite'
  );
}

export function isStaffUtilityRoomType(type: HotelRoomType | null): boolean {
  return type === 'linen_closet';
}

export function isGuestAmenityType(type: HotelRoomType | null): boolean {
  return (
    type === 'laundry_room' ||
    type === 'tea_lounge' ||
    type === 'ramen_nook' ||
    type === 'breathing_spa' ||
    type === 'herbal_sauna' ||
    type === 'study_lounge' ||
    type === 'music_lounge' ||
    type === 'observatory'
  );
}

export function recoverGuestFromMissingAmenity(
  guest: HotelGuest,
  bedroom: HotelRoomSlot | undefined
): void {
  const wasRiding = guest.phase === 'riding_to_amenity';
  guest.activeAmenityRoomId = null;
  guest.amenitySlotIndex = undefined;
  guest.amenityElapsedSec = 0;
  if (!bedroom) return;
  if (Math.abs(guest.floor - bedroom.floor) <= 0.08) {
    guest.floor = bedroom.floor;
    guest.phase = 'walking_to_room';
  } else if (wasRiding) {
    guest.phase = 'riding_back_to_room';
  } else {
    guest.phase = 'returning_from_amenity_elevator';
  }
}

export function getConditionPayoutMultiplier(condition: number): number {
  if (condition >= REPAIR_NEEDED_CONDITION) return 1.0;
  if (condition >= 30) return 0.85;
  return 0.6;
}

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

export const HOTEL_COLOR_PRESETS: readonly (HotelColorTheme & { name: string })[] = [
  {
    presetId: 'classic_terracotta',
    name: 'Classic Terracotta',
    wall: '#F6E8D2',
    roof: '#C96A4A',
    trim: '#FFF8EB',
    accent: '#8B5A3C',
  },
  {
    presetId: 'sakura_blossom',
    name: 'Sakura Blossom',
    wall: '#FDECF0',
    roof: '#D97C93',
    trim: '#FFF9FA',
    accent: '#9E5A6C',
  },
  {
    presetId: 'matcha_cottage',
    name: 'Matcha Cottage',
    wall: '#EEF3E4',
    roof: '#6E8F5B',
    trim: '#F9FCF3',
    accent: '#4F6941',
  },
  {
    presetId: 'starlight_indigo',
    name: 'Starlight Indigo',
    wall: '#E8ECF6',
    roof: '#4A5A8C',
    trim: '#F5F7FC',
    accent: '#2F3B63',
  },
  {
    presetId: 'honey_butter',
    name: 'Honey Butter',
    wall: '#FDF3D7',
    roof: '#C9913B',
    trim: '#FFFBEF',
    accent: '#8F6327',
  },
  {
    presetId: 'lavender_mist',
    name: 'Lavender Mist',
    wall: '#F2ECF8',
    roof: '#7B679E',
    trim: '#FAF7FD',
    accent: '#544570',
  },
  {
    presetId: 'alpine_pine',
    name: 'Alpine Pine',
    wall: '#EBF0EE',
    roof: '#3F665D',
    trim: '#F5F8F6',
    accent: '#2C4942',
  },
] as const;

export const DEFAULT_HOTEL_COLOR_THEME: HotelColorTheme = {
  presetId: HOTEL_COLOR_PRESETS[0].presetId,
  wall: HOTEL_COLOR_PRESETS[0].wall,
  roof: HOTEL_COLOR_PRESETS[0].roof,
  trim: HOTEL_COLOR_PRESETS[0].trim,
  accent: HOTEL_COLOR_PRESETS[0].accent,
};

export function getFloorUnlockCost(targetFloor: number): number {
  const f = Math.floor(Number.isFinite(targetFloor) ? targetFloor : 0);
  if (f <= 2) return 0;
  if (f in FLOOR_UNLOCK_COSTS) return FLOOR_UNLOCK_COSTS[f];
  return 290 + (f - 6) * 110;
}

export function getWingExpansionCost(targetSlots: number): number {
  const s = Math.floor(Number.isFinite(targetSlots) ? targetSlots : 0);
  if (s <= MIN_SLOTS_PER_FLOOR) return 0;
  if (s === 4) return WING_EXPANSION_COSTS[4];
  if (s === 5) return WING_EXPANSION_COSTS[5];
  return 220 + (s - 5) * 120;
}

export function setHotelColorTheme(
  hotel: HotelState,
  patch: Partial<HotelColorTheme>
): HotelState {
  const base = hotel.colorTheme ?? DEFAULT_HOTEL_COLOR_THEME;
  const nextTheme: HotelColorTheme = {
    presetId:
      typeof patch.presetId === 'string' && patch.presetId.trim()
        ? patch.presetId.trim()
        : base.presetId,
    wall:
      typeof patch.wall === 'string' && patch.wall.trim()
        ? patch.wall.trim()
        : base.wall,
    roof:
      typeof patch.roof === 'string' && patch.roof.trim()
        ? patch.roof.trim()
        : base.roof,
    trim:
      typeof patch.trim === 'string' && patch.trim.trim()
        ? patch.trim.trim()
        : base.trim,
    accent:
      typeof patch.accent === 'string' && patch.accent.trim()
        ? patch.accent.trim()
        : base.accent,
  };
  return {
    ...hotel,
    colorTheme: nextTheme,
  };
}

export function getElevatorShaftCost(targetFloor: number): number {
  return 65 + targetFloor * 25;
}

export function getLoanLimit(certifiedStars: number): number {
  return 400 * Math.max(1, certifiedStars);
}

export const AUTONOMOUS_GUEST_POOL: ReadonlyArray<{ visitorId: VisitorId; name: string }> = [
  { visitorId: 'hedgehog', name: 'Pip the Hedgehog' },
  { visitorId: 'fox', name: 'Clover the Fox' },
  { visitorId: 'rabbit', name: 'Mochi the Rabbit' },
  { visitorId: 'bear', name: 'Bramble the Bear' },
  { visitorId: 'capybara', name: 'Bibo the Capybara' },
  { visitorId: 'calico_cat', name: 'Miso the Calico Cat' },
  { visitorId: 'shiba', name: 'Toby the Shiba' },
  { visitorId: 'tarsier', name: 'Tala the Tarsier' },
];

export const STAFF_NAME_BY_ROLE: Record<HotelStaffRole, readonly string[]> = {
  receptionist: ['Mochi', 'Fern', 'Alder', 'Wren'],
  maid: ['Pippa', 'Juniper', 'Hazel', 'Nettle'],
  engineer: ['Bramble', 'Rowan', 'Copper', 'Birch'],
};

export const ROLE_BY_LEGACY_STAFF_ID: Record<HotelStaffId, HotelStaffRole> = {
  concierge: 'receptionist',
  housekeeper: 'maid',
  bellhop: 'engineer',
};

export const POSITIVE_QUOTES: Record<HotelReviewCategory, readonly string[]> = {
  cleanliness: [
    'Spotless sheets and pine-fresh hallways!',
    'Not a speck of dust — pillows felt cloud-soft.',
  ],
  speed: [
    'Checked straight in and whisked upstairs smoothly.',
    'Quickest lift in the valley, zero waiting.',
  ],
  comfort: [
    'Best night of woodland sleep I have had all season.',
    'Warm lamps and quiet cedar walls — pure calm.',
  ],
  cafe: [
    'Loved pairing my stay with a cozy downstairs brew.',
    'Chamomile aroma drifted right up to my room.',
  ],
  value: [
    'Worth every Bean — I will happily book again!',
    'Cozy comfort at a very fair stay rate.',
  ],
};

export const MIXED_QUOTES: Record<HotelReviewCategory, readonly string[]> = {
  cleanliness: [
    'Lovely stay, though the room needed a quick fluff.',
    'Cozy overall, just spotted a bit of hallway clutter.',
  ],
  speed: [
    'Friendly welcome, even if check-in took a moment.',
    'The lift was a little busy during rush hour.',
  ],
  comfort: [
    'Warm room, though a few fixtures looked well-worn.',
    'Pleasant stay; an upgrade or repair would make it shine.',
  ],
  cafe: [
    'Nice tea downstairs, wished more lounges were open.',
    'Enjoyed the stay — a relaxing amenity would top it off.',
  ],
  value: [
    'Decent value, looking forward to future expansions.',
    'Comfortable enough for a quick forest stopover.',
  ],
};

export const NEGATIVE_QUOTES: Record<HotelReviewCategory, readonly string[]> = {
  cleanliness: [
    'Room felt untidy and definitely needed housekeeping.',
    'Too much mess left over — could use an extra maid.',
  ],
  speed: [
    'Waited quite a while at Reception and the elevator.',
    'Check-in queue was slow today; hope they hire help.',
  ],
  comfort: [
    'Creaky bedframe and worn room condition need repairs.',
    'A maintenance visit would help this room feel cozy again.',
  ],
  cafe: [
    'Missed having a warm lounge to unwind in.',
    'Hoping the hotel adds more wellness spots soon.',
  ],
  value: [
    'Felt a little pricey while the room needed upkeep.',
    'Has cozy potential once maintenance catches up.',
  ],
};

export function createEmptyLedger(): HotelCycleLedger {
  return {
    roomIncome: 0,
    serviceIncome: 0,
    cafeIncome: 0,
    staffSalaries: 0,
    roomUpkeep: 0,
    loanInterest: 0,
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
