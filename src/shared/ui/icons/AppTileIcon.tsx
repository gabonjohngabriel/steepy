import { UI_ASSETS, UiAssetImg } from '../UiAssetImg';
import { COCOA, CREAM, type OwlAppId } from './iconConstants';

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
