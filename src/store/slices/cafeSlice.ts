import type { StateCreator } from 'zustand';
import type { SteepStoreState } from '../types';
import type { AnchorSlotId, PlacedGridDecor } from '@/features/decor/types';
import {
  DEFAULT_TABLE_FINISH_ID,
  MAX_CUSTOMER_SEATS,
  allocateNextSeatIndex,
  canPlaceGridDecorDynamic,
  countOwnedSeatingTotal,
  degToGridRotation,
  getActiveSeatIndices,
  getDecorById,
  getDecorRotationDeg,
  getPlacedSeatingEntries,
  isDecorAllowedAtAnchor,
  isSeatingDecorId,
} from '@/features/decor/engine';
import {
  DEFAULT_ORDER_QUIZ_CHANCE,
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
import { extractAllQuizQuestions } from '@/features/study/engine';
import { sendCafeGuestToHotel } from '@/features/hotel/engine';
import type { CarryingCupState } from '@/features/cafe/types';
import type { KitchenState } from '@/features/kitchen/types';
import { finalizeShiftState, makeId, pickCustomer } from '../constants';

export const createCafeSlice: StateCreator<
  SteepStoreState,
  [],
  [],
  Partial<SteepStoreState>
> = (set, get) => ({
      startCafeShift: (mode) => {
        const state = get();
        const availableTableIndices = getActiveSeatIndices(
          state.placedGridDecor
        );
        const initial = createInitialCafeFlowState(
          mode,
          state.unlockedRecipeIds,
          state.dayNumber
        );
        const withFirstGuest = spawnGuestAtBottom(initial, {
          nowMs: Date.now(),
          linkedTaskEventId: state.customerEventId ?? undefined,
          availableTableIndices,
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
        const availableTableIndices = getActiveSeatIndices(
          state.placedGridDecor
        );
        const hasQuizMaterial =
          Object.values(state.moduleQuestions ?? {}).some(
            (qs) => Array.isArray(qs) && qs.length > 0
          ) ||
          extractAllQuizQuestions(state.studyNotes, state.taskOrders).length > 0;
        const nextFlow = stepShiftSimulation(state.cafeFlow, deltaSec, {
          paused,
          nowMs: Date.now(),
          autoOrderOnSeat: !hasQuizMaterial,
          orderQuizChance: hasQuizMaterial ? DEFAULT_ORDER_QUIZ_CHANCE : 0,
          dirtyTableIndices,
          availableTableIndices,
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

      buySeating: (decorId) => {
        const state = get();
        const totalOwned = countOwnedSeatingTotal(state.ownedSeatingCounts);
        if (!isSeatingDecorId(decorId)) {
          return {
            ok: false,
            ownedCount: 0,
            totalOwnedSeats: 1 + totalOwned,
            reason: 'Unknown seating item',
          };
        }
        const currentOwned = state.ownedSeatingCounts[decorId] ?? 0;
        if (1 + totalOwned >= MAX_CUSTOMER_SEATS) {
          return {
            ok: false,
            ownedCount: currentOwned,
            totalOwnedSeats: 1 + totalOwned,
            reason: 'Max 16 seats reached',
          };
        }
        const item = getDecorById(decorId);
        if (!item || state.beans < item.cost) {
          return {
            ok: false,
            ownedCount: currentOwned,
            totalOwnedSeats: 1 + totalOwned,
            reason: item ? `Need ${item.cost} Beans` : 'Unknown seating item',
          };
        }

        const nextCount = currentOwned + 1;
        set({
          beans: state.beans - item.cost,
          ownedSeatingCounts: {
            ...state.ownedSeatingCounts,
            [decorId]: nextCount,
          },
        });
        return {
          ok: true,
          ownedCount: nextCount,
          totalOwnedSeats: 1 + totalOwned + 1,
        };
      },

      buyDecor: (decorId) => {
        if (isSeatingDecorId(decorId)) {
          return get().buySeating(decorId).ok;
        }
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
        const state = get();
        const resolvedDeg = getDecorRotationDeg(rotation, rotationDeg);
        const resolvedRot = degToGridRotation(resolvedDeg);
        const entry: PlacedGridDecor = {
          id: makeId('gdec'),
          decorId,
          col,
          row,
          rotation: resolvedRot,
          rotationDeg: resolvedDeg,
          ...(isSeatingDecorId(decorId)
            ? {
                seatIndex: allocateNextSeatIndex(state.placedGridDecor),
                finishId: DEFAULT_TABLE_FINISH_ID,
              }
            : {}),
        };
        set({
          placedGridDecor: [...state.placedGridDecor, entry],
        });
        return entry;
      },

      placeGridDecor: (decorId, col, row, rotation, rotationDeg) => {
        const state = get();
        if (isSeatingDecorId(decorId)) {
          const placedOfType = state.placedGridDecor.filter(
            (e) => e.decorId === decorId
          ).length;
          const ownedOfType = state.ownedSeatingCounts[decorId] ?? 0;
          if (placedOfType >= ownedOfType) {
            return { ok: false, reason: 'No unplaced stock left' };
          }
          const placedSeatingCount = getPlacedSeatingEntries(
            state.placedGridDecor
          ).length;
          if (1 + placedSeatingCount >= MAX_CUSTOMER_SEATS) {
            return { ok: false, reason: 'Max 16 seats reached' };
          }
        }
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

      moveGridDecor: (id, col, row, rotation, rotationDeg) => {
        const state = get();
        const existing = state.placedGridDecor.find((e) => e.id === id);
        if (!existing) {
          return { ok: false, reason: 'Item not found' };
        }
        const check = canPlaceGridDecorDynamic(
          existing.decorId,
          { col, row },
          rotation,
          state.placedGridDecor,
          state.cafePlotTier,
          rotationDeg,
          id
        );
        if (!check.ok) {
          return { ok: false, reason: check.reason };
        }
        const resolvedDeg = getDecorRotationDeg(rotation, rotationDeg);
        const resolvedRot = degToGridRotation(resolvedDeg);
        const updated: PlacedGridDecor = {
          ...existing,
          col,
          row,
          rotation: resolvedRot,
          rotationDeg: resolvedDeg,
        };
        set({
          placedGridDecor: state.placedGridDecor.map((e) =>
            e.id === id ? updated : e
          ),
        });
        return { ok: true, entry: updated };
      },

      setGridDecorFinish: (id, finishId) => {
        const state = get();
        const existing = state.placedGridDecor.find((e) => e.id === id);
        if (!existing || !isSeatingDecorId(existing.decorId)) {
          return false;
        }
        set({
          placedGridDecor: state.placedGridDecor.map((e) =>
            e.id === id ? { ...e, finishId } : e
          ),
        });
        return true;
      },

      removeGridDecor: (id) => {
        const state = get();
        const entry = state.placedGridDecor.find((e) => e.id === id);
        if (!entry) {
          return { ok: false, reason: 'Item not found' };
        }
        const isSeating =
          isSeatingDecorId(entry.decorId) && entry.seatIndex !== undefined;
        if (
          isSeating &&
          state.cafeFlow.guests.some((g) => g.tableIndex === entry.seatIndex)
        ) {
          return { ok: false, reason: 'A guest is currently using this table!' };
        }
        const anchorKey = `cafe_table_top_${id}` as AnchorSlotId;
        const nextPlacedDecor = { ...state.placedDecor };
        delete nextPlacedDecor[anchorKey];

        const nextDirtyTables = isSeating
          ? state.kitchen.dirtyTables.filter(
              (d) => d.tableIndex !== entry.seatIndex
            )
          : state.kitchen.dirtyTables;

        set({
          placedGridDecor: state.placedGridDecor.filter((d) => d.id !== id),
          placedDecor: nextPlacedDecor,
          ...(isSeating
            ? {
                kitchen: {
                  ...state.kitchen,
                  dirtyTables: nextDirtyTables,
                },
              }
            : {}),
        });
        return { ok: true };
      },

      clearGridDecor: () => {
        const state = get();
        const occupiedSeatIndices = new Set<number>(
          state.cafeFlow.guests.map((g) => g.tableIndex)
        );
        const kept = state.placedGridDecor.filter(
          (e) =>
            isSeatingDecorId(e.decorId) &&
            e.seatIndex !== undefined &&
            occupiedSeatIndices.has(e.seatIndex)
        );
        const keptIds = new Set(kept.map((e) => e.id));
        const removedCount = state.placedGridDecor.length - kept.length;
        const removedSeatIndices = new Set<number>();
        for (const entry of state.placedGridDecor) {
          if (
            !keptIds.has(entry.id) &&
            isSeatingDecorId(entry.decorId) &&
            entry.seatIndex !== undefined
          ) {
            removedSeatIndices.add(entry.seatIndex);
          }
        }

        const nextPlacedDecor: Partial<Record<AnchorSlotId, typeof state.placedDecor[AnchorSlotId]>> = {};
        for (const keptEntry of kept) {
          const anchorKey = `cafe_table_top_${keptEntry.id}` as AnchorSlotId;
          if (state.placedDecor[anchorKey]) {
            nextPlacedDecor[anchorKey] = state.placedDecor[anchorKey];
          }
        }

        const nextDirtyTables =
          removedSeatIndices.size > 0
            ? state.kitchen.dirtyTables.filter(
                (d) => !removedSeatIndices.has(d.tableIndex)
              )
            : state.kitchen.dirtyTables;

        set({
          placedGridDecor: kept,
          placedDecor: nextPlacedDecor,
          ...(removedSeatIndices.size > 0
            ? {
                kitchen: {
                  ...state.kitchen,
                  dirtyTables: nextDirtyTables,
                },
              }
            : {}),
        });
        return { removedCount, keptOccupiedCount: kept.length };
      },
});
