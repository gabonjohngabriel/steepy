import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Check,
  FastForward,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  FLOOR_UNLOCK_COSTS,
  HOTEL_MAX_ROOM_LEVEL,
  HOTEL_ROOM_CATALOG,
  HOTEL_STAFF_CATALOG,
  MAX_HOTEL_FLOORS,
  ROOM_UPGRADE_COSTS,
  computeHotelBuffs,
  getHotelRoomMeta,
  getRoomLevelMultiplier,
} from '../../lib/hotelEngine';
import { playOrderDelight, playTapSound } from '../../lib/sound';
import { useSteepStore } from '../../store/useSteepStore';
import type {
  BuildableHotelRoomType,
  HotelRoomLevel,
  HotelStaffId,
} from '../../types/hotel';
import { BeanIcon } from './CafeIcons';

const STAFF_LIVE_STATUS: Record<HotelStaffId, string> = {
  housekeeper: 'Auto-fluffing Floor 2+',
  bellhop: '+10% Stay Bonus & Express Lift',
  concierge: '+1.0/m Calm Aura & +15% Morning Sleep',
};

export interface HotelControlBarProps {
  selectedRoomId: string | null;
  onSelectRoom: (roomId: string | null) => void;
  onBackToCafe: () => void;
}

export function HotelControlBar({
  selectedRoomId,
  onSelectRoom,
  onBackToCafe,
}: HotelControlBarProps) {
  const hotel = useSteepStore((s) => s.hotel);
  const beans = useSteepStore((s) => s.beans);
  const soundEnabled = useSteepStore((s) => s.soundEnabled);

  const buildHotelRoom = useSteepStore((s) => s.buildHotelRoom);
  const upgradeHotelRoom = useSteepStore((s) => s.upgradeHotelRoom);
  const swapHotelRoomType = useSteepStore((s) => s.swapHotelRoomType);
  const unlockHotelFloor = useSteepStore((s) => s.unlockHotelFloor);
  const hireHotelStaff = useSteepStore((s) => s.hireHotelStaff);
  const setHotelSpeed = useSteepStore((s) => s.setHotelSpeed);

  const [helpersOpen, setHelpersOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const buffs = useMemo(() => computeHotelBuffs(hotel), [hotel]);

  // Floor 2..6 rooms only
  const towerRooms = useMemo(
    () => hotel.rooms.filter((r) => r.floor >= 2),
    [hotel.rooms]
  );

  // Selected already-built room for Room Inspector Popover
  const inspectedRoom = useMemo(() => {
    if (!selectedRoomId) return null;
    const found = towerRooms.find(
      (r) => r.id === selectedRoomId && r.type !== null && r.type !== 'lobby'
    );
    return found ?? null;
  }, [towerRooms, selectedRoomId]);

  const inspectedMeta = inspectedRoom
    ? getHotelRoomMeta(inspectedRoom.type)
    : undefined;
  const inspectedOccupant = useMemo(() => {
    if (!inspectedRoom?.occupantGuestId) return null;
    return (
      hotel.guests.find((g) => g.id === inspectedRoom.occupantGuestId) ?? null
    );
  }, [inspectedRoom, hotel.guests]);

  const targetEmptySlot = useMemo(() => {
    if (selectedRoomId) {
      const selected = towerRooms.find(
        (r) => r.id === selectedRoomId && r.type === null
      );
      if (selected) return selected;
    }
    return towerRooms.find((r) => r.type === null) ?? null;
  }, [towerRooms, selectedRoomId]);

  const nextFloor = Math.max(3, hotel.unlockedFloors + 1);
  const canUnlockMoreFloors = hotel.unlockedFloors < MAX_HOTEL_FLOORS;
  const nextFloorCost = FLOOR_UNLOCK_COSTS[nextFloor] ?? 290;

  const showNotice = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => {
      setFeedbackMsg((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const handleBuildRoom = (type: BuildableHotelRoomType, cost: number) => {
    if (!targetEmptySlot) {
      playTapSound(soundEnabled);
      showNotice('All Floor 2+ slots are full — unlock the next floor!');
      return;
    }
    if (beans < cost) {
      playTapSound(soundEnabled);
      showNotice(`Need ${cost} Beans to build this room.`);
      return;
    }
    const res = buildHotelRoom(targetEmptySlot.id, type);
    if (res.ok) {
      playOrderDelight(soundEnabled);
      onSelectRoom(targetEmptySlot.id);
      showNotice(`Built on Floor ${targetEmptySlot.floor}!`);
    } else {
      playTapSound(soundEnabled);
      showNotice(res.reason ?? 'Could not build room here.');
    }
  };

  const handleUpgradeRoom = () => {
    if (!inspectedRoom) return;
    const currentLv: HotelRoomLevel = inspectedRoom.level ?? 1;
    if (currentLv >= HOTEL_MAX_ROOM_LEVEL) return;
    const cost = ROOM_UPGRADE_COSTS[currentLv as 1 | 2];
    if (beans < cost) {
      playTapSound(soundEnabled);
      showNotice(`Need ${cost} Beans to upgrade to Lv.${currentLv + 1}.`);
      return;
    }
    const res = upgradeHotelRoom(inspectedRoom.id);
    if (res.ok) {
      playOrderDelight(soundEnabled);
      showNotice(`Upgraded to Lv.${res.newLevel}!`);
    } else {
      playTapSound(soundEnabled);
      showNotice(res.reason ?? 'Could not upgrade room.');
    }
  };

  const handleSwapRoom = (newType: BuildableHotelRoomType) => {
    if (!inspectedRoom || inspectedRoom.type === newType) return;
    const res = swapHotelRoomType(inspectedRoom.id, newType);
    if (res.ok) {
      playOrderDelight(soundEnabled);
      const nextMeta = getHotelRoomMeta(newType);
      showNotice(`Swapped to ${nextMeta?.name ?? 'new room'}!`);
    } else {
      playTapSound(soundEnabled);
      showNotice(res.reason ?? 'Could not swap room type.');
    }
  };

  const handleUnlockFloor = () => {
    if (!canUnlockMoreFloors) return;
    if (beans < nextFloorCost) {
      playTapSound(soundEnabled);
      showNotice(`Need ${nextFloorCost} Beans to unlock Floor ${nextFloor}.`);
      return;
    }
    const res = unlockHotelFloor();
    if (res.ok) {
      playOrderDelight(soundEnabled);
      showNotice(`Unlocked Floor ${res.floor}!`);
    }
  };

  const handleHireStaff = (staffId: HotelStaffId, cost: number) => {
    if (hotel.hiredStaff.includes(staffId)) return;
    if (beans < cost) {
      playTapSound(soundEnabled);
      showNotice(`Need ${cost} Beans to hire this helper.`);
      return;
    }
    const ok = hireHotelStaff(staffId);
    if (ok) {
      playOrderDelight(soundEnabled);
      showNotice('Helper joined Steepy Hotel!');
    }
  };

  const sleepBonusPct = Math.round((buffs.morningSleepMultiplier - 1) * 100);

  const inspectedLevel: HotelRoomLevel = inspectedRoom?.level ?? 1;
  const canUpgradeInspected =
    Boolean(inspectedRoom) && inspectedLevel < HOTEL_MAX_ROOM_LEVEL;
  const upgradeCost =
    inspectedLevel < HOTEL_MAX_ROOM_LEVEL
      ? ROOM_UPGRADE_COSTS[inspectedLevel as 1 | 2]
      : 0;
  const inspectedMult = getRoomLevelMultiplier(inspectedLevel);

  return (
    <div className="pointer-events-none fixed right-3 bottom-3 left-3 z-30 flex flex-col items-center gap-2">
      {/* Fleeting build/upgrade/unlock feedback pill */}
      {feedbackMsg && (
        <div className="cafe-pill pointer-events-auto animate-pop-in bg-[#FFF1B8] px-3.5 py-1 text-xs font-extrabold text-[#4A3525]">
          {feedbackMsg}
        </div>
      )}

      {/* ROOM INSPECTOR POPOVER (when selectedRoomId points to an already-built Floor 2–6 room) */}
      {inspectedRoom && inspectedMeta && (
        <div className="ac-card pointer-events-auto w-full max-w-2xl animate-pop-in bg-[#FFFBF0]/98 p-3.5 text-left">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#4A3525] text-lg"
                style={{ backgroundColor: `${inspectedMeta.accentHex}33` }}
                aria-hidden="true"
              >
                {inspectedMeta.emoji}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-display text-sm font-bold text-[#4A3525] sm:text-base">
                    {inspectedMeta.name}
                  </span>
                  <span className="rounded-full border-[1.6px] border-[#4A3525] bg-[#F6C453] px-2 py-0.2 text-[10px] font-black text-[#4A3525]">
                    Lv.{inspectedLevel} / {HOTEL_MAX_ROOM_LEVEL}
                  </span>
                  <span className="rounded-full border border-[#4A3525]/35 bg-[#F7EFE0] px-2 py-0.2 text-[10px] font-extrabold text-[#7D6452]">
                    Floor {inspectedRoom.floor} · Slot{' '}
                    {inspectedRoom.slotIndex + 1}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span
                    className={
                      inspectedOccupant
                        ? 'text-[#245130]'
                        : inspectedRoom.needsFluff
                          ? 'text-[#9C5623]'
                          : 'text-[#5B6FA8]'
                    }
                  >
                    {inspectedOccupant
                      ? `${inspectedOccupant.name} resting`
                      : inspectedRoom.needsFluff
                        ? 'Needs pillow fluff (+4 Beans)'
                        : 'Ready for Check-In'}
                  </span>
                  <span className="text-[#7D6452]">·</span>
                  <span className="text-[#4A3525]">
                    +{Math.round(inspectedMeta.stayBeans * inspectedMult)}{' '}
                    Beans/stay ({inspectedMult.toFixed(2).replace(/\.00$/, '')}×
                    output)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {canUpgradeInspected ? (
                <button
                  type="button"
                  disabled={beans < upgradeCost}
                  onClick={handleUpgradeRoom}
                  className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#6FB07B] px-3 py-1.5 text-xs font-bold text-[#FFFBF0] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <ArrowUpCircle className="h-3.5 w-3.5" />
                  <span>Upgrade to Lv.{inspectedLevel + 1}</span>
                  <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525] bg-[#FFFDF7] px-1.5 py-0.2 text-[10px] font-black text-[#4A3525]">
                    <BeanIcon size={11} />
                    {upgradeCost}
                  </span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525] bg-[#DFF2E3] px-2.5 py-1 text-[11px] font-black text-[#245130]">
                  <Sparkles className="h-3 w-3" /> Max Lv.3
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onSelectRoom(null);
                }}
                aria-label="Close room inspector"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525]/35 bg-[#FFFDF7] text-[#7D6452] hover:border-[#4A3525] hover:text-[#4A3525]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <hr className="ac-dashed-divider my-2.5" />

          {/* Swap Room Type Quick Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-black tracking-wide text-[#7D6452] uppercase">
              <RefreshCw className="h-3 w-3" /> Swap Room Type (50% credit):
            </span>
            {HOTEL_ROOM_CATALOG.filter((r) => r.type !== inspectedRoom.type).map(
              (option) => {
                const starLocked =
                  Boolean(option.minStars) &&
                  hotel.stars < (option.minStars ?? 0);
                const swapCost = Math.max(
                  15,
                  option.cost - Math.floor(inspectedMeta.cost * 0.5)
                );
                const disabled = starLocked || beans < swapCost;
                return (
                  <button
                    key={option.type}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSwapRoom(option.type)}
                    title={
                      starLocked
                        ? `Requires ${option.minStars}★ Hotel`
                        : `Swap to ${option.name} (${swapCost} Beans, resets to Lv.1)`
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border-[1.6px] border-[#4A3525] bg-[#FFFDF7] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525] transition-colors hover:bg-[#FFF1B8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span aria-hidden="true">{option.emoji}</span>
                    <span>{option.name.split(' ')[0]}</span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-[#9C5623]">
                      <BeanIcon size={10} />
                      {swapCost}
                    </span>
                  </button>
                );
              }
            )}
          </div>
        </div>
      )}

      {/* Main Theme Hotel–style Bottom Dock */}
      <div className="ac-panel pointer-events-auto flex max-w-full flex-col gap-2 bg-[#FFFBF0]/96 px-3 py-2.5 sm:px-4">
        {/* Top Row: Active Buffs Summary · Unlock Floor 3..6 · Hire Helpers · Speed · Back to Lobby */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Active Hotel Buffs Summary Pill */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-full border-2 border-[#4A3525]/35 bg-[#F7EFE0] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3525]">
            <Sparkles className="h-3.5 w-3.5 text-[#D47452]" />
            <span>+{buffs.quizBonusBeans} Quiz Beans</span>
            <span className="text-[#7D6452]">·</span>
            <span>+{buffs.calmRegenPerMin.toFixed(1)}/m Calm</span>
            <span className="text-[#7D6452]">·</span>
            <span>+{sleepBonusPct}% Morning Sleep</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Unlock Floor 3..6 CTA */}
            {canUnlockMoreFloors && (
              <button
                type="button"
                onClick={handleUnlockFloor}
                disabled={beans < nextFloorCost}
                title={`Unlock Floor ${nextFloor} (4 new buildable room slots)`}
                className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#F6C453] px-3 py-1.5 text-xs font-bold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <ArrowUpCircle className="h-3.5 w-3.5" />
                <span>Unlock Floor {nextFloor}</span>
                <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525] bg-[#FFFDF7] px-1.5 py-0.2 text-[10px] font-black">
                  <BeanIcon size={12} />
                  {nextFloorCost}
                </span>
              </button>
            )}

            {/* Hire Helpers Popover Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  setHelpersOpen((prev) => !prev);
                }}
                aria-expanded={helpersOpen}
                className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#FFF1B8] px-3 py-1.5 text-xs font-bold text-[#4A3525]"
              >
                <Users className="h-3.5 w-3.5" />
                <span>
                  Helpers ({hotel.hiredStaff.length}/{HOTEL_STAFF_CATALOG.length}
                  )
                </span>
              </button>

              {helpersOpen && (
                <div className="ac-card absolute right-0 bottom-11 z-40 w-72 bg-[#FFFBF0] p-3 text-left sm:w-80">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#4A3525]">
                      Woodland Hotel Helpers
                    </span>
                    <button
                      type="button"
                      onClick={() => setHelpersOpen(false)}
                      aria-label="Close helpers menu"
                      className="cursor-pointer rounded-full p-0.5 text-[#7D6452] hover:bg-[#F7EFE0]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <hr className="ac-dashed-divider my-2" />

                  <div className="flex flex-col gap-2">
                    {HOTEL_STAFF_CATALOG.map((staff) => {
                      const hired = hotel.hiredStaff.includes(staff.id);
                      const canAfford = beans >= staff.cost;
                      return (
                        <div
                          key={staff.id}
                          className="flex items-start justify-between gap-2 rounded-2xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] p-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3525]">
                              <span aria-hidden="true">{staff.emoji}</span>
                              <span className="truncate">{staff.name}</span>
                            </div>
                            <p className="mt-0.5 text-[10px] font-bold text-[#D47452]">
                              {staff.role}
                            </p>
                            <p className="mt-0.5 text-[10px] leading-snug font-semibold text-[#7D6452]">
                              {staff.description}
                            </p>
                            {hired && (
                              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#6FB07B] bg-[#DFF2E3] px-2 py-0.5 text-[9px] font-black text-[#245130]">
                                ● {STAFF_LIVE_STATUS[staff.id]}
                              </span>
                            )}
                          </div>

                          {hired ? (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border-[1.6px] border-[#4A3525] bg-[#DFF2E3] px-2 py-1 text-[10px] font-black text-[#245130]">
                              <Check className="h-3 w-3" /> Active
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() =>
                                handleHireStaff(staff.id, staff.cost)
                              }
                              className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center gap-1 bg-[#F6C453] px-2.5 py-1 text-[11px] font-bold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <BeanIcon size={13} />
                              <span>{staff.cost}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Hotel Speed Controls (||, 1x, 2x) */}
            <div
              className="inline-flex items-center rounded-full border-2 border-[#4A3525] bg-[#F7EFE0] p-0.5"
              role="group"
              aria-label="Hotel simulation speed"
            >
              {(
                [
                  { speed: 0 as const, label: 'Pause', icon: Pause },
                  { speed: 1 as const, label: '1x', icon: Play },
                  { speed: 2 as const, label: '2x', icon: FastForward },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = hotel.speed === item.speed;
                return (
                  <button
                    key={item.speed}
                    type="button"
                    aria-label={`Set hotel speed to ${item.label}`}
                    onClick={() => {
                      playTapSound(soundEnabled);
                      setHotelSpeed(item.speed);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[11px] font-extrabold transition-colors ${
                      active
                        ? 'border border-[#4A3525] bg-[#4A3525] text-[#FFFBF0]'
                        : 'text-[#7D6452] hover:text-[#4A3525]'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {item.speed !== 0 && <span>{item.label}</span>}
                  </button>
                );
              })}
            </div>

            {/* Back to Lobby & Terrace */}
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onBackToCafe();
              }}
              className="ac-pill-btn inline-flex cursor-pointer items-center gap-1.5 bg-[#D47452] px-3.5 py-1.5 text-xs font-bold text-[#FFFBF0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.8} />
              <span>Back to Lobby</span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Build Room Palette (Floor 2–6 open slots) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <div className="shrink-0 text-[10px] font-black tracking-wide text-[#7D6452] uppercase">
            {targetEmptySlot
              ? `Build → F${targetEmptySlot.floor} Slot ${targetEmptySlot.slotIndex + 1}`
              : 'All Slots Full'}
          </div>

          <div className="flex items-center gap-1.5">
            {HOTEL_ROOM_CATALOG.map((room) => {
              const starLocked =
                Boolean(room.minStars) && hotel.stars < (room.minStars ?? 0);
              const affordable = beans >= room.cost;
              const disabled = starLocked || !affordable || !targetEmptySlot;
              return (
                <button
                  key={room.type}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleBuildRoom(room.type, room.cost)}
                  title={`${room.name} — ${room.buffSummary}${
                    starLocked ? ` (Requires ${room.minStars}★ Hotel)` : ''
                  }`}
                  className="cafe-tile flex shrink-0 cursor-pointer items-center gap-2 bg-[#FFFDF7] px-2.5 py-1.5 text-left disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] text-sm"
                    style={{ backgroundColor: `${room.accentHex}33` }}
                    aria-hidden="true"
                  >
                    {room.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-xs font-bold text-[#4A3525]">
                        {room.name}
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525] bg-[#FFF1B8] px-1.5 py-0.2 text-[10px] font-black text-[#4A3525]">
                        <BeanIcon size={11} />
                        {room.cost}
                      </span>
                    </div>
                    <div className="max-w-[165px] truncate text-[10px] font-bold text-[#7D6452]">
                      {starLocked
                        ? `Requires ${room.minStars}★ Hotel`
                        : room.buffSummary}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
