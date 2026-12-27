import type { VisitorId } from '@/shared/types';
import { UI_ASSETS, UiAssetImg } from '../UiAssetImg';
import { COCOA, CREAM } from './iconConstants';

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
