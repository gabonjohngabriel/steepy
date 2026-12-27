import type { DrinkBaseId, VisitorId } from '../../types/wellness';
import { UI_ASSETS, UiAssetImg } from './UiAssetImg';

export interface CafeIconProps {
  className?: string;
  size?: number;
}

export type OwlAppId =
  | 'notes'
  | 'schedule'
  | 'sleep'
  | 'breathe'
  | 'recipes'
  | 'shop'
  | 'build'
  | 'studies'
  | 'clinical'
  | 'settings';

const COCOA = '#4A3525';
const CREAM = '#FFFDF7';

/** Glossy roasted coffee bean with warm caramel sheen & cocoa outline */
export function BeanIcon({ className = '', size = 24 }: CafeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g transform="rotate(-24 18 18)">
        <ellipse
          cx="18"
          cy="18"
          rx="11.5"
          ry="14"
          fill="#9A5B32"
          stroke={COCOA}
          strokeWidth="2.8"
        />
        <ellipse cx="15" cy="14" rx="5.5" ry="7.5" fill="#C87B3C" opacity="0.65" />
        <path
          d="M18 5.2C14.8 11.5 21.2 24.5 18 30.8"
          stroke={COCOA}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M12.2 10.5C10.8 13 10.6 15.8 11.3 18.2"
          stroke={CREAM}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.88"
        />
        <circle cx="13.2" cy="8.2" r="1.3" fill={CREAM} opacity="0.9" />
      </g>
    </svg>
  );
}

/** Warm golden star medallion with cream specular highlight */
export function StarBadgeIcon({ className = '', size = 24 }: CafeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle
        cx="18"
        cy="18"
        r="14.5"
        fill="#FCE3A2"
        stroke={COCOA}
        strokeWidth="2.6"
      />
      <circle cx="18" cy="18" r="11.2" fill="#F6C453" />
      <path
        d="M18 8.2L20.7 13.7L26.8 14.6L22.4 18.9L23.4 25L18 22.1L12.6 25L13.6 18.9L9.2 14.6L15.3 13.7L18 8.2Z"
        fill="#FFF5CC"
        stroke={COCOA}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M11 10.5C12.8 8.6 15.3 7.5 18 7.5"
        stroke={CREAM}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

/** Botanical matcha tea leaf with calm sparkle */
export function CalmLeafIcon({ className = '', size = 24 }: CafeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M8 27C8 14.5 16.5 7 29 7C29 19.5 21.5 28 9 28L8 27Z"
        fill="#6FB07B"
        stroke={COCOA}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M11 25.5C14.5 21.5 19.5 16 25.5 11"
        stroke={COCOA}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M13 17C14.5 13.5 18 11 22 10"
        stroke={CREAM}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.78"
      />
      <path
        d="M7 30L10.5 26.5"
        stroke={COCOA}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Calm sparkle */}
      <path
        d="M8.5 7.5L9.4 9.6L11.5 10.5L9.4 11.4L8.5 13.5L7.6 11.4L5.5 10.5L7.6 9.6L8.5 7.5Z"
        fill="#F6C453"
        stroke={COCOA}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Cozy crescent moon with tiny stars & sleepy nightcap vibe */
export function SleepMoonIcon({ className = '', size = 24 }: CafeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M24.8 23.6C18.5 23.6 13.5 18.6 13.5 12.3C13.5 10 14.2 7.9 15.3 6.2C9.8 7.3 5.8 12.2 5.8 18C5.8 24.6 11.2 30 17.8 30C22.9 30 27.2 26.8 29 22.3C27.7 23.1 26.3 23.6 24.8 23.6Z"
        fill="#F6D572"
        stroke={COCOA}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M10.2 14.5C9.4 17.5 10.3 21 12.5 23.5"
        stroke={CREAM}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.85"
      />
      {/* Tiny stars */}
      <path
        d="M25.5 7L26.5 9.4L28.9 10.4L26.5 11.4L25.5 13.8L24.5 11.4L22.1 10.4L24.5 9.4L25.5 7Z"
        fill="#FFF5CC"
        stroke={COCOA}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="20.5" cy="15.5" r="1.6" fill="#9FAFE0" stroke={COCOA} strokeWidth="1.1" />
    </svg>
  );
}

