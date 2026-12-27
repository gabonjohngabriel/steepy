import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  HOTEL_BED_SLEEP_LAYOUTS,
  computeGuestReclineMetrics,
  getHotelGuestIndicatorYOffset,
  getSleepingBedTargetPosition,
  isCoreBodyPartName,
  isReclineHiddenPartName,
  isSleepingBedRoomType,
  type SleepingBedRoomType,
} from '../three/bedSleepPlacement';

type PartBoundsTuple = readonly [
  name: string,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
];

const BED_ROOM_TYPES: readonly SleepingBedRoomType[] = [
  'rest_room',
  'starlight_suite',
  'deluxe_room',
];

/**
 * Exact node bounding boxes extracted from `public/models/visitor_*.glb`
 * (covering every species' core torso/head/garments, feet, extremes, rear tails/quills,
 * and front ScarfTail accessories).
 */
const VISITOR_GLB_BOUNDS: Readonly<Record<string, readonly PartBoundsTuple[]>> = {
  'visitor_bear.glb': [
    ['BeaniePom', -0.0713, 1.267, -0.1725, 0.0713, 1.417, -0.0225],
    ['BearBelly', -0.2576, 0.1764, 0.0005, 0.2576, 0.7476, 0.3645],
    ['BearBody', -0.4056, 0.0452, -0.3719, 0.4056, 0.9188, 0.3769],
    ['BearHead', -0.3045, 0.6894, -0.2559, 0.3045, 1.2346, 0.3009],
    ['BearMug', -0.0829, 0.512, 0.2975, 0.0829, 0.652, 0.4675],
    ['BearTail', -0.09, 0.172, -0.4675, 0.09, 0.352, -0.2875],
    ['BearVest', -0.4046, 0.302, -0.3988, 0.4046, 0.702, 0.3438],
    ['Foot_1', 0.0555, 0, -0.095, 0.2645, 0.154, 0.18],
    ['Foot_-1', -0.2645, 0, -0.095, -0.0555, 0.154, 0.18],
  ],
  'visitor_calico_cat.glb': [
    ['Arm_1', 0.2085, 0.3794, 0.1028, 0.3337, 0.5769, 0.2408],
    ['Arm_-1', -0.3337, 0.3794, 0.1028, -0.2085, 0.5769, 0.2408],
    ['CatBody', -0.2645, 0.0845, -0.1693, 0.2645, 0.7515, 0.3562],
    ['CatHead', -0.2696, 0.6288, -0.1324, 0.2696, 1.1072, 0.3592],
    ['CatTail', -0.0499, 0.1936, -0.4215, 0.2729, 0.8378, -0.0935],
    ['CatTailPatch', 0.141, 0.429, -0.4256, 0.259, 0.547, -0.3076],
    ['CatTailTip', 0.064, 0.752, -0.2826, 0.176, 0.864, -0.1706],
    ['CatVest', -0.31, 0.288, -0.2088, 0.31, 0.668, 0.3957],
    ['Ear_L', -0.225, 0.979, 0.0458, -0.0545, 1.2114, 0.163],
    ['Foot_1', 0.0574, 0, 0.0405, 0.1926, 0.1061, 0.2402],
    ['Foot_-1', -0.1926, 0, 0.0405, -0.0574, 0.1061, 0.2402],
    ['VestBtn_0.39', -0.0185, 0.368, 0.3894, 0.0185, 0.408, 0.4256],
  ],
  'visitor_capybara.glb': [
    ['BackFoot_1', 0.1047, 0, -0.1566, 0.2553, 0.1197, 0.0863],
    ['BackFoot_-1', -0.2553, 0, -0.1566, -0.1047, 0.1197, 0.0863],
    ['CapyBelly', -0.2242, 0.1078, -0.0409, 0.2242, 0.5478, 0.2906],
    ['CapyBody', -0.3293, 0.0558, -0.4205, 0.3293, 0.6998, 0.3102],
    ['CapyHead', -0.247, 0.4522, -0.2326, 0.247, 0.8834, 0.3224],
    ['Nostril_1', 0.0457, 0.6205, 0.3933, 0.0783, 0.6711, 0.4205],
    ['YuzuLeaf', -0.0135, 0.973, 0.003, 0.0975, 1.0267, 0.0668],
  ],
  'visitor_fox.glb': [
    ['Arm_-1', -0.4266, 0.4014, 0.0983, -0.1871, 0.7266, 0.3203],
    ['Boot_1', 0.0371, 0, 0.0918, 0.1691, 0.108, 0.2868],
    ['EarTip_1', 0.1177, 1.278, 0.0993, 0.1939, 1.3799, 0.1888],
    ['FoxHead', -0.3085, 0.7356, -0.0899, 0.2747, 1.2324, 0.4285],
    ['FoxNose', -0.0549, 0.896, 0.4913, 0.0211, 0.972, 0.5673],
    ['FoxSweater', -0.3169, 0.244, -0.1507, 0.2831, 0.804, 0.4493],
    ['FoxTail', -0.0912, 0.2119, -0.5673, 0.4027, 0.6922, -0.061],
    ['FoxTailTip', 0.2396, 0.592, -0.4342, 0.4266, 0.856, -0.2472],
  ],
  'visitor_hedgehog.glb': [
    ['Foot_1', 0.0778, 0, -0.0321, 0.2222, 0.1105, 0.1804],
    ['Foot_-1', -0.2222, 0, -0.0321, -0.0778, 0.1105, 0.1804],
    ['HedgeBody', -0.342, 0.0372, -0.3258, 0.342, 0.7932, 0.3942],
    ['HedgeHead', -0.266, 0.4776, -0.1798, 0.266, 0.9929, 0.4082],
    ['HedgeNose', -0.045, 0.6702, 0.4192, 0.045, 0.7603, 0.5092],
    ['Quill_12', -0.417, 0.3392, -0.226, -0.1676, 0.5596, -0.0739],
    ['Quill_15', -0.065, 0.3392, -0.5092, 0.065, 0.5596, -0.2463],
    ['Quill_18', 0.1676, 0.3392, -0.226, 0.417, 0.5596, -0.0739],
    ['ScarfTail', 0.065, 0.2934, 0.2804, 0.215, 0.5771, 0.388],
    ['SpineShell', -0.3774, 0.1297, -0.431, 0.3774, 0.9807, 0.2794],
  ],
  'visitor_rabbit.glb': [
    ['CottonTail', -0.11, 0.1653, -0.3873, 0.11, 0.3852, -0.1673],
    ['EarPerky', -0.1812, 1.0385, 0.0044, -0.0388, 1.432, 0.0809],
    ['Foot_1', 0.0578, 0, -0.0206, 0.2022, 0.1105, 0.2259],
    ['Foot_-1', -0.2022, 0, -0.0206, -0.0578, 0.1105, 0.2259],
    ['LavenderShawl', -0.35, 0.4553, -0.302, 0.35, 0.7253, 0.3873],
    ['RabbitBody', -0.2914, 0.0695, -0.2487, 0.2914, 0.801, 0.3341],
    ['RabbitHead', -0.25, 0.6152, -0.1748, 0.25, 1.0953, 0.3002],
  ],
  'visitor_shiba.glb': [
    ['Ear_1', 0.0529, 0.9845, 0.0061, 0.2265, 1.2253, 0.1228],
    ['Foot_1', 0.0589, 0, -0.0191, 0.2011, 0.1115, 0.1909],
    ['Foot_-1', -0.2011, 0, -0.0191, -0.0589, 0.1115, 0.1909],
    ['Paw_1', 0.2527, 0.2928, 0.1319, 0.3573, 0.4028, 0.2365],
    ['Paw_-1', -0.3573, 0.2928, 0.1319, -0.2527, 0.4028, 0.2365],
    ['ShibaBody', -0.2823, 0.0918, -0.2415, 0.2823, 0.7638, 0.3198],
    ['ShibaHead', -0.2852, 0.6294, -0.2014, 0.2852, 1.1262, 0.3197],
    ['ShibaNose', -0.0394, 0.824, 0.3821, 0.0394, 0.8816, 0.4403],
    ['ShibaTail', -0.0948, 0.2863, -0.4403, 0.1584, 0.7383, -0.0967],
    ['ShibaTailTip', -0.1123, 0.4454, -0.255, 0.0523, 0.6302, -0.1014],
  ],
  'visitor_tarsier.glb': [
    ['Ear_1', 0.1783, 0.7355, 0.0479, 0.3317, 0.9369, 0.1376],
    ['Ear_-1', -0.3317, 0.7355, 0.0479, -0.1783, 0.9369, 0.1376],
    ['EyeShineBig_1', 0.1115, 0.7482, 0.3618, 0.1485, 0.7882, 0.3979],
    ['Foot_1', 0.0581, 0, 0.0521, 0.1719, 0.0884, 0.2473],
    ['Foot_-1', -0.1719, 0, 0.0521, -0.0581, 0.0884, 0.2473],
    ['ScarfTail', 0.0453, 0.2887, 0.2815, 0.1747, 0.5237, 0.374],
    ['TarsierBelly', -0.1502, 0.1734, 0.1034, 0.1502, 0.519, 0.3421],
    ['TarsierBody', -0.2256, 0.0862, -0.1337, 0.2256, 0.6262, 0.3193],
    ['TarsierHead', -0.264, 0.5062, -0.1111, 0.264, 0.9662, 0.3567],
    ['TarsierTail', -0.0237, 0.189, -0.3979, 0.2984, 0.7443, -0.0864],
    ['TarsierTailTuft', 0.2117, 0.7153, -0.2655, 0.3152, 0.8659, -0.142],
  ],
};

