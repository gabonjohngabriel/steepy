import { describe, expect, it } from 'vitest';
import {
  AMENITY_VISIT_DURATION_SEC,
  CYCLE_DURATION_SEC,
  DEFAULT_HOTEL_COLOR_THEME,
  ELEVATOR_CAPACITY_T1,
  ELEVATOR_CAPACITY_T2,
  ELEVATOR_UPGRADE_COST,
  FLOOR_UNLOCK_COSTS,
  FLUFF_ROOM_BEANS,
  HOTEL_COLOR_PRESETS,
  HOTEL_MAX_ROOM_LEVEL,
  HOTEL_ROOM_CATALOG,
  HOTEL_STAFF_CATALOG,
  HOTEL_STAFF_ROLE_CATALOG,
  LITTER_CLEAN_BEANS,
  LOAN_INTEREST_RATE,
  MAX_AMENITY_VISITORS,
  MAX_DESK_QUEUE,
  MAX_FINANCIAL_HISTORY,
  MAX_HOTEL_FLOORS,
  MAX_REVIEWS,
  MAX_SLOTS_PER_FLOOR,
  MIN_SLOTS_PER_FLOOR,
  REPAIR_NEEDED_CONDITION,
  ROOM_BELL_TIMEOUT_SEC,
  ROOM_LEVEL_MULTIPLIER,
  ROOM_UPGRADE_COSTS,
  WING_EXPANSION_COSTS,
  borrowHotelLoan,
  buildHotelRoom,
  certifyHotelStar,
  checkInHotelGuest,
  computeHotelBuffs,
  computeHotelOccupancy,
  computeHotelStars,
  computeMorningHotelBonus,
  computeRoomStatusLight,
  createInitialHotelState,
  demolishHotelRoom,
  expandElevatorShaft,
  expandHorizontalWing,
  fireStaffMember,
  fluffHotelRoom,
  getConditionPayoutMultiplier,
  getElevatorShaftCost,
  getFloorUnlockCost,
  getLoanLimit,
  getNextCertificationStatus,
  getWingExpansionCost,
  hireHotelStaff,
  hireStaffRole,
  isGuestAmenityType,
  isGuestBedroomType,
  isStaffUtilityRoomType,
  migrateHotelState,
  recordHotelCafeSynergy,
  repairHotelRoom,
  repayHotelLoan,
  sendCafeGuestToHotel,
  setHotelColorTheme,
  stepHotelSimulation,
  swapHotelRoomType,
  unlockNextFloor,
  upgradeElevator,
  upgradeHotelRoom,
} from '../hotelEngine';

