import type { StateCreator } from 'zustand';
import type { SteepStoreState } from '../types';
import type { PlacedGridDecor } from '@/features/decor/types';
import {
  canPlaceGridDecorDynamic,
  degToGridRotation,
  getDecorById,
  getDecorRotationDeg,
  isDecorAllowedAtAnchor,
} from '@/features/decor/engine';
import {
  computeCafeLevel,
  createInitialCafeFlowState,
  deliverCupToGuest,
  evaluateBrewCraft,
  getUnlockedRecipesForLevel,
  getRecipeById,
  prepareCupForGuest,
  spawnGuestAtBottom,
  stepShiftSimulation,
  takeGuestOrder as takeGuestOrderInFlow,
} from '@/features/cafe/engine';
import { sendCafeGuestToHotel } from '@/features/hotel/engine';
import { getCafePlotSpec } from '@/features/world3d/engine';
import type { CarryingCupState } from '@/features/cafe/types';
import type { KitchenState } from '@/features/kitchen/types';
import type { AnchorSlotId } from '@/features/decor/types';
import { finalizeShiftState, makeId, pickCustomer } from '../constants';

export const createCafeSlice: StateCreator<
  SteepStoreState,
  [],
  [],
  Partial<SteepStoreState>
> = (set, get) => ({
      startCafeShift: (mode) => {
        const state = get();
        const initial = createInitialCafeFlowState(
          mode,
          state.unlockedRecipeIds,
          state.dayNumber
        );
        const withFirstGuest = spawnGuestAtBottom(initial, {
          nowMs: Date.now(),
          linkedTaskEventId: state.customerEventId ?? undefined,
        });
        set({
          cafeFlow: withFirstGuest,
          lastShiftSummary: null,
          carryingCup: null,
          shiftQuizBonusBeans: 0,
          activeOrderId: null,
          shiftOpenSplashTick: state.shiftOpenSplashTick + 1,
        });
      },

      tickCafeShift: (deltaSec, paused) => {
        const state = get();
        if (state.cafeFlow.mode === 'idle') return;
        const dirtyTableIndices = state.kitchen.dirtyTables.map(
          (d) => d.tableIndex
        );
        const maxTables = getCafePlotSpec(state.cafePlotTier).tableCount;
        const nextFlow = stepShiftSimulation(state.cafeFlow, deltaSec, {
          paused,
          nowMs: Date.now(),
          autoOrderOnSeat: true,
          dirtyTableIndices,
          maxTables,
        });
        if (nextFlow === state.cafeFlow) return;

        if (nextFlow.isComplete && nextFlow.mode === 'review') {
          set(finalizeShiftState(state, nextFlow));
        } else {
          set({ cafeFlow: nextFlow });
        }
      },

      takeGuestOrder: (guestId, orderQuizResult = 'skipped') =>
        set((state) => ({
          cafeFlow: takeGuestOrderInFlow(state.cafeFlow, guestId, orderQuizResult),
        })),

      pickUpBrewedCup: (guestId, chosenBase, steepFill01, chosenModifiers) => {
        const state = get();
        const guest = state.cafeFlow.guests.find((g) => g.id === guestId);
        if (
          !guest ||
          (guest.phase !== 'seated_ordered' && guest.phase !== 'seated_unordered')
        ) {
          return null;
        }

        const brewResult = evaluateBrewCraft(
          guest,
          chosenBase,
          steepFill01,
          chosenModifiers
        );
        const prepared = prepareCupForGuest(state.cafeFlow, guestId, brewResult);
        if (!prepared) return null;

        const recipe = getRecipeById(guest.recipeId);
        const cup: CarryingCupState = {
          guestId: guest.id,
          guestName: guest.visitorName,
          visitorId: guest.visitorId,
          recipeId: guest.recipeId,
          recipeName: recipe?.name ?? 'Warm Tea',
          brewResult: prepared.brewResult,
          beansAwarded: prepared.beansAwarded,
          rewardTier: prepared.rewardTier,
        };

        const heldSteeped =
          state.kitchen.held?.kind === 'cup' ? state.kitchen.held : null;
        const prepSteeped =
          !heldSteeped && state.kitchen.prepCounter.item?.kind === 'cup'
            ? state.kitchen.prepCounter.item
            : null;
        const sourceSteeped = heldSteeped ?? prepSteeped;
        const sweetSpot: [number, number] = recipe?.sweetSpotRange ?? [0.68, 0.86];
        const derivedSteepStatus: 'brewing' | 'perfect' | 'oversteeped' =
          sourceSteeped &&
          (sourceSteeped.steepStatus === 'perfect' ||
            sourceSteeped.steepStatus === 'oversteeped')
            ? sourceSteeped.steepStatus
            : steepFill01 > sweetSpot[1]
              ? 'oversteeped'
              : steepFill01 >= sweetSpot[0]
                ? 'perfect'
                : 'brewing';

        const nextKitchen: KitchenState = {
          ...state.kitchen,
          held: {
            kind: 'cup',
            base: chosenBase,
            steep01: Math.max(0, Math.min(1, steepFill01)),
            steepStatus: derivedSteepStatus,
            modifiers: [...chosenModifiers],
            recipeId: guest.recipeId,
          },
          prepCounter: prepSteeped
            ? { ...state.kitchen.prepCounter, item: null }
            : state.kitchen.prepCounter,
        };

        set({
          carryingCup: cup,
          kitchen: nextKitchen,
          activeOrderId: null,
        });

        return cup;
      },

      deliverCarriedCup: (guestId) => {
        const state = get();
        const cup = state.carryingCup;
        if (!cup || cup.guestId !== guestId) return null;

        const guest = state.cafeFlow.guests.find((g) => g.id === guestId);
        if (!guest) {
          set({
            carryingCup: null,
            kitchen:
              state.kitchen.held?.kind === 'cup'
                ? { ...state.kitchen, held: null }
                : state.kitchen,
          });
          return null;
        }

        const outcome = deliverCupToGuest(state.cafeFlow, guestId, {
          beansAwarded: cup.beansAwarded,
          rewardTier: cup.rewardTier,
          brewResult: cup.brewResult,
        });

        const nextTotalCups = state.totalCupsServed + 1;
        const nextLevel = computeCafeLevel(nextTotalCups);
        const levelRecipes = getUnlockedRecipesForLevel(nextLevel).map((r) => r.id);
        const nextUnlocked = Array.from(
          new Set([...state.unlockedRecipeIds, ...levelRecipes])
        );

        const prevHeart = state.visitorHearts[guest.visitorId] ?? 0;
        const nextHeart = Math.min(
          5,
          Math.round((prevHeart + cup.brewResult.heartDelta) * 10) / 10
        );
        const customerEventId =
          state.customerEventId ?? pickCustomer(state.taskOrders, new Date());

        let nextHotel = state.hotel;
        let sentToHotel = false;
        let hotelFull = false;
        if (outcome.wantsHotelStay) {
          const sent = sendCafeGuestToHotel(
            state.hotel,
            guest.visitorId,
            guest.visitorName
          );
          if (sent.ok) {
            nextHotel = sent.hotel;
            sentToHotel = true;
          } else {
            hotelFull = true;
          }
        }

        set({
          cafeFlow: {
            ...outcome.state,
            unlockedRecipeIds: nextUnlocked,
          },
          hotel: nextHotel,
          carryingCup: null,
          kitchen:
            state.kitchen.held !== null
              ? { ...state.kitchen, held: null }
              : state.kitchen,
          beans: state.beans + outcome.beansAwarded,
          calm: Math.min(100, state.calm + 2),
          totalCupsServed: nextTotalCups,
          cafeLevel: nextLevel,
          cafeStars: nextHotel.stars,
          unlockedRecipeIds: nextUnlocked,
          visitorHearts: {
            ...state.visitorHearts,
            [guest.visitorId]: nextHeart,
          },
          customerEventId,
          customerServed: customerEventId !== null,
          activeOrderId:
            state.activeOrderId === guestId ? null : state.activeOrderId,
        });

        return {
          brewResult: cup.brewResult,
          beansAwarded: outcome.beansAwarded,
          rewardTier: outcome.rewardTier,
          wantsHotelStay: sentToHotel,
          hotelFull,
        };
      },

      serveActiveGuest: (guestId, chosenBase, steepFill01, chosenModifiers) => {
        const cup = get().pickUpBrewedCup(
          guestId,
          chosenBase,
          steepFill01,
          chosenModifiers
        );
        if (!cup) return null;
        return get().deliverCarriedCup(guestId);
      },

      endCafeShift: () => {
        const state = get();
        if (state.cafeFlow.mode === 'idle') return null;
        const patch = finalizeShiftState(state, state.cafeFlow);
        set(patch);
        return patch.lastShiftSummary ?? null;
      },

      dismissShiftSummary: () => set({ lastShiftSummary: null }),

      fastForwardShift: () => {
        const state = get();
        if (state.cafeFlow.mode === 'idle') return;
        if (state.cafeFlow.mode === 'relax') {
          get().endCafeShift();
          return;
        }
        const remaining =
          state.cafeFlow.shiftDurationSec - state.cafeFlow.shiftElapsedSec;
        if (remaining <= 3.1) {
          get().endCafeShift();
          return;
        }
        set({
          cafeFlow: {
            ...state.cafeFlow,
            shiftElapsedSec: Math.max(0, state.cafeFlow.shiftDurationSec - 3),
          },
        });
      },


      addDemoBeans: (amount) =>
        set((state) => ({
          beans: state.beans + Math.max(0, Math.floor(amount)),
        })),

      demoGrantBeans: (amount) => get().addDemoBeans(amount),

      buyDecor: (decorId) => {
        const state = get();
        if (state.ownedDecorIds.includes(decorId)) return false;
        const item = getDecorById(decorId);
        if (!item || state.beans < item.cost) return false;

        set({
          beans: state.beans - item.cost,
          ownedDecorIds: [...state.ownedDecorIds, decorId],
        });
        return true;
      },

      placeDecorAtAnchor: (anchorId, decorId) => {
        const state = get();
        const nextPlaced = { ...state.placedDecor };

        if (decorId === null) {
          delete nextPlaced[anchorId];
          set({ placedDecor: nextPlaced });
          return true;
        }

        if (!state.ownedDecorIds.includes(decorId)) return false;
        if (!isDecorAllowedAtAnchor(decorId, anchorId)) return false;

        for (const key of Object.keys(nextPlaced) as AnchorSlotId[]) {
          if (nextPlaced[key] === decorId) {
            delete nextPlaced[key];
          }
        }

        nextPlaced[anchorId] = decorId;
        set({ placedDecor: nextPlaced });
        return true;
      },

      placeDecor: (anchorId, decorId) => {
        const state = get();
        if (!isDecorAllowedAtAnchor(decorId, anchorId)) return false;
        set({
          placedDecor: {
            ...state.placedDecor,
            [anchorId]: decorId,
          },
        });
        return true;
      },

      removeDecor: (anchorId) =>
        set((state) => {
          const nextPlaced = { ...state.placedDecor };
          delete nextPlaced[anchorId];
          return { placedDecor: nextPlaced };
        }),

      placeDecorOnGrid: (decorId, col, row, rotation, rotationDeg) => {
        const resolvedDeg = getDecorRotationDeg(rotation, rotationDeg);
        const resolvedRot = degToGridRotation(resolvedDeg);
        const entry: PlacedGridDecor = {
          id: makeId('gdec'),
          decorId,
          col,
          row,
          rotation: resolvedRot,
          rotationDeg: resolvedDeg,
        };
        set((state) => ({
          placedGridDecor: [...state.placedGridDecor, entry],
        }));
        return entry;
      },

      placeGridDecor: (decorId, col, row, rotation, rotationDeg) => {
        const state = get();
        const check = canPlaceGridDecorDynamic(
          decorId,
          { col, row },
          rotation,
          state.placedGridDecor,
          state.cafePlotTier,
          rotationDeg
        );
        if (!check.ok) {
          return { ok: false, reason: check.reason };
        }
        const entry = get().placeDecorOnGrid(
          decorId,
          col,
          row,
          rotation,
          rotationDeg
        );
        return { ok: true, entry };
      },

      removeGridDecor: (id) =>
        set((state) => ({
          placedGridDecor: state.placedGridDecor.filter((d) => d.id !== id),
        })),

      clearGridDecor: () =>
        set({
          placedGridDecor: [],
          placedDecor: {},
        }),
});
