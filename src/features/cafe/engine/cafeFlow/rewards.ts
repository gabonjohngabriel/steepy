import type { ShiftMode, ShiftSummary } from '../../types/cafe.types';
import {
  WRONG_ANSWER_TIP_MULTIPLIER,
  type CafeFlowGuest,
  type CafeFlowState,
  type GuestBeansComputation,
} from './constants';

export function computeGuestBeans(
  baseBeans: number,
  guest: Pick<
    CafeFlowGuest,
    'elapsedSec' | 'maxSec' | 'fullRewardSec' | 'phase' | 'orderQuizResult'
  >,
  mode: ShiftMode
): GuestBeansComputation {
  const safeBase = Math.max(0, Math.round(baseBeans));

  if (guest.phase === 'leaving_timeout') {
    return { beans: 0, tier: 'timeout' };
  }

  const applyQuizMultiplier = (beans: number): number => {
    if (guest.orderQuizResult === 'wrong' && beans > 0) {
      return Math.max(1, Math.round(beans * WRONG_ANSWER_TIP_MULTIPLIER));
    }
    return beans;
  };

  if (mode === 'relax') {
    return { beans: applyQuizMultiplier(safeBase), tier: 'full' };
  }

  if (guest.elapsedSec >= guest.maxSec) {
    return { beans: 0, tier: 'timeout' };
  }

  if (guest.elapsedSec <= guest.fullRewardSec) {
    return { beans: applyQuizMultiplier(safeBase), tier: 'full' };
  }

  const lateBeans = safeBase > 0 ? Math.max(1, Math.round(baseBeans * 0.5)) : 0;
  return { beans: applyQuizMultiplier(lateBeans), tier: 'late' };
}

/**
 * Marks a Scholar VIP guest's optional 2× bonus quiz as claimed.
 */
export function markGuestScholarQuizClaimed(
  state: CafeFlowState,
  guestId: string
): CafeFlowState {
  const idx = state.guests.findIndex((g) => g.id === guestId);
  if (idx === -1) return state;
  const guest = state.guests[idx];
  if (guest.scholarQuizBonusClaimed) return state;

  const nextGuests = [...state.guests];
  nextGuests[idx] = {
    ...guest,
    scholarQuizBonusClaimed: true,
  };

  return {
    ...state,
    guests: nextGuests,
  };
}


export function buildShiftSummary(state: CafeFlowState): ShiftSummary {
  const mode: Exclude<ShiftMode, 'idle'> =
    state.mode === 'relax' ? 'relax' : 'review';

  let starsEarned: 1 | 2 | 3 = 1;
  if (mode === 'review') {
    if (
      state.cupsServed >= 3 ||
      (state.cupsServed >= 2 && (state.notesRead > 0 || state.breathsTaken > 0)) ||
      state.beansEarned >= 65
    ) {
      starsEarned = 3;
    } else if (
      state.cupsServed >= 1 ||
      state.notesRead > 0 ||
      state.breathsTaken > 0
    ) {
      starsEarned = 2;
    }
  } else {
    const calmActions = state.cupsServed + state.notesRead + state.breathsTaken;
    if (calmActions >= 3) {
      starsEarned = 3;
    } else if (calmActions >= 1) {
      starsEarned = 2;
    }
  }

  return {
    mode,
    dayNumber: state.dayNumber,
    cupsServed: state.cupsServed,
    fullBeanCups: state.fullBeanCups,
    lateBeanCups: state.lateBeanCups,
    walkOuts: state.walkOuts,
    beansEarned: Math.max(0, state.beansEarned),
    notesRead: state.notesRead,
    breathsTaken: state.breathsTaken,
    starsEarned,
    durationSec: Math.max(0, Math.round(state.shiftElapsedSec)),
  };
}
