import type { ActiveGuestOrder, BrewResult } from '../../types/cafe.types';
import {
  REVIEW_NO_SPAWN_TAIL_SEC,
  SIP_DELIGHT_SEC,
  WALK_IN_DURATION_SEC,
  WALK_OUT_DURATION_SEC,
  pickEmptyTable,
  type GuestRewardTier,
  type CafeFlowGuest,
  type CafeFlowState,
  type DeliverCupOutcome,
  type PreparedCupOutcome,
  type ServeGuestOutcome,
  type StepShiftOptions,
} from './constants';
import { spawnGuestAtBottom } from './guestSpawning';
import { computeGuestBeans } from './rewards';

export function stepShiftSimulation(
  state: CafeFlowState,
  deltaSec: number,
  options: StepShiftOptions
): CafeFlowState {
  if (
    options.paused ||
    state.mode === 'idle' ||
    state.isComplete ||
    !Number.isFinite(deltaSec) ||
    deltaSec <= 0
  ) {
    return state;
  }

  const nextShiftElapsedSec = state.shiftElapsedSec + deltaSec;
  let walkOuts = state.walkOuts;

  const updatedGuests: CafeFlowGuest[] = [];

  for (const guest of state.guests) {
    if (guest.phase === 'walking_in') {
      const nextPhaseElapsed = guest.phaseElapsedSec + deltaSec;
      if (nextPhaseElapsed >= WALK_IN_DURATION_SEC) {
        updatedGuests.push({
          ...guest,
          phase: options.autoOrderOnSeat ? 'seated_ordered' : 'seated_unordered',
          phaseElapsedSec: 0,
          elapsedSec: 0,
        });
      } else {
        updatedGuests.push({
          ...guest,
          phaseElapsedSec: nextPhaseElapsed,
        });
      }
      continue;
    }

    if (guest.phase === 'seated_unordered') {
      // Timer stays at 0 until the player physically takes their order!
      updatedGuests.push(guest);
      continue;
    }

    if (guest.phase === 'seated_ordered') {
      if (state.mode === 'relax') {
        // Seated guests NEVER time out in Relax Mode.
        updatedGuests.push(guest);
      } else {
        const nextElapsed = guest.elapsedSec + deltaSec;
        if (nextElapsed >= guest.maxSec) {
          walkOuts += 1;
          updatedGuests.push({
            ...guest,
            phase: 'leaving_timeout',
            phaseElapsedSec: 0,
            elapsedSec: guest.maxSec,
            beansAwarded: 0,
          });
        } else {
          updatedGuests.push({
            ...guest,
            elapsedSec: nextElapsed,
          });
        }
      }
      continue;
    }

    if (guest.phase === 'leaving_happy') {
      const nextPhaseElapsed = guest.phaseElapsedSec + deltaSec;
      if (nextPhaseElapsed < SIP_DELIGHT_SEC + WALK_OUT_DURATION_SEC) {
        updatedGuests.push({
          ...guest,
          phaseElapsedSec: nextPhaseElapsed,
        });
      }
      continue;
    }

    if (guest.phase === 'leaving_timeout') {
      const nextPhaseElapsed = guest.phaseElapsedSec + deltaSec;
      if (nextPhaseElapsed < WALK_OUT_DURATION_SEC) {
        updatedGuests.push({
          ...guest,
          phaseElapsedSec: nextPhaseElapsed,
        });
      }
      continue;
    }
  }

  const shiftComplete =
    state.mode === 'review' && nextShiftElapsedSec >= state.shiftDurationSec;

  let nextState: CafeFlowState = {
    ...state,
    shiftElapsedSec: shiftComplete ? state.shiftDurationSec : nextShiftElapsedSec,
    isComplete: shiftComplete,
    guests: updatedGuests,
    walkOuts,
  };

  const canSpawn =
    !shiftComplete &&
    (state.mode === 'relax' ||
      nextState.shiftElapsedSec <
        state.shiftDurationSec - REVIEW_NO_SPAWN_TAIL_SEC);

  const maxTables = options.maxTables ?? 3;
  if (
    canSpawn &&
    pickEmptyTable(nextState.guests, options.dirtyTableIndices, maxTables) !==
      null
  ) {
    const remainingSpawn = nextState.nextSpawnInSec - deltaSec;
    if (remainingSpawn <= 0) {
      nextState = spawnGuestAtBottom(nextState, {
        nowMs: options.nowMs,
        dirtyTableIndices: options.dirtyTableIndices,
        maxTables,
      });
    } else {
      nextState = {
        ...nextState,
        nextSpawnInSec: remainingSpawn,
      };
    }
  }

  return nextState;
}

