import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import { computeHotelBuffs } from "@/features/hotel/engine";
import { evaluateMilestones } from "@/features/wellness";
import { playOrderDelight, playTapSound } from "@/shared/utils/sound";
import { useSteepStore } from "@/store/useSteepStore";
import type { TaskOrder } from "@/features/wellness";
import type { DailyPlanState } from "@/features/wellness";
import {
    AppTileIcon,
    CalmLeafIcon,
    SleepMoonIcon,
    SteepyLogoSvg,
    type OwlAppId,
} from "@/shared/ui/icons";
import {
    FIGMA_ASSETS,
    FIGMA_COLORS,
    FIGMA_RADII,
    FIGMA_SHADOWS,
} from "@/shared/ui/figmaTokens";
import { PawCursor, UI_ASSETS, UiAssetImg } from "@/shared/ui/UiAssetImg";

export interface OwlPhoneDrawerProps {
    open: boolean;
    onClose: () => void;
    onSelectApp: (appId: OwlAppId) => void;
    calm: number;
    isEveningWindDown: boolean;
    notesCount: number;
    claimableMilestonesCount: number;
    soundEnabled?: boolean;
    dailyPlan?: DailyPlanState | null;
    openTasks?: readonly TaskOrder[];
    onToggleFocusItem?: (id: string) => void;
    onCompleteScheduleTask?: (eventId: string) => void;
}

const PHONE_APPS: readonly {
    id: OwlAppId;
    label: string;
    hoverTitle: string;
}[] = [
    {
        id: "clinical",
        label: "Today's Care",
        hoverTitle: "Today's Check-In [1]",
    },
    {
        id: "sleep",
        label: "Share Visit",
        hoverTitle: "My Vitals & Visit Chart [V]",
    },
    {
        id: "schedule",
        label: "Schedule",
        hoverTitle: "GCal Schedule & Auto-Quiz [C]",
    },
    { id: "notes", label: "Modules", hoverTitle: "Uploaded Modules [N]" },
    { id: "breathe", label: "Breathe", hoverTitle: "60s Cyclic Sigh [B]" },
    { id: "recipes", label: "Recipes", hoverTitle: "Cozy Tea Recipes" },
    { id: "shop", label: "Shop", hoverTitle: "Decor Shop" },
    { id: "build", label: "Build", hoverTitle: "3D Café Build Mode" },
    { id: "settings", label: "Settings", hoverTitle: "Options & Gemini Key" },
] as const;

function isTypingTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    return target.isContentEditable;
}

function formatClock(date: Date): string {
    return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    });
}

