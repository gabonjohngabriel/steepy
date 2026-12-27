import { AnimatePresence, motion } from "framer-motion";
import { formatMinutesToHoursMins } from "../engine/sleepEngine";
import type { SleepSettings } from "../types";
import { BreatheWindIcon, SleepMoonIcon } from "@/shared/ui/icons";
import { UI_ASSETS, UiAssetImg } from "@/shared/ui/UiAssetImg";

export interface BedtimeLockOverlayProps {
    open: boolean;
    sleepSettings: SleepSettings;
    minutesUntilWake: number;
    onOpenSleepBreathing: () => void;
    onEnableJudgeOverride: () => void;
    onOpenSleepSettings: () => void;
}

function pad2(n: number): string {
    return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

export function BedtimeLockOverlay({
    open,
    sleepSettings,
    minutesUntilWake,
    onOpenSleepBreathing,
    onEnableJudgeOverride,
    onOpenSleepSettings,
}: BedtimeLockOverlayProps) {
    const bedtimeLabel = `${pad2(sleepSettings.bedtimeHour)}:${pad2(sleepSettings.bedtimeMinute)}`;
    const wakeLabel = `${pad2(sleepSettings.wakeHour)}:${pad2(sleepSettings.wakeMinute)}`;
    const countdownText = formatMinutesToHoursMins(minutesUntilWake);

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Steepy Closed for Bedtime"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="theme-twilight fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-gradient-to-b from-[#1A2140]/92 via-[#232C54]/92 to-[#2E2744]/95 p-4 backdrop-blur-[3px]">
                    {/* Decorative twinkling stars */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none fixed inset-0 overflow-hidden">
                        <span className="animate-float absolute top-[12%] left-[14%] h-2 w-2 rounded-full bg-[#F6D572] opacity-80" />
                        <span className="animate-float absolute top-[18%] right-[18%] h-2.5 w-2.5 rounded-full bg-[#FFF5CC] opacity-75" />
                        <span className="animate-float absolute bottom-[22%] left-[22%] h-1.5 w-1.5 rounded-full bg-[#D9E1F7] opacity-70" />
                        <span className="animate-float absolute right-[14%] bottom-[26%] h-2 w-2 rounded-full bg-[#F6D572] opacity-80" />
                    </div>

                    <motion.div
                        initial={{ opacity: 0, scale: 0.92, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 12 }}
                        transition={{
                            type: "spring",
                            stiffness: 320,
                            damping: 28,
                        }}
                        style={{
                            borderRadius:
                                "38px 36px 40px 38px / 34px 36px 34px 38px",
                        }}
                        className="ac-panel pattern-cafe-beans relative z-10 w-full max-w-lg px-6 py-6 text-center sm:px-8 sm:py-7">
                        {/* Warm starry scalloped frame holding the painted Sleeping Owl storybook art */}
                        <div className="mx-auto flex h-28 w-28 items-center justify-center overflow-hidden rounded-[30px] border-[3px] border-[#3C291D] bg-gradient-to-b from-[#263261] via-[#34437A] to-[#4A558F] p-2 shadow-[0_6px_0_rgba(60,41,29,0.28),inset_0_2px_0_rgba(255,245,204,0.35)]">
                            <UiAssetImg
                                src={UI_ASSETS.sprites.sleepingOwl}
                                alt="Sleeping Owl Herbalist"
                                className="animate-float h-full w-full object-contain drop-shadow-[0_4px_8px_rgba(18,22,44,0.45)]"
                                fallback={
                                    <SleepMoonIcon
                                        size={54}
                                        className="animate-float"
                                    />
                                }
                            />
                        </div>

                        <h1 className="font-display mt-3 text-2xl font-bold text-[#3C291D] sm:text-3xl">
                            Steepy Closed
                        </h1>

                        <div className="mt-2 inline-flex items-center rounded-full border-2 border-[#3C291D] bg-[#D9E1F7] px-3.5 py-0.5 text-xs font-extrabold tracking-wide text-[#3C291D] uppercase">
                            {bedtimeLabel} – {wakeLabel}
                        </div>

                        <p className="mt-2 text-sm leading-relaxed font-semibold text-[#6E5544]">
                            The downstairs Café kettle is off and all upstairs
                            Hotel guests are tucked in for the night. Steepy
                            reopens in{" "}
                            <strong className="font-extrabold text-[#4B5D96] tabular-nums">
                                {countdownText}
                            </strong>{" "}
                            (at {wakeLabel}) with a fresh morning Hotel bonus
                            waiting for you.
                        </p>

                        {/* Research note card */}
                        <div className="ac-card mt-4 px-4 py-3 text-left">
                            <p className="text-xs leading-relaxed font-semibold text-[#6E5544]">
                                <strong className="font-extrabold text-[#3C291D]">
                                    Why we close at bedtime:
                                </strong>{" "}
                                Late-night study routines and elevated academic
                                stress are strongly linked to disrupted sleep
                                and student burnout (Liu et al., 2023;
                                Barbayannis et al., 2022). Rest now—your Beans,
                                Hotel floors, and progress are completely safe.
                            </p>
                        </div>

                        {/* Primary CTA: 60s 4-7-8 Sleep Breathing */}
                        <div className="mt-5">
                            <button
                                type="button"
                                onClick={onOpenSleepBreathing}
                                className="ac-pill-btn inline-flex w-full cursor-pointer items-center justify-center gap-2.5 bg-[#5B6FA8] px-6 py-3 text-base font-bold text-[#FFFBF0] hover:bg-[#6A7FBA]">
                                <BreatheWindIcon size={22} />
                                <span>60s 4-7-8 Sleep Breathing</span>
                            </button>
                        </div>

                        <hr className="ac-dashed-divider my-5" />

                        {/* Discreet footer controls */}
                        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold">
                            <button
                                type="button"
                                onClick={onOpenSleepSettings}
                                className="cursor-pointer rounded-full border-2 border-[#3C291D]/30 bg-[#FFFDF7] px-3.5 py-1.5 text-[#3C291D] transition hover:border-[#3C291D] hover:bg-[#FFF1B8]">
                                Adjust Bedtime
                            </button>
                            <button
                                type="button"
                                onClick={onEnableJudgeOverride}
                                className="cursor-pointer rounded-full border-2 border-dashed border-[#3C291D]/30 bg-transparent px-3.5 py-1.5 text-[#6E5544] transition hover:border-[#3C291D] hover:bg-[#FFFDF7] hover:text-[#3C291D]">
                                Judge / Demo Override
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
