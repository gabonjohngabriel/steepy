import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { VisitorId } from '@/shared/types';
import type { OwlAppId } from './icons/iconConstants';
import { FIGMA_ASSETS } from './figmaTokens';

export { FIGMA_ASSETS };

/**
 * Central registry of editable Nano Banana UI PNGs in `public/ui/`.
 * Any asset can be replaced, edited, or temporarily removed — `UiAssetImg`
 * will automatically fall back to its vector/CSS counterpart if missing.
 */
export const UI_ASSETS = {
  beansBar: '/ui/hud/beans-bar.png',
  calmBar: '/ui/hud/calm-bar.png',
  stopwatch: '/ui/hud/stopwatch.png',
  beanMedallion: '/ui/hud/bean-medallion.png',
  openBanner: '/ui/hud/open-banner.png',
  receiptPlate: '/ui/hud/receipt-plate.png',
  tierPancake: '/ui/frames/tier-pancake.png',
  tierCaramel: '/ui/frames/tier-caramel.png',
  tierButter: '/ui/frames/tier-butter.png',
  tierBerry: '/ui/frames/tier-berry.png',
  phoneFrame: '/ui/phone/phone-frame.png',
  appClinical: '/ui/phone/app-clinical.png',
  nookHillBg: '/ui/badges/nook-hill-bg.png',
  sprites: {
    crestSteepy: '/ui/sprites/crest-steepy.png',
    sleepingOwl: '/ui/sprites/sleeping-owl.png',
    pawCursor: '/ui/sprites/paw-cursor.png',
  },
  guestPortraits: {
    hedgehog: '/ui/sprites/guest-hedgehog.png',
    fox: '/ui/sprites/guest-fox.png',
    rabbit: '/ui/sprites/guest-rabbit.png',
    bear: '/ui/sprites/guest-bear.png',
    capybara: '/ui/sprites/guest-capybara.png',
    calico_cat: '/ui/sprites/guest-calico_cat.png',
    shiba: '/ui/sprites/guest-shiba.png',
    tarsier: '/ui/sprites/guest-tarsier.png',
  } satisfies Record<VisitorId, string>,
  appIcons: {
    notes: '/ui/phone/app-notes.png',
    schedule: '/ui/phone/app-schedule.png',
    sleep: '/ui/phone/app-sleep.png',
    breathe: '/ui/phone/app-breathe.png',
    recipes: '/ui/phone/app-recipes.png',
    shop: '/ui/phone/app-shop.png',
    build: '/ui/phone/app-build.png',
    studies: '/ui/phone/app-studies.png',
    clinical: '/ui/phone/app-clinical.png',
    settings: '/ui/phone/app-settings.png',
  } satisfies Record<OwlAppId, string>,
} as const;

export interface UiAssetImgProps {
  src: string;
  alt: string;
  fallback: ReactNode;
  className?: string;
  width?: number;
  height?: number;
  draggable?: boolean;
}

/**
 * Renders an editable `public/ui/` PNG asset and seamlessly falls back to a
 * hand-crafted SVG/CSS element if the PNG is missing or fails to load.
 */
export function UiAssetImg({
  src,
  alt,
  fallback,
  className = '',
  width,
  height,
  draggable = false,
}: UiAssetImgProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      draggable={draggable}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export interface PawCursorProps {
  size?: number;
  className?: string;
}

/**
 * Animated bobbing painted paw cursor for hovering Animal Crossing dialogue
 * choices, OwlPhone apps, Shop items, and Recipes (with crisp SVG fallback).
 */
export function PawCursor({ size = 24, className = '' }: PawCursorProps) {
  return (
    <motion.span
      aria-hidden="true"
      animate={{ x: [0, 3.5, 0], rotate: [-4, 4, -4] }}
      transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
      className={`pointer-events-none inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <UiAssetImg
        src={UI_ASSETS.sprites.pawCursor}
        alt=""
        className="h-full w-full object-contain drop-shadow-[0_2px_2px_rgba(74,53,37,0.3)]"
        fallback={
          <svg
            width={size}
            height={size}
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M7 17.5C7 13.5 11 11 16 11C21 11 25 13.5 25 17.5C25 22 21.5 26 16 26C10.5 26 7 22 7 17.5Z"
              fill="#F6C453"
              stroke="#4A3525"
              strokeWidth="2.4"
            />
            <ellipse cx="16" cy="18.5" rx="4.5" ry="3.5" fill="#D47452" />
            <circle cx="9.5" cy="9.5" r="2.8" fill="#F6C453" stroke="#4A3525" strokeWidth="2" />
            <circle cx="16" cy="7" r="2.8" fill="#F6C453" stroke="#4A3525" strokeWidth="2" />
            <circle cx="22.5" cy="9.5" r="2.8" fill="#F6C453" stroke="#4A3525" strokeWidth="2" />
          </svg>
        }
      />
    </motion.span>
  );
}
