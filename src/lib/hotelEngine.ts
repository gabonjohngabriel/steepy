import {
  HOTEL_MAX_ROOM_LEVEL,
  type BuildableHotelRoomType,
  type FloatingBeanPopup,
  type HotelBuffs,
  type HotelBuildCategory,
  type HotelCertificationRequirement,
  type HotelCertificationStatus,
  type HotelColorTheme,
  type HotelCycleLedger,
  type HotelFinancialCycle,
  type HotelFloorLitter,
  type HotelGuest,
  type HotelReview,
  type HotelReviewCategory,
  type HotelReviewSentiment,
  type HotelRoomLevel,
  type HotelRoomSlot,
  type HotelRoomStatusLight,
  type HotelRoomType,
  type HotelStaffId,
  type HotelStaffMember,
  type HotelStaffRole,
  type HotelState,
} from '../types/hotel';
import type  { SleepQuality } from '@/features/wellness/types';
import type  { VisitorId } from '@/shared/types';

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

const AMENITY_SOCIAL_BUBBLES: Record<string, { emoji: string; text: string }> = {
  laundry_room: { emoji: '🧺', text: 'Fresh linens!' },
  breathing_spa: { emoji: '♨️', text: 'So relaxing!' },
  herbal_sauna: { emoji: '🌿', text: 'Warm steam!' },
  tea_lounge: { emoji: '🫖', text: 'Tea break?' },
  ramen_nook: { emoji: '🍜', text: 'Cozy noodles!' },
  music_lounge: { emoji: '🎵', text: 'Lovely tune!' },
  study_lounge: { emoji: '📖', text: 'Quiet focus!' },
  observatory: { emoji: '🔭', text: 'Starry sky!' },
};