export function OwlPhoneDrawer({
    open,
    onClose,
    onSelectApp,
    calm,
    isEveningWindDown,
    notesCount,
    claimableMilestonesCount,
    soundEnabled = true,
    dailyPlan,
    openTasks = [],
    onToggleFocusItem,
    onCompleteScheduleTask,
}: OwlPhoneDrawerProps) {
    const hotel = useSteepStore((s) => s.hotel);
    const shiftsCompleted = useSteepStore((s) => s.shiftsCompleted);
    const relaxShiftsCompleted = useSteepStore((s) => s.relaxShiftsCompleted);
    const totalBreathsCompleted = useSteepStore((s) => s.totalBreathsCompleted);
    const totalNotesRead = useSteepStore((s) => s.totalNotesRead);
    const sleepCheckIns = useSteepStore((s) => s.sleepCheckIns);
    const sleepSettings = useSteepStore((s) => s.sleepSettings);
    const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
    const totalCupsServed = useSteepStore((s) => s.totalCupsServed);
    const claimedMilestones = useSteepStore((s) => s.claimedMilestones);
    const claimMilestone = useSteepStore((s) => s.claimMilestone);
    const hotelBuffs = useMemo(() => computeHotelBuffs(hotel), [hotel]);
    const milestones = useMemo(
        () =>
            evaluateMilestones({
                shiftsCompleted,
                relaxShiftsCompleted,
                breathsCompleted: totalBreathsCompleted,
                notesRead: totalNotesRead,
                sleepCheckInsCount: sleepCheckIns.length,
                bedtimeCurfewEnabled: sleepSettings.curfewEnabled,
                decorPlacedCount: placedGridDecor.length,
                totalCupsServed,
                claimedMilestones,
                unlockedFloors: hotel.unlockedFloors,
                totalHotelQuizzes: hotel.totalHotelQuizzes,
                hasStudyAndSpa:
                    hotel.rooms.some((r) => r.type === "study_lounge") &&
                    hotel.rooms.some((r) => r.type === "breathing_spa"),
                hotelStars: hotel.stars,
            }),
        [
            shiftsCompleted,
            relaxShiftsCompleted,
            totalBreathsCompleted,
            totalNotesRead,
            sleepCheckIns.length,
            sleepSettings.curfewEnabled,
            placedGridDecor.length,
            totalCupsServed,
            claimedMilestones,
            hotel.unlockedFloors,
            hotel.totalHotelQuizzes,
            hotel.rooms,
            hotel.stars,
        ],
    );

    const [clockText, setClockText] = useState(() => formatClock(new Date()));
    const [hoveredApp, setHoveredApp] = useState<OwlAppId | null>(null);
    const [page, setPage] = useState<0 | 1>(0);

    useEffect(() => {
        if (!open) return;
        setClockText(formatClock(new Date()));
        setHoveredApp(null);
        setPage(0);
        const interval = window.setInterval(() => {
            setClockText(formatClock(new Date()));
        }, 15_000);
        return () => window.clearInterval(interval);
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const handleKey = (e: KeyboardEvent) => {
            if (isTypingTarget(e.target)) return;
            if (e.key === "Escape" || e.key.toLowerCase() === "b") {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                onClose();
            } else if (e.key === "ArrowRight") {
                setPage(1);
            } else if (e.key === "ArrowLeft") {
                setPage(0);
            }
        };
        window.addEventListener("keydown", handleKey, true);
        return () => window.removeEventListener("keydown", handleKey, true);
    }, [open, onClose]);

    const calmDotColor =
        calm >= 60 ? "#6FB07B" : calm >= 35 ? "#F6C453" : "#C96778";

    const activeTitle =
        page === 0
            ? (PHONE_APPS.find((a) => a.id === hoveredApp)?.hoverTitle ??
              "OwlPhone")
            : "Today's Focus & Hotel Buffs";

    const plannedTasks = dailyPlan
        ? dailyPlan.focusTaskIds
              .map((id) => openTasks.find((t) => t.eventId === id))
              .filter((t): t is TaskOrder => Boolean(t))
        : [];

    const hasFocusContent =
        Boolean(dailyPlan) &&
        (dailyPlan!.justRestToday ||
            plannedTasks.length > 0 ||
            dailyPlan!.customFocusItems.length > 0);

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    key="owl-phone-root"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.08 }}
                    className="hud-safe-pad fixed inset-0 z-50 flex items-center justify-center overflow-y-auto">
                    {/* Click-outside warm scrim */}
                    <motion.div
                        aria-hidden="true"
                        onClick={onClose}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.08 }}
                        className="fixed inset-0 bg-[#3B291C]/35 backdrop-blur-[1.5px]"
                    />

                    {/* Centered Steepy SVG wordmark + OwlPhone pair */}
                    <div
                        onClick={onClose}
                        className="relative z-10 my-auto flex w-full items-center justify-center gap-10 lg:gap-14">
                        {/* Side Steepy SVG wordmark on the left */}
                        <motion.div
                            initial={{ opacity: 0, x: -24, scale: 0.96 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{
                                opacity: 0,
                                x: -16,
                                scale: 0.98,
                                transition: { duration: 0.1 },
                            }}
                            transition={{
                                type: "spring",
                                stiffness: 320,
                                damping: 26,
                                mass: 0.9,
                            }}
                            className="pointer-events-none hidden w-[220px] shrink-0 sm:block md:w-[280px] lg:w-[320px] [@media(max-height:500px)]:hidden">
                            <SteepyLogoSvg className="h-auto w-full text-[#FFFBF0] drop-shadow-[0_6px_18px_rgba(42,28,18,0.55)]" />
                        </motion.div>

                        {/* Handheld 2-page Animal Crossing NookPhone frame */}
                        <motion.div
                            role="dialog"
                            aria-modal="true"
                            aria-label="OwlPhone App Drawer"
                            initial={{
                                opacity: 0,
                                y: 80,
                                scale: 0.92,
                                rotate: -2,
                            }}
                            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                            exit={{
                                opacity: 0,
                                y: 40,
                                scale: 0.95,
                                rotate: 1,
                                transition: { duration: 0.08 },
                            }}
                            transition={{
                                type: "spring",
                                stiffness: 360,
                                damping: 28,
                                mass: 0.85,
                            }}
                            onClick={(e) => e.stopPropagation()}
                            data-owlphone-shell="true"
                            className="relative z-10 w-full max-w-[348px] [@media(max-height:500px)]:max-w-[min(640px,94vw)]">
                            {/* Cute decorative owl ear tufts */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none -mb-2.5 flex justify-between px-7 [@media(max-height:500px)]:hidden">
                                <div className="h-5 w-8 -rotate-12 rounded-t-2xl border-[3px] border-[#4A3525] bg-[#EBD9BC]" />
                                <div className="h-5 w-8 rotate-12 rounded-t-2xl border-[3px] border-[#4A3525] bg-[#EBD9BC]" />
                            </div>

                            <div
                                style={{
                                    backgroundColor: FIGMA_COLORS.lightOffWhite,
                                    borderRadius: FIGMA_RADII.phoneShell,
                                    boxShadow: FIGMA_SHADOWS.softFloat,
                                }}
                                className="ac-panel relative overflow-hidden px-5 pt-4 pb-4 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:pt-2.5 [@media(max-height:500px)]:pb-2.5">
                                {/* Figma Scalloped top & bottom phone accents */}
                                <UiAssetImg
                                    src={
                                        FIGMA_ASSETS.decorative.scallopTopLight
                                    }
                                    alt=""
                                    fallback={null}
                                    className="pointer-events-none absolute top-0 right-0 left-0 h-3 w-full object-cover opacity-80"
                                />
                                <UiAssetImg
                                    src={
                                        FIGMA_ASSETS.decorative
                                            .scallopBottomLight
                                    }
                                    alt=""
                                    fallback={null}
                                    className="pointer-events-none absolute right-0 bottom-0 left-0 h-3 w-full object-cover opacity-80"
                                />

                                <div className="relative z-10">
                                    {/* Top phone status bar */}
                                    <div
                                        style={{
                                            backgroundColor:
                                                FIGMA_COLORS.eggshell,
                                            borderColor: FIGMA_COLORS.parchment,
                                        }}
                                        className="mb-2.5 flex items-center justify-between rounded-full border-2 px-3 py-1 text-xs font-extrabold text-[#4A3525] [@media(max-height:500px)]:mb-1.5 [@media(max-height:500px)]:py-0.5">
                                        <span className="inline-flex items-center gap-1.5">
                                            <span
                                                className="h-2.5 w-2.5 rounded-full border border-[#4A3525]"
                                                style={{
                                                    backgroundColor:
                                                        calmDotColor,
                                                }}
                                                title={`Calm ${Math.round(calm)}/100`}
                                            />
                                            <span className="text-[11px] text-[#7D6452]">
                                                Calm {Math.round(calm)}
                                            </span>
                                        </span>

                                        <span className="font-display text-xs tracking-wide tabular-nums">
                                            {clockText}
                                        </span>

                                        <span className="inline-flex items-center gap-1">
                                            {isEveningWindDown ? (
                                                <SleepMoonIcon size={16} />
                                            ) : (
                                                <CalmLeafIcon size={16} />
                                            )}
                                        </span>
                                    </div>

                                    {/* Live Hover App Title (Animal Crossing NookPhone style) */}
                                    <div className="mb-3 text-center [@media(max-height:500px)]:mb-1.5">
                                        <h2 className="font-display min-h-[24px] text-base font-bold text-[#4A3525] [@media(max-height:500px)]:min-h-[20px] [@media(max-height:500px)]:text-sm">
                                            {activeTitle}
                                        </h2>
                                    </div>

                                    {/* Page 1: 3x3 Pastel App Grid (5x2 on short landscape) | Page 2: Today's Focus & Hotel Buffs */}
                                    <div className="min-h-[272px] [@media(max-height:500px)]:min-h-0">
                                        {page === 0 ? (
                                            <div className="grid grid-cols-3 gap-2.5 [@media(max-height:500px)]:grid-cols-5 [@media(max-height:500px)]:gap-1.5">
                                                {PHONE_APPS.map((app) => {
                                                    const isHovered =
                                                        hoveredApp === app.id;
                                                    const showMilestoneDot =
                                                        app.id === "sleep" &&
                                                        claimableMilestonesCount >
                                                            0;
                                                    const showNotesPill =
                                                        app.id === "notes" &&
                                                        notesCount > 0;

                                                    return (
                                                        <motion.button
                                                            key={app.id}
                                                            type="button"
                                                            whileHover={{
                                                                y: -3,
                                                                scale: 1.05,
                                                            }}
                                                            whileTap={{
                                                                scale: 0.94,
                                                            }}
                                                            onMouseEnter={() =>
                                                                setHoveredApp(
                                                                    app.id,
                                                                )
                                                            }
                                                            onMouseLeave={() =>
                                                                setHoveredApp(
                                                                    null,
                                                                )
                                                            }
                                                            onFocus={() =>
                                                                setHoveredApp(
                                                                    app.id,
                                                                )
                                                            }
                                                            onBlur={() =>
                                                                setHoveredApp(
                                                                    null,
                                                                )
                                                            }
                                                            onClick={() => {
                                                                playTapSound(
                                                                    soundEnabled,
                                                                );
                                                                onSelectApp(
                                                                    app.id,
                                                                );
                                                            }}
                                                            className="group relative flex min-h-[44px] min-w-[44px] cursor-pointer flex-col items-center gap-1 rounded-2xl p-1 focus-visible:ring-2 focus-visible:ring-[#F6C453] focus-visible:outline-none [@media(max-height:500px)]:gap-0.5 [@media(max-height:500px)]:p-0.5">
                                                            <div className="relative flex h-14 w-14 items-center justify-center [@media(max-height:500px)]:h-11 [@media(max-height:500px)]:w-11">
                                                                {isHovered && (
                                                                    <span className="absolute -bottom-2 -right-2 z-20">
                                                                        <PawCursor
                                                                            size={
                                                                                24
                                                                            }
                                                                        />
                                                                    </span>
                                                                )}

                                                                <UiAssetImg
                                                                    src={
                                                                        UI_ASSETS
                                                                            .appIcons[
                                                                            app
                                                                                .id
                                                                        ]
                                                                    }
                                                                    alt={
                                                                        app.label
                                                                    }
                                                                    className="h-14 w-14 rounded-2xl object-contain drop-shadow-[0_3px_0_rgba(74,53,37,0.22)] transition-transform group-hover:drop-shadow-[0_5px_0_rgba(74,53,37,0.28)] [@media(max-height:500px)]:h-11 [@media(max-height:500px)]:w-11"
                                                                    fallback={
                                                                        <AppTileIcon
                                                                            appId={
                                                                                app.id
                                                                            }
                                                                            size={
                                                                                56
                                                                            }
                                                                            className="h-14 w-14 drop-shadow-[0_3px_0_rgba(74,53,37,0.22)] [@media(max-height:500px)]:h-11 [@media(max-height:500px)]:w-11"
                                                                        />
                                                                    }
                                                                />

                                                                {showMilestoneDot && (
                                                                    <span
                                                                        aria-label={`${claimableMilestonesCount} claimable milestones`}
                                                                        style={{
                                                                            backgroundColor:
                                                                                FIGMA_COLORS.notificationRed,
                                                                        }}
                                                                        className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-[#4A3525] px-1 text-[10px] font-extrabold text-[#FFFFF7] shadow-sm">
                                                                        <UiAssetImg
                                                                            src={
                                                                                FIGMA_ASSETS
                                                                                    .hud
                                                                                    .notificationDot
                                                                            }
                                                                            alt=""
                                                                            fallback={
                                                                                null
                                                                            }
                                                                            className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-30"
                                                                        />
                                                                        <span className="relative z-10">
                                                                            {
                                                                                claimableMilestonesCount
                                                                            }
                                                                        </span>
                                                                    </span>
                                                                )}

                                                                {showNotesPill && (
                                                                    <span
                                                                        aria-label={`${notesCount} saved notes`}
                                                                        className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#6FB07B] px-1 text-[10px] font-extrabold text-[#FFFBF0] shadow-sm">
                                                                        {
                                                                            notesCount
                                                                        }
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <span className="font-display text-[11px] leading-tight font-bold text-[#4A3525] [@media(max-height:500px)]:text-[10px]">
                                                                {app.label}
                                                            </span>
                                                        </motion.button>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <div className="space-y-3 [@media(max-height:500px)]:grid [@media(max-height:500px)]:max-h-[195px] [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:space-y-0 [@media(max-height:500px)]:overflow-y-auto [@media(max-height:500px)]:pr-0.5">
                                                {/* Pinned Today's Focus card */}
                                                <div className="rounded-2xl border-2 border-[#4A3525]/35 bg-[#FFF6CF]/95 px-3.5 py-2.5 text-left shadow-[0_2px_0_rgba(74,53,37,0.14)] [@media(max-height:500px)]:col-span-2 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-2">
                                                    <p className="text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                                                        Today&apos;s Focus
                                                    </p>
                                                    {!hasFocusContent ||
                                                    !dailyPlan ? (
                                                        <p className="mt-1 text-xs font-semibold text-[#7D6452]">
                                                            No goals pinned yet
                                                            — add a task in
                                                            Schedule or enjoy an
                                                            unhurried café
                                                            shift.
                                                        </p>
                                                    ) : dailyPlan.justRestToday ? (
                                                        <p className="mt-1 text-xs font-bold text-[#285433]">
                                                            Rest Day — gentle
                                                            burnout recovery
                                                            active
                                                        </p>
                                                    ) : (
                                                        <ul className="mt-1.5 space-y-1.5">
                                                            {plannedTasks.map(
                                                                (task) => (
                                                                    <li
                                                                        key={
                                                                            task.eventId
                                                                        }>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                playTapSound(
                                                                                    soundEnabled,
                                                                                );
                                                                                onCompleteScheduleTask?.(
                                                                                    task.eventId,
                                                                                );
                                                                            }}
                                                                            className="flex w-full cursor-pointer items-center gap-2 text-left text-xs font-bold text-[#4A3525] hover:text-[#285433]">
                                                                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded border-[1.5px] border-[#4A3525] bg-[#FFFDF7]" />
                                                                            <span className="truncate">
                                                                                {
                                                                                    task.title
                                                                                }
                                                                            </span>
                                                                        </button>
                                                                    </li>
                                                                ),
                                                            )}
                                                            {dailyPlan.customFocusItems.map(
                                                                (item) => (
                                                                    <li
                                                                        key={
                                                                            item.id
                                                                        }>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                playTapSound(
                                                                                    soundEnabled,
                                                                                );
                                                                                onToggleFocusItem?.(
                                                                                    item.id,
                                                                                );
                                                                            }}
                                                                            className={`flex w-full cursor-pointer items-center gap-2 text-left text-xs font-bold ${
                                                                                item.done
                                                                                    ? "text-[#7D6452] line-through"
                                                                                    : "text-[#4A3525]"
                                                                            }`}>
                                                                            <span
                                                                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-[1.5px] border-[#4A3525] ${
                                                                                    item.done
                                                                                        ? "bg-[#6FB07B] text-[#FFFBF0]"
                                                                                        : "bg-[#FFFDF7]"
                                                                                }`}>
                                                                                {item.done && (
                                                                                    <Check className="h-3 w-3 stroke-[3]" />
                                                                                )}
                                                                            </span>
                                                                            <span className="truncate">
                                                                                {
                                                                                    item.text
                                                                                }
                                                                            </span>
                                                                        </button>
                                                                    </li>
                                                                ),
                                                            )}
                                                        </ul>
                                                    )}
                                                </div>

                                                {/* Wellness Milestones (moved cleanly from retired Sleep modal) */}
                                                <div className="rounded-2xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-3 py-2.5 text-left shadow-[0_2px_0_rgba(74,53,37,0.14)]">
                                                    <p className="inline-flex items-center gap-1 text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                                                        <Sparkles className="h-3 w-3 text-[#C87B3C]" />
                                                        Wellness Milestones
                                                    </p>
                                                    <div className="mt-1.5 max-h-24 space-y-1 overflow-y-auto pr-0.5">
                                                        {milestones
                                                            .slice(0, 6)
                                                            .map((m) => (
                                                                <div
                                                                    key={m.id}
                                                                    className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-[#4A3525]">
                                                                    <span className="truncate">
                                                                        {
                                                                            m.title
                                                                        }
                                                                    </span>
                                                                    {m.claimed ? (
                                                                        <span className="rounded-full bg-[#E8F6EA] px-1.5 py-0.2 text-[9px] font-black text-[#245130]">
                                                                            Claimed
                                                                        </span>
                                                                    ) : m.completed ? (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                const res =
                                                                                    claimMilestone(
                                                                                        m.id,
                                                                                    );
                                                                                if (
                                                                                    res.ok
                                                                                )
                                                                                    playOrderDelight(
                                                                                        soundEnabled,
                                                                                    );
                                                                            }}
                                                                            className="cursor-pointer rounded-full border border-[#4A3525] bg-[#F6C453] px-2 py-0.2 text-[9px] font-black text-[#4A3525]">
                                                                            +
                                                                            {
                                                                                m.rewardBeans
                                                                            }
                                                                        </button>
                                                                    ) : (
                                                                        <span className="text-[9px] font-bold text-[#7D6452]">
                                                                            {
                                                                                m.current
                                                                            }
                                                                            /
                                                                            {
                                                                                m.target
                                                                            }
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ))}
                                                    </div>
                                                </div>

                                                {/* Active Hotel Buffs summary */}
                                                <div className="rounded-2xl border-2 border-[#4A3525]/35 bg-[#FFFDF7] px-3.5 py-2.5 text-left shadow-[0_2px_0_rgba(74,53,37,0.14)]">
                                                    <p className="inline-flex items-center gap-1 text-[10px] font-extrabold tracking-wider text-[#7D6452] uppercase">
                                                        <Sparkles className="h-3 w-3 text-[#D47452]" />
                                                        Active Hotel Buffs (
                                                        {hotel.stars}★)
                                                    </p>
                                                    <dl className="mt-1.5 space-y-1 text-xs font-bold text-[#4A3525]">
                                                        <div className="flex justify-between">
                                                            <dt className="text-[#7D6452]">
                                                                Quiz Bonus
                                                            </dt>
                                                            <dd className="text-[#4E8B5A] tabular-nums">
                                                                +
                                                                {
                                                                    hotelBuffs.quizBonusBeans
                                                                }{" "}
                                                                Beans
                                                            </dd>
                                                        </div>
                                                        <div className="flex justify-between">
                                                            <dt className="text-[#7D6452]">
                                                                Calm Regen
                                                            </dt>
                                                            <dd className="text-[#4E8B5A] tabular-nums">
                                                                +
                                                                {
                                                                    hotelBuffs.calmRegenPerMin
                                                                }
                                                                /min
                                                            </dd>
                                                        </div>
                                                        <div className="flex justify-between">
                                                            <dt className="text-[#7D6452]">
                                                                Spa Breath Boost
                                                            </dt>
                                                            <dd className="text-[#5B6FA8] tabular-nums">
                                                                +
                                                                {
                                                                    hotelBuffs.breathBonusCalm
                                                                }{" "}
                                                                Calm
                                                            </dd>
                                                        </div>
                                                        <div className="flex justify-between">
                                                            <dt className="text-[#7D6452]">
                                                                Morning Sleep
                                                                Bonus
                                                            </dt>
                                                            <dd className="text-[#C87B3C] tabular-nums">
                                                                {hotelBuffs.morningSleepMultiplier.toFixed(
                                                                    2,
                                                                )}
                                                                ×
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Interactive 2-dot page switcher (● ○) */}
                                    <div className="mt-3 flex items-center justify-center gap-2 [@media(max-height:500px)]:mt-1.5 [@media(pointer:coarse)]:gap-7">
                                        {[0, 1].map((idx) => {
                                            const active = page === idx;
                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    aria-label={
                                                        idx === 0
                                                            ? "Page 1: OwlPhone Apps"
                                                            : "Page 2: Today's Focus & Hotel Buffs"
                                                    }
                                                    aria-pressed={active}
                                                    onClick={() => {
                                                        playTapSound(
                                                            soundEnabled,
                                                        );
                                                        setPage(idx as 0 | 1);
                                                    }}
                                                    className={`relative h-2.5 cursor-pointer rounded-full border-[1.8px] border-[#4A3525] transition-all after:absolute after:top-1/2 after:left-1/2 after:h-[max(100%,44px)] after:w-[max(100%,44px)] after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] ${
                                                        active
                                                            ? "w-6 bg-[#D47452]"
                                                            : "w-2.5 bg-[#FFFDF7] hover:bg-[#FFF1B8]"
                                                    }`}
                                                />
                                            );
                                        })}
                                    </div>

                                    <hr className="ac-dashed-divider my-3 [@media(max-height:500px)]:my-1.5" />

                                    {/* Bottom Animal Crossing A Select & B Put Away legend pills */}
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border-2 border-[#4A3525]/25 bg-[#F7EFE0] px-3 py-1 text-[11px] font-extrabold text-[#7D6452]">
                                            <span className="touch-hide-kbd inline-flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-[#4A3525] bg-[#6FB07B] text-[9px] font-extrabold text-[#FFFBF0]">
                                                A
                                            </span>
                                            <span>Select</span>
                                        </span>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                playTapSound(soundEnabled);
                                                onClose();
                                            }}
                                            className="ac-pill-btn inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-4 py-1.5 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8] [@media(max-height:500px)]:min-h-[38px] [@media(max-height:500px)]:px-3.5 [@media(max-height:500px)]:py-1">
                                            <span className="touch-hide-kbd inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#D47452] text-[10px] font-extrabold text-[#FFFBF0]">
                                                B
                                            </span>
                                            <span>Put Away</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
