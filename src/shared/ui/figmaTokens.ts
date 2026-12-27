/**
 * Typed design tokens and local static asset paths extracted from the
 * Animal Crossing UI Kit (Community) Figma file (`FvuOOjZPRPODblupXDVQ0Y`).
 *
 * Fonts intentionally remain Steepy Hotel's Fredoka (display) + Nunito (body)
 * per project constraints — do not override with Roboto.
 *
 * All assets live locally under `public/ui/figma/` (zero temporary Figma URLs).
 */

export const FIGMA_FILE_KEY = 'FvuOOjZPRPODblupXDVQ0Y' as const;

export const FIGMA_COLORS = {
  /** Dialog box fill, card backing, money pill outer rim, background canvas */
  eggshell: '#FFFBE7',
  /** Name tag text (pink/dark tags), money pill text, off-white name tag fill */
  offWhite: '#FFFFF7',
  /** Phone shell background, item cost tab price text */
  lightOffWhite: '#F8F4E8',
  /** Nook Shopping full-screen background */
  warmCreamYellow: '#FFFBB4',
  /** Recipe Info panel base parchment */
  parchment: '#E7DDB9',
  /** Recipe Info panel 50% alpha parchment */
  parchmentAlpha: '#E7DDB980',
  /** Bright Orange name tag text */
  tan: '#EEE9CA',
  /** Phone status bar time & icons */
  mutedStatusTaupe: '#DDDBCC',
  /** Dialog continue arrow, scalloped star badge */
  warmYellow: '#FFB400',
  /** Selected shopping row fill */
  highlightYellow: '#F7E43F',
  /** Selected shopping row 43.67deg diagonal stripe */
  highlightYellowStripe: '#F6D32D',
  /** Item Cost Tab & Money Details inner pill fill */
  bellGold: '#BEA745',
  /** Name tag variant (453:6184) */
  brightOrange: '#FF7717',
  /** Name tag variant (453:6182, default on Dialog) */
  subtlePink: '#E2826A',
  /** Name tag variant (453:6183) */
  subtleOrange: '#E0842D',
  /** Main dialog body text */
  dialogTextBrown: '#8A7B66',
  /** Bag icon, check icon, warm brown accents */
  iconHeadingBrown: '#725C4E',
  /** Active/selected list row label & price */
  selectedTextCharcoal: '#44373C',
  /** Subtle Orange name tag text */
  darkEspresso: '#44211D',
  /** Off-White name tag text */
  mutedSlate: '#535458',
  /** NookPhone notification badge dot */
  notificationRed: '#FF544A',
  /** NookPhone app icon squircle tile */
  appTeal: '#82D5BB',
  /** Light recipe card inner surface */
  cardNeutral: '#E9EBEA',
} as const;

export type FigmaColorKey = keyof typeof FIGMA_COLORS;

export type FigmaNameTagVariant = 'orange' | 'pink' | 'subtleOrange' | 'offWhite';

export interface FigmaNameTagStyle {
  readonly bg: string;
  readonly text: string;
  readonly nodeId: string;
}

export const FIGMA_NAME_TAGS: Record<FigmaNameTagVariant, FigmaNameTagStyle> = {
  orange: {
    bg: FIGMA_COLORS.brightOrange,
    text: FIGMA_COLORS.tan,
    nodeId: '453:6184',
  },
  pink: {
    bg: FIGMA_COLORS.subtlePink,
    text: FIGMA_COLORS.offWhite,
    nodeId: '453:6182',
  },
  subtleOrange: {
    bg: FIGMA_COLORS.subtleOrange,
    text: FIGMA_COLORS.darkEspresso,
    nodeId: '453:6183',
  },
  offWhite: {
    bg: FIGMA_COLORS.offWhite,
    text: FIGMA_COLORS.mutedSlate,
    nodeId: '453:6181',
  },
} as const;

export const FIGMA_FONTS = {
  display: "'Fredoka', sans-serif",
  body: "'Nunito', sans-serif",
} as const;