/** Overcooked-inspired chunky café stopwatch */
export function StopwatchIcon({ className = '', size = 24 }: CafeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Top plunger */}
      <rect
        x="14"
        y="3.5"
        width="8"
        height="4"
        rx="2"
        fill="#D47452"
        stroke={COCOA}
        strokeWidth="2.3"
      />
      <path d="M18 7.5V10" stroke={COCOA} strokeWidth="2.6" strokeLinecap="round" />
      {/* Side button */}
      <path
        d="M26.5 10.5L29 8"
        stroke={COCOA}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Outer case */}
      <circle
        cx="18"
        cy="20.5"
        r="12"
        fill="#F6C453"
        stroke={COCOA}
        strokeWidth="2.6"
      />
      {/* Cream dial */}
      <circle
        cx="18"
        cy="20.5"
        r="9"
        fill={CREAM}
        stroke={COCOA}
        strokeWidth="2"
      />
      {/* Ticks */}
      <path
        d="M18 13.5V15M18 26V27.5M11 20.5H12.5M23.5 20.5H25"
        stroke={COCOA}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Hand */}
      <path
        d="M18 20.5V15.5M18 20.5L22 22.5"
        stroke="#D47452"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="20.5" r="1.8" fill={COCOA} />
    </svg>
  );
}

/** Cute handheld rounded cream OwlPhone with owl ears & glowing screen */
export function OwlPhoneIcon({ className = '', size = 24 }: CafeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Owl ear tufts */}
      <path
        d="M10.5 8L8 4.2L14 6.4Z"
        fill="#E9D6B8"
        stroke={COCOA}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M25.5 8L28 4.2L22 6.4Z"
        fill="#E9D6B8"
        stroke={COCOA}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Phone body */}
      <rect
        x="8"
        y="6.5"
        width="20"
        height="26"
        rx="6.5"
        fill="#FFF6E3"
        stroke={COCOA}
        strokeWidth="2.6"
      />
      {/* Screen */}
      <rect
        x="11"
        y="10"
        width="14"
        height="16.5"
        rx="3.2"
        fill="#A4D6B2"
        stroke={COCOA}
        strokeWidth="2"
      />
      {/* Tiny screen leaf emblem */}
      <path
        d="M14.5 21.5C14.5 17 17.5 14 21.5 14C21.5 18.5 18.5 21.5 14.5 21.5Z"
        fill={CREAM}
        stroke={COCOA}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Home button */}
      <circle cx="18" cy="29.5" r="1.4" fill={COCOA} />
    </svg>
  );
}

/** Ribbon-bookmarked cream study notebook */
export function NotesBookIcon({ className = '', size = 24 }: CafeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Ribbon peeking below */}
      <path
        d="M22 28V33.5L24.5 31.8L27 33.5V28"
        fill="#F6C453"
        stroke={COCOA}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Book body */}
      <rect
        x="7"
        y="5.5"
        width="22"
        height="24.5"
        rx="4.5"
        fill="#FFFBF0"
        stroke={COCOA}
        strokeWidth="2.6"
      />
      {/* Terracotta spine */}
      <path
        d="M11.5 5.5H13V30H11.5C9 30 7 28 7 25.5V10C7 7.5 9 5.5 11.5 5.5Z"
        fill="#D47452"
        stroke={COCOA}
        strokeWidth="2.4"
      />
      {/* Ruled lines */}
      <path
        d="M16.5 12.5H24.5M16.5 17.5H24.5M16.5 22.5H21.5"
        stroke={COCOA}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Gentle curling tea steam / calming breath swirl */
export function BreatheWindIcon({ className = '', size = 24 }: CafeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M6 14.5H21.5C24.5 14.5 26.5 12.5 26.5 10C26.5 7.8 24.8 6 22.6 6C20.7 6 19.3 7.3 19 9"
        stroke="#6FB07B"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M6 14.5H21.5C24.5 14.5 26.5 12.5 26.5 10C26.5 7.8 24.8 6 22.6 6C20.7 6 19.3 7.3 19 9"
        stroke={COCOA}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M8.5 20.5H26C28.8 20.5 30.8 22.4 30.8 24.8C30.8 27 29 28.8 26.8 28.8C24.9 28.8 23.5 27.5 23.2 25.8"
        stroke="#78A7C8"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M8.5 20.5H26C28.8 20.5 30.8 22.4 30.8 24.8C30.8 27 29 28.8 26.8 28.8C24.9 28.8 23.5 27.5 23.2 25.8"
        stroke={COCOA}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M6 26.5H15.5"
        stroke="#F6C453"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="12" cy="9.5" r="2" fill="#F6C453" stroke={COCOA} strokeWidth="1.4" />
    </svg>
  );
}

/** Open research scroll / book with botanical leaf */
export function StudiesIcon({ className = '', size = 24 }: CafeIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Left page */}
      <path
        d="M5.5 10.5C10.5 9.5 14.5 10.5 18 13V28.5C14.5 26.5 10.5 25.8 5.5 26.8V10.5Z"
        fill="#FFFBF0"
        stroke={COCOA}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Right page */}
      <path
        d="M30.5 10.5C25.5 9.5 21.5 10.5 18 13V28.5C21.5 26.5 25.5 25.8 30.5 26.8V10.5Z"
        fill="#F7EFE0"
        stroke={COCOA}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Text lines */}
      <path
        d="M9 15.5H14.5M9 19.5H14.5M21.5 15.5H27M21.5 19.5H27"
        stroke={COCOA}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Leaf sprig on top */}
      <path
        d="M18 10.5C18 6.5 21 4.5 24.5 4.5C24.5 8.2 21.8 10.5 18 10.5Z"
        fill="#6FB07B"
        stroke={COCOA}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export interface GuestPortraitSvgProps {
  visitorId: VisitorId;
  className?: string;
  size?: number;
}

