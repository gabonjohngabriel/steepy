import { describe, expect, it } from 'vitest';
import {
  FLOOR_UNLOCK_COSTS,
  FLUFF_ROOM_BEANS,
  HOTEL_MAX_ROOM_LEVEL,
  HOTEL_ROOM_CATALOG,
  HOTEL_STAFF_CATALOG,
  MAX_HOTEL_FLOORS,
  ROOM_BELL_TIMEOUT_SEC,
  ROOM_LEVEL_MULTIPLIER,
  ROOM_UPGRADE_COSTS,
  buildHotelRoom,
  checkInHotelGuest,
  computeHotelBuffs,
  computeHotelStars,
  computeMorningHotelBonus,
  createInitialHotelState,
  fluffHotelRoom,
  hireHotelStaff,
  sendCafeGuestToHotel,
  stepHotelSimulation,
  swapHotelRoomType,
  unlockNextFloor,
  upgradeHotelRoom,
} from '../hotelEngine';

describe('hotelEngine (Steepy Hotel v6 — Floor 2..6 + Lv.1..3 upgrades)', () => {
  it('starts on unlockedFloors=2 with zero Floor 1 guest rooms and 2 starter Cozy Rest Rooms + 2 open slots on Floor 2', () => {
    const hotel = createInitialHotelState();
    expect(hotel.hotelName).toBe('Steepy Hotel');
    expect(hotel.unlockedFloors).toBe(2);
    expect(hotel.rooms.every((r) => r.floor >= 2)).toBe(true);
    expect(hotel.rooms.length).toBe(4);
    expect(hotel.rooms.map((r) => r.type)).toEqual([
      'rest_room',
      'rest_room',
      null,
      null,
    ]);
    expect(hotel.rooms.every((r) => r.level === 1)).toBe(true);
    expect(hotel.stars).toBeGreaterThanOrEqual(1);
    expect(HOTEL_ROOM_CATALOG.length).toBe(5);
    expect(HOTEL_STAFF_CATALOG.length).toBe(3);
    expect(HOTEL_MAX_ROOM_LEVEL).toBe(3);
  });

  it('builds rooms, upgrades Lv.1->2->3, swaps room types, unlocks Floors 3..6, and scales buffs & stars', () => {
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

    // Unlock Floor 3
    const floor3 = unlockNextFloor(hotel);
    expect(floor3.ok).toBe(true);
    expect(floor3.cost).toBe(FLOOR_UNLOCK_COSTS[3]);
    expect(floor3.floor).toBe(3);
    hotel = floor3.hotel;
    expect(hotel.rooms.length).toBe(8);

    // Hire Housekeeper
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

    // Unlock up to MAX_HOTEL_FLOORS then reject further unlocks
    for (let f = 4; f <= MAX_HOTEL_FLOORS; f++) {
      const next = unlockNextFloor(hotel);
      expect(next.ok).toBe(true);
      hotel = next.hotel;
    }
    expect(unlockNextFloor(hotel).ok).toBe(false);
  });

  it('computes warm non-punitive Morning Hotel Bonus across all sleep qualities', () => {
    const hotel = createInitialHotelState();
    const rested = computeMorningHotelBonus(hotel, 'rested', true);
    const tired = computeMorningHotelBonus(hotel, 'tired', false);
    expect(rested).toBeGreaterThan(tired);
    expect(tired).toBeGreaterThanOrEqual(8);
  });

  it('steps hotel simulation: guests check in, ride Floor 1 elevator to Floor 2+, ring Room Bell, check out with +Beans & needsFluff, and Housekeeper auto-fluffs', () => {
    let hotel = createInitialHotelState();
    const sent = sendCafeGuestToHotel(hotel, 'hedgehog', 'Pip the Hedgehog', 1000);
    expect(sent.ok).toBe(true);
    expect(sent.roomId).toBe('f2-s0');
    hotel = sent.hotel;

    const checkedIn = checkInHotelGuest(hotel, hotel.guests[0].id);
    expect(checkedIn.ok).toBe(true);
    hotel = checkedIn.hotel;

    const pausedOut = stepHotelSimulation(hotel, 10, {
      paused: true,
      hasQuizMaterial: true,
      nowMs: 2000,
    });
    expect(pausedOut.hotel).toBe(hotel);
    expect(pausedOut.beansEarned).toBe(0);

    let totalBeans = 0;
    let sawBell = false;
    for (let i = 0; i < 70; i++) {
      const step = stepHotelSimulation(hotel, 1, {
        paused: false,
        hasQuizMaterial: true,
        nowMs: 2000 + i * 1000,
        rng: () => 0.1,
      });
      hotel = step.hotel;
      totalBeans += step.beansEarned;
      if (hotel.rooms.some((r) => r.quizBellActive)) {
        sawBell = true;
      }
    }

    expect(sawBell).toBe(true);
    expect(totalBeans).toBeGreaterThan(0);
    expect(hotel.totalCheckouts).toBeGreaterThanOrEqual(1);

    const dirtyRoom = hotel.rooms.find((r) => r.needsFluff);
    expect(dirtyRoom).toBeDefined();

    const fluffed = fluffHotelRoom(hotel, dirtyRoom!.id, 99_000);
    expect(fluffed.ok).toBe(true);
    expect(fluffed.beansEarned).toBe(FLUFF_ROOM_BEANS);
    expect(
      fluffed.hotel.rooms.find((r) => r.id === dirtyRoom!.id)?.needsFluff
    ).toBe(false);

    const withBell = {
      ...fluffed.hotel,
      rooms: fluffed.hotel.rooms.map((r, idx) =>
        idx === 0 ? { ...r, quizBellActive: true, quizBellElapsedSec: 0 } : r
      ),
    };
    const afterFade = stepHotelSimulation(withBell, ROOM_BELL_TIMEOUT_SEC + 1, {
      paused: false,
      hasQuizMaterial: false,
      nowMs: 200_000,
    });
    expect(afterFade.hotel.rooms[0].quizBellActive).toBe(false);

    const withHk = hireHotelStaff(
      {
        ...afterFade.hotel,
        rooms: afterFade.hotel.rooms.map((r, idx) =>
          idx === 0 ? { ...r, needsFluff: true } : r
        ),
      },
      'housekeeper'
    ).hotel;
    const hkStep = stepHotelSimulation(withHk, 0.5, {
      paused: false,
      hasQuizMaterial: false,
      nowMs: 210_000,
    });
    expect(hkStep.hotel.rooms[0].needsFluff).toBe(false);
    expect(hkStep.beansEarned).toBeGreaterThanOrEqual(FLUFF_ROOM_BEANS);
  });

  it('regression: idle simulation ticks do not auto-spawn ghost guests or dirty starter rooms before café guests rent them', () => {
    let hotel = createInitialHotelState();
    for (let i = 0; i < 60; i++) {
      const out = stepHotelSimulation(hotel, 1, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 1000 + i * 1000,
        rng: () => 0.01,
      });
      hotel = out.hotel;
    }

    expect(hotel.guests).toHaveLength(0);
    expect(hotel.rooms.filter((r) => r.type !== null).every((r) => !r.needsFluff && r.occupantGuestId === null)).toBe(true);

    const sent = sendCafeGuestToHotel(hotel, 'fox', 'Clover the Fox', 70_000);
    expect(sent.ok).toBe(true);
    expect(sent.roomId).toBe('f2-s0');
  });

  it('queued guest waits at awaiting_checkin until checkInHotelGuest moves them to lobby_wait', () => {
    let hotel = createInitialHotelState();
    const sent = sendCafeGuestToHotel(hotel, 'rabbit', 'Mochi the Rabbit', 5000);
    expect(sent.ok).toBe(true);
    hotel = sent.hotel;

    expect(hotel.guests).toHaveLength(1);
    const guest = hotel.guests[0];
    expect(guest.phase).toBe('awaiting_checkin');
    expect(guest.floor).toBe(1);

    // Stepping simulation keeps guest waiting at front desk (not dropped, not riding elevator)
    for (let i = 0; i < 10; i++) {
      hotel = stepHotelSimulation(hotel, 1, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 6000 + i * 1000,
      }).hotel;
    }
    expect(hotel.guests).toHaveLength(1);
    expect(hotel.guests[0].phase).toBe('awaiting_checkin');
    expect(hotel.guests[0].floor).toBe(1);

    // Checking in unknown guest fails safely
    expect(checkInHotelGuest(hotel, 'nonexistent').ok).toBe(false);

    // Checking in transitions to lobby_wait
    const checkedIn = checkInHotelGuest(hotel, guest.id);
    expect(checkedIn.ok).toBe(true);
    expect(checkedIn.hotel.guests[0].phase).toBe('lobby_wait');

    // Checking in again fails (already past awaiting_checkin)
    expect(checkInHotelGuest(checkedIn.hotel, guest.id).ok).toBe(false);
  });

  it('stay lasts 60s for all room types then checks out with room beans and needsFluff', () => {
    expect(HOTEL_ROOM_CATALOG.every((r) => r.stayDurationSec === 60)).toBe(true);

    let hotel = createInitialHotelState();
    const sent = sendCafeGuestToHotel(hotel, 'bear', 'Bramble the Bear', 10_000);
    expect(sent.ok).toBe(true);
    hotel = checkInHotelGuest(sent.hotel, sent.hotel.guests[0].id).hotel;

    // Advance until guest enters 'staying' phase
    let ticks = 0;
    while (hotel.guests[0]?.phase !== 'staying' && ticks < 20) {
      hotel = stepHotelSimulation(hotel, 1, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 11_000 + ticks * 1000,
      }).hotel;
      ticks += 1;
    }
    expect(hotel.guests[0]?.phase).toBe('staying');
    expect(hotel.guests[0]?.stayDurationSec).toBe(60);

    // After 59s of staying, guest is still staying and has not checked out
    let earnedBefore = 0;
    for (let s = 0; s < 59; s++) {
      const out = stepHotelSimulation(hotel, 1, {
        paused: false,
        hasQuizMaterial: false,
        nowMs: 40_000 + s * 1000,
      });
      hotel = out.hotel;
      earnedBefore += out.beansEarned;
    }
    expect(earnedBefore).toBe(0);
    expect(hotel.totalCheckouts).toBe(0);
    expect(hotel.guests[0]?.phase).toBe('staying');

    // On the 60th second, guest checks out with rest_room's 10 beans and sets needsFluff
    const checkoutOut = stepHotelSimulation(hotel, 1, {
      paused: false,
      hasQuizMaterial: false,
      nowMs: 100_000,
    });
    expect(checkoutOut.beansEarned).toBe(10);
    expect(checkoutOut.hotel.totalCheckouts).toBe(1);
    const room = checkoutOut.hotel.rooms.find((r) => r.id === sent.roomId)!;
    expect(room.needsFluff).toBe(true);
    expect(room.occupantGuestId).toBeNull();
    expect(checkoutOut.hotel.guests[0]?.phase).toBe('leaving_to_elevator');
  });

  it('no free room → no guest queued (both when occupied and when rooms need fluff)', () => {
    let hotel = createInitialHotelState();

    // Occupy both starter rooms
    const s1 = sendCafeGuestToHotel(hotel, 'hedgehog', 'Pip', 1000);
    expect(s1.ok).toBe(true);
    hotel = s1.hotel;

    const s2 = sendCafeGuestToHotel(hotel, 'fox', 'Clover', 2000);
    expect(s2.ok).toBe(true);
    hotel = s2.hotel;

    // 3rd guest when all rooms are occupied -> rejected, no guest queued
    const s3 = sendCafeGuestToHotel(hotel, 'rabbit', 'Mochi', 3000);
    expect(s3.ok).toBe(false);
    expect(s3.hotel).toBe(hotel);
    expect(s3.hotel.guests).toHaveLength(2);

    // Now test when rooms are unoccupied but all dirty (needsFluff: true)
    const dirtyHotel = {
      ...createInitialHotelState(),
      rooms: createInitialHotelState().rooms.map((r) =>
        r.type !== null ? { ...r, needsFluff: true } : r
      ),
    };
    const s4 = sendCafeGuestToHotel(dirtyHotel, 'bear', 'Bramble', 4000);
    expect(s4.ok).toBe(false);
    expect(s4.hotel).toBe(dirtyHotel);
    expect(s4.hotel.guests).toHaveLength(0);
  });
});
