import type {
  HotelBuffs,
  HotelBuildCategory,
  HotelCertificationRequirement,
  HotelCertificationStatus,
  HotelRoomSlot,
  HotelRoomStatusLight,
  HotelState,
} from '../types';
import type { SleepQuality } from '@/features/wellness/types';
import {
  REPAIR_NEEDED_CONDITION,
  clamp,
  isGuestBedroomType,
} from './constants';
import {
  CERTIFICATION_THRESHOLDS,
  getHotelRoomMeta,
  getRoomLevelMultiplier,
} from './catalog';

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
