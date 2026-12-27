import * as THREE from 'three';
import {
  canPlaceGridDecorDynamic,
  degToGridRotation,
  getAnchorById,
  getDecorById,
  getDecorRotationDeg,
  getDecorRotationRad,
  getDynamicAnchorSlots,
  getFootprintCells,
  getOccupiedGridCells,
  getStaticBlockedCellsDynamic,
  getTerraceGridConfig,
  gridCellToWorldDynamic,
  normalizeRotationDeg,
  toGridKey,
  worldToGridCellDynamic,
  type DecorCatalogItem,
} from '@/features/decor/engine';
import {
  DEFAULT_DAY_CYCLE_DURATION_SEC,
  advanceCycleHour,
  getInitialCycleHour,
  getRealtimeHour,
  normalizeCycleHour,
  sampleDayNightLighting,
  type DayCycleMode,
} from '@/shared/utils/dayNightCycle';
import { getVisitorInfo } from '@/features/cafe/engine';
import {
  CAFE_TABLE_POSITIONS,
  INITIAL_PLAYER_STATE,
  MAX_GARDEN_PLOTS,
  computeHotelWidthMetrics,
  getBrewBarLayout,
  getCafePlotSpec,
  getCheckInDeskLayout,
  getDynamicCafeTablePositions,
  getDynamicCourtyardStations,
  getOutdoorTrashPosition,
  getSideStationPositions,
  getWingPropLayouts,
  type PlayerWorldState,
  type StationId,
} from '../world25d';
import { getWingCafeUpgrades } from '@/features/kitchen/engine';
import { DEFAULT_HOTEL_COLOR_THEME } from '@/features/hotel/engine';
import {
  SIP_DELIGHT_SEC,
  WALK_IN_DURATION_SEC,
  WALK_OUT_DURATION_SEC,
} from '@/features/cafe/engine';
import type  { ActiveGuestOrder, CustomerPhase, VisitorOrder } from '@/features/cafe/types';
import type  { AnchorSlotId, DecorItemId, GridCoord, GridRotation, PlacedGridDecor } from '@/features/decor/types';
import type  { LightingMode, VisitorId } from '@/shared/types';
import type {
  BuildableHotelRoomType,
  HotelColorTheme,
  HotelFloorLitter,
  HotelGuest,
  HotelRoomSlot,
  HotelRoomStatusLight,
  HotelRoomType,
  HotelStaffMember,
  HotelState,
} from '@/features/hotel/types';
import type { HeldItem, KitchenState } from '@/features/kitchen/types';
import type  { CarryingCupState } from '@/features/cafe/types';
import { loadStyledGlb } from './glbLoader';
import {
  HOTEL_BED_SLEEP_LAYOUTS,
  computeGuestReclineMetrics,
  getHotelGuestIndicatorYOffset,
  getSleepingBedTargetPosition,
  isSleepingBedRoomType,
} from './bedSleepPlacement';
import {
  GuestIndicator,
  createInteractKeySprite,
  type IndicatorState,
} from './guestIndicators';
import { findOverlaps, type AuditBoxItem } from './overlapAudit';
import {
  applyThickToonOutline,
  createWarmToonGradientMap,
  disposeObject3D,
} from './outlineShader';

export interface VisitorBubbleAnchor {
  orderId: string;
  phase: CustomerPhase;
  worldPos: THREE.Vector3;
}

export interface HotelRoomAnchor {
  roomId: string;
  floor: number;
  slotIndex: number;
  worldPos: THREE.Vector3;
  needsFluff: boolean;
  quizBellActive: boolean;
  isEmpty: boolean;
}

export interface CourtyardRaycastHit {
  type:
    | 'anchor'
    | 'owl'
    | 'order'
    | 'station'
    | 'hotel_room'
    | 'grid_cell'
    | 'placed_grid_decor'
    | 'dirty_table';
  anchorId?: AnchorSlotId;
  orderId?: string;
  stationId?: StationId;
  roomId?: string;
  col?: number;
  row?: number;
  valid?: boolean;
  gridDecorId?: string;
  dirtyTableIndex?: number;
}

interface MountedDecorRecord {
  decorId: DecorItemId;
  group: THREE.Group;
  hangingPivot?: THREE.Object3D;
  swayPhase: number;
  isHanging: boolean;
  baseRotY: number;
}

interface ActiveVisitorRecord {
  orderId: string;
  visitorId: VisitorId;
  tableIndex: number;
  phase: CustomerPhase;
  phaseElapsedSec: number;
  group: THREE.Group;
  cupGroup: THREE.Group | null;
  baseY: number;
  bubbleHeight: number;
  phaseOffset: number;
  bubbleAnchor: THREE.Vector3;
}

interface BuildMarkerRecord {
  slotId: AnchorSlotId;
  category: 'ground' | 'arch' | 'tabletop' | 'hanging';
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  discMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  discMat: THREE.MeshBasicMaterial;
  baseY: number;
}

const BOTTOM_ENTRANCE = new THREE.Vector3(0, 0, 6.2);
const TIMEOUT_POLITE_PAUSE_SEC = 0.45;
const BEDTIME_OWL_POS = new THREE.Vector3(0, 0, -1.6);

// Unified 3D Cutaway Steepy Boutique Hotel Tower constants
export const HOTEL_FLOOR_HEIGHT = 2.6;
const HOTEL_TOWER_Z = -3.1;
const HOTEL_ROOM_WIDTH = 2.0;
const HOTEL_ROOM_DEPTH = 2.5;
const HOTEL_ROOMS_CENTER_X = 0.25;

export function computeHotelSlotXs(slotsPerFloor = 4): number[] {
  const n = Math.max(3, Math.floor(Number.isFinite(slotsPerFloor) ? slotsPerFloor : 4));
  const leftEdge = HOTEL_ROOMS_CENTER_X - (n * HOTEL_ROOM_WIDTH) * 0.5;
  const xs: number[] = [];
  for (let i = 0; i < n; i++) {
    xs.push(leftEdge + (i + 0.5) * HOTEL_ROOM_WIDTH);
  }
  return xs;
}

export function computeHotelElevatorX(slotsPerFloor = 4): number {
  const slotXs = computeHotelSlotXs(slotsPerFloor);
  return slotXs[0] - HOTEL_ROOM_WIDTH * 0.5 - 0.6;
}

const NEW_PROCEDURAL_DECOR_IDS = new Set<DecorItemId>([
  'tea_sign',
  'string_lights',
  'hanging_fern',
  'sky_lantern',
  'wisteria_garland',
  'matcha_set',
  'candle_trio',
  'koi_fountain',
  'cafe_bench',
  'bonsai_pine',
  'moon_pergola',
]);

let cachedTeaSignChalkTex: THREE.CanvasTexture | null = null;

function getTeaSignChalkboardTexture(): THREE.CanvasTexture {
  if (cachedTeaSignChalkTex) return cachedTeaSignChalkTex;
  const width = 256;
  const height = 320;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich dark slate board with subtle dusty border
    ctx.fillStyle = '#2d3936';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(247, 240, 224, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, width - 28, height - 28);

    // Cream chalk teacup & saucer
    ctx.strokeStyle = '#f8f1e2';
    ctx.fillStyle = '#f8f1e2';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Steam wisps
    ctx.lineWidth = 4.5;
    for (const sx of [108, 128, 148]) {
      ctx.beginPath();
      ctx.moveTo(sx, 96);
      ctx.quadraticCurveTo(sx - 9, 76, sx + 2, 58);
      ctx.stroke();
    }

    // Cup body
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(86, 114);
    ctx.lineTo(170, 114);
    ctx.lineTo(160, 162);
    ctx.quadraticCurveTo(128, 182, 96, 162);
    ctx.closePath();
    ctx.stroke();

    // Cup handle
    ctx.beginPath();
    ctx.arc(170, 136, 14, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    // Saucer
    ctx.beginPath();
    ctx.ellipse(128, 178, 56, 11, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Two clean chalk menu lines below the cup
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#f8f1e2';
    ctx.beginPath();
    ctx.moveTo(56, 228);
    ctx.lineTo(200, 228);
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(248, 241, 226, 0.85)';
    ctx.beginPath();
    ctx.moveTo(72, 260);
    ctx.lineTo(184, 260);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedResource = true;
  tex.needsUpdate = true;
  cachedTeaSignChalkTex = tex;
  return tex;
}

function createNewDecorProceduralMesh(
  decorId: DecorItemId,
  toonMap: THREE.Texture,
  thickness = 0.022
): THREE.Group {
  const g = new THREE.Group();
  g.name = `procedural_${decorId}`;

  const add = (
    geo: THREE.BufferGeometry,
    color: number,
    pos: [number, number, number],
    rot?: [number, number, number],
    emissive?: number,
    emissiveIntensity = 0.65
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: emissive ?? 0x000000,
      emissiveIntensity: emissive ? emissiveIntensity : 0,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    g.add(m);
    return m;
  };

  if (decorId === 'tea_sign') {
    // Clean wooden A-frame Chalkboard Menu Sign (Y=0 grounded, zero clipping/z-fighting)
    const panelW = 0.56;
    const panelH = 0.86;
    const panelThick = 0.03;
    const tilt = 0.22; // ±0.22 rad
    const hingeY = panelH * Math.cos(tilt);
    const hingeZOffset = 0.028;
    const woodHex = 0x9c6e4b;
    const frameHex = 0x7c5439;
    const brassHex = 0xd9a84e;
    const slateHex = 0x2d3936;
    const chalkTex = getTeaSignChalkboardTexture();

    const buildEaselPanel = (facingSign: 1 | -1) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, hingeY, facingSign * hingeZOffset);
      pivot.rotation.x = -facingSign * tilt;

      // Left & right full-length warm wood legs landing flush at Y=0
      const legOffsetX = panelW * 0.5 - 0.032;
      for (const lx of [-legOffsetX, legOffsetX]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.056, panelH, panelThick),
          new THREE.MeshStandardMaterial({ color: frameHex })
        );
        leg.position.set(lx, -panelH * 0.5, 0);
        pivot.add(leg);
      }

      // Top & bottom frame rails
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(panelW - 0.06, 0.06, panelThick),
        new THREE.MeshStandardMaterial({ color: frameHex })
      );
      topRail.position.set(0, -0.04, 0);
      pivot.add(topRail);

      const botRail = new THREE.Mesh(
        new THREE.BoxGeometry(panelW - 0.06, 0.06, panelThick),
        new THREE.MeshStandardMaterial({ color: frameHex })
      );
      botRail.position.set(0, -panelH + 0.16, 0);
      pivot.add(botRail);

      // Backing board inset between frame rails
      const backingH = panelH - 0.24;
      const backingCenterY = -0.04 - 0.03 - backingH * 0.5;
      const backing = new THREE.Mesh(
        new THREE.BoxGeometry(panelW - 0.11, backingH, 0.022),
        new THREE.MeshStandardMaterial({ color: woodHex })
      );
      backing.position.set(0, backingCenterY, 0);
      pivot.add(backing);

      // Inset dark-slate chalkboard face offset cleanly forward (+0.025 along panel normal)
      const slateMat = new THREE.MeshBasicMaterial({
        color: slateHex,
      });
      slateMat.userData.noOutline = true;
      const chalkboard = new THREE.Mesh(
        new THREE.PlaneGeometry(panelW - 0.13, backingH - 0.03),
        new THREE.MeshBasicMaterial({ map: chalkTex })
      );
      // Dispose the shared canvas texture cleanly on only the front face (or mark sharedResource)
      chalkboard.position.set(0, backingCenterY, facingSign * 0.025);
      if (facingSign === -1) {
        chalkboard.rotation.y = Math.PI;
      }
      chalkboard.userData.noOutline = true;
      chalkboard.userData.noToonConvert = true;
      pivot.add(chalkboard);

      // Subtle slate backing lip behind chalk decal (zero z-fighting)
      const slateLip = new THREE.Mesh(
        new THREE.BoxGeometry(panelW - 0.125, backingH - 0.025, 0.008),
        slateMat
      );
      slateLip.position.set(0, backingCenterY, facingSign * 0.018);
      slateLip.userData.noOutline = true;
      slateLip.userData.noToonConvert = true;
      pivot.add(slateLip);

      g.add(pivot);
    };

    buildEaselPanel(1);
    buildEaselPanel(-1);

    // Brass top hinge bar & end caps bridging the two panels cleanly
    const hingeBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, panelW + 0.04, 10),
      new THREE.MeshStandardMaterial({
        color: brassHex,
        emissive: 0x7a5418,
        emissiveIntensity: 0.25,
      })
    );
    hingeBar.rotation.z = Math.PI / 2;
    hingeBar.position.set(0, hingeY + 0.006, 0);
    g.add(hingeBar);

    for (const hx of [-(panelW * 0.5 - 0.032), panelW * 0.5 - 0.032]) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.048, 0.092),
        new THREE.MeshStandardMaterial({ color: brassHex })
      );
      cap.position.set(hx, hingeY - 0.008, 0);
      g.add(cap);
    }

    // Bottom horizontal crossbars connecting front & back legs cleanly at y=0.22
    const braceY = 0.22;
    const braceSpanZ = 2 * (hingeZOffset + (hingeY - braceY) * Math.tan(tilt)) - 0.02;
    for (const bx of [-(panelW * 0.5 - 0.032), panelW * 0.5 - 0.032]) {
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.028, braceSpanZ),
        new THREE.MeshStandardMaterial({ color: brassHex })
      );
      brace.position.set(bx, braceY, 0);
      g.add(brace);
    }
  } else if (decorId === 'string_lights') {
    // Draped wire + 5 glowing amber café bulbs (pivot at top Y=0)
    add(new THREE.BoxGeometry(1.1, 0.03, 0.03), 0x4b3629, [0, -0.02, 0]);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.24;
      const drop = 0.12 + (1 - Math.abs(i) / 2.2) * 0.16;
      add(new THREE.CylinderGeometry(0.01, 0.01, drop, 6), 0x4b3629, [x, -drop * 0.5, 0]);
      add(new THREE.CylinderGeometry(0.032, 0.024, 0.045, 8), 0xd4a34f, [x, -drop, 0]);
      add(new THREE.SphereGeometry(0.075, 10, 8), 0xffe9a3, [x, -drop - 0.07, 0], undefined, 0xffc64f, 0.95);
    }
  } else if (decorId === 'hanging_fern') {
    // Woven basket + trailing lush emerald fern fronds (pivot at top Y=0)
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), 0x7c5a3d, [0, -0.13, 0]);
    add(new THREE.CylinderGeometry(0.18, 0.12, 0.18, 12), 0xc49563, [0, -0.35, 0]);
    add(new THREE.SphereGeometry(0.16, 10, 8), 0x4c8a56, [0, -0.28, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(
        new THREE.CapsuleGeometry(0.055, 0.28, 5, 8),
        i % 2 === 0 ? 0x5da165 : 0x74b878,
        [Math.cos(a) * 0.18, -0.44, Math.sin(a) * 0.18],
        [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55]
      );
    }
  } else if (decorId === 'sky_lantern') {
    // Rounded golden paper lantern with tassel (pivot at top Y=0)
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 6), 0x5c3e2c, [0, -0.11, 0]);
    add(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 10), 0x5c3e2c, [0, -0.23, 0]);
    const body = add(new THREE.SphereGeometry(0.24, 14, 12), 0xffdda1, [0, -0.48, 0], undefined, 0xffb347, 0.85);
    body.scale.set(1.0, 1.15, 1.0);
    add(new THREE.CylinderGeometry(0.12, 0.1, 0.05, 10), 0x5c3e2c, [0, -0.74, 0]);
    add(new THREE.ConeGeometry(0.05, 0.18, 8), 0xd96b52, [0, -0.86, 0], [Math.PI, 0, 0]);
  } else if (decorId === 'wisteria_garland') {
    // Cascading lilac blossom clusters along twine (pivot at top Y=0)
    add(new THREE.BoxGeometry(1.05, 0.04, 0.08), 0x5d8254, [0, -0.02, 0]);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.22;
      const len = i % 2 === 0 ? 0.55 : 0.38;
      const steps = i % 2 === 0 ? 4 : 3;
      for (let s = 0; s < steps; s++) {
        const y = -0.11 - s * (len / steps);
        const r = 0.085 - s * 0.014;
        add(
          new THREE.SphereGeometry(r, 9, 8),
          s % 2 === 0 ? 0xb591d9 : 0xd3b8ee,
          [x + Math.sin(s * 2 + i) * 0.025, y, Math.cos(s * 1.5) * 0.025]
        );
      }
    }
  } else if (decorId === 'matcha_set') {
    // Wooden tray + speckled matcha bowl + bamboo whisk (Y=0 grounded)
    add(new THREE.BoxGeometry(0.42, 0.035, 0.32), 0x9c6e4b, [0, 0.0175, 0]);
    add(new THREE.CylinderGeometry(0.11, 0.075, 0.12, 12), 0xf0e8d8, [-0.07, 0.095, 0]);
    add(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 12), 0x6ea85b, [-0.07, 0.145, 0]);
    add(new THREE.CylinderGeometry(0.038, 0.022, 0.13, 8), 0xdfb97a, [0.11, 0.1, 0.02]);
  } else if (decorId === 'candle_trio') {
    // Brass plate + 3 stepped honey beeswax candles with warm flames (Y=0 grounded)
    add(new THREE.CylinderGeometry(0.18, 0.17, 0.03, 14), 0xd4a34f, [0, 0.015, 0]);
    const candles: [number, number, number][] = [
      [-0.06, 0.22, -0.02],
      [0.07, 0.15, 0.04],
      [-0.01, 0.11, 0.08],
    ];
    for (const [cx, h, cz] of candles) {
      add(new THREE.CylinderGeometry(0.04, 0.044, h, 10), 0xf6de9f, [cx, 0.03 + h * 0.5, cz]);
      add(new THREE.SphereGeometry(0.028, 8, 6), 0xffefc0, [cx, 0.055 + h, cz], undefined, 0xffae33, 1.1);
    }
  } else if (decorId === 'koi_fountain') {
    // Octagonal stone basin, rippling aqua water, center spout, lotus petals & tiny koi (Y=0 grounded)
    add(new THREE.CylinderGeometry(0.72, 0.78, 0.28, 8), 0xcbc2b4, [0, 0.14, 0]);
    add(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 8), 0x6cb8c4, [0, 0.26, 0]);
    add(new THREE.CylinderGeometry(0.11, 0.16, 0.52, 8), 0xb8afa0, [0, 0.42, 0]);
    add(new THREE.SphereGeometry(0.12, 10, 8), 0xd9f2f7, [0, 0.72, 0], undefined, 0xa8e6f0, 0.4);
    add(new THREE.CapsuleGeometry(0.04, 0.12, 4, 8), 0xe87b48, [0.32, 0.31, 0.12], [Math.PI / 2, 0, 0.6]);
    add(new THREE.CapsuleGeometry(0.035, 0.1, 4, 8), 0xfbf6ec, [-0.28, 0.31, -0.18], [Math.PI / 2, 0, -0.9]);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 10), 0x6fa86d, [-0.22, 0.305, 0.28]);
    add(new THREE.SphereGeometry(0.05, 8, 6), 0xf2a7ba, [-0.22, 0.33, 0.28]);
  } else if (decorId === 'cafe_bench') {
    // Slatted cedar bench with cream cushion & dark timber legs (Y=0 grounded)
    for (const lx of [-0.52, 0.52]) {
      for (const lz of [-0.22, 0.22]) {
        add(new THREE.BoxGeometry(0.08, 0.4, 0.08), 0x6b4730, [lx, 0.2, lz]);
      }
      add(new THREE.BoxGeometry(0.08, 0.45, 0.08), 0x6b4730, [lx, 0.62, -0.22]);
    }
    add(new THREE.BoxGeometry(1.24, 0.07, 0.54), 0xa8754b, [0, 0.4, 0]);
    add(new THREE.BoxGeometry(1.12, 0.08, 0.44), 0xfbf3df, [0, 0.47, 0.02]);
    add(new THREE.BoxGeometry(1.24, 0.28, 0.06), 0xa8754b, [0, 0.72, -0.22]);
  } else if (decorId === 'bonsai_pine') {
    // Glazed river-stone pot + sculpted curving trunk + 3 pine cloud pads (Y=0 grounded)
    add(new THREE.CylinderGeometry(0.28, 0.22, 0.22, 10), 0x5c7378, [0, 0.11, 0]);
    add(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 10), 0x5c4332, [0, 0.21, 0]);
    add(new THREE.CylinderGeometry(0.055, 0.085, 0.42, 8), 0x7d573d, [-0.04, 0.4, 0], [0, 0, -0.22]);
    add(new THREE.CylinderGeometry(0.04, 0.055, 0.34, 8), 0x7d573d, [0.06, 0.65, 0], [0, 0, 0.38]);
    const p1 = add(new THREE.SphereGeometry(0.2, 10, 8), 0x4e8554, [-0.16, 0.62, 0.04]);
    p1.scale.set(1.25, 0.55, 1.0);
    const p2 = add(new THREE.SphereGeometry(0.22, 10, 8), 0x5e9c63, [0.16, 0.78, -0.04]);
    p2.scale.set(1.3, 0.52, 1.0);
    const p3 = add(new THREE.SphereGeometry(0.18, 10, 8), 0x467a4c, [0.02, 0.96, 0.02]);
    p3.scale.set(1.2, 0.55, 1.0);
  } else if (decorId === 'moon_pergola') {
    // Graceful latticed arbor with glowing crescent moon crest (Y=0 grounded)
    for (const px of [-0.72, 0.72]) {
      for (const pz of [-0.42, 0.42]) {
        add(new THREE.BoxGeometry(0.11, 2.05, 0.11), 0x7d5840, [px, 1.025, pz]);
      }
      add(new THREE.BoxGeometry(0.12, 0.12, 1.02), 0x6b4730, [px, 2.06, 0]);
    }
    for (let i = -2; i <= 2; i++) {
      add(new THREE.BoxGeometry(1.78, 0.08, 0.09), 0x9c6e4b, [0, 2.15, i * 0.2]);
    }
    add(new THREE.TorusGeometry(0.32, 0.06, 8, 16, Math.PI * 1.45), 0xf6d87d, [0, 2.52, 0], [0, 0, Math.PI * 0.35], 0xf2c14e, 0.7);
  }

  applyThickToonOutline(g, toonMap, { thickness });
  return g;
}

function loadDecorAsset(
  item: DecorCatalogItem,
  toonMap: THREE.Texture,
  thickness: number
): Promise<THREE.Group> {
  if (NEW_PROCEDURAL_DECOR_IDS.has(item.id)) {
    return Promise.resolve(createNewDecorProceduralMesh(item.id, toonMap, thickness));
  }
  return loadStyledGlb(item.modelFile, toonMap, { thickness });
}

const HOTEL_STATUS_LIGHT_HEX: Record<HotelRoomStatusLight, number> = {
  green: 0x4caf6e,
  yellow: 0xf6c453,
  red: 0xd9534f,
};

export const VISITOR_COLOR_HEX: Record<VisitorId, number> = {
  hedgehog: 0xb68a64,
  fox: 0xd97448,
  rabbit: 0xf4ead8,
  bear: 0x855a3c,
  capybara: 0xb88c63,
  calico_cat: 0xedd9c0,
  shiba: 0xd99b4a,
  tarsier: 0x8e7c6a,
};

const DRINK_BASE_COLOR_HEX: Record<string, number> = {
  chamomile: 0xf4c85b,
  lavender: 0x9b82c4,
  mint: 0x62b07d,
  hibiscus: 0xc95a6f,
  matcha: 0x6ea85b,
  rosemary: 0x7b9e6c,
  cocoa: 0x6e4736,
  ginger: 0xd99b43,
};