export const FIGMA_TYPOGRAPHY = {
  dialogBody: {
    fontFamily: FIGMA_FONTS.body,
    fontWeight: 700,
    fontSize: '18px',
    lineHeight: 1.427,
    color: FIGMA_COLORS.dialogTextBrown,
  },
  nameTag: {
    fontFamily: FIGMA_FONTS.display,
    fontWeight: 500,
    fontSize: '15px',
    lineHeight: 'normal',
    whiteSpace: 'nowrap',
  },
  moneyCounter: {
    fontFamily: FIGMA_FONTS.display,
    fontWeight: 500,
    fontSize: '18px',
    lineHeight: 1.1,
  },
  listRowLabel: {
    fontFamily: FIGMA_FONTS.body,
    fontWeight: 600,
    fontSize: '16px',
    color: FIGMA_COLORS.selectedTextCharcoal,
  },
  listRowPrice: {
    fontFamily: FIGMA_FONTS.display,
    fontWeight: 500,
    fontSize: '15px',
    color: FIGMA_COLORS.selectedTextCharcoal,
  },
  phoneStatusTime: {
    fontFamily: FIGMA_FONTS.body,
    fontWeight: 600,
    fontSize: '12px',
    color: FIGMA_COLORS.mutedStatusTaupe,
  },
} as const;

export const FIGMA_RADII = {
  /** Name tag pill (39.81px full pill in kit) */
  nameTagPill: '9999px',
  /** Money Details pill (57.476px full pill in kit) */
  moneyPill: '9999px',
  /** Right-rounded Item Cost Tab (`rounded-tr-[26px] rounded-br-[22px]`) */
  itemCostTab: '0 26px 22px 0',
  /** Selected Nook Shopping list row */
  selectedListRow: '24px',
  /** Scaled NookPhone outer shell (136px on 528x788 canvas) */
  phoneShell: '32px',
  /** NookPhone app icon squircle (45px on 122.7x122.4 canvas) */
  appIconSquircle: '36%',
  /** Recipe Info parchment panel */
  recipeInfoPanel: '27px',
  /** Card backing tile */
  cardBacking: '11px',
} as const;

export const FIGMA_BORDERS = {
  /** Outer cream rim around the Bell Gold money pill */
  moneyPillRim: `6px solid ${FIGMA_COLORS.eggshell}`,
  /** Subtle warm hairline for cozy panels */
  subtleParchment: `1.5px solid ${FIGMA_COLORS.parchment}`,
} as const;

export const FIGMA_SHADOWS = {
  /** Card backing drop shadow (`216:6766`) */
  cardBacking: '0px 3px 3px 0px rgba(0, 0, 0, 0.2)',
  /** Soft floating lift for bottom dialog & HUD pills */
  softFloat: '0px 6px 18px 0px rgba(68, 33, 29, 0.14)',
} as const;

export const FIGMA_TRANSFORMS = {
  /** Name tag tilt on the top-left of the dialog bubble */
  nameTagTilt: 'rotate(-6deg)',
  /** Money Details pill tilt (`632:22588`) */
  moneyPillTilt: 'rotate(-7.38deg)',
  /** Bell icon tilt above Money Details pill */
  bellIconTilt: 'rotate(-7.01deg)',
} as const;

export const FIGMA_PATTERNS = {
  /** Selected Nook Shopping row (`390:4591`) 43.67deg diagonal yellow stripes */
  selectedRowStripes: `repeating-linear-gradient(43.67deg, ${FIGMA_COLORS.highlightYellow} 0px, ${FIGMA_COLORS.highlightYellow} 14px, ${FIGMA_COLORS.highlightYellowStripe} 14px, ${FIGMA_COLORS.highlightYellowStripe} 28px)`,
  /** Recipe Info panel (`568:16933`) alternating horizontal parchment bands */
  recipePanelStripes:
    'repeating-linear-gradient(180deg, rgba(231, 221, 185, 0.5) 0px, rgba(231, 221, 185, 0.5) 28px, rgba(212, 200, 158, 0.55) 28px, rgba(212, 200, 158, 0.55) 56px)',
} as const;

