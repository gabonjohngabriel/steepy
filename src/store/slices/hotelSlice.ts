import type { StateCreator } from 'zustand';
import type { SteepStoreState } from '../types';
import {
  borrowHotelLoan as borrowHotelLoanInEngine,
  buildHotelRoom as buildHotelRoomInEngine,
  certifyHotelStar as certifyHotelStarInEngine,
  checkInHotelGuest as checkInHotelGuestInEngine,
  demolishHotelRoom as demolishHotelRoomInEngine,
  expandElevatorShaft as expandElevatorShaftInEngine,
  expandHorizontalWing as expandHorizontalWingInEngine,
  fireStaffMember as fireStaffMemberInEngine,
  fluffHotelRoom as fluffHotelRoomInEngine,
  hireHotelStaff as hireHotelStaffInEngine,
  hireStaffRole as hireStaffRoleInEngine,
  recordHotelCafeSynergy,
  repairHotelRoom as repairHotelRoomInEngine,
  repayHotelLoan as repayHotelLoanInEngine,
  setHotelColorTheme as setHotelColorThemeInEngine,
  stepHotelSimulation,
  swapHotelRoomType as swapHotelRoomTypeInEngine,
  unlockNextFloor as unlockNextFloorInEngine,
  upgradeElevator as upgradeElevatorInEngine,
  upgradeHotelRoom as upgradeHotelRoomInEngine,
} from '@/features/hotel/engine';
import { ensureKitchenKettlesForWing } from '@/features/kitchen/engine';
import { extractAllQuizQuestions } from '@/features/study/engine';
import { WRONG_ANSWER_TIP_MULTIPLIER } from '@/features/cafe/engine';
import { getCafePlotExpansionCost, getCafePlotSpec } from '@/features/world3d/engine';

export const createHotelSlice: StateCreator<
  SteepStoreState,
  [],
  [],
  Partial<SteepStoreState>
