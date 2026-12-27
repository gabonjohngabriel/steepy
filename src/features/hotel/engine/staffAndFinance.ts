import type { HotelStaffId, HotelStaffMember, HotelStaffRole, HotelState } from '../types';
import {
  ROLE_BY_LEGACY_STAFF_ID,
  getLoanLimit,
} from './constants';
import { getHotelStaffMeta, getHotelStaffRoleMeta } from './catalog';
import { computeHotelStars } from './buffsAndStars';
import { createStaffMember, nextStaffSeq } from './stateMigration';

export function hireStaffRole(
  hotel: HotelState,
  role: HotelStaffRole,
  _nowMs: number = Date.now()
): {
  ok: boolean;
  cost: number;
  member: HotelStaffMember;
  hotel: HotelState;
} {
  const meta = getHotelStaffRoleMeta(role);
  const seq = nextStaffSeq(hotel.staffPositions, role);
  const member = createStaffMember(role, seq);
  const nextHiredStaff = hotel.hiredStaff.includes(meta.staffId)
    ? hotel.hiredStaff
    : [...hotel.hiredStaff, meta.staffId];

  const nextHotel: HotelState = {
    ...hotel,
    hiredStaff: nextHiredStaff,
    staffPositions: [...hotel.staffPositions, member],
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost: meta.hireCost, member, hotel: nextHotel };
}

export function fireStaffMember(
  hotel: HotelState,
  instanceId: string
): { ok: boolean; hotel: HotelState; reason?: string } {
  const target = hotel.staffPositions.find((s) => s.instanceId === instanceId);
  if (!target) {
    return { ok: false, hotel, reason: 'Staff member not found' };
  }

  const nextStaffPositions = hotel.staffPositions.filter(
    (s) => s.instanceId !== instanceId
  );
  const stillHasId = nextStaffPositions.some((s) => s.id === target.id);
  const nextHiredStaff = stillHasId
    ? hotel.hiredStaff
    : hotel.hiredStaff.filter((id) => id !== target.id);

  const nextHotel: HotelState = {
    ...hotel,
    staffPositions: nextStaffPositions,
    hiredStaff: nextHiredStaff,
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, hotel: nextHotel };
}

/** Legacy staff hire retained for backward compatibility. */
export function hireHotelStaff(
  hotel: HotelState,
  staffId: HotelStaffId
): { ok: boolean; cost: number; hotel: HotelState } {
  if (hotel.hiredStaff.includes(staffId)) {
    return { ok: false, cost: 0, hotel };
  }
  const meta = getHotelStaffMeta(staffId);
  if (!meta) return { ok: false, cost: 0, hotel };

  const role = ROLE_BY_LEGACY_STAFF_ID[staffId];
  const roleMeta = getHotelStaffRoleMeta(role);
  const seq = nextStaffSeq(hotel.staffPositions, role);
  const member: HotelStaffMember = {
    id: staffId,
    instanceId: `staff-${role}-${seq}`,
    name: meta.name,
    role,
    salaryPerCycle: roleMeta.salaryPerCycle,
    state: 'idle',
    floor: role === 'receptionist' ? 1 : 2,
    x: 0.25,
    targetRoomId: null,
    targetLitterId: null,
  };

  const nextHotel: HotelState = {
    ...hotel,
    hiredStaff: [...hotel.hiredStaff, staffId],
    staffPositions: [...hotel.staffPositions, member],
  };
  nextHotel.stars = computeHotelStars(nextHotel);

  return { ok: true, cost: meta.cost, hotel: nextHotel };
}

export function borrowHotelLoan(
  hotel: HotelState,
  amount: number,
  _currentBeans: number
): { ok: boolean; borrowed: number; newBalance: number; hotel: HotelState; reason?: string } {
  const cleanAmount = Math.floor(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return {
      ok: false,
      borrowed: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: 'Loan amount must be positive',
    };
  }
  const limit = getLoanLimit(hotel.certifiedStars);
  const headroom = limit - hotel.loanBalance;
  if (headroom <= 0) {
    return {
      ok: false,
      borrowed: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: `Loan limit of ${limit} Beans reached`,
    };
  }
  if (cleanAmount > headroom) {
    return {
      ok: false,
      borrowed: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: `Exceeds remaining credit (${headroom} Beans available)`,
    };
  }

  const newBalance = hotel.loanBalance + cleanAmount;
  return {
    ok: true,
    borrowed: cleanAmount,
    newBalance,
    hotel: {
      ...hotel,
      loanBalance: newBalance,
    },
  };
}

export function repayHotelLoan(
  hotel: HotelState,
  amount: number,
  currentBeans: number
): { ok: boolean; repaid: number; newBalance: number; hotel: HotelState; reason?: string } {
  if (hotel.loanBalance <= 0) {
    return {
      ok: false,
      repaid: 0,
      newBalance: 0,
      hotel,
      reason: 'No active loan to repay',
    };
  }
  const cleanAmount = Math.floor(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return {
      ok: false,
      repaid: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: 'Repayment amount must be positive',
    };
  }
  const maxRepay = Math.min(cleanAmount, hotel.loanBalance, Math.max(0, Math.floor(currentBeans)));
  if (maxRepay <= 0) {
    return {
      ok: false,
      repaid: 0,
      newBalance: hotel.loanBalance,
      hotel,
      reason: 'Not enough Beans to repay loan',
    };
  }

  const newBalance = hotel.loanBalance - maxRepay;
  return {
    ok: true,
    repaid: maxRepay,
    newBalance,
    hotel: {
      ...hotel,
      loanBalance: newBalance,
    },
  };
}