export const FIGMA_ASSETS = {
  dialog: {
    /** Organic bubbly cream dialog box frame (node `630:22537`) */
    bubble: '/ui/figma/dialog-bubble.svg',
    /** Warm yellow (`#FFB400`) bouncing continue triangle (node `453:6164`) */
    continueArrow: '/ui/figma/dialog-continue-arrow.svg',
    /** Golden pointer-right arrow indicator for active choices */
    pointerRight: '/ui/figma/pointer-right.png',
    /** Cozy rounded menu box frame for radial/choice overlays */
    menuBox: '/ui/figma/menu-box.svg',
  },
  currency: {
    /** Off-white coin/bell bag icon for gold/dark pills (node `390:4947`) */
    bellBagLight: '/ui/figma/bell-bag-light.svg',
    /** Dark brown coin/bell bag icon for yellow/cream rows (node `390:4591`) */
    bellBagDark: '/ui/figma/bell-bag-dark.svg',
  },
  hud: {
    /** Warm brown (`#725C4E`) inventory/pockets bag icon (node `634:23753`) */
    bagIcon: '/ui/figma/bag-icon.svg',
    /** Warm yellow scalloped star/seal badge (node `633:22604`) */
    starBadge: '/ui/figma/star-badge.svg',
    /** Warm brown checkmark icon (node `633:22601`) */
    checkBrown: '/ui/figma/check-brown.svg',
    /** Red (`#FF544A`) notification dot (node `18:132`) */
    notificationDot: '/ui/figma/notification-dot.svg',
    /** Circular location pin icon (node `19:198`) */
    locationPin: '/ui/figma/location-pin.svg',
  },
  phone: {
    /** Leaf + shopping cart icon (node `44:5595`) */
    iconShopping: '/ui/figma/icon-shopping.svg',
    /** Folded map + pin icon (node `35:226`) */
    iconMap: '/ui/figma/icon-map.svg',
    /** Guest book / passport icon (node `35:1003`) */
    iconPassport: '/ui/figma/icon-passport.svg',
    /** Chat bubble icon (node `43:2840`) */
    iconChat: '/ui/figma/icon-chat.svg',
    /** DIY recipes / crafting icon (node `32:394`) */
    iconRecipes: '/ui/figma/icon-recipes.svg',
    /** NookPhone icons spritesheet reference (node `22:19`) */
    spritesheetNookphoneIcons: '/ui/figma/spritesheet-nookphone-icons.png',
  },
  decorative: {
    /** Decorative leaf motif for modal backgrounds (node `453:5042`) */
    leafDeco: '/ui/figma/leaf-deco.svg',
    /** Scalloped top border, light yellow (node `451:4871`) */
    scallopTopLight: '/ui/figma/scallop-top-light.svg',
    /** Scalloped top border, dark yellow (node `451:4870`) */
    scallopTopDark: '/ui/figma/scallop-top-dark.svg',
    /** Scalloped bottom border, light yellow (node `451:4872`) */
    scallopBottomLight: '/ui/figma/scallop-bottom-light.svg',
    /** Scalloped bottom border, dark yellow (node `451:4873`) */
    scallopBottomDark: '/ui/figma/scallop-bottom-dark.svg',
  },
} as const;

export const FIGMA_TOKENS = {
  fileKey: FIGMA_FILE_KEY,
  colors: FIGMA_COLORS,
  nameTags: FIGMA_NAME_TAGS,
  fonts: FIGMA_FONTS,
  typography: FIGMA_TYPOGRAPHY,
  radii: FIGMA_RADII,
  borders: FIGMA_BORDERS,
  shadows: FIGMA_SHADOWS,
  transforms: FIGMA_TRANSFORMS,
  patterns: FIGMA_PATTERNS,
  assets: FIGMA_ASSETS,
} as const;
