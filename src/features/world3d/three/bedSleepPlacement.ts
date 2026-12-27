import * as THREE from 'three';
import type { HotelRoomType } from '@/features/hotel/types';

export type SleepingBedRoomType = 'rest_room' | 'starlight_suite' | 'deluxe_room';

export interface HotelBedSleepLayout {
  /** X origin of the bed prop inside the room slot (local to slotX). */
  bedOriginX: number;
  /** Z origin of the bed prop inside the room slot (local to HOTEL_TOWER_Z). */
  bedOriginZ: number;
  /** Uniform scale of prop_bed.glb (1 for procedural beds). */
  bedScale: number;
  /** Y rotation of the bed prop in radians (0 => pillow/headboard at -X, feet at +X). */
  bedRotationY: number;
  /** Mattress center X inside the room slot (between headboard and footboard inner faces). */
  mattressCenterX: number;
  /** Mattress center Z inside the room slot (local to HOTEL_TOWER_Z). */
  mattressCenterZ: number;
  /** Inner X bound on the headboard/pillow side (local to slotX). */
  headboardInnerX: number;
  /** Inner X bound on the footboard side (local to slotX). */
  footboardInnerX: number;
  /** Half-width of the mattress along Z. */
  mattressHalfZ: number;
  /** Mattress top surface height above floorTopY. */
  mattressTopY: number;
  /** Blanket/quilt top surface height above floorTopY. */
  blanketTopY: number;
  /** Pillow top surface height above floorTopY (equals mattressTopY if no pillow). */
  pillowTopY: number;
  /** Target Y height (above floorTopY) where a sleeping guest's back surface rests. */
  sleepSurfaceY: number;
}

/**
 * Exact bounds derived from `public/models/prop_bed.glb`:
 * - Mattress (WarmCream): X [-0.525, 0.555], Y [0.30, 0.44], Z [-0.34, 0.34]
 * - Pillow (Sphere.002):  X [-0.518, -0.222], Y [0.455, 0.613], Z [-0.266, 0.266]
 * - Blanket (PeachQuilt): X [-0.165, 0.575], Y [0.42, 0.55], Z [-0.355, 0.355]
 */
const PROP_BED_BOUNDS = {
  mattressMinX: -0.525,
  mattressMaxX: 0.555,
  mattressTopY: 0.44,
  mattressHalfZ: 0.34,
  blanketTopY: 0.55,
  pillowTopY: 0.6134,
} as const;

function makePropBedLayout(
  bedOriginX: number,
  bedOriginZ: number,
  bedScale: number,
  bedRotationY = 0
): HotelBedSleepLayout {
  const headboardInnerX = bedOriginX + PROP_BED_BOUNDS.mattressMinX * bedScale;
  const footboardInnerX = bedOriginX + PROP_BED_BOUNDS.mattressMaxX * bedScale;
  const mattressTopY = PROP_BED_BOUNDS.mattressTopY * bedScale;
  const blanketTopY = PROP_BED_BOUNDS.blanketTopY * bedScale;
  const pillowTopY = PROP_BED_BOUNDS.pillowTopY * bedScale;
  // Rest the guest's back slightly nestled (~0.018) into the soft blanket top,
  // with the head resting softly on the plush pillow above it.
  const sleepSurfaceY = blanketTopY - 0.018;

  return {
    bedOriginX,
    bedOriginZ,
    bedScale,
    bedRotationY,
    mattressCenterX: (headboardInnerX + footboardInnerX) * 0.5,
    mattressCenterZ: bedOriginZ,
    headboardInnerX,
    footboardInnerX,
    mattressHalfZ: PROP_BED_BOUNDS.mattressHalfZ * bedScale,
    mattressTopY,
    blanketTopY,
    pillowTopY,
    sleepSurfaceY,
  };
}

/**
 * Single source of truth for bed positions and sleeping surfaces across all hotel bedrooms.
 */
