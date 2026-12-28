import { useEffect, useMemo, useRef, useState } from "react";
import {
    ArrowLeft,
    ArrowUpCircle,
    Clock,
    FastForward,
    Hammer,
    MessageSquareHeart,
    MousePointer2,
    Palette,
    Pause,
    Play,
    RefreshCw,
    Trash2,
    Users,
    X,
    ZoomIn,
} from "lucide-react";
import {
    DEFAULT_HOTEL_COLOR_THEME,
    ELEVATOR_UPGRADE_COST,
    ELEVATOR_UPGRADE_MIN_STARS,
    HOTEL_COLOR_PRESETS,
    HOTEL_MAX_ROOM_LEVEL,
    HOTEL_ROOM_CATALOG,
    HOTEL_STAFF_ROLE_CATALOG,
    ROOM_UPGRADE_COSTS,
    computeHotelOccupancy,
    computeRepairBeanCost,
    getElevatorShaftCost,
    getFloorUnlockCost,
    getHotelRoomMeta,
    getHotelStaffRoleMeta,
    getRoomLevelMultiplier,
    getWingExpansionCost,
} from "../../engine";
import {
  playCoinGain,
  playHotelUpgrade,
  playSoftError,
  playTapSound,
  playTrashSoft,
} from "@/shared/utils/sound";
import { useSteepStore } from "@/store/useSteepStore";
import type {
    BuildableHotelRoomType,
    HotelBuildCategory,
    HotelRoomLevel,
    HotelStaffRole,
} from "../../types";
import { BeanIcon } from "@/shared/ui/icons";

import {
    BUILD_CATEGORIES,
    STATUS_ORB_STYLE,
    type HotelToolMode,
} from "./controlBarMeta";

export interface HotelControlBarProps {
    selectedRoomId: string | null;
    onSelectRoom: (roomId: string | null) => void;
    onBackToCafe: () => void;
    towerZoomPreset: 0.5 | 1 | 1.5;
    onChangeZoomPreset: (zoom: 0.5 | 1 | 1.5) => void;
    hotelToolMode: HotelToolMode;
    onChangeToolMode: (mode: HotelToolMode) => void;
    selectedBuildRoomType: BuildableHotelRoomType | null;
    onSelectBuildRoomType: (type: BuildableHotelRoomType | null) => void;
    onOpenLoanModal?: () => void;
    onOpenReviewsModal: () => void;
    onOpenStatsModal?: () => void;
}

