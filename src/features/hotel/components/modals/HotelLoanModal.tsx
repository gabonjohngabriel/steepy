import { Coins, Landmark, ShieldCheck, Users } from 'lucide-react';
import type { HotelState } from '../../types';
import { BeanIcon } from '@/shared/ui/icons';
import { LOAN_INTEREST_RATE, getLoanLimit } from '../../engine';
import { TycoonModalShell } from './TycoonModalShell';

export interface HotelLoanModalProps {
  open: boolean;
  onClose: () => void;
  hotel: HotelState;
  beans: number;
  onBorrow: (amount: number) => void;
  onRepay: (amount: number) => void;
}

export function HotelLoanModal({
  open,
  onClose,
  hotel,
  beans,
  onBorrow,
  onRepay,
}: HotelLoanModalProps) {
  const limit = getLoanLimit(hotel.certifiedStars);
  const headroom = Math.max(0, limit - hotel.loanBalance);
  const interestPerCycle = Math.round(
    hotel.loanBalance * (hotel.loanInterestRate ?? LOAN_INTEREST_RATE)
  );
  const interestPct = Math.round(
    (hotel.loanInterestRate ?? LOAN_INTEREST_RATE) * 100
  );

  return (
    <TycoonModalShell
      open={open}
      onClose={onClose}
      modalKey="hotel-loan-modal"
      title="Acorn Credit & Loans"
      subtitle="Low-stress expansion credit to build wings, elevators, or amenities early."
      icon={<Landmark className="h-5 w-5 text-[#245130]" strokeWidth={2.4} />}
      accentColor="#DFF2E3"
      maxWidthClass="max-w-md"
    >
      <div className="ac-card space-y-2 bg-[#FFFDF7] p-4 text-xs font-bold text-[#4A3525]">
        <div className="flex items-center justify-between">
          <span className="text-[#7D6452]">Current Balance</span>
          <span className="inline-flex items-center gap-1 font-display text-base font-bold text-[#4A3525] tabular-nums">
            <BeanIcon size={15} />
            {hotel.loanBalance.toLocaleString()}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#7D6452]">Credit Limit ({hotel.certifiedStars}★)</span>
          <span className="tabular-nums">{limit.toLocaleString()} Beans</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#7D6452]">Available to Borrow</span>
          <span className="text-[#245130] tabular-nums">
            {headroom.toLocaleString()} Beans
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-dashed border-[#4A3525]/25 pt-2">
          <span className="text-[#7D6452]">Interest Rate</span>
          <span className="text-[#9C5623] tabular-nums">
            {interestPct}% / cycle ({interestPerCycle} Beans next cycle)
          </span>
        </div>
      </div>

      {/* Borrow Actions */}
      <div className="mt-4 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide text-[#7D6452] uppercase">
          <Coins className="h-3.5 w-3.5 text-[#3B8249]" /> Borrow Beans
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={headroom < 100}
            onClick={() => onBorrow(100)}
            className="ac-pill-btn cursor-pointer bg-[#6FB07B] py-2 text-xs font-extrabold text-[#FFFBF0] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Borrow +100
          </button>
          <button
            type="button"
            disabled={headroom < 250}
            onClick={() => onBorrow(250)}
            className="ac-pill-btn cursor-pointer bg-[#4E9A5F] py-2 text-xs font-extrabold text-[#FFFBF0] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Borrow +250
          </button>
        </div>
      </div>

      {/* Repay Actions */}
      <div className="mt-4 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide text-[#7D6452] uppercase">
          <Users className="h-3.5 w-3.5 text-[#5B6FA8]" /> Repay Balance
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={hotel.loanBalance <= 0 || beans <= 0}
            onClick={() => onRepay(100)}
            className="ac-pill-btn cursor-pointer bg-[#FFF1B8] py-2 text-xs font-extrabold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Repay 100
          </button>
          <button
            type="button"
            disabled={hotel.loanBalance <= 0 || beans <= 0}
            onClick={() => onRepay(hotel.loanBalance)}
            className="ac-pill-btn cursor-pointer bg-[#DCE7FF] py-2 text-xs font-extrabold text-[#2D3F6B] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Repay All
          </button>
        </div>
      </div>

      {/* Cozy guardrail note */}
      <div className="mt-4 flex items-start gap-2 rounded-2xl border-2 border-dashed border-[#6FB07B] bg-[#EAF6EC] px-3 py-2.5 text-[11px] font-bold text-[#245130]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3B8249]" />
        <span>
          Cozy Guardrail: borrowing never bankrupts you, crashes your café, or deletes your saved rooms. Your Beans simply stay at 0 or above.
        </span>
      </div>
    </TycoonModalShell>
  );
}

