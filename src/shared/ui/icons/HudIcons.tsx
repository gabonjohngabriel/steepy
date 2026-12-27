import { COCOA, CREAM, type CafeIconProps } from './iconConstants';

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