const HALLWAY_SOCIAL_PHRASES: readonly { emoji: string; text: string }[] = [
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

function recoverGuestFromMissingAmenity(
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

export interface HotelRoomCatalogItem {
  type: BuildableHotelRoomType;
  category: Exclude<HotelBuildCategory, 'elevators'>;
  name: string;
  cost: number;
  upkeepPerCycle: number;
  stayBeans: number;
  serviceBeans: number;
  stayDurationSec: number;
  bellChance: number;
  minStars?: number;
  comfortScore: number;
  description: string;
  buffSummary: string;
  accentHex: string;
  emoji: string;
}

export const HOTEL_ROOM_CATALOG: readonly HotelRoomCatalogItem[] = [
  // rooms
  {
    type: 'rest_room',
    category: 'rooms',
    name: 'Cozy Rest Room',
    cost: 45,
    upkeepPerCycle: 4,
    stayBeans: 10,
    serviceBeans: 0,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.35,
    comfortScore: 10,
    description: 'Plush quilt, warm bedside lamp, and peaceful pine-scented pillows.',
    buffSummary: '+10 Beans/stay · Gentle passive Calm',
    accentHex: '#E5B84B',
    emoji: '🛏️',
  },
  {
    type: 'deluxe_room',
    category: 'rooms',
    name: 'Deluxe Forest Room',
    cost: 95,
    upkeepPerCycle: 8,
    stayBeans: 19,
    serviceBeans: 0,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.4,
    minStars: 2,
    comfortScore: 18,
    description: 'Deep cedar wainscot, corner armchair, and balcony wind chimes.',
    buffSummary: '+19 Beans/stay · +0.6 Calm/min',
    accentHex: '#C68B59',
    emoji: '🛌',
  },
  {
    type: 'starlight_suite',
    category: 'rooms',
    name: 'Starlight Sleep Suite',
    cost: 140,
    upkeepPerCycle: 12,
    stayBeans: 25,
    serviceBeans: 0,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.45,
    minStars: 3,
    comfortScore: 28,
    description: 'Glass skylight roof for stargazing and deep restorative woodland sleep.',
    buffSummary: '+25% Morning Sleep Bonus · +25 Beans/stay',
    accentHex: '#5B6FA8',
    emoji: '🌙',
  },
  // service
  {
    type: 'laundry_room',
    category: 'service',
    name: 'Steam Laundry Room',
    cost: 60,
    upkeepPerCycle: 5,
    stayBeans: 11,
    serviceBeans: 6,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.2,
    comfortScore: 8,
    description: 'Crisp tumbled cotton and warm cedar drying racks keep rooms fresh.',
    buffSummary: '+6 service Beans · Helps guest cleanliness',
    accentHex: '#7A9EB1',
    emoji: '🧺',
  },
  {
    type: 'linen_closet',
    category: 'service',
    name: 'Lavender Linen Closet',
    cost: 50,
    upkeepPerCycle: 3,
    stayBeans: 9,
    serviceBeans: 4,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.15,
    comfortScore: 7,
    description: 'Neatly folded quilts and dried lavender sachets ready on every floor.',
    buffSummary: '+4 service Beans · Low upkeep',
    accentHex: '#9C89B8',
    emoji: '🧴',
  },
  // lounges
  {
    type: 'tea_lounge',
    category: 'lounges',
    name: 'Tea & Pastry Lounge',
    cost: 90,
    upkeepPerCycle: 7,
    stayBeans: 18,
    serviceBeans: 8,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.4,
    comfortScore: 16,
    description: 'Tiered pastry stands and endless decaf chamomile refills for guests.',
    buffSummary: '+15% Stay Beans · +8 service Beans',
    accentHex: '#D47452',
    emoji: '🫖',
  },
  {
    type: 'ramen_nook',
    category: 'lounges',
    name: 'Midnight Ramen Nook',
    cost: 105,
    upkeepPerCycle: 9,
    stayBeans: 20,
    serviceBeans: 10,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.35,
    minStars: 2,
    comfortScore: 18,
    description: 'Glowing red lanterns and rich miso broth served late for weary travelers.',
    buffSummary: '+10 service Beans · Cozy late-night tip',
    accentHex: '#C8553D',
    emoji: '🍜',
  },
  // wellness
  {
    type: 'breathing_spa',
    category: 'wellness',
    name: 'Steam & Breathing Spa',
    cost: 85,
    upkeepPerCycle: 7,
    stayBeans: 16,
    serviceBeans: 9,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.35,
    comfortScore: 20,
    description: 'Cedar hinoki steam and glowing lanterns that soften tense shoulders.',
    buffSummary: '+3 Calm/breath · +1.5 Calm/min regen',
    accentHex: '#5B8FB9',
    emoji: '♨️',
  },
  {
    type: 'herbal_sauna',
    category: 'wellness',
    name: 'Cedar Herbal Sauna',
    cost: 120,
    upkeepPerCycle: 10,
    stayBeans: 22,
    serviceBeans: 12,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.3,
    minStars: 2,
    comfortScore: 24,
    description: 'Eucalyptus steam stones and warm timber benches for deep unwinding.',
    buffSummary: '+12 service Beans · +2.0 Calm/min regen',
    accentHex: '#4E878C',
    emoji: '🧖',
  },
  // entertainment
  {
    type: 'study_lounge',
    category: 'entertainment',
    name: 'Quiet Study Lounge',
    cost: 75,
    upkeepPerCycle: 6,
    stayBeans: 14,
    serviceBeans: 6,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.65,
    comfortScore: 14,
    description: 'Oak reading desks and warm green banker lamps for calm note reviews.',
    buffSummary: '+3 Quiz Beans · Higher Study Bell rate',
    accentHex: '#6FB07B',
    emoji: '📚',
  },
  {
    type: 'music_lounge',
    category: 'entertainment',
    name: 'Acoustic Music Lounge',
    cost: 110,
    upkeepPerCycle: 8,
    stayBeans: 18,
    serviceBeans: 9,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.45,
    minStars: 2,
    comfortScore: 20,
    description: 'Lo-fi vinyl corner, upright piano, and velvet chairs by the fireplace.',
    buffSummary: '+9 service Beans · High guest comfort',
    accentHex: '#A663CC',
    emoji: '🎹',
  },
  {
    type: 'observatory',
    category: 'entertainment',
    name: 'Starlight Observatory',
    cost: 175,
    upkeepPerCycle: 14,
    stayBeans: 28,
    serviceBeans: 14,
    stayDurationSec: HOTEL_STAY_DURATION_SEC,
    bellChance: 0.5,
    minStars: 4,
    comfortScore: 30,
    description: 'Brass rooftop telescope opening to crisp alpine constellations.',
    buffSummary: '+14 service Beans · Premier reputation boost',
    accentHex: '#3A506B',
    emoji: '🔭',
  },
] as const;

export interface HotelStaffRoleCatalogItem {
  role: HotelStaffRole;
  staffId: HotelStaffId;
  name: string;
  title: string;
  hireCost: number;
  salaryPerCycle: number;
  description: string;
  emoji: string;
}

export const HOTEL_STAFF_ROLE_CATALOG: readonly HotelStaffRoleCatalogItem[] = [
  {
    role: 'receptionist',
    staffId: 'concierge',
    name: 'Receptionist',
    title: 'Front Desk Auto Check-In',
    hireCost: 60,
    salaryPerCycle: 22,
    description:
      'Welcomes guests at Reception and automatically assigns clean rooms (2.0s / count).',
    emoji: '🦉',
  },
  {
    role: 'maid',
    staffId: 'housekeeper',
    name: 'Housekeeping Maid',
    title: 'Auto-Clean Rooms & Litter',
    hireCost: 70,
    salaryPerCycle: 16,
    description:
      'Rides the elevator to fluff checked-out rooms (+4 Beans) and sweep hallway litter.',
    emoji: '🧹',
  },
  {
    role: 'engineer',
    staffId: 'bellhop',
    name: 'Maintenance Engineer',
    title: 'Auto-Repair Room Condition',
    hireCost: 85,
    salaryPerCycle: 20,
    description:
      'Monitors room wear and rides the elevator to restore worn rooms back to 100%.',
    emoji: '🔧',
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

/** Legacy staff catalog retained for backward compatibility with existing HUD callers. */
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

export interface CertificationThreshold {
  targetStars: 2 | 3 | 4 | 5;
  reputation: number;
  treasuryBeans: number;
  roomsBuilt: number;
  requiredCategories: readonly Exclude<HotelBuildCategory, 'elevators' | 'rooms'>[];
  requiredCategoryLabel: string;
  unlocksLabel: string;
}

export const CERTIFICATION_THRESHOLDS: readonly CertificationThreshold[] = [
  {
    targetStars: 2,
    reputation: 520,
    treasuryBeans: 150,
    roomsBuilt: 3,
    requiredCategories: [],
    requiredCategoryLabel: '1+ non-room amenity (service/lounge/wellness/entertainment)',
    unlocksLabel: 'Elevator Tier 2 · Deluxe & Ramen rooms · 800 Bean loan limit',
  },
  {
    targetStars: 3,
    reputation: 640,
    treasuryBeans: 320,
    roomsBuilt: 5,
    requiredCategories: ['wellness'],
    requiredCategoryLabel: '1+ Wellness room',
    unlocksLabel: 'Starlight Sleep Suite · 1,200 Bean loan limit',
  },
  {
    targetStars: 4,
    reputation: 760,
    treasuryBeans: 600,
    roomsBuilt: 8,
    requiredCategories: ['entertainment'],
    requiredCategoryLabel: '1+ Entertainment room',
    unlocksLabel: 'Starlight Observatory · 1,600 Bean loan limit',
  },
  {
    targetStars: 5,
    reputation: 880,
    treasuryBeans: 1000,
    roomsBuilt: 11,
    requiredCategories: ['lounges', 'wellness', 'entertainment'],
    requiredCategoryLabel: 'Lounges + Wellness + Entertainment rooms',
    unlocksLabel: 'Grand Five-Star Charter · 2,000 Bean loan limit',
  },
] as const;

const AUTONOMOUS_GUEST_POOL: ReadonlyArray<{ visitorId: VisitorId; name: string }> = [
  { visitorId: 'hedgehog', name: 'Pip the Hedgehog' },
  { visitorId: 'fox', name: 'Clover the Fox' },
  { visitorId: 'rabbit', name: 'Mochi the Rabbit' },
  { visitorId: 'bear', name: 'Bramble the Bear' },
  { visitorId: 'capybara', name: 'Bibo the Capybara' },
  { visitorId: 'calico_cat', name: 'Miso the Calico Cat' },
  { visitorId: 'shiba', name: 'Toby the Shiba' },
  { visitorId: 'tarsier', name: 'Tala the Tarsier' },
];

const STAFF_NAME_BY_ROLE: Record<HotelStaffRole, readonly string[]> = {
  receptionist: ['Mochi', 'Fern', 'Alder', 'Wren'],
  maid: ['Pippa', 'Juniper', 'Hazel', 'Nettle'],
  engineer: ['Bramble', 'Rowan', 'Copper', 'Birch'],
};

const ROLE_BY_LEGACY_STAFF_ID: Record<HotelStaffId, HotelStaffRole> = {
  concierge: 'receptionist',
  housekeeper: 'maid',
  bellhop: 'engineer',
};

const POSITIVE_QUOTES: Record<HotelReviewCategory, readonly string[]> = {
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

const MIXED_QUOTES: Record<HotelReviewCategory, readonly string[]> = {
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

const NEGATIVE_QUOTES: Record<HotelReviewCategory, readonly string[]> = {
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

function createEmptyLedger(): HotelCycleLedger {
  return {
    roomIncome: 0,
    serviceIncome: 0,
    cafeIncome: 0,
    staffSalaries: 0,
    roomUpkeep: 0,
    loanInterest: 0,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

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

export function getHotelStaffRoleMeta(
  role: HotelStaffRole
): HotelStaffRoleCatalogItem {
  return HOTEL_STAFF_ROLE_CATALOG.find((r) => r.role === role)!;
}

export function getRoomLevelMultiplier(level: number | undefined): number {
  if (level === 3) return ROOM_LEVEL_MULTIPLIER[3];
  if (level === 2) return ROOM_LEVEL_MULTIPLIER[2];
  return ROOM_LEVEL_MULTIPLIER[1];
}

export function computeRoomStatusLight(
  room: Pick<HotelRoomSlot, 'type' | 'needsFluff' | 'messLevel' | 'condition'>
): HotelRoomStatusLight {
  if (!room.type || room.type === 'lobby') return 'green';
  if (room.condition < 30 || room.messLevel >= 80) return 'red';
  if (
    room.needsFluff ||
    room.messLevel >= 40 ||
    room.condition < REPAIR_NEEDED_CONDITION
  ) {
    return 'yellow';
  }
  return 'green';
}

export function computeHotelOccupancy(hotel: HotelState): {
  occupied: number;
  totalBuilt: number;
  pct: number;
} {
  const builtBedrooms = hotel.rooms.filter((r) => isGuestBedroomType(r.type));
  const totalBuilt = builtBedrooms.length;
  if (totalBuilt === 0) {
    return { occupied: 0, totalBuilt: 0, pct: 0 };
  }
  const occupied = builtBedrooms.filter(
    (r) => r.occupantGuestId !== null
  ).length;
  const pct = Math.round((occupied / totalBuilt) * 100);
  return { occupied, totalBuilt, pct };
}

function makeRoomId(floor: number, slotIndex: number): string {
  return `f${floor}-s${slotIndex}`;
}

function createEmptySlot(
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

function createFloorSlots(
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

function slotToNormalizedX(
  slotIndex: number,
  slotsPerFloor = 4
): number {
  const count = Math.max(3, Math.floor(slotsPerFloor));
  const clamped = Math.max(0, Math.min(count - 1, slotIndex));
  return 0.14 + (clamped / (count - 1)) * (0.88 - 0.14);
}

function createStaffMember(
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

function nextStaffSeq(staffPositions: readonly HotelStaffMember[], role: HotelStaffRole): number {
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

function computeAutonomousSpawnInterval(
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

export function computeHotelBuffs(hotel: HotelState): HotelBuffs {
  let studyPower = 0;
  let spaPower = 0;
  let saunaPower = 0;
  let teaPower = 0;
  let starlightPower = 0;
  let restPower = 0;
  let deluxePower = 0;

  for (const room of hotel.rooms) {
    if (!room.type || room.type === 'lobby') continue;
    const mult = getRoomLevelMultiplier(room.level);
    if (room.type === 'study_lounge') studyPower += mult;
    else if (room.type === 'breathing_spa') spaPower += mult;
    else if (room.type === 'herbal_sauna') saunaPower += mult;
    else if (room.type === 'tea_lounge') teaPower += mult;
    else if (room.type === 'starlight_suite') starlightPower += mult;
    else if (room.type === 'rest_room') restPower += mult;
    else if (room.type === 'deluxe_room') deluxePower += mult;
  }

  const hasBellhop = hotel.hiredStaff.includes('bellhop');
  const hasConcierge = hotel.hiredStaff.includes('concierge');

  return {
    quizBonusBeans: Math.round(studyPower * 3),
    calmRegenPerMin:
      Math.round(
        (restPower * 0.25 +
          deluxePower * 0.6 +
          spaPower * 1.5 +
          saunaPower * 2.0 +
          (hasConcierge ? 1.0 : 0)) *
          100
      ) / 100,
    breathBonusCalm: Math.round((spaPower + saunaPower) * 3),
    morningSleepMultiplier:
      Math.round(
        (1 + starlightPower * 0.25 + (hasConcierge ? 0.15 : 0)) * 100
      ) / 100,
    stayBeanMultiplier:
      Math.round((1 + teaPower * 0.15 + (hasBellhop ? 0.1 : 0)) * 100) / 100,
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

  const extraFloors = Math.max(0, hotel.unlockedFloors - 2);
  const staffCount = Math.max(hotel.hiredStaff.length, hotel.staffPositions.length);
  const extraStaff = Math.max(0, staffCount - 1);
  const score =
    1 +
    extraFloors * 0.55 +
    Math.min(10, builtRooms.length) * 0.15 +
    distinctTypes * 0.2 +
    upgradeBonus +
    extraStaff * 0.35 +
    Math.min(1, hotel.totalCheckouts / 12) * 0.4;

  const rounded = Math.round(score * 2) / 2;
  const floorByCert = hotel.certifiedStars ?? 1;
  return Math.max(floorByCert, Math.min(5, rounded));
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

export function hireStaffRole(
  hotel: HotelState,
  role: HotelStaffRole,
  _nowMs: number = Date.now()
): {
  ok: boolean;
  cost: number;
  member: HotelStaffMember;
  hotel: HotelState;
} {
  const meta = getHotelStaffRoleMeta(role);
  const seq = nextStaffSeq(hotel.staffPositions, role);
  const member = createStaffMember(role, seq);
  const nextHiredStaff = hotel.hiredStaff.includes(meta.staffId)
    ? hotel.hiredStaff
    : [...hotel.hiredStaff, meta.staffId];

  const nextHotel: HotelState = {
    ...hotel,
    hiredStaff: nextHiredStaff,
    staffPositions: [...hotel.staffPositions, member],
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost: meta.hireCost, member, hotel: nextHotel };
}

export function fireStaffMember(
  hotel: HotelState,
  instanceId: string
): { ok: boolean; hotel: HotelState; reason?: string } {
  const target = hotel.staffPositions.find((s) => s.instanceId === instanceId);
  if (!target) {
    return { ok: false, hotel, reason: 'Staff member not found' };
  }

  const nextStaffPositions = hotel.staffPositions.filter(
    (s) => s.instanceId !== instanceId
  );
  const stillHasId = nextStaffPositions.some((s) => s.id === target.id);
  const nextHiredStaff = stillHasId
    ? hotel.hiredStaff
    : hotel.hiredStaff.filter((id) => id !== target.id);

  const nextHotel: HotelState = {
    ...hotel,
    staffPositions: nextStaffPositions,
    hiredStaff: nextHiredStaff,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, hotel: nextHotel };
}

/** Legacy staff hire retained for backward compatibility. */
export function hireHotelStaff(
  hotel: HotelState,
  staffId: HotelStaffId
): { ok: boolean; cost: number; hotel: HotelState } {
  if (hotel.hiredStaff.includes(staffId)) {
    return { ok: false, cost: 0, hotel };
  }
  const meta = getHotelStaffMeta(staffId);
  if (!meta) return { ok: false, cost: 0, hotel };

  const role = ROLE_BY_LEGACY_STAFF_ID[staffId];
  const roleMeta = getHotelStaffRoleMeta(role);
  const seq = nextStaffSeq(hotel.staffPositions, role);
  const member: HotelStaffMember = {
    id: staffId,
    instanceId: `staff-${role}-${seq}`,
    name: meta.name,
    role,
    salaryPerCycle: roleMeta.salaryPerCycle,
    state: 'idle',
    floor: role === 'receptionist' ? 1 : 2,
    x: 0.25,
    targetRoomId: null,
    targetLitterId: null,
  };

  const nextHotel: HotelState = {
    ...hotel,
    hiredStaff: [...hotel.hiredStaff, staffId],
    staffPositions: [...hotel.staffPositions, member],
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost: meta.cost, hotel: nextHotel };
}

export function borrowHotelLoan(
  hotel: HotelState,
  amount: number,
  _currentBeans: number
): { ok: boolean; borrowed: number; newBalance: number; hotel: HotelState; reason?: string } {
  const cleanAmount = Math.floor(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return {
      ok: false,
      borrowed: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: 'Loan amount must be positive',
    };
  }
  const limit = getLoanLimit(hotel.certifiedStars);
  const headroom = limit - hotel.loanBalance;
  if (headroom <= 0) {
    return {
      ok: false,
      borrowed: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: `Loan limit of ${limit} Beans reached`,
    };
  }
  if (cleanAmount > headroom) {
    return {
      ok: false,
      borrowed: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: `Exceeds remaining credit (${headroom} Beans available)`,
    };
  }

  const newBalance = hotel.loanBalance + cleanAmount;
  return {
    ok: true,
    borrowed: cleanAmount,
    newBalance,
    hotel: {
      ...hotel,
      loanBalance: newBalance,
    },
  };
}

export function repayHotelLoan(
  hotel: HotelState,
  amount: number,
  currentBeans: number
): { ok: boolean; repaid: number; newBalance: number; hotel: HotelState; reason?: string } {
  if (hotel.loanBalance <= 0) {
    return {
      ok: false,
      repaid: 0,
      newBalance: 0,
      hotel,
      reason: 'No active loan to repay',
    };
  }
  const cleanAmount = Math.floor(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return {
      ok: false,
      repaid: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: 'Repayment amount must be positive',
    };
  }
  const maxRepay = Math.min(cleanAmount, hotel.loanBalance, Math.max(0, Math.floor(currentBeans)));
  if (maxRepay <= 0) {
    return {
      ok: false,
      repaid: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: 'Not enough Beans to repay loan',
    };
  }

  const newBalance = hotel.loanBalance - maxRepay;
  return {
    ok: true,
    repaid: maxRepay,
    newBalance,
    hotel: {
      ...hotel,
      loanBalance: newBalance,
    },
  };
}

export function getNextCertificationStatus(
  hotel: HotelState,
  currentBeans: number
): HotelCertificationStatus {
  const currentStars = clamp(Math.floor(hotel.certifiedStars ?? 1), 1, 5) as
    | 1
    | 2
    | 3
    | 4
    | 5;
  const threshold = CERTIFICATION_THRESHOLDS.find(
    (t) => t.targetStars === currentStars + 1
  );

  if (!threshold) {
    return {
      currentStars: 5,
      nextStars: null,
      requirements: [],
      overallPct: 100,
      canCertify: false,
      unlocksLabel: 'Maximum 5★ Woodland Hotel Charter achieved!',
    };
  }

  const builtRooms = hotel.rooms.filter(
    (r) => r.type !== null && r.type !== 'lobby'
  );
  const builtCategories = new Set(
    builtRooms
      .map((r) => getHotelRoomMeta(r.type)?.category)
      .filter((c): c is Exclude<HotelBuildCategory, 'elevators'> => Boolean(c))
  );

  const reqs: HotelCertificationRequirement[] = [
    {
      id: 'reputation',
      label: 'Reputation',
      current: Math.round(hotel.reputation),
      target: threshold.reputation,
      met: hotel.reputation >= threshold.reputation,
      displayValue: `${Math.round(hotel.reputation)} / ${threshold.reputation}`,
    },
    {
      id: 'treasury',
      label: 'Treasury Beans',
      current: Math.floor(currentBeans),
      target: threshold.treasuryBeans,
      met: currentBeans >= threshold.treasuryBeans,
      displayValue: `${Math.floor(currentBeans)} / ${threshold.treasuryBeans}`,
    },
    {
      id: 'rooms',
      label: 'Rooms Built',
      current: builtRooms.length,
      target: threshold.roomsBuilt,
      met: builtRooms.length >= threshold.roomsBuilt,
      displayValue: `${builtRooms.length} / ${threshold.roomsBuilt}`,
    },
  ];

  if (threshold.requiredCategories.length === 0) {
    const hasAnyAmenity = Array.from(builtCategories).some((c) => c !== 'rooms');
    reqs.push({
      id: 'amenity',
      label: 'Guest Amenity',
      current: hasAnyAmenity ? 1 : 0,
      target: 1,
      met: hasAnyAmenity,
      displayValue: hasAnyAmenity ? '1 / 1' : '0 / 1',
    });
  } else {
    const metCount = threshold.requiredCategories.filter((c) =>
      builtCategories.has(c)
    ).length;
    reqs.push({
      id: 'amenity',
      label: threshold.requiredCategoryLabel,
      current: metCount,
      target: threshold.requiredCategories.length,
      met: metCount >= threshold.requiredCategories.length,
      displayValue: `${metCount} / ${threshold.requiredCategories.length}`,
    });
  }

  const ratioSum = reqs.reduce(
    (sum, r) => sum + (r.target > 0 ? Math.min(1, r.current / r.target) : 1),
    0
  );
  const overallPct = Math.round((ratioSum / reqs.length) * 100);
  const canCertify = reqs.every((r) => r.met);

  return {
    currentStars,
    nextStars: threshold.targetStars,
    requirements: reqs,
    overallPct,
    canCertify,
    unlocksLabel: threshold.unlocksLabel,
  };
}

export function certifyHotelStar(
  hotel: HotelState,
  currentBeans: number
): {
  ok: boolean;
  newStars: 1 | 2 | 3 | 4 | 5;
  hotel: HotelState;
  status: HotelCertificationStatus;
  reason?: string;
} {
  const status = getNextCertificationStatus(hotel, currentBeans);
  if (!status.canCertify || !status.nextStars) {
    return {
      ok: false,
      newStars: hotel.certifiedStars,
      hotel,
      status,
      reason: status.nextStars
        ? 'Certification requirements not yet met'
        : 'Already 5★ certified',
    };
  }

  const nextHotel: HotelState = {
    ...hotel,
    certifiedStars: status.nextStars,
    stars: Math.max(hotel.stars, status.nextStars),
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return {
    ok: true,
    newStars: status.nextStars,
    hotel: nextHotel,
    status: getNextCertificationStatus(nextHotel, currentBeans),
  };
}

export function recordHotelCafeSynergy(
  hotel: HotelState,
  cafeBeans: number,
  reputationDelta: number
): HotelState {
  const cleanBeans = Math.max(0, Math.round(cafeBeans));
  const nextRep = clamp(Math.round(hotel.reputation + reputationDelta), 0, 1000);
  return {
    ...hotel,
    reputation: nextRep,
    currentCycleLedger: {
      ...hotel.currentCycleLedger,
      cafeIncome: hotel.currentCycleLedger.cafeIncome + cleanBeans,
    },
  };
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

function getCleanReachableAvailableRooms(hotel: HotelState): HotelRoomSlot[] {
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

function buildGuestReview(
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

export interface StepHotelOptions {
  paused: boolean;
  hasQuizMaterial: boolean;
  nowMs?: number;
  rng?: () => number;
}

export interface StepHotelOutcome {
  hotel: HotelState;
  /** Income earned during this step (room stays, amenity service, maid fluffing, litter sweep). */
  beansEarned: number;
  /** Recurring cycle expenses deducted when `cycleClosed === true` (0 or negative). Apply via `Math.max(0, beans + beansEarned + cycleBeanDelta)`. */
  cycleBeanDelta: number;
  calmDelta: number;
  cycleClosed: boolean;
  autosaveTriggered: boolean;
}

/**
 * Pure autonomous step for the Steepy Hotel tycoon simulation:
 * - Freezes completely when `options.paused || hotel.speed === 0`
 * - Scales `dt = deltaSec * hotel.speed` (0 | 1 | 2 | 4)
 * - Receptionist auto-checks in waiting guests (or slow 5.5s self-kiosk if 0 receptionists)
 * - Autonomous guest arrivals driven by Reputation (0..1000)
 * - Multi-rider Elevator (5 T1 / 8 T2 capacity) capped at `elevatorMaxFloor`
 * - Amenity service income, checkout wear/litter, contextual Reviews, Reputation nudge
 * - Automated Maid (fluff + litter) & Engineer (repair condition < 65) AI
 * - 45s Cycle Accounting (salaries, room upkeep, loan interest) with zero bankruptcy wipe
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
    return {
      hotel,
      beansEarned: 0,
      cycleBeanDelta: 0,
      calmDelta: 0,
      cycleClosed: false,
      autosaveTriggered: false,
    };
  }

  const dt = deltaSec * hotel.speed;
  const nowMs = options.nowMs ?? Date.now();
  const rng = options.rng ?? Math.random;
  const buffs = computeHotelBuffs(hotel);
  const hasBellhop = hotel.hiredStaff.includes('bellhop');
  const elevatorSpeed =
    (hotel.elevatorTier === 2 ? 2.2 : 1.5) + (hasBellhop ? 0.6 : 0);
  const elevatorCapacity =
    hotel.elevatorTier === 2 ? ELEVATOR_CAPACITY_T2 : ELEVATOR_CAPACITY_T1;
  const walkSpeed = 0.28;
  const staffWalkSpeed = 0.42;

  let beansEarned = 0;
  let totalCheckouts = hotel.totalCheckouts;
  let reputation = clamp(hotel.reputation, 0, 1000);
  let rooms = hotel.rooms.map((r) => ({ ...r }));
  let popups = hotel.floatingPopups.filter((p) => nowMs - p.createdAtMs < 4000);
  let elevatorFloor = hotel.elevatorFloor;
  let floorLitter: HotelFloorLitter[] = hotel.floorLitter.map((l) => ({ ...l }));
  let reviews: HotelReview[] = hotel.reviews.slice(-MAX_REVIEWS);
  const ledger: HotelCycleLedger = { ...hotel.currentCycleLedger };
  const staffPositions: HotelStaffMember[] = hotel.staffPositions.map((s) => ({
    ...s,
  }));
  // Defensive cleanup: enforce bedroom-only occupancy & valid amenity references
  for (const r of rooms) {
    if (!isGuestBedroomType(r.type)) {
      r.occupantGuestId = null;
      r.quizBellActive = false;
      r.quizBellElapsedSec = 0;
    }
  }
  const initialRoomById = new Map(rooms.map((r) => [r.id, r]));
  const guests: HotelGuest[] = [];
  for (const rawGuest of hotel.guests) {
    if (rawGuest.targetRoomId) {
      const target = initialRoomById.get(rawGuest.targetRoomId);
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
      const amenity = initialRoomById.get(g.activeAmenityRoomId);
      if (!amenity || !isGuestAmenityType(amenity.type)) {
        const bedroom = g.targetRoomId
          ? initialRoomById.get(g.targetRoomId)
          : undefined;
        recoverGuestFromMissingAmenity(g, bedroom);
      }
    } else if (
      g.phase === 'going_to_amenity_elevator' ||
      g.phase === 'riding_to_amenity' ||
      g.phase === 'walking_to_amenity' ||
      g.phase === 'using_amenity'
    ) {
      const bedroom = g.targetRoomId
        ? initialRoomById.get(g.targetRoomId)
        : undefined;
      recoverGuestFromMissingAmenity(g, bedroom);
    }
    guests.push(g);
  }

  const findCleanReachableRoom = (): HotelRoomSlot | undefined =>
    rooms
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
      })[0];

  // 1. Autonomous guest arrival based on reputation (0..1000) and reachable bedroom capacity
  const reachableBuiltCount = rooms.filter(
    (r) =>
      r.floor >= 2 &&
      r.floor <= hotel.elevatorMaxFloor &&
      isGuestBedroomType(r.type)
  ).length;
  const autonomousDeskCap = Math.min(
    5,
    Math.max(MAX_DESK_QUEUE, Math.ceil(reachableBuiltCount / 3))
  );

  let spawnCooldown = hotel.autonomousSpawnCooldownSec - dt;
  if (spawnCooldown <= 0) {
    const deskCount = guests.filter((g) => g.phase === 'awaiting_checkin').length;
    const cleanFreeCount = rooms.filter(
      (r) =>
        r.floor >= 2 &&
        r.floor <= hotel.elevatorMaxFloor &&
        isGuestBedroomType(r.type) &&
        !r.needsFluff &&
        r.occupantGuestId === null
    ).length;

    if (deskCount < autonomousDeskCap && cleanFreeCount > deskCount) {
      const usedSlots = new Set(
        guests
          .filter((g) => g.phase === 'awaiting_checkin')
          .map((g) => g.deskSlotIndex)
      );
      const deskSlotIndex: 0 | 1 = usedSlots.has(0) ? 1 : 0;
      const pick =
        AUTONOMOUS_GUEST_POOL[
          Math.floor(rng() * AUTONOMOUS_GUEST_POOL.length) %
            AUTONOMOUS_GUEST_POOL.length
        ];
      guests.push({
        id: `ag-${pick.visitorId}-${nowMs.toString(36)}-${guests.length + 1}`,
        visitorId: pick.visitorId,
        name: pick.name,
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
        maxAmenityTrips: rng() < 0.55 ? 2 : 1,
        visitedAmenityRoomIds: [],
      });
      spawnCooldown = computeAutonomousSpawnInterval(
        reputation,
        reachableBuiltCount
      );
    } else {
      spawnCooldown = 3.0;
    }
  }

  // 2. Receptionist auto check-in (slow 3.5s self-kiosk fallback if 0 receptionists)
  const receptionists = staffPositions.filter((s) => s.role === 'receptionist');
  const checkInDurationSec =
    receptionists.length > 0 ? 1.4 / receptionists.length : 3.5;
  let deskBusy = false;

  for (const g of guests) {
    if (g.phase !== 'awaiting_checkin') continue;
    g.deskWaitSec = (g.deskWaitSec ?? 0) + dt;
    g.totalWaitSec = (g.totalWaitSec ?? 0) + dt;
    deskBusy = true;

    if (g.deskWaitSec >= checkInDurationSec) {
      const room = findCleanReachableRoom();
      if (room) {
        const meta = getHotelRoomMeta(room.type);
        room.occupantGuestId = g.id;
        g.targetRoomId = room.id;
        g.stayDurationSec = meta?.stayDurationSec ?? HOTEL_STAY_DURATION_SEC;
        g.phase = 'lobby_wait';
        g.deskWaitSec = undefined;
        g.deskSlotIndex = undefined;
        g.activeAmenityRoomId = null;
        g.amenitySlotIndex = undefined;
        g.amenityElapsedSec = 0;
        g.amenityDurationSec = AMENITY_VISIT_DURATION_SEC;
        g.amenityTripsCompleted = g.amenityTripsCompleted ?? 0;
        g.maxAmenityTrips = g.maxAmenityTrips ?? (rng() < 0.55 ? 2 : 1);
        g.visitedAmenityRoomIds = g.visitedAmenityRoomIds ?? [];
      }
    }
  }
  for (const rec of receptionists) {
    rec.state = deskBusy ? 'working' : 'idle';
    rec.floor = 1;
    rec.x = 0.16;
  }

  // 3. Elevator movement (prioritize active riders, then waiting callers; capped at elevatorMaxFloor)
  const activeRiders = guests.filter(
    (g) =>
      g.phase === 'riding_elevator' ||
      g.phase === 'riding_to_amenity' ||
      g.phase === 'riding_back_to_room' ||
      g.phase === 'riding_down'
  );
  const waitingInLobby = guests.filter((g) => g.phase === 'lobby_wait');
  const waitingAmenityCallers = guests.filter(
    (g) =>
      (g.phase === 'going_to_amenity_elevator' ||
        g.phase === 'returning_from_amenity_elevator') &&
      g.x <= 0.08
  );

  const getRiderDesiredFloor = (rider: HotelGuest): number => {
    if (rider.phase === 'riding_down') return 1;
    if (rider.phase === 'riding_to_amenity') {
      const amenity = rider.activeAmenityRoomId
        ? rooms.find((r) => r.id === rider.activeAmenityRoomId)
        : undefined;
      if (amenity && isGuestAmenityType(amenity.type)) {
        return clamp(amenity.floor, 1, hotel.elevatorMaxFloor);
      }
      const bedroom = rooms.find((r) => r.id === rider.targetRoomId);
      return clamp(bedroom?.floor ?? 2, 1, hotel.elevatorMaxFloor);
    }
    const targetRoom = rooms.find((r) => r.id === rider.targetRoomId);
    return clamp(targetRoom?.floor ?? 2, 1, hotel.elevatorMaxFloor);
  };

  let desiredFloor: number | null = null;
  if (activeRiders.length > 0) {
    // Pick nearest active rider destination to avoid overshooting intermediate floors on large dt
    let bestFloor = getRiderDesiredFloor(activeRiders[0]);
    let bestDist = Math.abs(bestFloor - elevatorFloor);
    for (let i = 1; i < activeRiders.length; i++) {
      const f = getRiderDesiredFloor(activeRiders[i]);
      const d = Math.abs(f - elevatorFloor);
      if (d < bestDist) {
        bestDist = d;
        bestFloor = f;
      }
    }
    desiredFloor = bestFloor;
  } else if (waitingInLobby.length > 0 || waitingAmenityCallers.length > 0) {
    const callerFloors: number[] = [];
    if (waitingInLobby.length > 0) callerFloors.push(1);
    for (const caller of waitingAmenityCallers) {
      callerFloors.push(clamp(caller.floor, 1, hotel.elevatorMaxFloor));
    }
    let bestFloor = callerFloors[0];
    let bestDist = Math.abs(bestFloor - elevatorFloor);
    for (let i = 1; i < callerFloors.length; i++) {
      const d = Math.abs(callerFloors[i] - elevatorFloor);
      if (d < bestDist) {
        bestDist = d;
        bestFloor = callerFloors[i];
      }
    }
    desiredFloor = bestFloor;
  }

  if (desiredFloor !== null) {
    const diff = desiredFloor - elevatorFloor;
    if (Math.abs(diff) <= elevatorSpeed * dt) {
      elevatorFloor = desiredFloor;
    } else {
      elevatorFloor += Math.sign(diff) * elevatorSpeed * dt;
    }
    elevatorFloor = clamp(elevatorFloor, 1, hotel.elevatorMaxFloor);
  }

  // Board waiting guests at elevatorFloor when capacity permits
  let ridersCount = activeRiders.length;
  if (Math.abs(elevatorFloor - 1) <= 0.08) {
    for (const g of waitingInLobby) {
      if (ridersCount >= elevatorCapacity) break;
      g.phase = 'riding_elevator';
      g.floor = 1;
      ridersCount += 1;
    }
  }
  for (const g of waitingAmenityCallers) {
    if (ridersCount >= elevatorCapacity) break;
    if (Math.abs(elevatorFloor - g.floor) <= 0.08) {
      g.floor = elevatorFloor;
      g.x = 0.06;
      g.phase =
        g.phase === 'going_to_amenity_elevator'
          ? 'riding_to_amenity'
          : 'riding_back_to_room';
      ridersCount += 1;
    }
  }

  // 4. Advance guests
  const remainingGuests: HotelGuest[] = [];
  for (const g of guests) {
    if (g.phase === 'awaiting_checkin') {
      remainingGuests.push(g);
      continue;
    }

    const room = rooms.find((r) => r.id === g.targetRoomId);
    if (!room || !isGuestBedroomType(room.type)) continue;
    const roomX = slotToNormalizedX(room.slotIndex, hotel.slotsPerFloor);

    if (g.phase === 'lobby_wait') {
      g.totalWaitSec = (g.totalWaitSec ?? 0) + dt;
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'riding_elevator') {
      g.floor = elevatorFloor;
      g.x = 0.06;
      const targetFloor = clamp(room.floor, 2, hotel.elevatorMaxFloor);
      if (Math.abs(elevatorFloor - targetFloor) <= 0.08) {
        g.floor = targetFloor;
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

    if (g.phase === 'going_to_amenity_elevator') {
      const amenity = g.activeAmenityRoomId
        ? rooms.find((r) => r.id === g.activeAmenityRoomId)
        : undefined;
      if (!amenity || !isGuestAmenityType(amenity.type)) {
        recoverGuestFromMissingAmenity(g, room);
        remainingGuests.push(g);
        continue;
      }
      const dx = 0.06 - g.x;
      if (Math.abs(dx) <= walkSpeed * dt) {
        g.x = 0.06;
      } else {
        g.x += Math.sign(dx) * walkSpeed * dt;
      }
      if (
        g.x <= 0.08 &&
        Math.abs(elevatorFloor - g.floor) <= 0.08 &&
        ridersCount < elevatorCapacity
      ) {
        g.x = 0.06;
        g.floor = elevatorFloor;
        g.phase = 'riding_to_amenity';
        ridersCount += 1;
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'riding_to_amenity') {
      const amenity = g.activeAmenityRoomId
        ? rooms.find((r) => r.id === g.activeAmenityRoomId)
        : undefined;
      if (!amenity || !isGuestAmenityType(amenity.type)) {
        recoverGuestFromMissingAmenity(g, room);
        remainingGuests.push(g);
        continue;
      }
      g.floor = elevatorFloor;
      g.x = 0.06;
      const targetFloor = clamp(amenity.floor, 2, hotel.elevatorMaxFloor);
      if (Math.abs(elevatorFloor - targetFloor) <= 0.08) {
        g.floor = targetFloor;
        g.phase = 'walking_to_amenity';
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'walking_to_amenity') {
      const amenity = g.activeAmenityRoomId
        ? rooms.find((r) => r.id === g.activeAmenityRoomId)
        : undefined;
      if (!amenity || !isGuestAmenityType(amenity.type)) {
        recoverGuestFromMissingAmenity(g, room);
        remainingGuests.push(g);
        continue;
      }
      const amenityX = slotToNormalizedX(amenity.slotIndex, hotel.slotsPerFloor);
      const dx = amenityX - g.x;
      if (Math.abs(dx) <= walkSpeed * dt) {
        g.x = amenityX;
        g.phase = 'using_amenity';
      } else {
        g.x += Math.sign(dx) * walkSpeed * dt;
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'using_amenity') {
      const amenity = g.activeAmenityRoomId
        ? rooms.find((r) => r.id === g.activeAmenityRoomId)
        : undefined;
      if (!amenity || !isGuestAmenityType(amenity.type)) {
        recoverGuestFromMissingAmenity(g, room);
        remainingGuests.push(g);
        continue;
      }
      const duration = g.amenityDurationSec ?? AMENITY_VISIT_DURATION_SEC;
      g.amenityElapsedSec = (g.amenityElapsedSec ?? 0) + dt;
      g.stayElapsedSec = Math.min(
        Math.max(g.stayElapsedSec, g.stayDurationSec - 0.5),
        g.stayElapsedSec + dt * 0.25
      );

      if (g.amenityElapsedSec >= duration) {
        const pickedMeta = getHotelRoomMeta(amenity.type);
        const serviceBeans = pickedMeta?.serviceBeans ?? 0;
        const serviceReward = Math.max(
          2,
          Math.round(
            serviceBeans *
              getRoomLevelMultiplier(amenity.level) *
              getConditionPayoutMultiplier(amenity.condition)
          )
        );
        beansEarned += serviceReward;
        ledger.serviceIncome += serviceReward;
        amenity.visitsCount += 1;
        amenity.totalEarned += serviceReward;
        amenity.condition = Math.max(0, amenity.condition - 2);
        amenity.messLevel = Math.min(100, amenity.messLevel + 12);
        amenity.statusLight = computeRoomStatusLight(amenity);

        popups.push({
          id: `svc-${amenity.id}-${nowMs}-${amenity.visitsCount}`,
          roomId: amenity.id,
          floor: amenity.floor,
          slotIndex: amenity.slotIndex,
          amount: serviceReward,
          label: pickedMeta?.name ?? 'Amenity',
          createdAtMs: nowMs,
        });

        g.hasUsedAmenity = true;
        g.amenityTripsCompleted = (g.amenityTripsCompleted ?? 0) + 1;
        const visited = g.visitedAmenityRoomIds
          ? [...g.visitedAmenityRoomIds]
          : [];
        if (!visited.includes(amenity.id)) {
          visited.push(amenity.id);
        }
        g.visitedAmenityRoomIds = visited;
        g.activeAmenityRoomId = null;
        g.amenitySlotIndex = undefined;
        g.amenityElapsedSec = 0;

        if (Math.abs(g.floor - room.floor) <= 0.08) {
          g.floor = room.floor;
          g.phase = 'walking_to_room';
        } else {
          g.phase = 'returning_from_amenity_elevator';
        }
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'returning_from_amenity_elevator') {
      const dx = 0.06 - g.x;
      if (Math.abs(dx) <= walkSpeed * dt) {
        g.x = 0.06;
      } else {
        g.x += Math.sign(dx) * walkSpeed * dt;
      }
      if (
        g.x <= 0.08 &&
        Math.abs(elevatorFloor - g.floor) <= 0.08 &&
        ridersCount < elevatorCapacity
      ) {
        g.x = 0.06;
        g.floor = elevatorFloor;
        g.phase = 'riding_back_to_room';
        ridersCount += 1;
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'riding_back_to_room') {
      g.floor = elevatorFloor;
      g.x = 0.06;
      const targetFloor = clamp(room.floor, 2, hotel.elevatorMaxFloor);
      if (Math.abs(elevatorFloor - targetFloor) <= 0.08) {
        g.floor = targetFloor;
        g.phase = 'walking_to_room';
      }
      remainingGuests.push(g);
      continue;
    }

    if (g.phase === 'staying') {
      g.stayElapsedSec += dt;

      // Occasional Quiz Room Bell (strictly on Bedrooms)
      if (
        !g.hasTriggeredBell &&
        options.hasQuizMaterial &&
        g.stayElapsedSec >= g.stayDurationSec * 0.35 &&
        isGuestBedroomType(room.type)
      ) {
        g.hasTriggeredBell = true;
        const meta = getHotelRoomMeta(room.type);
        const bellChance = meta?.bellChance ?? 0.4;
        if (rng() < bellChance) {
          room.quizBellActive = true;
          room.quizBellElapsedSec = 0;
        }
      }

      // Physical amenity visit trip (2-3 lively trips per stay at 18%, 48%, 74%)
      const tripsCompleted = g.amenityTripsCompleted ?? 0;
      const maxTrips = Math.max(2, g.maxAmenityTrips ?? 2);
      const tripThreshold =
        tripsCompleted === 0 ? 0.18 : tripsCompleted === 1 ? 0.48 : 0.74;
      if (
        tripsCompleted < maxTrips &&
        g.stayElapsedSec >= g.stayDurationSec * tripThreshold &&
        g.stayElapsedSec < g.stayDurationSec
      ) {
        const availableAmenities = rooms.filter((r) => {
          if (
            !isGuestAmenityType(r.type) ||
            r.floor < 2 ||
            r.floor > hotel.elevatorMaxFloor
          ) {
            return false;
          }
          const visitorCount = guests.filter(
            (o) => o.activeAmenityRoomId === r.id
          ).length;
          return visitorCount < MAX_AMENITY_VISITORS;
        });

        if (availableAmenities.length > 0) {
          // 65% community bias: prefer joining amenities that already have 1-2 guests!
          const occupiedAmenities = availableAmenities.filter((r) =>
            guests.some((o) => o.activeAmenityRoomId === r.id)
          );
          const visitedSet = new Set(g.visitedAmenityRoomIds ?? []);
          const unvisited = availableAmenities.filter(
            (r) => !visitedSet.has(r.id)
          );
          const pool =
            occupiedAmenities.length > 0 && rng() < 0.65
              ? occupiedAmenities
              : unvisited.length > 0
                ? unvisited
                : availableAmenities;
          const picked = pool[Math.floor(rng() * pool.length) % pool.length];

          const usedSlots = new Set<number>();
          for (const o of guests) {
            if (
              o.activeAmenityRoomId === picked.id &&
              o.amenitySlotIndex !== undefined
            ) {
              usedSlots.add(o.amenitySlotIndex);
            }
          }
          const slotIdx: 0 | 1 | 2 = !usedSlots.has(0)
            ? 0
            : !usedSlots.has(1)
              ? 1
              : 2;

          g.activeAmenityRoomId = picked.id;
          g.amenitySlotIndex = slotIdx;
          g.amenityElapsedSec = 0;
          g.amenityDurationSec = AMENITY_VISIT_DURATION_SEC;
          const bubbleMeta = picked.type
            ? AMENITY_SOCIAL_BUBBLES[picked.type]
            : undefined;
          if (bubbleMeta) {
            g.socialBubble = {
              emoji: bubbleMeta.emoji,
              text: bubbleMeta.text,
              expiresAtSec: nowMs / 1000 + 8,
            };
          }

          if (Math.abs(picked.floor - room.floor) <= 0.08) {
            g.phase = 'walking_to_amenity';
          } else {
            g.phase = 'going_to_amenity_elevator';
          }
          remainingGuests.push(g);
          continue;
        }
      }

      // Checkout
      if (g.stayElapsedSec >= g.stayDurationSec) {
        const meta = getHotelRoomMeta(room.type);
        const levelMult = getRoomLevelMultiplier(room.level);
        const conditionMult = getConditionPayoutMultiplier(room.condition);
        const minStayReward = room.condition < 30 ? 6 : 8;
        const stayReward = Math.max(
          minStayReward,
          Math.round(
            (meta?.stayBeans ?? 10) *
              levelMult *
              buffs.stayBeanMultiplier *
              conditionMult
          )
        );
        beansEarned += stayReward;
        ledger.roomIncome += stayReward;
        totalCheckouts += 1;

        room.occupantGuestId = null;
        room.quizBellActive = false;
        room.quizBellElapsedSec = 0;
        room.needsFluff = true;
        room.messLevel = Math.min(100, room.messLevel + 65);
        room.condition = Math.max(0, room.condition - 7);
        room.totalEarned += stayReward;
        room.visitsCount += 1;
        room.statusLight = computeRoomStatusLight(room);

        if (rng() < 0.35 && floorLitter.length < 18) {
          floorLitter.push({
            id: `litter-f${room.floor}-${nowMs}-${totalCheckouts}`,
            floor: room.floor,
            x: clamp(roomX + (rng() - 0.5) * 0.14, 0.14, 0.9),
          });
        }

        const floorLitterCount = floorLitter.filter(
          (l) => l.floor === room.floor
        ).length;
        const { review, reputationDelta } = buildGuestReview(
          g,
          room,
          floorLitterCount,
          hotel.hotelDay,
          nowMs,
          rng,
          totalCheckouts
        );
        reviews = [...reviews, review].slice(-MAX_REVIEWS);
        reputation = clamp(reputation + reputationDelta, 0, 1000);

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

  // 4b. Lively Community: hallway/lobby mingling & shared amenity social bubbles
  const nowSec = nowMs / 1000;
  for (const g of remainingGuests) {
    if (g.socialBubble && g.socialBubble.expiresAtSec <= nowSec) {
      g.socialBubble = null;
      g.socialPartnerId = null;
    }
  }
  for (let i = 0; i < remainingGuests.length; i++) {
    const a = remainingGuests[i];
    if (a.phase === 'riding_elevator' || a.phase === 'riding_down') continue;
    for (let j = i + 1; j < remainingGuests.length; j++) {
      const b = remainingGuests[j];
      if (b.phase === 'riding_elevator' || b.phase === 'riding_down') continue;
      const sameFloor = Math.abs(a.floor - b.floor) <= 0.12;
      const sharingAmenity =
        Boolean(a.activeAmenityRoomId) &&
        a.activeAmenityRoomId === b.activeAmenityRoomId &&
        a.phase === 'using_amenity' &&
        b.phase === 'using_amenity';
      const passingInHall = sameFloor && Math.abs(a.x - b.x) <= 0.14;
      if ((sharingAmenity || passingInHall) && !a.socialBubble && !b.socialBubble) {
        const amenityRoom = sharingAmenity
          ? rooms.find((r) => r.id === a.activeAmenityRoomId)
          : undefined;
        const phrase =
          amenityRoom?.type && AMENITY_SOCIAL_BUBBLES[amenityRoom.type]
            ? AMENITY_SOCIAL_BUBBLES[amenityRoom.type]
            : HALLWAY_SOCIAL_PHRASES[
                Math.floor(rng() * HALLWAY_SOCIAL_PHRASES.length) %
                  HALLWAY_SOCIAL_PHRASES.length
              ];
        const expiresAtSec = nowSec + 5.5;
        a.socialBubble = { emoji: phrase.emoji, text: phrase.text, expiresAtSec };
        b.socialBubble = { emoji: '💛', text: phrase.emoji, expiresAtSec };
        a.socialPartnerId = b.id;
        b.socialPartnerId = a.id;
        if (sharingAmenity) {
          reputation = clamp(reputation + 1.5, 0, 1000);
          beansEarned += 2;
          ledger.serviceIncome += 2;
        }
      }
    }
  }

  // 5. Gently fade unanswered Room Bells after ROOM_BELL_TIMEOUT_SEC
  for (const room of rooms) {
    if (room.quizBellActive) {
      room.quizBellElapsedSec += dt;
      if (room.quizBellElapsedSec >= ROOM_BELL_TIMEOUT_SEC) {
        room.quizBellActive = false;
        room.quizBellElapsedSec = 0;
      }
    }
  }

  // 6. Automated Maid AI (dirty rooms & floor litter) and Engineer AI (condition < 65)
  const claimedRooms = new Set<string>();
  const claimedLitter = new Set<string>();

  for (const staff of staffPositions) {
    if (staff.role === 'maid') {
      const dirtyRoom = rooms.find(
        (r) =>
          r.type !== null &&
          r.type !== 'lobby' &&
          r.floor <= hotel.elevatorMaxFloor &&
          (r.needsFluff || r.messLevel >= 40) &&
          !claimedRooms.has(r.id)
      );
      const litterTarget = !dirtyRoom
        ? floorLitter.find(
            (l) =>
              l.floor <= hotel.elevatorMaxFloor && !claimedLitter.has(l.id)
          )
        : undefined;

      if (dirtyRoom) {
        claimedRooms.add(dirtyRoom.id);
        staff.targetRoomId = dirtyRoom.id;
        staff.targetLitterId = null;
        const targetX = slotToNormalizedX(dirtyRoom.slotIndex, hotel.slotsPerFloor);
        if (Math.abs(staff.floor - dirtyRoom.floor) > 0.08) {
          staff.state = 'riding_elevator';
          const df = dirtyRoom.floor - staff.floor;
          staff.floor =
            Math.abs(df) <= elevatorSpeed * dt
              ? dirtyRoom.floor
              : staff.floor + Math.sign(df) * elevatorSpeed * dt;
        } else if (Math.abs(staff.x - targetX) > 0.04) {
          staff.floor = dirtyRoom.floor;
          staff.state = 'walking';
          const dx = targetX - staff.x;
          staff.x =
            Math.abs(dx) <= staffWalkSpeed * dt
              ? targetX
              : staff.x + Math.sign(dx) * staffWalkSpeed * dt;
        } else {
          staff.floor = dirtyRoom.floor;
          staff.x = targetX;
          staff.state = 'working';
          dirtyRoom.needsFluff = false;
          dirtyRoom.messLevel = 0;
          dirtyRoom.statusLight = computeRoomStatusLight(dirtyRoom);
          beansEarned += FLUFF_ROOM_BEANS;
          ledger.serviceIncome += FLUFF_ROOM_BEANS;
          popups.push({
            id: `hk-${dirtyRoom.id}-${nowMs}`,
            roomId: dirtyRoom.id,
            floor: dirtyRoom.floor,
            slotIndex: dirtyRoom.slotIndex,
            amount: FLUFF_ROOM_BEANS,
            label: 'Fluffed!',
            createdAtMs: nowMs,
          });
        }
      } else if (litterTarget) {
        claimedLitter.add(litterTarget.id);
        staff.targetRoomId = null;
        staff.targetLitterId = litterTarget.id;
        if (Math.abs(staff.floor - litterTarget.floor) > 0.08) {
          staff.state = 'riding_elevator';
          const df = litterTarget.floor - staff.floor;
          staff.floor =
            Math.abs(df) <= elevatorSpeed * dt
              ? litterTarget.floor
              : staff.floor + Math.sign(df) * elevatorSpeed * dt;
        } else if (Math.abs(staff.x - litterTarget.x) > 0.04) {
          staff.floor = litterTarget.floor;
          staff.state = 'walking';
          const dx = litterTarget.x - staff.x;
          staff.x =
            Math.abs(dx) <= staffWalkSpeed * dt
              ? litterTarget.x
              : staff.x + Math.sign(dx) * staffWalkSpeed * dt;
        } else {
          staff.floor = litterTarget.floor;
          staff.x = litterTarget.x;
          staff.state = 'working';
          floorLitter = floorLitter.filter((l) => l.id !== litterTarget.id);
          beansEarned += LITTER_CLEAN_BEANS;
          ledger.serviceIncome += LITTER_CLEAN_BEANS;
        }
      } else {
        staff.targetRoomId = null;
        staff.targetLitterId = null;
        staff.state = 'idle';
      }
      continue;
    }

    if (staff.role === 'engineer') {
      const wornRoom = rooms
        .filter(
          (r) =>
            r.type !== null &&
            r.type !== 'lobby' &&
            r.floor <= hotel.elevatorMaxFloor &&
            r.condition < REPAIR_NEEDED_CONDITION &&
            !claimedRooms.has(r.id)
        )
        .sort((a, b) => a.condition - b.condition)[0];

      if (wornRoom) {
        claimedRooms.add(wornRoom.id);
        staff.targetRoomId = wornRoom.id;
        staff.targetLitterId = null;
        const targetX = slotToNormalizedX(wornRoom.slotIndex, hotel.slotsPerFloor);
        if (Math.abs(staff.floor - wornRoom.floor) > 0.08) {
          staff.state = 'riding_elevator';
          const df = wornRoom.floor - staff.floor;
          staff.floor =
            Math.abs(df) <= elevatorSpeed * dt
              ? wornRoom.floor
              : staff.floor + Math.sign(df) * elevatorSpeed * dt;
        } else if (Math.abs(staff.x - targetX) > 0.04) {
          staff.floor = wornRoom.floor;
          staff.state = 'walking';
          const dx = targetX - staff.x;
          staff.x =
            Math.abs(dx) <= staffWalkSpeed * dt
              ? targetX
              : staff.x + Math.sign(dx) * staffWalkSpeed * dt;
        } else {
          staff.floor = wornRoom.floor;
          staff.x = targetX;
          staff.state = 'working';
          wornRoom.condition = 100;
          wornRoom.statusLight = computeRoomStatusLight(wornRoom);
        }
      } else {
        staff.targetRoomId = null;
        staff.targetLitterId = null;
        staff.state = 'idle';
      }
    }
  }

  // Recompute status lights for every room
  for (const room of rooms) {
    room.statusLight = computeRoomStatusLight(room);
  }

  // 7. Cycle Accounting (every CYCLE_DURATION_SEC = 45s)
  let cycleElapsedSec = hotel.cycleElapsedSec + dt;
  let hotelDay = hotel.hotelDay;
  let financialHistory: HotelFinancialCycle[] = [...hotel.financialHistory];
  let currentCycleLedger = ledger;
  let cycleClosed = false;
  let cycleBeanDelta = 0;

  if (cycleElapsedSec >= CYCLE_DURATION_SEC) {
    cycleClosed = true;
    cycleElapsedSec = Math.max(0, cycleElapsedSec - CYCLE_DURATION_SEC);

    const staffSalaries = staffPositions.reduce(
      (sum, s) => sum + s.salaryPerCycle,
      0
    );
    const roomUpkeep = rooms.reduce(
      (sum, r) =>
        sum + (r.type && r.type !== 'lobby' ? r.upkeepPerCycle : 0),
      0
    );
    const loanInterest = Math.round(hotel.loanBalance * hotel.loanInterestRate);
    const totalIncome =
      ledger.roomIncome + ledger.serviceIncome + ledger.cafeIncome;
    const totalExpenses = staffSalaries + roomUpkeep + loanInterest;
    const netProfit = totalIncome - totalExpenses;
    cycleBeanDelta = -totalExpenses;

    const cycleNumber = hotelDay;
    const occupancy = computeHotelOccupancy({
      ...hotel,
      rooms,
    });

    const record: HotelFinancialCycle = {
      cycleNumber,
      dayLabel: `Day ${cycleNumber}`,
      roomIncome: ledger.roomIncome,
      serviceIncome: ledger.serviceIncome,
      cafeIncome: ledger.cafeIncome,
      staffSalaries,
      roomUpkeep,
      loanInterest,
      netProfit,
      reputation: Math.round(reputation),
      occupancyPct: occupancy.pct,
    };

    financialHistory = [...financialHistory, record].slice(
      -MAX_FINANCIAL_HISTORY
    );
    hotelDay += 1;
    currentCycleLedger = createEmptyLedger();
  }

  // 8. Autosave trigger check (every 60s wall-clock)
  let lastAutosaveAtMs = hotel.lastAutosaveAtMs;
  let autosaveTriggered = false;
  if (lastAutosaveAtMs === undefined) {
    lastAutosaveAtMs = nowMs;
  } else if (nowMs - lastAutosaveAtMs >= AUTOSAVE_INTERVAL_MS) {
    autosaveTriggered = true;
    lastAutosaveAtMs = nowMs;
  }

  const calmDelta = (buffs.calmRegenPerMin / 60) * dt;

  const nextHotel: HotelState = {
    ...hotel,
    rooms,
    guests: remainingGuests,
    staffPositions,
    elevatorFloor,
    totalCheckouts,
    reputation,
    floatingPopups: popups.slice(-12),
    reviews,
    financialHistory,
    currentCycleLedger,
    cycleElapsedSec,
    hotelDay,
    floorLitter,
    autonomousSpawnCooldownSec: spawnCooldown,
    lastAutosaveAtMs,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return {
    hotel: nextHotel,
    beansEarned,
    cycleBeanDelta,
    calmDelta,
    cycleClosed,
    autosaveTriggered,
  };
}