describe('hotelEngine (Automated Sideline Tycoon Engine)', () => {
  it('initializes with 2 floors, 3 slots/floor, 2 rest_rooms + 1 open slot, starter receptionist, rep 480, 1★ certified', () => {
    const hotel = createInitialHotelState();
    expect(hotel.hotelName).toBe('Steepy Hotel');
    expect(hotel.unlockedFloors).toBe(2);
    expect(hotel.slotsPerFloor).toBe(MIN_SLOTS_PER_FLOOR);
    expect(hotel.elevatorMaxFloor).toBe(2);
    expect(hotel.elevatorTier).toBe(1);
    expect(hotel.reputation).toBe(480);
    expect(hotel.certifiedStars).toBe(1);
    expect(hotel.rooms.every((r) => r.floor >= 2)).toBe(true);
    expect(hotel.rooms).toHaveLength(3);
    expect(hotel.rooms.map((r) => r.type)).toEqual([
      'rest_room',
      'rest_room',
      null,
    ]);
    expect(hotel.rooms.every((r) => r.level === 1 && r.condition === 100 && r.messLevel === 0 && r.statusLight === 'green')).toBe(true);
    expect(hotel.staffPositions).toHaveLength(1);
    expect(hotel.staffPositions[0].role).toBe('receptionist');
    expect(hotel.loanBalance).toBe(0);
    expect(hotel.loanInterestRate).toBe(LOAN_INTEREST_RATE);
    expect(hotel.reviews).toEqual([]);
    expect(hotel.financialHistory).toEqual([]);
    expect(hotel.floorLitter).toEqual([]);
    expect(HOTEL_ROOM_CATALOG).toHaveLength(12);
    expect(HOTEL_STAFF_ROLE_CATALOG).toHaveLength(3);
    expect(HOTEL_STAFF_CATALOG).toHaveLength(3);
    expect(HOTEL_MAX_ROOM_LEVEL).toBe(3);
  });

  it('builds rooms, upgrades Lv.1->2->3, swaps types, unlocks Floors 3..6, and scales buffs & stars', () => {
    let hotel = createInitialHotelState();

    // Build Quiet Study Lounge on Floor 2 slot 2
    const builtStudy = buildHotelRoom(hotel, 'f2-s2', 'study_lounge');
    expect(builtStudy.ok).toBe(true);
    expect(builtStudy.cost).toBe(75);
    hotel = builtStudy.hotel;

    // Cannot build on an already-occupied slot
    expect(buildHotelRoom(hotel, 'f2-s2', 'breathing_spa').ok).toBe(false);

    // Upgrade Study Lounge Lv.1 -> Lv.2 -> Lv.3
    const baseQuizBonus = computeHotelBuffs(hotel).quizBonusBeans;
    const up2 = upgradeHotelRoom(hotel, 'f2-s2');
    expect(up2.ok).toBe(true);
    expect(up2.cost).toBe(ROOM_UPGRADE_COSTS[1]);
    expect(up2.newLevel).toBe(2);
    hotel = up2.hotel;
    expect(computeHotelBuffs(hotel).quizBonusBeans).toBeGreaterThan(baseQuizBonus);

    const up3 = upgradeHotelRoom(hotel, 'f2-s2');
    expect(up3.ok).toBe(true);
    expect(up3.cost).toBe(ROOM_UPGRADE_COSTS[2]);
    expect(up3.newLevel).toBe(3);
    hotel = up3.hotel;
    expect(ROOM_LEVEL_MULTIPLIER[3]).toBe(1.85);
    expect(upgradeHotelRoom(hotel, 'f2-s2').ok).toBe(false);

    // Swap Floor 2 slot 0 (rest_room) -> breathing_spa (resets to Lv.1 with half-refund credit)
    const swapped = swapHotelRoomType(hotel, 'f2-s0', 'breathing_spa');
    expect(swapped.ok).toBe(true);
    expect(swapped.cost).toBeLessThan(85);
    hotel = swapped.hotel;
    const swappedSlot = hotel.rooms.find((r) => r.id === 'f2-s0')!;
    expect(swappedSlot.type).toBe('breathing_spa');
    expect(swappedSlot.level).toBe(1);

    // Unlock Floor 3 (inherits current slotsPerFloor = 3)
    const floor3 = unlockNextFloor(hotel);
    expect(floor3.ok).toBe(true);
    expect(floor3.cost).toBe(FLOOR_UNLOCK_COSTS[3]);
    expect(floor3.floor).toBe(3);
    hotel = floor3.hotel;
    expect(hotel.rooms).toHaveLength(6);

    // Hire legacy Housekeeper
    const hk = hireHotelStaff(hotel, 'housekeeper');
    expect(hk.ok).toBe(true);
    expect(hk.cost).toBe(70);
    hotel = hk.hotel;
    expect(hireHotelStaff(hotel, 'housekeeper').ok).toBe(false);

    const buffs = computeHotelBuffs(hotel);
    expect(buffs.quizBonusBeans).toBeGreaterThanOrEqual(5);
    expect(buffs.breathBonusCalm).toBe(3);
    expect(buffs.calmRegenPerMin).toBeGreaterThan(1.5);
    expect(computeHotelStars(hotel)).toBeGreaterThan(1.5);

    // Unlock endlessly past legacy MAX_HOTEL_FLOORS (F7, F8)
    for (let f = 4; f <= MAX_HOTEL_FLOORS + 2; f++) {
      const next = unlockNextFloor(hotel);
      expect(next.ok).toBe(true);
      expect(next.floor).toBe(f);
      expect(next.cost).toBe(getFloorUnlockCost(f));
      hotel = next.hotel;
    }
    expect(hotel.unlockedFloors).toBe(8);
  });

  it('expands horizontal wings endlessly (3 -> 4 -> 5 -> 6 -> 7) across all unlocked floors', () => {
    let hotel = unlockNextFloor(createInitialHotelState()).hotel; // 2 floors (f2, f3) x 3 slots = 6
    expect(hotel.slotsPerFloor).toBe(3);
    expect(hotel.rooms).toHaveLength(6);

    const w4 = expandHorizontalWing(hotel);
    expect(w4.ok).toBe(true);
    expect(w4.cost).toBe(WING_EXPANSION_COSTS[4]);
    expect(w4.slotsPerFloor).toBe(4);
    expect(w4.hotel.rooms).toHaveLength(8);
    expect(w4.hotel.rooms.some((r) => r.id === 'f2-s3')).toBe(true);
    expect(w4.hotel.rooms.some((r) => r.id === 'f3-s3')).toBe(true);

    const w5 = expandHorizontalWing(w4.hotel);
    expect(w5.ok).toBe(true);
    expect(w5.cost).toBe(WING_EXPANSION_COSTS[5]);
    expect(w5.slotsPerFloor).toBe(MAX_SLOTS_PER_FLOOR);
    expect(w5.hotel.rooms).toHaveLength(10);
    expect(w5.hotel.rooms.some((r) => r.id === 'f3-s4')).toBe(true);

    const w6 = expandHorizontalWing(w5.hotel);
    expect(w6.ok).toBe(true);
    expect(w6.cost).toBe(getWingExpansionCost(6));
    expect(w6.slotsPerFloor).toBe(6);
    expect(w6.hotel.rooms).toHaveLength(12);
    expect(w6.hotel.rooms.some((r) => r.id === 'f2-s5')).toBe(true);

    const w7 = expandHorizontalWing(w6.hotel);
    expect(w7.ok).toBe(true);
    expect(w7.cost).toBe(getWingExpansionCost(7));
    expect(w7.slotsPerFloor).toBe(7);
    expect(w7.hotel.rooms).toHaveLength(14);
    expect(w7.hotel.rooms.some((r) => r.id === 'f3-s6')).toBe(true);
  });

  it('defines 7 hotel color presets, updates colorTheme, and defaults cleanly on legacy migrations', () => {
    expect(HOTEL_COLOR_PRESETS.map((p) => p.presetId)).toEqual([
      'classic_terracotta',
      'sakura_blossom',
      'matcha_cottage',
      'starlight_indigo',
      'honey_butter',
      'lavender_mist',
      'alpine_pine',
    ]);
    const hotel = createInitialHotelState();
    expect(hotel.colorTheme).toEqual(DEFAULT_HOTEL_COLOR_THEME);

    const sakura = HOTEL_COLOR_PRESETS.find((p) => p.presetId === 'sakura_blossom')!;
    const themed = setHotelColorTheme(hotel, sakura);
    expect(themed.colorTheme.presetId).toBe('sakura_blossom');
    expect(themed.colorTheme.roof).toBe(sakura.roof);

    const tweaked = setHotelColorTheme(themed, { wall: '#AABBCC' });
    expect(tweaked.colorTheme.wall).toBe('#AABBCC');
    expect(tweaked.colorTheme.roof).toBe(sakura.roof);

    const migratedOld = migrateHotelState({ unlockedFloors: 8, slotsPerFloor: 7, rooms: [] });
    expect(migratedOld.unlockedFloors).toBe(8);
    expect(migratedOld.slotsPerFloor).toBe(7);
    expect(migratedOld.colorTheme).toEqual(DEFAULT_HOTEL_COLOR_THEME);
  });

  it('expands elevator shaft per floor and upgrades elevator tier 1 -> 2 (capacity 5 -> 8)', () => {
    let hotel = createInitialHotelState();
    // Already reaches unlocked floor 2
    expect(expandElevatorShaft(hotel).ok).toBe(false);

    // Unlock floor 3 -> shaft can expand to 3
    hotel = unlockNextFloor(hotel).hotel;
    const shaft3 = expandElevatorShaft(hotel);
    expect(shaft3.ok).toBe(true);
    expect(shaft3.cost).toBe(getElevatorShaftCost(3));
    expect(shaft3.elevatorMaxFloor).toBe(3);
    hotel = shaft3.hotel;

    // Fresh 1★ hotel cannot upgrade elevator
    const fresh = createInitialHotelState();
    expect(upgradeElevator(fresh).ok).toBe(false);

    // At 2★ certified (or stars >= 2), upgrade succeeds
    const star2 = { ...hotel, certifiedStars: 2 as const, stars: 2 };
    const up = upgradeElevator(star2);
    expect(up.ok).toBe(true);
    expect(up.cost).toBe(ELEVATOR_UPGRADE_COST);
    expect(up.elevatorTier).toBe(2);
    expect(up.capacity).toBe(ELEVATOR_CAPACITY_T2);
    expect(ELEVATOR_CAPACITY_T1).toBe(5);
    expect(upgradeElevator(up.hotel).ok).toBe(false);
  });

  it('demolishes built room with 50% refund and safely clears occupying guest', () => {
    let hotel = createInitialHotelState();
    const sent = sendCafeGuestToHotel(hotel, 'hedgehog', 'Pip', 1000);
    expect(sent.ok).toBe(true);
    const checked = checkInHotelGuest(sent.hotel, sent.hotel.guests[0].id);
    expect(checked.ok).toBe(true);
    hotel = checked.hotel;

    const targetRoomId = checked.roomId!;
    expect(hotel.rooms.find((r) => r.id === targetRoomId)?.occupantGuestId).not.toBeNull();
    expect(hotel.guests).toHaveLength(1);

    const dem = demolishHotelRoom(hotel, targetRoomId);
    expect(dem.ok).toBe(true);
    expect(dem.refund).toBe(22); // floor(45 * 0.5)
    expect(dem.hotel.rooms.find((r) => r.id === targetRoomId)?.type).toBeNull();
    expect(dem.hotel.guests).toHaveLength(0);

    // Cannot demolish an already-empty slot
    expect(demolishHotelRoom(dem.hotel, targetRoomId).ok).toBe(false);
  });

  it('sendCafeGuestToHotel does NOT lock occupantGuestId prematurely and Receptionist auto-checks in without timeout eviction', () => {
    let hotel = createInitialHotelState();
    const sent = sendCafeGuestToHotel(hotel, 'rabbit', 'Mochi the Rabbit', 5000);
    expect(sent.ok).toBe(true);
    hotel = sent.hotel;

    expect(hotel.guests).toHaveLength(1);
    expect(hotel.guests[0].phase).toBe('awaiting_checkin');
    expect(hotel.guests[0].targetRoomId).toBe('');
    // No premature room lock!
    expect(hotel.rooms.every((r) => r.occupantGuestId === null)).toBe(true);

    // Cap at MAX_DESK_QUEUE (2)
    const s2 = sendCafeGuestToHotel(hotel, 'fox', 'Clover', 6000);
    expect(s2.ok).toBe(true);
    hotel = s2.hotel;
    expect(hotel.guests[1].deskSlotIndex).toBe(1);
    expect(hotel.rooms.every((r) => r.occupantGuestId === null)).toBe(true);

    const s3 = sendCafeGuestToHotel(hotel, 'bear', 'Bramble', 7000);
    expect(s3.ok).toBe(false);
    expect(MAX_DESK_QUEUE).toBe(2);

    // Starter receptionist auto-checks guests in after 2.0s (no eviction!)
    hotel = stepHotelSimulation(hotel, 2.2, {
      paused: false,
      hasQuizMaterial: false,
      nowMs: 8000,
    }).hotel;
    expect(hotel.guests).toHaveLength(2);
    expect(hotel.guests.every((g) => g.phase !== 'awaiting_checkin')).toBe(true);
    expect(hotel.rooms.filter((r) => r.occupantGuestId !== null)).toHaveLength(2);
  });

  it('completely freezes simulation when paused === true or speed === 0', () => {
    const hotel = createInitialHotelState();
    const pausedOut = stepHotelSimulation(hotel, 120, {
      paused: true,
      hasQuizMaterial: true,
      nowMs: 99_999,
    });
    expect(pausedOut.hotel).toBe(hotel);
    expect(pausedOut.beansEarned).toBe(0);
    expect(pausedOut.cycleBeanDelta).toBe(0);
    expect(pausedOut.cycleClosed).toBe(false);

    const stopped = { ...hotel, speed: 0 as const };
    const stoppedOut = stepHotelSimulation(stopped, 120, {
      paused: false,
      hasQuizMaterial: true,
      nowMs: 99_999,
    });
    expect(stoppedOut.hotel).toBe(stopped);
  });

  it('hireStaffRole & fireStaffMember work, and Maid cleans dirty rooms/litter while Engineer repairs worn rooms', () => {
    let hotel = createInitialHotelState();
    const maidRes = hireStaffRole(hotel, 'maid', 1000);
    expect(maidRes.ok).toBe(true);
    expect(maidRes.cost).toBe(70);
    expect(maidRes.member.role).toBe('maid');
    hotel = maidRes.hotel;

    const engRes = hireStaffRole(hotel, 'engineer', 1100);
    expect(engRes.ok).toBe(true);
    expect(engRes.cost).toBe(85);
    expect(engRes.member.role).toBe('engineer');
    hotel = engRes.hotel;

    // Make room 0 dirty and room 1 worn + drop floor litter on floor 2
    hotel = {
      ...hotel,
      autonomousSpawnCooldownSec: 999,
      rooms: hotel.rooms.map((r, i) =>
        i === 0
          ? { ...r, needsFluff: true, messLevel: 65, statusLight: 'yellow' as const }
          : i === 1
            ? { ...r, condition: 40, statusLight: 'yellow' as const }
            : r
      ),
      floorLitter: [{ id: 'lit-1', floor: 2, x: 0.5 }],
    };

    expect(computeRoomStatusLight(hotel.rooms[0])).toBe('yellow');
    expect(computeRoomStatusLight({ type: 'rest_room', needsFluff: false, messLevel: 0, condition: 20 })).toBe('red');

    let earned = 0;
    for (let i = 0; i < 15; i++) {
      const out = stepHotelSimulation(hotel, 0.5, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 2000 + i * 500,
      });
      hotel = out.hotel;
      earned += out.beansEarned;
    }

    expect(hotel.rooms[0].needsFluff).toBe(false);
    expect(hotel.rooms[0].messLevel).toBe(0);
    expect(hotel.rooms[0].statusLight).toBe('green');
    expect(hotel.rooms[1].condition).toBe(100);
    expect(hotel.rooms[1].statusLight).toBe('green');
    expect(hotel.floorLitter).toHaveLength(0);
    expect(earned).toBeGreaterThanOrEqual(FLUFF_ROOM_BEANS + LITTER_CLEAN_BEANS);

    // Fire engineer
    const fired = fireStaffMember(hotel, engRes.member.instanceId);
    expect(fired.ok).toBe(true);
    expect(fired.hotel.staffPositions.some((s) => s.instanceId === engRes.member.instanceId)).toBe(false);
    expect(fireStaffMember(fired.hotel, 'nonexistent').ok).toBe(false);
  });

  it('spawns autonomous guests, generates stay reviews, updates reputation within 0..1000, and fades bells', () => {
    let hotel = {
      ...createInitialHotelState(),
      autonomousSpawnCooldownSec: 0.5,
    };

    let totalBeans = 0;
    let sawBell = false;
    for (let i = 0; i < 90; i++) {
      const out = stepHotelSimulation(hotel, 1, {
        paused: false,
        hasQuizMaterial: true,
        nowMs: 1000 + i * 1000,
        rng: () => 0.1,
      });
      hotel = out.hotel;
      totalBeans += out.beansEarned;
      if (hotel.rooms.some((r) => r.quizBellActive)) sawBell = true;
    }

    expect(totalBeans).toBeGreaterThan(0);
    expect(hotel.totalCheckouts).toBeGreaterThanOrEqual(1);
    expect(sawBell).toBe(true);
    expect(hotel.reviews.length).toBeGreaterThanOrEqual(1);
    expect(hotel.reviews.length).toBeLessThanOrEqual(MAX_REVIEWS);
    expect(hotel.reputation).toBeGreaterThanOrEqual(0);
    expect(hotel.reputation).toBeLessThanOrEqual(1000);

    // Bell fades after timeout
    const withBell = {
      ...hotel,
      rooms: hotel.rooms.map((r, idx) =>
        idx === 0 ? { ...r, quizBellActive: true, quizBellElapsedSec: 0 } : r
      ),
    };
    const afterFade = stepHotelSimulation(withBell, ROOM_BELL_TIMEOUT_SEC + 1, {
      paused: false,
      hasQuizMaterial: false,
      nowMs: 200_000,
    });
    expect(afterFade.hotel.rooms[0].quizBellActive).toBe(false);

    // Reputation clamped at 0..1000 via recordHotelCafeSynergy
    const high = recordHotelCafeSynergy(hotel, 25, 9999);
    expect(high.reputation).toBe(1000);
    expect(high.currentCycleLedger.cafeIncome).toBeGreaterThanOrEqual(25);
    const low = recordHotelCafeSynergy(hotel, 0, -9999);
    expect(low.reputation).toBe(0);
  });

  it('tracks occupancy, loans, cycle accounting, and financialHistory capped at MAX_FINANCIAL_HISTORY', () => {
    let hotel = createInitialHotelState();
    expect(computeHotelOccupancy(hotel)).toEqual({
      occupied: 0,
      totalBuilt: 2,
      pct: 0,
    });

    // Borrow within 1★ limit (400)
    expect(getLoanLimit(1)).toBe(400);
    const badBorrow = borrowHotelLoan(hotel, 500, 100);
    expect(badBorrow.ok).toBe(false);

    const b = borrowHotelLoan(hotel, 200, 100);
    expect(b.ok).toBe(true);
    expect(b.newBalance).toBe(200);
    hotel = b.hotel;

    // Advance one full cycle (45s) at speed 1
    hotel = recordHotelCafeSynergy(hotel, 40, 0);
    const out = stepHotelSimulation(hotel, CYCLE_DURATION_SEC, {
      paused: false,
      hasQuizMaterial: false,
      nowMs: 50_000,
    });
    expect(out.cycleClosed).toBe(true);
    expect(out.hotel.hotelDay).toBe(2);
    expect(out.hotel.financialHistory).toHaveLength(1);
    const cycle = out.hotel.financialHistory[0];
    expect(cycle.staffSalaries).toBe(22); // starter receptionist
    expect(cycle.roomUpkeep).toBe(8); // 2 rest_rooms * 4
    expect(cycle.loanInterest).toBe(20); // 200 * 0.10
    expect(cycle.cafeIncome).toBe(40);
    expect(out.cycleBeanDelta).toBe(-(22 + 8 + 20));
    expect(cycle.netProfit).toBe(40 - 50);

    // Repay loan
    const rep = repayHotelLoan(out.hotel, 150, 100);
    expect(rep.ok).toBe(true);
    expect(rep.repaid).toBe(100); // capped at currentBeans
    expect(rep.newBalance).toBe(100);

    // Cap financialHistory at MAX_FINANCIAL_HISTORY
    let looped = out.hotel;
    for (let i = 0; i < MAX_FINANCIAL_HISTORY + 5; i++) {
      looped = stepHotelSimulation(looped, CYCLE_DURATION_SEC, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 100_000 + i * 1000,
      }).hotel;
    }
    expect(looped.financialHistory).toHaveLength(MAX_FINANCIAL_HISTORY);
  });

  it('evaluates certification gates and promotes 1★ -> 2★ when all requirements are met', () => {
    let hotel = createInitialHotelState();
    const notReady = getNextCertificationStatus(hotel, 100);
    expect(notReady.currentStars).toBe(1);
    expect(notReady.nextStars).toBe(2);
    expect(notReady.canCertify).toBe(false);
    expect(certifyHotelStar(hotel, 100).ok).toBe(false);

    // Meet 2★ gates: rep >= 520, treasury >= 150, rooms >= 3, 1+ non-room amenity
    hotel = buildHotelRoom(hotel, 'f2-s2', 'tea_lounge').hotel;
    hotel = { ...hotel, reputation: 540 };
    const ready = getNextCertificationStatus(hotel, 200);
    expect(ready.canCertify).toBe(true);
    expect(ready.overallPct).toBe(100);

    const cert = certifyHotelStar(hotel, 200);
    expect(cert.ok).toBe(true);
    expect(cert.newStars).toBe(2);
    expect(cert.hotel.certifiedStars).toBe(2);
    expect(cert.hotel.stars).toBeGreaterThanOrEqual(2);
  });

  it('migrates legacy persisted HotelState objects cleanly without losing rooms/checkouts/stars', () => {
    const legacy = {
      hotelName: 'Legacy Inn',
      unlockedFloors: 3,
      rooms: [
        { id: 'f2-s0', floor: 2, slotIndex: 0, type: 'rest_room', level: 2, needsFluff: true, occupantGuestId: null, quizBellActive: false, quizBellElapsedSec: 0 },
        { id: 'f2-s1', floor: 2, slotIndex: 1, type: 'study_lounge', level: 1, needsFluff: false, occupantGuestId: null, quizBellActive: false, quizBellElapsedSec: 0 },
        { id: 'f2-s2', floor: 2, slotIndex: 2, type: null, level: 1, needsFluff: false, occupantGuestId: null, quizBellActive: false, quizBellElapsedSec: 0 },
        { id: 'f2-s3', floor: 2, slotIndex: 3, type: null, level: 1, needsFluff: false, occupantGuestId: null, quizBellActive: false, quizBellElapsedSec: 0 },
      ],
      guests: [],
      hiredStaff: ['housekeeper'],
      staffPositions: [{ id: 'housekeeper', name: 'Pippa', role: 'Auto-Fluff', floor: 2, x: 0.25, targetRoomId: null }],
      elevatorFloor: 2,
      speed: 2,
      stars: 2.5,
      totalCheckouts: 14,
      totalHotelQuizzes: 5,
      floatingPopups: [],
    };

    const migrated = migrateHotelState(legacy);
    expect(migrated.hotelName).toBe('Legacy Inn');
    expect(migrated.unlockedFloors).toBe(3);
    expect(migrated.slotsPerFloor).toBe(4);
    expect(migrated.elevatorMaxFloor).toBe(3);
    expect(migrated.elevatorTier).toBe(1);
    expect(migrated.totalCheckouts).toBe(14);
    expect(migrated.totalHotelQuizzes).toBe(5);
    expect(migrated.certifiedStars).toBe(2);
    expect(migrated.rooms[0].level).toBe(2);
    expect(migrated.rooms[0].messLevel).toBe(65);
    expect(migrated.rooms[0].statusLight).toBe('yellow');
    expect(migrated.staffPositions[0].role).toBe('maid');
    expect(migrated.staffPositions[0].instanceId).toBeTruthy();
    expect(migrated.reviews).toEqual([]);
    expect(migrated.financialHistory).toEqual([]);
    expect(migrated.floorLitter).toEqual([]);
  });

  it('computes warm non-punitive Morning Hotel Bonus across sleep qualities and manual fluffHotelRoom', () => {
    const hotel = createInitialHotelState();
    const rested = computeMorningHotelBonus(hotel, 'rested', true);
    const tired = computeMorningHotelBonus(hotel, 'tired', false);
    expect(rested).toBeGreaterThan(tired);
    expect(tired).toBeGreaterThanOrEqual(8);

    const dirty = {
      ...hotel,
      rooms: hotel.rooms.map((r, i) =>
        i === 0 ? { ...r, needsFluff: true, messLevel: 65, statusLight: 'yellow' as const } : r
      ),
    };
    const fluffed = fluffHotelRoom(dirty, 'f2-s0', 55_000);
    expect(fluffed.ok).toBe(true);
    expect(fluffed.beansEarned).toBe(FLUFF_ROOM_BEANS);
    expect(fluffed.hotel.rooms[0].needsFluff).toBe(false);
    expect(fluffed.hotel.rooms[0].messLevel).toBe(0);
    expect(fluffed.hotel.rooms[0].statusLight).toBe('green');
  });

  it('repairHotelRoom restores worn rooms to 100%, resets statusLight to green, appends popup, and rejects empty/100% slots', () => {
    expect(REPAIR_NEEDED_CONDITION).toBe(65);

    let hotel = createInitialHotelState();
    // Already 100% condition -> ok: false
    const alreadyFull = repairHotelRoom(hotel, 'f2-s0', 1000);
    expect(alreadyFull.ok).toBe(false);
    expect(alreadyFull.repairedDelta).toBe(0);

    // Empty slot -> ok: false
    const emptySlot = repairHotelRoom(hotel, 'f2-s2', 1000);
    expect(emptySlot.ok).toBe(false);
    expect(emptySlot.repairedDelta).toBe(0);

    // Worn room at 18% condition -> restores to 100%, statusLight green, popup appended
    hotel = {
      ...hotel,
      rooms: hotel.rooms.map((r, i) =>
        i === 0 ? { ...r, condition: 18, statusLight: 'red' as const } : r
      ),
    };
    const repaired = repairHotelRoom(hotel, 'f2-s0', 12_345);
    expect(repaired.ok).toBe(true);
    expect(repaired.cost).toBe(17);
    expect(repaired.repairedDelta).toBe(82);
    expect(repaired.hotel.rooms[0].condition).toBe(100);
    expect(repaired.hotel.rooms[0].statusLight).toBe('green');
    expect(repaired.hotel.floatingPopups).toHaveLength(1);
    expect(repaired.hotel.floatingPopups[0]).toMatchObject({
      roomId: 'f2-s0',
      floor: 2,
      slotIndex: 0,
      amount: -17,
      label: '🔧 Repaired (-17)',
      createdAtMs: 12_345,
    });
    // Fails cleanly when availableBeans < repair cost
    const tooPoor = repairHotelRoom(hotel, 'f2-s0', 12_346, 5);
    expect(tooPoor.ok).toBe(false);
    expect(tooPoor.cost).toBe(17);
  });

  it('allows guests into <30% condition rooms with reduced payout/review impact and still prefers healthier rooms first', () => {
    expect(getConditionPayoutMultiplier(100)).toBe(1.0);
    expect(getConditionPayoutMultiplier(65)).toBe(1.0);
    expect(getConditionPayoutMultiplier(64)).toBe(0.85);
    expect(getConditionPayoutMultiplier(30)).toBe(0.85);
    expect(getConditionPayoutMultiplier(29)).toBe(0.6);
    expect(getConditionPayoutMultiplier(18)).toBe(0.6);

    // All rooms worn at 18%
    let wornHotel: ReturnType<typeof createInitialHotelState> = {
      ...createInitialHotelState(),
      autonomousSpawnCooldownSec: 0.1,
      rooms: createInitialHotelState().rooms.map((r) =>
        r.type === 'rest_room' ? { ...r, condition: 18, statusLight: 'red' as const } : r
      ),
    };

    // sendCafeGuestToHotel & checkInHotelGuest succeed (zero soft-lock)
    const sent = sendCafeGuestToHotel(wornHotel, 'hedgehog', 'Pip', 1000);
    expect(sent.ok).toBe(true);
    const checked = checkInHotelGuest(sent.hotel, sent.hotel.guests[0].id);
    expect(checked.ok).toBe(true);
    expect(checked.roomId).toBeTruthy();

    // Autonomous spawn also works when all rooms are < 30%
    let sim = { ...wornHotel, autonomousSpawnCooldownSec: 0.1 };
    let totalEarned = 0;
    let sawAutonomousGuest = false;
    for (let i = 0; i < 65; i++) {
      const out = stepHotelSimulation(sim, 1, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 2000 + i * 1000,
        rng: () => 0.1,
      });
      sim = out.hotel;
      totalEarned += out.beansEarned;
      if (sim.guests.length > 0) sawAutonomousGuest = true;
    }
    expect(sawAutonomousGuest).toBe(true);
    expect(sim.totalCheckouts).toBeGreaterThanOrEqual(1);
    // Payout is reduced (rest_room stayBeans 10 * 0.6 = 6 >= 6)
    expect(totalEarned).toBeGreaterThanOrEqual(6);
    expect(sim.reviews.length).toBeGreaterThanOrEqual(1);
    expect(sim.reviews.some((r) => r.sentiment === 'negative' || r.rating <= 2)).toBe(true);
    expect(sim.reputation).toBeLessThan(480 + 10 * sim.totalCheckouts);

    // Healthier room is still picked first when available
    let mixedHotel = createInitialHotelState();
    mixedHotel = {
      ...mixedHotel,
      rooms: mixedHotel.rooms.map((r, i) =>
        i === 0
          ? { ...r, condition: 18, statusLight: 'red' as const }
          : i === 1
            ? { ...r, condition: 88, statusLight: 'green' as const }
            : r
      ),
    };
    const sentMixed = sendCafeGuestToHotel(mixedHotel, 'fox', 'Clover', 3000);
    expect(sentMixed.ok).toBe(true);
    const checkedMixed = checkInHotelGuest(sentMixed.hotel, sentMixed.hotel.guests[0].id);
    expect(checkedMixed.ok).toBe(true);
    expect(checkedMixed.roomId).toBe('f2-s1');
  });

  it('scales guest arrivals and earns net-positive profit across a 45s cycle in a maintained 15-room hotel', () => {
    // Build a 15-room hotel: 3 guest floors (2, 3, 4) x 5 slots, elevator reaches floor 4
    let hotel = createInitialHotelState();
    hotel = unlockNextFloor(hotel).hotel; // floor 3
    hotel = unlockNextFloor(hotel).hotel; // floor 4
    hotel = expandHorizontalWing(hotel).hotel; // 4 slots
    hotel = expandHorizontalWing(hotel).hotel; // 5 slots
    hotel = expandElevatorShaft(hotel).hotel; // elevatorMaxFloor 3
    hotel = expandElevatorShaft(hotel).hotel; // elevatorMaxFloor 4
    hotel = upgradeElevator({ ...hotel, certifiedStars: 2, stars: 2 }).hotel;

    // Fill all 15 slots with 10 bedrooms and 5 shared amenities/utility rooms
    const layout = [
      'rest_room', 'rest_room', 'rest_room', 'study_lounge', 'tea_lounge',
      'rest_room', 'rest_room', 'rest_room', 'laundry_room', 'linen_closet',
      'rest_room', 'rest_room', 'rest_room', 'rest_room', 'breathing_spa',
    ] as const;
    hotel.rooms.forEach((r, idx) => {
      if (r.type === null) {
        const res = buildHotelRoom(hotel, r.id, layout[idx]);
        if (res.ok) hotel = res.hotel;
      }
    });

    // Hire 1 Maid + 1 Engineer (already has 1 Receptionist)
    hotel = hireStaffRole(hotel, 'maid', 1000).hotel;
    hotel = hireStaffRole(hotel, 'engineer', 1100).hotel;
    hotel = { ...hotel, autonomousSpawnCooldownSec: 0.2 };

    // Warm up one cycle so guests populate rooms, then measure a full 45s cycle
    let maxConcurrentGuests = 0;
    for (let i = 0; i < CYCLE_DURATION_SEC * 2; i++) {
      const out = stepHotelSimulation(hotel, 1, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 10_000 + i * 1000,
        rng: () => 0.2,
      });
      hotel = out.hotel;
      maxConcurrentGuests = Math.max(maxConcurrentGuests, hotel.guests.length);
    }

    expect(maxConcurrentGuests).toBeGreaterThanOrEqual(5);
    expect(hotel.financialHistory.length).toBeGreaterThanOrEqual(2);
    const secondCycle = hotel.financialHistory[1];
    expect(secondCycle.netProfit).toBeGreaterThan(0);
  });

  it('partitions room types cleanly into bedrooms, staff utility, and shared guest amenities', () => {
    expect(MAX_AMENITY_VISITORS).toBe(3);
    expect(AMENITY_VISIT_DURATION_SEC).toBe(6.5);

    const bedrooms = HOTEL_ROOM_CATALOG.filter((r) => isGuestBedroomType(r.type)).map((r) => r.type);
    const utilities = HOTEL_ROOM_CATALOG.filter((r) => isStaffUtilityRoomType(r.type)).map((r) => r.type);
    const amenities = HOTEL_ROOM_CATALOG.filter((r) => isGuestAmenityType(r.type)).map((r) => r.type);

    expect(bedrooms.sort()).toEqual(['deluxe_room', 'rest_room', 'starlight_suite']);
    expect(utilities).toEqual(['linen_closet']);
    expect(amenities.sort()).toEqual([
      'breathing_spa',
      'herbal_sauna',
      'laundry_room',
      'music_lounge',
      'observatory',
      'ramen_nook',
      'study_lounge',
      'tea_lounge',
    ]);

    for (const item of HOTEL_ROOM_CATALOG) {
      const count =
        (isGuestBedroomType(item.type) ? 1 : 0) +
        (isStaffUtilityRoomType(item.type) ? 1 : 0) +
        (isGuestAmenityType(item.type) ? 1 : 0);
      expect(count).toBe(1);
    }

    expect(isGuestBedroomType(null)).toBe(false);
    expect(isGuestBedroomType('lobby')).toBe(false);
    expect(isStaffUtilityRoomType(null)).toBe(false);
    expect(isStaffUtilityRoomType('lobby')).toBe(false);
    expect(isGuestAmenityType(null)).toBe(false);
    expect(isGuestAmenityType('lobby')).toBe(false);
  });

  it('never checks guests into non-bedrooms and counts only bedrooms in computeHotelOccupancy', () => {
    let hotel = createInitialHotelState();
    // Build a laundry_room on Floor 2 slot 2 -> totalBuilt bedrooms must stay 2!
    hotel = buildHotelRoom(hotel, 'f2-s2', 'laundry_room').hotel;
    // Also swap bedrooms to non-bedrooms on a new floor to test all non-bedroom types
    hotel = unlockNextFloor(hotel).hotel;
    hotel = expandElevatorShaft(hotel).hotel;
    hotel = buildHotelRoom(hotel, 'f3-s0', 'linen_closet').hotel;
    hotel = buildHotelRoom(hotel, 'f3-s1', 'breathing_spa').hotel;
    hotel = buildHotelRoom(hotel, 'f3-s2', 'tea_lounge').hotel;
    hotel = { ...hotel, certifiedStars: 2, stars: 2 };
    hotel = unlockNextFloor(hotel).hotel;
    hotel = expandElevatorShaft(hotel).hotel;
    hotel = buildHotelRoom(hotel, 'f4-s0', 'herbal_sauna').hotel;
    hotel = buildHotelRoom(hotel, 'f4-s1', 'study_lounge').hotel;
    hotel = buildHotelRoom(hotel, 'f4-s2', 'ramen_nook').hotel;

    expect(computeHotelOccupancy(hotel)).toEqual({
      occupied: 0,
      totalBuilt: 2,
      pct: 0,
    });

    // Replace both rest_rooms with non-bedrooms -> ZERO guests can check in!
    let noBedroomHotel = swapHotelRoomType(hotel, 'f2-s0', 'laundry_room').hotel;
    noBedroomHotel = swapHotelRoomType(noBedroomHotel, 'f2-s1', 'linen_closet').hotel;
    expect(computeHotelOccupancy(noBedroomHotel)).toEqual({
      occupied: 0,
      totalBuilt: 0,
      pct: 0,
    });
    expect(sendCafeGuestToHotel(noBedroomHotel, 'hedgehog', 'Pip', 1000).ok).toBe(false);

    // Even if a guest awaits check-in targeting a non-bedroom directly, checkInHotelGuest refuses non-bedrooms
    const forcedGuest = {
      ...noBedroomHotel,
      guests: [
        {
          id: 'g-bad',
          visitorId: 'hedgehog' as const,
          name: 'Pip',
          targetRoomId: 'f2-s0', // laundry_room
          floor: 1,
          x: 0.08,
          phase: 'awaiting_checkin' as const,
          stayElapsedSec: 0,
          stayDurationSec: 45,
          hasTriggeredBell: false,
        },
      ],
    };
    expect(checkInHotelGuest(forcedGuest, 'g-bad').ok).toBe(false);

    // Autonomous sim spawns 0 guests when only non-bedrooms exist
    const afterStep = stepHotelSimulation(
      { ...noBedroomHotel, autonomousSpawnCooldownSec: 0.05 },
      5,
      { paused: false, hasQuizMaterial: true, nowMs: 5000 }
    );
    expect(afterStep.hotel.guests).toHaveLength(0);
    expect(afterStep.hotel.rooms.every((r) => r.occupantGuestId === null && !r.quizBellActive)).toBe(true);
  });

  it('never sends guests to linen_closet utility room', () => {
    let hotel = createInitialHotelState();
    hotel = buildHotelRoom(hotel, 'f2-s2', 'linen_closet').hotel;
    const sent = sendCafeGuestToHotel(hotel, 'fox', 'Clover', 1000);
    hotel = checkInHotelGuest(sent.hotel, sent.hotel.guests[0].id).hotel;

    // Place guest staying in bedroom past trip threshold
    hotel = {
      ...hotel,
      autonomousSpawnCooldownSec: 999,
      guests: hotel.guests.map((g) => ({
        ...g,
        phase: 'staying' as const,
        floor: 2,
        x: 0.14,
        stayElapsedSec: g.stayDurationSec * 0.4,
        maxAmenityTrips: 2,
      })),
    };

    for (let i = 0; i < 40; i++) {
      hotel = stepHotelSimulation(hotel, 0.5, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 2000 + i * 500,
        rng: () => 0.1,
      }).hotel;
      expect(hotel.guests.every((g) => g.activeAmenityRoomId !== 'f2-s2')).toBe(true);
    }
  });

  it('physically walks same-floor to laundry_room, keeps bedroom ownership, earns popup Beans, and returns before checkout', () => {
    let hotel = createInitialHotelState();
    hotel = buildHotelRoom(hotel, 'f2-s2', 'laundry_room').hotel;
    const sent = sendCafeGuestToHotel(hotel, 'hedgehog', 'Pip', 1000);
    const checked = checkInHotelGuest(sent.hotel, sent.hotel.guests[0].id);
    hotel = checked.hotel;
    const bedroomId = checked.roomId!;
    const guestId = hotel.guests[0].id;

    hotel = {
      ...hotel,
      autonomousSpawnCooldownSec: 999,
      guests: hotel.guests.map((g) => ({
        ...g,
        phase: 'staying' as const,
        floor: 2,
        x: 0.14,
        stayElapsedSec: g.stayDurationSec * 0.31,
        maxAmenityTrips: 1,
      })),
    };

    let sawWalkingToAmenity = false;
    let sawUsingAmenity = false;
    let sawServicePopupOverLaundry = false;
    let sawReturnToBedroom = false;
    let sawBedroomOwnedDuringAmenity = false;
    let serviceEarned = 0;

    for (let i = 0; i < 120; i++) {
      const out = stepHotelSimulation(hotel, 0.5, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 2000 + i * 500,
        rng: () => 0.1,
      });
      hotel = out.hotel;
      serviceEarned += out.beansEarned;
      const g = hotel.guests.find((x) => x.id === guestId);
      const bedroom = hotel.rooms.find((r) => r.id === bedroomId)!;
      if (g?.phase === 'walking_to_amenity') {
        sawWalkingToAmenity = true;
        expect(g.activeAmenityRoomId).toBe('f2-s2');
        expect(bedroom.occupantGuestId).toBe(guestId);
      }
      if (g?.phase === 'using_amenity') {
        sawUsingAmenity = true;
        if (bedroom.occupantGuestId === guestId) {
          sawBedroomOwnedDuringAmenity = true;
        }
      }
      if (sawUsingAmenity && g?.phase === 'walking_to_room') {
        sawReturnToBedroom = true;
      }
      if (hotel.floatingPopups.some((p) => p.roomId === 'f2-s2' && p.amount > 0)) {
        sawServicePopupOverLaundry = true;
      }
      if (hotel.totalCheckouts >= 1) break;
    }

    expect(sawWalkingToAmenity).toBe(true);
    expect(sawUsingAmenity).toBe(true);
    expect(sawBedroomOwnedDuringAmenity).toBe(true);
    expect(sawServicePopupOverLaundry).toBe(true);
    expect(sawReturnToBedroom).toBe(true);
    expect(serviceEarned).toBeGreaterThanOrEqual(6);
    const laundry = hotel.rooms.find((r) => r.id === 'f2-s2')!;
    // Lively community guests visit laundry 2+ times per stay!
    expect(laundry.visitsCount).toBeGreaterThanOrEqual(1);
    expect(laundry.totalEarned).toBeGreaterThanOrEqual(6);
    expect(laundry.messLevel).toBeGreaterThanOrEqual(12);
    expect(laundry.condition).toBeLessThanOrEqual(98);
    expect(hotel.totalCheckouts).toBe(1);
  });

  it('rides elevator cross-floor from Floor 2 bedroom to Floor 3 amenity and back down to Floor 2', () => {
    let hotel = createInitialHotelState();
    hotel = unlockNextFloor(hotel).hotel;
    hotel = expandElevatorShaft(hotel).hotel;
    hotel = buildHotelRoom(hotel, 'f3-s1', 'breathing_spa').hotel;

    const sent = sendCafeGuestToHotel(hotel, 'capybara', 'Bibo', 1000);
    const checked = checkInHotelGuest(sent.hotel, sent.hotel.guests[0].id);
    hotel = checked.hotel;
    const guestId = hotel.guests[0].id;
    const bedroomId = checked.roomId!;

    hotel = {
      ...hotel,
      autonomousSpawnCooldownSec: 999,
      elevatorFloor: 2,
      guests: hotel.guests.map((g) => ({
        ...g,
        phase: 'staying' as const,
        floor: 2,
        x: 0.14,
        stayElapsedSec: g.stayDurationSec * 0.32,
        maxAmenityTrips: 1,
      })),
    };

    const phasesSeen = new Set<string>();
    let sawFloor3Spa = false;

    for (let i = 0; i < 120; i++) {
      hotel = stepHotelSimulation(hotel, 0.5, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 2000 + i * 500,
        rng: () => 0.1,
      }).hotel;
      const g = hotel.guests.find((x) => x.id === guestId);
      if (g) {
        phasesSeen.add(g.phase);
        if (g.phase === 'using_amenity' && g.floor === 3 && g.activeAmenityRoomId === 'f3-s1') {
          sawFloor3Spa = true;
          expect(hotel.rooms.find((r) => r.id === bedroomId)?.occupantGuestId).toBe(guestId);
        }
      }
      if (hotel.totalCheckouts >= 1) break;
    }

    expect(phasesSeen.has('going_to_amenity_elevator')).toBe(true);
    expect(phasesSeen.has('riding_to_amenity')).toBe(true);
    expect(phasesSeen.has('walking_to_amenity')).toBe(true);
    expect(phasesSeen.has('using_amenity')).toBe(true);
    expect(phasesSeen.has('returning_from_amenity_elevator')).toBe(true);
    expect(phasesSeen.has('riding_back_to_room')).toBe(true);
    expect(sawFloor3Spa).toBe(true);
    expect(hotel.totalCheckouts).toBe(1);
  });

  it('caps simultaneous amenity visitors at MAX_AMENITY_VISITORS (3) with distinct slot indices 0, 1, 2', () => {
    let hotel = createInitialHotelState();
    hotel = unlockNextFloor(hotel).hotel;
    hotel = expandElevatorShaft(hotel).hotel;
    hotel = buildHotelRoom(hotel, 'f2-s2', 'tea_lounge').hotel; // only amenity in hotel
    hotel = buildHotelRoom(hotel, 'f3-s0', 'rest_room').hotel;
    hotel = buildHotelRoom(hotel, 'f3-s1', 'rest_room').hotel;

    const bedroomIds = ['f2-s0', 'f2-s1', 'f3-s0', 'f3-s1'];
    hotel = {
      ...hotel,
      autonomousSpawnCooldownSec: 999,
      rooms: hotel.rooms.map((r) => {
        const bIdx = bedroomIds.indexOf(r.id);
        return bIdx >= 0 ? { ...r, occupantGuestId: `g-${bIdx}` } : r;
      }),
      guests: bedroomIds.map((rid, idx) => ({
        id: `g-${idx}`,
        visitorId: 'hedgehog' as const,
        name: `Guest ${idx}`,
        targetRoomId: rid,
        floor: idx < 2 ? 2 : 3,
        x: 0.14,
        phase: 'staying' as const,
        stayElapsedSec: 20, // past 32% threshold
        stayDurationSec: 45,
        hasTriggeredBell: false,
        amenityTripsCompleted: 0,
        maxAmenityTrips: 1,
        visitedAmenityRoomIds: [],
      })),
    };

    const out = stepHotelSimulation(hotel, 0.5, {
      paused: false,
      hasQuizMaterial: false,
      nowMs: 5000,
      rng: () => 0.1,
    });
    const visitors = out.hotel.guests.filter((g) => g.activeAmenityRoomId === 'f2-s2');
    expect(visitors).toHaveLength(MAX_AMENITY_VISITORS);
    expect(visitors.map((v) => v.amenitySlotIndex).sort()).toEqual([0, 1, 2]);
    const fourth = out.hotel.guests.find((g) => g.activeAmenityRoomId !== 'f2-s2')!;
    expect(fourth.phase).toBe('staying');
    expect(fourth.activeAmenityRoomId ?? null).toBeNull();
  });

  it('demolishing an amenity mid-visit returns the guest safely to their bedroom', () => {
    let hotel = createInitialHotelState();
    hotel = unlockNextFloor(hotel).hotel;
    hotel = expandElevatorShaft(hotel).hotel;
    hotel = buildHotelRoom(hotel, 'f3-s1', 'breathing_spa').hotel;
    hotel = {
      ...hotel,
      autonomousSpawnCooldownSec: 999,
      rooms: hotel.rooms.map((r) =>
        r.id === 'f2-s0' ? { ...r, occupantGuestId: 'g-spa' } : r
      ),
      guests: [
        {
          id: 'g-spa',
          visitorId: 'capybara',
          name: 'Bibo',
          targetRoomId: 'f2-s0',
          floor: 3,
          x: 0.51,
          phase: 'using_amenity',
          stayElapsedSec: 18,
          stayDurationSec: 45,
          hasTriggeredBell: false,
          activeAmenityRoomId: 'f3-s1',
          amenitySlotIndex: 0,
          amenityElapsedSec: 2,
          amenityDurationSec: AMENITY_VISIT_DURATION_SEC,
          amenityTripsCompleted: 0,
          maxAmenityTrips: 1,
          visitedAmenityRoomIds: [],
        },
      ],
    };

    const dem = demolishHotelRoom(hotel, 'f3-s1');
    expect(dem.ok).toBe(true);
    expect(dem.hotel.guests).toHaveLength(1);
    const returned = dem.hotel.guests[0];
    expect(returned.activeAmenityRoomId).toBeNull();
    expect(returned.amenitySlotIndex).toBeUndefined();
    expect(returned.phase).toBe('returning_from_amenity_elevator');
    expect(dem.hotel.rooms.find((r) => r.id === 'f2-s0')?.occupantGuestId).toBe('g-spa');
  });

  it('migrateHotelState cleans up legacy guests occupying laundry_room or breathing_spa and invalid bells', () => {
    const legacy = {
      hotelName: 'Legacy Spa Inn',
      unlockedFloors: 2,
      rooms: [
        { id: 'f2-s0', floor: 2, slotIndex: 0, type: 'rest_room', level: 1, needsFluff: false, occupantGuestId: 'g-valid', quizBellActive: true, quizBellElapsedSec: 2 },
        { id: 'f2-s1', floor: 2, slotIndex: 1, type: 'laundry_room', level: 1, needsFluff: false, occupantGuestId: 'g-laundry', quizBellActive: true, quizBellElapsedSec: 5 },
        { id: 'f2-s2', floor: 2, slotIndex: 2, type: 'breathing_spa', level: 1, needsFluff: false, occupantGuestId: 'g-spa', quizBellActive: true, quizBellElapsedSec: 3 },
      ],
      guests: [
        { id: 'g-valid', visitorId: 'hedgehog', name: 'Pip', targetRoomId: 'f2-s0', floor: 2, x: 0.14, phase: 'staying', stayElapsedSec: 5, stayDurationSec: 45, hasTriggeredBell: false, activeAmenityRoomId: 'nonexistent-room', amenitySlotIndex: 1 },
        { id: 'g-laundry', visitorId: 'fox', name: 'Clover', targetRoomId: 'f2-s1', floor: 2, x: 0.51, phase: 'staying', stayElapsedSec: 5, stayDurationSec: 45, hasTriggeredBell: false },
        { id: 'g-spa', visitorId: 'rabbit', name: 'Mochi', targetRoomId: 'f2-s2', floor: 2, x: 0.88, phase: 'staying', stayElapsedSec: 5, stayDurationSec: 45, hasTriggeredBell: false },
      ],
    };

    const migrated = migrateHotelState(legacy);
    expect(migrated.rooms.find((r) => r.id === 'f2-s0')?.occupantGuestId).toBe('g-valid');
    expect(migrated.rooms.find((r) => r.id === 'f2-s0')?.quizBellActive).toBe(true);
    expect(migrated.rooms.find((r) => r.id === 'f2-s1')?.occupantGuestId).toBeNull();
    expect(migrated.rooms.find((r) => r.id === 'f2-s1')?.quizBellActive).toBe(false);
    expect(migrated.rooms.find((r) => r.id === 'f2-s2')?.occupantGuestId).toBeNull();
    expect(migrated.rooms.find((r) => r.id === 'f2-s2')?.quizBellActive).toBe(false);
    expect(migrated.guests.map((g) => g.id)).toEqual(['g-valid']);
    expect(migrated.guests[0].activeAmenityRoomId).toBeNull();
    expect(migrated.guests[0].amenitySlotIndex).toBeUndefined();
  });
});
