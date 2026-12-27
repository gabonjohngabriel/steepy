import { MessageSquareHeart, ThumbsDown, ThumbsUp } from 'lucide-react';
import type { HotelReviewCategory, HotelState } from '../../types';
import { GuestPortraitSvg } from '@/shared/ui/icons';
import { TycoonModalShell } from './TycoonModalShell';

const REVIEW_CATEGORY_STYLE: Record<HotelReviewCategory, string> = {
  cleanliness: 'bg-[#E3F2FD] text-[#2B5876]',
  speed: 'bg-[#FFF1B8] text-[#7D4F12]',
  comfort: 'bg-[#EAF6EC] text-[#245130]',
  cafe: 'bg-[#FBE4D8] text-[#8E3A1E]',
  value: 'bg-[#EFE7FA] text-[#4E3875]',
};

export interface GuestReviewsModalProps {
  open: boolean;
  onClose: () => void;
  hotel: HotelState;
}

export function GuestReviewsModal({
  open,
  onClose,
  hotel,
}: GuestReviewsModalProps) {
  const reviews = [...hotel.reviews].reverse();

  return (
    <TycoonModalShell
      open={open}
      onClose={onClose}
      modalKey="guest-reviews-modal"
      title="Woodland Guest Reviews"
      subtitle={`${reviews.length} recent guest note${reviews.length === 1 ? '' : 's'} shaping your Reputation (${Math.round(hotel.reputation)}/1000).`}
      icon={
        <MessageSquareHeart className="h-5 w-5 text-[#4A3525]" strokeWidth={2.4} />
      }
      accentColor="#FBE4D8"
      maxWidthClass="max-w-lg"
    >
      {reviews.length === 0 ? (
        <div className="ac-card bg-[#FFFDF7] p-6 text-center text-xs font-bold text-[#7D6452]">
          No guest reviews yet! As woodland visitors check out upstairs, their thumbs-up and gentle tips appear here.
        </div>
      ) : (
        <div className="space-y-2.5">
          {reviews.map((rev) => {
            const isPositive = rev.sentiment === 'positive';
            const isNegative = rev.sentiment === 'negative';
            return (
              <div
                key={rev.id}
                className="ac-card flex items-start gap-3 bg-[#FFFDF7] p-3"
              >
                <GuestPortraitSvg
                  visitorId={rev.visitorId}
                  size={38}
                  className="shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-sm font-bold text-[#4A3525]">
                        {rev.guestName}
                      </span>
                      <span
                        className={`rounded-full border border-[#4A3525]/25 px-2 py-0.5 text-[9.5px] font-black capitalize ${REVIEW_CATEGORY_STYLE[rev.category]}`}
                      >
                        {rev.category}
                      </span>
                    </div>

                    <span className="text-[10px] font-extrabold text-[#7D6452]">
                      Day {rev.day}
                    </span>
                  </div>

                  {/* 1–3 green thumbs / amber tips */}
                  <div className="mt-1 flex items-center gap-1">
                    {isNegative ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#D47452] bg-[#FBE4D8] px-2 py-0.5 text-[10px] font-black text-[#8E3A1E]">
                        <ThumbsDown className="h-3 w-3" /> Tip
                      </span>
                    ) : (
                      Array.from({ length: rev.rating }).map((_, idx) => (
                        <ThumbsUp
                          key={idx}
                          className={`h-3.5 w-3.5 ${
                            isPositive ? 'text-[#3B8249]' : 'text-[#C88A1E]'
                          }`}
                          fill="currentColor"
                        />
                      ))
                    )}
                  </div>

                  <p className="mt-1.5 text-xs leading-snug font-semibold text-[#5E4738]">
                    &ldquo;{rev.quote}&rdquo;
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </TycoonModalShell>
  );
}

/* ==========================================================================
   4. Hotel Credit / Loan Modal
   ========================================================================== */
