import type { StateCreator } from 'zustand';
import type { SteepStoreState } from '../types';
import {
  computeCafeLevel,
  getUnlockedRecipesForLevel,
  markGuestScholarQuizClaimed,
  type CafeFlowState,
} from '@/features/cafe/engine';
import {
  busTableDish,
  createInitialKitchenState,
  ensureKitchenKettlesForWing,
  evaluateKitchenServe,
  getWingCafeUpgrades,
  interactDishSink,
  interactGarnishCounter,
  interactKettle as interactKettleInEngine,
  interactTrashBin,
  pickBaseFromPantry,
  stepKitchenSimulation,
} from '@/features/kitchen/engine';
import { computeHotelStars, recordHotelCafeSynergy, sendCafeGuestToHotel } from '@/features/hotel/engine';
import type { KitchenState } from '@/features/kitchen/types';
import { addDirtyTableDish } from '@/features/kitchen/engine';
import { pickCustomer } from '../constants';

export const createKitchenSlice: StateCreator<
  SteepStoreState,
  [],
  [],
  Partial<SteepStoreState>
> = (set, get) => ({
      pickPantryBase: (base) => {
        const state = get();
        const res = pickBaseFromPantry(state.kitchen, base);
        if (res.ok) {
          set({ kitchen: res.kitchen });
        }
      },

      interactKettle: (kettleIndex) => {
        const state = get();
        const syncedKitchen = ensureKitchenKettlesForWing(
          state.kitchen,
          state.hotel.slotsPerFloor
        );
        const res = interactKettleInEngine(syncedKitchen, kettleIndex);
        if (res.ok || syncedKitchen !== state.kitchen) {
          set({ kitchen: res.kitchen });
        }
        return res;
      },

      interactGarnish: (modifier) => {
        const state = get();
        const res = interactGarnishCounter(state.kitchen, modifier);
        if (res.ok) {
          set({ kitchen: res.kitchen });
        }
        return res;
      },

      interactTrash: () => {
        const state = get();
        const res = interactTrashBin(state.kitchen);
        if (res.ok || state.carryingCup !== null) {
          set({ kitchen: res.kitchen, carryingCup: null });
        }
        return res;
      },

      busDirtyTable: (tableIndex) => {
        const state = get();
        const res = busTableDish(state.kitchen, tableIndex);
        if (res.ok) {
          set({ kitchen: res.kitchen });
        }
        return res;
      },

      interactSink: () => {
        const state = get();
        const res = interactDishSink(state.kitchen);
        if (res.ok) {
          set({ kitchen: res.kitchen });
        }
        return res;
      },

      serveKitchenCupToGuest: (guestId, scholarQuizDoubled, options) => {
        const state = get();
        const held = state.kitchen.held;
        if (!held || held.kind !== 'cup') return null;

        const guestIdx = state.cafeFlow.guests.findIndex(
          (g) => g.id === guestId
        );
        if (guestIdx === -1) return null;
        const guest = state.cafeFlow.guests[guestIdx];
        if (
          guest.phase !== 'seated_ordered' &&
          guest.phase !== 'seated_unordered'
        ) {
          return null;
        }

        const doubled = Boolean(
          scholarQuizDoubled || guest.scholarQuizBonusClaimed
        );
        const wingUpgrades = getWingCafeUpgrades(state.hotel.slotsPerFloor);
        const tipMultiplier =
          options?.tipMultiplier ?? wingUpgrades.tipMultiplier;
        const outcome = evaluateKitchenServe(
          held,
          guest,
          state.kitchen.comboStreak,
          state.cafeFlow.mode,
          doubled,
          { tipMultiplier }
        );

        const nextGuests = state.cafeFlow.guests.map((g, i) =>
          i === guestIdx
            ? {
                ...g,
                phase: 'leaving_happy' as const,
                phaseElapsedSec: 0,
              }
            : g
        );

        const nextFlow: CafeFlowState = {
          ...state.cafeFlow,
          guests: nextGuests,
          cupsServed: state.cafeFlow.cupsServed + 1,
          fullBeanCups:
            state.cafeFlow.fullBeanCups +
            (outcome.rewardTier === 'full' || outcome.rewardTier === 'relax'
              ? 1
              : 0),
          lateBeanCups:
            state.cafeFlow.lateBeanCups + (outcome.rewardTier === 'late' ? 1 : 0),
          beansEarned: state.cafeFlow.beansEarned + outcome.beansAwarded,
        };

        const baseKitchen =
          typeof guest.tableIndex === 'number' && guest.tableIndex >= 0
            ? addDirtyTableDish(state.kitchen, guest.tableIndex)
            : state.kitchen;
        const clearedKitchen: KitchenState = {
          ...baseKitchen,
          held: null,
          comboStreak: outcome.nextComboStreak,
          maxCombo: Math.max(state.kitchen.maxCombo, outcome.nextComboStreak),
        };

        const nextTotalCups = state.totalCupsServed + 1;
        const nextLevel = computeCafeLevel(nextTotalCups);
        const levelRecipes = getUnlockedRecipesForLevel(nextLevel).map(
          (r) => r.id
        );
        const nextUnlocked = Array.from(
          new Set([...state.unlockedRecipeIds, ...levelRecipes])
        );
        const prevHeart = state.visitorHearts[guest.visitorId] ?? 0;
        const nextHeart = Math.min(
          5,
          Math.round((prevHeart + outcome.brewResult.heartDelta) * 10) / 10
        );

        let nextHotel = recordHotelCafeSynergy(
          state.hotel,
          outcome.beansAwarded,
          outcome.reputationDelta
        );
        // ~50% chance delighted regular heads straight to Hotel Reception!
        if (
          (outcome.brewResult.quality === 'cozy_perfect' ||
            outcome.brewResult.quality === 'warm_good') &&
          Math.random() < 0.5
        ) {
          const sent = sendCafeGuestToHotel(
            nextHotel,
            guest.visitorId,
            guest.visitorName
          );
          if (sent.ok) {
            nextHotel = sent.hotel;
          }
        }
        nextHotel.stars = computeHotelStars(nextHotel);

        set({
          kitchen: clearedKitchen,
          carryingCup: null,
          cafeFlow: {
            ...nextFlow,
            unlockedRecipeIds: nextUnlocked,
          },
          hotel: nextHotel,
          cafeStars: nextHotel.stars,
          beans: state.beans + outcome.beansAwarded,
          calm: Math.min(100, state.calm + 2),
          totalCupsServed: nextTotalCups,
          cafeLevel: nextLevel,
          unlockedRecipeIds: nextUnlocked,
          visitorHearts: {
            ...state.visitorHearts,
            [guest.visitorId]: nextHeart,
          },
          customerEventId:
            state.customerEventId ?? pickCustomer(state.taskOrders, new Date()),
          customerServed:
            (state.customerEventId ??
              pickCustomer(state.taskOrders, new Date())) !== null,
        });

        return outcome;
      },

      stepKitchen: (deltaSec, paused) => {
        const state = get();
        const syncedKitchen = ensureKitchenKettlesForWing(
          state.kitchen,
          state.hotel.slotsPerFloor
        );
        const { brewSpeedMultiplier } = getWingCafeUpgrades(
          state.hotel.slotsPerFloor
        );
        const step = stepKitchenSimulation(
          syncedKitchen,
          deltaSec,
          paused,
          brewSpeedMultiplier
        );
        if (step.kitchen === state.kitchen && step.rinseBeansEarned === 0) {
          return;
        }
        set({
          kitchen: step.kitchen,
          beans: state.beans + step.rinseBeansEarned,
        });
      },

      resetKitchen: () =>
        set((state) => ({
          carryingCup: null,
          kitchen: ensureKitchenKettlesForWing(
            createInitialKitchenState(),
            state.hotel.slotsPerFloor
          ),
        })),

      claimScholarVipQuiz: (guestId) =>
        set((state) => ({
          cafeFlow: markGuestScholarQuizClaimed(state.cafeFlow, guestId),
        })),

});