const HOTEL_STAFF_MODEL_FILE: Record<string, string> = {
  receptionist: 'visitor_rabbit.glb',
  maid: 'visitor_calico_cat.glb',
  engineer: 'visitor_shiba.glb',
  housekeeper: 'visitor_calico_cat.glb',
  bellhop: 'visitor_shiba.glb',
  concierge: 'visitor_rabbit.glb',
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Evaluates a smooth quadratic Bezier path from `start` -> `waypoint` -> `end`
 * at parameter `u` in [0, 1], writing position to `outPos` and facing yaw to return value.
 */
function sampleWalkPath(
  start: THREE.Vector3,
  waypoint: THREE.Vector3,
  end: THREE.Vector3,
  u: number,
  outPos: THREE.Vector3
): number {
  const t = clamp01(u);
  const inv = 1 - t;
  const x = inv * inv * start.x + 2 * inv * t * waypoint.x + t * t * end.x;
  const z = inv * inv * start.z + 2 * inv * t * waypoint.z + t * t * end.z;
  outPos.set(x, 0, z);

  // Derivative of quadratic Bezier for smooth facing direction
  const dx = 2 * inv * (waypoint.x - start.x) + 2 * t * (end.x - waypoint.x);
  const dz = 2 * inv * (waypoint.z - start.z) + 2 * t * (end.z - waypoint.z);
  return Math.atan2(dx, dz);
}

const VISITOR_SEAT_LAYOUT: Record<
  '-1' | '0' | '1' | '2',
  {
    pos: [number, number, number];
    rotY: number;
    cupPos: [number, number, number];
  }
> = {
  // Table 0: Outdoor West Patio [-3.5, 0, 1.8]
  '0': {
    pos: [-2.65, 0, 1.9],
    rotY: -1.45,
    cupPos: [-3.25, 0.78, 1.82],
  },
  // Table 1: Indoor Hotel Lobby Lounge [2.4, 0, -2.5]
  '1': {
    pos: [1.55, 0, -2.42],
    rotY: 1.45,
    cupPos: [2.15, 0.78, -2.48],
  },
  // Table 2: Outdoor East Patio [3.5, 0, 1.8]
  '2': {
    pos: [2.65, 0, 1.9],
    rotY: 1.45,
    cupPos: [3.25, 0.78, 1.82],
  },
  '-1': {
    pos: [-0.5, 0, -2.35],
    rotY: -2.85,
    cupPos: [-0.5, 1.05, -3.15],
  },
};

function createMeadowGroundTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Warm sunlit sage meadow base
    ctx.fillStyle = '#97BE7B';
    ctx.fillRect(0, 0, size, size);

    // Soft painterly sunlit clearing in center
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.52,
      size * 0.08,
      size * 0.5,
      size * 0.52,
      size * 0.48
    );
    grad.addColorStop(0, '#BDD494');
    grad.addColorStop(0.55, '#9DC280');
    grad.addColorStop(1, '#7BA364');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle meadow grass strokes & clover flecks
    const palette = ['#88B06E', '#B1CC87', '#759B5E', '#D9DF9E'];
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 2 + rand() * 5;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.globalAlpha = 0.28 + rand() * 0.25;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.4, r * 0.7, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,245,210,0.75)');
    grad.addColorStop(1, 'rgba(255,245,210,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createRoomFloorTexture(roomType: HotelRoomType): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (roomType === 'rest_room') {
      // Warm honey parquet planks
      ctx.fillStyle = '#D9B182';
      ctx.fillRect(0, 0, size, size);
      const plankH = 32;
      for (let y = 0; y < size; y += plankH) {
        const row = y / plankH;
        const offset = (row % 2) * 48;
        for (let x = -48; x < size + 48; x += 96) {
          ctx.fillStyle = (row + Math.floor((x + 48) / 96)) % 2 === 0 ? '#DFB98A' : '#CFA270';
          ctx.fillRect(x + offset, y, 94, plankH - 2);
          ctx.strokeStyle = '#9D7347';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + offset, y, 94, plankH - 2);
        }
      }
      // Subtle warm woven border rug
      ctx.fillStyle = 'rgba(230, 190, 152, 0.55)';
      ctx.fillRect(28, 36, size - 56, size - 72);
    } else if (roomType === 'study_lounge') {
      // Sage checkered wood-tile
      const tile = 32;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#DCE7D2' : '#BDD0B1';
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = 'rgba(92, 118, 82, 0.3)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, tile, tile);
        }
      }
      ctx.strokeStyle = '#8AA17E';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, size - 10, size - 10);
    } else if (roomType === 'breathing_spa') {
      // Aqua-cream bath tile mosaic
      const tile = 32;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#DDF2F2' : '#B7DFE0';
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = '#7FB4B8';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2);
        }
      }
    } else if (roomType === 'tea_lounge') {
      // Warm tea-house terracotta & cream tile + wood border
      ctx.fillStyle = '#F2E0C4';
      ctx.fillRect(0, 0, size, size);
      const tile = 42;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#F5E6CE' : '#DFB995';
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = '#B58963';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y, tile, tile);
        }
      }
      ctx.strokeStyle = '#8C5F3C';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, size - 12, size - 12);
    } else if (roomType === 'starlight_suite') {
      // Dark walnut parquet + midnight-cream starlight rug
      ctx.fillStyle = '#5F4332';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 28) {
        ctx.fillStyle = (y / 28) % 2 === 0 ? '#6A4C3A' : '#563C2C';
        ctx.fillRect(0, y, size, 26);
      }
      // Midnight rug
      ctx.fillStyle = '#2B3561';
      ctx.fillRect(28, 34, size - 56, size - 68);
      ctx.strokeStyle = '#F6C453';
      ctx.lineWidth = 5;
      ctx.strokeRect(36, 42, size - 72, size - 84);
      // Cream stars
      ctx.fillStyle = '#FFF5D2';
      for (let i = 0; i < 10; i++) {
        const sx = 54 + ((i * 53) % (size - 108));
        const sy = 58 + ((i * 37) % (size - 116));
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (roomType === 'deluxe_room') {
      ctx.fillStyle = '#D9B99B';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 24) {
        ctx.fillStyle = (y / 24) % 2 === 0 ? '#DFC1A3' : '#CFAF8F';
        ctx.fillRect(0, y, size, 22);
      }
      ctx.fillStyle = '#A8626B';
      ctx.fillRect(32, 42, size - 64, size - 84);
      ctx.strokeStyle = '#F4D58D';
      ctx.lineWidth = 6;
      ctx.strokeRect(40, 50, size - 80, size - 100);
    } else if (roomType === 'laundry_room') {
      const tile = 32;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#EEF7F8' : '#CFE6EA';
          ctx.fillRect(x, y, tile, tile);
        }
      }
    } else if (roomType === 'linen_closet') {
      ctx.fillStyle = '#E8D9C2';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 28) {
        ctx.fillStyle = (y / 28) % 2 === 0 ? '#EBDCC5' : '#DBC9AF';
        ctx.fillRect(0, y, size, 26);
      }
    } else if (roomType === 'ramen_nook') {
      ctx.fillStyle = '#C79B6E';
      ctx.fillRect(0, 0, size, size);
      const tile = 36;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#D6AD80' : '#B88759';
          ctx.fillRect(x, y, tile, tile);
        }
      }
      ctx.fillStyle = '#8F3E33';
      ctx.fillRect(0, 0, size, 16);
      ctx.fillRect(0, size - 16, size, 16);
    } else if (roomType === 'herbal_sauna') {
      ctx.fillStyle = '#B87C4C';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 18) {
        ctx.fillStyle = (y / 18) % 2 === 0 ? '#C48858' : '#A86E40';
        ctx.fillRect(0, y, size, 16);
      }
    } else if (roomType === 'music_lounge') {
      ctx.fillStyle = '#6B526E';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#4B3A4E';
      ctx.fillRect(26, 26, size - 52, size - 52);
      ctx.strokeStyle = '#EAB86C';
      ctx.lineWidth = 4;
      ctx.strokeRect(32, 32, size - 64, size - 64);
    } else if (roomType === 'observatory') {
      ctx.fillStyle = '#242D4C';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#C9A24E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, size * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFF3C4';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(size * 0.5 + Math.cos(a) * 56, size * 0.5 + Math.sin(a) * 56, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#EBD9BE';
      ctx.fillRect(0, 0, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGridCellTexture(blocked: boolean): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    if (blocked) {
      ctx.fillStyle = 'rgba(217, 107, 82, 0.24)';
      ctx.fillRect(4, 4, size - 8, size - 8);
      ctx.strokeStyle = 'rgba(180, 96, 78, 0.55)';
      ctx.lineWidth = 6;
      for (let d = -size; d < size * 2; d += 26) {
        ctx.beginPath();
        ctx.moveTo(d, 0);
        ctx.lineTo(d + size, size);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(180, 96, 78, 0.65)';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, size - 8, size - 8);
    } else {
      ctx.fillStyle = 'rgba(111, 176, 123, 0.14)';
      ctx.fillRect(4, 4, size - 8, size - 8);
      ctx.strokeStyle = 'rgba(106, 156, 120, 0.68)';
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, size - 8, size - 8);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function tagInteractiveRecursive(
  root: THREE.Object3D,
  key: string,
  value: unknown
): void {
  root.userData[key] = value;
  root.traverse((child) => {
    if (!child.userData.isOutlineMesh) {
      child.userData[key] = value;
    }
  });
}

export class CourtyardSceneController {
  public readonly scene: THREE.Scene;
  public readonly toonMap: THREE.DataTexture;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  // Lighting
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly porchLight: THREE.PointLight;
  private readonly breathingLanternLight: THREE.PointLight;
  private readonly parolLight: THREE.PointLight;
  private readonly bedtimeSkyColor = new THREE.Color(0x141730);
  private readonly bedtimeSunColor = new THREE.Color(0x6b82c4);
  private readonly bedtimeHemiSky = new THREE.Color(0x3a4880);
  private readonly bedtimeHemiGround = new THREE.Color(0x161426);
  private readonly warmSunCore = new THREE.Color(0xfff5cc);
  private cycleHour = getInitialCycleHour();
  private dayCycleMode: DayCycleMode = 'auto';
  private cycleDurationSec = DEFAULT_DAY_CYCLE_DURATION_SEC;
  private onCycleHourChange: ((hour: number) => void) | null = null;
  private lastReportedCycleAt = -999;
  private lastReportedPhase = '';
  private bedtimeLocked = false;
  private bedtimeLerp = 0;
  private readonly hotelRoomLights: THREE.PointLight[] = [];
  private readonly sunGroup = new THREE.Group();
  private readonly sunDiscMesh: THREE.Mesh;
  private readonly sunDiscMat: THREE.MeshBasicMaterial;
  private readonly sunHaloSprite: THREE.Sprite;
  private readonly sunHaloMat: THREE.SpriteMaterial;
  private readonly moonGroup = new THREE.Group();
  private readonly moonDiscMesh: THREE.Mesh;
  private readonly moonDiscMat: THREE.MeshBasicMaterial;
  private readonly moonGlowSprite: THREE.Sprite;
  private readonly moonGlowMat: THREE.SpriteMaterial;
  private readonly tempSkyColor = new THREE.Color();
  private readonly tempWalkPos = new THREE.Vector3();
  private readonly tempSeatPos = new THREE.Vector3();
  private readonly tempWaypoint = new THREE.Vector3();

  // Groups
  private readonly worldGroup = new THREE.Group();
  private readonly owlContainer = new THREE.Group();
  private readonly decorRoot = new THREE.Group();
  private readonly buildMarkersRoot = new THREE.Group();
  private readonly visitorsRoot = new THREE.Group();
  private readonly hotelTowerRoot = new THREE.Group();
  private readonly hotelRoomsRoot = new THREE.Group();
  private readonly hotelStructureRoot = new THREE.Group();
  private readonly hotelCharactersRoot = new THREE.Group();
  private readonly stationRings = new Map<StationId, THREE.Mesh>();
  private readonly gridOverlayRoot = new THREE.Group();
  private readonly gridHoverGroup = new THREE.Group();
  private readonly gridGhostContainer = new THREE.Group();
  private readonly placedGridDecorRoot = new THREE.Group();

  // Carrying-cup delivery visual
  private carryingCupMesh: THREE.Group | null = null;
  private carryingTargetGuestId: string | null = null;
  private readonly carryingTargetRing: THREE.Mesh;

  // Brew station beacon glow (active whenever any café guest is in seated_ordered)
  private brewBeaconLight: THREE.PointLight | null = null;
  private brewBeaconRing: THREE.Mesh | null = null;
  private brewBeaconActive = false;
  private activeShiftMode = false;
  private playerNearBrewBar = false;
  private lecternSlotsKey = '';

  // Hotel tower dynamic state
  private lastHotelState: HotelState | null = null;
  private hotelStructureKey = '';
  private lobbyStructureKey = '';
  private plotStructureKey = '';
  private isTowerFocusActive = false;
  private borderlineGroup: THREE.Group | null = null;
  private currentSlotsPerFloor = 4;
  private currentPlotTier = 0;
  private currentColorTheme: HotelColorTheme = { ...DEFAULT_HOTEL_COLOR_THEME };
  private currentElevatorMaxFloor = 2;
  private grandLobbyGroup: THREE.Group | null = null;
  private perimeterFenceGroup: THREE.Group | null = null;
  private herbGardenGroup: THREE.Group | null = null;
  private apothecaryGroup: THREE.Group | null = null;
  private apothecaryBeaconLight: THREE.PointLight | null = null;
  private apothecaryBeaconMat: THREE.MeshStandardMaterial | null = null;
  private apothecaryNeedsCheckIn = false;
  private apothecaryHasUrgentAlert = false;
  private breathingLanternGroup: THREE.Group | null = null;
  private journalTableGroup: THREE.Group | null = null;
  private catCartGroup: THREE.Group | null = null;
  private checkInLecternGroup: THREE.Group | null = null;
  private outdoorTrashGroup: THREE.Group | null = null;
  private readonly cafeTablesRoot = new THREE.Group();
  private readonly cafeTableGroups: THREE.Group[] = [];
  private readonly rocks: { group: THREE.Group; basePos: [number, number, number] }[] = [];
  private readonly roomSignatures = new Map<string, string>();
  private readonly roomGroups = new Map<string, THREE.Group>();
  private readonly roomFloorTextures = new Map<HotelRoomType, THREE.CanvasTexture>();
  private readonly fluffPillows = new Map<string, THREE.Object3D>();
  private readonly spaSteamGroups: THREE.Group[] = [];
  private readonly laundryDrums: THREE.Object3D[] = [];
  private readonly turntableDiscs: THREE.Object3D[] = [];
  private readonly floorLitterRoot = new THREE.Group();
  private readonly floorLitterMeshes = new Map<string, THREE.Group>();
  private readonly hotelBuildHoverMesh: THREE.Group;
  private readonly hotelBuildHoverFillMat: THREE.MeshBasicMaterial;
  private readonly hotelBuildHoverEdgeMat: THREE.LineBasicMaterial;
  private hotelBuildGhostGroup: THREE.Group | null = null;
  private hotelBuildGhostTypeKey: BuildableHotelRoomType | null = null;
  private readonly hotelPlacementFramesRoot = new THREE.Group();
  private hotelPlacementActive = false;
  private hotelPlacementFramesKey = '';
  private elevatorFloorSprite: THREE.Sprite | null = null;
  private elevatorFloorLabelText = '';
  private readonly elevatorFloorDoors = new Map<
    number,
    {
      leftDoor: THREE.Mesh;
      rightDoor: THREE.Mesh;
      closedLeftZ: number;
      closedRightZ: number;
      open01: number;
    }
  >();
  private readonly socialBubbleSprites = new Map<string, { sprite: THREE.Sprite; text: string }>();
  private elevatorCarGroup: THREE.Group | null = null;
  private elevatorTargetY = 0;
  private readonly hotelGuestMeshes = new Map<string, THREE.Group>();
  private readonly loadingHotelGuestIds = new Set<string>();
  private readonly hotelStaffMeshes = new Map<string, THREE.Group>();
  private readonly loadingHotelStaffIds = new Set<string>();

  // Overcooked! Floor 1 Kitchen visuals
  private readonly kitchenKettles: {
    group: THREE.Group;
    bodyMat: THREE.MeshStandardMaterial;
    ringBg: THREE.Mesh;
    ringFill: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    steamGroup: THREE.Group;
    lastStatus: string;
    lastProgress: number;
  }[] = [];
  private readonly kitchenStationLabels: THREE.Sprite[] = [];
  private readonly kitchenPrepMount = new THREE.Group();
  private kitchenPrepKey = '';
  private readonly kitchenSinkMugs: THREE.Group[] = [];
  private readonly kitchenSinkFoam: THREE.Mesh[] = [];
  private kitchenHeldMesh: THREE.Group | null = null;
  private kitchenHeldKey = '';
  private readonly dirtyTableGroups = new Map<number, THREE.Group>();
  private readonly dirtyTablesRoot = new THREE.Group();

  // Permanent 0.8m terrace grid build state
  private readonly gridCellMeshes = new Map<string, THREE.Mesh>();
  private readonly gridOpenTex: THREE.CanvasTexture;
  private readonly gridBlockedTex: THREE.CanvasTexture;
  private readonly gridOpenMat: THREE.MeshBasicMaterial;
  private readonly gridBlockedMat: THREE.MeshBasicMaterial;
  private readonly gridHoverTiles: THREE.Mesh[] = [];
  private readonly gridHoverValidMat: THREE.MeshBasicMaterial;
  private readonly gridHoverBlockedMat: THREE.MeshBasicMaterial;
  private readonly gridPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly gridHoverHit = new THREE.Vector3();
  private buildRotation: GridRotation = 0;
  private buildRotationDeg = 0;
  private lastHoveredCoord: GridCoord | null = null;
  private currentPlacedGridDecor: readonly PlacedGridDecor[] = [];
  private readonly mountedGridDecor = new Map<
    string,
    {
      decorId: DecorItemId;
      col: number;
      row: number;
      rotation: GridRotation;
      rotationDeg: number;
      group: THREE.Group;
      hangingPivot?: THREE.Object3D;
      swayPhase: number;
    }
  >();
  private gridDecorSyncToken = 0;
  private ghostDecorId: DecorItemId | null = null;
  private ghostMesh: THREE.Group | null = null;
  private ghostLoadToken = 0;
  private lastGhostValid = true;
  private lastHoverKey = '';

  // Animated environment elements
  private readonly trees: { group: THREE.Group; basePos: [number, number, number]; phase: number }[] = [];
  private readonly herbPlots: THREE.Group[] = [];
  private targetBloomStage = 0;

  // Particles
  private readonly steamPoints: THREE.Points;
  private readonly steamBasePositions: Float32Array;
  private readonly fireflyPoints: THREE.Points;
  private readonly fireflyBasePositions: Float32Array;
  private readonly starPoints: THREE.Points;
  private readonly particleTex: THREE.CanvasTexture;

  // Dynamic state
  private currentPlacedDecor: Partial<Record<AnchorSlotId, DecorItemId>> = {};
  private readonly mountedDecor = new Map<AnchorSlotId, MountedDecorRecord>();
  private decorSyncToken = 0;
  private readonly buildMarkers = new Map<AnchorSlotId, BuildMarkerRecord>();
  private isBuildMode = false;
  private selectedBuildDecorId: DecorItemId | null = null;

  private readonly activeVisitors = new Map<string, ActiveVisitorRecord>();
  private readonly loadingVisitorIds = new Set<string>();
  private activeGuestIds = new Set<string>();
  private latestGuestSnapshots = new Map<string, ActiveGuestOrder>();
  private readonly guestIndicators = new Map<string, GuestIndicator>();
  private readonly desiredGuestIndicators = new Map<string, IndicatorState>();
  private readonly interactPrompt: { sprite: THREE.Sprite; dispose: () => void };
  private interactPromptBasePos: THREE.Vector3 | null = null;
  private readonly stationIndicator: GuestIndicator;
  private stationIndicatorActive = false;

  private disposed = false;

  constructor() {
    const initialSample = sampleDayNightLighting(this.cycleHour);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialSample.skyHex);
    this.scene.fog = new THREE.FogExp2(
      initialSample.skyHex,
      initialSample.fogDensity
    );

    this.toonMap = createWarmToonGradientMap();
    this.particleTex = createSoftParticleTexture();

    // Lighting setup (seeded directly from dayNightCycle)
    this.hemiLight = new THREE.HemisphereLight(
      initialSample.hemiSkyHex,
      initialSample.hemiGroundHex,
      initialSample.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      initialSample.sunColorHex,
      initialSample.sunIntensity
    );
    this.sunLight.position.set(
      initialSample.celestialPos.x,
      initialSample.celestialPos.y,
      initialSample.celestialPos.z
    );
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 40;
    this.sunLight.shadow.camera.left = -13;
    this.sunLight.shadow.camera.right = 13;
    this.sunLight.shadow.camera.top = 13;
    this.sunLight.shadow.camera.bottom = -13;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(
      initialSample.fillColorHex,
      initialSample.fillIntensity
    );
    this.fillLight.position.set(-9, 8, -6);
    this.scene.add(this.fillLight);

    // Cozy visible 3D Sun disc + soft halo & Moon disc + soft glow
    this.sunGroup.name = 'dayNightSun';
    this.sunGroup.userData.noOutline = true;
    this.sunGroup.userData.noToonConvert = true;
    this.sunDiscMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: initialSample.sunDiscPos.opacity,
      fog: false,
      depthWrite: false,
    });
    this.sunDiscMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 20, 16),
      this.sunDiscMat
    );
    this.sunDiscMesh.userData.noOutline = true;
    this.sunDiscMesh.userData.noToonConvert = true;
    this.sunHaloMat = new THREE.SpriteMaterial({
      map: this.particleTex,
      color: initialSample.sunColorHex,
      transparent: true,
      opacity: initialSample.sunDiscPos.opacity * 0.72,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sunHaloSprite = new THREE.Sprite(this.sunHaloMat);
    this.sunHaloSprite.scale.set(6.5, 6.5, 1);
    this.sunHaloSprite.userData.noOutline = true;
    this.sunHaloSprite.userData.noToonConvert = true;
    this.sunGroup.add(this.sunHaloSprite);
    this.sunGroup.add(this.sunDiscMesh);
    this.sunGroup.position.set(
      initialSample.sunDiscPos.x,
      initialSample.sunDiscPos.y,
      initialSample.sunDiscPos.z
    );
    this.sunGroup.visible =
      initialSample.sunDiscPos.visible && initialSample.sunDiscPos.opacity > 0.01;
    this.scene.add(this.sunGroup);

    this.moonGroup.name = 'dayNightMoon';
    this.moonGroup.userData.noOutline = true;
    this.moonGroup.userData.noToonConvert = true;
    this.moonDiscMat = new THREE.MeshBasicMaterial({
      color: 0xeef3ff,
      transparent: true,
      opacity: initialSample.moonDiscPos.opacity,
      fog: false,
      depthWrite: false,
    });
    this.moonDiscMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 20, 16),
      this.moonDiscMat
    );
    this.moonDiscMesh.userData.noOutline = true;
    this.moonDiscMesh.userData.noToonConvert = true;
    this.moonGlowMat = new THREE.SpriteMaterial({
      map: this.particleTex,
      color: 0xaec4ff,
      transparent: true,
      opacity: initialSample.moonDiscPos.opacity * 0.55,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.moonGlowSprite = new THREE.Sprite(this.moonGlowMat);
    this.moonGlowSprite.scale.set(4.6, 4.6, 1);
    this.moonGlowSprite.userData.noOutline = true;
    this.moonGlowSprite.userData.noToonConvert = true;
    this.moonGroup.add(this.moonGlowSprite);
    this.moonGroup.add(this.moonDiscMesh);
    this.moonGroup.position.set(
      initialSample.moonDiscPos.x,
      initialSample.moonDiscPos.y,
      initialSample.moonDiscPos.z
    );
    this.moonGroup.visible =
      initialSample.moonDiscPos.visible &&
      initialSample.moonDiscPos.opacity > 0.01;
    this.scene.add(this.moonGroup);

    this.porchLight = new THREE.PointLight(0xffc970, 0.9, 12, 1.5);
    this.porchLight.position.set(-0.5, 2.35, -2.5);
    this.scene.add(this.porchLight);

    this.breathingLanternLight = new THREE.PointLight(0xffd27d, 1.1, 7, 1.6);
    this.breathingLanternLight.position.set(-5.8, 1.6, 4.1);
    this.scene.add(this.breathingLanternLight);

    this.parolLight = new THREE.PointLight(0xffcb57, 0, 9, 1.5);
    this.parolLight.position.set(-1.8, 2.3, -2.05);
    this.scene.add(this.parolLight);

    this.scene.add(this.worldGroup);
    this.worldGroup.add(this.decorRoot);
    this.worldGroup.add(this.placedGridDecorRoot);
    this.worldGroup.add(this.gridOverlayRoot);
    this.worldGroup.add(this.gridHoverGroup);
    this.worldGroup.add(this.gridGhostContainer);
    this.buildMarkersRoot.visible = false;
    this.worldGroup.add(this.buildMarkersRoot);
    this.worldGroup.add(this.visitorsRoot);
    this.worldGroup.add(this.hotelTowerRoot);
    this.hotelTowerRoot.add(this.hotelStructureRoot);
    this.hotelTowerRoot.add(this.hotelRoomsRoot);
    this.hotelTowerRoot.add(this.hotelCharactersRoot);

    this.gridOpenTex = createGridCellTexture(false);
    this.gridBlockedTex = createGridCellTexture(true);
    this.gridOpenMat = new THREE.MeshBasicMaterial({
      map: this.gridOpenTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.gridBlockedMat = new THREE.MeshBasicMaterial({
      map: this.gridBlockedTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.gridHoverValidMat = new THREE.MeshBasicMaterial({
      color: 0x4caf6e,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.gridHoverBlockedMat = new THREE.MeshBasicMaterial({
      color: 0xd96b52,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.gridOverlayRoot.visible = false;
    this.gridHoverGroup.visible = false;
    this.gridGhostContainer.visible = false;

    // Golden pulsing target ring shown beneath the target guest's table when carrying a cup
    const targetRingGeo = new THREE.RingGeometry(0.75, 0.98, 32);
    const targetRingMat = new THREE.MeshBasicMaterial({
      color: 0xf6c453,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.carryingTargetRing = new THREE.Mesh(targetRingGeo, targetRingMat);
    this.carryingTargetRing.rotation.x = -Math.PI / 2;
    this.carryingTargetRing.position.set(0, 0.05, 0);
    this.carryingTargetRing.visible = false;
    this.carryingTargetRing.userData.noOutline = true;
    this.carryingTargetRing.userData.noToonConvert = true;
    this.worldGroup.add(this.carryingTargetRing);

    // Build Hotel Build Mode Ghost Preview box
    this.hotelBuildHoverFillMat = new THREE.MeshBasicMaterial({
      color: 0x4caf6e,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.hotelBuildHoverEdgeMat = new THREE.LineBasicMaterial({
      color: 0x4caf6e,
      transparent: true,
      opacity: 0.9,
    });
    this.hotelBuildHoverMesh = new THREE.Group();
    const hoverBoxGeo = new THREE.BoxGeometry(
      HOTEL_ROOM_WIDTH - 0.14,
      HOTEL_FLOOR_HEIGHT - 0.22,
      HOTEL_ROOM_DEPTH - 0.2
    );
    const hoverFill = new THREE.Mesh(hoverBoxGeo, this.hotelBuildHoverFillMat);
    hoverFill.position.set(0, HOTEL_FLOOR_HEIGHT * 0.5, 0);
    hoverFill.userData.noOutline = true;
    hoverFill.userData.noToonConvert = true;
    this.hotelBuildHoverMesh.add(hoverFill);
    const hoverEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(hoverBoxGeo),
      this.hotelBuildHoverEdgeMat
    );
    hoverEdges.position.set(0, HOTEL_FLOOR_HEIGHT * 0.5, 0);
    hoverEdges.userData.noOutline = true;
    hoverEdges.userData.noToonConvert = true;
    this.hotelBuildHoverMesh.add(hoverEdges);
    this.hotelBuildHoverMesh.visible = false;

    this.owlContainer.position.set(
      INITIAL_PLAYER_STATE.x,
      0,
      INITIAL_PLAYER_STATE.z
    );
    this.worldGroup.add(this.owlContainer);

    // Build static ground, stepping stones, fence, Grand Lobby Floor 1, stations, herb garden, lantern nook, journal table
    this.hotelTowerRoot.add(this.floorLitterRoot);
    this.hotelTowerRoot.add(this.hotelBuildHoverMesh);
    this.hotelTowerRoot.add(this.hotelPlacementFramesRoot);
    this.worldGroup.add(this.cafeTablesRoot);
    this.worldGroup.add(this.dirtyTablesRoot);
    this.buildGroundAndPaths();
    this.buildPerimeterFence();
    this.buildGrandLobbyFloor1();
    this.buildHerbGarden();
    this.buildApothecaryStation();
    this.buildBreathingLanternNook();
    this.buildJournalTable();
    this.buildCheckInLectern();
    this.buildOutdoorTrashBin();
    this.syncStationProximityRings(this.currentSlotsPerFloor, this.currentPlotTier);
    this.buildAnchorMarkers();
    this.buildTerraceGridOverlay();
    this.syncCafeTables(this.currentPlotTier);
    this.plotStructureKey = `pt:${this.currentPlotTier}:s:${this.currentSlotsPerFloor}`;

    // Particles: Breathing Lantern tea steam + Pasko twilight fireflies
    const steam = this.createSteamParticles();
    this.steamPoints = steam.points;
    this.steamBasePositions = steam.basePositions;
    this.worldGroup.add(this.steamPoints);

    const fireflies = this.createFireflyParticles();
    this.fireflyPoints = fireflies.points;
    this.fireflyBasePositions = fireflies.basePositions;
    this.worldGroup.add(this.fireflyPoints);

    this.starPoints = this.createStarfieldParticles();
    this.worldGroup.add(this.starPoints);

    // Floating 3D "E" key prompt sprite & swap-in station [E] Action pill
    this.interactPrompt = createInteractKeySprite();
    this.worldGroup.add(this.interactPrompt.sprite);
    this.stationIndicator = new GuestIndicator();
    this.stationIndicator.object.visible = false;
    this.worldGroup.add(this.stationIndicator.object);

    if (import.meta.env.DEV) {
      this.runDevOverlapAudit();
    }

    // Async load hero GLB assets
    void this.loadHeroModels();
  }

  private buildGroundAndPaths(): void {
    const meadowTex = createMeadowGroundTexture();
    const groundGeo = new THREE.CircleGeometry(28, 48);
    const groundMat = new THREE.MeshToonMaterial({
      map: meadowTex,
      gradientMap: this.toonMap,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    ground.userData.noOutline = true;
    ground.userData.noToonConvert = true;
    this.worldGroup.add(ground);

    // Cozy warm stepping stones leading across the courtyard
    const stonePositions: [number, number, number][] = [
      // Central path from front to brew counter
      [0.0, -1.25, 0.44],
      [-0.25, -0.5, 0.36],
      [0.2, 0.25, 0.4],
      [-0.1, 1.05, 0.38],
      [0.15, 1.8, 0.35],
      // Left branch to herb garden
      [-1.1, -0.95, 0.34],
      [-2.1, -1.05, 0.36],
      [-3.1, -1.15, 0.35],
      // Right branch to cat cart
      [1.2, -1.05, 0.35],
      [2.25, -1.2, 0.37],
      [3.3, -1.35, 0.34],
      // Front-left to breathing lantern
      [-1.3, 1.7, 0.32],
      [-2.35, 2.35, 0.34],
      [-3.35, 2.95, 0.33],
      // Front-right to journal table
      [1.35, 1.75, 0.32],
      [2.4, 2.4, 0.34],
      [3.35, 2.95, 0.33],
    ];

    const stonesGroup = new THREE.Group();
    for (let i = 0; i < stonePositions.length; i++) {
      const [x, z, r] = stonePositions[i];
      const geo = new THREE.CylinderGeometry(r, r * 1.06, 0.05, 9);
      const color = i % 2 === 0 ? 0xe6dac5 : 0xdcccb3;
      const mat = new THREE.MeshStandardMaterial({ color });
      const stone = new THREE.Mesh(geo, mat);
      stone.position.set(x, 0.025, z);
      stone.rotation.y = i * 0.7;
      stonesGroup.add(stone);
    }
    applyThickToonOutline(stonesGroup, this.toonMap, {
      thickness: 0.018,
      castShadow: false,
      receiveShadow: true,
    });
    this.worldGroup.add(stonesGroup);
  }

  private buildPerimeterFence(
    plotTier = this.currentPlotTier,
    slotsPerFloor = this.currentSlotsPerFloor
  ): void {
    if (this.perimeterFenceGroup) {
      this.worldGroup.remove(this.perimeterFenceGroup);
      disposeObject3D(this.perimeterFenceGroup);
      this.perimeterFenceGroup = null;
    }

    const fenceGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9b7251 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xb68a64 });

    const addFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);

      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, 0.95, 8),
        woodMat
      );
      post.position.set(x1, 0.475, z1);
      fenceGroup.add(post);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), capMat);
      cap.position.set(x1, 0.97, z1);
      fenceGroup.add(cap);

      for (const railY of [0.36, 0.7]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.1, len),
          woodMat
        );
        rail.position.set((x1 + x2) / 2, railY, (z1 + z2) / 2);
        rail.rotation.y = angle;
        fenceGroup.add(rail);
      }
    };

    const metrics = computeHotelWidthMetrics(slotsPerFloor);
    const spec = getCafePlotSpec(plotTier);
    const side = getSideStationPositions(slotsPerFloor, plotTier);
    const fenceX = Math.max(
      8.4,
      spec.halfWidth + 2.1,
      Math.abs(side.herbGardenX) + 1.5,
      side.catCartX + 1.5,
      Math.abs(metrics.elevatorMinX) + 2.8,
      metrics.lobbyMaxX + 2.8
    );
    const fenceBackZ = -5.6;
    const fenceFrontZ = Math.max(5.8, spec.maxZ + 0.65);

    const zStep = 2.9;
    const segCount = Math.max(4, Math.ceil((fenceFrontZ - fenceBackZ) / zStep));
    for (let i = 0; i < segCount; i++) {
      const z1 = fenceBackZ + (i / segCount) * (fenceFrontZ - fenceBackZ);
      const z2 = fenceBackZ + ((i + 1) / segCount) * (fenceFrontZ - fenceBackZ);
      addFenceSegment(-fenceX, z1, -fenceX, z2);
      addFenceSegment(fenceX, z1, fenceX, z2);
    }
    // End posts
    for (const fx of [-fenceX, fenceX]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, 0.95, 8),
        woodMat
      );
      post.position.set(fx, 0.475, fenceFrontZ);
      fenceGroup.add(post);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), capMat);
      cap.position.set(fx, 0.97, fenceFrontZ);
      fenceGroup.add(cap);
    }

    // Back-left & back-right wings behind cottage/hotel
    addFenceSegment(-fenceX, fenceBackZ, Math.min(-5.6, metrics.elevatorMinX - 0.5), fenceBackZ);
    addFenceSegment(Math.max(5.6, metrics.lobbyMaxX + 0.5), fenceBackZ, fenceX, fenceBackZ);

    applyThickToonOutline(fenceGroup, this.toonMap, { thickness: 0.025 });
    this.worldGroup.add(fenceGroup);
    this.perimeterFenceGroup = fenceGroup;
  }

  private buildGrandLobbyFloor1(
    slotsPerFloor = this.currentSlotsPerFloor,
    colorTheme: HotelColorTheme = this.currentColorTheme
  ): void {
    if (this.grandLobbyGroup) {
      this.worldGroup.remove(this.grandLobbyGroup);
      disposeObject3D(this.grandLobbyGroup);
      this.grandLobbyGroup = null;
    }
    this.kitchenKettles.length = 0;
    this.kitchenStationLabels.length = 0;
    this.kitchenSinkMugs.length = 0;
    this.kitchenSinkFoam.length = 0;
    this.kitchenPrepKey = '';
    this.brewBeaconLight = null;
    this.brewBeaconRing = null;

    const metrics = computeHotelWidthMetrics(slotsPerFloor);
    const upgrades = getWingCafeUpgrades(metrics.slotsPerFloor);
    const lobbyMinX = metrics.elevatorMinX;
    const lobbyMaxX = metrics.lobbyMaxX;
    const lobbyWidth = lobbyMaxX - lobbyMinX;
    const lobbyCenterX = (lobbyMinX + lobbyMaxX) * 0.5;
    // Keep Ground-Floor left archway pilaster & sconce completely CLEAR of the elevator shaft opening!
    const archLeftX = metrics.lobbyMinX + 0.56;
    const archRightX = metrics.lobbyMaxX - 0.12;
    const archWidth = Math.max(4.2, archRightX - archLeftX);
    const archCenterX = (archLeftX + archRightX) * 0.5;

    this.lobbyStructureKey = `s:${metrics.slotsPerFloor}:c:${colorTheme.presetId}:${colorTheme.wall}:${colorTheme.roof}:${colorTheme.trim}:${colorTheme.accent}`;

    const lobby = new THREE.Group();

    const stuccoMat = new THREE.MeshStandardMaterial({ color: colorTheme.wall });
    const creamFloorMat = new THREE.MeshStandardMaterial({ color: colorTheme.trim });
    const timberMat = new THREE.MeshStandardMaterial({ color: colorTheme.accent });
    const warmWoodMat = new THREE.MeshStandardMaterial({ color: colorTheme.accent });
    const roofTrimMat = new THREE.MeshStandardMaterial({ color: colorTheme.roof });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6b64c,
      emissive: 0x7a5418,
      emissiveIntensity: 0.25,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffebb3,
      emissive: 0xffc65c,
      emissiveIntensity: 0.95,
    });

    // Warm limestone/tile Grand Lobby floor extending dynamically across hotel width
    const lobbyFloor = new THREE.Mesh(
      new THREE.BoxGeometry(lobbyWidth, 0.06, 2.7),
      creamFloorMat
    );
    lobbyFloor.position.set(lobbyCenterX, 0.03, -3.1);
    lobby.add(lobbyFloor);

    // Subtle entrance threshold step connecting Indoor Lobby & Outdoor Patio
    const threshold = new THREE.Mesh(
      new THREE.BoxGeometry(archWidth, 0.04, 0.36),
      new THREE.MeshStandardMaterial({ color: colorTheme.trim })
    );
    threshold.position.set(archCenterX, 0.02, -1.68);
    lobby.add(threshold);

    // Hotel Lobby Back Wall
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(lobbyWidth, HOTEL_FLOOR_HEIGHT, 0.22),
      stuccoMat
    );
    backWall.position.set(lobbyCenterX, HOTEL_FLOOR_HEIGHT * 0.5, -4.42);
    lobby.add(backWall);

    // Cozy wainscotting trim along lower back wall
    const wainscot = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(4.0, lobbyWidth - 0.25), 0.9, 0.06),
      warmWoodMat
    );
    wainscot.position.set(lobbyCenterX, 0.45, -4.28);
    lobby.add(wainscot);

    // Right Hotel Side Wall
    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, HOTEL_FLOOR_HEIGHT, 2.65),
      stuccoMat
    );
    rightWall.position.set(lobbyMaxX - 0.14, HOTEL_FLOOR_HEIGHT * 0.5, -3.1);
    lobby.add(rightWall);

    // Top front fascia beam across archway (gives hanging decor a crisp café header!)
    const fasciaBeam = new THREE.Mesh(
      new THREE.BoxGeometry(archWidth + 0.34, 0.16, 0.26),
      roofTrimMat
    );
    fasciaBeam.position.set(archCenterX, 2.54, -1.72);
    lobby.add(fasciaBeam);

    // Grand Open Front Archway pilasters framing dynamic lobby width
    for (const px of [archLeftX, archRightX]) {
      const pilaster = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, HOTEL_FLOOR_HEIGHT, 0.34),
        stuccoMat
      );
      pilaster.position.set(px, HOTEL_FLOOR_HEIGHT * 0.5, -1.82);
      lobby.add(pilaster);

      // Warm brass archway lantern sconce
      const bracket = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.1, 0.28),
        brassMat
      );
      bracket.position.set(px, 2.05, -1.6);
      lobby.add(bracket);

      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 8),
        lanternGlowMat
      );
      globe.position.set(px, 1.92, -1.48);
      lobby.add(globe);
    }

    // Extended Indoor Hotel Brew Bar & Overcooked! Workflow Stations driven 1:1 by getBrewBarLayout
    const brewBar = getBrewBarLayout(metrics.slotsPerFloor);
    const counterWidth = brewBar.counterWidth;
    const counterCenterX = brewBar.counterCenterX;
    const counterDepth = Number((brewBar.counterMaxZ - brewBar.counterMinZ).toFixed(3));
    const counterCenterZ = Number(((brewBar.counterMinZ + brewBar.counterMaxZ) * 0.5).toFixed(3));

    const barGroup = new THREE.Group();
    barGroup.name = 'prop_brew_bar';
    const counterBase = new THREE.Mesh(
      new THREE.BoxGeometry(counterWidth, 0.96, Math.max(0.76, counterDepth - 0.1)),
      timberMat
    );
    counterBase.name = 'brew_counter_base';
    counterBase.position.set(counterCenterX, 0.48, counterCenterZ);
    barGroup.add(counterBase);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(counterWidth + 0.08, 0.1, counterDepth),
      new THREE.MeshStandardMaterial({ color: 0xf6ead6 })
    );
    counterTop.name = 'brew_counter_top';
    counterTop.position.set(counterCenterX, 1.01, counterCenterZ);
    barGroup.add(counterTop);

    // Subtle thin wooden zone divider trim strips separating Pantry | Kettles | Garnish & Sink
    for (const dx of brewBar.dividerXs) {
      const divider = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.018, counterDepth + 0.02),
        warmWoodMat
      );
      divider.name = `brew_zone_divider_${Math.round(dx * 100)}`;
      divider.position.set(dx, 1.069, counterCenterZ);
      divider.userData.noOutline = true;
      barGroup.add(divider);
    }

    // Clean Brew Bar Back Wall Decor (NO green fridge behind Brew Bar!):
    // Centered dark-green Menu Chalkboard with crisp warm wood frame + two flanking floating shelves
    const boardW = Math.min(2.05, Math.max(1.2, counterWidth * 0.34));
    const boardH = 0.78;
    const menuFrame = new THREE.Mesh(
      new THREE.BoxGeometry(boardW + 0.14, boardH + 0.14, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x7c5439 })
    );
    menuFrame.name = 'brew_menu_frame';
    menuFrame.position.set(counterCenterX, 1.88, -4.27);
    barGroup.add(menuFrame);

    const menuBoard = new THREE.Mesh(
      new THREE.BoxGeometry(boardW, boardH, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x36423a })
    );
    menuBoard.name = 'brew_menu_slate';
    menuBoard.position.set(counterCenterX, 1.88, -4.245);
    barGroup.add(menuBoard);

    // Crisp subtle chalk lines on chalkboard for storybook readability
    const chalkMat = new THREE.MeshBasicMaterial({
      color: 0xf4ecd8,
      transparent: true,
      opacity: 0.78,
    });
    const chalkRows: [number, number][] = [
      [0.22, boardW * 0.56],
      [0.06, boardW * 0.68],
      [-0.08, boardW * 0.58],
      [-0.22, boardW * 0.62],
    ];
    for (let ci = 0; ci < chalkRows.length; ci++) {
      const [cy, cw] = chalkRows[ci];
      const chalkLine = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.025, 0.01), chalkMat);
      chalkLine.position.set(counterCenterX, 1.88 + cy, -4.22);
      chalkLine.userData.noOutline = true;
      chalkLine.userData.noToonConvert = true;
      barGroup.add(chalkLine);
    }

    // Two warm wooden floating wall shelves flanking/above the bar stocked with mini tea tins & mugs
    const availSideSpan = Math.max(0, (counterWidth - boardW) * 0.5 - 0.34);
    const shelfW = Math.min(1.05, Math.max(0.56, availSideSpan));
    const shelfTinColors = [0xf4c85b, 0x9b82c4, 0x62b07d, 0xc95a6f];
    const mugColors = [0xfbf4e4, 0xd8a86a, 0x7ec4cf];
    for (const sideSign of [-1, 1] as const) {
      const useFlank = availSideSpan >= 0.52;
      const sx = useFlank
        ? counterCenterX + sideSign * (boardW * 0.5 + 0.24 + shelfW * 0.5)
        : counterCenterX + sideSign * (counterWidth * 0.34);
      const sy = useFlank ? 1.82 : 2.34;
      const sw = useFlank ? shelfW : Math.min(0.85, counterWidth * 0.28);

      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(sw, 0.045, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
      );
      plank.position.set(sx, sy, -4.22);
      barGroup.add(plank);

      for (const bSign of [-1, 1] as const) {
        const bracket = new THREE.Mesh(
          new THREE.BoxGeometry(0.035, 0.09, 0.1),
          new THREE.MeshStandardMaterial({ color: 0x6b4730 })
        );
        bracket.position.set(sx + bSign * (sw * 0.34), sy - 0.06, -4.25);
        barGroup.add(bracket);
      }

      const itemCount = sw >= 0.8 ? 4 : 3;
      for (let ti = 0; ti < itemCount; ti++) {
        const ox = ((ti - (itemCount - 1) * 0.5) / Math.max(1, itemCount - 1)) * (sw * 0.68);
        if (ti % 2 === 0) {
          const tin = new THREE.Mesh(
            new THREE.CylinderGeometry(0.048, 0.048, 0.12, 8),
            new THREE.MeshStandardMaterial({ color: shelfTinColors[(ti + (sideSign > 0 ? 1 : 0)) % shelfTinColors.length] })
          );
          tin.position.set(sx + ox, sy + 0.082, -4.2);
          barGroup.add(tin);
        } else {
          const mug = new THREE.Mesh(
            new THREE.CylinderGeometry(0.042, 0.036, 0.09, 8),
            new THREE.MeshStandardMaterial({ color: mugColors[ti % mugColors.length] })
          );
          mug.position.set(sx + ox, sy + 0.068, -4.19);
          barGroup.add(mug);
        }
      }
    }

    const pantrySpec = brewBar.stations.find((st) => st.id === 'pantry')!;
    const garnishSpec = brewBar.stations.find((st) => st.id === 'garnish_counter')!;
    const sinkSpec = brewBar.stations.find((st) => st.id === 'dish_sink')!;
    const kettleSpecs = brewBar.stations.filter((st) => st.kettleIndex !== undefined);

    // --- Overcooked! Station 1: Pantry (driven by getBrewBarLayout) ---
    const pantryGroup = new THREE.Group();
    pantryGroup.position.set(pantrySpec.x, 1.06, pantrySpec.z);
    const shelfBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.52, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x7c5439 })
    );
    shelfBack.position.set(0, 0.26, -0.1);
    pantryGroup.add(shelfBack);
    const tinColors = [0xf4c85b, 0x9b82c4, 0x62b07d, 0xc95a6f, 0x6ea85b, 0x6e4736];
    for (let ti = 0; ti < 6; ti++) {
      const col = ti % 3;
      const row = Math.floor(ti / 3);
      const tin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.13, 8),
        new THREE.MeshStandardMaterial({ color: tinColors[ti] })
      );
      tin.position.set((col - 1) * 0.13, 0.08 + row * 0.22, -0.02);
      pantryGroup.add(tin);
    }
    const pantryHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 1.35, 1.15),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    pantryHit.position.set(0, 0.28, 0.2);
    pantryHit.userData.noOutline = true;
    pantryHit.userData.noToonConvert = true;
    pantryGroup.add(pantryHit);
    const pantryLabel = this.createStationLabelSprite('Pantry');
    pantryLabel.scale.set(0.145 * ((pantryLabel.userData.aspect as number) || 3), 0.145, 1);
    pantryLabel.position.set(0, 0.38, 0.42);
    pantryGroup.add(pantryLabel);
    this.kitchenStationLabels.push(pantryLabel);
    tagInteractiveRecursive(pantryGroup, 'stationId', 'pantry');
    lobby.add(pantryGroup);

    // --- Overcooked! Stations 2..6: Dynamic Copper Kettles (driven by getBrewBarLayout) ---
    for (let idx = 0; idx < kettleSpecs.length; idx++) {
      const kSpec = kettleSpecs[idx];
      const ki = kSpec.kettleIndex!;
      const kx = kSpec.x;
      const copperMat = new THREE.MeshStandardMaterial({
        color: ki >= 3 ? 0xe0894f : 0xd47452,
        metalness: 0.35,
        roughness: 0.35,
      });
      const kg = new THREE.Group();
      kg.position.set(kx, 1.06, kSpec.z);

      const burner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.2, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: 0x3b3532 })
      );
      burner.position.set(0, 0.025, 0);
      kg.add(burner);

      const kBody = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 12, 10),
        copperMat
      );
      kBody.scale.set(1, 0.88, 1);
      kBody.position.set(0, 0.16, 0);
      kg.add(kBody);

      const kLid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.09, 0.06, 10),
        brassMat
      );
      kLid.position.set(0, 0.29, 0);
      kg.add(kLid);

      const kSpout = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.04, 0.14, 6),
        copperMat
      );
      kSpout.position.set(0.15, 0.2, 0);
      kSpout.rotation.z = -0.6;
      kg.add(kSpout);

      // Live 3D progress ring hovering right above each kettle
      const ringBg = new THREE.Mesh(
        new THREE.RingGeometry(0.14, 0.2, 24),
        new THREE.MeshBasicMaterial({
          color: 0x3b261c,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ringBg.position.set(0, 0.56, 0.18);
      ringBg.userData.noOutline = true;
      ringBg.userData.noToonConvert = true;
      kg.add(ringBg);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x6fb07b,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringFill = new THREE.Mesh(
        new THREE.RingGeometry(0.145, 0.195, 24, 1, 0, Math.PI * 2),
        ringMat
      );
      ringFill.position.set(0, 0.56, 0.19);
      ringFill.userData.noOutline = true;
      ringFill.userData.noToonConvert = true;
      ringFill.visible = false;
      kg.add(ringFill);

      // Steam puff group for brewing/perfect/oversteeped kettles
      const steamGroup = new THREE.Group();
      steamGroup.position.set(0, 0.36, 0);
      steamGroup.userData.noOutline = true;
      steamGroup.userData.noToonConvert = true;
      for (let si = 0; si < 3; si++) {
        const wisp = new THREE.Mesh(
          new THREE.SphereGeometry(0.055 + si * 0.015, 7, 6),
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
          })
        );
        wisp.position.set((si - 1) * 0.05, si * 0.09, 0);
        wisp.userData.noOutline = true;
        wisp.userData.noToonConvert = true;
        wisp.userData.steamPhase = si * 0.33 + ki * 0.17;
        steamGroup.add(wisp);
      }
      kg.add(steamGroup);

      const kHit = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 1.35, 1.15),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      kHit.position.set(0, 0.28, 0.2);
      kHit.userData.noOutline = true;
      kHit.userData.noToonConvert = true;
      kg.add(kHit);

      const kLabel = this.createStationLabelSprite(`K${ki + 1}`);
      kLabel.scale.set(0.135 * ((kLabel.userData.aspect as number) || 2), 0.135, 1);
      kLabel.position.set(0, 0.38, 0.42);
      kg.add(kLabel);
      this.kitchenStationLabels.push(kLabel);

      tagInteractiveRecursive(kg, 'stationId', `kettle_${ki}` as StationId);
      lobby.add(kg);
      this.kitchenKettles.push({
        group: kg,
        bodyMat: copperMat,
        ringBg,
        ringFill,
        ringMat,
        steamGroup,
        lastStatus: 'empty',
        lastProgress: -1,
      });
    }

    // --- Overcooked! Station: Garnish Counter (driven by getBrewBarLayout) ---
    const garnishGroup = new THREE.Group();
    garnishGroup.position.set(garnishSpec.x, 1.06, garnishSpec.z);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.04, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xc99c6b })
    );
    board.position.set(0, 0.02, 0);
    garnishGroup.add(board);
    const milkPitcher = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.07, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: 0xfbf8f0 })
    );
    milkPitcher.position.set(-0.15, 0.11, -0.1);
    garnishGroup.add(milkPitcher);
    const honeyJar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.055, 0.13, 10),
      new THREE.MeshStandardMaterial({ color: 0xf2b84b })
    );
    honeyJar.position.set(0.02, 0.085, -0.12);
    garnishGroup.add(honeyJar);
    const iceBucket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.055, 0.12, 10),
      new THREE.MeshStandardMaterial({ color: 0xaad8e6 })
    );
    iceBucket.position.set(0.16, 0.08, -0.1);
    garnishGroup.add(iceBucket);
    this.kitchenPrepMount.position.set(0, 0.05, 0.1);
    garnishGroup.add(this.kitchenPrepMount);
    const gHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 1.35, 1.15),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    gHit.position.set(0, 0.28, 0.12);
    gHit.userData.noOutline = true;
    gHit.userData.noToonConvert = true;
    garnishGroup.add(gHit);
    const gLabel = this.createStationLabelSprite('Garnish');
    gLabel.scale.set(0.145 * ((gLabel.userData.aspect as number) || 3.2), 0.145, 1);
    gLabel.position.set(0, 0.38, 0.42);
    garnishGroup.add(gLabel);
    this.kitchenStationLabels.push(gLabel);
    tagInteractiveRecursive(garnishGroup, 'stationId', 'garnish_counter');
    lobby.add(garnishGroup);

    // --- Overcooked! Station: Dish Sink (driven by getBrewBarLayout) ---
    const sinkGroup = new THREE.Group();
    sinkGroup.position.set(sinkSpec.x, 1.06, sinkSpec.z);
    const basin = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.12, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xf0f4f5 })
    );
    basin.position.set(0, 0.03, 0);
    sinkGroup.add(basin);
    const water = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.03, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x7ec4cf, transparent: true, opacity: 0.78 })
    );
    water.position.set(0, 0.085, 0);
    sinkGroup.add(water);
    const faucetStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.025, 0.24, 8),
      brassMat
    );
    faucetStem.position.set(0, 0.18, -0.16);
    sinkGroup.add(faucetStem);
    const faucetArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.07, 0.018, 6, 10, Math.PI),
      brassMat
    );
    faucetArch.position.set(0, 0.29, -0.09);
    faucetArch.rotation.y = Math.PI / 2;
    sinkGroup.add(faucetArch);
    // Stack slots for up to 4 dirty mugs
    for (let mi = 0; mi < 4; mi++) {
      const mug = this.createDirtyMugProp();
      mug.position.set((mi % 2 === 0 ? -0.08 : 0.08), 0.1 + Math.floor(mi / 2) * 0.11, mi % 2 === 0 ? -0.02 : 0.05);
      mug.scale.setScalar(0.85);
      mug.visible = false;
      sinkGroup.add(mug);
      this.kitchenSinkMugs.push(mug);
    }
    // Animated soap foam bubbles when rinsing
    for (let bi = 0; bi < 4; bi++) {
      const bub = new THREE.Mesh(
        new THREE.SphereGeometry(0.055 + (bi % 2) * 0.02, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
      );
      bub.position.set((bi - 1.5) * 0.08, 0.14, (bi % 2 === 0 ? -0.04 : 0.04));
      bub.visible = false;
      bub.userData.noOutline = true;
      bub.userData.noToonConvert = true;
      sinkGroup.add(bub);
      this.kitchenSinkFoam.push(bub);
    }
    const sHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 1.35, 1.15),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    sHit.position.set(0, 0.28, 0.1);
    sHit.userData.noOutline = true;
    sHit.userData.noToonConvert = true;
    sinkGroup.add(sHit);
    const sLabel = this.createStationLabelSprite('Sink');
    sLabel.scale.set(0.14 * ((sLabel.userData.aspect as number) || 2.5), 0.14, 1);
    sLabel.position.set(0, 0.38, 0.42);
    sinkGroup.add(sLabel);
    this.kitchenStationLabels.push(sLabel);
    tagInteractiveRecursive(sinkGroup, 'stationId', 'dish_sink');
    lobby.add(sinkGroup);

    // Wing Expansion Floor 1 Equipment driven 1:1 by getWingPropLayouts (zero overlap, strict fitToBox!)
    const wingPropLayouts = getWingPropLayouts(metrics.slotsPerFloor);
    for (const wp of wingPropLayouts) {
      const boxW = Number((wp.maxX - wp.minX).toFixed(2));
      const boxD = Number((wp.maxZ - wp.minZ).toFixed(2));
      const isRotated = Boolean(wp.rotY && Math.abs(Math.sin(wp.rotY)) > 0.5);
      const localW = isRotated ? boxD : boxW;
      const localD = isRotated ? boxW : boxD;
      const mount = new THREE.Group();
      mount.name = `wing_${wp.id}`;
      mount.position.set(wp.x, 0.06, wp.z);
      mount.rotation.y = wp.rotY ?? 0;
      const fallback = new THREE.Group();

      if (wp.id === 'bookshelf' && upgrades.hasBookshelfNook) {
        const sFrame = new THREE.Mesh(
          new THREE.BoxGeometry(localW, 1.5, localD),
          new THREE.MeshStandardMaterial({ color: 0x855a3c })
        );
        sFrame.position.set(0, 0.75, 0);
        fallback.add(sFrame);
        const sColors = [0xd47452, 0x6ca074, 0xf2b84b, 0x8e75b0];
        for (let row = 0; row < 3; row++) {
          const books = new THREE.Mesh(
            new THREE.BoxGeometry(localW * 0.84, 0.2, localD * 0.65),
            new THREE.MeshStandardMaterial({ color: sColors[row % sColors.length] })
          );
          books.position.set(0, 0.4 + row * 0.38, localD * 0.2);
          fallback.add(books);
        }
        mount.add(fallback);
        lobby.add(mount);
        void this.swapInBlenderProp(mount, fallback, 'room_bookshelf_tall.glb', {
          position: [0, 0, 0],
          fitToBox: { width: localW + 0.06, depth: localD + 0.04, maxHeight: 1.78, margin: 1.0 },
          thickness: 0.02,
        });
      } else if (wp.id === 'pastry_oven' && upgrades.hasPastryDisplay) {
        const pBase = new THREE.Mesh(
          new THREE.BoxGeometry(localW, 0.88, localD),
          new THREE.MeshStandardMaterial({ color: 0xc99c6b })
        );
        pBase.position.set(0, 0.44, 0);
        fallback.add(pBase);
        const pGlass = new THREE.Mesh(
          new THREE.BoxGeometry(localW * 0.42, 0.34, 0.06),
          new THREE.MeshStandardMaterial({
            color: 0xffd599,
            emissive: 0xffa64d,
            emissiveIntensity: 0.45,
          })
        );
        pGlass.position.set(-localW * 0.22, 0.48, localD * 0.48);
        fallback.add(pGlass);
        mount.add(fallback);
        lobby.add(mount);
        void this.swapInBlenderProp(mount, fallback, 'cafe_pastry_oven.glb', {
          position: [0, 0, 0],
          fitToBox: { width: localW + 0.18, depth: localD + 0.1, maxHeight: 1.35, margin: 1.0 },
          thickness: 0.02,
        });
      } else if (wp.id === 'prep_island' && upgrades.hasEspressoExtension) {
        const piBase = new THREE.Mesh(
          new THREE.BoxGeometry(localW, 0.9, localD),
          new THREE.MeshStandardMaterial({ color: 0xa6744c })
        );
        piBase.position.set(0, 0.45, 0);
        fallback.add(piBase);
        mount.add(fallback);
        lobby.add(mount);
        void this.swapInBlenderProp(mount, fallback, 'cafe_prep_island.glb', {
          position: [0, 0, 0],
          fitToBox: { width: localW + 0.18, depth: localD + 0.1, maxHeight: 1.28, margin: 1.0 },
          thickness: 0.02,
        });
      } else if (wp.id === 'extra_kitchenette' && upgrades.hasEspressoExtension) {
        const lkBase = new THREE.Mesh(
          new THREE.BoxGeometry(localW, 0.88, localD),
          new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
        );
        lkBase.position.set(0, 0.44, 0);
        fallback.add(lkBase);
        mount.add(fallback);
        lobby.add(mount);
        void this.swapInBlenderProp(mount, fallback, 'room_kitchenette_counter.glb', {
          position: [0, 0, 0],
          fitToBox: { width: localW + 0.16, depth: localD + 0.08, maxHeight: 1.62, margin: 1.0 },
          thickness: 0.02,
        });
      } else if (wp.id === 'lounge_sofa' && upgrades.hasEspressoExtension) {
        const sofaSeat = new THREE.Mesh(
          new THREE.BoxGeometry(localW, 0.42, localD),
          new THREE.MeshStandardMaterial({ color: 0x7b9e6c })
        );
        sofaSeat.position.set(0, 0.21, 0);
        fallback.add(sofaSeat);
        mount.add(fallback);
        lobby.add(mount);
        void this.swapInBlenderProp(mount, fallback, 'room_living_sofa_table.glb', {
          position: [0, 0, 0],
          fitToBox: { width: localW + 0.18, depth: localD + 0.1, maxHeight: 0.95, margin: 1.0 },
          thickness: 0.02,
        });
      }
    }

    // Small potted lobby plant flush against the back wall in the open Left Reception space (slots >= 7)
    if (metrics.slotsPerFloor >= 7) {
      const checkIn = getCheckInDeskLayout(metrics.slotsPerFloor);
      const leftShelf = wingPropLayouts.find((wp) => wp.id === 'bookshelf');
      if (leftShelf && leftShelf.minX - checkIn.maxX >= 0.48) {
        const px = (checkIn.maxX + leftShelf.minX) * 0.5;
        const plantGroup = new THREE.Group();
        plantGroup.name = 'left_reception_potted_plant';
        plantGroup.position.set(px, 0.06, -4.02);
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.12, 0.28, 10),
          new THREE.MeshStandardMaterial({ color: 0xc87a56 })
        );
        pot.position.set(0, 0.14, 0);
        plantGroup.add(pot);
        const soil = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.03, 10),
          new THREE.MeshStandardMaterial({ color: 0x5c4332 })
        );
        soil.position.set(0, 0.27, 0);
        plantGroup.add(soil);
        const foliageOffsets: [number, number, number, number, number][] = [
          [0, 0.46, 0, 0.18, 0x589460],
          [-0.1, 0.38, 0.05, 0.12, 0x6ead73],
          [0.11, 0.4, -0.04, 0.12, 0x4b8052],
          [0, 0.62, 0.02, 0.11, 0x74b878],
        ];
        for (const [fx, fy, fz, fr, hex] of foliageOffsets) {
          const leaf = new THREE.Mesh(
            new THREE.SphereGeometry(fr, 9, 8),
            new THREE.MeshStandardMaterial({ color: hex })
          );
          leaf.position.set(fx, fy, fz);
          plantGroup.add(leaf);
        }
        lobby.add(plantGroup);
      }
    }

    // Warm pulsing Brew Station beacon (glows when any guest is waiting in seated_ordered)
    const beaconLight = new THREE.PointLight(0xffcb57, 0, 5.5, 1.6);
    beaconLight.position.set(counterCenterX, 1.8, -2.55);
    lobby.add(beaconLight);
    this.brewBeaconLight = beaconLight;

    const beaconRingGeo = new THREE.RingGeometry(0.95, 1.22, 32);
    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: 0xf6c453,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beaconRing = new THREE.Mesh(beaconRingGeo, beaconRingMat);
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.set(counterCenterX, 0.072, -2.25);
    beaconRing.visible = false;
    beaconRing.userData.noOutline = true;
    beaconRing.userData.noToonConvert = true;
    lobby.add(beaconRing);
    this.brewBeaconRing = beaconRing;

    // Three warm brass pendant lamps hanging symmetrically above Brew Bar
    const lampSpan = Math.min(counterWidth * 0.65, 3.2);
    for (const lx of [
      counterCenterX - lampSpan * 0.5,
      counterCenterX,
      counterCenterX + lampSpan * 0.5,
    ]) {
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6),
        brassMat
      );
      cord.position.set(lx, 2.38, counterCenterZ);
      barGroup.add(cord);

      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.18, 10),
        lanternGlowMat
      );
      shade.position.set(lx, 2.12, counterCenterZ);
      barGroup.add(shade);
    }

    tagInteractiveRecursive(barGroup, 'stationId', 'brew_counter');
    lobby.add(barGroup);

    applyThickToonOutline(lobby, this.toonMap, { thickness: 0.022 });
    this.worldGroup.add(lobby);
    this.grandLobbyGroup = lobby;
    this.updateKitchenLabelVisibility();
  }

  private buildHerbGarden(): void {
    const side = getSideStationPositions(
      this.currentSlotsPerFloor,
      this.currentPlotTier
    );
    const gardenGroup = new THREE.Group();
    gardenGroup.position.set(side.herbGardenX, 0, side.herbGardenZ);

    // Raised timber planter box (fits cleanly inside [-7.3, -6.3] x [-1.9, -0.5])
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.44, 1.35),
      new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
    );
    frame.position.set(0, 0.22, 0);
    gardenGroup.add(frame);

    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.1, 1.18),
      new THREE.MeshStandardMaterial({ color: 0x5d4332 })
    );
    soil.position.set(0, 0.43, 0);
    gardenGroup.add(soil);

    // 7 individual herb/flower plots that bloom based on active logged days (0..7)
    const plotOffsets: [number, number, number][] = [
      [-0.2, -0.44, 0xf2b84b], // chamomile gold
      [0.2, -0.44, 0x9c84b8],  // lavender
      [-0.2, -0.12, 0x6ca074], // mint sage
      [0.2, -0.12, 0xd47e5a],  // calendula
      [-0.2, 0.2, 0xc85a6a],   // hibiscus
      [0.2, 0.2, 0x84b582],    // rosemary
      [0.0, 0.46, 0xf4cf65],   // golden sage blossom
    ];

    for (let i = 0; i < MAX_GARDEN_PLOTS; i++) {
      const [px, pz, blossomHex] = plotOffsets[i];
      const plot = new THREE.Group();
      plot.position.set(px, 0.46, pz);

      const leafCluster = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: 0x5f9668 })
      );
      leafCluster.position.set(0, 0.18, 0);
      leafCluster.scale.set(1.1, 0.8, 1.1);
      plot.add(leafCluster);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.03, 0.34, 6),
        new THREE.MeshStandardMaterial({ color: 0x4b7d53 })
      );
      stem.position.set(0, 0.28, 0);
      plot.add(stem);

      const bloom = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 10, 8),
        new THREE.MeshStandardMaterial({ color: blossomHex })
      );
      bloom.position.set(0, 0.48, 0);
      plot.add(bloom);

      // Start unbloomed (tiny sprout scale)
      plot.scale.setScalar(0.01);
      plot.visible = false;

      gardenGroup.add(plot);
      this.herbPlots.push(plot);
    }

    const herbLabel = this.createStationLabelSprite('Herb Garden');
    const herbAspect = (herbLabel.userData.aspect as number) || 3.4;
    herbLabel.scale.set(0.22 * herbAspect, 0.22, 1);
    herbLabel.position.set(0, 1.32, 0.12);
    gardenGroup.add(herbLabel);

    applyThickToonOutline(gardenGroup, this.toonMap, { thickness: 0.024 });
    tagInteractiveRecursive(gardenGroup, 'stationId', 'herb_garden');
    this.worldGroup.add(gardenGroup);
    this.herbGardenGroup = gardenGroup;
  }

  private buildApothecaryStation(): void {
    const side = getSideStationPositions(
      this.currentSlotsPerFloor,
      this.currentPlotTier
    );
    const group = new THREE.Group();
    group.name = 'prop_apothecary_station';
    group.position.set(side.apothecaryX, 0, side.apothecaryZ);
    // Face slightly toward the central patio walkways
    group.rotation.y = Math.PI * 0.5;

    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x8b5e3c });
    const darkCedarMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24 });
    const stoneTopMat = new THREE.MeshStandardMaterial({ color: 0xf6efe1 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84e,
      metalness: 0.35,
      roughness: 0.35,
    });
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x3f915b,
      emissive: 0x1d4a2d,
      emissiveIntensity: 0.25,
    });

    // Cedar apothecary cabinet base (compact width 0.88 x depth 0.56 fits cleanly inside ±0.60 x ±0.50 AABB)
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.82, 0.56),
      cedarMat
    );
    base.name = 'apothecary_cabinet_base';
    base.position.set(0, 0.41, 0);
    group.add(base);

    // Drawer trim panel on front
    for (let dx = -1; dx <= 1; dx += 2) {
      const drawer = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.22, 0.04),
        darkCedarMat
      );
      drawer.position.set(dx * 0.2, 0.54, 0.29);
      group.add(drawer);
      const knob = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 8, 6),
        brassMat
      );
      knob.position.set(dx * 0.2, 0.54, 0.32);
      group.add(knob);
    }

    // Warm cream stone countertop
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.08, 0.62),
      stoneTopMat
    );
    counter.name = 'apothecary_counter_top';
    counter.position.set(0, 0.86, 0);
    group.add(counter);

    // Shelved apothecary back hutch
    const hutch = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.72, 0.2),
      darkCedarMat
    );
    hutch.name = 'apothecary_hutch';
    hutch.position.set(0, 1.26, -0.2);
    group.add(hutch);

    // Upper cornice pediment
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.1, 0.28),
      cedarMat
    );
    cornice.position.set(0, 1.66, -0.18);
    group.add(cornice);

    // Colorful glass herbal elixir bottles across 2 shelves
    const bottleColors = [0x4caf6e, 0xe8a838, 0x5b8fb9, 0x9c7ab8, 0x62b07d, 0xc96778];
    for (let i = 0; i < bottleColors.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.048, 0.16, 8),
        new THREE.MeshStandardMaterial({
          color: bottleColors[i],
          emissive: bottleColors[i],
          emissiveIntensity: 0.18,
        })
      );
      bottle.position.set((col - 1) * 0.2, 1.06 + row * 0.28, -0.1);
      group.add(bottle);

      const cork = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.04, 6),
        new THREE.MeshStandardMaterial({ color: 0xc99c6b })
      );
      cork.position.set((col - 1) * 0.2, 1.155 + row * 0.28, -0.1);
      group.add(cork);
    }

    // Emerald & gold botanical cross crest on top pediment
    const crestBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.06, 14),
      brassMat
    );
    crestBack.rotation.x = Math.PI * 0.5;
    crestBack.position.set(0, 1.82, -0.1);
    group.add(crestBack);

    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.2, 0.08), emeraldMat);
    crossV.position.set(0, 1.82, -0.08);
    group.add(crossV);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 0.08), emeraldMat);
    crossH.position.set(0, 1.82, -0.08);
    group.add(crossH);

    // Miniature BP cuff on left side of counter
    const cuff = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.09, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x3b4f6b })
    );
    cuff.position.set(-0.24, 0.945, 0.11);
    group.add(cuff);
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.025, 10),
      stoneTopMat
    );
    dial.position.set(-0.24, 1.0, 0.13);
    group.add(dial);

    // Brass mortar & pestle on right side of counter
    const mortar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.052, 0.1, 10),
      brassMat
    );
    mortar.position.set(0.24, 0.95, 0.11);
    group.add(mortar);
    const pestle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, 0.16, 8),
      brassMat
    );
    pestle.position.set(0.26, 1.03, 0.11);
    pestle.rotation.z = -0.45;
    group.add(pestle);

    // Pulsing emerald/amber apothecary lantern beacon
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xdff5e5,
      emissive: 0x4caf6e,
      emissiveIntensity: 0.9,
    });
    const lanternOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      beaconMat
    );
    lanternOrb.position.set(0.42, 1.56, 0.08);
    group.add(lanternOrb);
    this.apothecaryBeaconMat = beaconMat;

    const beaconLight = new THREE.PointLight(0x4caf6e, 0.95, 5.5, 1.6);
    beaconLight.position.set(0.42, 1.6, 0.18);
    group.add(beaconLight);
    this.apothecaryBeaconLight = beaconLight;

    // Floating "Vitals & Meds" badge sprite (crisp, unstretched, clear above crest & lantern orb)
    const labelSprite = this.createStationLabelSprite('Vitals & Meds');
    const apothAspect = (labelSprite.userData.aspect as number) || 3.6;
    labelSprite.scale.set(0.23 * apothAspect, 0.23, 1);
    labelSprite.position.set(0, 2.16, 0.12);
    group.add(labelSprite);

    applyThickToonOutline(group, this.toonMap, { thickness: 0.022 });
    tagInteractiveRecursive(group, 'stationId', 'apothecary_station');
    this.worldGroup.add(group);
    this.apothecaryGroup = group;
  }

  public setApothecaryAlertState(
    needsCheckIn: boolean,
    hasUrgentAlert: boolean
  ): void {
    this.apothecaryNeedsCheckIn = needsCheckIn;
    this.apothecaryHasUrgentAlert = hasUrgentAlert;
  }

  private buildBreathingLanternNook(): void {
    const nook = new THREE.Group();
    nook.position.set(-5.8, 0, 4.1);

    // Stone base pedestal
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.68, 0.3, 10),
      new THREE.MeshStandardMaterial({ color: 0xbdb5a8 })
    );
    base.position.set(0, 0.15, 0);
    nook.add(base);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: 0xccc4b6 })
    );
    pillar.position.set(0, 0.66, 0);
    nook.add(pillar);

    // Warm glowing lantern housing
    const lanternCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.52, 0.46),
      new THREE.MeshStandardMaterial({
        color: 0xffebb3,
        emissive: 0xffc65c,
        emissiveIntensity: 0.95,
      })
    );
    lanternCore.position.set(0, 1.28, 0);
    nook.add(lanternCore);

    // Cozy pagoda cap
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.56, 0.34, 6),
      new THREE.MeshStandardMaterial({ color: 0x6c7a89 })
    );
    roof.position.set(0, 1.71, 0);
    nook.add(roof);

    const breatheLabel = this.createStationLabelSprite('Breathe');
    const breatheAspect = (breatheLabel.userData.aspect as number) || 2.8;
    breatheLabel.scale.set(0.22 * breatheAspect, 0.22, 1);
    breatheLabel.position.set(0, 2.18, 0.12);
    nook.add(breatheLabel);

    applyThickToonOutline(nook, this.toonMap, { thickness: 0.025 });
    tagInteractiveRecursive(nook, 'stationId', 'breathing_lantern');
    this.worldGroup.add(nook);
    this.breathingLanternGroup = nook;
  }

  private buildJournalTable(): void {
    const group = new THREE.Group();
    group.name = 'prop_journal_table';
    group.position.set(5.8, 0, 4.1);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0xb6845c })
    );
    top.name = 'journal_table_top';
    top.position.set(0, 0.74, 0);
    group.add(top);

    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.16, 0.695, 10),
      new THREE.MeshStandardMaterial({ color: 0x7e573d })
    );
    leg.name = 'journal_table_leg';
    leg.position.set(0, 0.3475, 0);
    group.add(leg);

    // Open illustrated journal book
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.03, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x8e75b0 })
    );
    cover.name = 'journal_cover';
    cover.position.set(0, 0.8, 0.02);
    group.add(cover);

    const bookLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.035, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xfbf4e4 })
    );
    bookLeft.name = 'journal_page_left';
    bookLeft.position.set(-0.16, 0.835, 0.02);
    group.add(bookLeft);

    const bookRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.035, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xfbf4e4 })
    );
    bookRight.name = 'journal_page_right';
    bookRight.position.set(0.16, 0.835, 0.02);
    group.add(bookRight);

    // Small ceramic mug beside journal
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.07, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0xf2b84b })
    );
    mug.name = 'journal_mug';
    mug.position.set(0.42, 0.855, -0.22);
    group.add(mug);

    const notesLabel = this.createStationLabelSprite('Notes');
    const notesAspect = (notesLabel.userData.aspect as number) || 2.5;
    notesLabel.scale.set(0.22 * notesAspect, 0.22, 1);
    notesLabel.position.set(0, 1.32, 0.12);
    group.add(notesLabel);

    applyThickToonOutline(group, this.toonMap, { thickness: 0.022 });
    tagInteractiveRecursive(group, 'stationId', 'journal_table');
    this.worldGroup.add(group);
    this.journalTableGroup = group;
  }

  private getCheckInLecternPosition(slotsPerFloor: number): [number, number, number] {
    const desk = getCheckInDeskLayout(slotsPerFloor);
    return [desk.x, 0.06, desk.z];
  }

  private buildCheckInLectern(): void {
    if (this.checkInLecternGroup) {
      this.worldGroup.remove(this.checkInLecternGroup);
      disposeObject3D(this.checkInLecternGroup);
      this.checkInLecternGroup = null;
    }
    const desk = getCheckInDeskLayout(this.currentSlotsPerFloor);
    const deskW = Number((desk.maxX - desk.minX).toFixed(2));
    const deskD = Number((desk.maxZ - desk.minZ).toFixed(2));
    this.lecternSlotsKey = String(this.currentSlotsPerFloor);

    const group = new THREE.Group();
    group.name = 'prop_checkin_lectern';
    group.position.set(desk.x, 0.06, desk.z);

    const fallback = new THREE.Group();
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.14, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x855a3c })
    );
    stand.name = 'lectern_stand';
    stand.position.set(0, 0.45, 0);
    fallback.add(stand);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(0.56, deskW * 0.7), 0.06, Math.min(0.42, deskD * 0.7)),
      new THREE.MeshStandardMaterial({ color: 0xb6845c })
    );
    board.name = 'lectern_board';
    board.position.set(0, 1.04, 0.02);
    board.rotation.x = 0.42;
    fallback.add(board);

    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.02, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xfbf6ec })
    );
    paper.name = 'lectern_paper';
    paper.position.set(0, 1.09, -0.004);
    paper.rotation.x = 0.42;
    fallback.add(paper);

    applyThickToonOutline(fallback, this.toonMap, { thickness: 0.02 });
    group.add(fallback);

    const deskLabel = this.createStationLabelSprite('Reception');
    const deskAspect = (deskLabel.userData.aspect as number) || 3.1;
    deskLabel.scale.set(0.2 * deskAspect, 0.2, 1);
    deskLabel.position.set(0, 1.48, 0.36);
    group.add(deskLabel);

    tagInteractiveRecursive(group, 'stationId', 'check_in_desk');
    this.worldGroup.add(group);
    this.checkInLecternGroup = group;

    void this.swapInBlenderProp(group, fallback, 'prop_front_desk.glb', {
      position: [0, 0, 0],
      fitToBox: { width: deskW + 0.14, depth: deskD + 0.08, maxHeight: 1.32, margin: 1.0 },
      thickness: 0.022,
      tagKey: 'stationId',
      tagValue: 'check_in_desk',
    });
  }

  private buildOutdoorTrashBin(): void {
    const group = new THREE.Group();
    group.name = 'prop_outdoor_trash_bin';
    const trash = getOutdoorTrashPosition(this.currentSlotsPerFloor);
    group.position.set(trash.x, 0, trash.z);

    const fallback = new THREE.Group();
    const binBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.16, 0.62, 12),
      new THREE.MeshStandardMaterial({ color: 0x5c646b })
    );
    binBody.position.set(0, 0.31, 0);
    fallback.add(binBody);
    const binLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b4045 })
    );
    binLid.position.set(0, 0.66, 0);
    fallback.add(binLid);
    const binPedal = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.04, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xd4a34f })
    );
    binPedal.position.set(0, 0.03, 0.2);
    fallback.add(binPedal);
    applyThickToonOutline(fallback, this.toonMap, { thickness: 0.02 });
    group.add(fallback);

    const tHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.4, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    tHit.position.set(0, 0.65, 0.08);
    tHit.userData.noOutline = true;
    tHit.userData.noToonConvert = true;
    group.add(tHit);

    const tLabel = this.createStationLabelSprite('Trash');
    const trashAspect = (tLabel.userData.aspect as number) || 2.5;
    tLabel.scale.set(0.2 * trashAspect, 0.2, 1);
    tLabel.position.set(0, 1.06, 0.08);
    group.add(tLabel);

    tagInteractiveRecursive(group, 'stationId', 'trash_bin');
    this.worldGroup.add(group);
    this.outdoorTrashGroup = group;

    void this.swapInBlenderProp(group, fallback, 'cafe_trash_bin.glb', {
      position: [0, 0, 0],
      scale: 1.0,
      thickness: 0.02,
      tagKey: 'stationId',
      tagValue: 'trash_bin',
    });
  }

  private syncStationProximityRings(
    slotsPerFloor: number,
    plotTier: number
  ): void {
    const stations = getDynamicCourtyardStations(slotsPerFloor, plotTier);
    const activeIds = new Set<StationId>(stations.map((s) => s.id));

    // Remove rings for stations no longer active
    for (const [id, ring] of Array.from(this.stationRings.entries())) {
      if (!activeIds.has(id)) {
        this.worldGroup.remove(ring);
        ring.geometry.dispose();
        (ring.material as THREE.Material).dispose();
        this.stationRings.delete(id);
      }
    }

    // Create or reposition every active station ring 1:1 with getDynamicCourtyardStations
    for (const station of stations) {
      const existing = this.stationRings.get(station.id);
      if (existing) {
        existing.position.set(station.x, 0.035, station.z);
        continue;
      }
      const geo = new THREE.RingGeometry(0.55, 0.72, 28);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(station.accentHex),
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(station.x, 0.035, station.z);
      ring.userData.noOutline = true;
      ring.userData.noToonConvert = true;
      this.worldGroup.add(ring);
      this.stationRings.set(station.id, ring);
    }
  }

  private buildAnchorMarkers(
    slotsPerFloor = this.currentSlotsPerFloor,
    plotTier = this.currentPlotTier
  ): void {
    for (const child of [...this.buildMarkersRoot.children]) {
      this.buildMarkersRoot.remove(child);
      disposeObject3D(child);
    }
    this.buildMarkers.clear();

    const slots = getDynamicAnchorSlots(slotsPerFloor, plotTier);
    for (const slot of slots) {
      const group = new THREE.Group();
      const isHanging = slot.category === 'hanging';
      const markerY = isHanging
        ? slot.position[1]
        : Math.max(0.06, slot.position[1] + 0.04);
      group.position.set(slot.position[0], markerY, slot.position[2]);

      const ringGeo = isHanging
        ? new THREE.TorusGeometry(0.24, 0.045, 10, 24)
        : new THREE.RingGeometry(0.26, 0.39, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: isHanging ? 0xffd15c : 0xf2b84b,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      if (!isHanging) {
        ringMesh.rotation.x = -Math.PI / 2;
      } else {
        ringMesh.position.y = -0.1;
      }
      ringMesh.userData.anchorSlotId = slot.id;
      ringMesh.userData.noOutline = true;
      ringMesh.userData.noToonConvert = true;
      group.add(ringMesh);

      // Clickable solid disc / hook target + glowing floating beacon orb
      const discGeo = new THREE.CircleGeometry(isHanging ? 0.36 : 0.36, 24);
      const discMat = new THREE.MeshBasicMaterial({
        color: isHanging ? 0xfff3b0 : 0xfbf6ec,
        transparent: true,
        opacity: isHanging ? 0.42 : 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const discMesh = new THREE.Mesh(discGeo, discMat);
      if (!isHanging) {
        discMesh.rotation.x = -Math.PI / 2;
      } else {
        discMesh.position.y = -0.1;
      }
      discMesh.userData.anchorSlotId = slot.id;
      discMesh.userData.noOutline = true;
      discMesh.userData.noToonConvert = true;
      group.add(discMesh);

      const orbGeo = new THREE.SphereGeometry(isHanging ? 0.14 : 0.11, 12, 10);
      const orbMat = new THREE.MeshBasicMaterial({
        color: isHanging ? 0xffe066 : 0xf2b84b,
        transparent: true,
        opacity: 0.92,
      });
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(0, isHanging ? -0.1 : 0.22, 0);
      orb.userData.anchorSlotId = slot.id;
      orb.userData.noOutline = true;
      orb.userData.noToonConvert = true;
      group.add(orb);

      // Generous invisible hit sphere for easy clicking on overhead hooks
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(isHanging ? 0.48 : 0.42, 10, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.set(0, isHanging ? -0.1 : 0.12, 0);
      hitMesh.userData.anchorSlotId = slot.id;
      hitMesh.userData.noOutline = true;
      hitMesh.userData.noToonConvert = true;
      group.add(hitMesh);

      group.visible = false;
      this.buildMarkersRoot.add(group);
      this.buildMarkers.set(slot.id, {
        slotId: slot.id,
        category: slot.category,
        group,
        ringMesh,
        discMesh,
        ringMat,
        discMat,
        baseY: markerY,
      });
    }
  }

  private buildTerraceGridOverlay(plotTier = this.currentPlotTier): void {
    for (const child of [...this.gridOverlayRoot.children]) {
      this.gridOverlayRoot.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
    }
    this.gridCellMeshes.clear();

    const cfg = getTerraceGridConfig(plotTier);
    const { cellSize, minX, minZ, cols, rows } = cfg;
    const blockedStatic = getStaticBlockedCellsDynamic(plotTier);
    const cellGeo = new THREE.PlaneGeometry(cellSize * 0.96, cellSize * 0.96);

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const key = toGridKey(col, row);
        const isStaticBlocked = blockedStatic.has(key);
        const mesh = new THREE.Mesh(
          cellGeo,
          isStaticBlocked ? this.gridBlockedMat : this.gridOpenMat
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(
          minX + (col + 0.5) * cellSize,
          0.032,
          minZ + (row + 0.5) * cellSize
        );
        mesh.userData.noOutline = true;
        mesh.userData.noToonConvert = true;
        mesh.userData.gridCol = col;
        mesh.userData.gridRow = row;
        this.gridOverlayRoot.add(mesh);
        this.gridCellMeshes.set(key, mesh);
      }
    }

    if (this.gridHoverTiles.length === 0) {
      // Pool of up to 4 footprint highlight tiles (supports 1x1, 2x1, 2x2)
      const hoverTileGeo = new THREE.PlaneGeometry(cellSize * 0.94, cellSize * 0.94);
      for (let i = 0; i < 4; i++) {
        const tile = new THREE.Mesh(hoverTileGeo, this.gridHoverValidMat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(0, 0.048, 0);
        tile.visible = false;
        tile.userData.noOutline = true;
        tile.userData.noToonConvert = true;
        this.gridHoverGroup.add(tile);
        this.gridHoverTiles.push(tile);
      }
    }
  }

  private refreshGridCellMaterials(): void {
    const blockedStatic = getStaticBlockedCellsDynamic(this.currentPlotTier);
    const occupied = getOccupiedGridCells(this.currentPlacedGridDecor);
    for (const [key, mesh] of this.gridCellMeshes.entries()) {
      const blocked = blockedStatic.has(key) || occupied.has(key);
      mesh.material = blocked ? this.gridBlockedMat : this.gridOpenMat;
    }
  }

  private computeContentBox(root: THREE.Object3D): THREE.Box3 {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const meshBox = new THREE.Box3();
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || obj.userData.isOutlineMesh) return;
      if (!obj.geometry) return;
      if (!obj.geometry.boundingBox) {
        obj.geometry.computeBoundingBox();
      }
      if (!obj.geometry.boundingBox) return;
      meshBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
      box.union(meshBox);
    });
    return box;
  }

  /**
   * Wraps terrace-grid decor props with physical wooden supports so ALL 12
   * items ground cleanly on the 0.8m patio grid:
   * - 'hanging' (parol, wind_chime): wooden L-hook garden stand post (hook at Y = 1.32m)
   * - 'tabletop' (teapot, book_stack, cat_plush): round wooden stump pedestal (H = 0.42m, r = 0.24m)
   * - 'ground' / 'arch': returned directly grounded at Y = 0
   */
  private wrapGridDecorWithSupport(
    loaded: THREE.Group,
    category: 'ground' | 'arch' | 'tabletop' | 'hanging'
  ): { group: THREE.Group; hangingPivot?: THREE.Object3D } {
    if (category === 'ground' || category === 'arch') {
      return { group: loaded };
    }

    const wrapper = new THREE.Group();
    const contentBox = this.computeContentBox(loaded);
    const hasValidBox = !contentBox.isEmpty();
    const centerX = hasValidBox ? (contentBox.min.x + contentBox.max.x) * 0.5 : 0;
    const centerZ = hasValidBox ? (contentBox.min.z + contentBox.max.z) * 0.5 : 0;

    if (category === 'tabletop') {
      const PEDESTAL_HEIGHT = 0.42;
      const PEDESTAL_RADIUS = 0.24;
      const pedestal = new THREE.Group();
      const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b4730 });
      const topMat = new THREE.MeshStandardMaterial({ color: 0xd6a674 });

      const stump = new THREE.Mesh(
        new THREE.CylinderGeometry(PEDESTAL_RADIUS, PEDESTAL_RADIUS + 0.015, 0.37, 16),
        barkMat
      );
      stump.position.y = 0.185;
      pedestal.add(stump);

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(PEDESTAL_RADIUS + 0.01, PEDESTAL_RADIUS, 0.05, 16),
        topMat
      );
      cap.position.y = 0.395;
      pedestal.add(cap);

      applyThickToonOutline(pedestal, this.toonMap, {
        thickness: 0.022,
        castShadow: true,
        receiveShadow: true,
      });
      wrapper.add(pedestal);

      const minY = hasValidBox ? contentBox.min.y : 0;
      loaded.position.set(-centerX, PEDESTAL_HEIGHT - minY, -centerZ);
      wrapper.add(loaded);
      return { group: wrapper };
    }

    // 'hanging' -> cozy espresso-brown wooden L-hook garden stand post
    const HOOK_Y = 1.32;
    const stand = new THREE.Group();
    const espressoMat = new THREE.MeshStandardMaterial({ color: 0x5c3c28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x7d553b });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84e,
      metalness: 0.35,
      roughness: 0.45,
    });

    // Small square base grounded cleanly at Y = 0
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.52), espressoMat);
    base.position.set(0, 0.04, -0.04);
    stand.add(base);

    // Vertical post placed behind the hanging ornament (z = -0.22) so parol/wind_chime clear cleanly
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.36, 0.08), espressoMat);
    post.position.set(0, 0.72, -0.22);
    stand.add(post);

    // Small finial cap atop the post
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), trimMat);
    finial.position.set(0, 1.43, -0.22);
    stand.add(finial);

    // Horizontal top arm reaching forward over the hook point (z = 0)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.065, 0.34), trimMat);
    arm.position.set(0, 1.37, -0.09);
    stand.add(arm);

    // Diagonal corner brace for garden-stand silhouette
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.045), espressoMat);
    brace.position.set(0, 1.26, -0.13);
    brace.rotation.x = Math.PI / 4;
    stand.add(brace);

    // Tiny brass hook ring beneath the arm tip
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 8, 14), brassMat);
    hook.position.set(0, HOOK_Y + 0.015, 0);
    hook.rotation.y = Math.PI / 2;
    stand.add(hook);

    applyThickToonOutline(stand, this.toonMap, {
      thickness: 0.02,
      castShadow: true,
      receiveShadow: true,
    });
    wrapper.add(stand);

    const hangingPivot = new THREE.Group();
    hangingPivot.position.set(0, HOOK_Y, 0);
    const maxY = hasValidBox ? contentBox.max.y : 0;
    loaded.position.set(-centerX, -maxY, -centerZ);
    hangingPivot.add(loaded);
    wrapper.add(hangingPivot);

    return { group: wrapper, hangingPivot };
  }

  private async ensureGhostModel(decorId: DecorItemId | null): Promise<void> {
    if (decorId === this.ghostDecorId) return;
    this.ghostDecorId = decorId;
    const token = ++this.ghostLoadToken;

    if (this.ghostMesh) {
      this.gridGhostContainer.remove(this.ghostMesh);
      disposeObject3D(this.ghostMesh);
      this.ghostMesh = null;
    }
    if (!decorId) return;

    const item = getDecorById(decorId);
    if (!item) return;

    const rawLoaded = await loadDecorAsset(item, this.toonMap, 0.02);
    if (this.disposed || token !== this.ghostLoadToken || this.ghostDecorId !== decorId) {
      disposeObject3D(rawLoaded);
      return;
    }

    const { group: wrapped } = this.wrapGridDecorWithSupport(rawLoaded, item.category);
    wrapped.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material) {
        if (obj.userData.isOutlineMesh) {
          obj.visible = false;
          return;
        }
        const applyGhost = (m: THREE.Material) => {
          m.transparent = true;
          m.opacity = 0.56;
          m.depthWrite = false;
        };
        if (Array.isArray(obj.material)) {
          obj.material.forEach(applyGhost);
        } else {
          applyGhost(obj.material);
        }
      }
    });
    this.gridGhostContainer.add(wrapped);
    this.ghostMesh = wrapped;
    this.tintGhostValidity(this.lastGhostValid);
    if (this.isBuildMode && this.lastHoveredCoord) {
      this.lastHoverKey = '';
      this.applyGridHoverAt(this.lastHoveredCoord);
    }
  }

  private tintGhostValidity(valid: boolean): void {
    if (!this.ghostMesh) return;
    const tintHex = valid ? 0x8ef0a8 : 0xf29079;
    this.ghostMesh.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !obj.userData.isOutlineMesh && obj.material) {
        const applyTint = (m: THREE.Material) => {
          if ('emissive' in m && m.emissive instanceof THREE.Color) {
            m.emissive.setHex(tintHex);
          }
          if ('emissiveIntensity' in m && typeof m.emissiveIntensity === 'number') {
            m.emissiveIntensity = 0.35;
          }
        };
        if (Array.isArray(obj.material)) {
          obj.material.forEach(applyTint);
        } else {
          applyTint(obj.material);
        }
      }
    });
  }

  private applyGridHoverAt(coord: GridCoord): void {
    if (!this.isBuildMode || !this.selectedBuildDecorId) {
      return;
    }
    const item = getDecorById(this.selectedBuildDecorId);
    if (!item) {
      return;
    }

    const hoverKey = `${item.id}:${coord.col},${coord.row}:d${this.buildRotationDeg}:pt${this.currentPlotTier}`;
    if (hoverKey === this.lastHoverKey && this.gridHoverGroup.visible) {
      return;
    }

    const check = canPlaceGridDecorDynamic(
      item.id,
      coord,
      this.buildRotation,
      this.currentPlacedGridDecor,
      this.currentPlotTier,
      this.buildRotationDeg
    );
    const footprintCells = getFootprintCells(
      item.gridSize,
      coord,
      this.buildRotation,
      this.buildRotationDeg
    );
    const { cellSize, minX, minZ, cols, rows } = getTerraceGridConfig(this.currentPlotTier);

    while (this.gridHoverTiles.length < footprintCells.length && this.gridHoverTiles[0]) {
      const tile = new THREE.Mesh(this.gridHoverTiles[0].geometry, this.gridHoverValidMat);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(0, 0.048, 0);
      tile.visible = false;
      tile.userData.noOutline = true;
      tile.userData.noToonConvert = true;
      this.gridHoverGroup.add(tile);
      this.gridHoverTiles.push(tile);
    }

    this.gridHoverGroup.visible = true;
    const mat = check.ok ? this.gridHoverValidMat : this.gridHoverBlockedMat;
    for (let i = 0; i < this.gridHoverTiles.length; i++) {
      const tile = this.gridHoverTiles[i];
      const cell = footprintCells[i];
      if (!cell || cell.col < 0 || cell.col >= cols || cell.row < 0 || cell.row >= rows) {
        tile.visible = false;
        continue;
      }
      tile.material = mat;
      tile.position.set(
        minX + (cell.col + 0.5) * cellSize,
        0.048,
        minZ + (cell.row + 0.5) * cellSize
      );
      tile.visible = true;
    }

    const [wx, wz] = gridCellToWorldDynamic(
      coord.col,
      coord.row,
      this.currentPlotTier,
      item.gridSize,
      this.buildRotation,
      this.buildRotationDeg
    );
    this.gridGhostContainer.position.set(wx, 0.01, wz);
    this.gridGhostContainer.rotation.y = (this.buildRotationDeg * Math.PI) / 180;
    this.gridGhostContainer.visible = true;
    this.lastGhostValid = check.ok;
    this.tintGhostValidity(check.ok);

    this.lastHoveredCoord = { col: coord.col, row: coord.row };
    this.lastHoverKey = hoverKey;
  }

  public setBuildRotationDeg(deg: number): void {
    const normalized = normalizeRotationDeg(deg);
    this.buildRotationDeg = normalized;
    this.buildRotation = degToGridRotation(normalized);
    this.lastHoverKey = '';
    if (this.isBuildMode && this.selectedBuildDecorId && this.lastHoveredCoord) {
      this.applyGridHoverAt(this.lastHoveredCoord);
    }
  }

  public getGhostDebugState(): {
    rotationY: number;
    visible: boolean;
    lastHoveredCoord: GridCoord | null;
    buildRotationDeg: number;
    visibleHoverTileCount: number;
  } {
    let visibleHoverTileCount = 0;
    for (const tile of this.gridHoverTiles) {
      if (tile.visible) visibleHoverTileCount += 1;
    }
    return {
      rotationY: this.gridGhostContainer.rotation.y,
      visible: this.gridGhostContainer.visible,
      lastHoveredCoord: this.lastHoveredCoord
        ? { col: this.lastHoveredCoord.col, row: this.lastHoveredCoord.row }
        : null,
      buildRotationDeg: this.buildRotationDeg,
      visibleHoverTileCount,
    };
  }

  public clearGridHover(preserveCoord = false): void {
    if (!preserveCoord) {
      this.lastHoveredCoord = null;
    }
    this.lastHoverKey = '';
    this.gridHoverGroup.visible = false;
    this.gridGhostContainer.visible = false;
    for (const tile of this.gridHoverTiles) {
      tile.visible = false;
    }
  }

  public updateGridHover(
    clientX: number,
    clientY: number,
    domElement: HTMLElement,
    camera: THREE.Camera
  ): void {
    if (!this.isBuildMode || !this.selectedBuildDecorId) {
      this.clearGridHover(false);
      return;
    }
    const item = getDecorById(this.selectedBuildDecorId);
    if (!item || item.category === 'hanging') {
      this.clearGridHover(false);
      return;
    }

    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, camera);

    if (!this.raycaster.ray.intersectPlane(this.gridPlane, this.gridHoverHit)) {
      this.clearGridHover(false);
      return;
    }

    const coord = worldToGridCellDynamic(
      this.gridHoverHit.x,
      this.gridHoverHit.z,
      this.currentPlotTier
    );
    if (!coord) {
      this.clearGridHover(false);
      return;
    }

    this.applyGridHoverAt(coord);
  }

  public async syncPlacedGridDecor(
    items: readonly PlacedGridDecor[]
  ): Promise<void> {
    this.currentPlacedGridDecor = items;
    this.refreshGridCellMaterials();
    const token = ++this.gridDecorSyncToken;
    const incomingIds = new Set(items.map((i) => i.id));

    for (const [id, rec] of Array.from(this.mountedGridDecor.entries())) {
      if (!incomingIds.has(id)) {
        this.placedGridDecorRoot.remove(rec.group);
        disposeObject3D(rec.group);
        this.mountedGridDecor.delete(id);
      }
    }

    const spawnTasks: Promise<void>[] = [];
    let parolGridPos: [number, number] | null = null;
    for (const entry of items) {
      const catalogItem = getDecorById(entry.decorId);
      if (!catalogItem) continue;
      const rotDeg = getDecorRotationDeg(entry.rotation, entry.rotationDeg);
      const [wx, wz] = gridCellToWorldDynamic(
        entry.col,
        entry.row,
        this.currentPlotTier,
        catalogItem.gridSize,
        entry.rotation,
        rotDeg
      );
      const rotY = getDecorRotationRad(entry.rotation, entry.rotationDeg);
      if (entry.decorId === 'parol' && !parolGridPos) {
        parolGridPos = [wx, wz];
      }

      const existing = this.mountedGridDecor.get(entry.id);
      if (existing && existing.decorId === entry.decorId) {
        if (
          existing.col !== entry.col ||
          existing.row !== entry.row ||
          existing.rotation !== entry.rotation ||
          existing.rotationDeg !== rotDeg
        ) {
          existing.col = entry.col;
          existing.row = entry.row;
          existing.rotation = entry.rotation;
          existing.rotationDeg = rotDeg;
          existing.group.position.set(wx, 0, wz);
          existing.group.rotation.y = rotY;
        }
        continue;
      }

      if (existing) {
        this.placedGridDecorRoot.remove(existing.group);
        disposeObject3D(existing.group);
        this.mountedGridDecor.delete(entry.id);
      }

      const task = loadDecorAsset(
        catalogItem,
        this.toonMap,
        catalogItem.category === 'tabletop' ? 0.02 : 0.026
      ).then((loaded) => {
        if (this.disposed || token !== this.gridDecorSyncToken) {
          disposeObject3D(loaded);
          return;
        }
        const { group, hangingPivot } = this.wrapGridDecorWithSupport(
          loaded,
          catalogItem.category
        );
        group.position.set(wx, 0, wz);
        group.rotation.y = rotY;
        tagInteractiveRecursive(group, 'gridDecorId', entry.id);
        this.placedGridDecorRoot.add(group);
        this.mountedGridDecor.set(entry.id, {
          decorId: entry.decorId,
          col: entry.col,
          row: entry.row,
          rotation: entry.rotation,
          rotationDeg: rotDeg,
          group,
          hangingPivot,
          swayPhase: entry.col * 0.7 + entry.row * 1.1,
        });
      });
      spawnTasks.push(task);
    }

    if (parolGridPos) {
      this.parolLight.position.set(parolGridPos[0], 0.9, parolGridPos[1]);
      this.parolLight.userData.hasParol = true;
    } else {
      this.parolLight.userData.hasParol = false;
    }

    await Promise.allSettled(spawnTasks);
  }

  private createSteamParticles(): {
    points: THREE.Points;
    basePositions: Float32Array;
  } {
    const count = 18;
    const positions = new Float32Array(count * 3);
    const basePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const bx = -5.8 + (Math.sin(i * 2.1) * 0.22);
      const by = 1.65 + (i / count) * 1.4;
      const bz = 4.1 + (Math.cos(i * 1.7) * 0.22);
      positions[i * 3] = bx;
      positions[i * 3 + 1] = by;
      positions[i * 3 + 2] = bz;
      basePositions[i * 3] = bx;
      basePositions[i * 3 + 1] = by;
      basePositions[i * 3 + 2] = bz;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.particleTex,
      color: 0xfff8e6,
      size: 0.42,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.userData.noOutline = true;
    return { points, basePositions };
  }

  private createFireflyParticles(): {
    points: THREE.Points;
    basePositions: Float32Array;
  } {
    const count = 32;
    const positions = new Float32Array(count * 3);
    const basePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 2.2 + ((i * 1.73) % 5.5);
      const bx = Math.cos(angle) * radius;
      const by = 0.8 + ((i * 0.67) % 2.4);
      const bz = Math.sin(angle) * radius * 0.72;
      positions[i * 3] = bx;
      positions[i * 3 + 1] = by;
      positions[i * 3 + 2] = bz;
      basePositions[i * 3] = bx;
      basePositions[i * 3 + 1] = by;
      basePositions[i * 3 + 2] = bz;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.particleTex,
      color: 0xffe07d,
      size: 0.34,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.userData.noOutline = true;
    return { points, basePositions };
  }

  private createStarfieldParticles(): THREE.Points {
    const count = 64;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.27;
      const radius = 10 + ((i * 2.31) % 14);
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 8.5 + ((i * 1.17) % 8.5);
      positions[i * 3 + 2] = Math.sin(angle) * radius - 3.5;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.particleTex,
      color: 0xeef2ff,
      size: 0.48,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.userData.noOutline = true;
    return points;
  }

  private async loadHeroModels(): Promise<void> {
    // 1. Playable Owl Herbalist
    const owlPromise = loadStyledGlb('owl_herbalist.glb', this.toonMap, {
      thickness: 0.028,
    }).then((owl) => {
      if (this.disposed) {
        disposeObject3D(owl);
        return;
      }
      tagInteractiveRecursive(owl, 'isOwl', true);
      this.owlContainer.add(owl);
    });

    // 2. Cat-with-a-Cart Decor Stall (strictly auto-fitted inside 1.66 x 1.66 AABB, dynamically repositioned)
    const cartPromise = loadStyledGlb('cat_cart.glb', this.toonMap, {
      thickness: 0.03,
    }).then((cart) => {
      if (this.disposed) {
        disposeObject3D(cart);
        return;
      }
      const cartWrapper = new THREE.Group();
      cartWrapper.name = 'prop_cat_cart_wrapper';
      this.fitObjectToBox(
        cart,
        { width: 2.35, depth: 2.15, maxHeight: 2.45, margin: 1.0 },
        -0.52
      );
      cartWrapper.add(cart);
      const cartBox = this.computeContentBox(cart);
      const cartLabel = this.createStationLabelSprite('Decor Shop');
      const cartAspect = (cartLabel.userData.aspect as number) || 3.3;
      cartLabel.scale.set(0.23 * cartAspect, 0.23, 1);
      cartLabel.position.set(0, (cartBox.isEmpty() ? 2.2 : cartBox.max.y) + 0.28, 0.16);
      cartWrapper.add(cartLabel);
      const side = getSideStationPositions(this.currentSlotsPerFloor, this.currentPlotTier);
      cartWrapper.position.set(side.catCartX, 0, side.catCartZ);
      tagInteractiveRecursive(cartWrapper, 'stationId', 'cat_cart_shop');
      this.worldGroup.add(cartWrapper);
      this.catCartGroup = cartWrapper;
    });

    // 3. Animal-Crossing-style Puffy Woodland Trees (3 Blender variants) framing the Hotel & patio
    const treePlacements: { pos: [number, number, number]; scale: number; rotY: number }[] = [
      { pos: [-7.4, 0, -4.6], scale: 1.22, rotY: 0.4 },
      { pos: [7.4, 0, -4.6], scale: 1.18, rotY: -0.7 },
      { pos: [-9.2, 0, 0.8], scale: 1.02, rotY: 1.3 },
      { pos: [9.2, 0, 0.9], scale: 1.06, rotY: -1.4 },
      { pos: [-8.2, 0, 6.0], scale: 0.9, rotY: 2.1 },
      { pos: [8.2, 0, 6.0], scale: 0.94, rotY: -2.2 },
      { pos: [-6.4, 0, -7.2], scale: 1.28, rotY: 0.9 },
      { pos: [6.4, 0, -7.2], scale: 1.24, rotY: -0.9 },
    ];
    const treeVariants = ['nature_tree_1.glb', 'nature_tree_2.glb', 'nature_tree_3.glb'] as const;

    const treePromises = treePlacements.map((cfg, idx) =>
      loadStyledGlb(treeVariants[idx % treeVariants.length], this.toonMap, {
        thickness: 0.035,
      }).then((tree) => {
        if (this.disposed) {
          disposeObject3D(tree);
          return;
        }
        tree.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
        tree.scale.setScalar(cfg.scale);
        tree.rotation.y = cfg.rotY;
        this.worldGroup.add(tree);
        this.trees.push({ group: tree, basePos: [...cfg.pos], phase: idx * 0.9 });
        this.repositionPerimeterProps(this.currentSlotsPerFloor, this.currentPlotTier);
      })
    );

    // 4. Smooth Garden Boulders (2 Blender variants) framing the meadow edges
    const rockPlacements: {
      file: 'nature_rock_1.glb' | 'nature_rock_2.glb';
      pos: [number, number, number];
      scale: number;
      rotY: number;
    }[] = [
      { file: 'nature_rock_1.glb', pos: [-7.5, 0, 1.4], scale: 0.85, rotY: 0.5 },
      { file: 'nature_rock_2.glb', pos: [7.5, 0, 1.8], scale: 0.8, rotY: -0.8 },
      { file: 'nature_rock_2.glb', pos: [-6.8, 0, 5.2], scale: 0.78, rotY: 1.2 },
      { file: 'nature_rock_1.glb', pos: [6.8, 0, 5.2], scale: 0.82, rotY: -1.1 },
      { file: 'nature_rock_1.glb', pos: [-5.5, 0, -5.2], scale: 0.9, rotY: 0.3 },
      { file: 'nature_rock_2.glb', pos: [5.5, 0, -5.2], scale: 0.88, rotY: -0.4 },
    ];

    const rockPromises = rockPlacements.map((cfg) =>
      loadStyledGlb(cfg.file, this.toonMap, { thickness: 0.024 }).then((rock) => {
        if (this.disposed) {
          disposeObject3D(rock);
          return;
        }
        rock.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
        rock.scale.setScalar(cfg.scale);
        rock.rotation.y = cfg.rotY;
        this.worldGroup.add(rock);
        this.rocks.push({ group: rock, basePos: [...cfg.pos] });
        this.repositionPerimeterProps(this.currentSlotsPerFloor, this.currentPlotTier);
      })
    );

    await Promise.allSettled([
      owlPromise,
      cartPromise,
      ...treePromises,
      ...rockPromises,
    ]);
  }

  private repositionPerimeterProps(slotsPerFloor: number, plotTier: number): void {
    const metrics = computeHotelWidthMetrics(slotsPerFloor);
    const spec = getCafePlotSpec(plotTier);
    const extraX = Math.max(
      0,
      spec.halfWidth - 5.6,
      Math.abs(metrics.elevatorMinX) - 4.95,
      metrics.lobbyMaxX - 4.5
    );
    const extraZ = Math.max(0, spec.maxZ - 5.2);

    for (const tree of this.trees) {
      const [bx, by, bz] = tree.basePos;
      let sx = bx < 0 ? bx - extraX : bx + extraX;
      // Keep left-side woodland trees well clear of the rebuilt elevator shaft (zero leaf clipping!)
      if (bx < 0 && bz < 0) {
        sx = Math.min(sx, metrics.elevatorMinX - 2.35);
      }
      const sz = bz > 0 ? bz + extraZ : bz;
      tree.group.position.set(sx, by, sz);
    }
    for (const rock of this.rocks) {
      const [bx, by, bz] = rock.basePos;
      const sx = bx < 0 ? bx - extraX : bx + extraX;
      const sz = bz > 0 ? bz + extraZ : bz;
      rock.group.position.set(sx, by, sz);
    }
  }

  private repositionSideStations(slotsPerFloor: number, plotTier: number): void {
    const side = getSideStationPositions(slotsPerFloor, plotTier);
    const trash = getOutdoorTrashPosition(slotsPerFloor);
    if (this.herbGardenGroup) {
      this.herbGardenGroup.position.set(side.herbGardenX, 0, side.herbGardenZ);
    }
    if (this.apothecaryGroup) {
      this.apothecaryGroup.position.set(side.apothecaryX, 0, side.apothecaryZ);
    }
    if (this.catCartGroup) {
      this.catCartGroup.position.set(side.catCartX, 0, side.catCartZ);
    }
    if (this.breathingLanternGroup) {
      this.breathingLanternGroup.position.set(side.lanternX, 0, side.frontZ);
    }
    if (this.journalTableGroup) {
      this.journalTableGroup.position.set(side.journalX, 0, side.frontZ);
    }
    if (String(slotsPerFloor) !== this.lecternSlotsKey) {
      this.buildCheckInLectern();
    } else if (this.checkInLecternGroup) {
      const [lx, ly, lz] = this.getCheckInLecternPosition(slotsPerFloor);
      this.checkInLecternGroup.position.set(lx, ly, lz);
    }
    if (this.outdoorTrashGroup) {
      this.outdoorTrashGroup.position.set(trash.x, 0, trash.z);
    }
    this.breathingLanternLight.position.set(side.lanternX, 1.6, side.frontZ);

    const steamAttr = this.steamPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < steamAttr.count; i++) {
      this.steamBasePositions[i * 3] = side.lanternX + Math.sin(i * 2.1) * 0.22;
      this.steamBasePositions[i * 3 + 2] = side.frontZ + Math.cos(i * 1.7) * 0.22;
    }

    this.syncStationProximityRings(slotsPerFloor, plotTier);
    this.repositionPerimeterProps(slotsPerFloor, plotTier);
  }

  private getVisualTablePosition(
    idx: number,
    pos: [number, number, number]
  ): [number, number, number] {
    if (idx === 1) {
      return [pos[0], 0.06, pos[2]];
    }
    return [pos[0], pos[1], pos[2]];
  }

  private syncCafeTables(plotTier: number): void {
    const positions = getDynamicCafeTablePositions(plotTier, this.currentSlotsPerFloor);
    // Remove extra tables if plot shrunk
    while (this.cafeTableGroups.length > positions.length) {
      const removed = this.cafeTableGroups.pop();
      if (removed) {
        this.cafeTablesRoot.remove(removed);
        disposeObject3D(removed);
      }
    }
    // Mount missing tables (3 base + 2 per expansion tier)
    for (let idx = 0; idx < positions.length; idx++) {
      const [vx, baseY, vz] = this.getVisualTablePosition(idx, positions[idx]);
      let container = this.cafeTableGroups[idx];
      if (!container) {
        container = new THREE.Group();
        container.position.set(vx, baseY, vz);
        container.rotation.y = idx === 1 ? 0 : vx < 0 ? 0.25 : -0.25;
        const fallbackTable = this.createIndoorLobbyTable();
        container.add(fallbackTable);
        this.cafeTablesRoot.add(container);
        this.cafeTableGroups.push(container);
        void this.swapInBlenderProp(container, fallbackTable, 'prop_table_stool.glb', {
          position: [0, 0, 0],
          fitToBox:
            idx === 1
              ? { width: 1.34, depth: 0.96, maxHeight: 1.05, margin: 1.0 }
              : { width: 1.56, depth: 1.24, maxHeight: 1.05, margin: 1.0 },
          thickness: 0.022,
        });
      } else {
        container.position.set(vx, baseY, vz);
      }
    }
  }

  public syncCafePlot(plotTier: number, slotsPerFloor: number): void {
    const nextPlotTier = Math.max(0, Math.floor(Number.isFinite(plotTier) ? plotTier : 0));
    const nextSlots = Math.max(3, Math.floor(Number.isFinite(slotsPerFloor) ? slotsPerFloor : 4));
    const nextKey = `pt:${nextPlotTier}:s:${nextSlots}`;
    if (nextKey === this.plotStructureKey) return;

    this.currentPlotTier = nextPlotTier;
    this.currentSlotsPerFloor = nextSlots;
    this.plotStructureKey = nextKey;

    this.buildPerimeterFence(nextPlotTier, nextSlots);
    this.repositionSideStations(nextSlots, nextPlotTier);
    this.syncCafeTables(nextPlotTier);
    this.buildTerraceGridOverlay(nextPlotTier);
    this.buildAnchorMarkers(nextSlots, nextPlotTier);
    this.refreshGridCellMaterials();

    // Refresh build markers visibility & re-mount decor cleanly against updated dynamic hooks/tables
    this.updateBuildMode(
      this.isBuildMode,
      this.selectedBuildDecorId,
      this.currentPlacedDecor,
      this.buildRotation,
      this.currentPlacedGridDecor,
      this.buildRotationDeg
    );
    void this.syncPlacedDecor(this.currentPlacedDecor);
    void this.syncPlacedGridDecor(this.currentPlacedGridDecor);
  }

  public setDayCycleMode(mode: DayCycleMode): void {
    this.dayCycleMode = mode;
    if (mode === 'realtime') {
      this.cycleHour = getRealtimeHour();
    }
    this.lastReportedCycleAt = -999;
    this.lastReportedPhase = '';
    if (this.onCycleHourChange) {
      const sample = sampleDayNightLighting(this.cycleHour);
      this.lastReportedPhase = sample.phase;
      this.onCycleHourChange(this.cycleHour);
    }
  }

  public setCycleHour(hour: number): void {
    this.cycleHour = normalizeCycleHour(hour);
  }

  public getCycleHour(): number {
    return this.cycleHour;
  }

  public setOnCycleHourChange(cb: ((hour: number) => void) | null): void {
    this.onCycleHourChange = cb;
    if (cb) {
      const sample = sampleDayNightLighting(this.cycleHour);
      this.lastReportedCycleAt = -999;
      this.lastReportedPhase = sample.phase;
      cb(this.cycleHour);
    }
  }

  public setLightingMode(_mode: LightingMode): void {
    // Backwards-compatible no-op: lighting is driven continuously by dayNightCycle.
  }

  public setBedtimeLocked(locked: boolean): void {
    this.bedtimeLocked = locked;
  }

  public setGardenBloomStage(stage: number): void {
    this.targetBloomStage = Math.max(0, Math.min(MAX_GARDEN_PLOTS, Math.floor(stage)));
  }

  public syncPlayer(player: PlayerWorldState, elapsedSec: number): void {
    if (this.bedtimeLocked) {
      return;
    }

    this.owlContainer.position.x = player.x;
    this.owlContainer.position.z = player.z;
    this.owlContainer.rotation.y = player.yaw;

    if (player.isMoving) {
      const waddle = Math.sin(elapsedSec * 12);
      this.owlContainer.position.y = Math.abs(waddle) * 0.09;
      this.owlContainer.rotation.z = waddle * 0.07;
    } else {
      const breathe = Math.sin(elapsedSec * 2.4) * 0.018;
      this.owlContainer.position.y = Math.max(0, breathe);
      this.owlContainer.rotation.z *= 0.85;
    }

    // Show crisp low kitchen station labels when active shift OR Owl is within 2.6u of Brew Bar
    const bar = getBrewBarLayout(this.currentSlotsPerFloor);
    const clampedX = Math.max(bar.counterMinX, Math.min(bar.counterMaxX, player.x));
    const clampedZ = Math.max(bar.counterMinZ, Math.min(bar.counterMaxZ, player.z));
    const distToBar = Math.hypot(player.x - clampedX, player.z - clampedZ);
    const nearNow = distToBar <= 2.6;
    if (nearNow !== this.playerNearBrewBar) {
      this.playerNearBrewBar = nearNow;
      this.updateKitchenLabelVisibility();
    }
  }

  private updateKitchenLabelVisibility(): void {
    const show = this.activeShiftMode || this.playerNearBrewBar;
    for (const label of this.kitchenStationLabels) {
      label.visible = show;
      const mat = label.material as THREE.SpriteMaterial;
      mat.opacity = show ? 0.95 : 0;
    }
  }

  private createStationLabelSprite(text: string): THREE.Sprite {
    const height = 96;
    const font = '800 44px system-ui, -apple-system, sans-serif';
    const measureCanvas = document.createElement('canvas');
    const measureCtx = measureCanvas.getContext('2d');
    let textWidth = text.length * 26;
    if (measureCtx) {
      measureCtx.font = font;
      textWidth = measureCtx.measureText(text).width;
    }
    const width = Math.max(180, Math.ceil(textWidth + 84));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      const padX = 10;
      const padY = 10;
      const pillW = width - padX * 2;
      const pillH = height - padY * 2 - 4;
      const r = pillH * 0.5;
      // Subtle espresso storybook drop shadow
      ctx.fillStyle = 'rgba(59, 38, 28, 0.35)';
      ctx.beginPath();
      ctx.roundRect(padX, padY + 4, pillW, pillH, r);
      ctx.fill();
      // Warm cream pill with crisp dark espresso border
      ctx.fillStyle = '#FFFBF0';
      ctx.strokeStyle = '#4A3525';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.roundRect(padX, padY, pillW, pillH, r);
      ctx.fill();
      ctx.stroke();
      ctx.font = font;
      ctx.fillStyle = '#3B261C';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, width / 2, padY + pillH / 2 + 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    });
    const aspect = width / height;
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.16 * aspect, 0.16, 1);
    sprite.renderOrder = 10;
    sprite.userData.aspect = aspect;
    sprite.userData.noOutline = true;
    sprite.userData.noToonConvert = true;
    return sprite;
  }

  public setActiveShiftMode(active: boolean): void {
    this.activeShiftMode = active;
    if (active) {
      const legacyRing = this.stationRings.get('brew_counter');
      if (legacyRing) legacyRing.visible = false;
      if (this.brewBeaconRing) this.brewBeaconRing.visible = false;
    } else {
      const legacyRing = this.stationRings.get('brew_counter');
      if (legacyRing) legacyRing.visible = true;
    }
    this.updateKitchenLabelVisibility();
  }

  public setTowerOverlayVisible(visible: boolean): void {
    this.isTowerFocusActive = visible;
    if (this.borderlineGroup) {
      this.borderlineGroup.visible = visible;
    }
  }

  public highlightNearestStation(nearestId: StationId | null, elapsedSec: number): void {
    for (const [id, ring] of this.stationRings.entries()) {
      if (this.activeShiftMode && id === 'brew_counter') {
        ring.visible = false;
        continue;
      }
      ring.visible = true;
      const mat = ring.material as THREE.MeshBasicMaterial;
      if (id === nearestId) {
        const pulse = 1 + Math.sin(elapsedSec * 4.5) * 0.1;
        ring.scale.setScalar(pulse);
        mat.opacity = 0.62;
      } else {
        ring.scale.setScalar(1);
        mat.opacity = 0.2;
      }
    }
  }

  public updateBuildMode(
    buildMode: boolean,
    selectedDecorId: DecorItemId | null,
    placedDecor: Partial<Record<AnchorSlotId, DecorItemId>> = this.currentPlacedDecor,
    buildRotation: GridRotation = 0,
    placedGridDecor: readonly PlacedGridDecor[] = this.currentPlacedGridDecor,
    buildRotationDeg?: number
  ): void {
    const nextDeg = getDecorRotationDeg(buildRotation, buildRotationDeg);
    this.isBuildMode = buildMode;
    this.selectedBuildDecorId = selectedDecorId;
    this.buildRotationDeg = nextDeg;
    this.buildRotation = degToGridRotation(nextDeg);
    this.currentPlacedDecor = placedDecor;
    this.currentPlacedGridDecor = placedGridDecor;

    const selectedItem = selectedDecorId ? getDecorById(selectedDecorId) : undefined;
    const isHanging = selectedItem?.category === 'hanging';
    const isTabletop = selectedItem?.category === 'tabletop';
    const isRemoveMode = buildMode && !selectedDecorId;
    const showGrid = buildMode && !isHanging;

    this.gridOverlayRoot.visible = showGrid;
    if (showGrid) {
      this.refreshGridCellMaterials();
      void this.ensureGhostModel(selectedItem ? selectedDecorId : null);
      if (!selectedItem) {
        this.clearGridHover(false);
      } else {
        this.lastHoverKey = '';
        if (this.lastHoveredCoord) {
          this.applyGridHoverAt(this.lastHoveredCoord);
        }
      }
    } else {
      this.clearGridHover(false);
      void this.ensureGhostModel(null);
    }

    const showAnyMarker = buildMode && (isHanging || isTabletop || isRemoveMode);
    this.buildMarkersRoot.visible = showAnyMarker;
    for (const marker of this.buildMarkers.values()) {
      const occupied = Boolean(placedDecor[marker.slotId]);
      if (isHanging) {
        marker.group.visible = marker.category === 'hanging';
        marker.ringMat.color.setHex(occupied ? 0xd96b52 : 0xffd15c);
        marker.discMat.color.setHex(occupied ? 0xffd4c9 : 0xfff3b0);
      } else if (isTabletop) {
        marker.group.visible = marker.category === 'tabletop';
        marker.ringMat.color.setHex(occupied ? 0xd96b52 : 0x6fb07b);
        marker.discMat.color.setHex(occupied ? 0xffd4c9 : 0xd8f5dc);
      } else if (isRemoveMode) {
        marker.group.visible = occupied;
        marker.ringMat.color.setHex(0xd96b52);
        marker.discMat.color.setHex(0xffd4c9);
      } else {
        marker.group.visible = false;
      }
    }
  }

  public setBrewStationBeacon(active: boolean): void {
    this.brewBeaconActive = active;
    if (!active && this.brewBeaconRing) {
      this.brewBeaconRing.visible = false;
    }
  }

  /**
   * Mounts anchored decor directly onto overhead café fascia hooks (`hanging`)
   * with gentle breeze sway (NO ground pole!) or directly on tabletop/counter discs
   * (`tabletop`, NO wooden stump!).
   */
  public async syncPlacedDecor(
    placedDecor: Partial<Record<AnchorSlotId, DecorItemId>>
  ): Promise<void> {
    this.currentPlacedDecor = placedDecor;
    const token = ++this.decorSyncToken;
    const dynamicSlots = getDynamicAnchorSlots(this.currentSlotsPerFloor, this.currentPlotTier);
    const slotById = new Map(dynamicSlots.map((s) => [s.id, s]));

    // Remove stale or changed mounts
    for (const [slotId, mounted] of Array.from(this.mountedDecor.entries())) {
      const incoming = placedDecor[slotId];
      if (!incoming || incoming !== mounted.decorId) {
        this.decorRoot.remove(mounted.group);
        disposeObject3D(mounted.group);
        this.mountedDecor.delete(slotId);
      }
    }

    const tasks: Promise<void>[] = [];
    for (const [slotIdRaw, decorId] of Object.entries(placedDecor)) {
      if (!decorId) continue;
      const slotId = slotIdRaw as AnchorSlotId;
      const slot = slotById.get(slotId) ?? getAnchorById(slotId);
      const item = getDecorById(decorId);
      if (!slot || !item) continue;

      const existing = this.mountedDecor.get(slotId);
      if (existing && existing.decorId === decorId) {
        existing.group.position.set(slot.position[0], slot.position[1], slot.position[2]);
        continue;
      }

      const task = loadDecorAsset(
        item,
        this.toonMap,
        item.category === 'hanging' ? 0.02 : 0.018
      ).then((loaded) => {
        if (this.disposed || token !== this.decorSyncToken) {
          disposeObject3D(loaded);
          return;
        }
        const wrapper = new THREE.Group();
        wrapper.position.set(slot.position[0], slot.position[1], slot.position[2]);
        wrapper.rotation.y = slot.rotationY;

        const box = this.computeContentBox(loaded);
        const hasBox = !box.isEmpty();
        const cx = hasBox ? (box.min.x + box.max.x) * 0.5 : 0;
        const cz = hasBox ? (box.min.z + box.max.z) * 0.5 : 0;

        let hangingPivot: THREE.Object3D | undefined;
        if (slot.category === 'hanging') {
          // Keep hanging star lanterns/ornaments compact so they never clip sconces or brew markers
          const maxHangingHeight = 0.42;
          if (hasBox) {
            const boxH = box.max.y - box.min.y;
            if (boxH > maxHangingHeight) {
              loaded.scale.multiplyScalar(maxHangingHeight / boxH);
            }
          }
          const scaledBox = this.computeContentBox(loaded);
          const hasScaledBox = !scaledBox.isEmpty();
          const scx = hasScaledBox ? (scaledBox.min.x + scaledBox.max.x) * 0.5 : 0;
          const scz = hasScaledBox ? (scaledBox.min.z + scaledBox.max.z) * 0.5 : 0;
          const smaxY = hasScaledBox ? scaledBox.max.y : 0;
          // Hang directly flush from the fascia beam at Y=0 local (NO ground pole!)
          hangingPivot = new THREE.Group();
          loaded.position.set(-scx, -smaxY, -scz);
          hangingPivot.add(loaded);
          wrapper.add(hangingPivot);
        } else {
          // Sit flush on tabletop / brew bar / ground (NO wooden stump!)
          const minY = hasBox ? box.min.y : 0;
          loaded.position.set(-cx, -minY, -cz);
          wrapper.add(loaded);
        }

        tagInteractiveRecursive(wrapper, 'anchorSlotId', slotId);
        this.decorRoot.add(wrapper);
        this.mountedDecor.set(slotId, {
          decorId,
          group: wrapper,
          hangingPivot,
          swayPhase: slot.position[0] * 0.8 + slot.position[2] * 0.5,
          isHanging: slot.category === 'hanging',
          baseRotY: slot.rotationY,
        });
      });
      tasks.push(task);
    }

    await Promise.allSettled(tasks);
  }

  private createIndoorLobbyTable(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'prop_indoor_lobby_table';
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6238 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6e4226 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xfbf3df });

    // Round wooden bistro tabletop (NO umbrella so it fits cleanly under Floor 2)
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.54, 0.08, 16),
      woodMat
    );
    top.name = 'indoor_table_top';
    top.position.y = 0.74;
    group.add(top);

    // Small cream linen runner centerpiece (offset above tabletop to prevent z-fighting)
    const doily = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.015, 14),
      clothMat
    );
    doily.name = 'indoor_table_doily';
    doily.position.y = 0.79;
    group.add(doily);

    // Pedestal leg & cross base
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.1, 0.64, 10),
      darkWoodMat
    );
    leg.name = 'indoor_table_leg';
    leg.position.y = 0.38;
    group.add(leg);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.06, 12),
      darkWoodMat
    );
    base.name = 'indoor_table_base';
    base.position.y = 0.03;
    group.add(base);

    // Two cozy wooden stools flanking the table
    for (const sx of [-0.72, 0.72]) {
      const seat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.18, 0.07, 12),
        woodMat
      );
      seat.name = sx < 0 ? 'indoor_stool_left_seat' : 'indoor_stool_right_seat';
      seat.position.set(sx, 0.455, 0.08);
      group.add(seat);

      const stoolLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.08, 0.42, 8),
        darkWoodMat
      );
      stoolLeg.name = sx < 0 ? 'indoor_stool_left_leg' : 'indoor_stool_right_leg';
      stoolLeg.position.set(sx, 0.21, 0.08);
      group.add(stoolLeg);
    }

    applyThickToonOutline(group, this.toonMap, { thickness: 0.02 });
    return group;
  }

  private createTeacupProp(): THREE.Group {
    const cup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.085, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: 0xfbf6ec })
    );
    body.position.y = 0.08;
    cup.add(body);

    const tea = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.02, 12),
      new THREE.MeshStandardMaterial({
        color: 0xdca049,
        emissive: 0xc2812e,
        emissiveIntensity: 0.25,
      })
    );
    tea.position.y = 0.155;
    cup.add(tea);

    // Cute stylized steam wisps above the served teacup
    const wisp1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 6),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.55,
      })
    );
    wisp1.position.set(-0.02, 0.28, 0);
    wisp1.userData.noOutline = true;
    wisp1.userData.noToonConvert = true;
    wisp1.userData.isSteamWisp = true;
    cup.add(wisp1);

    const wisp2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 6),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.42,
      })
    );
    wisp2.position.set(0.03, 0.4, 0.01);
    wisp2.userData.noOutline = true;
    wisp2.userData.noToonConvert = true;
    wisp2.userData.isSteamWisp = true;
    cup.add(wisp2);

    applyThickToonOutline(cup, this.toonMap, { thickness: 0.014 });
    return cup;
  }

  private getSeatLayout(tableIndex: number): {
    pos: [number, number, number];
    rotY: number;
    cupPos: [number, number, number];
  } {
    if (tableIndex === -1) return VISITOR_SEAT_LAYOUT['-1'];
    const tables = getDynamicCafeTablePositions(this.currentPlotTier, this.currentSlotsPerFloor);
    const tPos = tables[tableIndex];
    if (tPos) {
      const isWest = tPos[0] < 0;
      return {
        pos: [tPos[0] + (isWest ? 0.85 : -0.85), 0, tPos[2] + 0.1],
        rotY: isWest ? -1.45 : 1.45,
        cupPos: [tPos[0] + (isWest ? 0.25 : -0.25), 0.78, tPos[2] + 0.02],
      };
    }
    return VISITOR_SEAT_LAYOUT['0'];
  }

  private positionVisitorForPhase(
    record: ActiveVisitorRecord,
    dt: number,
    elapsedSec: number,
    snapRotation = false
  ): void {
    const seat = this.getSeatLayout(record.tableIndex);
    this.tempSeatPos.set(seat.pos[0], seat.pos[1], seat.pos[2]);
    this.tempWaypoint.set(seat.pos[0] * 0.45, 0, 4.35);

    const rotAlpha = snapRotation ? 1 : 1 - Math.exp(-10 * dt);

    if (record.phase === 'walking_in') {
      const progress = clamp01(record.phaseElapsedSec / WALK_IN_DURATION_SEC);
      const u = smoothstep01(progress);
      const walkYaw = sampleWalkPath(
        BOTTOM_ENTRANCE,
        this.tempWaypoint,
        this.tempSeatPos,
        u,
        this.tempWalkPos
      );

      const hopEnvelope = Math.min(1, (1 - progress) * 6);
      const hop = Math.abs(Math.sin(record.phaseElapsedSec * 10)) * 0.14 * hopEnvelope;
      record.group.position.set(
        this.tempWalkPos.x,
        record.baseY + hop,
        this.tempWalkPos.z
      );

      const targetYaw = progress > 0.88 ? seat.rotY : walkYaw;
      record.group.rotation.y = lerpAngle(
        record.group.rotation.y,
        targetYaw,
        rotAlpha
      );
      record.group.rotation.z =
        Math.sin(record.phaseElapsedSec * 10) * 0.055 * hopEnvelope;
    } else if (
      record.phase === 'seated_unordered' ||
      record.phase === 'seated_ordered'
    ) {
      const bobAmp = record.phase === 'seated_unordered' ? 0.045 : 0.025;
      const bobSpeed = record.phase === 'seated_unordered' ? 3.2 : 2.3;
      const bob = Math.sin(elapsedSec * bobSpeed + record.phaseOffset) * bobAmp;
      record.group.position.set(
        seat.pos[0],
        record.baseY + Math.max(0, bob),
        seat.pos[2]
      );
      record.group.rotation.y = lerpAngle(
        record.group.rotation.y,
        seat.rotY,
        rotAlpha
      );
      record.group.rotation.z *= 0.85;
    } else if (record.phase === 'leaving_happy') {
      if (record.phaseElapsedSec < SIP_DELIGHT_SEC) {
        const bounce = Math.abs(Math.sin(record.phaseElapsedSec * 6.5)) * 0.09;
        record.group.position.set(
          seat.pos[0],
          record.baseY + bounce,
          seat.pos[2]
        );
        record.group.rotation.y = lerpAngle(
          record.group.rotation.y,
          seat.rotY,
          rotAlpha
        );
        record.group.rotation.z =
          Math.sin(record.phaseElapsedSec * 6.5) * 0.05;
      } else {
        const walkTime = record.phaseElapsedSec - SIP_DELIGHT_SEC;
        const progress = clamp01(walkTime / WALK_OUT_DURATION_SEC);
        const u = smoothstep01(progress);
        const exitYaw = sampleWalkPath(
          this.tempSeatPos,
          this.tempWaypoint,
          BOTTOM_ENTRANCE,
          u,
          this.tempWalkPos
        );
        const hop = Math.abs(Math.sin(walkTime * 10)) * 0.14;
        record.group.position.set(
          this.tempWalkPos.x,
          record.baseY + hop,
          this.tempWalkPos.z
        );
        record.group.rotation.y = lerpAngle(
          record.group.rotation.y,
          exitYaw,
          rotAlpha
        );
        record.group.rotation.z = Math.sin(walkTime * 10) * 0.055;
      }
    } else if (record.phase === 'leaving_timeout') {
      if (record.phaseElapsedSec < TIMEOUT_POLITE_PAUSE_SEC) {
        const swayPhase =
          (record.phaseElapsedSec / TIMEOUT_POLITE_PAUSE_SEC) * Math.PI * 2;
        const turnYaw = Math.atan2(
          this.tempWaypoint.x - seat.pos[0],
          this.tempWaypoint.z - seat.pos[2]
        );
        record.group.position.set(seat.pos[0], record.baseY, seat.pos[2]);
        record.group.rotation.y = lerpAngle(
          record.group.rotation.y,
          turnYaw,
          1 - Math.exp(-5 * dt)
        );
        record.group.rotation.z = Math.sin(swayPhase) * 0.06;
      } else {
        const walkTime = record.phaseElapsedSec - TIMEOUT_POLITE_PAUSE_SEC;
        const walkDuration = Math.max(
          0.1,
          WALK_OUT_DURATION_SEC - TIMEOUT_POLITE_PAUSE_SEC
        );
        const progress = clamp01(walkTime / walkDuration);
        const u = smoothstep01(progress);
        const exitYaw = sampleWalkPath(
          this.tempSeatPos,
          this.tempWaypoint,
          BOTTOM_ENTRANCE,
          u,
          this.tempWalkPos
        );
        const hop = Math.abs(Math.sin(walkTime * 8.5)) * 0.1;
        record.group.position.set(
          this.tempWalkPos.x,
          record.baseY + hop,
          this.tempWalkPos.z
        );
        record.group.rotation.y = lerpAngle(
          record.group.rotation.y,
          exitYaw,
          rotAlpha
        );
        record.group.rotation.z = Math.sin(walkTime * 8.5) * 0.04;
      }
    }

    record.bubbleAnchor.set(
      record.group.position.x,
      record.baseY + record.bubbleHeight,
      record.group.position.z
    );
  }

  /**
   * Synchronizes active café guests across their walk-in, seated, sip-delight,
   * and walk-out lifecycle phases, cleanly disposing removed guest meshes.
   */
  public async syncActiveGuests(
    guests: readonly ActiveGuestOrder[]
  ): Promise<void> {
    const incomingIds = new Set(guests.map((g) => g.id));
    this.activeGuestIds = incomingIds;

    const nextSnapshots = new Map<string, ActiveGuestOrder>();
    for (const guest of guests) {
      nextSnapshots.set(guest.id, guest);
    }
    this.latestGuestSnapshots = nextSnapshots;

    // 1. Remove guests that have exited the courtyard and dispose GPU resources
    for (const [orderId, record] of Array.from(this.activeVisitors.entries())) {
      if (!incomingIds.has(orderId)) {
        this.visitorsRoot.remove(record.group);
        disposeObject3D(record.group);
        if (record.cupGroup) {
          this.visitorsRoot.remove(record.cupGroup);
          disposeObject3D(record.cupGroup);
        }
        this.activeVisitors.delete(orderId);
        this.setGuestIndicator(orderId, null);
      }
    }

    const spawnTasks: Promise<void>[] = [];

    for (let i = 0; i < guests.length; i++) {
      const guest = guests[i];
      const seat = this.getSeatLayout(guest.tableIndex);
      const existing = this.activeVisitors.get(guest.id);

      if (existing) {
        existing.tableIndex = guest.tableIndex;
        existing.phase = guest.phase;
        existing.phaseElapsedSec = guest.phaseElapsedSec;

        if (guest.phase === 'leaving_happy' && !existing.cupGroup) {
          const cup = this.createTeacupProp();
          cup.position.set(seat.cupPos[0], seat.cupPos[1], seat.cupPos[2]);
          this.visitorsRoot.add(cup);
          existing.cupGroup = cup;
        }
        continue;
      }

      if (this.loadingVisitorIds.has(guest.id)) {
        continue;
      }

      this.loadingVisitorIds.add(guest.id);
      const visitorInfo = getVisitorInfo(guest.visitorId);
      const phaseOffset = i * 1.4;

      const task = loadStyledGlb(visitorInfo.modelFile, this.toonMap, {
        thickness: 0.026,
      })
        .then((group) => {
          this.loadingVisitorIds.delete(guest.id);

          if (
            this.disposed ||
            !this.activeGuestIds.has(guest.id) ||
            this.activeVisitors.has(guest.id)
          ) {
            disposeObject3D(group);
            return;
          }

          const latest = this.latestGuestSnapshots.get(guest.id) ?? guest;
          const latestSeat = this.getSeatLayout(latest.tableIndex);
          tagInteractiveRecursive(group, 'orderId', latest.id);
          this.visitorsRoot.add(group);

          let cupGroup: THREE.Group | null = null;
          if (latest.phase === 'leaving_happy') {
            cupGroup = this.createTeacupProp();
            cupGroup.position.set(
              latestSeat.cupPos[0],
              latestSeat.cupPos[1],
              latestSeat.cupPos[2]
            );
            this.visitorsRoot.add(cupGroup);
          }

          const bubbleHeight =
            latest.visitorId === 'hedgehog' ? 1.55 : 1.92;

          const record: ActiveVisitorRecord = {
            orderId: latest.id,
            visitorId: latest.visitorId,
            tableIndex: latest.tableIndex,
            phase: latest.phase,
            phaseElapsedSec: latest.phaseElapsedSec,
            group,
            cupGroup,
            baseY: latestSeat.pos[1],
            bubbleHeight,
            phaseOffset,
            bubbleAnchor: new THREE.Vector3(
              latestSeat.pos[0],
              latestSeat.pos[1] + bubbleHeight,
              latestSeat.pos[2]
            ),
          };

          this.positionVisitorForPhase(record, 0.016, 0, true);
          this.activeVisitors.set(latest.id, record);

          const pendingIndicator = this.desiredGuestIndicators.get(latest.id);
          if (pendingIndicator) {
            this.setGuestIndicator(latest.id, pendingIndicator);
          }
        })
        .catch(() => {
          this.loadingVisitorIds.delete(guest.id);
        });

      spawnTasks.push(task);
    }

    await Promise.allSettled(spawnTasks);
  }

  /**
   * @deprecated Use `syncActiveGuests` instead. Kept temporarily for backwards compatibility.
   */
  public async syncShiftOrders(orders: readonly VisitorOrder[]): Promise<void> {
    const adapted: ActiveGuestOrder[] = orders.map((order) => ({
      id: order.id,
      visitorId: order.visitorId,
      visitorName: order.visitorName,
      recipeId: order.recipeId,
      storyLine: order.storyLine,
      tableIndex: order.tableIndex === -1 ? 0 : order.tableIndex,
      phase: order.status === 'served' ? 'leaving_happy' : 'seated_ordered',
      phaseElapsedSec: 0,
      patienceTier: 'regular',
      elapsedSec: 0,
      maxSec: 120,
      fullRewardSec: 90,
      beansAwarded: 0,
      servedQuality: order.servedQuality,
    }));
    await this.syncActiveGuests(adapted);
  }

  public setGuestIndicator(visitorKey: string, s: IndicatorState | null): void {
    if (s === null) {
      this.desiredGuestIndicators.delete(visitorKey);
      const existing = this.guestIndicators.get(visitorKey);
      if (existing) {
        this.visitorsRoot.remove(existing.object);
        existing.dispose();
        this.guestIndicators.delete(visitorKey);
      }
      return;
    }

    this.desiredGuestIndicators.set(visitorKey, s);
    let indicator = this.guestIndicators.get(visitorKey);
    if (!indicator) {
      indicator = new GuestIndicator();
      this.visitorsRoot.add(indicator.object);
      this.guestIndicators.set(visitorKey, indicator);
    }
    indicator.setState(s);

    const visitor = this.activeVisitors.get(visitorKey);
    if (visitor) {
      indicator.object.position.copy(visitor.bubbleAnchor);
      indicator.object.visible = true;
    } else {
      const hotelGuest = this.hotelGuestMeshes.get(visitorKey);
      if (hotelGuest) {
        const yOff = getHotelGuestIndicatorYOffset(
          hotelGuest.userData.isReclining === true,
          hotelGuest.userData.reclinedHeight as number | undefined
        );
        indicator.object.position.set(
          hotelGuest.position.x,
          hotelGuest.position.y + yOff,
          hotelGuest.position.z
        );
        indicator.object.visible = hotelGuest.visible;
      } else {
        indicator.object.visible = false;
      }
    }
  }

  public setInteractPrompt(
    target: { x: number; y: number; z: number; label?: string } | null
  ): void {
    // Always hide the legacy single-letter sprite when using swap-in [E] Action pills
    this.interactPrompt.sprite.visible = false;

    if (!target) {
      this.interactPromptBasePos = null;
      this.stationIndicatorActive = false;
      this.stationIndicator.object.visible = false;
      return;
    }

    if (!this.interactPromptBasePos) {
      this.interactPromptBasePos = new THREE.Vector3(target.x, target.y, target.z);
    } else {
      this.interactPromptBasePos.set(target.x, target.y, target.z);
    }

    if (target.label && target.label.trim()) {
      this.stationIndicator.setState({ kind: 'interact', label: target.label.trim() });
      this.stationIndicator.object.position.copy(this.interactPromptBasePos);
      this.stationIndicator.object.visible = true;
      this.stationIndicatorActive = true;
    } else {
      this.stationIndicatorActive = false;
      this.stationIndicator.object.visible = false;
      this.interactPrompt.sprite.position.copy(this.interactPromptBasePos);
      this.interactPrompt.sprite.visible = true;
    }
  }

  public getVisitorBubbleAnchors(): VisitorBubbleAnchor[] {
    const list: VisitorBubbleAnchor[] = [];
    for (const record of this.activeVisitors.values()) {
      if (
        record.phase !== 'seated_unordered' &&
        record.phase !== 'seated_ordered'
      ) {
        continue;
      }
      list.push({
        orderId: record.orderId,
        phase: record.phase,
        worldPos: record.bubbleAnchor,
      });
    }
    return list;
  }

  /**
   * Attaches a visible steaming 3D teacup prop in front of the Owl and highlights
   * the target guest's café table with a pulsing golden ring while carrying a drink.
   */
  public setCarryingCup(carrying: CarryingCupState | null): void {
    if (!carrying) {
      if (this.carryingCupMesh) {
        this.owlContainer.remove(this.carryingCupMesh);
        disposeObject3D(this.carryingCupMesh);
        this.carryingCupMesh = null;
      }
      this.carryingTargetGuestId = null;
      this.carryingTargetRing.visible = false;
      return;
    }

    if (!this.carryingCupMesh) {
      const cup = this.createTeacupProp();
      cup.position.set(0, 0.72, 0.56);
      cup.scale.setScalar(1.18);
      this.owlContainer.add(cup);
      this.carryingCupMesh = cup;
    }

    this.carryingTargetGuestId = carrying.guestId;
    this.updateCarryingTargetRingPosition();
  }

  private updateCarryingTargetRingPosition(): void {
    if (!this.carryingTargetGuestId) {
      this.carryingTargetRing.visible = false;
      return;
    }
    const targetVisitor = this.activeVisitors.get(this.carryingTargetGuestId);
    if (!targetVisitor) {
      this.carryingTargetRing.visible = false;
      return;
    }
    const idx = targetVisitor.tableIndex;
    const dynamicTables = getDynamicCafeTablePositions(this.currentPlotTier, this.currentSlotsPerFloor);
    if (idx >= 0 && idx < dynamicTables.length) {
      const pos = dynamicTables[idx];
      this.carryingTargetRing.position.set(pos[0], 0.05, pos[2]);
      this.carryingTargetRing.visible = true;
    } else {
      const seat = this.getSeatLayout(idx);
      this.carryingTargetRing.position.set(seat.pos[0], 0.05, seat.pos[2]);
      this.carryingTargetRing.visible = true;
    }
  }

  /**
   * Returns recommended camera framing for `cameraFocus === 'tower'`
   * that pulls back and tilts to frame Floor 1 + all unlocked Hotel Tower floors
   * and full horizontal wing width (3..5 slots).
   */
  public getTowerCameraFraming(): {
    position: THREE.Vector3;
    lookAt: THREE.Vector3;
  } {
    const floors = Math.max(1, this.lastHotelState?.unlockedFloors ?? 1);
    const slots = Math.max(3, this.currentSlotsPerFloor);
    const widthBonus = Math.max(0, (slots - 4) * 1.65);
    const towerTopY = floors * HOTEL_FLOOR_HEIGHT;
    const midY = Math.max(2.2, towerTopY * 0.48);
    const pullbackZ = 10.6 + (floors - 1) * 2.15 + widthBonus * 1.35;
    const camY = midY + 3.2 + (floors - 1) * 0.55 + widthBonus * 0.3;
    return {
      position: new THREE.Vector3(0, camY, pullbackZ),
      lookAt: new THREE.Vector3(-0.2, midY, -3.2),
    };
  }

  public getExpandWingAnchor(): THREE.Vector3 | null {
    const slotXs = computeHotelSlotXs(this.currentSlotsPerFloor);
    const rightEdge = slotXs[slotXs.length - 1] + HOTEL_ROOM_WIDTH * 0.5;
    return new THREE.Vector3(rightEdge + 2.35, HOTEL_FLOOR_HEIGHT + 1.35, HOTEL_TOWER_Z + 0.65);
  }

  public getExpandShaftAnchor(): THREE.Vector3 | null {
    const floors = Math.max(2, this.lastHotelState?.unlockedFloors ?? 2);
    if (this.currentElevatorMaxFloor >= floors) return null;
    const elevX = computeHotelElevatorX(this.currentSlotsPerFloor);
    const topEnclosedY = this.currentElevatorMaxFloor * HOTEL_FLOOR_HEIGHT;
    return new THREE.Vector3(elevX, topEnclosedY + 1.25, HOTEL_TOWER_Z + 1.15);
  }

  private clearHotelBuildGhost(): void {
    if (this.hotelBuildGhostGroup) {
      this.hotelTowerRoot.remove(this.hotelBuildGhostGroup);
      disposeObject3D(this.hotelBuildGhostGroup);
      this.hotelBuildGhostGroup = null;
    }
    this.hotelBuildGhostTypeKey = null;
  }

  private ensureHotelBuildGhost(
    roomType: BuildableHotelRoomType | null
  ): THREE.Group | null {
    if (!roomType) {
      this.clearHotelBuildGhost();
      return null;
    }
    if (this.hotelBuildGhostGroup && this.hotelBuildGhostTypeKey === roomType) {
      return this.hotelBuildGhostGroup;
    }

    this.clearHotelBuildGhost();

    const syntheticRoom: HotelRoomSlot = {
      id: '__hotel_build_ghost__',
      floor: 2,
      slotIndex: 0,
      type: roomType,
      level: 1,
      needsFluff: false,
      occupantGuestId: null,
      quizBellActive: false,
      quizBellElapsedSec: 0,
      condition: 100,
      messLevel: 0,
      upkeepPerCycle: 0,
      totalEarned: 0,
      visitsCount: 0,
      statusLight: 'green',
    };

    const prevSteamLen = this.spaSteamGroups.length;
    const prevLaundryLen = this.laundryDrums.length;
    const prevTurntableLen = this.turntableDiscs.length;

    const ghost = this.buildHotelRoomBay(
      syntheticRoom,
      this.currentSlotsPerFloor,
      true
    );

    // Prevent ghost preview from registering animated props or fluff pillows
    this.spaSteamGroups.length = prevSteamLen;
    this.laundryDrums.length = prevLaundryLen;
    this.turntableDiscs.length = prevTurntableLen;
    this.fluffPillows.delete(syntheticRoom.id);

    // Strip Sprite labels, status orbs, lights, and outline meshes
    const toRemove: THREE.Object3D[] = [];
    ghost.traverse((obj) => {
      if (
        obj instanceof THREE.Sprite ||
        obj instanceof THREE.PointLight ||
        obj.name === 'hotel_status_orb' ||
        obj.userData?.isOutlineMesh === true
      ) {
        toRemove.push(obj);
      }
    });
    for (const obj of toRemove) {
      obj.parent?.remove(obj);
      disposeObject3D(obj);
    }

    // Clone all remaining mesh materials as 50%-opacity green-tinted ghosts
    ghost.traverse((obj) => {
      if (obj.userData && 'hotelRoomId' in obj.userData) {
        delete obj.userData.hotelRoomId;
      }
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.userData.noOutline = true;
      obj.userData.noToonConvert = true;

      const cloneGhostMat = (mat: THREE.Material): THREE.Material => {
        const cloned = mat.clone();
        cloned.transparent = true;
        cloned.opacity = 0.5;
        cloned.depthWrite = false;
        if ('emissive' in cloned && cloned.emissive instanceof THREE.Color) {
          cloned.emissive.setHex(0x2f9e5b);
          if ('emissiveIntensity' in cloned && typeof cloned.emissiveIntensity === 'number') {
            cloned.emissiveIntensity = 0.14;
          }
        }
        cloned.needsUpdate = true;
        return cloned;
      };

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(cloneGhostMat);
      } else if (obj.material) {
        obj.material = cloneGhostMat(obj.material);
      }
    });

    ghost.visible = false;
    this.hotelTowerRoot.add(ghost);
    this.hotelBuildGhostGroup = ghost;
    this.hotelBuildGhostTypeKey = roomType;
    return ghost;
  }

  public setHotelBuildHover(
    roomId: string | null,
    valid: boolean,
    previewRoomType?: BuildableHotelRoomType | null
  ): void {
    if (!roomId || !this.lastHotelState) {
      this.hotelBuildHoverMesh.visible = false;
      this.hotelBuildHoverFillMat.opacity = 0.28;
      if (this.hotelBuildGhostGroup) {
        this.hotelBuildGhostGroup.visible = false;
      }
      return;
    }
    const room = this.lastHotelState.rooms.find((r) => r.id === roomId);
    if (!room || room.floor < 2) {
      this.hotelBuildHoverMesh.visible = false;
      this.hotelBuildHoverFillMat.opacity = 0.28;
      if (this.hotelBuildGhostGroup) {
        this.hotelBuildGhostGroup.visible = false;
      }
      return;
    }
    const slotXs = computeHotelSlotXs(this.currentSlotsPerFloor);
    const slotX = slotXs[room.slotIndex] ?? 0;
    const baseY = (room.floor - 1) * HOTEL_FLOOR_HEIGHT;
    const hex = valid ? 0x5df29a : 0xd96b52;
    this.hotelBuildHoverFillMat.color.setHex(hex);
    this.hotelBuildHoverEdgeMat.color.setHex(hex);
    this.hotelBuildHoverMesh.position.set(slotX, baseY, HOTEL_TOWER_Z);
    this.hotelBuildHoverMesh.visible = true;

    if (valid && previewRoomType) {
      const ghost = this.ensureHotelBuildGhost(previewRoomType);
      if (ghost) {
        ghost.position.set(slotX, baseY, HOTEL_TOWER_Z);
        ghost.visible = true;
        this.hotelBuildHoverFillMat.opacity = 0.12;
        return;
      }
    }

    this.hotelBuildHoverFillMat.opacity = 0.28;
    if (this.hotelBuildGhostGroup) {
      this.hotelBuildGhostGroup.visible = false;
    }
  }

  /**
   * Renders persistent glowing emerald-green 3D borders around every empty
   * room slot while the player has selected a Hotel room blueprint to place.
   */
  public setHotelPlacementHighlight(active: boolean): void {
    this.hotelPlacementActive = active;
    if (!active || !this.lastHotelState) {
      this.hotelPlacementFramesRoot.visible = false;
      return;
    }
    const emptyRooms = this.lastHotelState.rooms.filter(
      (r) => r.floor >= 2 && r.type === null && r.floor <= this.lastHotelState!.unlockedFloors
    );
    const key = `${this.currentSlotsPerFloor}:${emptyRooms.map((r) => r.id).join(',')}`;
    if (key !== this.hotelPlacementFramesKey) {
      this.hotelPlacementFramesKey = key;
      for (const child of [...this.hotelPlacementFramesRoot.children]) {
        this.hotelPlacementFramesRoot.remove(child);
        disposeObject3D(child);
      }
      const slotXs = computeHotelSlotXs(this.currentSlotsPerFloor);
      const borderMat = new THREE.MeshBasicMaterial({
        color: 0x38c172,
        transparent: true,
        opacity: 0.92,
      });
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0x38c172,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });
      const bw = HOTEL_ROOM_WIDTH - 0.14;
      const bh = HOTEL_FLOOR_HEIGHT - 0.22;
      const thick = 0.085;
      const frontZ = HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.48;

      for (const room of emptyRooms) {
        const sx = slotXs[room.slotIndex] ?? 0;
        const by = (room.floor - 1) * HOTEL_FLOOR_HEIGHT + 0.1;
        const frame = new THREE.Group();
        frame.position.set(sx, by, frontZ);

        // Translucent green slot tint
        const fill = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), fillMat);
        fill.position.set(0, bh * 0.5, -0.02);
        frame.add(fill);

        // Thick crisp emerald-green front perimeter rails (top, bottom, left, right)
        const top = new THREE.Mesh(new THREE.BoxGeometry(bw + thick, thick, thick), borderMat);
        top.position.set(0, bh, 0);
        const bot = new THREE.Mesh(new THREE.BoxGeometry(bw + thick, thick, thick), borderMat);
        bot.position.set(0, 0, 0);
        const left = new THREE.Mesh(new THREE.BoxGeometry(thick, bh, thick), borderMat);
        left.position.set(-bw * 0.5, bh * 0.5, 0);
        const right = new THREE.Mesh(new THREE.BoxGeometry(thick, bh, thick), borderMat);
        right.position.set(bw * 0.5, bh * 0.5, 0);
        frame.add(top, bot, left, right);

        this.hotelPlacementFramesRoot.add(frame);
      }
    }
    this.hotelPlacementFramesRoot.visible = emptyRooms.length > 0;
  }

  private createElevatorFloorSprite(label: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#2B2017';
      ctx.beginPath();
      ctx.roundRect(8, 8, 112, 48, 16);
      ctx.fill();
      ctx.strokeStyle = '#F6C453';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#FFF5CC';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 64, 34);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.68, 0.34, 1);
    return sprite;
  }

  private createSocialBubbleSprite(text: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 68;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFBE7';
      ctx.beginPath();
      ctx.roundRect(8, 6, 240, 48, 22);
      ctx.fill();
      ctx.strokeStyle = '#4A3525';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = '#4A3525';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.slice(0, 20), 128, 31);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.25, 0.34, 1);
    return sprite;
  }

  private createDirtyMugProp(): THREE.Group {
    const g = new THREE.Group();
    const mugMat = new THREE.MeshStandardMaterial({ color: 0xe8dfd0 });
    const stainMat = new THREE.MeshStandardMaterial({ color: 0x5c3c28 });
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.095, 0.17, 10),
      mugMat
    );
    body.position.set(0, 0.085, 0);
    g.add(body);
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.092, 0.025, 10),
      stainMat
    );
    ring.position.set(0, 0.165, 0);
    g.add(ring);
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.016, 6, 8, Math.PI),
      mugMat
    );
    handle.position.set(0.1, 0.085, 0);
    handle.rotation.z = -Math.PI / 2;
    g.add(handle);
    return g;
  }

  private createHeldItemProp(item: Exclude<HeldItem, null>): THREE.Group {
    const g = new THREE.Group();
    if (item.kind === 'raw_base') {
      const hex = DRINK_BASE_COLOR_HEX[item.base] ?? 0xc4956a;
      const pouch = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.28, 0.14),
        new THREE.MeshStandardMaterial({ color: hex })
      );
      pouch.position.set(0, 0.14, 0);
      g.add(pouch);
      const label = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.1, 0.155),
        new THREE.MeshStandardMaterial({ color: 0xfbf4e4 })
      );
      label.position.set(0, 0.16, 0);
      g.add(label);
    } else if (item.kind === 'dirty_mug') {
      const mug = this.createDirtyMugProp();
      mug.scale.setScalar(1.25);
      g.add(mug);
    } else {
      const hex = DRINK_BASE_COLOR_HEX[item.base] ?? 0xd47452;
      const cup = this.createTeacupProp();
      cup.scale.setScalar(1.15);
      const liq = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.115, 0.04, 12),
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: item.steepStatus === 'perfect' ? hex : 0x000000,
          emissiveIntensity: item.steepStatus === 'perfect' ? 0.35 : 0,
        })
      );
      liq.position.set(0, 0.18, 0);
      cup.add(liq);
      if (item.modifiers.length > 0) {
        const garnishColor =
          item.modifiers[0] === 'oat_milk'
            ? 0xfff8eb
            : item.modifiers[0] === 'honey'
              ? 0xf4b841
              : item.modifiers[0] === 'ice'
                ? 0xb8e6f5
                : 0x89c48c;
        const modDot = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 8, 6),
          new THREE.MeshStandardMaterial({ color: garnishColor })
        );
        modDot.position.set(0, 0.22, 0);
        cup.add(modDot);
      }
      g.add(cup);
    }
    applyThickToonOutline(g, this.toonMap, { thickness: 0.014 });
    return g;
  }

  public syncKitchen(kitchen: KitchenState, elapsedSec: number): void {
    // 1. Update all active copper kettles (K1..K3, K4, K5) progress rings & steam
    for (let i = 0; i < this.kitchenKettles.length; i++) {
      const kVisual = this.kitchenKettles[i];
      const slot = kitchen.kettles[i];
      if (!slot) continue;

      const ratio = slot.targetSec > 0 ? clamp01(slot.elapsedSec / slot.targetSec) : 0;
      const isActive = slot.status !== 'empty';
      kVisual.ringBg.visible = isActive;
      kVisual.ringFill.visible = isActive;

      if (isActive) {
        if (slot.status === 'perfect') {
          kVisual.ringMat.color.setHex(0xf6c453);
          const pulse = 1 + Math.sin(elapsedSec * 7.5) * 0.14;
          kVisual.ringFill.scale.setScalar(pulse);
          kVisual.bodyMat.emissive.setHex(0xf6c453);
          kVisual.bodyMat.emissiveIntensity = 0.35 + Math.sin(elapsedSec * 7.5) * 0.22;
        } else if (slot.status === 'oversteeped') {
          kVisual.ringMat.color.setHex(0xe07b39);
          kVisual.ringFill.scale.setScalar(1.0);
          kVisual.bodyMat.emissive.setHex(0xb84a18);
          kVisual.bodyMat.emissiveIntensity = 0.28;
        } else {
          kVisual.ringMat.color.setHex(ratio < 0.45 ? 0xf6eed8 : 0x5ab877);
          kVisual.ringFill.scale.setScalar(1.0);
          kVisual.bodyMat.emissive.setHex(0x000000);
          kVisual.bodyMat.emissiveIntensity = 0;
        }

        const bucket = Math.round(ratio * 24);
        if (bucket !== kVisual.lastProgress || slot.status !== kVisual.lastStatus) {
          kVisual.lastProgress = bucket;
          kVisual.lastStatus = slot.status;
          const arc = slot.status === 'brewing' ? Math.max(0.08, ratio * Math.PI * 2) : Math.PI * 2;
          kVisual.ringFill.geometry.dispose();
          kVisual.ringFill.geometry = new THREE.RingGeometry(0.145, 0.195, 24, 1, Math.PI / 2 - arc, arc);
        }
      } else {
        kVisual.lastStatus = 'empty';
        kVisual.lastProgress = -1;
        kVisual.bodyMat.emissive.setHex(0x000000);
        kVisual.bodyMat.emissiveIntensity = 0;
      }

      // Kettle steam puffs
      const steamOpacity =
        slot.status === 'oversteeped' ? 0.65 : slot.status === 'perfect' ? 0.48 : slot.status === 'brewing' ? 0.28 : 0;
      for (const child of kVisual.steamGroup.children) {
        if (!(child instanceof THREE.Mesh) || !(child.material instanceof THREE.MeshBasicMaterial)) continue;
        if (steamOpacity <= 0) {
          child.material.opacity = 0;
          continue;
        }
        const phase = (child.userData.steamPhase as number | undefined) ?? 0;
        const cycle = (elapsedSec * (slot.status === 'oversteeped' ? 1.2 : 0.7) + phase) % 1;
        child.position.y = cycle * 0.46;
        child.scale.setScalar(0.65 + cycle * 0.7);
        child.material.color.setHex(slot.status === 'oversteeped' ? 0xffe0b2 : 0xffffff);
        child.material.opacity = (1 - cycle) * steamOpacity;
      }
    }

    // 2. Update Prep Counter item mesh
    const prepItem = kitchen.prepCounter.item;
    const prepKey = prepItem
      ? prepItem.kind === 'cup'
        ? `cup:${prepItem.base}:${prepItem.steepStatus}:${prepItem.modifiers.join(',')}`
        : prepItem.kind === 'raw_base'
          ? `raw:${prepItem.base}`
          : `dirty:${prepItem.tableIndex}`
      : '';
    if (prepKey !== this.kitchenPrepKey) {
      this.kitchenPrepKey = prepKey;
      for (const child of [...this.kitchenPrepMount.children]) {
        this.kitchenPrepMount.remove(child);
        disposeObject3D(child);
      }
      if (prepItem) {
        const mesh = this.createHeldItemProp(prepItem);
        mesh.scale.setScalar(0.88);
        this.kitchenPrepMount.add(mesh);
      }
    }

    // 3. Update Dish Sink mug stack & foam
    const dirtyCount = Math.min(this.kitchenSinkMugs.length, kitchen.sink.dirtyCount);
    for (let i = 0; i < this.kitchenSinkMugs.length; i++) {
      this.kitchenSinkMugs[i].visible = i < dirtyCount;
    }
    for (let i = 0; i < this.kitchenSinkFoam.length; i++) {
      const bub = this.kitchenSinkFoam[i];
      bub.visible = kitchen.sink.washing;
      if (kitchen.sink.washing) {
        bub.position.y = 0.14 + Math.abs(Math.sin(elapsedSec * 7 + i * 1.3)) * 0.08;
        bub.scale.setScalar(0.85 + Math.sin(elapsedSec * 6 + i) * 0.25);
      }
    }

    // 4. Update Owl's held prop
    const held = kitchen.held;
    const heldKey = held
      ? held.kind === 'cup'
        ? `cup:${held.base}:${held.steepStatus}:${held.modifiers.join(',')}`
        : held.kind === 'raw_base'
          ? `raw:${held.base}`
          : `dirty:${held.tableIndex}`
      : '';
    if (heldKey !== this.kitchenHeldKey) {
      this.kitchenHeldKey = heldKey;
      if (this.kitchenHeldMesh) {
        this.owlContainer.remove(this.kitchenHeldMesh);
        disposeObject3D(this.kitchenHeldMesh);
        this.kitchenHeldMesh = null;
      }
      if (held) {
        const mesh = this.createHeldItemProp(held);
        mesh.position.set(0, 0.72, 0.56);
        this.owlContainer.add(mesh);
        this.kitchenHeldMesh = mesh;
      }
    }
    if (this.carryingCupMesh) {
      this.carryingCupMesh.visible = !held;
    }

    // 5. Update Dirty Mugs resting on café tables
    const activeDirtySet = new Set<number>(kitchen.dirtyTables.map((d) => d.tableIndex));
    for (const [tIdx, grp] of Array.from(this.dirtyTableGroups.entries())) {
      if (!activeDirtySet.has(tIdx)) {
        this.dirtyTablesRoot.remove(grp);
        disposeObject3D(grp);
        this.dirtyTableGroups.delete(tIdx);
      }
    }
    const dynamicTables = getDynamicCafeTablePositions(this.currentPlotTier, this.currentSlotsPerFloor);
    for (const dirty of kitchen.dirtyTables) {
      if (this.dirtyTableGroups.has(dirty.tableIndex)) continue;
      const tPos = dynamicTables[dirty.tableIndex] ?? CAFE_TABLE_POSITIONS[dirty.tableIndex];
      if (!tPos) continue;
      const grp = new THREE.Group();
      const mug = this.createDirtyMugProp();
      mug.scale.setScalar(1.2);
      grp.add(mug);
      // Invisible forgiving click collider for busing table dishes
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 0.8, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(0, 0.1, 0);
      hit.userData.noOutline = true;
      hit.userData.noToonConvert = true;
      grp.add(hit);
      applyThickToonOutline(mug, this.toonMap, { thickness: 0.014 });
      tagInteractiveRecursive(grp, 'dirtyTableIndex', dirty.tableIndex);
      const baseY = dirty.tableIndex === 1 ? 0.82 : 0.76;
      const [vx, , vz] = this.getVisualTablePosition(dirty.tableIndex, tPos);
      grp.position.set(vx, baseY, vz);
      this.dirtyTablesRoot.add(grp);
      this.dirtyTableGroups.set(dirty.tableIndex, grp);
    }
  }

  /**
   * Synchronizes the Unified 3D Cutaway Steepy Hotel Tower (Floors 2..6 stacked
   * above Floor 1, dynamic 3..5 wing width, expandable elevator shaft + car,
   * all 12 room types, status lights, litter props, and woodland staff/guests).
   */
  public syncHotelState(hotel: HotelState): void {
    this.lastHotelState = hotel;
    this.elevatorTargetY = Math.max(0, (hotel.elevatorFloor - 1) * HOTEL_FLOOR_HEIGHT);

    const slotsPerFloor = Math.max(3, Math.floor(hotel.slotsPerFloor ?? 4));
    const elevatorMaxFloor = Math.max(1, Math.min(hotel.unlockedFloors, hotel.elevatorMaxFloor ?? hotel.unlockedFloors));
    const elevatorTier = (hotel.elevatorTier ?? 1) as 1 | 2;
    const colorTheme: HotelColorTheme = hotel.colorTheme ?? DEFAULT_HOTEL_COLOR_THEME;
    const colorKey = `${colorTheme.presetId}:${colorTheme.wall}:${colorTheme.roof}:${colorTheme.trim}:${colorTheme.accent}`;

    const slotsChanged = slotsPerFloor !== this.currentSlotsPerFloor;
    this.currentSlotsPerFloor = slotsPerFloor;
    this.currentElevatorMaxFloor = elevatorMaxFloor;
    this.currentColorTheme = { ...colorTheme };

    // 1. Rebuild Floor 1 Grand Lobby whenever wing width or colorTheme changes
    const nextLobbyKey = `s:${slotsPerFloor}:c:${colorKey}`;
    if (nextLobbyKey !== this.lobbyStructureKey) {
      this.buildGrandLobbyFloor1(slotsPerFloor, colorTheme);
    }

    // 2. Keep fence, side stations & anchor hooks synchronized when wing width expands
    if (slotsChanged) {
      this.plotStructureKey = '';
      this.syncCafePlot(this.currentPlotTier, slotsPerFloor);
    }

    // 3. Rebuild outer timber tower shell + elevator shaft when dimensions/tier/colorTheme change
    const structureKey = `f:${hotel.unlockedFloors}:s:${slotsPerFloor}:em:${elevatorMaxFloor}:et:${elevatorTier}:c:${colorKey}`;
    if (structureKey !== this.hotelStructureKey) {
      this.hotelStructureKey = structureKey;
      this.rebuildHotelStructure(
        hotel.unlockedFloors,
        slotsPerFloor,
        elevatorMaxFloor,
        elevatorTier,
        colorTheme
      );
    }

    // 2. Rebuild individual cutaway room bays only when room type/state changes
    const incomingRoomIds = new Set(hotel.rooms.map((r) => r.id));
    for (const [roomId, group] of Array.from(this.roomGroups.entries())) {
      if (!incomingRoomIds.has(roomId)) {
        this.hotelRoomsRoot.remove(group);
        disposeObject3D(group);
        this.roomGroups.delete(roomId);
        this.roomSignatures.delete(roomId);
        this.fluffPillows.delete(roomId);
      }
    }

    let rebuiltAnyRoom = false;
    for (const room of hotel.rooms) {
      if (room.floor < 2) continue;

      const isDirty = room.needsFluff || (room.messLevel ?? 0) >= 40;
      const needsRepair = (room.condition ?? 100) < 65;
      const statusLight = room.statusLight ?? 'green';
      const sig = `${room.floor}:${room.slotIndex}:spf${slotsPerFloor}:${room.type ?? 'empty'}:lv${room.level ?? 1}:d${isDirty ? 1 : 0}:r${needsRepair ? 1 : 0}:sl${statusLight}`;
      if (this.roomSignatures.get(room.id) === sig) {
        continue;
      }

      const prev = this.roomGroups.get(room.id);
      if (prev) {
        this.hotelRoomsRoot.remove(prev);
        disposeObject3D(prev);
        this.roomGroups.delete(room.id);
        this.fluffPillows.delete(room.id);
      }

      const bay = this.buildHotelRoomBay(room, slotsPerFloor);
      this.hotelRoomsRoot.add(bay);
      this.roomGroups.set(room.id, bay);
      this.roomSignatures.set(room.id, sig);
      rebuiltAnyRoom = true;
    }

    // Keep animated lists strictly aligned with mounted room groups
    for (let i = this.spaSteamGroups.length - 1; i >= 0; i--) {
      if (!this.spaSteamGroups[i].parent) this.spaSteamGroups.splice(i, 1);
    }
    for (let i = this.laundryDrums.length - 1; i >= 0; i--) {
      if (!this.laundryDrums[i].parent) this.laundryDrums.splice(i, 1);
    }
    for (let i = this.turntableDiscs.length - 1; i >= 0; i--) {
      if (!this.turntableDiscs[i].parent) this.turntableDiscs.splice(i, 1);
    }

    // Sync hallway floor litter
    this.syncFloorLitter(hotel.floorLitter ?? []);

    if (import.meta.env.DEV && rebuiltAnyRoom) {
      this.runDevOverlapAudit();
    }

    // 3. Sync 3D Hotel Guests & 3D Woodland Helpers
    this.syncHotelCharacters(hotel.guests, hotel.staffPositions);
  }

  private syncFloorLitter(litterList: readonly HotelFloorLitter[]): void {
    const incomingIds = new Set(litterList.map((l) => l.id));
    for (const [id, mesh] of Array.from(this.floorLitterMeshes.entries())) {
      if (!incomingIds.has(id)) {
        this.floorLitterRoot.remove(mesh);
        disposeObject3D(mesh);
        this.floorLitterMeshes.delete(id);
      }
    }
    for (const item of litterList) {
      if (this.floorLitterMeshes.has(item.id)) continue;
      const g = new THREE.Group();
      const paper = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.11, 0),
        new THREE.MeshStandardMaterial({ color: 0xf7f1e1 })
      );
      paper.scale.set(1.1, 0.72, 0.9);
      paper.position.set(0, 0.08, 0);
      g.add(paper);
      applyThickToonOutline(g, this.toonMap, { thickness: 0.01 });
      const lx = this.mapHotelNormalizedX(item.x);
      const ly = Math.max(0.08, (item.floor - 1) * HOTEL_FLOOR_HEIGHT + 0.115);
      g.position.set(lx, ly, HOTEL_TOWER_Z + 0.65);
      this.floorLitterRoot.add(g);
      this.floorLitterMeshes.set(item.id, g);
    }
  }

  public getHotelRoomAnchors(): HotelRoomAnchor[] {
    if (!this.lastHotelState) return [];
    const slotXs = computeHotelSlotXs(this.currentSlotsPerFloor);
    const anchors: HotelRoomAnchor[] = [];
    for (const room of this.lastHotelState.rooms) {
      const slotX = slotXs[room.slotIndex] ?? 0;
      const y =
        room.floor === 1
          ? 1.95
          : (room.floor - 1) * HOTEL_FLOOR_HEIGHT + 1.45;
      const z = room.floor === 1 ? -2.9 : HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.45;
      anchors.push({
        roomId: room.id,
        floor: room.floor,
        slotIndex: room.slotIndex,
        worldPos: new THREE.Vector3(slotX, y, z),
        needsFluff: room.needsFluff,
        quizBellActive: room.quizBellActive,
        isEmpty: room.type === null,
      });
    }
    return anchors;
  }

  private rebuildHotelStructure(
    unlockedFloors: number,
    slotsPerFloor = 4,
    elevatorMaxFloor = unlockedFloors,
    elevatorTier: 1 | 2 = 1,
    colorTheme: HotelColorTheme = this.currentColorTheme
  ): void {
    // Dispose existing structure cleanly
    for (const child of [...this.hotelStructureRoot.children]) {
      this.hotelStructureRoot.remove(child);
      disposeObject3D(child);
    }
    this.hotelRoomLights.length = 0;
    this.elevatorCarGroup = null;
    this.elevatorFloorDoors.clear();

    const floors = Math.max(2, unlockedFloors);
    const elevMax = Math.max(1, Math.min(floors, elevatorMaxFloor));
    const slotXs = computeHotelSlotXs(slotsPerFloor);
    const elevX = computeHotelElevatorX(slotsPerFloor);
    const roomsLeftEdge = slotXs[0] - HOTEL_ROOM_WIDTH * 0.5;
    const roomsRightEdge = slotXs[slotXs.length - 1] + HOTEL_ROOM_WIDTH * 0.5;
    const roomsSpanWidth = roomsRightEdge - roomsLeftEdge + 0.3;
    const roomsCenterX = HOTEL_ROOMS_CENTER_X;
    const fullLeftEdge = elevX - 0.62;
    const fullRightEdge = roomsRightEdge + 0.16;
    const fullWidth = fullRightEdge - fullLeftEdge;
    const fullCenterX = (fullLeftEdge + fullRightEdge) * 0.5;

    const struct = new THREE.Group();

    // Boutique Steepy Hotel Architectural Palette (driven live by colorTheme!)
    const stuccoMat = new THREE.MeshStandardMaterial({ color: colorTheme.wall });
    const limestoneTrimMat = new THREE.MeshStandardMaterial({ color: colorTheme.trim });
    const timberMat = new THREE.MeshStandardMaterial({ color: colorTheme.accent });
    const terracottaRoofMat = new THREE.MeshStandardMaterial({ color: colorTheme.roof });
    const terracottaDeepMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorTheme.roof).multiplyScalar(0.82),
    });
    const ivyMat = new THREE.MeshStandardMaterial({ color: 0x628c5c });
    const ivyLightMat = new THREE.MeshStandardMaterial({ color: 0x7ca66e });
    const brassMat = new THREE.MeshStandardMaterial({
      color: elevatorTier === 2 ? 0xf5c84c : 0xe6b64c,
      emissive: elevatorTier === 2 ? 0xb87e1c : 0x8a5e18,
      emissiveIntensity: elevatorTier === 2 ? 0.42 : 0.25,
    });
    const scaffoldMat = new THREE.MeshStandardMaterial({ color: 0xa67c52 });

    const upperFloorsCount = floors - 1;
    const towerBaseY = HOTEL_FLOOR_HEIGHT;
    const towerTopY = floors * HOTEL_FLOOR_HEIGHT;
    const totalUpperHeight = upperFloorsCount * HOTEL_FLOOR_HEIGHT;

    // Horizontal Oat-Limestone floor slabs + carved moldings + arched fascia brackets + balcony railings for Floors 2..floors
    const bracketStep = 1.0;
    const bracketCount = Math.max(4, Math.floor(fullWidth / bracketStep));
    for (let f = 2; f <= floors; f++) {
      const fy = (f - 1) * HOTEL_FLOOR_HEIGHT;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(roomsSpanWidth + 0.2, 0.16, HOTEL_ROOM_DEPTH + 0.22),
        limestoneTrimMat
      );
      slab.position.set(roomsCenterX, fy, HOTEL_TOWER_Z);
      struct.add(slab);

      const molding = new THREE.Mesh(
        new THREE.BoxGeometry(fullWidth + 0.3, 0.12, 0.14),
        stuccoMat
      );
      molding.position.set(fullCenterX, fy + 0.04, HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.54);
      struct.add(molding);

      // Hotel Adriano–style carved fascia corbel brackets underneath floor cornices
      for (let bi = 0; bi <= bracketCount; bi++) {
        const bx = fullLeftEdge + 0.25 + (bi / bracketCount) * (fullWidth - 0.5);
        const corbel = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.2, 0.16),
          timberMat
        );
        corbel.position.set(bx, fy - 0.11, HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.53);
        struct.add(corbel);
      }

      // Low cutaway-friendly wrought/wooden balcony railings framing each room bay
      const railZ = HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.54;
      for (const sx of slotXs) {
        const bayHalf = HOTEL_ROOM_WIDTH * 0.48;
        const topRail = new THREE.Mesh(
          new THREE.BoxGeometry(bayHalf * 2, 0.045, 0.055),
          timberMat
        );
        topRail.position.set(sx, fy + 0.38, railZ);
        struct.add(topRail);

        const botRail = new THREE.Mesh(
          new THREE.BoxGeometry(bayHalf * 2, 0.04, 0.05),
          limestoneTrimMat
        );
        botRail.position.set(sx, fy + 0.14, railZ);
        struct.add(botRail);

        for (let b = -3; b <= 3; b++) {
          const baluster = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, 0.24, 0.032),
            b === -3 || b === 3 ? timberMat : limestoneTrimMat
          );
          baluster.position.set(sx + b * 0.26, fy + 0.26, railZ);
          struct.add(baluster);
        }
      }

      const floorLight = new THREE.PointLight(0xffd280, 0.85, 12, 1.7);
      floorLight.position.set(roomsCenterX, fy + 2.0, HOTEL_TOWER_Z + 0.5);
      struct.add(floorLight);
      this.hotelRoomLights.push(floorLight);
    }

    // Per-floor Framed Elevator Doorways & Animated Dual Sliding Doors (separating shaft from Floor 1..floors)
    const wallX = roomsLeftEdge - 0.12;
    const wallThick = 0.24;
    const wallMinZ = HOTEL_TOWER_Z - HOTEL_ROOM_DEPTH * 0.5;
    const wallMaxZ = HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.5;
    const doorWidth = 1.04;
    const doorHeight = 1.82;
    const doorCenterZ = HOTEL_TOWER_Z + 0.08;
    const doorMinZ = doorCenterZ - doorWidth * 0.5;
    const doorMaxZ = doorCenterZ + doorWidth * 0.5;
    const rearJambDepth = doorMinZ - wallMinZ;
    const rearJambCenterZ = wallMinZ + rearJambDepth * 0.5;
    const frontJambDepth = wallMaxZ - doorMaxZ;
    const frontJambCenterZ = doorMaxZ + frontJambDepth * 0.5;
    const lintelHeight = HOTEL_FLOOR_HEIGHT - doorHeight;
    const doorPanelMat = new THREE.MeshStandardMaterial({ color: colorTheme.accent });
    const doorTrackX = roomsLeftEdge + 0.025; // clean clearance from elevator car AND jamb walls
    const leafWidth = doorWidth * 0.5 - 0.005;
    const leafHeight = doorHeight - 0.04;

    for (let f = 1; f <= floors; f++) {
      const floorBaseY = (f - 1) * HOTEL_FLOOR_HEIGHT;

      // 3-segment doorway wall: rear jamb, front jamb, top header lintel
      const rearJamb = new THREE.Mesh(
        new THREE.BoxGeometry(wallThick, HOTEL_FLOOR_HEIGHT, rearJambDepth),
        stuccoMat
      );
      rearJamb.position.set(wallX, floorBaseY + HOTEL_FLOOR_HEIGHT * 0.5, rearJambCenterZ);
      struct.add(rearJamb);

      const frontJamb = new THREE.Mesh(
        new THREE.BoxGeometry(wallThick, HOTEL_FLOOR_HEIGHT, frontJambDepth),
        stuccoMat
      );
      frontJamb.position.set(wallX, floorBaseY + HOTEL_FLOOR_HEIGHT * 0.5, frontJambCenterZ);
      struct.add(frontJamb);

      const headerLintel = new THREE.Mesh(
        new THREE.BoxGeometry(wallThick, lintelHeight, doorWidth),
        stuccoMat
      );
      headerLintel.position.set(
        wallX,
        floorBaseY + doorHeight + lintelHeight * 0.5,
        doorCenterZ
      );
      struct.add(headerLintel);

      // Enclosed shaft floors (f = 1..elevMax) receive crisp brass trim & dual sliding brass-and-wood doors
      if (f <= elevMax) {
        const trimDepth = 0.06;
        const trimThickX = wallThick + 0.05;
        const rearTrim = new THREE.Mesh(
          new THREE.BoxGeometry(trimThickX, doorHeight, trimDepth),
          brassMat
        );
        rearTrim.position.set(
          wallX,
          floorBaseY + doorHeight * 0.5,
          doorMinZ + trimDepth * 0.5
        );
        struct.add(rearTrim);

        const frontTrim = new THREE.Mesh(
          new THREE.BoxGeometry(trimThickX, doorHeight, trimDepth),
          brassMat
        );
        frontTrim.position.set(
          wallX,
          floorBaseY + doorHeight * 0.5,
          doorMaxZ - trimDepth * 0.5
        );
        struct.add(frontTrim);

        const topTrim = new THREE.Mesh(
          new THREE.BoxGeometry(trimThickX, 0.065, doorWidth + 0.06),
          brassMat
        );
        topTrim.position.set(wallX, floorBaseY + doorHeight + 0.01, doorCenterZ);
        struct.add(topTrim);

        const sillTrim = new THREE.Mesh(
          new THREE.BoxGeometry(trimThickX, 0.035, doorWidth + 0.04),
          brassMat
        );
        sillTrim.position.set(wallX, floorBaseY + 0.02, doorCenterZ);
        struct.add(sillTrim);

        const closedLeftZ = doorCenterZ - leafWidth * 0.5 - 0.002;
        const closedRightZ = doorCenterZ + leafWidth * 0.5 + 0.002;
        const isDocked = Math.abs(this.elevatorTargetY - floorBaseY) < 0.22;
        const initialOpen01 = isDocked ? 1 : 0;
        const slideDist = 0.46;

        const makeSlidingLeaf = (isRearLeaf: boolean): THREE.Mesh => {
          const leaf = new THREE.Mesh(
            new THREE.BoxGeometry(0.045, leafHeight, leafWidth),
            doorPanelMat
          );
          const centerEdgeSign = isRearLeaf ? 1 : -1;
          // Vertical brass meeting stile
          const stile = new THREE.Mesh(
            new THREE.BoxGeometry(0.052, leafHeight, 0.04),
            brassMat
          );
          stile.position.set(0, 0, centerEdgeSign * (leafWidth * 0.5 - 0.02));
          leaf.add(stile);

          // Upper & lower brass horizontal rails
          for (const ry of [leafHeight * 0.34, -leafHeight * 0.34]) {
            const rail = new THREE.Mesh(
              new THREE.BoxGeometry(0.052, 0.045, leafWidth - 0.06),
              brassMat
            );
            rail.position.set(0, ry, 0);
            leaf.add(rail);
          }

          return leaf;
        };

        const leftDoor = makeSlidingLeaf(true);
        leftDoor.position.set(
          doorTrackX,
          floorBaseY + doorHeight * 0.5,
          closedLeftZ - initialOpen01 * slideDist
        );
        struct.add(leftDoor);

        const rightDoor = makeSlidingLeaf(false);
        rightDoor.position.set(
          doorTrackX,
          floorBaseY + doorHeight * 0.5,
          closedRightZ + initialOpen01 * slideDist
        );
        struct.add(rightDoor);

        this.elevatorFloorDoors.set(f, {
          leftDoor,
          rightDoor,
          closedLeftZ,
          closedRightZ,
          open01: initialOpen01,
        });
      }
    }

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, totalUpperHeight, HOTEL_ROOM_DEPTH),
      stuccoMat
    );
    rightWall.position.set(
      roomsRightEdge + 0.12,
      towerBaseY + totalUpperHeight * 0.5,
      HOTEL_TOWER_Z
    );
    struct.add(rightWall);

    // Sage-Moss Ivy clusters hugging outer pilasters
    for (const side of [-1, 1]) {
      const vineX = side < 0 ? elevX - 0.62 : roomsRightEdge + 0.22;
      const vineCount = Math.max(5, floors * 3);
      for (let i = 0; i < vineCount; i++) {
        const vy = 0.85 + (i / vineCount) * (towerTopY - 0.9);
        const vz = HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.45 + Math.sin(i * 1.7) * 0.14;
        const leaf = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.03, 0),
          i % 2 === 0 ? ivyMat : ivyLightMat
        );
        leaf.position.set(vineX + Math.cos(i * 2.1) * 0.06, vy, vz);
        struct.add(leaf);
      }
    }

    // Dashed wooden Borderline posts flanking the expandable right wing (endless expansion!)
    this.borderlineGroup = null;
    {
      const borderGroup = new THREE.Group();
      borderGroup.visible = this.isTowerFocusActive;
      const dashMat = new THREE.MeshStandardMaterial({
        color: 0xd9a043,
        emissive: 0x6b4710,
        emissiveIntensity: 0.2,
      });
      const borderX = roomsRightEdge + HOTEL_ROOM_WIDTH - 0.08;
      for (let f = 2; f <= floors; f++) {
        const fy = (f - 1) * HOTEL_FLOOR_HEIGHT;
        for (const dz of [-0.95, 0.95]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.06, HOTEL_FLOOR_HEIGHT - 0.1, 8),
            dashMat
          );
          post.position.set(borderX, fy + HOTEL_FLOOR_HEIGHT * 0.5, HOTEL_TOWER_Z + dz);
          borderGroup.add(post);
        }
        // Dashed horizontal guide segments across the top & bottom edge
        for (let di = 0; di < 4; di++) {
          const dx = roomsRightEdge + 0.22 + di * 0.45;
          const dashBot = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.06, 0.08),
            dashMat
          );
          dashBot.position.set(dx, fy + 0.08, HOTEL_TOWER_Z + 0.95);
          borderGroup.add(dashBot);
          const dashTop = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.06, 0.08),
            dashMat
          );
          dashTop.position.set(dx, fy + HOTEL_FLOOR_HEIGHT - 0.1, HOTEL_TOWER_Z + 0.95);
          borderGroup.add(dashTop);
        }
      }
      struct.add(borderGroup);
      this.borderlineGroup = borderGroup;
    }

    // Dusty Terracotta Mansard Roof cleanly crowning the highest unlocked floor (NO shear!)
    const roofCornice = new THREE.Mesh(
      new THREE.BoxGeometry(fullWidth + 0.65, 0.2, HOTEL_ROOM_DEPTH + 0.55),
      limestoneTrimMat
    );
    roofCornice.position.set(fullCenterX, towerTopY + 0.1, HOTEL_TOWER_Z);
    struct.add(roofCornice);

    // Arched timber/stucco fascia brackets along the main roofline cornice
    for (let bi = 0; bi <= bracketCount; bi++) {
      const bx = fullLeftEdge + 0.2 + (bi / bracketCount) * (fullWidth - 0.4);
      const rBracket = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.26, 0.2),
        timberMat
      );
      rBracket.position.set(bx, towerTopY - 0.08, HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.56);
      struct.add(rBracket);
      const rScroll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.15, 8),
        limestoneTrimMat
      );
      rScroll.rotation.z = Math.PI / 2;
      rScroll.position.set(bx, towerTopY - 0.16, HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.52);
      struct.add(rScroll);
    }

    // Pre-rotated 4-sided frustum scaled cleanly along world X/Z (fixes sheared diagonal roof!)
    const mansardGeo = new THREE.CylinderGeometry(1, 1.24, 1.25, 4);
    mansardGeo.rotateY(Math.PI / 4);
    const mansard = new THREE.Mesh(mansardGeo, terracottaRoofMat);
    const mansardScaleX = (fullWidth + 0.35) / (1.24 * Math.SQRT2);
    const mansardScaleZ = (HOTEL_ROOM_DEPTH + 0.32) / (1.24 * Math.SQRT2);
    mansard.scale.set(mansardScaleX, 1, mansardScaleZ);
    mansard.position.set(fullCenterX, towerTopY + 0.82, HOTEL_TOWER_Z);
    struct.add(mansard);

    // Symmetrical Hotel Adriano–inspired Mansard Roof Dormer Windows (scales with slotsPerFloor!)
    const dormerWindowMat = new THREE.MeshStandardMaterial({
      color: 0xffeeb8,
      emissive: 0xffc864,
      emissiveIntensity: 0.48,
    });
    const dormerZ = HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.46;
    for (const dx of slotXs) {
      const dormer = new THREE.Group();
      dormer.position.set(dx, towerTopY + 0.68, dormerZ);

      const dBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.68, 0.58),
        stuccoMat
      );
      dormer.add(dBody);

      const dFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.48, 0.08),
        limestoneTrimMat
      );
      dFrame.position.set(0, 0.02, 0.28);
      dormer.add(dFrame);

      const dGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.36, 0.09),
        dormerWindowMat
      );
      dGlass.position.set(0, 0.02, 0.285);
      dormer.add(dGlass);

      // Cross mullions
      const mullionV = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.36, 0.1),
        timberMat
      );
      mullionV.position.set(0, 0.02, 0.29);
      dormer.add(mullionV);
      const mullionH = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.035, 0.1),
        timberMat
      );
      mullionH.position.set(0, 0.02, 0.29);
      dormer.add(mullionH);

      // Pitched dormer gable roof cap
      const dRoofGeo = new THREE.ConeGeometry(0.62, 0.42, 4);
      dRoofGeo.rotateY(Math.PI / 4);
      const dRoof = new THREE.Mesh(dRoofGeo, terracottaDeepMat);
      dRoof.scale.set(1.06, 1.0, 0.85);
      dRoof.position.set(0, 0.52, 0.03);
      dormer.add(dRoof);

      // Cute timber window sill box
      const dSill = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.08, 0.16),
        timberMat
      );
      dSill.position.set(0, -0.25, 0.32);
      dormer.add(dSill);

      struct.add(dormer);
    }

    // Upper terracotta roof cap matching mansard top face cleanly
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(mansardScaleX * Math.SQRT2 + 0.08, 0.16, mansardScaleZ * Math.SQRT2 + 0.08),
      terracottaDeepMat
    );
    roofCap.position.set(fullCenterX, towerTopY + 1.48, HOTEL_TOWER_Z);
    struct.add(roofCap);

    // Ornate Hotel Adriano–inspired Crowned Cupola / Lantern Turret & Clock Tower
    const cupolaGroup = new THREE.Group();
    cupolaGroup.position.set(fullCenterX, towerTopY + 1.56, HOTEL_TOWER_Z + 0.1);

    const turretPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.84, 0.36, 8),
      limestoneTrimMat
    );
    turretPedestal.position.y = 0.18;
    cupolaGroup.add(turretPedestal);

    const turretBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.66, 0.72, 8),
      stuccoMat
    );
    turretBase.position.y = 0.72;
    cupolaGroup.add(turretBase);

    // Lantern colonnade gallery with glowing amber core
    const lanternCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.48, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfff0b8,
        emissive: 0xffc65c,
        emissiveIntensity: 0.78,
      })
    );
    lanternCore.position.y = 1.32;
    cupolaGroup.add(lanternCore);

    for (let ci = 0; ci < 8; ci++) {
      const a = (ci / 8) * Math.PI * 2;
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.06, 0.52, 6),
        limestoneTrimMat
      );
      col.position.set(Math.cos(a) * 0.52, 1.32, Math.sin(a) * 0.52);
      cupolaGroup.add(col);
    }

    const galleryCornice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.62, 0.12, 8),
      timberMat
    );
    galleryCornice.position.y = 1.62;
    cupolaGroup.add(galleryCornice);

    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14),
      new THREE.MeshStandardMaterial({
        color: 0xfffbf0,
        emissive: 0xffe09c,
        emissiveIntensity: 0.45,
      })
    );
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0, 0.72, 0.62);
    cupolaGroup.add(clockFace);

    const cupolaDome = new THREE.Mesh(
      new THREE.ConeGeometry(0.72, 0.88, 8),
      terracottaDeepMat
    );
    cupolaDome.position.y = 2.1;
    cupolaGroup.add(cupolaDome);

    const spireStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.05, 0.36, 6),
      brassMat
    );
    spireStem.position.y = 2.66;
    cupolaGroup.add(spireStem);

    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      brassMat
    );
    finial.position.y = 2.86;
    cupolaGroup.add(finial);

    struct.add(cupolaGroup);

    // Rebuilt Glass-and-Brass Cutaway Elevator Shaft: aligned flush, rear cable track, dual brass rails, live floor indicator!
    const enclosedHeight = elevMax * HOTEL_FLOOR_HEIGHT;
    const shaftBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, enclosedHeight, 0.16),
      stuccoMat
    );
    shaftBack.position.set(
      elevX,
      enclosedHeight * 0.5,
      HOTEL_TOWER_Z - HOTEL_ROOM_DEPTH * 0.46
    );
    struct.add(shaftBack);

    // Dual vertical steel hoist cables & counterweight rail along shaft rear
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x4a4d52 });
    for (const cx of [elevX - 0.16, elevX + 0.16]) {
      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, enclosedHeight, 6),
        cableMat
      );
      cable.position.set(
        cx,
        enclosedHeight * 0.5,
        HOTEL_TOWER_Z - HOTEL_ROOM_DEPTH * 0.34
      );
      struct.add(cable);
    }

    const shaftLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, enclosedHeight, HOTEL_ROOM_DEPTH),
      stuccoMat
    );
    shaftLeft.position.set(
      elevX - 0.56,
      enclosedHeight * 0.5,
      HOTEL_TOWER_Z
    );
    struct.add(shaftLeft);

    // Crisp matching brass front corner columns framing the unobstructed lift
    for (const rx of [elevX - 0.5, elevX + 0.5]) {
      const brassRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, enclosedHeight, 8),
        brassMat
      );
      brassRail.position.set(rx, enclosedHeight * 0.5, HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.45);
      struct.add(brassRail);
    }

    // Per-floor brass landing headers & recessed door thresholds on enclosed shaft
    for (let f = 1; f <= elevMax; f++) {
      const headerY = f * HOTEL_FLOOR_HEIGHT - 0.12;
      const header = new THREE.Mesh(
        new THREE.BoxGeometry(1.08, 0.14, 0.16),
        brassMat
      );
      header.position.set(elevX, headerY, HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.45);
      struct.add(header);
    }

    // Recessed crystal-clear front glass pane behind brass columns
    const shaftGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, enclosedHeight - 0.12, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0xe6f6ff,
        transparent: true,
        opacity: 0.16,
      })
    );
    shaftGlass.position.set(
      elevX,
      enclosedHeight * 0.5,
      HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.4
    );
    shaftGlass.userData.noOutline = true;
    shaftGlass.userData.noToonConvert = true;
    struct.add(shaftGlass);

    // Live floor indicator badge (F1..F6) mounted on top header of the shaft
    const floorLabel = `F${Math.max(1, Math.min(elevMax, Math.round(this.elevatorTargetY / HOTEL_FLOOR_HEIGHT) + 1))}`;
    this.elevatorFloorLabelText = floorLabel;
    this.elevatorFloorSprite = this.createElevatorFloorSprite(floorLabel);
    this.elevatorFloorSprite.position.set(
      elevX,
      enclosedHeight + 0.34,
      HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.48
    );
    this.elevatorFloorSprite.userData.noOutline = true;
    this.elevatorFloorSprite.userData.noToonConvert = true;
    struct.add(this.elevatorFloorSprite);

    // Open Construction Scaffolding above elevMax up to floors!
    if (elevMax < floors) {
      for (let f = elevMax + 1; f <= floors; f++) {
        const fy = (f - 1) * HOTEL_FLOOR_HEIGHT;
        for (const sx of [elevX - 0.48, elevX + 0.48]) {
          for (const sz of [HOTEL_TOWER_Z - 0.9, HOTEL_TOWER_Z + 0.95]) {
            const pole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.035, 0.035, HOTEL_FLOOR_HEIGHT, 6),
              scaffoldMat
            );
            pole.position.set(sx, fy + HOTEL_FLOOR_HEIGHT * 0.5, sz);
            struct.add(pole);
          }
        }
        // Horizontal amber warning rails
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(1.04, 0.08, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xf6c453 })
        );
        rail.position.set(elevX, fy + HOTEL_FLOOR_HEIGHT - 0.12, HOTEL_TOWER_Z + 0.95);
        struct.add(rail);
        // X cross-braces on front face
        for (const dir of [-1, 1]) {
          const brace = new THREE.Mesh(
            new THREE.BoxGeometry(0.05, HOTEL_FLOOR_HEIGHT * 1.05, 0.05),
            scaffoldMat
          );
          brace.position.set(elevX, fy + HOTEL_FLOOR_HEIGHT * 0.5, HOTEL_TOWER_Z + 0.95);
          brace.rotation.z = dir * 0.36;
          struct.add(brace);
        }
      }
    }

    applyThickToonOutline(struct, this.toonMap, { thickness: 0.022 });
    this.hotelStructureRoot.add(struct);

    // Upgraded Visible Animated Brass & Glass Elevator Car
    const car = new THREE.Group();
    const carFloor = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.12, 1.75),
      timberMat
    );
    carFloor.position.set(0, 0.08, 0);
    car.add(carFloor);

    const carRoof = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, elevatorTier === 2 ? 0.18 : 0.12, 1.78),
      brassMat
    );
    carRoof.position.set(0, 2.18, 0);
    car.add(carRoof);

    // 4 Brass corner posts
    for (const cx of [-0.46, 0.46]) {
      for (const cz of [-0.82, 0.82]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 2.1, 0.06),
          brassMat
        );
        post.position.set(cx, 1.12, cz);
        car.add(post);
      }
    }

    const carBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 2.02, 0.1),
      new THREE.MeshStandardMaterial({ color: elevatorTier === 2 ? 0xfff8e2 : 0xfbf3df })
    );
    carBack.position.set(0, 1.13, -0.8);
    car.add(carBack);

    const carGlassFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 1.92, 0.04),
      new THREE.MeshStandardMaterial({
        color: 0xe6f6ff,
        transparent: true,
        opacity: 0.2,
      })
    );
    carGlassFront.position.set(0, 1.12, 0.82);
    carGlassFront.userData.noOutline = true;
    carGlassFront.userData.noToonConvert = true;
    car.add(carGlassFront);

    // Bright glowing interior ceiling panel + warm interior PointLight
    const ceilingPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.06, 1.15),
      new THREE.MeshStandardMaterial({
        color: 0xfff5cc,
        emissive: 0xffd066,
        emissiveIntensity: elevatorTier === 2 ? 1.4 : 1.0,
      })
    );
    ceilingPanel.position.set(0, 2.08, 0);
    car.add(ceilingPanel);

    const carLight = new THREE.PointLight(0xffd27d, elevatorTier === 2 ? 1.6 : 1.1, 4.5, 1.6);
    carLight.position.set(0, 1.65, 0.2);
    carLight.userData.noOutline = true;
    carLight.userData.noToonConvert = true;
    car.add(carLight);

    if (elevatorTier === 2) {
      const crownTrim = new THREE.Mesh(
        new THREE.BoxGeometry(1.02, 0.09, 1.82),
        new THREE.MeshStandardMaterial({
          color: 0xffdf6b,
          emissive: 0xc9921e,
          emissiveIntensity: 0.5,
        })
      );
      crownTrim.position.set(0, 2.28, 0);
      car.add(crownTrim);
    }

    applyThickToonOutline(car, this.toonMap, { thickness: 0.018 });
    car.position.set(elevX, this.elevatorTargetY, HOTEL_TOWER_Z + 0.06);
    this.hotelStructureRoot.add(car);
    this.elevatorCarGroup = car;
  }

  private getRoomFloorTexture(roomType: HotelRoomType): THREE.CanvasTexture {
    let tex = this.roomFloorTextures.get(roomType);
    if (!tex) {
      tex = createRoomFloorTexture(roomType);
      tex.userData.sharedResource = true;
      this.roomFloorTextures.set(roomType, tex);
    }
    return tex;
  }

  private addDioramaRoomShell(
    group: THREE.Group,
    room: HotelRoomSlot,
    wallHex: number,
    wainscotHex: number,
    moldingHex: number,
    artAccentHex: number,
    pendantGlowHex: number
  ): void {
    const roomType = room.type!;
    const floorTex = this.getRoomFloorTexture(roomType);
    const floorMat = new THREE.MeshToonMaterial({
      map: floorTex,
      gradientMap: this.toonMap,
    });
    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(HOTEL_ROOM_WIDTH - 0.1, 0.04, HOTEL_ROOM_DEPTH - 0.14),
      floorMat
    );
    floorSlab.position.set(0, 0.095, 0.02);
    floorSlab.userData.noOutline = true;
    floorSlab.userData.noToonConvert = true;
    group.add(floorSlab);

    // Wainscot lower panel + crisp molding rail on back wall
    const backWainscot = new THREE.Mesh(
      new THREE.BoxGeometry(HOTEL_ROOM_WIDTH - 0.1, 0.78, 0.045),
      new THREE.MeshStandardMaterial({ color: wainscotHex })
    );
    backWainscot.position.set(0, 0.48, -HOTEL_ROOM_DEPTH * 0.45 + 0.075);
    group.add(backWainscot);

    const backMolding = new THREE.Mesh(
      new THREE.BoxGeometry(HOTEL_ROOM_WIDTH - 0.08, 0.07, 0.07),
      new THREE.MeshStandardMaterial({ color: moldingHex })
    );
    backMolding.position.set(0, 0.88, -HOTEL_ROOM_DEPTH * 0.45 + 0.085);
    group.add(backMolding);

    // Matching wainscot trim + rail on right cutaway divider edge
    const sideWainscot = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.78, HOTEL_ROOM_DEPTH - 0.18),
      new THREE.MeshStandardMaterial({ color: wainscotHex })
    );
    sideWainscot.position.set(HOTEL_ROOM_WIDTH * 0.5 - 0.09, 0.48, 0);
    group.add(sideWainscot);

    const sideMolding = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.07, HOTEL_ROOM_DEPTH - 0.16),
      new THREE.MeshStandardMaterial({ color: moldingHex })
    );
    sideMolding.position.set(HOTEL_ROOM_WIDTH * 0.5 - 0.09, 0.88, 0);
    group.add(sideMolding);

    // Subtle baseboard along back wall floor edge
    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(HOTEL_ROOM_WIDTH - 0.1, 0.09, 0.06),
      new THREE.MeshStandardMaterial({ color: moldingHex })
    );
    baseboard.position.set(0, 0.15, -HOTEL_ROOM_DEPTH * 0.45 + 0.08);
    group.add(baseboard);

    // Framed wall art / window accent on the back wall
    const frameOuter = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.48, 0.05),
      new THREE.MeshStandardMaterial({ color: moldingHex })
    );
    frameOuter.position.set(-0.46, 1.56, -HOTEL_ROOM_DEPTH * 0.45 + 0.075);
    group.add(frameOuter);

    const frameInner = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.36, 0.06),
      new THREE.MeshStandardMaterial({
        color: artAccentHex,
        emissive: roomType === 'starlight_suite' || roomType === 'breathing_spa' ? artAccentHex : 0x000000,
        emissiveIntensity: roomType === 'starlight_suite' || roomType === 'breathing_spa' ? 0.28 : 0,
      })
    );
    frameInner.position.set(-0.46, 1.56, -HOTEL_ROOM_DEPTH * 0.45 + 0.078);
    group.add(frameInner);

    // Cozy arched mini window pane on right side of back wall (except starlight which gets moon lamp)
    if (roomType !== 'starlight_suite') {
      const winFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.52, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xfff8ea })
      );
      winFrame.position.set(0.54, 1.58, -HOTEL_ROOM_DEPTH * 0.45 + 0.075);
      group.add(winFrame);

      const winGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.42, 0.06),
        new THREE.MeshStandardMaterial({
          color: roomType === 'breathing_spa' ? 0xc2efef : 0xdff0ff,
          emissive: roomType === 'tea_lounge' ? 0xffe4a8 : 0x9ed6f2,
          emissiveIntensity: 0.32,
        })
      );
      winGlass.position.set(0.54, 1.58, -HOTEL_ROOM_DEPTH * 0.45 + 0.078);
      group.add(winGlass);
    }

    // Warm pendant lamp hanging cleanly from room ceiling
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.34, 6),
      new THREE.MeshStandardMaterial({ color: 0x6e4f37 })
    );
    cord.position.set(0, HOTEL_FLOOR_HEIGHT - 0.3, -0.05);
    group.add(cord);

    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: wallHex })
    );
    shade.position.set(0, HOTEL_FLOOR_HEIGHT - 0.49, -0.05);
    group.add(shade);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 6),
      new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: pendantGlowHex,
        emissiveIntensity: 1.0,
      })
    );
    bulb.position.set(0, HOTEL_FLOOR_HEIGHT - 0.56, -0.05);
    group.add(bulb);
  }

  private buildHotelRoomBay(
    room: HotelRoomSlot,
    slotsPerFloor = 4,
    isGhost = false
  ): THREE.Group {
    const group = new THREE.Group();
    const slotXs = computeHotelSlotXs(slotsPerFloor);
    const slotX = slotXs[room.slotIndex] ?? 0;
    const baseY = (room.floor - 1) * HOTEL_FLOOR_HEIGHT;
    group.position.set(slotX, baseY, HOTEL_TOWER_Z);

    const wallColorMap: Record<HotelRoomType | 'empty', number> = {
      lobby: 0xfbf3df,
      rest_room: 0xfdf4e3,
      deluxe_room: 0xf8ebe6,
      starlight_suite: 0x2c3663,
      laundry_room: 0xeaf5f7,
      linen_closet: 0xf5ecdc,
      tea_lounge: 0xfcf0df,
      ramen_nook: 0xf4dfca,
      breathing_spa: 0xe4f3f5,
      herbal_sauna: 0xbe8655,
      study_lounge: 0xeaf3e6,
      music_lounge: 0x5d4a66,
      observatory: 0x232d52,
      empty: 0xf2eadc,
    };
    const wallHex = wallColorMap[room.type ?? 'empty'];

    // Back wall of cutaway bay
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(HOTEL_ROOM_WIDTH - 0.06, HOTEL_FLOOR_HEIGHT - 0.12, 0.12),
      new THREE.MeshStandardMaterial({ color: wallHex })
    );
    backWall.position.set(0, HOTEL_FLOOR_HEIGHT * 0.5, -HOTEL_ROOM_DEPTH * 0.45);
    group.add(backWall);

    // Thin divider post on right edge of each slot
    const divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, HOTEL_FLOOR_HEIGHT - 0.12, HOTEL_ROOM_DEPTH - 0.14),
      new THREE.MeshStandardMaterial({ color: 0x8f6342 })
    );
    divider.position.set(HOTEL_ROOM_WIDTH * 0.5 - 0.04, HOTEL_FLOOR_HEIGHT * 0.5, 0);
    group.add(divider);

    const floorTopY = 0.115;

    if (room.type === null) {
      // Empty buildable slot: subtle warm dashed/framed floor pad
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(HOTEL_ROOM_WIDTH - 0.34, 0.04, HOTEL_ROOM_DEPTH - 0.44),
        new THREE.MeshStandardMaterial({ color: 0xe8dcc4 })
      );
      pad.position.set(0, 0.09, 0.05);
      group.add(pad);

      const plusH = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.05, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xd9a043 })
      );
      plusH.position.set(0, 0.12, 0.05);
      group.add(plusH);

      const plusV = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.05, 0.46),
        new THREE.MeshStandardMaterial({ color: 0xd9a043 })
      );
      plusV.position.set(0, 0.12, 0.05);
      group.add(plusV);
    } else if (room.type === 'lobby') {
      this.addDioramaRoomShell(group, room, wallHex, 0xa87a52, 0x7c5439, 0xe8c391, 0xf6c453);
      const deskFallback = new THREE.Group();
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.65, 0.45),
        new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
      );
      desk.position.set(-0.15, 0.4, -0.15);
      deskFallback.add(desk);
      group.add(deskFallback);

      if (!isGhost) {
        void this.swapInBlenderProp(group, deskFallback, 'prop_front_desk.glb', {
          position: [-0.15, floorTopY, -0.15],
          scale: 0.62,
          thickness: 0.018,
          tagKey: 'hotelRoomId',
          tagValue: room.id,
        });
      }

      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.1, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0xc86a4b })
      );
      pot.position.set(0.58, 0.23, -0.2);
      group.add(pot);

      const plant = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0x6fb07b })
      );
      plant.position.set(0.58, 0.5, -0.2);
      group.add(plant);
    } else if (room.type === 'rest_room') {
      this.addDioramaRoomShell(group, room, wallHex, 0xc39368, 0x8f623e, 0xe89c78, 0xffd066);

      const bedFallback = new THREE.Group();
      const bedFrame = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.34, 0.7),
        new THREE.MeshStandardMaterial({ color: 0x8d5e3c })
      );
      bedFrame.position.set(-0.18, 0.28, -0.32);
      bedFallback.add(bedFrame);

      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.14, 0.44),
        new THREE.MeshStandardMaterial({
          color: room.needsFluff ? 0xfff0b8 : 0xfffbf0,
          emissive: room.needsFluff ? 0xf6c453 : 0x000000,
          emissiveIntensity: room.needsFluff ? 0.35 : 0,
        })
      );
      pillow.position.set(-0.54, 0.52, -0.32);
      bedFallback.add(pillow);
      group.add(bedFallback);
      if (room.needsFluff) {
        this.fluffPillows.set(room.id, pillow);
      }

      if (!isGhost) {
        const restBed = HOTEL_BED_SLEEP_LAYOUTS.rest_room;
        void this.swapInBlenderProp(group, bedFallback, 'prop_bed.glb', {
          position: [restBed.bedOriginX, floorTopY, restBed.bedOriginZ],
          scale: restBed.bedScale,
          rotationY: restBed.bedRotationY,
          thickness: 0.018,
          tagKey: 'hotelRoomId',
          tagValue: room.id,
          onLoaded: (loadedBed) => {
            if (room.needsFluff) {
              const glbPillow = loadedBed.getObjectByName('Pillow');
              if (glbPillow) {
                this.fluffPillows.set(room.id, glbPillow);
              }
            }
          },
        });

        // Wave-1 cozy loveseat & coffee table in foreground right
        void loadStyledGlb('room_living_sofa_table.glb', this.toonMap, {
          thickness: 0.016,
        }).then((sofa) => {
          if (this.disposed || !group.parent || sofa.name.startsWith('fallback_')) {
            disposeObject3D(sofa);
            return;
          }
          sofa.position.set(0.36, floorTopY, 0.52);
          sofa.scale.setScalar(0.56);
          sofa.rotation.y = Math.PI;
          tagInteractiveRecursive(sofa, 'hotelRoomId', room.id);
          group.add(sofa);
        });
      }

      const nightstand = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.4, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
      );
      nightstand.position.set(0.62, floorTopY + 0.2, -0.52);
      group.add(nightstand);

      const lamp = new THREE.Mesh(
        new THREE.ConeGeometry(0.13, 0.2, 8),
        new THREE.MeshStandardMaterial({
          color: 0xffebb3,
          emissive: 0xf6c453,
          emissiveIntensity: 0.72,
        })
      );
      lamp.position.set(0.62, floorTopY + 0.5, -0.52);
      group.add(lamp);
    } else if (room.type === 'study_lounge') {
      this.addDioramaRoomShell(group, room, wallHex, 0x7b9674, 0x566c51, 0xd8e8c8, 0xa8e0a0);

      // Wave-1 Tall Bookshelf (left back wall)
      const shelfFallback = new THREE.Group();
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 1.32, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x8d5e3c })
      );
      shelf.position.set(-0.52, floorTopY + 0.66, -0.82);
      shelfFallback.add(shelf);
      group.add(shelfFallback);

      if (!isGhost) {
        void this.swapInBlenderProp(group, shelfFallback, 'room_bookshelf_tall.glb', {
          position: [-0.52, floorTopY, -0.82],
          scale: 0.82,
          thickness: 0.018,
          tagKey: 'hotelRoomId',
          tagValue: room.id,
        });

        // Wave-1 Living Media Shelf (right back wall)
        void loadStyledGlb('room_living_media_shelf.glb', this.toonMap, {
          thickness: 0.016,
        }).then((media) => {
          if (this.disposed || !group.parent || media.name.startsWith('fallback_')) {
            disposeObject3D(media);
            return;
          }
          media.position.set(0.38, floorTopY, -0.88);
          media.scale.setScalar(0.56);
          tagInteractiveRecursive(media, 'hotelRoomId', room.id);
          group.add(media);
        });
      }

      // Study Desk alongside the tall bookshelf
      const deskFallback = new THREE.Group();
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.56, 0.44),
        new THREE.MeshStandardMaterial({ color: 0xb6845c })
      );
      desk.position.set(0.34, floorTopY + 0.28, -0.18);
      deskFallback.add(desk);
      group.add(deskFallback);

      if (!isGhost) {
        void this.swapInBlenderProp(group, deskFallback, 'prop_desk.glb', {
          position: [0.34, floorTopY, -0.18],
          scale: 0.8,
          thickness: 0.018,
          tagKey: 'hotelRoomId',
          tagValue: room.id,
        });
      }
    } else if (room.type === 'breathing_spa') {
      this.addDioramaRoomShell(group, room, wallHex, 0x89bdc2, 0x5c9196, 0x7fd2d0, 0xffe49c);

      // Wave-1 Bathtub GLB grounded neatly inside the room bay
      const tubFallback = new THREE.Group();
      const tub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.48, 0.46, 14),
        new THREE.MeshStandardMaterial({ color: 0xf4f9fa })
      );
      tub.position.set(-0.08, floorTopY + 0.23, -0.18);
      tubFallback.add(tub);
      group.add(tubFallback);

      if (!isGhost) {
        void this.swapInBlenderProp(group, tubFallback, 'room_bathtub.glb', {
          position: [-0.08, floorTopY, -0.18],
          scale: 0.96,
          thickness: 0.018,
          tagKey: 'hotelRoomId',
          tagValue: room.id,
        });
      }

      // Gentle rising steam wisps above the bathtub
      const steamGroup = new THREE.Group();
      steamGroup.position.set(-0.08, floorTopY + 0.62, -0.18);
      steamGroup.userData.noOutline = true;
      steamGroup.userData.noToonConvert = true;
      for (let si = 0; si < 4; si++) {
        const wisp = new THREE.Mesh(
          new THREE.SphereGeometry(0.08 + (si % 2) * 0.03, 8, 6),
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
          })
        );
        wisp.position.set((si - 1.5) * 0.16, si * 0.12, (si % 2 === 0 ? -0.05 : 0.05));
        wisp.userData.noOutline = true;
        wisp.userData.noToonConvert = true;
        wisp.userData.steamPhase = si * 0.25;
        steamGroup.add(wisp);
      }
      group.add(steamGroup);
      this.spaSteamGroups.push(steamGroup);

      const lantern = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.3, 0.22),
        new THREE.MeshStandardMaterial({
          color: 0xffebb3,
          emissive: 0xffc65c,
          emissiveIntensity: 0.9,
        })
      );
      lantern.position.set(0.62, floorTopY + 0.32, -0.58);
      group.add(lantern);

      for (const bx of [0.54, 0.68, 0.78]) {
        const bamboo = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.04, 1.48, 6),
          new THREE.MeshStandardMaterial({ color: 0x6fb07b })
        );
        bamboo.position.set(bx, floorTopY + 0.74, -0.82);
        group.add(bamboo);
      }
    } else if (room.type === 'tea_lounge') {
      this.addDioramaRoomShell(group, room, wallHex, 0xb5835c, 0x7c5439, 0xdca064, 0xf6c453);

      // Wave-1 Kitchenette Counter GLB serving as the cozy tea bar
      const counterFallback = new THREE.Group();
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.72, 0.48),
        new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
      );
      counter.position.set(0, floorTopY + 0.36, -0.74);
      counterFallback.add(counter);
      group.add(counterFallback);

      if (!isGhost) {
        void this.swapInBlenderProp(group, counterFallback, 'room_kitchenette_counter.glb', {
          position: [0, floorTopY, -0.74],
          scale: 0.92,
          thickness: 0.016,
          tagKey: 'hotelRoomId',
          tagValue: room.id,
        });
      }

      for (const sx of [-0.36, 0.36]) {
        const stool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.12, 0.42, 10),
          new THREE.MeshStandardMaterial({ color: 0xd47452 })
        );
        stool.position.set(sx, floorTopY + 0.21, 0.18);
        group.add(stool);

        const pendant = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 8, 6),
          new THREE.MeshStandardMaterial({
            color: 0xffe4a0,
            emissive: 0xf6c453,
            emissiveIntensity: 0.85,
          })
        );
        pendant.position.set(sx, 1.98, -0.35);
        group.add(pendant);
      }
    } else if (room.type === 'starlight_suite') {
      this.addDioramaRoomShell(group, room, wallHex, 0x3b4880, 0xd9a84e, 0x5c6fb0, 0xffdf7a);

      const starBedFallback = new THREE.Group();
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.36, 0.78),
        new THREE.MeshStandardMaterial({ color: 0x5b6fa8 })
      );
      bed.position.set(-0.22, floorTopY + 0.18, -0.26);
      starBedFallback.add(bed);
      group.add(starBedFallback);

      if (!isGhost) {
        const starBed = HOTEL_BED_SLEEP_LAYOUTS.starlight_suite;
        void this.swapInBlenderProp(group, starBedFallback, 'prop_bed.glb', {
          position: [starBed.bedOriginX, floorTopY, starBed.bedOriginZ],
          scale: starBed.bedScale,
          rotationY: starBed.bedRotationY,
          thickness: 0.018,
          tagKey: 'hotelRoomId',
          tagValue: room.id,
          onLoaded: (loadedBed) => {
            if (room.needsFluff) {
              const glbPillow = loadedBed.getObjectByName('Pillow');
              if (glbPillow) {
                this.fluffPillows.set(room.id, glbPillow);
              }
            }
          },
        });

        // Wave-1 Living Sofa Table & Media Shelf inside the luxury Starlight Suite
        void loadStyledGlb('room_living_sofa_table.glb', this.toonMap, {
          thickness: 0.016,
        }).then((sofa) => {
          if (this.disposed || !group.parent || sofa.name.startsWith('fallback_')) {
            disposeObject3D(sofa);
            return;
          }
          sofa.position.set(0.38, floorTopY, 0.54);
          sofa.scale.setScalar(0.52);
          sofa.rotation.y = Math.PI;
          tagInteractiveRecursive(sofa, 'hotelRoomId', room.id);
          group.add(sofa);
        });

        void loadStyledGlb('room_living_media_shelf.glb', this.toonMap, {
          thickness: 0.016,
        }).then((media) => {
          if (this.disposed || !group.parent || media.name.startsWith('fallback_')) {
            disposeObject3D(media);
            return;
          }
          media.position.set(0.42, floorTopY, -0.88);
          media.scale.setScalar(0.58);
          tagInteractiveRecursive(media, 'hotelRoomId', room.id);
          group.add(media);
        });
      }

      // Glowing golden crescent moon lamp on the starry indigo back wall
      const moonLamp = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.055, 8, 16, Math.PI * 1.35),
        new THREE.MeshStandardMaterial({
          color: 0xffe88c,
          emissive: 0xf6c453,
          emissiveIntensity: 1.0,
        })
      );
      moonLamp.position.set(0.55, 1.78, -0.88);
      moonLamp.rotation.z = 0.6;
      group.add(moonLamp);

      // Brass canopy posts strictly clamped inside HOTEL_ROOM_WIDTH - 0.16 (local x: -0.86..0.42)
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xe6b64c,
        emissive: 0x705018,
        emissiveIntensity: 0.25,
      });
      for (const px of [-0.74, 0.28]) {
        for (const pz of [-0.66, 0.14]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.025, 0.028, 1.35, 6),
            goldMat
          );
          post.position.set(px, floorTopY + 0.675, pz);
          group.add(post);
        }
      }
      const canopyTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.08, 0.88),
        new THREE.MeshStandardMaterial({ color: 0x3b4880 })
      );
      canopyTop.position.set(-0.23, floorTopY + 1.36, -0.26);
      group.add(canopyTop);
    } else if (room.type === 'deluxe_room') {
      this.addDioramaRoomShell(group, room, wallHex, 0xa8626b, 0x7e4850, 0xf4d58d, 0xffd27a);
      const canopyGold = new THREE.MeshStandardMaterial({ color: 0xe6b64c });
      for (const px of [-0.68, 0.26]) {
        for (const pz of [-0.68, 0.12]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.032, 1.48, 8),
            canopyGold
          );
          post.position.set(px, floorTopY + 0.74, pz);
          group.add(post);
        }
      }
      const canopyDrapes = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.12, 0.9),
        new THREE.MeshStandardMaterial({ color: 0xfff5ea })
      );
      canopyDrapes.position.set(-0.21, floorTopY + 1.48, -0.28);
      group.add(canopyDrapes);
      const bedBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 0.34, 0.72),
        new THREE.MeshStandardMaterial({ color: 0x854d58 })
      );
      bedBase.position.set(-0.21, floorTopY + 0.17, -0.28);
      group.add(bedBase);
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.18, 0.66),
        new THREE.MeshStandardMaterial({ color: 0xfff9f0 })
      );
      mattress.position.set(-0.21, floorTopY + 0.39, -0.28);
      group.add(mattress);
      const quilt = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.08, 0.68),
        new THREE.MeshStandardMaterial({ color: 0xc26e79 })
      );
      quilt.position.set(-0.08, floorTopY + 0.48, -0.28);
      group.add(quilt);
      const lampTable = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.38, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x7c5439 })
      );
      lampTable.position.set(0.6, floorTopY + 0.19, -0.56);
      group.add(lampTable);
      const dlamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 8, 6),
        new THREE.MeshStandardMaterial({
          color: 0xffeeb8,
          emissive: 0xf6c453,
          emissiveIntensity: 0.9,
        })
      );
      dlamp.position.set(0.6, floorTopY + 0.5, -0.56);
      group.add(dlamp);
    } else if (room.type === 'laundry_room') {
      this.addDioramaRoomShell(group, room, wallHex, 0x89bdc2, 0x5c9196, 0x7fd2d0, 0x7ec4cf);
      const machineMat = new THREE.MeshStandardMaterial({ color: 0xf4f7f8 });
      for (const mx of [-0.46, 0.24]) {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.58, 0.72, 0.52),
          machineMat
        );
        body.position.set(mx, floorTopY + 0.36, -0.56);
        group.add(body);
        const drumRim = new THREE.Mesh(
          new THREE.TorusGeometry(0.18, 0.032, 8, 16),
          new THREE.MeshStandardMaterial({ color: 0x7c8e96 })
        );
        drumRim.position.set(mx, floorTopY + 0.34, -0.29);
        group.add(drumRim);
        const drumGlass = new THREE.Group();
        drumGlass.position.set(mx, floorTopY + 0.34, -0.295);
        const waterDisc = new THREE.Mesh(
          new THREE.CircleGeometry(0.16, 14),
          new THREE.MeshStandardMaterial({
            color: 0x6ec3d9,
            emissive: 0x2e7f99,
            emissiveIntensity: 0.35,
          })
        );
        drumGlass.add(waterDisc);
        const paddle = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.04, 0.02),
          new THREE.MeshStandardMaterial({ color: 0xffffff })
        );
        paddle.position.set(0, 0, 0.01);
        drumGlass.add(paddle);
        group.add(drumGlass);
        this.laundryDrums.push(drumGlass);
      }
      // Woven basket + folding bench
      const bench = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.36, 0.38),
        new THREE.MeshStandardMaterial({ color: 0xc29568 })
      );
      bench.position.set(0.05, floorTopY + 0.18, 0.42);
      group.add(bench);
      const towelStack = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.14, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xfff5e4 })
      );
      towelStack.position.set(-0.2, floorTopY + 0.43, 0.42);
      group.add(towelStack);
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.14, 0.28, 10),
        new THREE.MeshStandardMaterial({ color: 0xb8895a })
      );
      basket.position.set(0.66, floorTopY + 0.14, 0.18);
      group.add(basket);
    } else if (room.type === 'linen_closet') {
      this.addDioramaRoomShell(group, room, wallHex, 0xb8966f, 0x7c5e3f, 0xe8d5b8, 0xffdd94);
      const rack = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 1.56, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x9c724c })
      );
      rack.position.set(0, floorTopY + 0.78, -0.78);
      group.add(rack);
      const towelCols = [0xfff6e8, 0xb9d6bc, 0xe8b4a0, 0xd8d0e8];
      for (let sy = 0; sy < 3; sy++) {
        for (let sx = 0; sx < 3; sx++) {
          const stack = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.18, 0.28),
            new THREE.MeshStandardMaterial({ color: towelCols[(sy + sx) % towelCols.length] })
          );
          stack.position.set((sx - 1) * 0.42, floorTopY + 0.32 + sy * 0.44, -0.68);
          group.add(stack);
        }
      }
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.28, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x8d623e })
      );
      crate.position.set(0.42, floorTopY + 0.14, 0.34);
      group.add(crate);
    } else if (room.type === 'ramen_nook') {
      this.addDioramaRoomShell(group, room, wallHex, 0x9c4338, 0x6b2c25, 0xd98f54, 0xffb36b);
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 0.62, 0.44),
        new THREE.MeshStandardMaterial({ color: 0x8d5e3c })
      );
      counter.position.set(0, floorTopY + 0.31, -0.38);
      group.add(counter);
      // Warm noren curtain valance
      for (let ni = 0; ni < 4; ni++) {
        const cloth = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.34, 0.04),
          new THREE.MeshStandardMaterial({ color: ni % 2 === 0 ? 0xa63c32 : 0xc45448 })
        );
        cloth.position.set(-0.54 + ni * 0.36, 1.98, -0.66);
        group.add(cloth);
      }
      // Hanging red paper lanterns
      for (const lx of [-0.52, 0.52]) {
        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 10, 8),
          new THREE.MeshStandardMaterial({
            color: 0xff9a6b,
            emissive: 0xd95838,
            emissiveIntensity: 0.78,
          })
        );
        lantern.scale.set(0.88, 1.15, 0.88);
        lantern.position.set(lx, 1.76, 0.38);
        group.add(lantern);
      }
      // Stools & steaming ramen bowls
      for (const sx of [-0.38, 0.38]) {
        const stool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.12, 0.38, 10),
          new THREE.MeshStandardMaterial({ color: 0x733a2e })
        );
        stool.position.set(sx, floorTopY + 0.19, 0.18);
        group.add(stool);
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.07, 0.09, 10),
          new THREE.MeshStandardMaterial({ color: 0xf4eee2 })
        );
        bowl.position.set(sx, floorTopY + 0.67, -0.36);
        group.add(bowl);
      }
    } else if (room.type === 'herbal_sauna') {
      this.addDioramaRoomShell(group, room, wallHex, 0x9c663a, 0x6e4424, 0xd49b63, 0xffaa55);
      // Tiered cedar benches
      const benchLow = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.28, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xc98d58 })
      );
      benchLow.position.set(-0.24, floorTopY + 0.14, -0.34);
      group.add(benchLow);
      const benchHigh = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.52, 0.36),
        new THREE.MeshStandardMaterial({ color: 0xb87b48 })
      );
      benchHigh.position.set(-0.24, floorTopY + 0.26, -0.74);
      group.add(benchHigh);
      // Glowing river-stone stove
      const stove = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.48, 10),
        new THREE.MeshStandardMaterial({ color: 0x4b4a4a })
      );
      stove.position.set(0.6, floorTopY + 0.24, -0.35);
      group.add(stove);
      const ember = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 6),
        new THREE.MeshStandardMaterial({
          color: 0xff8c42,
          emissive: 0xd94e1f,
          emissiveIntensity: 1.0,
        })
      );
      ember.scale.set(1, 0.5, 1);
      ember.position.set(0.6, floorTopY + 0.5, -0.35);
      group.add(ember);
      const steamGroup = new THREE.Group();
      steamGroup.position.set(0.6, floorTopY + 0.62, -0.35);
      steamGroup.userData.noOutline = true;
      steamGroup.userData.noToonConvert = true;
      for (let si = 0; si < 3; si++) {
        const wisp = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 7, 6),
          new THREE.MeshBasicMaterial({
            color: 0xfff8ee,
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
          })
        );
        wisp.position.set((si - 1) * 0.08, si * 0.14, 0);
        wisp.userData.noOutline = true;
        wisp.userData.noToonConvert = true;
        wisp.userData.steamPhase = si * 0.33;
        steamGroup.add(wisp);
      }
      group.add(steamGroup);
      this.spaSteamGroups.push(steamGroup);
    } else if (room.type === 'music_lounge') {
      this.addDioramaRoomShell(group, room, wallHex, 0x4b3a54, 0x322638, 0xeab86c, 0xffd27d);
      // Low walnut console + turntable
      const consoleBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.48, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x6b4730 })
      );
      consoleBox.position.set(-0.18, floorTopY + 0.24, -0.58);
      group.add(consoleBox);
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.08, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xd9a84e })
      );
      deck.position.set(-0.18, floorTopY + 0.52, -0.58);
      group.add(deck);
      const vinyl = new THREE.Group();
      vinyl.position.set(-0.2, floorTopY + 0.57, -0.58);
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.015, 16),
        new THREE.MeshStandardMaterial({ color: 0x1e1e24 })
      );
      vinyl.add(disc);
      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10),
        new THREE.MeshStandardMaterial({ color: 0xe87b56 })
      );
      vinyl.add(label);
      const notch = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.022, 0.015),
        new THREE.MeshStandardMaterial({ color: 0xf6c453 })
      );
      notch.position.set(0.07, 0, 0);
      vinyl.add(notch);
      group.add(vinyl);
      this.turntableDiscs.push(vinyl);
      // Twin speakers
      for (const sx of [-0.66, 0.36]) {
        const spk = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.42, 0.26),
          new THREE.MeshStandardMaterial({ color: 0x2f252e })
        );
        spk.position.set(sx, floorTopY + 0.69, -0.62);
        group.add(spk);
        const cone = new THREE.Mesh(
          new THREE.CircleGeometry(0.08, 10),
          new THREE.MeshStandardMaterial({ color: 0xeab86c })
        );
        cone.position.set(sx, floorTopY + 0.68, -0.485);
        group.add(cone);
      }
      // Plush armchair
      const chair = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.36, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x9c5c75 })
      );
      chair.position.set(0.56, floorTopY + 0.18, 0.34);
      group.add(chair);
    } else if (room.type === 'observatory') {
      this.addDioramaRoomShell(group, room, wallHex, 0x323d66, 0xc9a24e, 0x5c72b5, 0xffe88c);
      // Brass telescope on tripod
      const tripodHub = new THREE.Vector3(-0.18, floorTopY + 0.72, -0.2);
      const brassScope = new THREE.MeshStandardMaterial({
        color: 0xe6b64c,
        emissive: 0x7a5210,
        emissiveIntensity: 0.25,
      });
      for (let li = 0; li < 3; li++) {
        const ang = (li / 3) * Math.PI * 2 + 0.3;
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.028, 0.82, 6),
          new THREE.MeshStandardMaterial({ color: 0x6e4f36 })
        );
        leg.position.set(
          tripodHub.x + Math.cos(ang) * 0.18,
          floorTopY + 0.36,
          tripodHub.z + Math.sin(ang) * 0.18
        );
        leg.rotation.z = -Math.cos(ang) * 0.36;
        leg.rotation.x = Math.sin(ang) * 0.36;
        group.add(leg);
      }
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.06, 0.92, 12),
        brassScope
      );
      barrel.position.set(tripodHub.x + 0.08, tripodHub.y + 0.12, tripodHub.z + 0.02);
      barrel.rotation.z = -0.82;
      group.add(barrel);
      // Glowing celestial globe
      const globeStand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.12, 0.34, 8),
        brassScope
      );
      globeStand.position.set(0.56, floorTopY + 0.17, -0.42);
      group.add(globeStand);
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 10),
        new THREE.MeshStandardMaterial({
          color: 0x4f68a8,
          emissive: 0x7c9ae6,
          emissiveIntensity: 0.45,
        })
      );
      globe.position.set(0.56, floorTopY + 0.5, -0.42);
      group.add(globe);
    }

    // Arched upper trim, Status Light orb, Litter & Repair Wrench for every built room
    if (room.type !== null) {
      const archTrim = new THREE.Mesh(
        new THREE.BoxGeometry(HOTEL_ROOM_WIDTH - 0.14, 0.14, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xe6d6b8 })
      );
      archTrim.position.set(0, HOTEL_FLOOR_HEIGHT - 0.2, HOTEL_ROOM_DEPTH * 0.44);
      group.add(archTrim);

      // Emissive Green / Yellow / Red Status Orb on upper front fascia
      const statusHex = HOTEL_STATUS_LIGHT_HEX[room.statusLight ?? 'green'];
      const statusOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        new THREE.MeshStandardMaterial({
          color: statusHex,
          emissive: statusHex,
          emissiveIntensity: 0.9,
        })
      );
      statusOrb.name = 'hotel_status_orb';
      statusOrb.position.set(HOTEL_ROOM_WIDTH * 0.5 - 0.28, HOTEL_FLOOR_HEIGHT - 0.2, HOTEL_ROOM_DEPTH * 0.5 + 0.03);
      statusOrb.userData.noOutline = true;
      group.add(statusOrb);

      // Small 3D crumpled paper / rumpled cushion litter meshes inside dirty rooms
      if (room.needsFluff || (room.messLevel ?? 0) >= 40) {
        const litterOffsets: [number, number, number][] = [
          [-0.58, floorTopY + 0.06, 0.68],
          [0.12, floorTopY + 0.06, 0.72],
          [0.64, floorTopY + 0.06, 0.58],
        ];
        for (let li = 0; li < litterOffsets.length; li++) {
          const [lx, ly, lz] = litterOffsets[li];
          const paper = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.085, 0),
            new THREE.MeshStandardMaterial({ color: li === 1 ? 0xefe3c8 : 0xfbf7ed })
          );
          paper.position.set(lx, ly, lz);
          paper.scale.set(1.15, 0.68, 0.95);
          group.add(paper);
        }
      }

      // Visual Lv.2 & Lv.3 boutique upgrades
      const level = room.level ?? 1;
      if (level >= 2) {
        const plantPot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.075, 0.18, 8),
          new THREE.MeshStandardMaterial({ color: 0xc86448 })
        );
        plantPot.position.set(-0.74, floorTopY + 0.09, 0.62);
        group.add(plantPot);

        const foliage = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0x628c5c })
        );
        foliage.position.set(-0.74, floorTopY + 0.34, 0.62);
        group.add(foliage);
      }
      if (level >= 3) {
        const chandelier = new THREE.Mesh(
          new THREE.TorusGeometry(0.24, 0.04, 6, 12),
          new THREE.MeshStandardMaterial({
            color: 0xf6c453,
            emissive: 0xffd27d,
            emissiveIntensity: 0.9,
          })
        );
        chandelier.rotation.x = Math.PI / 2;
        chandelier.position.set(0, 2.22, 0.05);
        group.add(chandelier);
      }
    }

    if (!isGhost) {
      applyThickToonOutline(group, this.toonMap, { thickness: 0.018 });
      tagInteractiveRecursive(group, 'hotelRoomId', room.id);
    }
    return group;
  }

  private addStaffAccessoryProps(container: THREE.Group, staffRole: string): void {
    const props = new THREE.Group();
    if (staffRole === 'maid' || staffRole === 'housekeeper') {
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.34, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xfffdf8 })
      );
      apron.position.set(0, 0.38, 0.24);
      props.add(apron);

      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6),
        new THREE.MeshStandardMaterial({ color: 0x8d5e3c })
      );
      handle.position.set(0.32, 0.48, 0.18);
      handle.rotation.z = -0.35;
      props.add(handle);

      const plume = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xfdf2d0 })
      );
      plume.position.set(0.42, 0.68, 0.18);
      props.add(plume);
    } else if (staffRole === 'engineer' || staffRole === 'bellhop') {
      // Sunny yellow hard-hat + silver wrench
      const hatDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        new THREE.MeshStandardMaterial({ color: 0xf6c453 })
      );
      hatDome.position.set(0, 0.96, 0);
      props.add(hatDome);

      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.25, 0.04, 10),
        new THREE.MeshStandardMaterial({ color: 0xe0a82e })
      );
      brim.position.set(0, 0.96, 0.04);
      props.add(brim);

      const wrenchShaft = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.34, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xc2ccd1 })
      );
      wrenchShaft.position.set(0.32, 0.52, 0.2);
      wrenchShaft.rotation.z = -0.38;
      props.add(wrenchShaft);
    } else if (staffRole === 'receptionist' || staffRole === 'concierge') {
      // Crisp bowtie + boutique pillbox cap
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.18, 0.14, 10),
        new THREE.MeshStandardMaterial({ color: 0x3b6e52 })
      );
      cap.position.set(0, 1.02, 0);
      props.add(cap);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.185, 0.185, 0.035, 10),
        new THREE.MeshStandardMaterial({ color: 0xf6c453 })
      );
      band.position.set(0, 0.97, 0);
      props.add(band);

      const bowL = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.07, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xc84b4b })
      );
      bowL.position.set(-0.06, 0.52, 0.24);
      bowL.rotation.z = 0.25;
      props.add(bowL);

      const bowR = bowL.clone();
      bowR.position.set(0.06, 0.52, 0.24);
      bowR.rotation.z = -0.25;
      props.add(bowR);
    }
    applyThickToonOutline(props, this.toonMap, { thickness: 0.012 });
    container.add(props);
  }

  private mapHotelNormalizedX(nx: number): number {
    const clamped = clamp01(nx);
    const elevX = computeHotelElevatorX(this.currentSlotsPerFloor);
    const slotXs = computeHotelSlotXs(this.currentSlotsPerFloor);
    const maxRightX = slotXs[slotXs.length - 1] + 0.35;
    return elevX + clamped * (maxRightX - elevX);
  }

  private applyHotelGuestPose(fig: THREE.Group, elapsedSec: number): void {
    const inner = fig.userData.poseWrapper as THREE.Group | undefined;
    if (!inner) return;

    const roomType = fig.userData.roomType as HotelRoomType | undefined;
    const phase = fig.userData.phase as HotelGuest['phase'] | undefined;
    const isStaying = phase === 'staying';
    const isUsingAmenity = phase === 'using_amenity';
    const phaseOffset = (fig.userData.phaseOffset as number | undefined) ?? 0;
    const hiddenParts = fig.userData.reclineHiddenParts as THREE.Mesh[] | undefined;

    if (isStaying && isSleepingBedRoomType(roomType)) {
      // Horizontally reclined on top of the bed, head resting near the pillow, face up!
      fig.userData.isReclining = true;
      if (hiddenParts) {
        for (const part of hiddenParts) {
          part.visible = false;
        }
      }
      const bedLayout = HOTEL_BED_SLEEP_LAYOUTS[roomType];
      inner.rotation.order = 'YXZ';
      inner.rotation.x = -Math.PI / 2;
      inner.rotation.y = bedLayout.bedRotationY + Math.PI / 2;
      inner.rotation.z = 0;

      const baseScale = (fig.userData.reclineScale as number | undefined) ?? 0.58;
      const breathe = Math.sin(elapsedSec * 1.9 + phaseOffset) * 0.032;
      const scaleX = baseScale * (1 + breathe * 0.45);
      const scaleZ = baseScale * (1 + breathe);
      inner.scale.set(scaleX, baseScale, scaleZ);

      const reclinedMinY = (fig.userData.reclinedMinY as number | undefined) ?? -0.2;
      const reclinedCenterX = (fig.userData.reclinedCenterX as number | undefined) ?? 0;
      const reclinedCenterZ = (fig.userData.reclinedCenterZ as number | undefined) ?? 0;
      inner.position.set(
        -reclinedCenterX * baseScale,
        -reclinedMinY * scaleZ,
        -reclinedCenterZ * scaleX
      );
      return;
    }

    fig.userData.isReclining = false;
    if (hiddenParts) {
      for (const part of hiddenParts) {
        part.visible = true;
      }
    }
    inner.rotation.order = 'XYZ';
    inner.rotation.x = 0;
    inner.rotation.z = 0;

    if (isUsingAmenity) {
      // Lively upright bob inside shared amenity rooms (never reclined, never Zzz!)
      const amenityScale = 0.6;
      inner.scale.setScalar(amenityScale);
      inner.rotation.y =
        ((fig.userData.facingYaw as number | undefined) ?? 0) +
        Math.sin(elapsedSec * 1.7 + phaseOffset) * 0.14;
      inner.position.set(0, Math.abs(Math.sin(elapsedSec * 3.4 + phaseOffset)) * 0.045, 0);
      return;
    }

    // Upright standing / walking / non-bedroom pose
    const standScale = (fig.userData.standScale as number | undefined) ?? 0.68;
    inner.scale.setScalar(standScale);
    inner.rotation.y = (fig.userData.facingYaw as number | undefined) ?? 0;
    inner.position.set(0, 0, 0);
  }

  private async spawnHotelGuestModel(
    guestId: string,
    visitorId: VisitorId,
    container: THREE.Group
  ): Promise<void> {
    if (this.loadingHotelGuestIds.has(guestId)) return;
    this.loadingHotelGuestIds.add(guestId);

    const visitorInfo = getVisitorInfo(visitorId);
    try {
      const loaded = await loadStyledGlb(visitorInfo.modelFile, this.toonMap, {
        thickness: 0.018,
      });
      this.loadingHotelGuestIds.delete(guestId);

      if (this.disposed || !container.parent) {
        disposeObject3D(loaded);
        return;
      }

      // Compute exact upright & reclined bounding metrics (excluding rear tails/quills & outlines)
      const poseWrapper = new THREE.Group();
      const metrics = computeGuestReclineMetrics(loaded, poseWrapper);

      container.userData.visitorColorHex = VISITOR_COLOR_HEX[visitorId] ?? 0xd97448;
      container.userData.poseWrapper = poseWrapper;
      container.userData.standScale = metrics.standScale;
      container.userData.reclineScale = metrics.reclineScale;
      container.userData.reclinedMinY = metrics.reclinedMinY;
      container.userData.reclinedHeight = metrics.reclinedHeight;
      container.userData.reclinedCenterX = metrics.reclinedCenterX;
      container.userData.reclinedCenterZ = metrics.reclinedCenterZ;
      container.userData.reclineHiddenParts = metrics.reclineHiddenParts;
      container.add(poseWrapper);
      this.applyHotelGuestPose(container, 0);
    } catch {
      this.loadingHotelGuestIds.delete(guestId);
    }
  }

  private async spawnHotelStaffModel(
    staffKey: string,
    staffRole: string,
    container: THREE.Group
  ): Promise<void> {
    if (this.loadingHotelStaffIds.has(staffKey)) return;
    this.loadingHotelStaffIds.add(staffKey);

    const modelFile = HOTEL_STAFF_MODEL_FILE[staffRole] ?? 'visitor_calico_cat.glb';
    try {
      const loaded = await loadStyledGlb(modelFile, this.toonMap, {
        thickness: 0.018,
      });
      this.loadingHotelStaffIds.delete(staffKey);

      if (this.disposed || !container.parent) {
        disposeObject3D(loaded);
        return;
      }

      const wrapper = new THREE.Group();
      wrapper.add(loaded);
      this.addStaffAccessoryProps(wrapper, staffRole);
      wrapper.scale.setScalar(0.68);
      container.add(wrapper);
    } catch {
      this.loadingHotelStaffIds.delete(staffKey);
    }
  }

  private syncHotelCharacters(
    guests: readonly HotelGuest[],
    staff: readonly HotelStaffMember[]
  ): void {
    const guestIds = new Set(guests.map((g) => g.id));
    for (const [id, mesh] of Array.from(this.hotelGuestMeshes.entries())) {
      if (!guestIds.has(id)) {
        this.hotelCharactersRoot.remove(mesh);
        disposeObject3D(mesh);
        this.hotelGuestMeshes.delete(id);
        this.setGuestIndicator(id, null);
      }
    }

    const roomById = new Map<string, HotelRoomSlot>();
    if (this.lastHotelState) {
      for (const r of this.lastHotelState.rooms) {
        roomById.set(r.id, r);
      }
    }

    let awaitingFallbackIdx = 0;
    for (const g of guests) {
      let fig = this.hotelGuestMeshes.get(g.id);
      if (!fig) {
        fig = new THREE.Group();
        fig.userData.visitorId = g.visitorId;
        fig.userData.phaseOffset = (g.id.charCodeAt(g.id.length - 1) || 0) * 0.7;
        this.hotelCharactersRoot.add(fig);
        this.hotelGuestMeshes.set(g.id, fig);
        void this.spawnHotelGuestModel(g.id, g.visitorId, fig);
      }

      const deskLayout = getCheckInDeskLayout(this.currentSlotsPerFloor);
      const room = roomById.get(g.targetRoomId);
      const amenityRoom = g.activeAmenityRoomId
        ? roomById.get(g.activeAmenityRoomId)
        : undefined;
      const roomType = room?.type ?? undefined;
      const isSleepingInBedroom =
        g.phase === 'staying' && Boolean(room) && isSleepingBedRoomType(room!.type);
      fig.userData.phase = g.phase;
      fig.userData.roomType = roomType;

      const inElevator =
        g.phase === 'riding_elevator' ||
        g.phase === 'riding_to_amenity' ||
        g.phase === 'riding_back_to_room' ||
        g.phase === 'riding_down';
      const isWalkingPhase =
        g.phase === 'walking_to_amenity' ||
        g.phase === 'going_to_amenity_elevator' ||
        g.phase === 'returning_from_amenity_elevator' ||
        g.phase === 'walking_to_room' ||
        g.phase === 'leaving_to_elevator';

      let targetX: number;
      let targetY: number;
      let targetZ: number;
      let facingYaw = 0;

      if (g.phase === 'awaiting_checkin') {
        const slotIdx = g.deskSlotIndex ?? (awaitingFallbackIdx % 2);
        awaitingFallbackIdx++;
        // Queue neatly in front of the Reception Desk across all wing widths
        targetX = deskLayout.x + (slotIdx === 0 ? -0.24 : 0.34);
        targetY = 0.06;
        targetZ = deskLayout.maxZ + 0.38;
        facingYaw = slotIdx === 0 ? -0.18 : -0.35;
      } else if (g.phase === 'lobby_wait') {
        targetX = this.mapHotelNormalizedX(g.x);
        targetY = 0.06;
        targetZ = HOTEL_TOWER_Z + 0.38;
        facingYaw = 0;
      } else if (g.phase === 'using_amenity' && amenityRoom && amenityRoom.floor >= 2) {
        // Multi-guest upright visit inside shared amenity room (max 3 slots, ZERO Zzz!)
        const slotXs = computeHotelSlotXs(this.currentSlotsPerFloor);
        const slotX = slotXs[amenityRoom.slotIndex] ?? 0;
        const floorY = (amenityRoom.floor - 1) * HOTEL_FLOOR_HEIGHT;
        const floorTopY = floorY + 0.115;
        const amenityOffsets = [-0.44, 0, 0.44] as const;
        const aIdx = g.amenitySlotIndex ?? 1;
        targetX = slotX + (amenityOffsets[aIdx] ?? 0);
        targetY = floorTopY;
        targetZ = HOTEL_TOWER_Z + 0.25;
        facingYaw = aIdx === 0 ? 0.35 : aIdx === 2 ? -0.35 : 0;
      } else if (g.phase === 'staying' && room && room.floor >= 2) {
        const slotXs = computeHotelSlotXs(this.currentSlotsPerFloor);
        const slotX = slotXs[room.slotIndex] ?? 0;
        const floorY = (room.floor - 1) * HOTEL_FLOOR_HEIGHT;
        const floorTopY = floorY + 0.115;

        if (isSleepingBedRoomType(room.type)) {
          const bedTarget = getSleepingBedTargetPosition(
            room.type,
            slotX,
            floorTopY,
            HOTEL_TOWER_Z
          );
          targetX = bedTarget.x;
          targetY = bedTarget.y;
          targetZ = bedTarget.z;
          facingYaw = bedTarget.yaw;
        } else {
          // Non-bedroom stays remain strictly upright with zero Zzz
          targetX = slotX;
          targetY = floorTopY;
          targetZ = HOTEL_TOWER_Z + 0.32;
          facingYaw = 0;
        }
      } else {
        const elevX = computeHotelElevatorX(this.currentSlotsPerFloor);
        targetX = inElevator
          ? elevX
          : this.mapHotelNormalizedX(g.x);
        targetY = Math.max(0.08, (g.floor - 1) * HOTEL_FLOOR_HEIGHT + 0.115);
        targetZ = isWalkingPhase ? HOTEL_TOWER_Z + 0.55 : HOTEL_TOWER_Z + 0.28;
        facingYaw =
          g.phase === 'walking_to_room' || g.phase === 'walking_to_amenity'
            ? Math.PI / 2
            : -Math.PI / 2;
      }

      fig.userData.targetX = targetX;
      fig.userData.targetY = targetY;
      fig.userData.targetZ = targetZ;
      fig.userData.facingYaw = facingYaw;
      fig.userData.inElevator = inElevator;
      fig.visible = true;
      if (fig.userData.initialized !== true) {
        fig.position.set(targetX, targetY, targetZ);
        fig.userData.initialized = true;
      }
      this.applyHotelGuestPose(fig, 0);

      // Don't clobber an active [E] Check In swap-in prompt controlled by Steep3DWorld
      if (g.phase === 'awaiting_checkin') {
        const currentDesired = this.desiredGuestIndicators.get(g.id);
        if (currentDesired?.kind !== 'interact') {
          this.setGuestIndicator(g.id, { kind: 'desk_wait' });
        }
      } else if (isSleepingInBedroom) {
        this.setGuestIndicator(g.id, { kind: 'sleep' });
      } else {
        this.setGuestIndicator(g.id, null);
      }

      // Lively Community floating social emote / micro-chat bubble sprite
      const bubbleText = g.socialBubble
        ? `${g.socialBubble.emoji} ${g.socialBubble.text}`
        : '';
      const existingBubble = this.socialBubbleSprites.get(g.id);
      if (bubbleText) {
        if (!existingBubble || existingBubble.text !== bubbleText) {
          if (existingBubble) {
            fig.remove(existingBubble.sprite);
            existingBubble.sprite.material.map?.dispose();
            existingBubble.sprite.material.dispose();
          }
          const sprite = this.createSocialBubbleSprite(bubbleText);
          sprite.position.set(0, 1.55, 0.15);
          sprite.userData.noOutline = true;
          sprite.userData.noToonConvert = true;
          fig.add(sprite);
          this.socialBubbleSprites.set(g.id, { sprite, text: bubbleText });
        }
      } else if (existingBubble) {
        fig.remove(existingBubble.sprite);
        existingBubble.sprite.material.map?.dispose();
        existingBubble.sprite.material.dispose();
        this.socialBubbleSprites.delete(g.id);
      }
    }

    const staffKeys = new Set<string>(staff.map((s) => s.instanceId || s.id));
    for (const [key, mesh] of Array.from(this.hotelStaffMeshes.entries())) {
      if (!staffKeys.has(key)) {
        this.hotelCharactersRoot.remove(mesh);
        disposeObject3D(mesh);
        this.hotelStaffMeshes.delete(key);
      }
    }

    const receptionistDesk = getCheckInDeskLayout(this.currentSlotsPerFloor);
    for (const s of staff) {
      const key = s.instanceId || s.id;
      const role = s.role ?? s.id;
      let fig = this.hotelStaffMeshes.get(key);
      if (!fig) {
        fig = new THREE.Group();
        this.hotelCharactersRoot.add(fig);
        this.hotelStaffMeshes.set(key, fig);
        void this.spawnHotelStaffModel(key, role, fig);
      }
      const isFloor1Receptionist = role === 'receptionist' && s.floor <= 1;
      const targetX = isFloor1Receptionist
        ? receptionistDesk.maxX + 0.35
        : this.mapHotelNormalizedX(s.x);
      const targetY = Math.max(0, (s.floor - 1) * HOTEL_FLOOR_HEIGHT + 0.115);
      const targetZ = isFloor1Receptionist
        ? receptionistDesk.z + 0.18
        : HOTEL_TOWER_Z + 0.34;
      fig.userData.targetX = targetX;
      fig.userData.targetY = targetY;
      fig.userData.targetZ = targetZ;
      fig.visible = s.floor >= 2 || role === 'receptionist';
      if (fig.userData.initialized !== true) {
        fig.position.set(targetX, targetY, targetZ);
        fig.userData.initialized = true;
      }
    }
  }

  public update(dtSec: number, elapsedSec: number): void {
    const dt = Math.min(dtSec, 0.1);

    // 1. Continuous 24h Day/Night Cycle blended with optional Bedtime Starry Indigo
    if (this.dayCycleMode === 'realtime') {
      this.cycleHour = getRealtimeHour();
    } else {
      this.cycleHour = advanceCycleHour(
        this.cycleHour,
        dt,
        this.cycleDurationSec
      );
    }
    const sample = sampleDayNightLighting(this.cycleHour);
    const g = sample.lanternGlow;

    if (
      this.onCycleHourChange &&
      (sample.phase !== this.lastReportedPhase ||
        elapsedSec - this.lastReportedCycleAt >= 1.5)
    ) {
      this.lastReportedPhase = sample.phase;
      this.lastReportedCycleAt = elapsedSec;
      this.onCycleHourChange(this.cycleHour);
    }

    const bedtimeTarget = this.bedtimeLocked ? 1 : 0;
    this.bedtimeLerp +=
      (bedtimeTarget - this.bedtimeLerp) * (1 - Math.exp(-2.8 * dt));
    const b = this.bedtimeLerp;

    this.tempSkyColor.setHex(sample.skyHex);
    if (b > 0.001) {
      this.tempSkyColor.lerp(this.bedtimeSkyColor, b);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.tempSkyColor);
    } else {
      this.scene.background = this.tempSkyColor.clone();
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.tempSkyColor);
      this.scene.fog.density = sample.fogDensity + b * 0.006;
    }

    this.hemiLight.color.setHex(sample.hemiSkyHex);
    this.hemiLight.groundColor.setHex(sample.hemiGroundHex);
    const baseHemiIntensity = sample.hemiIntensity;

    this.sunLight.color.setHex(sample.sunColorHex);
    this.sunLight.position.set(
      sample.celestialPos.x,
      sample.celestialPos.y,
      sample.celestialPos.z
    );
    const baseSunIntensity = sample.sunIntensity;

    this.fillLight.color.setHex(sample.fillColorHex);
    const baseFillIntensity = sample.fillIntensity;

    const flicker = Math.sin(elapsedSec * 3.1) * 0.12;
    const basePorchIntensity = 0.85 + g * 2.3 + flicker;
    const baseLanternIntensity =
      0.95 + g * 1.9 + Math.sin(elapsedSec * 1.6) * 0.25;

    const hasParol = this.parolLight.userData.hasParol === true;
    const baseParolIntensity = hasParol
      ? 0.9 + g * 2.4 + Math.sin(elapsedSec * 4.0) * 0.18
      : 0;

    // Warm golden Hotel interior sconce glow intensifies with lanternGlow and bedtime
    const nightGlow = Math.max(g, b);
    for (let i = 0; i < this.hotelRoomLights.length; i++) {
      this.hotelRoomLights[i].intensity =
        0.75 + nightGlow * 2.1 + Math.sin(elapsedSec * 1.8 + i) * 0.1;
    }

    if (b > 0.001) {
      this.hemiLight.color.lerp(this.bedtimeHemiSky, b);
      this.hemiLight.groundColor.lerp(this.bedtimeHemiGround, b);
      this.sunLight.color.lerp(this.bedtimeSunColor, b);

      this.hemiLight.intensity = baseHemiIntensity + (0.45 - baseHemiIntensity) * b;
      this.sunLight.intensity = baseSunIntensity + (0.28 - baseSunIntensity) * b;
      this.fillLight.intensity = baseFillIntensity + (0.14 - baseFillIntensity) * b;
      this.porchLight.intensity =
        basePorchIntensity + (3.2 + flicker - basePorchIntensity) * b;
      this.breathingLanternLight.intensity =
        baseLanternIntensity +
        (3.0 + Math.sin(elapsedSec * 1.1) * 0.3 - baseLanternIntensity) * b;
      this.parolLight.intensity = hasParol
        ? baseParolIntensity +
          (3.1 + Math.sin(elapsedSec * 2.5) * 0.2 - baseParolIntensity) * b
        : 0;
    } else {
      this.hemiLight.intensity = baseHemiIntensity;
      this.sunLight.intensity = baseSunIntensity;
      this.fillLight.intensity = baseFillIntensity;
      this.porchLight.intensity = basePorchIntensity;
      this.breathingLanternLight.intensity = baseLanternIntensity;
      this.parolLight.intensity = baseParolIntensity;
    }

    // Visible 3D Sun disc + soft halo arc
    const sunOpacity = sample.sunDiscPos.opacity * (1 - b * 0.92);
    const showSun = sample.sunDiscPos.visible && sunOpacity > 0.01;
    this.sunGroup.visible = showSun;
    if (showSun) {
      this.sunGroup.position.set(
        sample.sunDiscPos.x,
        sample.sunDiscPos.y,
        sample.sunDiscPos.z
      );
      this.sunDiscMat.opacity = sunOpacity;
      this.sunDiscMat.color
        .setHex(sample.sunColorHex)
        .lerp(this.warmSunCore, 0.35);
      this.sunHaloMat.opacity = sunOpacity * 0.72;
      this.sunHaloMat.color.setHex(sample.sunColorHex);
      const pulse = 1 + Math.sin(elapsedSec * 0.9) * 0.04;
      this.sunHaloSprite.scale.set(6.5 * pulse, 6.5 * pulse, 1);
    }

    // Visible 3D Moon disc + soft glow arc
    const moonOpacity = Math.max(sample.moonDiscPos.opacity, b * 0.92);
    const showMoon =
      (sample.moonDiscPos.visible || b > 0.05) && moonOpacity > 0.01;
    this.moonGroup.visible = showMoon;
    if (showMoon) {
      this.moonGroup.position.set(
        sample.moonDiscPos.x,
        sample.moonDiscPos.y,
        sample.moonDiscPos.z
      );
      this.moonDiscMat.opacity = moonOpacity;
      this.moonGlowMat.opacity = moonOpacity * 0.55;
    }

    // Starry indigo canopy fades in with starOpacity & Bedtime curfew
    const starMat = this.starPoints.material as THREE.PointsMaterial;
    const starStrength = Math.max(sample.starOpacity, b);
    starMat.opacity =
      starStrength > 0.005
        ? starStrength * (0.76 + Math.sin(elapsedSec * 1.5) * 0.14)
        : 0;

    // Gentle sleeping breathing animation on the Owl at the Brew Counter during bedtime
    if (b > 0.005) {
      const sleepFollow = 1 - Math.exp(-3.5 * dt);
      if (this.bedtimeLocked) {
        this.owlContainer.position.x +=
          (BEDTIME_OWL_POS.x - this.owlContainer.position.x) * sleepFollow;
        this.owlContainer.position.z +=
          (BEDTIME_OWL_POS.z - this.owlContainer.position.z) * sleepFollow;
        this.owlContainer.position.y *= 0.85;
        this.owlContainer.rotation.y = lerpAngle(
          this.owlContainer.rotation.y,
          0.25,
          sleepFollow
        );
      }

      const sleepBreathe = Math.sin(elapsedSec * 1.35);
      const sx = 1 + sleepBreathe * 0.025 * b;
      const sy = 1 - sleepBreathe * 0.03 * b;
      this.owlContainer.scale.set(sx, sy, sx);
      this.owlContainer.rotation.x = (0.12 + sleepBreathe * 0.03) * b;
      if (this.bedtimeLocked) {
        this.owlContainer.rotation.z = 0.08 * b;
      }
    } else if (
      this.owlContainer.scale.x !== 1 ||
      this.owlContainer.scale.y !== 1 ||
      this.owlContainer.rotation.x !== 0
    ) {
      this.owlContainer.scale.set(1, 1, 1);
      this.owlContainer.rotation.x = 0;
    }

    // 2. Gentle tree sway
    for (const tree of this.trees) {
      tree.group.rotation.z = Math.sin(elapsedSec * 0.9 + tree.phase) * 0.02;
    }

    // 3. Hanging terrace-grid decor AND overhead café-hook hanging decor gentle breeze swing
    for (const rec of this.mountedGridDecor.values()) {
      if (rec.hangingPivot) {
        rec.hangingPivot.rotation.z = Math.sin(elapsedSec * 1.8 + rec.swayPhase) * 0.055;
        rec.hangingPivot.rotation.x = Math.cos(elapsedSec * 1.3 + rec.swayPhase) * 0.03;
      }
    }
    for (const rec of this.mountedDecor.values()) {
      if (rec.hangingPivot) {
        rec.hangingPivot.rotation.z = Math.sin(elapsedSec * 1.65 + rec.swayPhase) * 0.05;
        rec.hangingPivot.rotation.x = Math.cos(elapsedSec * 1.2 + rec.swayPhase) * 0.025;
      }
    }

    // 4. Herb garden blooming plots (smooth scale pop-in for 0..7 active days)
    for (let i = 0; i < this.herbPlots.length; i++) {
      const plot = this.herbPlots[i];
      const shouldBloom = i < this.targetBloomStage;
      const targetScale = shouldBloom ? 1.0 : 0.01;
      const cur = plot.scale.x;
      const next = cur + (targetScale - cur) * (1 - Math.exp(-6 * dt));
      plot.scale.setScalar(next);
      plot.visible = next > 0.03;
      if (shouldBloom) {
        plot.rotation.y = Math.sin(elapsedSec * 1.2 + i) * 0.08;
      }
    }

    // 4b. Apothecary lantern beacon gentle pulse (amber when urgent alert, soft emerald otherwise)
    if (this.apothecaryBeaconLight && this.apothecaryBeaconMat) {
      if (this.apothecaryHasUrgentAlert) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 5.2);
        this.apothecaryBeaconMat.color.setHex(0xffe7b3);
        this.apothecaryBeaconMat.emissive.setHex(0xf6a623);
        this.apothecaryBeaconMat.emissiveIntensity = 0.95 + pulse * 0.85;
        this.apothecaryBeaconLight.color.setHex(0xf6a623);
        this.apothecaryBeaconLight.intensity = 1.45 + pulse * 1.4;
      } else if (this.apothecaryNeedsCheckIn) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 2.4);
        this.apothecaryBeaconMat.color.setHex(0xdff5e5);
        this.apothecaryBeaconMat.emissive.setHex(0x4caf6e);
        this.apothecaryBeaconMat.emissiveIntensity = 0.75 + pulse * 0.55;
        this.apothecaryBeaconLight.color.setHex(0x4caf6e);
        this.apothecaryBeaconLight.intensity = 1.0 + pulse * 0.85;
      } else {
        this.apothecaryBeaconMat.color.setHex(0xdff5e5);
        this.apothecaryBeaconMat.emissive.setHex(0x4caf6e);
        this.apothecaryBeaconMat.emissiveIntensity = 0.45;
        this.apothecaryBeaconLight.color.setHex(0x4caf6e);
        this.apothecaryBeaconLight.intensity = 0.65;
      }
    }

    // 5. Visitors walk-in, seated idle, sip-delight, walk-out & teacup steam rise
    for (const visitor of this.activeVisitors.values()) {
      if (visitor.phase === 'walking_in') {
        visitor.phaseElapsedSec = Math.min(
          WALK_IN_DURATION_SEC,
          visitor.phaseElapsedSec + dt
        );
      } else if (visitor.phase === 'leaving_happy') {
        visitor.phaseElapsedSec = Math.min(
          SIP_DELIGHT_SEC + WALK_OUT_DURATION_SEC,
          visitor.phaseElapsedSec + dt
        );
      } else if (visitor.phase === 'leaving_timeout') {
        visitor.phaseElapsedSec = Math.min(
          WALK_OUT_DURATION_SEC,
          visitor.phaseElapsedSec + dt
        );
      }

      this.positionVisitorForPhase(visitor, dt, elapsedSec);

      if (visitor.cupGroup) {
        visitor.cupGroup.traverse((child) => {
          if (child.userData.isSteamWisp) {
            const cycle = (elapsedSec * 0.55 + visitor.phaseOffset) % 1;
            child.position.y = 0.24 + cycle * 0.28;
            child.scale.setScalar(0.8 + cycle * 0.5);
          }
        });
      }
    }

    // 5b. Animate carrying-cup steam + pulsing golden target ring
    if (this.carryingCupMesh) {
      this.carryingCupMesh.traverse((child) => {
        if (child.userData.isSteamWisp) {
          const cycle = (elapsedSec * 0.65) % 1;
          child.position.y = 0.24 + cycle * 0.26;
          child.scale.setScalar(0.8 + cycle * 0.45);
        }
      });
      this.updateCarryingTargetRingPosition();
    }
    if (this.carryingTargetRing.visible) {
      const pulse = 1 + Math.sin(elapsedSec * 5.2) * 0.12;
      this.carryingTargetRing.scale.setScalar(pulse);
      const ringMat = this.carryingTargetRing.material as THREE.MeshBasicMaterial;
      ringMat.opacity = 0.65 + Math.sin(elapsedSec * 5.2) * 0.25;
    }

    // 5c. Animate 3D Cutaway Hotel Tower elevator car, fluff pillows, brew beacon, spa steam & woodland characters
    if (this.brewBeaconLight && this.brewBeaconRing) {
      if (this.brewBeaconActive && !this.activeShiftMode) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 4.2);
        this.brewBeaconLight.intensity = 1.4 + pulse * 1.8;
        this.brewBeaconRing.visible = true;
        this.brewBeaconRing.scale.setScalar(0.95 + pulse * 0.14);
        (this.brewBeaconRing.material as THREE.MeshBasicMaterial).opacity =
          0.35 + pulse * 0.45;
      } else {
        this.brewBeaconLight.intensity *= 0.85;
        this.brewBeaconRing.visible = false;
      }
    }

    for (const steamGroup of this.spaSteamGroups) {
      for (const child of steamGroup.children) {
        const phase = (child.userData.steamPhase as number | undefined) ?? 0;
        const cycle = (elapsedSec * 0.4 + phase) % 1;
        child.position.y = cycle * 0.65;
        child.scale.setScalar(0.7 + cycle * 0.55);
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          child.material.opacity = (1 - cycle) * 0.42;
        }
      }
    }

    if (this.elevatorCarGroup) {
      const elevAlpha = 1 - Math.exp(-5.5 * dt);
      this.elevatorCarGroup.position.y +=
        (this.elevatorTargetY - this.elevatorCarGroup.position.y) * elevAlpha;

      const carY = this.elevatorCarGroup.position.y;
      const doorAlpha = 1 - Math.exp(-7.5 * dt);
      for (const [floorNum, doors] of this.elevatorFloorDoors.entries()) {
        const floorY = (floorNum - 1) * HOTEL_FLOOR_HEIGHT;
        const targetOpen = Math.abs(carY - floorY) < 0.22 ? 1 : 0;
        doors.open01 += (targetOpen - doors.open01) * doorAlpha;
        if (Math.abs(targetOpen - doors.open01) < 0.002) {
          doors.open01 = targetOpen;
        }
        const slideDist = 0.46;
        doors.leftDoor.position.z = doors.closedLeftZ - doors.open01 * slideDist;
        doors.rightDoor.position.z = doors.closedRightZ + doors.open01 * slideDist;
      }

      if (this.elevatorFloorSprite) {
        const liveFloor = Math.max(
          1,
          Math.min(
            this.currentElevatorMaxFloor,
            Math.round(this.elevatorCarGroup.position.y / HOTEL_FLOOR_HEIGHT) + 1
          )
        );
        const nextLabel = `F${liveFloor}`;
        if (nextLabel !== this.elevatorFloorLabelText) {
          this.elevatorFloorLabelText = nextLabel;
          const parent = this.elevatorFloorSprite.parent;
          const pos = this.elevatorFloorSprite.position.clone();
          if (parent) {
            parent.remove(this.elevatorFloorSprite);
            this.elevatorFloorSprite.material.map?.dispose();
            this.elevatorFloorSprite.material.dispose();
            this.elevatorFloorSprite = this.createElevatorFloorSprite(nextLabel);
            this.elevatorFloorSprite.position.copy(pos);
            this.elevatorFloorSprite.userData.noOutline = true;
            this.elevatorFloorSprite.userData.noToonConvert = true;
            parent.add(this.elevatorFloorSprite);
          }
        }
      }
    }

    if (this.hotelPlacementActive && this.hotelPlacementFramesRoot.visible) {
      const pulseOpacity = 0.78 + Math.sin(elapsedSec * 4.2) * 0.18;
      this.hotelPlacementFramesRoot.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh &&
          obj.material instanceof THREE.MeshBasicMaterial &&
          obj.geometry instanceof THREE.BoxGeometry
        ) {
          obj.material.opacity = pulseOpacity;
        }
      });
    }

    for (const pillow of this.fluffPillows.values()) {
      pillow.scale.y = 1 - 0.08 * Math.abs(Math.sin(elapsedSec * 3));
    }

    // Animate spinning laundry machine drums & turntable vinyl discs
    for (const drum of this.laundryDrums) {
      drum.rotation.z = elapsedSec * 3.8;
    }
    for (const vinyl of this.turntableDiscs) {
      vinyl.rotation.y = elapsedSec * 2.1;
    }

    // 5d. Update 3D guest indicators and swap-in [E] Action prompt
    for (const [visitorKey, indicator] of this.guestIndicators.entries()) {
      const visitor = this.activeVisitors.get(visitorKey);
      if (visitor) {
        indicator.object.position.copy(visitor.bubbleAnchor);
        indicator.object.visible = true;
      } else {
        const hotelGuest = this.hotelGuestMeshes.get(visitorKey);
        if (hotelGuest) {
          const yOff = getHotelGuestIndicatorYOffset(
            hotelGuest.userData.isReclining === true,
            hotelGuest.userData.reclinedHeight as number | undefined
          );
          indicator.object.position.set(
            hotelGuest.position.x,
            hotelGuest.position.y + yOff,
            hotelGuest.position.z
          );
          indicator.object.visible = hotelGuest.visible;
        } else {
          indicator.object.visible = false;
        }
      }
      indicator.update(elapsedSec);
    }

    if (this.interactPromptBasePos) {
      const bobY = this.interactPromptBasePos.y + Math.sin(elapsedSec * 4) * 0.05;
      if (this.stationIndicatorActive && this.stationIndicator.object.visible) {
        this.stationIndicator.object.position.set(
          this.interactPromptBasePos.x,
          bobY,
          this.interactPromptBasePos.z
        );
        this.stationIndicator.update(elapsedSec);
      } else if (this.interactPrompt.sprite.visible) {
        this.interactPrompt.sprite.position.set(
          this.interactPromptBasePos.x,
          bobY,
          this.interactPromptBasePos.z
        );
      }
    }

    const charAlpha = 1 - Math.exp(-7 * dt);
    for (const fig of this.hotelGuestMeshes.values()) {
      const tx = (fig.userData.targetX as number | undefined) ?? fig.position.x;
      const ty =
        fig.userData.inElevator && this.elevatorCarGroup
          ? this.elevatorCarGroup.position.y + 0.14
          : ((fig.userData.targetY as number | undefined) ?? fig.position.y);
      const tz = (fig.userData.targetZ as number | undefined) ?? fig.position.z;
      const dx = tx - fig.position.x;
      const dz = tz - fig.position.z;
      fig.position.x += dx * charAlpha;
      fig.position.z += dz * charAlpha;
      const isStaying = fig.userData.phase === 'staying';
      const hop =
        !isStaying && Math.hypot(dx, dz) > 0.05
          ? Math.abs(Math.sin(elapsedSec * 10)) * 0.06
          : 0;
      fig.position.y += (ty + hop - fig.position.y) * charAlpha;
      this.applyHotelGuestPose(fig, elapsedSec);
    }

    for (const fig of this.hotelStaffMeshes.values()) {
      const tx = (fig.userData.targetX as number | undefined) ?? fig.position.x;
      const ty = (fig.userData.targetY as number | undefined) ?? fig.position.y;
      const tz = (fig.userData.targetZ as number | undefined) ?? fig.position.z;
      const dx = tx - fig.position.x;
      const dz = tz - fig.position.z;
      fig.position.x += dx * charAlpha;
      fig.position.z += dz * charAlpha;
      const hop =
        Math.hypot(dx, dz) > 0.05 ? Math.abs(Math.sin(elapsedSec * 11)) * 0.06 : 0;
      fig.position.y += (ty + hop - fig.position.y) * charAlpha;
    }

    // 6. Pulse visible overhead hanging hook & tabletop anchor markers in Build Mode
    if (this.buildMarkersRoot.visible) {
      for (const marker of this.buildMarkers.values()) {
        if (!marker.group.visible) continue;
        const pulse = 1 + Math.sin(elapsedSec * 4.5 + marker.baseY) * 0.1;
        marker.ringMesh.scale.setScalar(pulse);
        marker.group.position.y =
          marker.category === 'hanging'
            ? marker.baseY + Math.sin(elapsedSec * 2.8 + marker.group.position.x) * 0.04
            : marker.baseY;
      }
    }

    // 7. Breathing lantern rising tea-steam particles
    const steamPosAttr = this.steamPoints.geometry.getAttribute(
      'position'
    ) as THREE.BufferAttribute;
    for (let i = 0; i < steamPosAttr.count; i++) {
      const cycle = ((elapsedSec * 0.32) + i / steamPosAttr.count) % 1;
      const bx = this.steamBasePositions[i * 3];
      const bz = this.steamBasePositions[i * 3 + 2];
      steamPosAttr.setXYZ(
        i,
        bx + Math.sin(elapsedSec * 1.4 + i) * 0.12,
        1.65 + cycle * 1.55,
        bz + Math.cos(elapsedSec * 1.1 + i) * 0.12
      );
    }
    steamPosAttr.needsUpdate = true;

    // 8. Drifting golden firefly motes (bright in twilight/night & bedtime, soft dust motes in daylight)
    const fireflyMat = this.fireflyPoints.material as THREE.PointsMaterial;
    fireflyMat.opacity = Math.max(sample.fireflyOpacity, b * 0.85);
    const ffPosAttr = this.fireflyPoints.geometry.getAttribute(
      'position'
    ) as THREE.BufferAttribute;
    for (let i = 0; i < ffPosAttr.count; i++) {
      const bx = this.fireflyBasePositions[i * 3];
      const by = this.fireflyBasePositions[i * 3 + 1];
      const bz = this.fireflyBasePositions[i * 3 + 2];
      ffPosAttr.setXYZ(
        i,
        bx + Math.sin(elapsedSec * 0.7 + i * 1.3) * 0.45,
        by + Math.sin(elapsedSec * 1.1 + i * 0.8) * 0.28,
        bz + Math.cos(elapsedSec * 0.65 + i * 1.1) * 0.45
      );
    }
    ffPosAttr.needsUpdate = true;
  }

  public raycastClick(
    clientX: number,
    clientY: number,
    domElement: HTMLElement,
    camera: THREE.Camera
  ): CourtyardRaycastHit | null {
    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, camera);

    // 1. In Build Mode, handle overhead hanging hooks, tabletop discs, Remove Mode, and dynamic terrace grid
    if (this.isBuildMode) {
      const selectedItem = this.selectedBuildDecorId
        ? getDecorById(this.selectedBuildDecorId)
        : undefined;
      const isHanging = selectedItem?.category === 'hanging';
      const isTabletop = selectedItem?.category === 'tabletop';
      const isRemoveMode = !selectedItem;

      // 1a. Check visible anchor slot markers (overhead hanging hooks / tabletop discs / remove beacons)
      if (this.buildMarkersRoot.visible) {
        const markerHits = this.raycaster.intersectObjects(
          this.buildMarkersRoot.children,
          true
        );
        for (const hit of markerHits) {
          let cur: THREE.Object3D | null = hit.object;
          while (cur && cur !== this.buildMarkersRoot) {
            if (cur.userData?.anchorSlotId) {
              return {
                type: 'anchor',
                anchorId: cur.userData.anchorSlotId as AnchorSlotId,
              };
            }
            cur = cur.parent;
          }
        }
      }

      // 1b. In Remove Mode (or clicking an already-hung item), allow clicking mounted anchor decor
      if (isRemoveMode || isHanging || isTabletop) {
        const anchorDecorHits = this.raycaster.intersectObjects(
          this.decorRoot.children,
          true
        );
        for (const hit of anchorDecorHits) {
          let cur: THREE.Object3D | null = hit.object;
          while (cur && cur !== this.decorRoot) {
            if (cur.userData?.anchorSlotId) {
              return {
                type: 'anchor',
                anchorId: cur.userData.anchorSlotId as AnchorSlotId,
              };
            }
            cur = cur.parent;
          }
        }
      }

      // 1c. Dynamic terrace grid placement (for tabletop, ground, and arch items)
      if (selectedItem && !isHanging) {
        if (this.raycaster.ray.intersectPlane(this.gridPlane, this.gridHoverHit)) {
          const coord = worldToGridCellDynamic(
            this.gridHoverHit.x,
            this.gridHoverHit.z,
            this.currentPlotTier
          );
          if (coord) {
            const check = canPlaceGridDecorDynamic(
              selectedItem.id,
              coord,
              this.buildRotation,
              this.currentPlacedGridDecor,
              this.currentPlotTier,
              this.buildRotationDeg
            );
            if (check.ok) {
              return {
                type: 'grid_cell',
                col: coord.col,
                row: coord.row,
                valid: true,
              };
            }
          }
        }
      }

      // 1d. Clicking an already-placed grid decor item removes it
      const decorHits = this.raycaster.intersectObjects(
        this.placedGridDecorRoot.children,
        true
      );
      for (const hit of decorHits) {
        let cur: THREE.Object3D | null = hit.object;
        while (cur && cur !== this.placedGridDecorRoot) {
          if (cur.userData?.gridDecorId) {
            return {
              type: 'placed_grid_decor',
              gridDecorId: cur.userData.gridDecorId as string,
            };
          }
          cur = cur.parent;
        }
      }
      return null;
    }

    // 2. Check Owl, Visitors, and Interactive Stations
    const hits = this.raycaster.intersectObjects(this.worldGroup.children, true);
    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      while (cur && cur !== this.worldGroup) {
        if (cur.userData?.isOwl) {
          return { type: 'owl' };
        }
        if (cur.userData?.orderId) {
          return { type: 'order', orderId: cur.userData.orderId as string };
        }
        if (cur.userData?.stationId) {
          return {
            type: 'station',
            stationId: cur.userData.stationId as StationId,
          };
        }
        if (cur.userData?.dirtyTableIndex !== undefined) {
          return {
            type: 'dirty_table',
            dirtyTableIndex: cur.userData.dirtyTableIndex as 0 | 1 | 2,
          };
        }
        if (cur.userData?.hotelRoomId) {
          return {
            type: 'hotel_room',
            roomId: cur.userData.hotelRoomId as string,
          };
        }
        cur = cur.parent;
      }
    }

    return null;
  }

  private fitObjectToBox(
    loaded: THREE.Object3D,
    fitToBox: {
      width: number;
      depth: number;
      maxHeight?: number;
      margin?: number;
    },
    rotationY = 0,
    offset: [number, number, number] = [0, 0, 0]
  ): void {
    loaded.position.set(0, 0, 0);
    loaded.scale.setScalar(1);
    loaded.rotation.y = rotationY;
    loaded.updateMatrixWorld(true);

    const rawBox = this.computeContentBox(loaded);
    if (!rawBox.isEmpty()) {
      const sz = new THREE.Vector3();
      rawBox.getSize(sz);
      const margin = fitToBox.margin ?? 1.0;
      const s =
        Math.min(
          fitToBox.width / Math.max(0.01, sz.x),
          fitToBox.depth / Math.max(0.01, sz.z),
          fitToBox.maxHeight ? fitToBox.maxHeight / Math.max(0.01, sz.y) : Infinity
        ) * margin;
      loaded.scale.multiplyScalar(s);
      loaded.updateMatrixWorld(true);

      const fittedBox = this.computeContentBox(loaded);
      const center = new THREE.Vector3();
      fittedBox.getCenter(center);
      loaded.position.x -= center.x;
      loaded.position.z -= center.z;
      loaded.position.y -= fittedBox.min.y;
    }

    loaded.position.x += offset[0];
    loaded.position.y += offset[1];
    loaded.position.z += offset[2];
  }

  private async swapInBlenderProp(
    parent: THREE.Object3D,
    fallbackGroup: THREE.Object3D,
    filename: string,
    opts: {
      position: [number, number, number];
      scale?: number;
      rotationY?: number;
      thickness?: number;
      tagKey?: string;
      tagValue?: unknown;
      fitToBox?: {
        width: number;
        depth: number;
        maxHeight?: number;
        margin?: number;
      };
      onLoaded?: (loaded: THREE.Group) => void;
    }
  ): Promise<void> {
    const loaded = await loadStyledGlb(filename, this.toonMap, {
      thickness: opts.thickness ?? 0.02,
    });
    if (
      this.disposed ||
      !parent.parent ||
      loaded.name.startsWith('fallback_')
    ) {
      disposeObject3D(loaded);
      return;
    }

    if (opts.fitToBox) {
      this.fitObjectToBox(
        loaded,
        opts.fitToBox,
        opts.rotationY ?? 0,
        opts.position
      );
    } else {
      loaded.position.set(opts.position[0], opts.position[1], opts.position[2]);
      if (opts.scale !== undefined) {
        loaded.scale.setScalar(opts.scale);
      }
      if (opts.rotationY !== undefined) {
        loaded.rotation.y = opts.rotationY;
      }
    }
    if (opts.tagKey !== undefined) {
      tagInteractiveRecursive(loaded, opts.tagKey, opts.tagValue);
    }

    parent.remove(fallbackGroup);
    disposeObject3D(fallbackGroup);
    parent.add(loaded);
    opts.onLoaded?.(loaded);
  }

  private runDevOverlapAudit(): void {
    this.worldGroup.updateMatrixWorld(true);
    const items: AuditBoxItem[] = [];
    this.worldGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (!obj.name || obj.userData.isOutlineMesh) return;
      const box = new THREE.Box3().setFromObject(obj);
      if (!box.isEmpty()) {
        items.push({ id: obj.name, box });
      }
    });
    const overlaps = findOverlaps(items);
    if (overlaps.length > 0) {
      console.warn('[overlapAudit] Overlapping scene props:', overlaps);
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const indicator of this.guestIndicators.values()) {
      this.visitorsRoot.remove(indicator.object);
      indicator.dispose();
    }
    this.guestIndicators.clear();
    this.desiredGuestIndicators.clear();
    this.interactPrompt.dispose();
    this.stationIndicator.dispose();
    this.sunDiscMesh.geometry.dispose();
    this.sunDiscMat.dispose();
    this.sunHaloMat.dispose();
    this.moonDiscMesh.geometry.dispose();
    this.moonDiscMat.dispose();
    this.moonGlowMat.dispose();
    this.scene.remove(this.sunGroup);
    this.scene.remove(this.moonGroup);
    this.clearHotelBuildGhost();
    disposeObject3D(this.worldGroup);
    this.toonMap.dispose();
    this.particleTex.dispose();
    this.onCycleHourChange = null;
    this.gridOpenTex.dispose();
    this.gridBlockedTex.dispose();
    this.gridOpenMat.dispose();
    this.gridBlockedMat.dispose();
    this.gridHoverValidMat.dispose();
    this.gridHoverBlockedMat.dispose();
    for (const tex of this.roomFloorTextures.values()) {
      tex.dispose();
    }
    this.roomFloorTextures.clear();
    this.spaSteamGroups.length = 0;
    this.laundryDrums.length = 0;
    this.turntableDiscs.length = 0;
    this.floorLitterMeshes.clear();
    this.dirtyTableGroups.clear();
    this.kitchenKettles.length = 0;
    this.kitchenStationLabels.length = 0;
    this.borderlineGroup = null;
    this.kitchenSinkMugs.length = 0;
    this.kitchenSinkFoam.length = 0;
    this.kitchenHeldMesh = null;
    this.hotelRoomLights.length = 0;
    this.mountedDecor.clear();
    this.mountedGridDecor.clear();
    this.gridCellMeshes.clear();
    this.gridHoverTiles.length = 0;
    this.activeVisitors.clear();
    this.loadingVisitorIds.clear();
    this.loadingHotelGuestIds.clear();
    this.loadingHotelStaffIds.clear();
    this.activeGuestIds.clear();
    this.latestGuestSnapshots.clear();
    this.roomSignatures.clear();
    this.roomGroups.clear();
    this.fluffPillows.clear();
    this.hotelGuestMeshes.clear();
    this.hotelStaffMeshes.clear();
    this.carryingCupMesh = null;
    this.elevatorCarGroup = null;
    this.elevatorFloorDoors.clear();
    this.cafeTableGroups.length = 0;
    this.rocks.length = 0;
    this.grandLobbyGroup = null;
    this.perimeterFenceGroup = null;
    this.herbGardenGroup = null;
    this.apothecaryGroup = null;
    this.apothecaryBeaconLight = null;
    this.apothecaryBeaconMat = null;
    this.breathingLanternGroup = null;
    this.journalTableGroup = null;
    this.catCartGroup = null;
    this.checkInLecternGroup = null;
    this.outdoorTrashGroup = null;
    this.buildMarkers.clear();
    this.stationRings.clear();
  }
}