/** Illustrated woodland character bust portraits (Nano Banana painted PNG + warm SVG fallback) */
export function GuestPortraitSvg({
  visitorId,
  className = '',
  size = 44,
}: GuestPortraitSvgProps) {
  const svgFallback = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {visitorId === 'hedgehog' && (
        <>
          <circle cx="24" cy="24" r="21.5" fill="#EAF4EC" stroke={COCOA} strokeWidth="2.6" />
          {/* Spiky quill halo */}
          <path
            d="M10 26L8 20L12.5 18L13 12.5L18.5 13L24 9L29.5 13L35 12.5L35.5 18L40 20L38 26"
            fill="#8D6143"
            stroke={COCOA}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Tiny round ears */}
          <circle cx="14" cy="21" r="3.4" fill="#F2D7B6" stroke={COCOA} strokeWidth="2.2" />
          <circle cx="34" cy="21" r="3.4" fill="#F2D7B6" stroke={COCOA} strokeWidth="2.2" />
          {/* Cozy face */}
          <ellipse cx="24" cy="27" rx="11.5" ry="9.5" fill="#FCE9CF" stroke={COCOA} strokeWidth="2.4" />
          {/* Sage scarf */}
          <path
            d="M14.5 35.5C17.5 33 30.5 33 33.5 35.5C31.5 39.5 28 41.5 24 41.5C20 41.5 16.5 39.5 14.5 35.5Z"
            fill="#6FB07B"
            stroke={COCOA}
            strokeWidth="2.2"
          />
          {/* Eyes, cheeks, nose */}
          <circle cx="19.5" cy="25.5" r="1.8" fill={COCOA} />
          <circle cx="28.5" cy="25.5" r="1.8" fill={COCOA} />
          <circle cx="16.5" cy="28.5" r="2.1" fill="#E89A8B" opacity="0.65" />
          <circle cx="31.5" cy="28.5" r="2.1" fill="#E89A8B" opacity="0.65" />
          <ellipse cx="24" cy="28.5" rx="2.4" ry="1.8" fill={COCOA} />
          <path d="M22.2 31.2C23.2 32.3 24.8 32.3 25.8 31.2" stroke={COCOA} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {visitorId === 'fox' && (
        <>
          <circle cx="24" cy="24" r="21.5" fill="#FDEFE2" stroke={COCOA} strokeWidth="2.6" />
          {/* Tall pointed ears */}
          <path d="M11 21L12.5 8.5L21 15.5Z" fill="#DD7A4B" stroke={COCOA} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M37 21L35.5 8.5L27 15.5Z" fill="#DD7A4B" stroke={COCOA} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M13.5 17.5L14.2 12L18 15.2Z" fill="#FFF3DF" />
          <path d="M34.5 17.5L33.8 12L30 15.2Z" fill="#FFF3DF" />
          {/* Head */}
          <ellipse cx="24" cy="26" rx="12" ry="10" fill="#E38152" stroke={COCOA} strokeWidth="2.4" />
          {/* Cream cheeks */}
          <path
            d="M12.5 27.5C16.5 25 20.5 27.5 24 31C27.5 27.5 31.5 25 35.5 27.5C34 33 29.5 36 24 36C18.5 36 14 33 12.5 27.5Z"
            fill="#FFF7E8"
          />
          {/* Honey neckerchief */}
          <path
            d="M15 36C18 34 30 34 33 36C31 39.8 27.8 41.8 24 41.8C20.2 41.8 17 39.8 15 36Z"
            fill="#F6C453"
            stroke={COCOA}
            strokeWidth="2.2"
          />
          {/* Eyes & nose */}
          <circle cx="19" cy="24.5" r="1.8" fill={COCOA} />
          <circle cx="29" cy="24.5" r="1.8" fill={COCOA} />
          <ellipse cx="24" cy="29.5" rx="2.3" ry="1.6" fill={COCOA} />
          <path d="M22.2 32.2C23.2 33.2 24.8 33.2 25.8 32.2" stroke={COCOA} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}

      {visitorId === 'rabbit' && (
        <>
          <circle cx="24" cy="24" r="21.5" fill="#F4EFFA" stroke={COCOA} strokeWidth="2.6" />
          {/* Tall bunny ears */}
          <ellipse cx="18" cy="14" rx="4.2" ry="9.5" transform="rotate(-10 18 14)" fill="#FFF5E4" stroke={COCOA} strokeWidth="2.4" />
          <ellipse cx="30" cy="14" rx="4.2" ry="9.5" transform="rotate(10 30 14)" fill="#FFF5E4" stroke={COCOA} strokeWidth="2.4" />
          <ellipse cx="18" cy="14.5" rx="1.9" ry="5.6" transform="rotate(-10 18 14.5)" fill="#F0BAC2" />
          <ellipse cx="30" cy="14.5" rx="1.9" ry="5.6" transform="rotate(10 30 14.5)" fill="#F0BAC2" />
          {/* Soft round head */}
          <ellipse cx="24" cy="28" rx="11.5" ry="9.2" fill="#FFF7EA" stroke={COCOA} strokeWidth="2.4" />
          {/* Lavender scarf */}
          <path
            d="M15 36.2C18 34.2 30 34.2 33 36.2C31 40 27.8 41.8 24 41.8C20.2 41.8 17 40 15 36.2Z"
            fill="#9E8AC2"
            stroke={COCOA}
            strokeWidth="2.2"
          />
          {/* Eyes, rosy cheeks, tiny pink nose */}
          <circle cx="19.5" cy="26.5" r="1.8" fill={COCOA} />
          <circle cx="28.5" cy="26.5" r="1.8" fill={COCOA} />
          <circle cx="16.2" cy="29.5" r="2.1" fill="#F0A5B0" opacity="0.65" />
          <circle cx="31.8" cy="29.5" r="2.1" fill="#F0A5B0" opacity="0.65" />
          <path d="M22.5 29.2L24 30.8L25.5 29.2" fill="#E38B9A" stroke={COCOA} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M22.3 32C23.3 33 24.7 33 25.7 32" stroke={COCOA} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}

      {visitorId === 'bear' && (
        <>
          <circle cx="24" cy="24" r="21.5" fill="#FBF0D9" stroke={COCOA} strokeWidth="2.6" />
          {/* Round bear ears */}
          <circle cx="13.5" cy="17" r="4.8" fill="#B77B4B" stroke={COCOA} strokeWidth="2.4" />
          <circle cx="34.5" cy="17" r="4.8" fill="#B77B4B" stroke={COCOA} strokeWidth="2.4" />
          <circle cx="13.5" cy="17" r="2.2" fill="#EAD0AC" />
          <circle cx="34.5" cy="17" r="2.2" fill="#EAD0AC" />
          {/* Plump head */}
          <ellipse cx="24" cy="26.5" rx="12.2" ry="10.2" fill="#C68957" stroke={COCOA} strokeWidth="2.4" />
          {/* Cream muzzle */}
          <ellipse cx="24" cy="29.5" rx="5.8" ry="4.4" fill="#FBF0DC" stroke={COCOA} strokeWidth="1.8" />
          {/* Terracotta scarf */}
          <path
            d="M14.5 36.2C17.5 34.2 30.5 34.2 33.5 36.2C31.5 40 28 41.8 24 41.8C20 41.8 16.5 40 14.5 36.2Z"
            fill="#D47452"
            stroke={COCOA}
            strokeWidth="2.2"
          />
          {/* Eyes & nose */}
          <circle cx="18.8" cy="24.2" r="1.8" fill={COCOA} />
          <circle cx="29.2" cy="24.2" r="1.8" fill={COCOA} />
          <ellipse cx="24" cy="28.3" rx="2.4" ry="1.6" fill={COCOA} />
          <path d="M22.2 31.3C23.2 32.3 24.8 32.3 25.8 31.3" stroke={COCOA} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}

      {visitorId === 'capybara' && (
        <>
          <circle cx="24" cy="24" r="21.5" fill="#F7EFE0" stroke={COCOA} strokeWidth="2.6" />
          {/* Small rounded ears set back */}
          <circle cx="13.5" cy="18.5" r="3.4" fill="#9E714C" stroke={COCOA} strokeWidth="2.2" />
          <circle cx="34.5" cy="18.5" r="3.4" fill="#9E714C" stroke={COCOA} strokeWidth="2.2" />
          {/* Broad cozy head */}
          <rect x="11.5" y="16" width="25" height="20" rx="10" fill="#B5855A" stroke={COCOA} strokeWidth="2.4" />
          {/* Warm muzzle */}
          <ellipse cx="24" cy="29.5" rx="7.2" ry="4.8" fill="#8C623E" opacity="0.45" />
          {/* Tiny yuzu citrus perched on head */}
          <circle cx="24" cy="12.5" r="4.2" fill="#F5B841" stroke={COCOA} strokeWidth="2" />
          <path d="M24 8.5C25.5 7 27.5 7.2 28 8.6" stroke="#6FB07B" strokeWidth="2" strokeLinecap="round" />
          {/* Sage scarf */}
          <path
            d="M14.5 36.2C17.5 34.2 30.5 34.2 33.5 36.2C31.5 40 28 41.8 24 41.8C20 41.8 16.5 40 14.5 36.2Z"
            fill="#6FB07B"
            stroke={COCOA}
            strokeWidth="2.2"
          />
          {/* Calm sleepy eyes & nose */}
          <path d="M17.5 24.5C18.5 23.5 20.3 23.5 21.3 24.5" stroke={COCOA} strokeWidth="2" strokeLinecap="round" />
          <path d="M26.7 24.5C27.7 23.5 29.5 23.5 30.5 24.5" stroke={COCOA} strokeWidth="2" strokeLinecap="round" />
          <circle cx="21.8" cy="28.5" r="1.2" fill={COCOA} />
          <circle cx="26.2" cy="28.5" r="1.2" fill={COCOA} />
          <path d="M24 29.6V31.5" stroke={COCOA} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}

      {visitorId === 'calico_cat' && (
        <>
          <circle cx="24" cy="24" r="21.5" fill="#FDF1E4" stroke={COCOA} strokeWidth="2.6" />
          {/* Pointed calico ears */}
          <path d="M11.5 22L13 10.5L21 16.5Z" fill="#FFF8EE" stroke={COCOA} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M36.5 22L35 10.5L27 16.5Z" fill="#E08B52" stroke={COCOA} strokeWidth="2.3" strokeLinejoin="round" />
          {/* Round cat head */}
          <ellipse cx="24" cy="26.5" rx="12" ry="9.8" fill="#FFF8EE" stroke={COCOA} strokeWidth="2.4" />
          {/* Calico patches */}
          <ellipse cx="16.5" cy="21.5" rx="4.2" ry="3.2" fill="#5A4234" opacity="0.85" />
          <ellipse cx="31.2" cy="22" rx="4.4" ry="3.5" fill="#E08B52" opacity="0.9" />
          {/* Honey-rose scarf */}
          <path
            d="M15 36.2C18 34.2 30 34.2 33 36.2C31 40 27.8 41.8 24 41.8C20.2 41.8 17 40 15 36.2Z"
            fill="#D47452"
            stroke={COCOA}
            strokeWidth="2.2"
          />
          {/* Eyes, blush, nose, whiskers */}
          <circle cx="19" cy="25.5" r="1.8" fill={COCOA} />
          <circle cx="29" cy="25.5" r="1.8" fill={COCOA} />
          <circle cx="16.2" cy="28.5" r="1.9" fill="#E89A8B" opacity="0.6" />
          <circle cx="31.8" cy="28.5" r="1.9" fill="#E89A8B" opacity="0.6" />
          <path d="M22.7 28.2L24 29.6L25.3 28.2" fill="#E38B9A" stroke={COCOA} strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M12.5 27.5H15M33 27.5H35.5" stroke={COCOA} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {visitorId === 'shiba' && (
        <>
          <circle cx="24" cy="24" r="21.5" fill="#FEF4DD" stroke={COCOA} strokeWidth="2.6" />
          {/* Perky Shiba ears */}
          <path d="M11.5 22L13 10L21 16Z" fill="#E2A45B" stroke={COCOA} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M36.5 22L35 10L27 16Z" fill="#E2A45B" stroke={COCOA} strokeWidth="2.3" strokeLinejoin="round" />
          {/* Chubby head */}
          <ellipse cx="24" cy="26.5" rx="12.2" ry="9.8" fill="#E5A85D" stroke={COCOA} strokeWidth="2.4" />
          {/* Cream Shiba mask */}
          <path
            d="M13 27.5C16.5 25 20.5 27.2 24 29.5C27.5 27.2 31.5 25 35 27.5C34 33 29.5 36.2 24 36.2C18.5 36.2 14 33 13 27.5Z"
            fill="#FFF7E8"
          />
          {/* Classic Shiba eyebrows */}
          <ellipse cx="19.5" cy="21" rx="2" ry="1.1" fill="#FFF7E8" />
          <ellipse cx="28.5" cy="21" rx="2" ry="1.1" fill="#FFF7E8" />
          {/* Cozy teal-blue bandana */}
          <path
            d="M14.8 36C17.8 34 30.2 34 33.2 36C31.2 40 27.8 41.8 24 41.8C20.2 41.8 16.8 40 14.8 36Z"
            fill="#6E9CB8"
            stroke={COCOA}
            strokeWidth="2.2"
          />
          {/* Happy eyes & nose */}
          <circle cx="19" cy="24.8" r="1.8" fill={COCOA} />
          <circle cx="29" cy="24.8" r="1.8" fill={COCOA} />
          <ellipse cx="24" cy="28.8" rx="2.3" ry="1.6" fill={COCOA} />
          <path d="M21.8 31.6C23 32.8 25 32.8 26.2 31.6" stroke={COCOA} strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}

      {visitorId === 'tarsier' && (
        <>
          <circle cx="24" cy="24" r="21.5" fill="#F0EEF7" stroke={COCOA} strokeWidth="2.6" />
          {/* Large delicate ears */}
          <ellipse cx="11.5" cy="21" rx="4.2" ry="6.2" transform="rotate(-24 11.5 21)" fill="#C9B29A" stroke={COCOA} strokeWidth="2.2" />
          <ellipse cx="36.5" cy="21" rx="4.2" ry="6.2" transform="rotate(24 36.5 21)" fill="#C9B29A" stroke={COCOA} strokeWidth="2.2" />
          {/* Soft round head */}
          <ellipse cx="24" cy="26.5" rx="11.2" ry="9.8" fill="#C4AB92" stroke={COCOA} strokeWidth="2.4" />
          <ellipse cx="24" cy="29.5" rx="7.2" ry="5.5" fill="#E9DAC7" />
          {/* Lavender scarf */}
          <path
            d="M15 36.2C18 34.2 30 34.2 33 36.2C31 40 27.8 41.8 24 41.8C20.2 41.8 17 40 15 36.2Z"
            fill="#9E8AC2"
            stroke={COCOA}
            strokeWidth="2.2"
          />
          {/* Signature big gentle eyes */}
          <circle cx="19" cy="25.5" r="4.2" fill="#FFFDF7" stroke={COCOA} strokeWidth="2" />
          <circle cx="29" cy="25.5" r="4.2" fill="#FFFDF7" stroke={COCOA} strokeWidth="2" />
          <circle cx="19.3" cy="25.5" r="2.7" fill={COCOA} />
          <circle cx="28.7" cy="25.5" r="2.7" fill={COCOA} />
          <circle cx="20.2" cy="24.4" r="1" fill={CREAM} />
          <circle cx="29.6" cy="24.4" r="1" fill={CREAM} />
          <ellipse cx="24" cy="29.6" rx="1.6" ry="1.1" fill="#A67F69" stroke={COCOA} strokeWidth="1.2" />
          <path d="M22.5 32.1C23.4 33 24.6 33 25.5 32.1" stroke={COCOA} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-[2.4px] border-[#4A3525] bg-[#FFFBF0] shadow-[0_2px_0_rgba(74,53,37,0.2)] ${className}`}
      style={{ width: size, height: size }}
    >
      <UiAssetImg
        src={UI_ASSETS.guestPortraits[visitorId]}
        alt=""
        width={size}
        height={size}
        className="h-full w-full object-cover"
        fallback={svgFallback}
      />
    </span>
  );
}

const DRINK_VISUALS: Record<
  DrinkBaseId,
  { liquid: string; foam: string; mug: string; steam: string }
> = {
  chamomile: { liquid: '#F3C856', foam: '#FFF7D6', mug: '#FFFBF0', steam: '#E3B04B' },
  matcha: { liquid: '#77B26B', foam: '#DCEFD2', mug: '#FFFBF0', steam: '#6FB07B' },
  hibiscus: { liquid: '#D45B72', foam: '#F9D6DC', mug: '#FFF8F4', steam: '#C96778' },
  ginger: { liquid: '#E0913F', foam: '#FCE5C2', mug: '#FFFBF0', steam: '#D47452' },
  lavender: { liquid: '#A389C9', foam: '#EDE4FA', mug: '#FBF8FF', steam: '#8F7BB5' },
  espresso: { liquid: '#5A3825', foam: '#D8A36D', mug: '#F7EFE0', steam: '#9C5623' },
  hojicha: { liquid: '#B87B49', foam: '#F3DFC5', mug: '#FFFBF0', steam: '#B87B49' },
  cocoa: { liquid: '#6E4432', foam: '#FFF5E6', mug: '#FBECE2', steam: '#A56C4C' },
  peppermint: { liquid: '#68BA9F', foam: '#DDF5EC', mug: '#F7FDFB', steam: '#5CA58C' },
  turmeric: { liquid: '#EBA934', foam: '#FFF0C4', mug: '#FFFBF0', steam: '#D99429' },
};

export interface DrinkCupSvgProps {
  base: DrinkBaseId;
  className?: string;
  size?: number;
}

/** Illustrated ceramic café mug with colored tea/coffee, crema/foam, and steam */
export function DrinkCupSvg({
  base,
  className = '',
  size = 40,
}: DrinkCupSvgProps) {
  const palette = DRINK_VISUALS[base] ?? DRINK_VISUALS.chamomile;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Gentle steam wisps */}
      <path
        d="M15.5 11.5C14.2 9.5 16.8 8 15.5 6"
        stroke={palette.steam}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M22.5 10.5C21.2 8.2 23.8 6.8 22.5 4.5"
        stroke={palette.steam}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Saucer */}
      <ellipse
        cx="19.5"
        cy="37"
        rx="14"
        ry="3.6"
        fill="#EDE2CE"
        stroke={COCOA}
        strokeWidth="2.4"
      />

      {/* Handle */}
      <path
        d="M30 20H33.5C36.3 20 38 22 38 24.8C38 27.6 36.3 29.6 33.5 29.6H29.8"
        stroke={COCOA}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M30.4 20.6H33.3C35.2 20.6 36.4 22.1 36.4 24.8C36.4 27.5 35.2 29 33.3 29H30.2"
        stroke={palette.mug}
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Mug body */}
      <path
        d="M8.5 16.5H30.5V27.5C30.5 32.8 26.2 36.5 20.8 36.5H18.2C12.8 36.5 8.5 32.8 8.5 27.5V16.5Z"
        fill={palette.mug}
        stroke={COCOA}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Colored liquid band peek / cozy stripe */}
      <path
        d="M10.8 22.5H28.2V27C28.2 30.8 24.9 33.8 20.6 33.8H18.4C14.1 33.8 10.8 30.8 10.8 27V22.5Z"
        fill={palette.liquid}
        opacity="0.22"
      />

      {/* Top rim & liquid ellipse */}
      <ellipse
        cx="19.5"
        cy="16.8"
        rx="11"
        ry="4.2"
        fill={palette.liquid}
        stroke={COCOA}
        strokeWidth="2.4"
      />

      {/* Foam / crema heart swirl */}
      <ellipse cx="18.5" cy="16.4" rx="5.6" ry="1.9" fill={palette.foam} opacity="0.92" />

      {/* Specular gloss on mug */}
      <path
        d="M12 22V28"
        stroke={CREAM}
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.9"
      />
    </svg>
  );
}

const APP_TILE_BG: Record<OwlAppId, { fill: string; shade: string }> = {
  notes: { fill: '#FDE8B0', shade: '#F6C453' },
  schedule: { fill: '#FBD9CE', shade: '#E69275' },
  sleep: { fill: '#D9E1F7', shade: '#8FA3D6' },
  breathe: { fill: '#D5EEDB', shade: '#7DC08B' },
  recipes: { fill: '#F7DEC3', shade: '#D7985E' },
  shop: { fill: '#F9D6DD', shade: '#DC8597' },
  build: { fill: '#E4ECC8', shade: '#A3BC64' },
  studies: { fill: '#E6DDF7', shade: '#A38FC8' },
  clinical: { fill: '#D7EDE9', shade: '#6BAFA4' },
  settings: { fill: '#EAE2D6', shade: '#B8A894' },
};

export interface AppTileIconProps {
  appId: OwlAppId;
  className?: string;
  size?: number;
}

/** Pastel squircle NookPhone / OwlPhone app icon */
export function AppTileIcon({
  appId,
  className = '',
  size = 44,
}: AppTileIconProps) {
  const theme = APP_TILE_BG[appId];

  if (appId === 'clinical') {
    return (
      <UiAssetImg
        src={UI_ASSETS.appIcons.clinical}
        alt=""
        width={size}
        height={size}
        className={`shrink-0 rounded-[28%] object-cover ${className}`}
        fallback={
          <svg
            width={size}
            height={size}
            viewBox="0 0 48 48"
            fill="none"
            aria-hidden="true"
            className={className}
          >
            <rect
              x="3"
              y="3"
              width="42"
              height="42"
              rx="13.5"
              fill={theme.fill}
              stroke={COCOA}
              strokeWidth="2.8"
            />
            <path
              d="M6.5 34.5C9.5 39 14 41.5 24 41.5C34 41.5 38.5 39 41.5 34.5"
              stroke={theme.shade}
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M12 8.2H26"
              stroke={CREAM}
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.85"
            />
            <rect
              x="13"
              y="13"
              width="22"
              height="24"
              rx="4.5"
              fill={CREAM}
              stroke={COCOA}
              strokeWidth="2.4"
            />
            <rect
              x="19"
              y="10"
              width="10"
              height="5.5"
              rx="2.4"
              fill="#6BAFA4"
              stroke={COCOA}
              strokeWidth="2"
            />
            <path
              d="M24 20.5V30.5M19 25.5H29"
              stroke="#D47452"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        }
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Squircle background */}
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="13.5"
        fill={theme.fill}
        stroke={COCOA}
        strokeWidth="2.8"
      />
      {/* Bottom tactile inner shade */}
      <path
        d="M6.5 34.5C9.5 39 14 41.5 24 41.5C34 41.5 38.5 39 41.5 34.5"
        stroke={theme.shade}
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.55"
      />
      {/* Top cream specular highlight */}
      <path
        d="M12 8.2H26"
        stroke={CREAM}
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Inner app glyph */}
      {appId === 'notes' && (
        <g transform="translate(8 8) scale(0.88)">
          <rect x="6" y="5" width="22" height="25" rx="4" fill={CREAM} stroke={COCOA} strokeWidth="2.6" />
          <path d="M11 12H23M11 17.5H23M11 23H18.5" stroke={COCOA} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M21 26V33L23.5 31.2L26 33V26" fill="#D47452" stroke={COCOA} strokeWidth="2" strokeLinejoin="round" />
        </g>
      )}

      {appId === 'schedule' && (
        <g>
          <rect x="12" y="14" width="24" height="21" rx="4.5" fill={CREAM} stroke={COCOA} strokeWidth="2.5" />
          <path d="M12 20H36" stroke={COCOA} strokeWidth="2.4" />
          <path d="M18 11V16M30 11V16" stroke={COCOA} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="18.5" cy="25.5" r="2" fill="#D47452" />
          <circle cx="24" cy="25.5" r="2" fill="#6FB07B" />
          <circle cx="29.5" cy="25.5" r="2" fill="#F6C453" />
          <circle cx="18.5" cy="30.5" r="2" fill="#C96778" />
          <circle cx="24" cy="30.5" r="2" fill={COCOA} opacity="0.35" />
        </g>
      )}

      {appId === 'sleep' && (
        <g>
          <path
            d="M28.5 28.5C23 28.5 18.8 24.3 18.8 18.8C18.8 16.8 19.4 15 20.4 13.5C15.5 14.5 12 18.8 12 24C12 29.8 16.7 34.5 22.5 34.5C27 34.5 30.8 31.7 32.3 27.7C31.2 28.2 29.9 28.5 28.5 28.5Z"
            fill="#F6D572"
            stroke={COCOA}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M29.5 13L30.5 15.2L32.7 16.2L30.5 17.2L29.5 19.4L28.5 17.2L26.3 16.2L28.5 15.2L29.5 13Z"
            fill={CREAM}
            stroke={COCOA}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
      )}

      {appId === 'breathe' && (
        <g>
          <path
            d="M12 20H25.5C28 20 29.8 18.4 29.8 16.2C29.8 14.3 28.3 12.8 26.4 12.8C24.8 12.8 23.6 13.8 23.3 15.2"
            stroke={COCOA}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M14 26H29.5C31.8 26 33.5 27.6 33.5 29.6C33.5 31.5 32 33 30 33C28.4 33 27.2 31.9 27 30.5"
            stroke={COCOA}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path d="M12 31.5H20" stroke="#6FB07B" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {appId === 'recipes' && (
        <g>
          <path
            d="M14 21H31V28.5C31 32.5 27.8 35.5 23.8 35.5H21.2C17.2 35.5 14 32.5 14 28.5V21Z"
            fill={CREAM}
            stroke={COCOA}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M31 23H33.5C35.2 23 36.4 24.3 36.4 26C36.4 27.7 35.2 29 33.5 29H31"
            stroke={COCOA}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path d="M19 16.5C18 14.8 20 13.5 19 11.8M25 16.5C24 14.8 26 13.5 25 11.8" stroke="#D47452" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {appId === 'shop' && (
        <g>
          <path
            d="M12 20L14.5 13.5H33.5L36 20"
            fill="#D47452"
            stroke={COCOA}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="13.5" y="20" width="21" height="14.5" rx="3" fill={CREAM} stroke={COCOA} strokeWidth="2.4" />
          <path d="M21 34.5V26.5H27V34.5" fill="#F6C453" stroke={COCOA} strokeWidth="2.2" strokeLinejoin="round" />
        </g>
      )}

      {appId === 'build' && (
        <g>
          <path
            d="M15 32L28 19"
            stroke="#C87B3C"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M15 32L28 19"
            stroke={COCOA}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M23.5 13.5L34.5 24.5L31 28L20 17L23.5 13.5Z"
            fill={CREAM}
            stroke={COCOA}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="15" cy="32" r="2.2" fill={COCOA} />
        </g>
      )}

      {appId === 'studies' && (
        <g>
          <path
            d="M11 16C15.5 15 19.5 16 24 18.5V33C19.5 31 15.5 30.2 11 31.2V16Z"
            fill={CREAM}
            stroke={COCOA}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M37 16C32.5 15 28.5 16 24 18.5V33C28.5 31 32.5 30.2 37 31.2V16Z"
            fill="#F7EFE0"
            stroke={COCOA}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M24 16C24 12.2 26.8 10.5 30 10.5C30 14 27.5 16 24 16Z"
            fill="#6FB07B"
            stroke={COCOA}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      )}

      {appId === 'settings' && (
        <g>
          <circle cx="24" cy="24" r="7.5" fill={CREAM} stroke={COCOA} strokeWidth="2.6" />
          <circle cx="24" cy="24" r="3" fill="#F6C453" stroke={COCOA} strokeWidth="2" />
          <path
            d="M24 12.5V15.5M24 32.5V35.5M12.5 24H15.5M32.5 24H35.5M15.8 15.8L18 18M30 30L32.2 32.2M32.2 15.8L30 18M18 30L15.8 32.2"
            stroke={COCOA}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}