export const HOTEL_BED_SLEEP_LAYOUTS: Record<SleepingBedRoomType, HotelBedSleepLayout> = {
  rest_room: makePropBedLayout(-0.22, -0.32, 0.86, 0),
  starlight_suite: makePropBedLayout(-0.24, -0.26, 0.84, 0),
  deluxe_room: {
    bedOriginX: -0.21,
    bedOriginZ: -0.28,
    bedScale: 1,
    bedRotationY: 0,
    mattressCenterX: -0.21,
    mattressCenterZ: -0.28,
    headboardInnerX: -0.21 - 0.45,
    footboardInnerX: -0.21 + 0.45,
    mattressHalfZ: 0.33,
    mattressTopY: 0.48,
    blanketTopY: 0.52,
    pillowTopY: 0.48,
    // Rest back nestled 0.02 into the soft quilt (0.52), safely above mattress (0.48).
    sleepSurfaceY: 0.5,
  },
};

export function isSleepingBedRoomType(
  roomType: HotelRoomType | undefined | null
): roomType is SleepingBedRoomType {
  return (
    roomType === 'rest_room' ||
    roomType === 'starlight_suite' ||
    roomType === 'deluxe_room'
  );
}

/**
 * Matches rear-protruding tail and spike meshes (e.g. TarsierTail, FoxTail, CatTail,
 * ShibaTail, BearTail, CottonTail, Quill_0..18) that point straight downward through the
 * bed when a character lies flat on its back. Explicitly excludes front accessories such
 * as `ScarfTail`.
 */
const RECLINE_HIDDEN_PART_RE = /^(?!.*scarf).*(tail|quill)/i;

/**
 * Matches core torso/head/garment meshes used to determine the resting back surface
 * (`reclinedMinY`) so outliers never lift a sleeping character off the mattress.
 */
const CORE_BODY_PART_RE = /(body|head|belly|torso|vest|sweater|shawl)/i;

export const MAX_RECLINED_LENGTH = 0.7;
export const MIN_RECLINE_SCALE = 0.42;
export const MAX_RECLINE_SCALE = 0.6;
export const DEFAULT_SLEEP_INDICATOR_PADDING = 0.38;

export interface GuestReclineMetrics {
  standMinY: number;
  standScale: number;
  reclineScale: number;
  reclinedMinY: number;
  reclinedMaxY: number;
  reclinedHeight: number;
  reclinedCenterX: number;
  reclinedCenterZ: number;
  reclinedSpanX: number;
  reclineHiddenParts: THREE.Mesh[];
}

export function isReclineHiddenPartName(name: string): boolean {
  return RECLINE_HIDDEN_PART_RE.test(name);
}

export function isCoreBodyPartName(name: string): boolean {
  return CORE_BODY_PART_RE.test(name);
}

function collectNonOutlineMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.userData.isOutlineMesh) {
      meshes.push(obj);
    }
  });
  return meshes;
}

/**
 * Computes the world-space union bounding box of `meshes` using ONLY each mesh's
 * own geometry (never recursing into child outline meshes attached by outlineShader).
 */
function unionMeshBoxes(meshes: readonly THREE.Mesh[]): THREE.Box3 {
  const box = new THREE.Box3();
  const partBox = new THREE.Box3();
  for (const mesh of meshes) {
    const geom = mesh.geometry;
    if (!geom) continue;
    if (!geom.boundingBox) {
      geom.computeBoundingBox();
    }
    if (!geom.boundingBox || geom.boundingBox.isEmpty()) continue;
    partBox.copy(geom.boundingBox).applyMatrix4(mesh.matrixWorld);
    box.union(partBox);
  }
  return box;
}

/**
 * Measures upright & reclined bounding metrics for a guest model (GLB or procedural
 * fallback), ignoring outline hull meshes and excluding rear-protruding tails/quills
 * from the reclining resting plane and center so every species lies flat on the bed.
 *
 * Attaches `loaded` to `poseWrapper` if not already attached, grounds feet at Y = 0,
 * and computes upright & reclined bounding metrics.
 */
