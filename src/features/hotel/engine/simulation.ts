import type {
  HotelCycleLedger,
  HotelFinancialCycle,
  HotelFloorLitter,
  HotelGuest,
  HotelReview,
  HotelRoomSlot,
  HotelStaffMember,
  HotelState,
} from '../types';
import {
  AMENITY_SOCIAL_BUBBLES,
  AMENITY_VISIT_DURATION_SEC,
  AUTOSAVE_INTERVAL_MS,
  AUTONOMOUS_GUEST_POOL,
  CYCLE_DURATION_SEC,
  ELEVATOR_CAPACITY_T1,
  FLUFF_ROOM_BEANS,
  LITTER_CLEAN_BEANS,
  MAX_REVIEWS,
  ELEVATOR_CAPACITY_T2,
  HALLWAY_SOCIAL_PHRASES,
  HOTEL_STAY_DURATION_SEC,
  MAX_AMENITY_VISITORS,
  MAX_DESK_QUEUE,
  MAX_FINANCIAL_HISTORY,
  REPAIR_NEEDED_CONDITION,
  ROOM_BELL_TIMEOUT_SEC,
  clamp,
  createEmptyLedger,
  getConditionPayoutMultiplier,
  isGuestAmenityType,
  isGuestBedroomType,
  recoverGuestFromMissingAmenity,
} from './constants';
import { getHotelRoomMeta, getRoomLevelMultiplier } from './catalog';
import { computeAutonomousSpawnInterval, slotToNormalizedX } from './stateMigration';
import { computeHotelBuffs, computeHotelOccupancy, computeHotelStars, computeRoomStatusLight } from './buffsAndStars';
import { buildGuestReview } from './guestCheckIn';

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

