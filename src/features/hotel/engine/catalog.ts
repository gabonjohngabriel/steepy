import { HOTEL_STAY_DURATION_SEC, ROOM_LEVEL_MULTIPLIER } from './constants';
import type {
  BuildableHotelRoomType,
  HotelBuildCategory,
  HotelRoomType,
  HotelStaffId,
  HotelStaffRole,
} from '../types';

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
