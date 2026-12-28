import { motion } from "framer-motion";
import { Music, VolumeX } from "lucide-react";
import { playTapSound } from "@/shared/utils/sound";
import { unlockBackgroundMusic } from "@/shared/utils/music";
import { useSteepStore } from "@/store/useSteepStore";
import {
    BeanIcon,
    CalmLeafIcon,
    DrinkCupSvg,
    SteepyLogoSvg,
} from "@/shared/ui/icons";
import { UI_ASSETS, UiAssetImg } from "@/shared/ui/UiAssetImg";

export interface TitleScreenOverlayProps {
    onPlay: () => void;
    onLoadDemo: () => void;
    onOpenOptions: () => void;
    playerName?: string;
    onChangePlayerName?: (name: string) => void;
}

export function TitleScreenOverlay({
    onPlay,
    onLoadDemo,
    onOpenOptions,
    playerName,
    onChangePlayerName,
}: TitleScreenOverlayProps) {
    const soundEnabled = useSteepStore((s) => s.soundEnabled);
    const musicEnabled = useSteepStore((s) => s.musicEnabled);
    const toggleMusic = useSteepStore((s) => s.toggleMusic);
    const storeName = useSteepStore((s) => s.profile.name);
    const updateProfile = useSteepStore((s) => s.updateProfile);

    const effectiveName = playerName ?? storeName;
    const handleNameChange = (nextName: string) => {
        if (onChangePlayerName) {
            onChangePlayerName(nextName);
        } else {
            updateProfile({ name: nextName });
        }
    };

    const handleClick = (fn: () => void) => () => {
        playTapSound(soundEnabled);
        fn();
    };

    return (
        <div
            className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-between px-4 py-5 sm:px-8 sm:py-7"
            style={{
                background:
                    "radial-gradient(ellipse at center, rgba(255, 251, 240, 0.06) 0%, rgba(74, 53, 37, 0.26) 100%)",
            }}
            role="dialog"
            aria-label="Steepy Title Screen">
            {/* Subtle floating top-right Background Music mute toggle */}
            <button
                type="button"
                onClick={() => {
                    playTapSound(soundEnabled);
                    if (!musicEnabled) unlockBackgroundMusic();
                    toggleMusic();
                }}
                aria-label={
                    musicEnabled
                        ? "Mute background music"
                        : "Unmute background music"
                }
                title={
                    musicEnabled
                        ? "Mute background music"
                        : "Unmute background music"
                }
                className={`ac-pill-btn fixed top-[max(1rem,var(--safe-top))] right-[max(1rem,var(--safe-right))] z-40 flex h-9 w-9 cursor-pointer items-center justify-center sm:top-[max(1.25rem,var(--safe-top))] sm:right-[max(1.5rem,var(--safe-right))] ${
                    musicEnabled
                        ? "bg-[#FFFBF0]/95 text-[#4A3525] hover:bg-[#FFF1B8]"
                        : "bg-[#F7EFE0]/90 text-[#8D6E63] hover:bg-[#FFF1B8]"
                }`}>
                {musicEnabled ? (
                    <Music className="h-4 w-4" strokeWidth={2.5} />
                ) : (
                    <VolumeX
                        className="h-4 w-4 text-[#C96778]"
                        strokeWidth={2.5}
                    />
                )}
            </button>

            {/* Top Scalloped Cloud Hero Card with Painted Nano Banana Crest */}
            <motion.div
                initial={{ opacity: 0, y: -16, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 26 }}
                className="relative mt-1 flex flex-col items-center sm:mt-2">
                {/* Perched tilted Animal Crossing–style pill tag */}
                <div className="ac-speaker-pill z-10 -mb-3.5 text-xs tracking-wide uppercase">
                    <span>Healthcare Café &amp; 3D Hotel</span>
                </div>

                <div
                    style={{
                        borderRadius:
                            "40px 38px 36px 40px / 34px 36px 34px 36px",
                    }}
                    className="ac-panel pattern-cafe-beans relative max-w-[92vw] px-7 pt-6 pb-5 text-center sm:px-12 sm:pt-7 sm:pb-6">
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
                        className="pointer-events-none mx-auto flex w-[min(220px,64vw)] shrink-0 items-center justify-center sm:w-[220px] md:w-[280px] lg:w-[320px]">
                        <SteepyLogoSvg className="h-auto w-full text-[#7D6452]" />
                    </motion.div>

                    {/* Cozy dialogue-style tagline */}
                    <div className="mx-auto mt-2 max-w-md rounded-2xl border-2 border-dashed border-[#4A3525]/25 bg-[#FFFDF7]/92 px-4 py-2">
                        <p className="text-xs leading-relaxed font-bold text-[#7D6452] sm:text-sm">
                            Brew warm cups downstairs, welcome regulars to your
                            3D Theme Hotel upstairs, review your own study
                            notes, and protect your bedtime.
                        </p>
                    </div>

                    {/* Local offline Innkeeper / Barista name badge (zero password wall) */}
                    <div className="mx-auto mt-3 flex max-w-xs items-center justify-center gap-2 rounded-full border-2 border-[#4A3525]/35 bg-[#FFFBF0] px-3.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                        <label
                            htmlFor="steepy-player-name"
                            className="shrink-0 text-[11px] font-extrabold tracking-wide text-[#7D6452] uppercase">
                            Innkeeper
                        </label>
                        <input
                            id="steepy-player-name"
                            type="text"
                            value={effectiveName}
                            maxLength={24}
                            onChange={(e) => handleNameChange(e.target.value)}
                            placeholder="Traveler"
                            className="font-display w-full min-w-0 bg-transparent text-center text-sm font-bold text-[#4A3525] focus:outline-none"
                        />
                    </div>
                </div>
            </motion.div>

            {/* Tactile Pill Menu Buttons */}
            <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                    delay: 0.08,
                    type: "spring",
                    stiffness: 320,
                    damping: 26,
                }}
                className="flex w-full max-w-[330px] flex-col items-center gap-2.5">
                <button
                    type="button"
                    onClick={handleClick(onPlay)}
                    className="ac-pill-btn flex w-full cursor-pointer items-center justify-center gap-2.5 bg-[#F6C453] px-6 py-3.5 text-lg font-bold text-[#4A3525] hover:bg-[#FAD06C]">
                    <DrinkCupSvg base="chamomile" size={26} />
                    <span>Enter Café</span>
                </button>

                <button
                    type="button"
                    onClick={handleClick(onLoadDemo)}
                    className="ac-pill-btn flex w-full cursor-pointer items-center justify-center gap-2 bg-[#6FB07B] px-6 py-3 text-sm font-bold text-[#FFFBF0] hover:bg-[#7BC088] sm:text-base">
                    <UiAssetImg
                        src={UI_ASSETS.beanMedallion}
                        alt=""
                        className="h-5 w-5 object-contain"
                        fallback={<BeanIcon size={20} />}
                    />
                    <span>Finals Week Demo</span>
                </button>

                <button
                    type="button"
                    onClick={handleClick(onOpenOptions)}
                    className="ac-pill-btn inline-flex cursor-pointer items-center justify-center gap-2 bg-[#FFFBF0]/95 px-5 py-2 text-xs font-bold text-[#4A3525] hover:bg-[#FFF1B8] sm:text-sm">
                    <span>Options</span>
                </button>
            </motion.div>

            {/* Subtle Local Privacy Badge */}
            <div className="cafe-pill inline-flex items-center gap-2 px-4 py-1.5 text-xs font-bold text-[#7D6452]">
                <CalmLeafIcon size={16} />
                <span>
                    100% Local &amp; Private · No account or password needed
                </span>
            </div>
        </div>
    );
}