export function computeGuestReclineMetrics(
  loaded: THREE.Object3D,
  poseWrapper: THREE.Group
): GuestReclineMetrics {
  if (loaded.parent !== poseWrapper) {
    poseWrapper.add(loaded);
  }
  const meshes = collectNonOutlineMeshes(loaded);

  // 1. Measure upright height & ground feet at Y = 0
  poseWrapper.rotation.set(0, 0, 0);
  poseWrapper.scale.set(1, 1, 1);
  poseWrapper.position.set(0, 0, 0);
  poseWrapper.updateMatrixWorld(true);

  const uprightBox =
    meshes.length > 0 ? unionMeshBoxes(meshes) : new THREE.Box3().setFromObject(loaded);
  const standMinY = Number.isFinite(uprightBox.min.y) ? uprightBox.min.y : 0;
  const uprightH = Math.max(0.4, uprightBox.max.y - uprightBox.min.y);
  loaded.position.y -= standMinY;

  // 2. Measure reclined orientation (Rx=-pi/2, Ry=pi/2, order='YXZ'):
  //    +Y (head) -> -X (pillow/headboard), +Z (belly/face) -> +Y (up), -Z (back) -> -Y (down)
  poseWrapper.rotation.order = 'YXZ';
  poseWrapper.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
  poseWrapper.updateMatrixWorld(true);

  const reclineHiddenParts = meshes.filter((m) => isReclineHiddenPartName(m.name));
  const hiddenSet = new Set<THREE.Mesh>(reclineHiddenParts);
  const visibleMeshes = meshes.filter((m) => !hiddenSet.has(m));
  const effectiveVisible = visibleMeshes.length > 0 ? visibleMeshes : meshes;
  const coreMeshes = effectiveVisible.filter((m) => isCoreBodyPartName(m.name));
  const restingMeshes = coreMeshes.length > 0 ? coreMeshes : effectiveVisible;

  const visibleBox =
    effectiveVisible.length > 0
      ? unionMeshBoxes(effectiveVisible)
      : new THREE.Box3().setFromObject(poseWrapper);
  const restingBox =
    restingMeshes.length > 0 ? unionMeshBoxes(restingMeshes) : visibleBox;

  const reclinedSpanX = Math.max(0.2, visibleBox.max.x - visibleBox.min.x);
  const reclinedCenterX = Number.isFinite(visibleBox.min.x)
    ? (visibleBox.min.x + visibleBox.max.x) * 0.5
    : 0;
  const reclinedCenterZ = Number.isFinite(restingBox.min.z)
    ? (restingBox.min.z + restingBox.max.z) * 0.5
    : 0;
  const reclinedMinY = Number.isFinite(restingBox.min.y) ? restingBox.min.y : -0.25;
  const reclinedMaxY = Number.isFinite(visibleBox.max.y) ? visibleBox.max.y : 0.25;

  poseWrapper.rotation.order = 'XYZ';
  poseWrapper.rotation.set(0, 0, 0);

  const standScale = Math.min(0.76, Math.max(0.58, 0.92 / uprightH));
  const reclineScale = Math.min(
    MAX_RECLINE_SCALE,
    Math.max(MIN_RECLINE_SCALE, MAX_RECLINED_LENGTH / reclinedSpanX)
  );
  const reclinedHeight = Math.max(0.15, (reclinedMaxY - reclinedMinY) * reclineScale);

  return {
    standMinY,
    standScale,
    reclineScale,
    reclinedMinY,
    reclinedMaxY,
    reclinedHeight,
    reclinedCenterX,
    reclinedCenterZ,
    reclinedSpanX,
    reclineHiddenParts,
  };
}

/**
 * Returns the world target coordinates for a guest sleeping in a hotel bedroom slot.
 */
export function getSleepingBedTargetPosition(
  roomType: SleepingBedRoomType,
  slotX: number,
  floorTopY: number,
  hotelTowerZ: number
): { x: number; y: number; z: number; yaw: number } {
  const layout = HOTEL_BED_SLEEP_LAYOUTS[roomType];
  return {
    x: slotX + layout.mattressCenterX,
    y: floorTopY + layout.sleepSurfaceY,
    z: hotelTowerZ + layout.mattressCenterZ,
    yaw: layout.bedRotationY + Math.PI / 2,
  };
}

/**
 * Computes the indicator Y offset above `hotelGuest.position.y` so the Zzz badge
 * sits cleanly above the sleeping guest's face/belly regardless of species thickness.
 */
export function getHotelGuestIndicatorYOffset(
  isReclining: boolean,
  reclinedHeight?: number
): number {
  if (!isReclining) return 1.18;
  const h = typeof reclinedHeight === 'number' && Number.isFinite(reclinedHeight)
    ? reclinedHeight
    : 0.38;
  return Math.max(0.66, h + DEFAULT_SLEEP_INDICATOR_PADDING);
}
