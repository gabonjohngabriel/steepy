import type { MutableRefObject, RefObject } from 'react';
import { getElevatorShaftCost, getWingExpansionCost } from '@/features/hotel/engine';
import type { HotelState } from '@/features/hotel/types';

export interface HotelTowerOverlaysProps {
  hotel: HotelState;
  towerZoomPreset: 0.5 | 1 | 1.5;
  hotelBadgeElMapRef: MutableRefObject<Map<string, HTMLButtonElement>>;
  hotelPopupElMapRef: MutableRefObject<Map<string, HTMLDivElement>>;
  expandWingBtnRef: RefObject<HTMLButtonElement | null>;
  expandShaftBtnRef: RefObject<HTMLButtonElement | null>;
  onClickHotelRoom?: (
    roomId: string,
    action: 'quiz' | 'fluff' | 'repair' | 'select'
  ) => void;
  onExpandWing?: () => void;
  onExpandShaft?: () => void;
}

export function HotelTowerOverlays({
  hotel,
  towerZoomPreset,
  hotelBadgeElMapRef,
  hotelPopupElMapRef,
  expandWingBtnRef,
  expandShaftBtnRef,
  onClickHotelRoom,
  onExpandWing,
  onExpandShaft,
}: HotelTowerOverlaysProps) {
  return (
    <>
        {hotel.rooms.map((room) => {
          const isBuilt = room.type !== null;
          const elevMax = hotel.elevatorMaxFloor ?? hotel.unlockedFloors;
          const needsLift = isBuilt && room.floor > elevMax;
          const needsClean =
            isBuilt && (room.needsFluff || (room.messLevel ?? 0) >= 40);
          const condition = Math.round(room.condition ?? 100);
          const needsRepair = isBuilt && condition < 65;

          const action: 'quiz' | 'fluff' | 'repair' | 'select' = needsLift
            ? 'select'
            : isBuilt && room.quizBellActive
              ? 'quiz'
              : needsClean
                ? 'fluff'
                : needsRepair
                  ? 'repair'
                  : 'select';

          const pillClass = needsLift
            ? 'bg-[#E5E9EE] text-[#3B261C] hover:bg-[#FFF3C4]'
            : isBuilt && room.quizBellActive
              ? 'animate-bounce bg-[#F6C453] text-[#3B261C]'
              : needsClean
                ? 'bg-[#FFF3C4] text-[#3B261C]'
                : needsRepair
                  ? condition < 30
                    ? 'bg-[#FCE4E4] text-[#8E2A2A] hover:bg-[#FAD2D2]'
                    : 'bg-[#FFE7B3] text-[#7D4F12] hover:bg-[#FFDA8A]'
                  : isBuilt
                    ? 'bg-[#FFFBF0]/88 text-[#3B261C] hover:bg-[#FEF3D4]'
                    : 'bg-[#FFFBF0]/90 text-[#3B261C] hover:bg-[#FEF3D4]';

          const isCompactPill =
            (hotel.slotsPerFloor ?? 4) >= 5 || towerZoomPreset === 0.5;

          return (
            <button
              key={room.id}
              type="button"
              ref={(el) => {
                if (el) {
                  hotelBadgeElMapRef.current.set(room.id, el);
                } else {
                  hotelBadgeElMapRef.current.delete(room.id);
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                onClickHotelRoom?.(room.id, action);
              }}
              style={{ opacity: 0, willChange: 'transform, opacity' }}
              className={`ac-pill-btn absolute top-0 left-0 flex cursor-pointer items-center gap-0.5 ${
                isCompactPill
                  ? 'px-1.5 py-0.5 text-[10px] leading-tight'
                  : 'px-2.5 py-1 text-xs'
              } font-extrabold ${pillClass}`}
            >
              {needsLift ? (
                <span className="whitespace-nowrap">
                  {isCompactPill ? '🛗 Lift' : '🛗 Needs Lift'}
                </span>
              ) : isBuilt && room.quizBellActive ? (
                <>
                  <span className={`font-display font-black ${isCompactPill ? 'text-xs' : 'text-sm'}`}>?</span>
                  <span className="whitespace-nowrap">{isCompactPill ? 'Quiz' : 'Quiz Bell'}</span>
                </>
              ) : needsClean ? (
                <span className="whitespace-nowrap">
                  {isCompactPill ? '✨ Clean' : '✨ Clean +4'}
                </span>
              ) : needsRepair ? (
                <span className="whitespace-nowrap">
                  {isCompactPill ? `🔧 ${condition}%` : `🔧 Repair ${condition}%`}
                </span>
              ) : isBuilt ? (
                <span className="whitespace-nowrap">
                  {isCompactPill ? `Lv.${room.level ?? 1}` : `Lv.${room.level ?? 1} · Inspect`}
                </span>
              ) : (
                <span className="whitespace-nowrap">
                  {isCompactPill ? '+' : '+ Build'}
                </span>
              )}
            </button>
          );
        })}

        {/* Floating Green Bean Popups from Hotel Checkouts / Fluffs / Repairs */}
        {hotel.floatingPopups.map((popup) => {
          const isLabelOnly = popup.amount === 0;
          return (
            <div
              key={popup.id}
              data-room-id={popup.roomId}
              ref={(el) => {
                if (el) {
                  hotelPopupElMapRef.current.set(popup.id, el);
                } else {
                  hotelPopupElMapRef.current.delete(popup.id);
                }
              }}
              style={{ opacity: 0, willChange: 'transform, opacity' }}
              className={`floating-bean-pop pointer-events-none absolute top-0 left-0 rounded-full border-2 border-[#3B261C] px-2.5 py-0.5 font-display text-xs font-black whitespace-nowrap shadow-[0_2px_0_#3B261C] ${
                isLabelOnly
                  ? 'bg-[#7EC4CF] text-[#241C18]'
                  : 'bg-[#6FB07B] text-[#FFFBF0]'
              }`}
            >
              {isLabelOnly
                ? (popup.label ?? 'Done!')
                : `+${popup.amount} Beans`}
            </div>
          );
        })}

        {/* On-Map Tower View Expand Wing floating button */}
        <button
          ref={expandWingBtnRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpandWing?.();
          }}
          style={{ opacity: 0, willChange: 'transform, opacity' }}
          className="ac-pill-btn absolute top-0 left-0 flex cursor-pointer items-center gap-1 bg-[#F6C453] px-3 py-1.5 text-xs font-black whitespace-nowrap text-[#3B261C] shadow-[0_3px_0_#3B261C] hover:bg-[#FFDA78]"
        >
          + Expand Wing
          <span className="rounded-full bg-[#3B261C]/15 px-1.5 py-0.5 text-[10px]">
            {getWingExpansionCost((hotel.slotsPerFloor ?? 4) + 1)} Beans
          </span>
        </button>

        {/* On-Map Tower View Expand Shaft floating button */}
        <button
          ref={expandShaftBtnRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpandShaft?.();
          }}
          style={{ opacity: 0, willChange: 'transform, opacity' }}
          className="ac-pill-btn absolute top-0 left-0 flex cursor-pointer items-center gap-1 bg-[#7EC4CF] px-3 py-1.5 text-xs font-black whitespace-nowrap text-[#241C18] shadow-[0_3px_0_#241C18] hover:bg-[#9FD6E0]"
        >
          ↑ Expand Shaft
          {(hotel.elevatorMaxFloor ?? hotel.unlockedFloors) < hotel.unlockedFloors && (
            <span className="rounded-full bg-[#241C18]/15 px-1.5 py-0.5 text-[10px]">
              {getElevatorShaftCost((hotel.elevatorMaxFloor ?? hotel.unlockedFloors) + 1)} Beans
            </span>
          )}
        </button>
    </>
  );
}