function buildBoundsGroup(filename: string, parts: readonly PartBoundsTuple[]): THREE.Group {
  const root = new THREE.Group();
  root.name = filename;
  for (const [name, minX, minY, minZ, maxX, maxY, maxZ] of parts) {
    const geom = new THREE.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ);
    const mesh = new THREE.Mesh(geom, new THREE.MeshBasicMaterial());
    mesh.name = name;
    mesh.position.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    root.add(mesh);
  }
  return root;
}

function getVisibleWorldBounds(
  root: THREE.Object3D,
  hiddenParts: readonly THREE.Mesh[],
  coreOnly: boolean
): THREE.Box3 {
  const hiddenSet = new Set(hiddenParts);
  const box = new THREE.Box3();
  const partBox = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.userData.isOutlineMesh) return;
    if (hiddenSet.has(obj)) return;
    if (coreOnly && !isCoreBodyPartName(obj.name)) return;
    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
    if (!obj.geometry.boundingBox) return;
    partBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
    box.union(partBox);
  });
  return box;
}

describe('bedSleepPlacement', () => {
  it('detects sleeping bedroom room types only', () => {
    expect(isSleepingBedRoomType('rest_room')).toBe(true);
    expect(isSleepingBedRoomType('starlight_suite')).toBe(true);
    expect(isSleepingBedRoomType('deluxe_room')).toBe(true);
    expect(isSleepingBedRoomType('breathing_spa')).toBe(false);
    expect(isSleepingBedRoomType('lobby')).toBe(false);
    expect(isSleepingBedRoomType(null)).toBe(false);
    expect(isSleepingBedRoomType(undefined)).toBe(false);
  });

  it('flags rear tails and quills for hiding while keeping ScarfTail visible', () => {
    for (const hiddenName of [
      'TarsierTail',
      'TarsierTailTuft',
      'FoxTail',
      'FoxTailTip',
      'CatTail',
      'CatTailPatch',
      'CatTailTip',
      'ShibaTail',
      'ShibaTailTip',
      'BearTail',
      'CottonTail',
      'Quill_0',
      'Quill_15',
    ]) {
      expect(isReclineHiddenPartName(hiddenName), hiddenName).toBe(true);
    }

    for (const keepName of [
      'ScarfTail',
      'ScarfRing',
      'TarsierBody',
      'TarsierHead',
      'SpineShell',
      'FoxSweater',
      'BeaniePom',
      '',
    ]) {
      expect(isReclineHiddenPartName(keepName), keepName).toBe(false);
    }
  });

  it('has valid bed layouts for all three sleeping room types', () => {
    for (const roomType of BED_ROOM_TYPES) {
      const layout = HOTEL_BED_SLEEP_LAYOUTS[roomType];
      expect(layout.headboardInnerX).toBeLessThan(layout.mattressCenterX);
      expect(layout.mattressCenterX).toBeLessThan(layout.footboardInnerX);
      expect(layout.sleepSurfaceY).toBeGreaterThan(layout.mattressTopY);
      expect(layout.sleepSurfaceY).toBeLessThanOrEqual(layout.blanketTopY);
    }
  });

  it('places all 8 visitor GLB species flat inside every bedroom bed without tail floating', () => {
    const entries = Object.entries(VISITOR_GLB_BOUNDS);
    expect(entries).toHaveLength(8);

    for (const [filename, parts] of entries) {
      const model = buildBoundsGroup(filename, parts);
      const wrapper = new THREE.Group();
      const metrics = computeGuestReclineMetrics(model, wrapper);

      for (const roomType of BED_ROOM_TYPES) {
        const layout = HOTEL_BED_SLEEP_LAYOUTS[roomType];
        const target = getSleepingBedTargetPosition(roomType, -2.75, 2.715, -3.1);

        const fig = new THREE.Group();
        fig.position.set(target.x, target.y, target.z);
        fig.add(wrapper);

        wrapper.rotation.order = 'YXZ';
        wrapper.rotation.x = -Math.PI / 2;
        wrapper.rotation.y = target.yaw;
        wrapper.rotation.z = 0;

        const s = metrics.reclineScale;
        wrapper.scale.set(s, s, s);
        wrapper.position.set(
          -metrics.reclinedCenterX * s,
          -metrics.reclinedMinY * s,
          -metrics.reclinedCenterZ * s
        );

        const coreBox = getVisibleWorldBounds(fig, metrics.reclineHiddenParts, true);
        const visibleBox = getVisibleWorldBounds(fig, metrics.reclineHiddenParts, false);

        // 1. Core back surface must rest exactly on target.y (the bed sleep surface)
        expect(
          Math.abs(coreBox.min.y - target.y),
          `${filename} in ${roomType} backY=${coreBox.min.y} targetY=${target.y}`
        ).toBeLessThan(0.005);

        // 2. Back must never float above the blanket top
        expect(
          coreBox.min.y,
          `${filename} in ${roomType} floats above blanket`
        ).toBeLessThanOrEqual(2.715 + layout.blanketTopY);

        // 3. Head and feet stay strictly inside headboard & footboard inner faces
        const headboardWorldX = -2.75 + layout.headboardInnerX;
        const footboardWorldX = -2.75 + layout.footboardInnerX;
        expect(
          visibleBox.min.x,
          `${filename} in ${roomType} clips headboard`
        ).toBeGreaterThan(headboardWorldX + 0.05);
        expect(
          visibleBox.max.x,
          `${filename} in ${roomType} clips footboard`
        ).toBeLessThan(footboardWorldX - 0.05);

        // 4. Guest stays strictly inside mattress Z width
        const mattressCenterWorldZ = -3.1 + layout.mattressCenterZ;
        expect(
          visibleBox.min.z,
          `${filename} in ${roomType} exceeds -Z mattress edge`
        ).toBeGreaterThan(mattressCenterWorldZ - layout.mattressHalfZ);
        expect(
          visibleBox.max.z,
          `${filename} in ${roomType} exceeds +Z mattress edge`
        ).toBeLessThan(mattressCenterWorldZ + layout.mattressHalfZ);

        // 5. Zzz indicator bottom edge (sprite radius ~0.27) clears sleeping guest top
        const indicatorOffset = getHotelGuestIndicatorYOffset(true, metrics.reclinedHeight);
        const indicatorBottomWorldY = target.y + indicatorOffset - 0.27;
        expect(
          indicatorBottomWorldY,
          `${filename} in ${roomType} Zzz overlaps guest`
        ).toBeGreaterThan(visibleBox.max.y + 0.05);

        fig.remove(wrapper);
      }

      // Standing/waking reset must never hide ScarfTail
      expect(
        metrics.reclineHiddenParts.some((m) => m.name === 'ScarfTail'),
        `${filename} must not hide ScarfTail`
      ).toBe(false);
    }
  });

  it('keeps back surface locked to bed surface across breathing animation cycle', () => {
    const model = buildBoundsGroup(
      'visitor_tarsier.glb',
      VISITOR_GLB_BOUNDS['visitor_tarsier.glb']
    );
    const wrapper = new THREE.Group();
    const metrics = computeGuestReclineMetrics(model, wrapper);

    wrapper.rotation.order = 'YXZ';
    wrapper.rotation.x = -Math.PI / 2;
    wrapper.rotation.y = Math.PI / 2;
    wrapper.rotation.z = 0;

    for (const breathe of [-0.032, 0, 0.032]) {
      const s = metrics.reclineScale;
      const scaleX = s * (1 + breathe * 0.45);
      const scaleZ = s * (1 + breathe);
      wrapper.scale.set(scaleX, s, scaleZ);
      wrapper.position.set(
        -metrics.reclinedCenterX * s,
        -metrics.reclinedMinY * scaleZ,
        -metrics.reclinedCenterZ * scaleX
      );
      const coreBox = getVisibleWorldBounds(wrapper, metrics.reclineHiddenParts, true);
      expect(Math.abs(coreBox.min.y)).toBeLessThan(0.005);
    }
  });

  it('handles unnamed procedural fallback meshes and ignores outline hull meshes', () => {
    const fallback = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 0.48, 4, 8),
      new THREE.MeshBasicMaterial()
    );
    body.position.set(0, 0.56, 0);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 6),
      new THREE.MeshBasicMaterial()
    );
    head.position.set(0, 1.05, 0.02);

    // Oversized outline hull child must be ignored in bounds computation
    const hugeOutline = new THREE.Mesh(
      new THREE.BoxGeometry(10, 10, 10),
      new THREE.MeshBasicMaterial()
    );
    hugeOutline.userData.isOutlineMesh = true;
    body.add(hugeOutline);

    fallback.add(body, head);

    const wrapper = new THREE.Group();
    const metrics = computeGuestReclineMetrics(fallback, wrapper);

    expect(metrics.reclineHiddenParts).toHaveLength(0);
    expect(metrics.reclinedSpanX).toBeLessThan(2);
    expect(metrics.reclinedHeight).toBeGreaterThan(0.2);
    expect(metrics.reclinedHeight).toBeLessThan(1);
    expect(metrics.standMinY).toBeCloseTo(0, 2);
  });

  it('computes upright indicator offset cleanly for non-sleeping guests', () => {
    expect(getHotelGuestIndicatorYOffset(false, 0.3)).toBe(1.18);
    expect(getHotelGuestIndicatorYOffset(true, 0.1)).toBe(0.66);
    expect(getHotelGuestIndicatorYOffset(true, 0.5)).toBeCloseTo(0.88, 5);
  });
});
