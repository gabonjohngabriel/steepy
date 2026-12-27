import { Award, CheckCircle2 } from 'lucide-react';
import { getNextCertificationStatus } from '../../engine';
import type { HotelState } from '../../types';
import { TycoonModalShell } from './TycoonModalShell';

export interface HotelCertificationModalProps {
  open: boolean;
  onClose: () => void;
  hotel: HotelState;
  beans: number;
  onCertify: () => void;
}

export function HotelCertificationModal({
  open,
  onClose,
  hotel,
  beans,
  onCertify,
}: HotelCertificationModalProps) {
  const status = getNextCertificationStatus(hotel, beans);

  return (
    <TycoonModalShell
      open={open}
      onClose={onClose}
      modalKey="hotel-certification-modal"
      title="Hotel Star Certification"
      subtitle="Grow your woodland inn from 1★ to a Grand 5★ Woodland Charter."
      icon={<Award className="h-5 w-5 text-[#4A3525]" strokeWidth={2.4} />}
      accentColor="#FFF1B8"
      maxWidthClass="max-w-lg"
    >
      {/* 1★–5★ Banner */}
      <div className="ac-card flex flex-col items-center gap-2 bg-[#FFFDF7] p-4 text-center">
        <div className="flex items-center gap-1.5" aria-label={`Certified ${status.currentStars} of 5 stars`}>
          {[1, 2, 3, 4, 5].map((star) => (
            <span
              key={star}
              className={`text-2xl leading-none drop-shadow-[0_1.5px_0_rgba(74,53,37,0.3)] ${
                star <= status.currentStars ? 'text-[#F6C453]' : 'text-[#4A3525]/18'
              }`}
              aria-hidden="true"
            >
              ★
            </span>
          ))}
        </div>
        <div className="font-display text-sm font-bold text-[#4A3525]">
          {status.nextStars
            ? `Currently ${status.currentStars}★ Certified → Next Goal: ${status.nextStars}★`
            : 'Maximum 5★ Woodland Charter Achieved!'}
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-1 h-2.5 w-full max-w-xs overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#EDE2CE]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#6FB07B] to-[#F6C453] transition-all duration-300"
            style={{ width: `${status.overallPct}%` }}
          />
        </div>
        <span className="text-[11px] font-black text-[#7D6452] tabular-nums">
          {status.overallPct}% ready
        </span>
      </div>

      {/* Requirements Checklist */}
      {status.nextStars && (
        <div className="mt-4 space-y-2.5">
          <div className="text-[11px] font-black tracking-wide text-[#7D6452] uppercase">
            Requirements for {status.nextStars}★ Certification
          </div>

          {status.requirements.map((req) => {
            const pct =
              req.target > 0
                ? Math.min(100, Math.round((req.current / req.target) * 100))
                : 100;
            return (
              <div
                key={req.id}
                className={`rounded-2xl border-2 p-3 ${
                  req.met
                    ? 'border-[#4E8B5A] bg-[#EAF6EC]'
                    : 'border-[#4A3525]/35 bg-[#FFFDF7]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#4A3525]">
                  <span className="flex items-center gap-1.5">
                    {req.met ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3B8249]" />
                    ) : (
                      <span className="inline-block h-4 w-4 shrink-0 rounded-full border-2 border-[#4A3525]/35 bg-[#FFFBF0]" />
                    )}
                    <span>{req.label}</span>
                  </span>
                  <span className="tabular-nums">{req.displayValue}</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full border border-[#4A3525]/35 bg-[#EDE2CE]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      req.met ? 'bg-[#6FB07B]' : 'bg-[#F6C453]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}

          {/* Unlocks preview */}
          <div className="rounded-2xl border-2 border-dashed border-[#4A3525]/35 bg-[#FFF7DC] px-3.5 py-2.5 text-xs font-bold text-[#5E4738]">
            <span className="font-black text-[#4A3525]">Unlocks: </span>
            {status.unlocksLabel}
          </div>

          <button
            type="button"
            disabled={!status.canCertify}
            onClick={onCertify}
            className="ac-pill-btn mt-1 flex w-full cursor-pointer items-center justify-center gap-2 bg-[#F6C453] py-2.5 text-sm font-extrabold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Award className="h-4 w-4" />
            <span>
              {status.canCertify
                ? `Certify Now! (${status.nextStars}★)`
                : 'Complete Requirements to Certify'}
            </span>
          </button>
        </div>
      )}
    </TycoonModalShell>
  );
}

/* ==========================================================================
   2. Hotel Stats & Ledger Modal (4 Tabs: Budget, Rooms, Staff, Graph)
   ========================================================================== */