export function HotelControlBar({
    selectedRoomId,
    onSelectRoom,
    onBackToCafe,
    towerZoomPreset,
    onChangeZoomPreset,
    hotelToolMode,
    onChangeToolMode,
    selectedBuildRoomType,
    onSelectBuildRoomType,
    onOpenReviewsModal,
}: HotelControlBarProps) {
    const hotel = useSteepStore((s) => s.hotel);
    const beans = useSteepStore((s) => s.beans);
    const soundEnabled = useSteepStore((s) => s.soundEnabled);

    const upgradeHotelRoom = useSteepStore((s) => s.upgradeHotelRoom);
    const swapHotelRoomType = useSteepStore((s) => s.swapHotelRoomType);
    const demolishHotelRoom = useSteepStore((s) => s.demolishHotelRoom);
    const fluffHotelRoom = useSteepStore((s) => s.fluffHotelRoom);
    const repairHotelRoom = useSteepStore((s) => s.repairHotelRoom);
    const unlockHotelFloor = useSteepStore((s) => s.unlockHotelFloor);
    const expandHotelWing = useSteepStore((s) => s.expandHotelWing);
    const expandElevatorShaft = useSteepStore((s) => s.expandElevatorShaft);
    const upgradeHotelElevator = useSteepStore((s) => s.upgradeHotelElevator);
    const hireHotelStaffRole = useSteepStore((s) => s.hireHotelStaffRole);
    const fireHotelStaffMember = useSteepStore((s) => s.fireHotelStaffMember);
    const setHotelSpeed = useSteepStore((s) => s.setHotelSpeed);
    const setHotelColorTheme = useSteepStore((s) => s.setHotelColorTheme);

    const [buildCategory, setBuildCategory] =
        useState<HotelBuildCategory>("rooms");
    const [staffDrawerOpen, setStaffDrawerOpen] = useState(false);
    const [paintDrawerOpen, setPaintDrawerOpen] = useState(false);
    const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
    const feedbackTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (feedbackTimerRef.current !== null) {
                window.clearTimeout(feedbackTimerRef.current);
            }
        };
    }, []);

    const occupancy = useMemo(() => computeHotelOccupancy(hotel), [hotel]);
    const towerRooms = useMemo(
        () => hotel.rooms.filter((r) => r.floor >= 2),
        [hotel.rooms],
    );

    const inspectedRoom = useMemo(() => {
        if (!selectedRoomId) return null;
        return (
            towerRooms.find(
                (r) =>
                    r.id === selectedRoomId &&
                    r.type !== null &&
                    r.type !== "lobby",
            ) ?? null
        );
    }, [towerRooms, selectedRoomId]);

    const inspectedMeta = inspectedRoom
        ? getHotelRoomMeta(inspectedRoom.type)
        : undefined;
    const inspectedOccupant = useMemo(() => {
        if (!inspectedRoom?.occupantGuestId) return null;
        return (
            hotel.guests.find((g) => g.id === inspectedRoom.occupantGuestId) ??
            null
        );
    }, [inspectedRoom, hotel.guests]);

    const targetEmptySlot = useMemo(() => {
        if (selectedRoomId) {
            const selected = towerRooms.find(
                (r) => r.id === selectedRoomId && r.type === null,
            );
            if (selected) return selected;
        }
        return towerRooms.find((r) => r.type === null) ?? null;
    }, [towerRooms, selectedRoomId]);

    const nextFloor = Math.max(3, hotel.unlockedFloors + 1);
    const nextFloorCost = getFloorUnlockCost(nextFloor);
    const nextWingSlots = hotel.slotsPerFloor + 1;
    const nextWingCost = getWingExpansionCost(nextWingSlots);
    const activeColorTheme = hotel.colorTheme ?? DEFAULT_HOTEL_COLOR_THEME;
    const canExpandShaft = hotel.elevatorMaxFloor < hotel.unlockedFloors;
    const nextShaftCost = canExpandShaft
        ? getElevatorShaftCost(hotel.elevatorMaxFloor + 1)
        : 0;
    const canUpgradeLift =
        hotel.elevatorTier < 2 &&
        Math.max(hotel.certifiedStars, hotel.stars) >=
            ELEVATOR_UPGRADE_MIN_STARS;

    const showNotice = (msg: string) => {
        if (feedbackTimerRef.current !== null) {
            window.clearTimeout(feedbackTimerRef.current);
        }
        setFeedbackMsg(msg);
        feedbackTimerRef.current = window.setTimeout(() => {
            setFeedbackMsg((curr) => (curr === msg ? null : curr));
            feedbackTimerRef.current = null;
        }, 2600);
    };

    const handleBuildRoom = (type: BuildableHotelRoomType, cost: number) => {
        playTapSound(soundEnabled);
        // Toggle off if clicking the already-selected blueprint
        if (hotelToolMode === "build" && selectedBuildRoomType === type) {
            onSelectBuildRoomType(null);
            onChangeToolMode("select");
            return;
        }
        // NEVER auto-build! Select blueprint & highlight empty rooms with green borders.
        onChangeToolMode("build");
        onSelectBuildRoomType(type);
        const meta = getHotelRoomMeta(type);
        if (!targetEmptySlot) {
            showNotice(
                `Selected ${meta?.name ?? type} — unlock a floor or wing for empty slots.`,
            );
        } else if (beans < cost) {
            showNotice(`Need ${cost} Beans to place ${meta?.name ?? type}.`);
        } else {
            showNotice(
                `Click any green-bordered empty room to build ${meta?.name ?? type} (${cost} Beans).`,
            );
        }
    };

    const handleUpgradeRoom = () => {
        if (!inspectedRoom) return;
        const currentLv: HotelRoomLevel = inspectedRoom.level ?? 1;
        if (currentLv >= HOTEL_MAX_ROOM_LEVEL) return;
        const cost = ROOM_UPGRADE_COSTS[currentLv as 1 | 2];
        if (beans < cost) {
            playSoftError(soundEnabled);
            showNotice(`Need ${cost} Beans to upgrade to Lv.${currentLv + 1}.`);
            return;
        }
        const res = upgradeHotelRoom(inspectedRoom.id);
        if (res.ok) {
            playHotelUpgrade(soundEnabled);
            showNotice(`Upgraded to Lv.${res.newLevel}!`);
        } else {
            playSoftError(soundEnabled);
            showNotice(res.reason ?? "Could not upgrade room.");
        }
    };

    const handleSwapRoom = (newType: BuildableHotelRoomType) => {
        if (!inspectedRoom || inspectedRoom.type === newType) return;
        const res = swapHotelRoomType(inspectedRoom.id, newType);
        if (res.ok) {
            playHotelUpgrade(soundEnabled);
            const nextMeta = getHotelRoomMeta(newType);
            showNotice(`Swapped to ${nextMeta?.name ?? "new room"}!`);
        } else {
            playSoftError(soundEnabled);
            showNotice(res.reason ?? "Could not swap room type.");
        }
    };

    const handleDemolishInspected = () => {
        if (!inspectedRoom) return;
        const res = demolishHotelRoom(inspectedRoom.id);
        if (res.ok) {
            playTrashSoft(soundEnabled);
            onSelectRoom(null);
            showNotice(`Demolished room (+${res.refund} Beans refund).`);
        } else {
            playSoftError(soundEnabled);
            showNotice(res.reason ?? "Could not demolish room.");
        }
    };

    const handleHireRole = (role: HotelStaffRole) => {
        const res = hireHotelStaffRole(role);
        if (res.ok) {
            playCoinGain(soundEnabled);
            showNotice(`Hired ${res.member?.name ?? role}!`);
        } else {
            playSoftError(soundEnabled);
            showNotice(res.reason ?? "Could not hire staff.");
        }
    };

    const handleFireStaff = (instanceId: string, name: string) => {
        const res = fireHotelStaffMember(instanceId);
        if (res.ok) {
            playTrashSoft(soundEnabled);
            showNotice(`Let ${name} go.`);
        }
    };

    const handleUnlockFloor = () => {
        const res = unlockHotelFloor();
        if (res.ok) {
            playHotelUpgrade(soundEnabled);
            showNotice(`Unlocked Floor ${res.floor}!`);
        } else {
            playSoftError(soundEnabled);
            showNotice(
                `Need ${nextFloorCost} Beans to unlock Floor ${nextFloor}.`,
            );
        }
    };

    const handleExpandWing = () => {
        const res = expandHotelWing();
        if (res.ok) {
            playHotelUpgrade(soundEnabled);
            showNotice(
                `Expanded wing to ${res.slotsPerFloor} slots per floor!`,
            );
        } else {
            playSoftError(soundEnabled);
            showNotice(res.reason ?? "Could not expand wing.");
        }
    };

    const handleExpandShaft = () => {
        const res = expandElevatorShaft();
        if (res.ok) {
            playHotelUpgrade(soundEnabled);
            showNotice(
                `Elevator shaft extended to Floor ${res.elevatorMaxFloor}!`,
            );
        } else {
            playSoftError(soundEnabled);
            showNotice(res.reason ?? "Could not expand shaft.");
        }
    };

    const handleUpgradeLift = () => {
        const res = upgradeHotelElevator();
        if (res.ok) {
            playHotelUpgrade(soundEnabled);
            showNotice("Upgraded Elevator to Tier 2 (8-rider express)!");
        } else {
            playSoftError(soundEnabled);
            showNotice(res.reason ?? "Could not upgrade elevator.");
        }
    };

    const categoryRooms = useMemo(
        () => HOTEL_ROOM_CATALOG.filter((r) => r.category === buildCategory),
        [buildCategory],
    );

    const repPct = Math.max(
        0,
        Math.min(100, Math.round(hotel.reputation / 10)),
    );
    const inspectedLevel: HotelRoomLevel = inspectedRoom?.level ?? 1;
    const canUpgradeInspected =
        Boolean(inspectedRoom) && inspectedLevel < HOTEL_MAX_ROOM_LEVEL;
    const upgradeCost =
        inspectedLevel < HOTEL_MAX_ROOM_LEVEL
            ? ROOM_UPGRADE_COSTS[inspectedLevel as 1 | 2]
            : 0;
    const inspectedMult = getRoomLevelMultiplier(inspectedLevel);
    const inspectedCondition = inspectedRoom
        ? Math.round(inspectedRoom.condition)
        : 100;
    const inspectedConditionBarColor =
        inspectedCondition < 30
            ? "bg-[#D9534F]"
            : inspectedCondition < 65
              ? "bg-[#E5B84B]"
              : "bg-[#6FB07B]";
    const inspectedNeedsClean = Boolean(
        inspectedRoom &&
        (inspectedRoom.needsFluff || inspectedRoom.messLevel >= 40),
    );
    const inspectedNeedsLift = Boolean(
        inspectedRoom && inspectedRoom.floor > hotel.elevatorMaxFloor,
    );
    const inspectedCleanPct = inspectedRoom
        ? Math.max(0, Math.round(100 - inspectedRoom.messLevel))
        : 100;
    const inspectedStatus = inspectedRoom
        ? STATUS_ORB_STYLE[inspectedRoom.statusLight]
        : STATUS_ORB_STYLE.green;

    return (
        <>
            {/* Fleeting feedback toast */}
            {feedbackMsg && (
                <div className="pointer-events-none fixed bottom-[calc(5rem+var(--safe-bottom))] left-1/2 z-40 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 [@media(max-height:500px)]:bottom-[calc(3.5rem+var(--safe-bottom))]">
                    <div className="cafe-pill animate-pop-in bg-[#FFF1B8] px-3.5 py-1 text-xs font-extrabold text-[#4A3525]">
                        {feedbackMsg}
                    </div>
                </div>
            )}

            {/* LEFT / BOTTOM-LEFT DOCKED ROOM INSPECTOR (never dead-center over the 3D tower!) */}
            {inspectedRoom && inspectedMeta && (
                <aside
                    aria-label="Room Inspector"
                    className="ac-card fixed right-[max(0.75rem,var(--safe-right))] bottom-[calc(5rem+var(--safe-bottom))] left-[max(0.75rem,var(--safe-left))] z-30 max-h-[calc(100dvh-var(--top-hud-h,56px)-6.5rem-var(--safe-bottom))] animate-pop-in overflow-y-auto overscroll-contain bg-[#FFFBF0]/98 p-3 text-left sm:right-auto sm:w-[268px] [@media(max-height:500px)]:bottom-[calc(3.5rem+var(--safe-bottom))] [@media(max-height:500px)]:max-h-[calc(100dvh-var(--top-hud-h,56px)-4.5rem-var(--safe-bottom))] [@media(max-height:500px)]:p-2.5">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <span
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#4A3525] text-base"
                                style={{
                                    backgroundColor: `${inspectedMeta.accentHex}33`,
                                }}
                                aria-hidden="true">
                                {inspectedMeta.emoji}
                            </span>
                            <div className="min-w-0">
                                <div className="font-display truncate text-xs font-bold text-[#4A3525]">
                                    {inspectedMeta.name}
                                </div>
                                <div className="flex items-center gap-1 text-[10px] font-extrabold text-[#7D6452]">
                                    <span>
                                        F{inspectedRoom.floor}·S
                                        {inspectedRoom.slotIndex + 1}
                                    </span>
                                    <span className="rounded-full border border-[#4A3525]/40 bg-[#F6C453] px-1.5 text-[9px] font-black text-[#4A3525]">
                                        Lv.{inspectedLevel}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                playTapSound(soundEnabled);
                                onSelectRoom(null);
                            }}
                            aria-label="Close room inspector"
                            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#4A3525]/35 bg-[#FFFDF7] text-[#7D6452] hover:text-[#4A3525]">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-1">
                        <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${inspectedStatus.pill}`}>
                            <span
                                className={`h-2 w-2 rounded-full ${inspectedStatus.dot}`}
                            />
                            {inspectedStatus.label}
                        </span>
                        <span className="text-[10px] font-bold text-[#5E4738]">
                            {inspectedOccupant
                                ? inspectedOccupant.name
                                : "Vacant"}
                        </span>
                    </div>

                    {/* Condition & Cleanliness Bars */}
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] font-extrabold text-[#4A3525]">
                        <div>
                            <div className="flex justify-between">
                                <span>Condition</span>
                                <span className="tabular-nums">
                                    {inspectedCondition}%
                                </span>
                            </div>
                            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full border border-[#4A3525]/35 bg-[#EDE2CE]">
                                <div
                                    className={`h-full ${inspectedConditionBarColor}`}
                                    style={{ width: `${inspectedCondition}%` }}
                                />
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between">
                                <span>Clean</span>
                                <span className="tabular-nums">
                                    {inspectedCleanPct}%
                                </span>
                            </div>
                            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full border border-[#4A3525]/35 bg-[#EDE2CE]">
                                <div
                                    className="h-full bg-[#5B8FB9]"
                                    style={{ width: `${inspectedCleanPct}%` }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Room Care Actions */}
                    {(inspectedRoom.condition < 100 || inspectedNeedsClean) && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {inspectedRoom.condition < 100 &&
                                (() => {
                                    const repairCost = computeRepairBeanCost(
                                        inspectedRoom.condition,
                                    );
                                    const canAffordRepair = beans >= repairCost;
                                    return (
                                        <button
                                            type="button"
                                            disabled={!canAffordRepair}
                                            title={
                                                canAffordRepair
                                                    ? `Repair room to 100% for ${repairCost} Beans`
                                                    : `Need ${repairCost} Beans to repair`
                                            }
                                            onClick={() => {
                                                const res = repairHotelRoom(
                                                    inspectedRoom.id,
                                                );
                                                if (res.ok) {
                                                    playHotelUpgrade(
                                                        soundEnabled,
                                                    );
                                                    showNotice(
                                                        `Repaired to 100% (-${res.cost} Beans)!`,
                                                    );
                                                } else {
                                                    playTapSound(soundEnabled);
                                                    showNotice(
                                                        res.reason ??
                                                            `Need ${repairCost} Beans.`,
                                                    );
                                                }
                                            }}
                                            className={`ac-pill-btn inline-flex flex-1 cursor-pointer items-center justify-center gap-1 px-2 py-1 text-[10.5px] font-extrabold disabled:cursor-not-allowed disabled:opacity-50 ${
                                                inspectedRoom.condition < 30
                                                    ? "bg-[#D9534F] text-[#FFFBF0] hover:bg-[#E26460]"
                                                    : inspectedRoom.condition <
                                                        65
                                                      ? "bg-[#F6C453] text-[#4A3525] hover:bg-[#FFD36E]"
                                                      : "bg-[#DCEFE0] text-[#245130] hover:bg-[#CBE7D1]"
                                            }`}>
                                            <span>
                                                🔧 Repair ({repairCost} Beans)
                                            </span>
                                        </button>
                                    );
                                })()}
                            {inspectedNeedsClean && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const res = fluffHotelRoom(
                                            inspectedRoom.id,
                                        );
                                        if (res.ok) {
                                            playCoinGain(soundEnabled);
                                            showNotice(
                                                "Cleaned room! +4 Beans",
                                            );
                                        }
                                    }}
                                    className="ac-pill-btn inline-flex flex-1 cursor-pointer items-center justify-center gap-1 bg-[#FFF3C4] px-2 py-1 text-[10.5px] font-extrabold text-[#4A3525] hover:bg-[#FFE999]">
                                    <span>✨ Clean (+4)</span>
                                </button>
                            )}
                        </div>
                    )}

                    {/* Elevator Reach Notice */}
                    {inspectedNeedsLift && (
                        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#8C6D3F]/45 bg-[#EAECEF] px-2 py-1.5 text-[10px] font-extrabold text-[#3B261C]">
                            <span>
                                🛗 Elevator stops at F{hotel.elevatorMaxFloor}
                            </span>
                            <button
                                type="button"
                                disabled={
                                    !canExpandShaft || beans < nextShaftCost
                                }
                                onClick={handleExpandShaft}
                                className="cursor-pointer rounded-full border border-[#4A3525] bg-[#7EC4CF] px-2 py-0.5 text-[9.5px] font-black text-[#241C18] hover:bg-[#9FD6E0] disabled:cursor-not-allowed disabled:opacity-50">
                                Extend Shaft
                            </button>
                        </div>
                    )}

                    <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-[#7D6452]">
                        <span>
                            +
                            {Math.round(
                                inspectedMeta.stayBeans * inspectedMult,
                            )}{" "}
                            Beans/stay
                        </span>
                        <span>Visits: {inspectedRoom.visitsCount}</span>
                    </div>

                    {/* Upgrade & Demolish */}
                    <div className="mt-2.5 flex items-center gap-1.5">
                        {canUpgradeInspected ? (
                            <button
                                type="button"
                                disabled={beans < upgradeCost}
                                onClick={handleUpgradeRoom}
                                className="ac-pill-btn inline-flex flex-1 cursor-pointer items-center justify-center gap-1 bg-[#6FB07B] px-2 py-1 text-[11px] font-bold text-[#FFFBF0] disabled:cursor-not-allowed disabled:opacity-50">
                                <ArrowUpCircle className="h-3.5 w-3.5" />
                                <span>Lv.{inspectedLevel + 1}</span>
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525] bg-[#FFFDF7] px-1 text-[9.5px] font-black text-[#4A3525]">
                                    <BeanIcon size={10} />
                                    {upgradeCost}
                                </span>
                            </button>
                        ) : (
                            <span className="inline-flex flex-1 items-center justify-center rounded-full border border-[#4A3525]/30 bg-[#DFF2E3] py-1 text-[10px] font-black text-[#245130]">
                                Max Lv.3
                            </span>
                        )}

                        <button
                            type="button"
                            onClick={handleDemolishInspected}
                            className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FCE4E4] px-2.5 py-1 text-[11px] font-bold text-[#8E2A2A]"
                            title="Demolish for 50% Bean refund">
                            <Trash2 className="h-3 w-3" />
                            <span>Demolish</span>
                        </button>
                    </div>

                    {/* Swap quick list */}
                    <div className="mt-2 border-t border-dashed border-[#4A3525]/25 pt-2">
                        <div className="mb-1 flex items-center gap-1 text-[9.5px] font-black text-[#7D6452] uppercase">
                            <RefreshCw className="h-2.5 w-2.5" /> Swap (50%
                            credit)
                        </div>
                        <div className="flex flex-wrap gap-1">
                            {HOTEL_ROOM_CATALOG.filter(
                                (r) => r.type !== inspectedRoom.type,
                            )
                                .slice(0, 6)
                                .map((opt) => {
                                    const locked =
                                        Boolean(opt.minStars) &&
                                        hotel.stars < (opt.minStars ?? 0);
                                    const swapCost = Math.max(
                                        15,
                                        opt.cost -
                                            Math.floor(
                                                inspectedMeta.cost * 0.5,
                                            ),
                                    );
                                    return (
                                        <button
                                            key={opt.type}
                                            type="button"
                                            disabled={
                                                locked || beans < swapCost
                                            }
                                            onClick={() =>
                                                handleSwapRoom(opt.type)
                                            }
                                            className="inline-flex cursor-pointer items-center gap-0.5 rounded-full border border-[#4A3525]/55 bg-[#FFFDF7] px-1.5 py-0.5 text-[9.5px] font-bold text-[#4A3525] hover:bg-[#FFF1B8] disabled:opacity-45">
                                            <span>{opt.emoji}</span>
                                            <span>{swapCost}</span>
                                        </button>
                                    );
                                })}
                        </div>
                    </div>
                </aside>
            )}

            {/* RIGHT SIDE DOCKED STAFF DRAWER (keeps center of 3D tower unobstructed!) */}
            {staffDrawerOpen && (
                <aside
                    aria-label="Hotel Staff Roster"
                    className="ac-card fixed right-[max(0.75rem,var(--safe-right))] bottom-[calc(5rem+var(--safe-bottom))] left-[max(0.75rem,var(--safe-left))] z-30 flex max-h-[min(65dvh,calc(100dvh-var(--top-hud-h,56px)-6.5rem-var(--safe-bottom)))] flex-col bg-[#FFFBF0]/98 p-3 text-left sm:left-auto sm:w-[280px] [@media(max-height:500px)]:bottom-[calc(3.5rem+var(--safe-bottom))] [@media(max-height:500px)]:left-auto [@media(max-height:500px)]:max-h-[calc(100dvh-var(--top-hud-h,56px)-5rem-var(--safe-bottom))] [@media(max-height:500px)]:w-[min(460px,62vw)] [@media(max-height:500px)]:p-2.5">
                    <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-bold text-[#4A3525]">
                            Staff Roster ({hotel.staffPositions.length})
                        </span>
                        <button
                            type="button"
                            onClick={() => setStaffDrawerOpen(false)}
                            aria-label="Close staff drawer"
                            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[#4A3525]/35 bg-[#FFFDF7] text-[#7D6452]">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    <hr className="ac-dashed-divider my-2 [@media(max-height:500px)]:my-1.5" />

                    <div className="flex-1 space-y-2 overflow-y-auto overscroll-contain pr-0.5">
                        <div className="space-y-2 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:space-y-0">
                            {HOTEL_STAFF_ROLE_CATALOG.map((roleItem) => {
                                const count = hotel.staffPositions.filter(
                                    (s) => s.role === roleItem.role,
                                ).length;
                                const canAfford = beans >= roleItem.hireCost;
                                return (
                                    <div
                                        key={roleItem.role}
                                        className="rounded-2xl border-2 border-[#4A3525]/30 bg-[#FFFDF7] p-2.5 [@media(max-height:500px)]:p-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1 text-xs font-extrabold text-[#4A3525]">
                                                    <span>{roleItem.emoji}</span>
                                                    <span>{roleItem.name}</span>
                                                    <span className="rounded-full bg-[#F7EFE0] px-1.5 text-[9.5px] font-black">
                                                        ×{count}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 text-[10px] font-bold text-[#9C5623]">
                                                    {roleItem.salaryPerCycle}{" "}
                                                    Beans/cycle salary
                                                </p>
                                                <p className="mt-0.5 text-[10px] leading-snug font-semibold text-[#7D6452]">
                                                    {roleItem.description}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={!canAfford}
                                                onClick={() =>
                                                    handleHireRole(roleItem.role)
                                                }
                                                className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center gap-1 bg-[#F6C453] px-2 py-1 text-[10.5px] font-extrabold text-[#4A3525] disabled:opacity-45">
                                                <BeanIcon size={11} />
                                                <span>{roleItem.hireCost}</span>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {hotel.staffPositions.length > 0 && (
                            <div className="border-t border-dashed border-[#4A3525]/25 pt-2">
                                <div className="mb-1 text-[9.5px] font-black tracking-wide text-[#7D6452] uppercase">
                                    Active Employees
                                </div>
                                <div className="space-y-1 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:gap-1.5 [@media(max-height:500px)]:space-y-0">
                                    {hotel.staffPositions.map((s) => {
                                        const meta = getHotelStaffRoleMeta(
                                            s.role,
                                        );
                                        return (
                                            <div
                                                key={s.instanceId}
                                                className="flex items-center justify-between gap-2 rounded-xl border border-[#4A3525]/25 bg-[#FFFDF7] px-2 py-1 text-[10.5px] font-bold text-[#4A3525]">
                                                <span className="truncate">
                                                    {meta.emoji} {s.name} (
                                                    {s.role})
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleFireStaff(
                                                            s.instanceId,
                                                            s.name,
                                                        )
                                                    }
                                                    className="cursor-pointer rounded-full border border-[#D9534F]/50 bg-[#FCE4E4] px-1.5 py-0.5 text-[9px] font-black text-[#8E2A2A]">
                                                    Fire
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </aside>
            )}

            {/* RIGHT SIDE DOCKED PAINT DRAWER (keeps center of 3D tower unobstructed!) */}
            {paintDrawerOpen && (
                <aside
                    aria-label="Hotel Paint Customizer"
                    className="ac-card fixed right-[max(0.75rem,var(--safe-right))] bottom-[calc(5rem+var(--safe-bottom))] left-[max(0.75rem,var(--safe-left))] z-30 flex max-h-[min(65dvh,calc(100dvh-var(--top-hud-h,56px)-6.5rem-var(--safe-bottom)))] flex-col bg-[#FFFBF0]/98 p-3 text-left sm:left-auto sm:w-[290px] [@media(max-height:500px)]:bottom-[calc(3.5rem+var(--safe-bottom))] [@media(max-height:500px)]:left-auto [@media(max-height:500px)]:max-h-[calc(100dvh-var(--top-hud-h,56px)-5rem-var(--safe-bottom))] [@media(max-height:500px)]:w-[min(460px,62vw)] [@media(max-height:500px)]:p-2.5">
                    <div className="flex items-center justify-between">
                        <span className="font-display inline-flex items-center gap-1.5 text-sm font-bold text-[#4A3525]">
                            <Palette className="h-4 w-4 text-[#D47452]" />
                            Hotel Paint
                        </span>
                        <button
                            type="button"
                            onClick={() => setPaintDrawerOpen(false)}
                            aria-label="Close paint drawer"
                            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[#4A3525]/35 bg-[#FFFDF7] text-[#7D6452]">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    <hr className="ac-dashed-divider my-2 [@media(max-height:500px)]:my-1.5" />

                    <div className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain pr-0.5 [@media(max-height:500px)]:space-y-2">
                        <div>
                            <div className="mb-1.5 text-[9.5px] font-black tracking-wide text-[#7D6452] uppercase">
                                Cozy Theme Presets
                            </div>
                            <div className="grid grid-cols-1 gap-1.5 [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:gap-1.5">
                                {HOTEL_COLOR_PRESETS.map((preset) => {
                                    const isActive =
                                        activeColorTheme.presetId ===
                                        preset.presetId;
                                    return (
                                        <button
                                            key={preset.presetId}
                                            type="button"
                                            onClick={() => {
                                                playTapSound(soundEnabled);
                                                setHotelColorTheme({
                                                    presetId: preset.presetId,
                                                    wall: preset.wall,
                                                    roof: preset.roof,
                                                    trim: preset.trim,
                                                    accent: preset.accent,
                                                });
                                                showNotice(
                                                    `Painted ${preset.name}!`,
                                                );
                                            }}
                                            className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-1.5 text-left transition-all ${
                                                isActive
                                                    ? "border-[#4A3525] bg-[#FFF1B8] ring-2 ring-[#F6C453]"
                                                    : "border-[#4A3525]/25 bg-[#FFFDF7] hover:border-[#4A3525]/60"
                                            }`}>
                                            <span className="truncate text-[11px] font-extrabold text-[#4A3525]">
                                                {preset.name}
                                            </span>
                                            <span className="flex shrink-0 items-center gap-1">
                                                {[
                                                    preset.wall,
                                                    preset.roof,
                                                    preset.trim,
                                                    preset.accent,
                                                ].map((hex, i) => (
                                                    <span
                                                        key={i}
                                                        className="h-3.5 w-3.5 rounded-full border border-[#4A3525]/45"
                                                        style={{
                                                            backgroundColor:
                                                                hex,
                                                        }}
                                                    />
                                                ))}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="border-t border-dashed border-[#4A3525]/25 pt-2">
                            <div className="mb-1.5 text-[9.5px] font-black tracking-wide text-[#7D6452] uppercase">
                                Custom Exterior Colors
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                                {(
                                    [
                                        { key: "wall", label: "Walls" },
                                        { key: "roof", label: "Roof" },
                                        { key: "trim", label: "Trim" },
                                        { key: "accent", label: "Accent" },
                                    ] as const
                                ).map(({ key, label }) => {
                                    const hexValue = /^#[0-9a-fA-F]{6}$/.test(
                                        activeColorTheme[key],
                                    )
                                        ? activeColorTheme[key]
                                        : DEFAULT_HOTEL_COLOR_THEME[key];
                                    return (
                                        <label
                                            key={key}
                                            className="flex cursor-pointer items-center justify-between gap-1.5 rounded-xl border border-[#4A3525]/30 bg-[#FFFDF7] px-2 py-1.5 text-[10.5px] font-extrabold text-[#4A3525]">
                                            <span>{label}</span>
                                            <span className="flex items-center gap-1">
                                                <span className="font-mono text-[9px] font-bold text-[#7D6452] uppercase">
                                                    {hexValue}
                                                </span>
                                                <input
                                                    type="color"
                                                    aria-label={`${label} color`}
                                                    value={hexValue}
                                                    onChange={(e) =>
                                                        setHotelColorTheme({
                                                            presetId: "custom",
                                                            [key]: e.target
                                                                .value,
                                                        })
                                                    }
                                                    className="h-5 w-6 cursor-pointer rounded border border-[#4A3525]/40 bg-transparent p-0"
                                                />
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                playTapSound(soundEnabled);
                                setHotelColorTheme({
                                    ...DEFAULT_HOTEL_COLOR_THEME,
                                });
                                showNotice(
                                    "Reset hotel colors to Classic Terracotta!",
                                );
                            }}
                            className="ac-pill-btn inline-flex w-full cursor-pointer items-center justify-center gap-1.5 bg-[#F7EFE0] px-3 py-1.5 text-[11px] font-extrabold text-[#4A3525] hover:bg-[#FFF1B8]">
                            <RefreshCw className="h-3 w-3" />
                            <span>Reset Default</span>
                        </button>
                    </div>
                </aside>
            )}

            {/* COMPACT 6-CATEGORY BUILD DRAWER (shown above bottom dock when toolMode === 'build') */}
            {hotelToolMode === "build" && (
                <div className="pointer-events-none fixed right-[max(0.75rem,var(--safe-right))] bottom-[calc(4.5rem+var(--safe-bottom))] left-[max(0.75rem,var(--safe-left))] z-30 flex justify-center [@media(max-height:500px)]:bottom-[calc(3.4rem+var(--safe-bottom))]">
                    <div className="ac-panel pointer-events-auto flex max-w-full flex-col gap-1.5 overflow-y-auto overscroll-contain bg-[#FFFBF0]/96 px-2.5 py-1.5 sm:px-3 sm:py-2 [@media(max-height:500px)]:max-h-[34dvh] [@media(max-height:500px)]:gap-1 [@media(max-height:500px)]:py-1">
                        {/* Category Tabs */}
                        <div className="flex items-center gap-1 overflow-x-auto">
                            {BUILD_CATEGORIES.map((cat) => {
                                const active = buildCategory === cat.id;
                                return (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => {
                                            playTapSound(soundEnabled);
                                            setBuildCategory(cat.id);
                                        }}
                                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border-[1.8px] px-2.5 py-0.5 text-[10.5px] font-extrabold transition-colors [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:text-[10px] [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px] ${
                                            active
                                                ? "border-[#4A3525] bg-[#4A3525] text-[#FFFBF0]"
                                                : "border-[#4A3525]/35 bg-[#FFFDF7] text-[#4A3525] hover:bg-[#FFF1B8]"
                                        }`}>
                                        <span>{cat.emoji}</span>
                                        <span>{cat.label}</span>
                                    </button>
                                );
                            })}

                            <span className="ml-auto shrink-0 pl-2 text-[10px] font-black text-[#7D6452]">
                                {targetEmptySlot
                                    ? `Next: F${targetEmptySlot.floor}·S${targetEmptySlot.slotIndex + 1}`
                                    : "All Slots Full"}
                            </span>
                        </div>

                        {/* Category Cards */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                            {buildCategory === "elevators" ? (
                                <>
                                    <button
                                        type="button"
                                        disabled={
                                            !canExpandShaft ||
                                            beans < nextShaftCost
                                        }
                                        onClick={handleExpandShaft}
                                        className="cafe-tile flex shrink-0 cursor-pointer items-center gap-2 bg-[#FFFDF7] px-2.5 py-1.5 text-left disabled:opacity-50 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(pointer:coarse)]:min-h-[44px]">
                                        <span className="text-base">🛗</span>
                                        <div>
                                            <div className="text-[11px] font-extrabold text-[#4A3525]">
                                                {canExpandShaft
                                                    ? `Extend Shaft → F${hotel.elevatorMaxFloor + 1}`
                                                    : "Shaft Complete"}
                                            </div>
                                            <div className="text-[9.5px] font-bold text-[#7D6452]">
                                                {canExpandShaft
                                                    ? `${nextShaftCost} Beans`
                                                    : `Reaches F${hotel.unlockedFloors}`}
                                            </div>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        disabled={
                                            !canUpgradeLift ||
                                            beans < ELEVATOR_UPGRADE_COST
                                        }
                                        onClick={handleUpgradeLift}
                                        className="cafe-tile flex shrink-0 cursor-pointer items-center gap-2 bg-[#FFFDF7] px-2.5 py-1.5 text-left disabled:opacity-50 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(pointer:coarse)]:min-h-[44px]">
                                        <span className="text-base">✨</span>
                                        <div>
                                            <div className="text-[11px] font-extrabold text-[#4A3525]">
                                                {hotel.elevatorTier >= 2
                                                    ? "Elevator Tier 2 Active"
                                                    : "Upgrade Lift (Tier 2)"}
                                            </div>
                                            <div className="text-[9.5px] font-bold text-[#7D6452]">
                                                {hotel.elevatorTier >= 2
                                                    ? "8-rider brass express"
                                                    : `${ELEVATOR_UPGRADE_COST} Beans · ${ELEVATOR_UPGRADE_MIN_STARS}★`}
                                            </div>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        disabled={beans < nextFloorCost}
                                        onClick={handleUnlockFloor}
                                        className="cafe-tile flex shrink-0 cursor-pointer items-center gap-2 bg-[#FFF1B8] px-2.5 py-1.5 text-left disabled:opacity-50 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(pointer:coarse)]:min-h-[44px]">
                                        <span className="text-base">🏗️</span>
                                        <div>
                                            <div className="text-[11px] font-extrabold text-[#4A3525]">
                                                Unlock Floor {nextFloor}
                                            </div>
                                            <div className="text-[9.5px] font-bold text-[#7D6452]">
                                                {nextFloorCost} Beans
                                            </div>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        disabled={beans < nextWingCost}
                                        onClick={handleExpandWing}
                                        className="cafe-tile flex shrink-0 cursor-pointer items-center gap-2 bg-[#EAF6EC] px-2.5 py-1.5 text-left disabled:opacity-50 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(pointer:coarse)]:min-h-[44px]">
                                        <span className="text-base">↔️</span>
                                        <div>
                                            <div className="text-[11px] font-extrabold text-[#4A3525]">
                                                Expand Wing ({nextWingSlots}{" "}
                                                slots)
                                            </div>
                                            <div className="text-[9.5px] font-bold text-[#7D6452]">
                                                {nextWingCost} Beans
                                            </div>
                                        </div>
                                    </button>
                                </>
                            ) : (
                                categoryRooms.map((room) => {
                                    const starLocked =
                                        Boolean(room.minStars) &&
                                        hotel.stars < (room.minStars ?? 0);
                                    const isSelected =
                                        selectedBuildRoomType === room.type;
                                    return (
                                        <button
                                            key={room.type}
                                            type="button"
                                            disabled={starLocked}
                                            onClick={() =>
                                                handleBuildRoom(
                                                    room.type,
                                                    room.cost,
                                                )
                                            }
                                            title={`${room.name} — ${room.buffSummary}`}
                                            className={`cafe-tile flex shrink-0 cursor-pointer items-center gap-2 px-2 py-1 text-left disabled:opacity-50 sm:px-2.5 sm:py-1.5 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 [@media(pointer:coarse)]:min-h-[44px] ${
                                                isSelected
                                                    ? "bg-[#FFF1B8] ring-2 ring-[#4A3525]"
                                                    : "bg-[#FFFDF7]"
                                            }`}>
                                            <span
                                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 border-[#4A3525] text-sm sm:h-7 sm:w-7 [@media(max-height:500px)]:h-6 [@media(max-height:500px)]:w-6"
                                                style={{
                                                    backgroundColor: `${room.accentHex}33`,
                                                }}>
                                                {room.emoji}
                                            </span>
                                            <div>
                                                <div className="flex items-center gap-1 text-[11px] font-extrabold text-[#4A3525]">
                                                    <span>{room.name}</span>
                                                    <span className="inline-flex items-center gap-0.5 rounded-full border border-[#4A3525] bg-[#FFF1B8] px-1 text-[9.5px] font-black">
                                                        <BeanIcon size={10} />
                                                        {room.cost}
                                                    </span>
                                                </div>
                                                <div className="text-[9.5px] font-bold text-[#7D6452]">
                                                    {starLocked
                                                        ? `Requires ${room.minStars}★`
                                                        : `+${room.stayBeans}/stay · -${room.upkeepPerCycle} upkeep`}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Persistent Green-Border Placement Mode Banner */}
            {hotelToolMode === "build" &&
                selectedBuildRoomType &&
                (() => {
                    const placingMeta = getHotelRoomMeta(selectedBuildRoomType);
                    return (
                        <div className="pointer-events-none fixed top-[calc(var(--top-hud-h,56px)+0.25rem)] left-1/2 z-40 w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 sm:top-[calc(var(--top-hud-h,56px)+0.5rem)] sm:max-w-[calc(100vw-1.5rem)]">
                            <div className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-[#2E7D46] bg-[#E8F6EA] px-2.5 py-1 text-center text-[11px] font-extrabold text-[#245130] shadow-[0_4px_12px_rgba(46,125,70,0.22)] sm:gap-2 sm:rounded-full sm:px-4 sm:py-1.5 sm:text-xs [@media(max-height:500px)]:rounded-full [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1 [@media(max-height:500px)]:text-[11px]">
                                <span aria-hidden="true">🟩</span>
                                <span>
                                    Placing{" "}
                                    <strong>
                                        {placingMeta?.name ??
                                            selectedBuildRoomType}
                                    </strong>{" "}
                                    <span className="hidden sm:inline">
                                        ({placingMeta?.cost ?? 0} Beans) — Click
                                        any green-bordered empty room
                                    </span>
                                    <span className="sm:hidden">
                                        · Tap empty green room
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        playTapSound(soundEnabled);
                                        onSelectBuildRoomType(null);
                                        onChangeToolMode("select");
                                    }}
                                    className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#2E7D46] bg-white px-2 py-0.5 text-[10px] font-black text-[#245130] hover:bg-[#DCF0E0]">
                                    <span className="touch-hide-kbd">Esc</span>
                                    <span>Cancel</span>
                                </button>
                            </div>
                        </div>
                    );
                })()}

            {/* SINGLE-ROW THEME HOTEL BOTTOM DOCK */}
            <div className="pointer-events-none fixed right-[max(0.5rem,var(--safe-right))] bottom-[max(0.5rem,var(--safe-bottom))] left-[max(0.5rem,var(--safe-left))] z-30 flex justify-center sm:right-[max(0.625rem,var(--safe-right))] sm:bottom-[max(0.625rem,var(--safe-bottom))] sm:left-[max(0.625rem,var(--safe-left))] [@media(max-height:500px)]:bottom-[max(0.35rem,var(--safe-bottom))]">
                <div className="ac-panel pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto overscroll-contain bg-[#FFFBF0]/96 px-1.5 py-1 sm:gap-1.5 sm:px-2 sm:py-1.5 xl:gap-2 xl:px-2.5 [@media(max-height:500px)]:gap-1 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:py-1">
                    {/* LEFT: Beans · Rep Meter · Occupancy · Day Cycle Clock (Loans removed) */}
                    <div className="flex shrink-0 items-center gap-1">
                        <div className="inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525] bg-[#FFF1B8] px-2 py-0.5 text-[10.5px] font-black text-[#4A3525] tabular-nums sm:px-2.5 sm:text-[11px]">
                            <BeanIcon size={13} />
                            <span>
                                {Math.max(
                                    0,
                                    Math.round(beans),
                                ).toLocaleString()}
                            </span>
                        </div>

                        {/* Reputation 0–1000 gradient bar */}
                        <div
                            className="hidden items-center gap-1 rounded-full border-2 border-[#4A3525]/35 bg-[#F7EFE0] px-1.5 py-0.5 xl:inline-flex"
                            title={`Hotel Reputation: ${Math.round(hotel.reputation)} / 1000`}>
                            <span className="text-[9.5px] font-black text-[#4A3525] whitespace-nowrap">
                                Rep {Math.round(hotel.reputation)}
                            </span>
                            <div className="h-1.5 w-10 overflow-hidden rounded-full border border-[#4A3525]/45 bg-[#EDE2CE] xl:w-12">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#D9534F] via-[#F6C453] to-[#4CAF6E] transition-all duration-300"
                                    style={{ width: `${repPct}%` }}
                                />
                            </div>
                        </div>

                        <span className="rounded-full border border-[#4A3525]/30 bg-[#FFFDF7] px-1.5 py-0.5 text-[10px] font-extrabold text-[#4A3525] tabular-nums">
                            {occupancy.occupied}/{occupancy.totalBuilt}
                        </span>

                        <span className="hidden items-center gap-1 rounded-full border border-[#4A3525]/30 bg-[#FFFDF7] px-1.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap text-[#5E4738] lg:inline-flex [@media(max-height:500px)]:hidden">
                            <Clock className="h-2.5 w-2.5 text-[#D47452]" />
                            Day {hotel.hotelDay}
                        </span>
                    </div>

                    <div className="h-5 w-px shrink-0 bg-[#4A3525]/20" />

                    {/* CENTER: 7 Tool Buttons (Select, Build, Staff, Paint, Reviews, Stats, Demolish) */}
                    <div className="flex shrink-0 items-center gap-1">
                        <button
                            type="button"
                            onClick={() => {
                                playTapSound(soundEnabled);
                                onSelectBuildRoomType(null);
                                onChangeToolMode("select");
                            }}
                            title="Select"
                            aria-label="Select"
                            className={`ac-pill-btn inline-flex cursor-pointer items-center gap-1 px-1.5 py-1 text-[10.5px] font-extrabold whitespace-nowrap sm:px-2 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px] ${
                                hotelToolMode === "select"
                                    ? "bg-[#4A3525] text-[#FFFBF0]"
                                    : "bg-[#FFFDF7] text-[#4A3525]"
                            }`}>
                            <MousePointer2 className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden xl:inline">Select</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                playTapSound(soundEnabled);
                                if (hotelToolMode === "build") {
                                    onSelectBuildRoomType(null);
                                    onChangeToolMode("select");
                                } else {
                                    setStaffDrawerOpen(false);
                                    setPaintDrawerOpen(false);
                                    onChangeToolMode("build");
                                }
                            }}
                            title="Build"
                            aria-label="Build"
                            className={`ac-pill-btn inline-flex cursor-pointer items-center gap-1 px-1.5 py-1 text-[10.5px] font-extrabold whitespace-nowrap sm:px-2 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px] ${
                                hotelToolMode === "build"
                                    ? "bg-[#6FB07B] text-[#FFFBF0]"
                                    : "bg-[#FFFDF7] text-[#4A3525]"
                            }`}>
                            <Hammer className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden xl:inline">Build</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                playTapSound(soundEnabled);
                                setPaintDrawerOpen(false);
                                setStaffDrawerOpen((v) => !v);
                            }}
                            title="Staff"
                            aria-label="Staff"
                            className={`ac-pill-btn inline-flex cursor-pointer items-center gap-1 px-1.5 py-1 text-[10.5px] font-extrabold whitespace-nowrap sm:px-2 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px] ${
                                staffDrawerOpen
                                    ? "bg-[#F6C453] text-[#4A3525]"
                                    : "bg-[#FFFDF7] text-[#4A3525]"
                            }`}>
                            <Users className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden xl:inline">Staff</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                playTapSound(soundEnabled);
                                setStaffDrawerOpen(false);
                                setPaintDrawerOpen((v) => !v);
                            }}
                            title="Paint"
                            aria-label="Paint"
                            className={`ac-pill-btn inline-flex cursor-pointer items-center gap-1 px-1.5 py-1 text-[10.5px] font-extrabold whitespace-nowrap sm:px-2 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px] ${
                                paintDrawerOpen
                                    ? "bg-[#F6C453] text-[#4A3525]"
                                    : "bg-[#FFFDF7] text-[#4A3525]"
                            }`}>
                            <Palette className="h-3.5 w-3.5 shrink-0 text-[#D47452]" />
                            <span className="hidden xl:inline">Paint</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                playTapSound(soundEnabled);
                                onOpenReviewsModal();
                            }}
                            title="Reviews"
                            aria-label="Reviews"
                            className="ac-pill-btn relative inline-flex cursor-pointer items-center gap-1 bg-[#FFFDF7] px-1.5 py-1 text-[10.5px] font-extrabold whitespace-nowrap text-[#4A3525] hover:bg-[#FBE4D8] sm:px-2 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px]">
                            <MessageSquareHeart className="h-3.5 w-3.5 shrink-0 text-[#D47452]" />
                            <span className="hidden xl:inline">Reviews</span>
                            {hotel.reviews.length > 0 && (
                                <span className="rounded-full border border-[#4A3525] bg-[#F6C453] px-1 text-[8.5px] font-black text-[#4A3525]">
                                    {hotel.reviews.length}
                                </span>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                playTapSound(soundEnabled);
                                onSelectBuildRoomType(null);
                                if (hotelToolMode === "demolish") {
                                    onChangeToolMode("select");
                                } else {
                                    setStaffDrawerOpen(false);
                                    setPaintDrawerOpen(false);
                                    onChangeToolMode("demolish");
                                }
                            }}
                            title="Demolish"
                            aria-label="Demolish"
                            className={`ac-pill-btn inline-flex cursor-pointer items-center gap-1 px-1.5 py-1 text-[10.5px] font-extrabold whitespace-nowrap sm:px-2 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px] ${
                                hotelToolMode === "demolish"
                                    ? "bg-[#D9534F] text-[#FFFBF0]"
                                    : "bg-[#FFFDF7] text-[#8E2A2A]"
                            }`}>
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden 2xl:inline">Demolish</span>
                        </button>
                    </div>

                    <div className="h-5 w-px shrink-0 bg-[#4A3525]/20" />

                    {/* RIGHT: Zoom (50/100/150) · Speed (|| / 1x / 2x / 4x) · Back to Lobby */}
                    <div className="flex shrink-0 items-center gap-1">
                        <div
                            className="hidden items-center rounded-full border-2 border-[#4A3525]/40 bg-[#F7EFE0] p-0.5 xl:inline-flex [@media(max-height:500px)]:hidden"
                            role="group"
                            aria-label="Tower camera zoom">
                            <ZoomIn className="mx-0.5 h-3 w-3 shrink-0 text-[#7D6452]" />
                            {([0.5, 1, 1.5] as const).map((preset) => (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => {
                                        playTapSound(soundEnabled);
                                        onChangeZoomPreset(preset);
                                    }}
                                    className={`cursor-pointer rounded-full px-1.5 py-0.5 text-[9px] font-black transition-colors ${
                                        towerZoomPreset === preset
                                            ? "bg-[#4A3525] text-[#FFFBF0]"
                                            : "text-[#7D6452] hover:text-[#4A3525]"
                                    }`}>
                                    {Math.round(preset * 100)}%
                                </button>
                            ))}
                        </div>

                        <div
                            className="inline-flex items-center rounded-full border-2 border-[#4A3525] bg-[#F7EFE0] p-0.5"
                            role="group"
                            aria-label="Hotel simulation speed">
                            {(
                                [
                                    {
                                        speed: 0 as const,
                                        label: "Pause",
                                        icon: Pause,
                                    },
                                    {
                                        speed: 1 as const,
                                        label: "1x",
                                        icon: Play,
                                    },
                                    {
                                        speed: 2 as const,
                                        label: "2x",
                                        icon: FastForward,
                                    },
                                    {
                                        speed: 4 as const,
                                        label: "4x",
                                        icon: FastForward,
                                    },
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
                                        className={`inline-flex cursor-pointer items-center gap-0.5 rounded-full px-1 py-0.5 text-[9.5px] font-black transition-colors sm:px-1.5 ${
                                            active
                                                ? "bg-[#4A3525] text-[#FFFBF0]"
                                                : "text-[#7D6452] hover:text-[#4A3525]"
                                        }`}>
                                        <Icon className="h-2.5 w-2.5 shrink-0" />
                                        {item.speed !== 0 && (
                                            <span>{item.label}</span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                playTapSound(soundEnabled);
                                onBackToCafe();
                            }}
                            className="ac-pill-btn inline-flex shrink-0 cursor-pointer items-center gap-1 bg-[#D47452] px-1.5 py-1 text-[10.5px] font-extrabold whitespace-nowrap text-[#FFFBF0] sm:px-2 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:text-[10px]">
                            <ArrowLeft
                                className="h-3.5 w-3.5 shrink-0"
                                strokeWidth={2.8}
                            />
                            <span>Lobby</span>
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
}