/**
 * Computes the reward outcome when the player finishes brewing a cup at the Brew Counter
 * (before carrying it to the guest's table).
 */
export function prepareCupForGuest(
  state: CafeFlowState,
  guestId: string,
  brewResult: BrewResult
): PreparedCupOutcome | null {
  const guest = state.guests.find((g) => g.id === guestId);
  if (
    !guest ||
    (guest.phase !== 'seated_ordered' && guest.phase !== 'seated_unordered')
  ) {
    return null;
  }

  const { beans, tier } = computeGuestBeans(
    brewResult.beansEarned,
    guest,
    state.mode
  );
  const rewardTier: 'full' | 'late' | 'relax' =
    state.mode === 'relax' ? 'relax' : tier === 'late' ? 'late' : 'full';

  return {
    beansAwarded: beans,
    rewardTier,
    brewResult,
  };
}

/**
 * Delivers a brewed cup to a seated guest at their table, awarding Beans,
 * marking the guest 'leaving_happy', updating shift counters, and signaling
 * whether the delighted guest wants to ride the elevator up to Steepy Hotel!
 */
export function deliverCupToGuest(
  state: CafeFlowState,
  guestId: string,
  outcome: PreparedCupOutcome,
  options?: { rng?: () => number }
): DeliverCupOutcome {
  const idx = state.guests.findIndex((g) => g.id === guestId);
  if (idx === -1) {
    return { state, beansAwarded: 0, rewardTier: 'timeout', wantsHotelStay: false };
  }

  const guest = state.guests[idx];
  if (guest.phase !== 'seated_ordered' && guest.phase !== 'seated_unordered') {
    return { state, beansAwarded: 0, rewardTier: 'timeout', wantsHotelStay: false };
  }

  const rewardTier: GuestRewardTier =
    outcome.rewardTier === 'late' ? 'late' : 'full';
  const beans = Math.max(0, Math.round(outcome.beansAwarded));

  const updatedGuest: ActiveGuestOrder = {
    ...guest,
    phase: 'leaving_happy',
    phaseElapsedSec: 0,
    beansAwarded: beans,
    servedQuality: outcome.brewResult.quality,
  };

  const nextGuests = [...state.guests];
  nextGuests[idx] = updatedGuest;

  const nextCupsServed = state.cupsServed + 1;
  // 50% of delighted café guests choose to head over to Steepy Hotel's Front Desk
  const rng = options?.rng ?? Math.random;
  const wantsHotelStay = rng() < 0.5;

  const nextState: CafeFlowState = {
    ...state,
    guests: nextGuests,
    cupsServed: nextCupsServed,
    fullBeanCups: state.fullBeanCups + (rewardTier === 'full' ? 1 : 0),
    lateBeanCups: state.lateBeanCups + (rewardTier === 'late' ? 1 : 0),
    beansEarned: state.beansEarned + beans,
  };

  return {
    state: nextState,
    beansAwarded: beans,
    rewardTier,
    wantsHotelStay,
  };
}

/**
 * Convenience wrapper combining `prepareCupForGuest` + `deliverCupToGuest`.
 */
export function serveGuestInFlow(
  state: CafeFlowState,
  guestId: string,
  brewResult: BrewResult,
  options?: { rng?: () => number }
): ServeGuestOutcome {
  const prepared = prepareCupForGuest(state, guestId, brewResult);
  if (!prepared) {
    return { state, beansAwarded: 0, rewardTier: 'timeout', wantsHotelStay: false };
  }
  return deliverCupToGuest(state, guestId, prepared, options);
}