> = (set, get) => ({
      tickHotelSimulation: (deltaSec, paused) => {
        const state = get();
        const hasPdfQuestions = Object.values(state.moduleQuestions).some(
          (qs) => qs.length > 0
        );
        const hasQuizMaterial =
          hasPdfQuestions ||
          extractAllQuizQuestions(state.studyNotes, state.taskOrders).length > 0;
        const outcome = stepHotelSimulation(state.hotel, deltaSec, {
          paused,
          hasQuizMaterial,
          nowMs: Date.now(),
        });
        if (
          outcome.hotel === state.hotel &&
          outcome.beansEarned === 0 &&
          outcome.cycleBeanDelta === 0 &&
          outcome.calmDelta === 0
        ) {
          return;
        }
        set({
          hotel: outcome.hotel,
          cafeStars: outcome.hotel.stars,
          beans: Math.max(
            0,
            state.beans + outcome.beansEarned + outcome.cycleBeanDelta
          ),
          calm: Math.min(100, state.calm + outcome.calmDelta),
        });
      },

      checkInHotelGuest: (guestId) => {
        const state = get();
        const res = checkInHotelGuestInEngine(state.hotel, guestId);
        if (!res.ok) return { ok: false };
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
        });
        return { ok: true };
      },

      buildHotelRoom: (roomId, type) => {
        const state = get();
        const res = buildHotelRoomInEngine(state.hotel, roomId, type);
        if (!res.ok) return { ok: false, reason: res.reason };
        if (state.beans < res.cost) {
          return { ok: false, reason: `Need ${res.cost} Beans` };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true };
      },

      upgradeHotelRoom: (roomId) => {
        const state = get();
        const res = upgradeHotelRoomInEngine(state.hotel, roomId);
        if (!res.ok) return { ok: false, reason: res.reason };
        if (state.beans < res.cost) {
          return { ok: false, reason: `Need ${res.cost} Beans` };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true, newLevel: res.newLevel };
      },

      swapHotelRoomType: (roomId, newType) => {
        const state = get();
        const res = swapHotelRoomTypeInEngine(state.hotel, roomId, newType);
        if (!res.ok) return { ok: false, reason: res.reason };
        if (state.beans < res.cost) {
          return { ok: false, reason: `Need ${res.cost} Beans` };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true };
      },

      demolishHotelRoom: (roomId) => {
        const state = get();
        const res = demolishHotelRoomInEngine(state.hotel, roomId);
        if (!res.ok) return { ok: false, refund: 0, reason: res.reason };
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans + res.refund,
        });
        return { ok: true, refund: res.refund };
      },

      unlockHotelFloor: () => {
        const state = get();
        const res = unlockNextFloorInEngine(state.hotel);
        if (!res.ok || state.beans < res.cost) {
          return { ok: false, floor: state.hotel.unlockedFloors };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true, floor: res.floor };
      },

      expandHotelWing: () => {
        const state = get();
        const res = expandHorizontalWingInEngine(state.hotel);
        if (!res.ok) {
          return {
            ok: false,
            cost: res.cost,
            slotsPerFloor: state.hotel.slotsPerFloor,
            reason: res.reason,
          };
        }
        if (state.beans < res.cost) {
          return {
            ok: false,
            cost: res.cost,
            slotsPerFloor: state.hotel.slotsPerFloor,
            reason: `Need ${res.cost} Beans`,
          };
        }
        set({
          hotel: res.hotel,
          kitchen: ensureKitchenKettlesForWing(
            state.kitchen,
            res.slotsPerFloor
          ),
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return {
          ok: true,
          cost: res.cost,
          slotsPerFloor: res.slotsPerFloor,
        };
      },

      setHotelColorTheme: (patch) =>
        set((state) => ({
          hotel: setHotelColorThemeInEngine(state.hotel, patch),
        })),

      expandCafePlot: () => {
        const state = get();
        const nextTier = Math.max(0, Math.floor(state.cafePlotTier)) + 1;
        const cost = getCafePlotExpansionCost(nextTier);
        const spec = getCafePlotSpec(nextTier);
        if (state.beans < cost) {
          return {
            ok: false,
            cost,
            plotTier: state.cafePlotTier,
            gridLabel: getCafePlotSpec(state.cafePlotTier).label,
            tableCount: getCafePlotSpec(state.cafePlotTier).tableCount,
            reason: `Need ${cost} Beans`,
          };
        }
        set({
          cafePlotTier: nextTier,
          beans: state.beans - cost,
        });
        return {
          ok: true,
          cost,
          plotTier: nextTier,
          gridLabel: spec.label,
          tableCount: spec.tableCount,
        };
      },

      expandElevatorShaft: () => {
        const state = get();
        const res = expandElevatorShaftInEngine(state.hotel);
        if (!res.ok) {
          return {
            ok: false,
            cost: res.cost,
            elevatorMaxFloor: state.hotel.elevatorMaxFloor,
            reason: res.reason,
          };
        }
        if (state.beans < res.cost) {
          return {
            ok: false,
            cost: res.cost,
            elevatorMaxFloor: state.hotel.elevatorMaxFloor,
            reason: `Need ${res.cost} Beans`,
          };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return {
          ok: true,
          cost: res.cost,
          elevatorMaxFloor: res.elevatorMaxFloor,
        };
      },

      upgradeHotelElevator: () => {
        const state = get();
        const res = upgradeElevatorInEngine(state.hotel);
        if (!res.ok) {
          return {
            ok: false,
            cost: res.cost,
            elevatorTier: state.hotel.elevatorTier,
            reason: res.reason,
          };
        }
        if (state.beans < res.cost) {
          return {
            ok: false,
            cost: res.cost,
            elevatorTier: state.hotel.elevatorTier,
            reason: `Need ${res.cost} Beans`,
          };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return {
          ok: true,
          cost: res.cost,
          elevatorTier: res.elevatorTier,
        };
      },

      hireHotelStaff: (staffId) => {
        const state = get();
        const res = hireHotelStaffInEngine(state.hotel, staffId);
        if (!res.ok || state.beans < res.cost) return false;
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return true;
      },

      hireHotelStaffRole: (role) => {
        const state = get();
        const res = hireStaffRoleInEngine(state.hotel, role, Date.now());
        if (state.beans < res.cost) {
          return {
            ok: false,
            cost: res.cost,
            reason: `Need ${res.cost} Beans`,
          };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
          beans: state.beans - res.cost,
        });
        return { ok: true, cost: res.cost, member: res.member };
      },

      fireHotelStaffMember: (instanceId) => {
        const state = get();
        const res = fireStaffMemberInEngine(state.hotel, instanceId);
        if (!res.ok) return { ok: false, reason: res.reason };
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
        });
        return { ok: true };
      },

      borrowHotelLoan: (amount) => {
        const state = get();
        const res = borrowHotelLoanInEngine(state.hotel, amount, state.beans);
        if (!res.ok) {
          return {
            ok: false,
            borrowed: 0,
            newBalance: state.hotel.loanBalance,
            reason: res.reason,
          };
        }
        set({
          hotel: res.hotel,
          beans: state.beans + res.borrowed,
        });
        return {
          ok: true,
          borrowed: res.borrowed,
          newBalance: res.newBalance,
        };
      },

      repayHotelLoan: (amount) => {
        const state = get();
        const res = repayHotelLoanInEngine(state.hotel, amount, state.beans);
        if (!res.ok) {
          return {
            ok: false,
            repaid: 0,
            newBalance: state.hotel.loanBalance,
            reason: res.reason,
          };
        }
        set({
          hotel: res.hotel,
          beans: Math.max(0, state.beans - res.repaid),
        });
        return {
          ok: true,
          repaid: res.repaid,
          newBalance: res.newBalance,
        };
      },

      certifyHotelStar: () => {
        const state = get();
        const res = certifyHotelStarInEngine(state.hotel, state.beans);
        if (!res.ok) {
          return {
            ok: false,
            newStars: state.hotel.certifiedStars,
            reason: res.reason,
          };
        }
        set({
          hotel: res.hotel,
          cafeStars: res.hotel.stars,
        });
        return { ok: true, newStars: res.newStars };
      },

      recordCafeOrderToHotel: (cafeBeans, reputationDelta) =>
        set((state) => ({
          hotel: recordHotelCafeSynergy(state.hotel, cafeBeans, reputationDelta),
        })),

      fluffHotelRoom: (roomId, options) => {
        const state = get();
        const res = fluffHotelRoomInEngine(state.hotel, roomId, Date.now());
        if (!res.ok) return { ok: false, beansEarned: 0 };
        const beansEarned =
          options?.wrongQuizAnswer && res.beansEarned > 0
            ? Math.max(1, Math.round(res.beansEarned * WRONG_ANSWER_TIP_MULTIPLIER))
            : res.beansEarned;
        set({
          hotel: res.hotel,
          beans: state.beans + beansEarned,
        });
        return { ok: true, beansEarned };
      },

      repairHotelRoom: (roomId) => {
        const state = get();
        const res = repairHotelRoomInEngine(
          state.hotel,
          roomId,
          Date.now(),
          state.beans
        );
        if (!res.ok) {
          return {
            ok: false,
            cost: res.cost,
            repairedDelta: 0,
            reason: res.reason,
          };
        }
        set({
          hotel: res.hotel,
          beans: Math.max(0, state.beans - res.cost),
        });
        return {
          ok: true,
          cost: res.cost,
          repairedDelta: res.repairedDelta,
        };
      },

      setHotelSpeed: (speed) =>
        set((state) => ({
          hotel: { ...state.hotel, speed },
        })),

      renameHotel: (name) =>
        set((state) => ({
          hotel: {
            ...state.hotel,
            hotelName: name.trim() || 'Steepy Hotel',
          },
        })),
});
