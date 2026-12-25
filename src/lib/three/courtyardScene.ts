import * as THREE from 'three';
import {
  ANCHOR_SLOTS,
  getDecorById,
  isDecorAllowedAtAnchor,
} from '../decorCatalog';
import { getVisitorInfo } from '../cafeEngine';
import {
  CAFE_TABLE_POSITIONS,
  COURTYARD_STATIONS,
  INITIAL_PLAYER_STATE,
  MAX_GARDEN_PLOTS,
  type PlayerWorldState,
  type StationId,
} from '../world25d';
import {
  SIP_DELIGHT_SEC,
  WALK_IN_DURATION_SEC,
  WALK_OUT_DURATION_SEC,
} from '../cafeFlow';
import type {
  ActiveGuestOrder,
  AnchorSlotId,
  CustomerPhase,
  DecorItemId,
  LightingMode,
  VisitorId,
  VisitorOrder,
} from '../../types/wellness';
import type {
  HotelGuest,
  HotelRoomSlot,
  HotelRoomType,
  HotelStaffMember,
  HotelState,
} from '../../types/hotel';
import type { CarryingCupState } from '../../types/quiz';
import { loadStyledGlb } from './glbLoader';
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
  type: 'anchor' | 'owl' | 'order' | 'station' | 'hotel_room';
  anchorId?: AnchorSlotId;
  orderId?: string;
  stationId?: StationId;
  roomId?: string;
}

interface MountedDecorRecord {
  decorId: DecorItemId;
  group: THREE.Group;
  isHanging: boolean;
  baseRotY: number;
}

interface ActiveVisitorRecord {
  orderId: string;
  visitorId: VisitorId;
  tableIndex: -1 | 0 | 1 | 2;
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
const HOTEL_ELEVATOR_X = -4.35;
const HOTEL_SLOT_XS: readonly number[] = [-2.75, -0.75, 1.25, 3.25] as const;

const VISITOR_COLOR_HEX: Record<VisitorId, number> = {
  hedgehog: 0xb68a64,
  fox: 0xd97448,
  rabbit: 0xf4ead8,
  bear: 0x855a3c,
};

const STAFF_COLOR_HEX: Record<string, number> = {
  housekeeper: 0xe6a8c4,
  bellhop: 0xc86448,
  concierge: 0x628c5c,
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
  private readonly daySkyColor = new THREE.Color(0xdbeec9);
  private readonly nightSkyColor = new THREE.Color(0x202340);
  private readonly daySunColor = new THREE.Color(0xfff4d9);
  private readonly nightSunColor = new THREE.Color(0x8ea9e6);
  private readonly dayHemiSky = new THREE.Color(0xfff9ea);
  private readonly nightHemiSky = new THREE.Color(0x5d6ea8);
  private readonly dayHemiGround = new THREE.Color(0x7c9c6b);
  private readonly nightHemiGround = new THREE.Color(0x231e30);
  private readonly bedtimeSkyColor = new THREE.Color(0x141730);
  private readonly bedtimeSunColor = new THREE.Color(0x6b82c4);
  private readonly bedtimeHemiSky = new THREE.Color(0x3a4880);
  private readonly bedtimeHemiGround = new THREE.Color(0x161426);
  private lightingLerp = 0;
  private targetLightingMode: LightingMode = 'daylight';
  private bedtimeLocked = false;
  private bedtimeLerp = 0;
  private readonly hotelRoomLights: THREE.PointLight[] = [];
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

  // Carrying-cup delivery visual
  private carryingCupMesh: THREE.Group | null = null;
  private carryingTargetGuestId: string | null = null;
  private readonly carryingTargetRing: THREE.Mesh;

  // Hotel tower dynamic state
  private lastHotelState: HotelState | null = null;
  private hotelStructureKey = '';
  private readonly roomSignatures = new Map<string, string>();
  private readonly roomGroups = new Map<string, THREE.Group>();
  private readonly fluffPillows = new Map<string, THREE.Object3D>();
  private elevatorCarGroup: THREE.Group | null = null;
  private elevatorTargetY = 0;
  private readonly hotelGuestMeshes = new Map<string, THREE.Group>();
  private readonly hotelStaffMeshes = new Map<string, THREE.Group>();

  // Animated environment elements
  private readonly trees: { group: THREE.Group; phase: number }[] = [];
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
  private readonly mountedDecor = new Map<AnchorSlotId, MountedDecorRecord>();
  private decorSyncToken = 0;
  private readonly buildMarkers = new Map<AnchorSlotId, BuildMarkerRecord>();
  private isBuildMode = false;
  private selectedBuildDecorId: DecorItemId | null = null;
  private currentPlacedDecor: Partial<Record<AnchorSlotId, DecorItemId>> = {};

  private readonly activeVisitors = new Map<string, ActiveVisitorRecord>();
  private readonly loadingVisitorIds = new Set<string>();
  private activeGuestIds = new Set<string>();
  private latestGuestSnapshots = new Map<string, ActiveGuestOrder>();
  private readonly guestIndicators = new Map<string, GuestIndicator>();
  private readonly desiredGuestIndicators = new Map<string, IndicatorState>();
  private readonly interactPrompt: { sprite: THREE.Sprite; dispose: () => void };
  private interactPromptBasePos: THREE.Vector3 | null = null;

  private disposed = false;

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = this.daySkyColor.clone();
    this.scene.fog = new THREE.FogExp2(this.daySkyColor.getHex(), 0.018);

    this.toonMap = createWarmToonGradientMap();
    this.particleTex = createSoftParticleTexture();

    // Lighting setup
    this.hemiLight = new THREE.HemisphereLight(
      this.dayHemiSky.getHex(),
      this.dayHemiGround.getHex(),
      1.15
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(this.daySunColor.getHex(), 1.45);
    this.sunLight.position.set(10, 16, 11);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 40;
    this.sunLight.shadow.camera.left = -13;
    this.sunLight.shadow.camera.right = 13;
    this.sunLight.shadow.camera.top = 13;
    this.sunLight.shadow.camera.bottom = -13;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xffdfc2, 0.45);
    this.fillLight.position.set(-9, 8, -6);
    this.scene.add(this.fillLight);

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
    this.worldGroup.add(this.buildMarkersRoot);
    this.worldGroup.add(this.visitorsRoot);
    this.worldGroup.add(this.hotelTowerRoot);
    this.hotelTowerRoot.add(this.hotelStructureRoot);
    this.hotelTowerRoot.add(this.hotelRoomsRoot);
    this.hotelTowerRoot.add(this.hotelCharactersRoot);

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

    this.owlContainer.position.set(
      INITIAL_PLAYER_STATE.x,
      0,
      INITIAL_PLAYER_STATE.z
    );
    this.worldGroup.add(this.owlContainer);

    // Build static ground, stepping stones, fence, Grand Lobby Floor 1, stations, herb garden, lantern nook, journal table
    this.buildGroundAndPaths();
    this.buildPerimeterFence();
    this.buildGrandLobbyFloor1();
    this.buildHerbGarden();
    this.buildBreathingLanternNook();
    this.buildJournalTable();
    this.buildCheckInLectern();
    this.buildStationProximityRings();
    this.buildAnchorMarkers();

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

    // Floating 3D "E" key prompt sprite
    this.interactPrompt = createInteractKeySprite();
    this.worldGroup.add(this.interactPrompt.sprite);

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

  private buildPerimeterFence(): void {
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

    // Left perimeter (widened to frame COURTYARD_BOUNDS [-7.8, 7.8])
    const leftPts: [number, number][] = [
      [-8.4, -5.6],
      [-8.4, -2.8],
      [-8.4, 0.0],
      [-8.4, 2.9],
      [-8.4, 5.8],
    ];
    for (let i = 0; i < leftPts.length - 1; i++) {
      addFenceSegment(leftPts[i][0], leftPts[i][1], leftPts[i + 1][0], leftPts[i + 1][1]);
    }

    // Right perimeter
    const rightPts: [number, number][] = [
      [8.4, -5.6],
      [8.4, -2.8],
      [8.4, 0.0],
      [8.4, 2.9],
      [8.4, 5.8],
    ];
    for (let i = 0; i < rightPts.length - 1; i++) {
      addFenceSegment(rightPts[i][0], rightPts[i][1], rightPts[i + 1][0], rightPts[i + 1][1]);
    }

    // Back-left & back-right wings behind cottage/hotel
    addFenceSegment(-8.4, -5.6, -5.6, -5.6);
    addFenceSegment(5.6, -5.6, 8.4, -5.6);

    applyThickToonOutline(fenceGroup, this.toonMap, { thickness: 0.025 });
    this.worldGroup.add(fenceGroup);
  }

  private buildGrandLobbyFloor1(): void {
    const lobby = new THREE.Group();

    const stuccoMat = new THREE.MeshStandardMaterial({ color: 0xf3e8d2 });
    const creamFloorMat = new THREE.MeshStandardMaterial({ color: 0xebd9be });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x7c5439 });
    const warmWoodMat = new THREE.MeshStandardMaterial({ color: 0xa6754e });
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

    // Warm limestone/tile Grand Lobby floor extending cleanly across x: -4.9..4.55, z: -4.4..-1.75
    const lobbyFloor = new THREE.Mesh(
      new THREE.BoxGeometry(9.45, 0.06, 2.7),
      creamFloorMat
    );
    lobbyFloor.position.set(-0.18, 0.03, -3.1);
    lobby.add(lobbyFloor);

    // Subtle entrance threshold step connecting Indoor Lobby & Outdoor Patio
    const threshold = new THREE.Mesh(
      new THREE.BoxGeometry(7.9, 0.04, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xdfd0b8 })
    );
    threshold.position.set(0.2, 0.02, -1.68);
    lobby.add(threshold);

    // Hotel Lobby Back Wall (x: -4.9..4.55, z: -4.4)
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(9.45, HOTEL_FLOOR_HEIGHT, 0.22),
      stuccoMat
    );
    backWall.position.set(-0.18, HOTEL_FLOOR_HEIGHT * 0.5, -4.42);
    lobby.add(backWall);

    // Cozy wainscotting trim along lower back wall
    const wainscot = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.9, 0.06),
      warmWoodMat
    );
    wainscot.position.set(-0.18, 0.45, -4.28);
    lobby.add(wainscot);

    // Right Hotel Side Wall (x: 4.4, z: -4.4..-1.8)
    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, HOTEL_FLOOR_HEIGHT, 2.65),
      stuccoMat
    );
    rightWall.position.set(4.4, HOTEL_FLOOR_HEIGHT * 0.5, -3.1);
    lobby.add(rightWall);

    // Grand Open Front Archway pilasters framing x = -3.8..4.25 (wide walkable opening!)
    for (const px of [-3.78, 4.24]) {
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

    // Compact Indoor Hotel Brew Bar & Reception Counter (x: -1.55..0.45, z: -4.2..-3.0)
    const barGroup = new THREE.Group();
    barGroup.name = 'prop_brew_bar';
    const counterBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.96, 1.1),
      timberMat
    );
    counterBase.name = 'brew_counter_base';
    counterBase.position.set(-0.55, 0.48, -3.55);
    barGroup.add(counterBase);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.18, 0.1, 1.22),
      new THREE.MeshStandardMaterial({ color: 0xf6ead6 })
    );
    counterTop.name = 'brew_counter_top';
    counterTop.position.set(-0.55, 1.01, -3.55);
    barGroup.add(counterTop);

    // Gleaming brass espresso machine & tea kettle on counter
    const espressoBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.44, 0.36),
      brassMat
    );
    espressoBody.name = 'brew_espresso_machine';
    espressoBody.position.set(-1.15, 1.28, -3.72);
    barGroup.add(espressoBody);

    const kettle = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xd47452 })
    );
    kettle.name = 'brew_kettle';
    kettle.position.set(-0.42, 1.22, -3.48);
    barGroup.add(kettle);

    // Menu chalkboard on the back wall behind Brew Bar
    const menuBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.85, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x36423a })
    );
    menuBoard.position.set(-0.55, 1.85, -4.27);
    barGroup.add(menuBoard);

    // Two warm brass pendant lamps hanging above Brew Bar
    for (const lx of [-1.05, -0.05]) {
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6),
        brassMat
      );
      cord.position.set(lx, 2.38, -3.45);
      barGroup.add(cord);

      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.18, 10),
        lanternGlowMat
      );
      shade.position.set(lx, 2.12, -3.45);
      barGroup.add(shade);
    }

    tagInteractiveRecursive(barGroup, 'stationId', 'brew_counter');
    lobby.add(barGroup);

    applyThickToonOutline(lobby, this.toonMap, { thickness: 0.022 });
    this.worldGroup.add(lobby);
  }

  private buildHerbGarden(): void {
    const gardenGroup = new THREE.Group();
    gardenGroup.position.set(-6.8, 0, -1.2);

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

    applyThickToonOutline(gardenGroup, this.toonMap, { thickness: 0.024 });
    tagInteractiveRecursive(gardenGroup, 'stationId', 'herb_garden');
    this.worldGroup.add(gardenGroup);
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

    applyThickToonOutline(nook, this.toonMap, { thickness: 0.025 });
    tagInteractiveRecursive(nook, 'stationId', 'breathing_lantern');
    this.worldGroup.add(nook);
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

    applyThickToonOutline(group, this.toonMap, { thickness: 0.022 });
    tagInteractiveRecursive(group, 'stationId', 'journal_table');
    this.worldGroup.add(group);
  }

  private buildCheckInLectern(): void {
    const group = new THREE.Group();
    group.name = 'prop_checkin_lectern';
    group.position.set(-2.7, 0.06, -3.85);

    const fallback = new THREE.Group();
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.14, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x855a3c })
    );
    stand.name = 'lectern_stand';
    stand.position.set(0, 0.45, 0);
    fallback.add(stand);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.06, 0.42),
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
    tagInteractiveRecursive(group, 'stationId', 'check_in_desk');
    this.worldGroup.add(group);

    void this.swapInBlenderProp(group, fallback, 'prop_front_desk.glb', {
      position: [0, 0, 0],
      scale: 0.85,
      thickness: 0.022,
      tagKey: 'stationId',
      tagValue: 'check_in_desk',
    });
  }

  private buildStationProximityRings(): void {
    for (const station of COURTYARD_STATIONS) {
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

  private buildAnchorMarkers(): void {
    for (const slot of ANCHOR_SLOTS) {
      const group = new THREE.Group();
      const markerY =
        slot.category === 'hanging'
          ? slot.position[1] - 0.15
          : Math.max(0.06, slot.position[1] + 0.04);
      group.position.set(slot.position[0], markerY, slot.position[2]);

      const ringGeo = new THREE.RingGeometry(0.32, 0.46, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf2b84b,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.userData.anchorSlotId = slot.id;
      group.add(ringMesh);

      // Clickable solid disc + subtle floating beacon orb for hanging/tabletop clarity
      const discGeo = new THREE.CircleGeometry(0.42, 24);
      const discMat = new THREE.MeshBasicMaterial({
        color: 0xfbf6ec,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const discMesh = new THREE.Mesh(discGeo, discMat);
      discMesh.rotation.x = -Math.PI / 2;
      discMesh.userData.anchorSlotId = slot.id;
      group.add(discMesh);

      const orbGeo = new THREE.SphereGeometry(0.14, 12, 10);
      const orbMat = new THREE.MeshBasicMaterial({
        color: 0xf2b84b,
        transparent: true,
        opacity: 0.85,
      });
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(0, slot.category === 'hanging' ? -0.18 : 0.24, 0);
      orb.userData.anchorSlotId = slot.id;
      group.add(orb);

      group.visible = false;
      this.buildMarkersRoot.add(group);
      this.buildMarkers.set(slot.id, {
        slotId: slot.id,
        group,
        ringMesh,
        discMesh,
        ringMat,
        discMat,
        baseY: markerY,
      });
    }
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

    // 2. Cat-with-a-Cart Decor Stall at (6.5, 0, -1.2) matching COURTYARD_OBSTACLES
    // (Note: apothecary_cottage.glb is intentionally removed — replaced by the unified Steepy Boutique Hotel!)
    const cartPromise = loadStyledGlb('cat_cart.glb', this.toonMap, {
      thickness: 0.03,
    }).then((cart) => {
      if (this.disposed) {
        disposeObject3D(cart);
        return;
      }
      cart.position.set(6.5, 0, -1.2);
      cart.rotation.y = -0.52;
      tagInteractiveRecursive(cart, 'stationId', 'cat_cart_shop');
      this.worldGroup.add(cart);
    });

    // 3. Café Tables & Stools: Blender prop_table_stool.glb with procedural fallback
    const tablePromises = CAFE_TABLE_POSITIONS.map((pos, idx) => {
      const container = new THREE.Group();
      const baseY = idx === 1 ? 0.06 : pos[1];
      container.position.set(pos[0], baseY, pos[2]);
      container.rotation.y = idx === 0 ? 0.25 : idx === 2 ? -0.25 : 0;
      const fallbackTable = this.createIndoorLobbyTable();
      container.add(fallbackTable);
      this.worldGroup.add(container);

      return this.swapInBlenderProp(container, fallbackTable, 'prop_table_stool.glb', {
        position: [0, 0, 0],
        scale: idx === 1 ? 0.92 : 1.0,
        thickness: 0.022,
      });
    });

    // 4. Animal-Crossing-style Puffy Woodland Trees (3 Blender variants) framing the Hotel & patio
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
        this.trees.push({ group: tree, phase: idx * 0.9 });
      })
    );

    // 5. Smooth Garden Boulders (2 Blender variants) framing the meadow edges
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
      })
    );

    await Promise.allSettled([
      owlPromise,
      cartPromise,
      ...tablePromises,
      ...treePromises,
      ...rockPromises,
    ]);
  }

  public setLightingMode(mode: LightingMode): void {
    this.targetLightingMode = mode;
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
  }

  public highlightNearestStation(nearestId: StationId | null, elapsedSec: number): void {
    for (const [id, ring] of this.stationRings.entries()) {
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
    placedDecor: Partial<Record<AnchorSlotId, DecorItemId>>
  ): void {
    this.isBuildMode = buildMode;
    this.selectedBuildDecorId = selectedDecorId;
    this.currentPlacedDecor = placedDecor;

    for (const marker of this.buildMarkers.values()) {
      marker.group.visible = buildMode;
    }
  }

  /**
   * Synchronizes all 12 curated 3D anchor slots with `placedDecor`.
   * Swaps/clears cleanly with zero mesh overlap.
   */
  public async syncPlacedDecor(
    placedDecor: Partial<Record<AnchorSlotId, DecorItemId>>
  ): Promise<void> {
    this.currentPlacedDecor = placedDecor;
    const token = ++this.decorSyncToken;

    // 1. Remove cleared or changed anchors immediately
    for (const [slotId, mounted] of Array.from(this.mountedDecor.entries())) {
      const desired = placedDecor[slotId];
      if (!desired || desired !== mounted.decorId) {
        this.decorRoot.remove(mounted.group);
        disposeObject3D(mounted.group);
        this.mountedDecor.delete(slotId);
      }
    }

    // 2. Spawn newly placed decor items
    let parolAnchorPos: [number, number, number] | null = null;
    const spawnTasks: Promise<void>[] = [];

    for (const slot of ANCHOR_SLOTS) {
      const desiredId = placedDecor[slot.id];
      if (!desiredId) continue;

      if (desiredId === 'parol') {
        parolAnchorPos = slot.position;
      }

      if (this.mountedDecor.has(slot.id)) {
        continue;
      }

      const item = getDecorById(desiredId);
      if (!item) continue;

      const task = loadStyledGlb(item.modelFile, this.toonMap, {
        thickness: item.category === 'tabletop' ? 0.02 : 0.028,
      }).then((group) => {
        if (this.disposed || token !== this.decorSyncToken) {
          disposeObject3D(group);
          return;
        }
        // Guard against race if slot changed while loading
        if (this.currentPlacedDecor[slot.id] !== desiredId) {
          disposeObject3D(group);
          return;
        }

        group.position.set(slot.position[0], slot.position[1], slot.position[2]);
        group.rotation.y = slot.rotationY;
        this.decorRoot.add(group);
        this.mountedDecor.set(slot.id, {
          decorId: desiredId,
          group,
          isHanging: item.category === 'hanging',
          baseRotY: slot.rotationY,
        });
      });

      spawnTasks.push(task);
    }

    if (parolAnchorPos) {
      this.parolLight.position.set(
        parolAnchorPos[0],
        parolAnchorPos[1] - 0.55,
        parolAnchorPos[2]
      );
      this.parolLight.userData.hasParol = true;
    } else {
      this.parolLight.userData.hasParol = false;
    }

    await Promise.allSettled(spawnTasks);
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

  private getSeatLayout(tableIndex: -1 | 0 | 1 | 2) {
    const layoutKey = String(tableIndex) as '-1' | '0' | '1' | '2';
    return VISITOR_SEAT_LAYOUT[layoutKey] ?? VISITOR_SEAT_LAYOUT['0'];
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
        indicator.object.position.set(
          hotelGuest.position.x,
          hotelGuest.position.y + 1.25,
          hotelGuest.position.z
        );
        indicator.object.visible = hotelGuest.visible;
      } else {
        indicator.object.visible = false;
      }
    }
  }

  public setInteractPrompt(
    target: { x: number; y: number; z: number } | null
  ): void {
    if (!target) {
      this.interactPromptBasePos = null;
      this.interactPrompt.sprite.visible = false;
      return;
    }
    if (!this.interactPromptBasePos) {
      this.interactPromptBasePos = new THREE.Vector3(target.x, target.y, target.z);
    } else {
      this.interactPromptBasePos.set(target.x, target.y, target.z);
    }
    this.interactPrompt.sprite.position.copy(this.interactPromptBasePos);
    this.interactPrompt.sprite.visible = true;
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
    if (idx >= 0 && idx < CAFE_TABLE_POSITIONS.length) {
      const pos = CAFE_TABLE_POSITIONS[idx];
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
   * that pulls back and tilts to frame Floor 1 + all unlocked Hotel Tower floors.
   */
  public getTowerCameraFraming(): {
    position: THREE.Vector3;
    lookAt: THREE.Vector3;
  } {
    const floors = Math.max(1, this.lastHotelState?.unlockedFloors ?? 1);
    const towerTopY = floors * HOTEL_FLOOR_HEIGHT;
    const midY = Math.max(2.2, towerTopY * 0.48);
    const pullbackZ = 10.6 + (floors - 1) * 2.15;
    const camY = midY + 3.2 + (floors - 1) * 0.55;
    return {
      position: new THREE.Vector3(0, camY, pullbackZ),
      lookAt: new THREE.Vector3(-0.3, midY, -3.2),
    };
  }

  /**
   * Synchronizes the Unified 3D Cutaway Steepy Hotel Tower (Floors 2..6 stacked
   * above Floor 1, left-side 3D elevator shaft + car, procedural room furniture,
   * and 3D woodland hotel guests & helpers).
   */
  public syncHotelState(hotel: HotelState): void {
    this.lastHotelState = hotel;
    this.elevatorTargetY = Math.max(0, (hotel.elevatorFloor - 1) * HOTEL_FLOOR_HEIGHT);

    // 1. Rebuild outer timber tower shell + elevator shaft only when unlockedFloors changes
    const structureKey = `floors:${hotel.unlockedFloors}`;
    if (structureKey !== this.hotelStructureKey) {
      this.hotelStructureKey = structureKey;
      this.rebuildHotelStructure(hotel.unlockedFloors);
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
      // Floor 1 is represented by the Grand Hotel Lobby & Brew Bar;
      // Floors 2..6 stack as the open-front cutaway boutique hotel tower above Floor 1.
      if (room.floor < 2) continue;

      const sig = `${room.floor}:${room.slotIndex}:${room.type ?? 'empty'}:lv${room.level ?? 1}:${room.needsFluff ? 1 : 0}`;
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

      const bay = this.buildHotelRoomBay(room);
      this.hotelRoomsRoot.add(bay);
      this.roomGroups.set(room.id, bay);
      this.roomSignatures.set(room.id, sig);
      rebuiltAnyRoom = true;
    }

    if (import.meta.env.DEV && rebuiltAnyRoom) {
      this.runDevOverlapAudit();
    }

    // 3. Sync 3D Hotel Guests & 3D Woodland Helpers
    this.syncHotelCharacters(hotel.guests, hotel.staffPositions);
  }

  public getHotelRoomAnchors(): HotelRoomAnchor[] {
    if (!this.lastHotelState) return [];
    const anchors: HotelRoomAnchor[] = [];
    for (const room of this.lastHotelState.rooms) {
      const slotX = HOTEL_SLOT_XS[room.slotIndex] ?? 0;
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

  private rebuildHotelStructure(unlockedFloors: number): void {
    // Dispose existing structure cleanly
    for (const child of [...this.hotelStructureRoot.children]) {
      this.hotelStructureRoot.remove(child);
      disposeObject3D(child);
    }
    this.hotelRoomLights.length = 0;
    this.elevatorCarGroup = null;

    const floors = Math.max(2, unlockedFloors);
    const struct = new THREE.Group();

    // Boutique Steepy Hotel Architectural Palette
    const stuccoMat = new THREE.MeshStandardMaterial({ color: 0xf3e8d2 });
    const limestoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b8 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x7c5439 });
    const terracottaRoofMat = new THREE.MeshStandardMaterial({ color: 0xc86448 });
    const terracottaDeepMat = new THREE.MeshStandardMaterial({ color: 0xa64e36 });
    const ivyMat = new THREE.MeshStandardMaterial({ color: 0x628c5c });
    const ivyLightMat = new THREE.MeshStandardMaterial({ color: 0x7ca66e });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6b64c,
      emissive: 0x8a5e18,
      emissiveIntensity: 0.25,
    });
    const shaftGlassMat = new THREE.MeshStandardMaterial({
      color: 0xdff2f8,
      transparent: true,
      opacity: 0.28,
    });

    const upperFloorsCount = floors - 1;
    const towerBaseY = HOTEL_FLOOR_HEIGHT;
    const towerTopY = floors * HOTEL_FLOOR_HEIGHT;
    const totalUpperHeight = upperFloorsCount * HOTEL_FLOOR_HEIGHT;
    const roomsSpanWidth = HOTEL_ROOM_WIDTH * 4 + 0.3; // 8.3
    const roomsCenterX = 0.25;

    // Horizontal Oat-Limestone floor slabs + carved balcony rails for Floors 2..floors
    for (let f = 2; f <= floors; f++) {
      const fy = (f - 1) * HOTEL_FLOOR_HEIGHT;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(roomsSpanWidth + 0.2, 0.16, HOTEL_ROOM_DEPTH + 0.22),
        limestoneTrimMat
      );
      slab.position.set(roomsCenterX, fy, HOTEL_TOWER_Z);
      struct.add(slab);

      // Subtle warm cream cornice molding along front edge
      const molding = new THREE.Mesh(
        new THREE.BoxGeometry(roomsSpanWidth + 1.5, 0.12, 0.14),
        stuccoMat
      );
      molding.position.set(-0.25, fy + 0.04, HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.54);
      struct.add(molding);

      // Warm interior sconce light per floor (boosts in 'night' mode!)
      const floorLight = new THREE.PointLight(0xffd280, 0.85, 11, 1.7);
      floorLight.position.set(roomsCenterX, fy + 2.0, HOTEL_TOWER_Z + 0.5);
      struct.add(floorLight);
      this.hotelRoomLights.push(floorLight);
    }

    // Left & Right Oat-Limestone stucco pilasters spanning Floors 2..floors
    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, totalUpperHeight, HOTEL_ROOM_DEPTH),
      stuccoMat
    );
    leftWall.position.set(
      roomsCenterX - roomsSpanWidth * 0.5,
      towerBaseY + totalUpperHeight * 0.5,
      HOTEL_TOWER_Z
    );
    struct.add(leftWall);

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, totalUpperHeight, HOTEL_ROOM_DEPTH),
      stuccoMat
    );
    rightWall.position.set(
      roomsCenterX + roomsSpanWidth * 0.5,
      towerBaseY + totalUpperHeight * 0.5,
      HOTEL_TOWER_Z
    );
    struct.add(rightWall);

    // Sage-Moss Ivy clusters hugging ONLY the outer left & right pilasters (clear of the open archway)
    for (const side of [-1, 1]) {
      const vineX = side < 0 ? -4.96 : 4.48;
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

    // Dusty Terracotta Mansard Roof cleanly crowning the highest unlocked floor (y = towerTopY)
    const roofCornice = new THREE.Mesh(
      new THREE.BoxGeometry(roomsSpanWidth + 1.85, 0.2, HOTEL_ROOM_DEPTH + 0.55),
      limestoneTrimMat
    );
    roofCornice.position.set(-0.25, towerTopY + 0.1, HOTEL_TOWER_Z);
    struct.add(roofCornice);

    // Mansard sloped lower skirt (4-sided frustum)
    const mansard = new THREE.Mesh(
      new THREE.CylinderGeometry(roomsSpanWidth * 0.56, roomsSpanWidth * 0.72, 1.25, 4),
      terracottaRoofMat
    );
    mansard.rotation.y = Math.PI / 4;
    mansard.scale.set(1.18, 1, 0.48);
    mansard.position.set(-0.25, towerTopY + 0.82, HOTEL_TOWER_Z);
    struct.add(mansard);

    // Upper terracotta roof cap
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(roomsSpanWidth * 0.92, 0.16, HOTEL_ROOM_DEPTH * 0.72),
      terracottaDeepMat
    );
    roofCap.position.set(-0.25, towerTopY + 1.48, HOTEL_TOWER_Z);
    struct.add(roofCap);

    // Cute Brass Cupola & Clock Turret centered on top of the Mansard Roof
    const turretBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.64, 0.85, 8),
      stuccoMat
    );
    turretBase.position.set(-0.25, towerTopY + 1.94, HOTEL_TOWER_Z + 0.1);
    struct.add(turretBase);

    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14),
      new THREE.MeshStandardMaterial({
        color: 0xfffbf0,
        emissive: 0xffe09c,
        emissiveIntensity: 0.45,
      })
    );
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(-0.25, towerTopY + 1.96, HOTEL_TOWER_Z + 0.72);
    struct.add(clockFace);

    const cupolaDome = new THREE.Mesh(
      new THREE.ConeGeometry(0.66, 0.78, 8),
      terracottaDeepMat
    );
    cupolaDome.position.set(-0.25, towerTopY + 2.74, HOTEL_TOWER_Z + 0.1);
    struct.add(cupolaDome);

    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      brassMat
    );
    finial.position.set(-0.25, towerTopY + 3.22, HOTEL_TOWER_Z + 0.1);
    struct.add(finial);

    // Left-side 3D Brass & Glass Elevator Shaft spanning Floor 1 -> towerTopY
    const shaftBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, towerTopY, 0.16),
      stuccoMat
    );
    shaftBack.position.set(
      HOTEL_ELEVATOR_X,
      towerTopY * 0.5,
      HOTEL_TOWER_Z - HOTEL_ROOM_DEPTH * 0.46
    );
    struct.add(shaftBack);

    const shaftLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, towerTopY, HOTEL_ROOM_DEPTH),
      stuccoMat
    );
    shaftLeft.position.set(
      HOTEL_ELEVATOR_X - 0.54,
      towerTopY * 0.5,
      HOTEL_TOWER_Z
    );
    struct.add(shaftLeft);

    for (const rx of [HOTEL_ELEVATOR_X - 0.48, HOTEL_ELEVATOR_X + 0.48]) {
      const brassRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, towerTopY, 8),
        brassMat
      );
      brassRail.position.set(rx, towerTopY * 0.5, HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.44);
      struct.add(brassRail);
    }

    const shaftGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, towerTopY, 0.05),
      shaftGlassMat
    );
    shaftGlass.position.set(
      HOTEL_ELEVATOR_X,
      towerTopY * 0.5,
      HOTEL_TOWER_Z + HOTEL_ROOM_DEPTH * 0.44
    );
    shaftGlass.userData.noOutline = true;
    shaftGlass.userData.noToonConvert = true;
    struct.add(shaftGlass);

    applyThickToonOutline(struct, this.toonMap, { thickness: 0.022 });
    this.hotelStructureRoot.add(struct);

    // Animated Brass & Wood Elevator Car
    const car = new THREE.Group();
    const carFloor = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.12, 1.75),
      timberMat
    );
    carFloor.position.set(0, 0.08, 0);
    car.add(carFloor);

    const carRoof = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.12, 1.75),
      brassMat
    );
    carRoof.position.set(0, 2.18, 0);
    car.add(carRoof);

    const carBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 2.02, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xfbf3df })
    );
    carBack.position.set(0, 1.13, -0.8);
    car.add(carBack);

    const carLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0xffebb3,
        emissive: 0xffc65c,
        emissiveIntensity: 0.95,
      })
    );
    carLamp.position.set(0, 2.02, 0);
    car.add(carLamp);

    applyThickToonOutline(car, this.toonMap, { thickness: 0.018 });
    car.position.set(HOTEL_ELEVATOR_X, this.elevatorTargetY, HOTEL_TOWER_Z + 0.06);
    this.hotelStructureRoot.add(car);
    this.elevatorCarGroup = car;
  }

  private buildHotelRoomBay(room: HotelRoomSlot): THREE.Group {
    const group = new THREE.Group();
    const slotX = HOTEL_SLOT_XS[room.slotIndex] ?? 0;
    const baseY = (room.floor - 1) * HOTEL_FLOOR_HEIGHT;
    group.position.set(slotX, baseY, HOTEL_TOWER_Z);

    const wallColorMap: Record<HotelRoomType | 'empty', number> = {
      lobby: 0xfbf3df,
      rest_room: 0xfdf4e3,
      study_lounge: 0xeef5eb,
      breathing_spa: 0xe6f2f6,
      tea_lounge: 0xfcf0e3,
      starlight_suite: 0x2a335c,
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
      new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
    );
    divider.position.set(HOTEL_ROOM_WIDTH * 0.5 - 0.04, HOTEL_FLOOR_HEIGHT * 0.5, 0);
    group.add(divider);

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
      const deskFallback = new THREE.Group();
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.65, 0.45),
        new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
      );
      desk.position.set(-0.15, 0.4, -0.15);
      deskFallback.add(desk);
      group.add(deskFallback);

      void this.swapInBlenderProp(group, deskFallback, 'prop_front_desk.glb', {
        position: [-0.15, 0.08, -0.15],
        scale: 0.62,
        thickness: 0.018,
        tagKey: 'hotelRoomId',
        tagValue: room.id,
      });

      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.1, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0xc86a4b })
      );
      pot.position.set(0.58, 0.2, -0.2);
      group.add(pot);

      const plant = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0x6fb07b })
      );
      plant.position.set(0.58, 0.48, -0.2);
      group.add(plant);

      const clock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12),
        new THREE.MeshStandardMaterial({ color: 0xf6c453 })
      );
      clock.rotation.x = Math.PI / 2;
      clock.position.set(0, 1.75, -0.82);
      group.add(clock);
    } else if (room.type === 'rest_room') {
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.03, 0.72),
        new THREE.MeshStandardMaterial({ color: 0xe6c79c })
      );
      rug.name = `${room.id}_rug`;
      rug.position.set(0, 0.095, 0.52);
      group.add(rug);

      const bedFallback = new THREE.Group();
      const bedFrame = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.34, 0.72),
        new THREE.MeshStandardMaterial({ color: 0x8d5e3c })
      );
      bedFrame.name = `${room.id}_bed_frame`;
      bedFrame.position.set(-0.12, 0.25, -0.25);
      bedFallback.add(bedFrame);

      const quilt = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.16, 0.66),
        new THREE.MeshStandardMaterial({ color: 0xe89c78 })
      );
      quilt.name = `${room.id}_quilt`;
      quilt.position.set(0.06, 0.51, -0.25);
      bedFallback.add(quilt);

      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.14, 0.46),
        new THREE.MeshStandardMaterial({
          color: room.needsFluff ? 0xfff0b8 : 0xfffbf0,
          emissive: room.needsFluff ? 0xf6c453 : 0x000000,
          emissiveIntensity: room.needsFluff ? 0.35 : 0,
        })
      );
      pillow.name = `${room.id}_pillow`;
      pillow.position.set(-0.5, 0.5, -0.25);
      bedFallback.add(pillow);
      group.add(bedFallback);
      if (room.needsFluff) {
        this.fluffPillows.set(room.id, pillow);
      }

      void this.swapInBlenderProp(group, bedFallback, 'prop_bed.glb', {
        position: [-0.14, 0.08, -0.26],
        scale: 0.88,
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

      const nightstand = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.42, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
      );
      nightstand.name = `${room.id}_nightstand`;
      nightstand.position.set(0.64, 0.29, -0.45);
      group.add(nightstand);

      const lamp = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.22, 8),
        new THREE.MeshStandardMaterial({
          color: 0xffebb3,
          emissive: 0xf6c453,
          emissiveIntensity: 0.7,
        })
      );
      lamp.name = `${room.id}_lamp`;
      lamp.position.set(0.64, 0.62, -0.45);
      group.add(lamp);
    } else if (room.type === 'study_lounge') {
      const shelfFallback = new THREE.Group();
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 1.35, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x8d5e3c })
      );
      shelf.name = `${room.id}_shelf`;
      shelf.position.set(-0.45, 0.76, -0.62);
      shelfFallback.add(shelf);

      const bookColors = [0xd47452, 0x6fb07b, 0x5b8fb9, 0xf6c453];
      for (let bi = 0; bi < 4; bi++) {
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.22, 0.24),
          new THREE.MeshStandardMaterial({ color: bookColors[bi] })
        );
        book.name = `${room.id}_book_${bi}`;
        book.position.set(-0.66 + bi * 0.14, 1.555, -0.62);
        shelfFallback.add(book);
      }
      group.add(shelfFallback);

      void this.swapInBlenderProp(group, shelfFallback, 'prop_bookshelf.glb', {
        position: [-0.48, 0.08, -0.68],
        scale: 0.82,
        thickness: 0.018,
        tagKey: 'hotelRoomId',
        tagValue: room.id,
      });

      const deskFallback = new THREE.Group();
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.56, 0.46),
        new THREE.MeshStandardMaterial({ color: 0xb6845c })
      );
      desk.name = `${room.id}_desk`;
      desk.position.set(0.35, 0.36, -0.35);
      deskFallback.add(desk);

      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 8, 6),
        new THREE.MeshStandardMaterial({
          color: 0x82c490,
          emissive: 0x6fb07b,
          emissiveIntensity: 0.65,
        })
      );
      lamp.name = `${room.id}_lamp`;
      lamp.position.set(0.58, 0.77, -0.42);
      deskFallback.add(lamp);
      group.add(deskFallback);

      void this.swapInBlenderProp(group, deskFallback, 'prop_desk.glb', {
        position: [0.38, 0.08, -0.35],
        scale: 0.84,
        thickness: 0.018,
        tagKey: 'hotelRoomId',
        tagValue: room.id,
      });
    } else if (room.type === 'breathing_spa') {
      const tub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.52, 0.5, 14),
        new THREE.MeshStandardMaterial({ color: 0xb6845c })
      );
      tub.name = `${room.id}_tub`;
      tub.position.set(-0.1, 0.33, -0.2);
      group.add(tub);

      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 0.02, 14),
        new THREE.MeshStandardMaterial({
          color: 0x7fd2d0,
          emissive: 0x4ca6a8,
          emissiveIntensity: 0.3,
        })
      );
      water.name = `${room.id}_water`;
      water.position.set(-0.1, 0.6, -0.2);
      group.add(water);

      const lantern = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.32, 0.24),
        new THREE.MeshStandardMaterial({
          color: 0xffebb3,
          emissive: 0xffc65c,
          emissiveIntensity: 0.9,
        })
      );
      lantern.position.set(0.58, 0.64, -0.52);
      group.add(lantern);

      for (const bx of [0.46, 0.62, 0.72]) {
        const bamboo = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.045, 1.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x6fb07b })
        );
        bamboo.position.set(bx, 0.82, -0.74);
        group.add(bamboo);
      }
    } else if (room.type === 'tea_lounge') {
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.66, 0.44),
        new THREE.MeshStandardMaterial({ color: 0x9c6e4b })
      );
      counter.position.set(0, 0.4, -0.45);
      group.add(counter);

      for (const sx of [-0.36, 0.36]) {
        const stool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.12, 0.42, 10),
          new THREE.MeshStandardMaterial({ color: 0xd47452 })
        );
        stool.position.set(sx, 0.28, 0.14);
        group.add(stool);

        const pendant = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 8, 6),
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
      const starBedFallback = new THREE.Group();
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.38, 0.82),
        new THREE.MeshStandardMaterial({ color: 0x5b6fa8 })
      );
      bed.name = `${room.id}_starlight_bed`;
      bed.position.set(-0.08, 0.28, -0.25);
      starBedFallback.add(bed);
      group.add(starBedFallback);

      void this.swapInBlenderProp(group, starBedFallback, 'prop_bed.glb', {
        position: [-0.08, 0.08, -0.25],
        scale: 0.86,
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

      // Four canopy posts resting cleanly on top of the bed corners
      for (const px of [-0.62, 0.46]) {
        for (const pz of [-0.62, 0.12]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.03, 0.96, 6),
            new THREE.MeshStandardMaterial({ color: 0xf6c453 })
          );
          post.name = `${room.id}_canopy_post`;
          post.position.set(px, 0.96, pz);
          group.add(post);
        }
      }

      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 0.08, 0.82),
        new THREE.MeshStandardMaterial({ color: 0x3b4880 })
      );
      canopy.name = `${room.id}_canopy`;
      canopy.position.set(-0.08, 1.49, -0.25);
      group.add(canopy);

      // Glowing golden crescent moon lamp on the starry indigo back wall
      const moonLamp = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.06, 8, 16, Math.PI * 1.35),
        new THREE.MeshStandardMaterial({
          color: 0xffe88c,
          emissive: 0xf6c453,
          emissiveIntensity: 1.0,
        })
      );
      moonLamp.position.set(0.55, 1.78, -0.78);
      moonLamp.rotation.z = 0.6;
      group.add(moonLamp);
    }

    // Arched upper trim + warm interior sconce for every built room
    if (room.type !== null) {
      const archTrim = new THREE.Mesh(
        new THREE.BoxGeometry(HOTEL_ROOM_WIDTH - 0.14, 0.16, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xe6d6b8 })
      );
      archTrim.position.set(0, HOTEL_FLOOR_HEIGHT - 0.2, HOTEL_ROOM_DEPTH * 0.44);
      group.add(archTrim);

      const wallSconce = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 6),
        new THREE.MeshStandardMaterial({
          color: 0xffe8a8,
          emissive: 0xf6c453,
          emissiveIntensity: 0.85,
        })
      );
      wallSconce.position.set(0, 2.02, -HOTEL_ROOM_DEPTH * 0.36);
      group.add(wallSconce);

      // Visual Lv.2 & Lv.3 boutique upgrades
      const level = room.level ?? 1;
      if (level >= 2) {
        if (room.type !== 'rest_room') {
          const goldRug = new THREE.Mesh(
            new THREE.BoxGeometry(1.16, 0.03, 0.56),
            new THREE.MeshStandardMaterial({ color: 0xf6c453 })
          );
          goldRug.name = `${room.id}_gold_rug`;
          goldRug.position.set(0.08, 0.095, 0.62);
          group.add(goldRug);
        }

        const plantPot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.08, 0.2, 8),
          new THREE.MeshStandardMaterial({ color: 0xc86448 })
        );
        plantPot.name = `${room.id}_plant_pot`;
        plantPot.position.set(-0.74, 0.18, 0.62);
        group.add(plantPot);

        const foliage = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0x628c5c })
        );
        foliage.name = `${room.id}_plant_foliage`;
        foliage.position.set(-0.74, 0.45, 0.62);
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
        chandelier.position.set(0, 2.18, 0.05);
        group.add(chandelier);
      }
    }

    applyThickToonOutline(group, this.toonMap, { thickness: 0.018 });
    tagInteractiveRecursive(group, 'hotelRoomId', room.id);
    return group;
  }

  private createMiniWoodlandFigure(
    bodyHex: number,
    staffRole?: string
  ): THREE.Group {
    const fig = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.17, 0.28, 6, 10),
      new THREE.MeshStandardMaterial({ color: bodyHex })
    );
    body.position.y = 0.34;
    fig.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfff5e4 })
    );
    head.position.y = 0.72;
    fig.add(head);

    if (staffRole === 'housekeeper') {
      // Crisp white apron + cute feather duster
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.26, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xfffdf8 })
      );
      apron.position.set(0, 0.32, 0.14);
      fig.add(apron);

      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6),
        new THREE.MeshStandardMaterial({ color: 0x8d5e3c })
      );
      handle.position.set(0.24, 0.42, 0.12);
      handle.rotation.z = -0.35;
      fig.add(handle);

      const plume = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xfdf2d0 })
      );
      plume.position.set(0.32, 0.58, 0.12);
      fig.add(plume);
    } else if (staffRole === 'bellhop') {
      // Terracotta & gold bellhop pillbox cap
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.15, 0.14, 10),
        new THREE.MeshStandardMaterial({ color: 0xc86448 })
      );
      cap.position.set(0, 0.92, 0);
      fig.add(cap);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.155, 0.155, 0.04, 10),
        new THREE.MeshStandardMaterial({ color: 0xf6c453 })
      );
      band.position.set(0, 0.87, 0);
      fig.add(band);
    } else if (staffRole === 'concierge') {
      // Glowing golden hand lantern + cozy cap
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.18, 8),
        new THREE.MeshStandardMaterial({ color: 0x628c5c })
      );
      cap.position.set(0, 0.94, 0);
      fig.add(cap);

      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 6),
        new THREE.MeshStandardMaterial({
          color: 0xffebb3,
          emissive: 0xf6c453,
          emissiveIntensity: 1.0,
        })
      );
      lantern.position.set(0.24, 0.44, 0.16);
      fig.add(lantern);
    } else {
      for (const ex of [-0.11, 0.11]) {
        const ear = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 6, 6),
          new THREE.MeshStandardMaterial({ color: bodyHex })
        );
        ear.position.set(ex, 0.88, 0);
        fig.add(ear);
      }
    }

    applyThickToonOutline(fig, this.toonMap, { thickness: 0.014 });
    return fig;
  }

  private mapHotelNormalizedX(nx: number): number {
    const clamped = clamp01(nx);
    return HOTEL_ELEVATOR_X + clamped * (3.45 - HOTEL_ELEVATOR_X);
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

    let awaitingIndex = 0;
    for (const g of guests) {
      let fig = this.hotelGuestMeshes.get(g.id);
      if (!fig) {
        fig = this.createMiniWoodlandFigure(
          VISITOR_COLOR_HEX[g.visitorId] ?? 0xd97448
        );
        this.hotelCharactersRoot.add(fig);
        this.hotelGuestMeshes.set(g.id, fig);
      }
      const inElevator =
        g.phase === 'riding_elevator' || g.phase === 'riding_down';
      let targetX: number;
      let targetY: number;
      let targetZ: number;

      if (g.phase === 'awaiting_checkin') {
        targetX = -2.65 + awaitingIndex * 0.55;
        targetY = 0.06;
        targetZ = -3.15;
        awaitingIndex++;
      } else if (g.phase === 'lobby_wait') {
        targetX = this.mapHotelNormalizedX(g.x);
        targetY = 0.08;
        targetZ = HOTEL_TOWER_Z + 0.35;
      } else {
        targetX = inElevator
          ? HOTEL_ELEVATOR_X
          : this.mapHotelNormalizedX(g.x);
        targetY = Math.max(0.08, (g.floor - 1) * HOTEL_FLOOR_HEIGHT + 0.08);
        targetZ = HOTEL_TOWER_Z + 0.25;
      }

      fig.userData.targetX = targetX;
      fig.userData.targetY = targetY;
      fig.userData.targetZ = targetZ;
      fig.userData.inElevator = inElevator;
      fig.visible = true;
      if (fig.userData.initialized !== true) {
        fig.position.set(targetX, targetY, targetZ);
        fig.userData.initialized = true;
      }

      if (g.phase === 'awaiting_checkin') {
        this.setGuestIndicator(g.id, { kind: 'order' });
      } else if (g.phase === 'staying') {
        this.setGuestIndicator(g.id, { kind: 'sleep' });
      } else {
        this.setGuestIndicator(g.id, null);
      }
    }

    const staffIds = new Set<string>(staff.map((s) => s.id));
    for (const [id, mesh] of Array.from(this.hotelStaffMeshes.entries())) {
      if (!staffIds.has(id)) {
        this.hotelCharactersRoot.remove(mesh);
        disposeObject3D(mesh);
        this.hotelStaffMeshes.delete(id);
      }
    }

    for (const s of staff) {
      let fig = this.hotelStaffMeshes.get(s.id);
      if (!fig) {
        fig = this.createMiniWoodlandFigure(
          STAFF_COLOR_HEX[s.id] ?? 0x628c5c,
          s.id
        );
        this.hotelCharactersRoot.add(fig);
        this.hotelStaffMeshes.set(s.id, fig);
      }
      const targetX = this.mapHotelNormalizedX(s.x);
      const targetY = Math.max(0, (s.floor - 1) * HOTEL_FLOOR_HEIGHT + 0.08);
      fig.userData.targetX = targetX;
      fig.userData.targetY = targetY;
      fig.visible = s.floor >= 2;
      if (fig.userData.initialized !== true) {
        fig.position.set(targetX, targetY, HOTEL_TOWER_Z + 0.32);
        fig.userData.initialized = true;
      }
    }
  }

  public update(dtSec: number, elapsedSec: number): void {
    const dt = Math.min(dtSec, 0.1);

    // 1. Smooth Daylight <-> Night <-> Bedtime Starry Indigo interpolation
    const target = this.targetLightingMode === 'night' ? 1 : 0;
    this.lightingLerp += (target - this.lightingLerp) * (1 - Math.exp(-3.2 * dt));
    const t = this.lightingLerp;

    const bedtimeTarget = this.bedtimeLocked ? 1 : 0;
    this.bedtimeLerp +=
      (bedtimeTarget - this.bedtimeLerp) * (1 - Math.exp(-2.8 * dt));
    const b = this.bedtimeLerp;

    this.tempSkyColor.copy(this.daySkyColor).lerp(this.nightSkyColor, t);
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
      this.scene.fog.density = 0.015 + t * 0.008 + b * 0.006;
    }

    this.hemiLight.color.copy(this.dayHemiSky).lerp(this.nightHemiSky, t);
    this.hemiLight.groundColor
      .copy(this.dayHemiGround)
      .lerp(this.nightHemiGround, t);
    const baseHemiIntensity = 1.18 - t * 0.44;

    this.sunLight.color.copy(this.daySunColor).lerp(this.nightSunColor, t);
    const baseSunIntensity = 1.45 - t * 0.88;
    const baseFillIntensity = 0.45 - t * 0.18;

    const flicker = Math.sin(elapsedSec * 3.1) * 0.12;
    const basePorchIntensity = 0.85 + t * 2.3 + flicker;
    const baseLanternIntensity =
      0.95 + t * 1.9 + Math.sin(elapsedSec * 1.6) * 0.25;

    const hasParol = this.parolLight.userData.hasParol === true;
    const baseParolIntensity = hasParol
      ? 0.9 + t * 2.4 + Math.sin(elapsedSec * 4.0) * 0.18
      : 0;

    // Warm golden Hotel interior sconce glow intensifies in 'night' and bedtime modes
    const nightGlow = Math.max(t, b);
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

    // Starry indigo canopy fades in during Night mode & Bedtime curfew
    const starMat = this.starPoints.material as THREE.PointsMaterial;
    const starStrength = Math.max(t * 0.72, b);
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

    // 3. Hanging decor (Parol, Wind Chime) gentle breeze swing around top hook Y = 0
    for (const mounted of this.mountedDecor.values()) {
      if (mounted.isHanging) {
        mounted.group.rotation.z = Math.sin(elapsedSec * 1.8 + mounted.baseRotY) * 0.055;
        mounted.group.rotation.x = Math.cos(elapsedSec * 1.3) * 0.03;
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

    // 5c. Animate 3D Cutaway Hotel Tower elevator car, fluff pillows & woodland characters
    if (this.elevatorCarGroup) {
      const elevAlpha = 1 - Math.exp(-5.5 * dt);
      this.elevatorCarGroup.position.y +=
        (this.elevatorTargetY - this.elevatorCarGroup.position.y) * elevAlpha;
    }

    for (const pillow of this.fluffPillows.values()) {
      pillow.scale.y = 1 - 0.08 * Math.abs(Math.sin(elapsedSec * 3));
    }

    // 5d. Update 3D guest indicators and floating "E" interact prompt
    for (const [visitorKey, indicator] of this.guestIndicators.entries()) {
      const visitor = this.activeVisitors.get(visitorKey);
      if (visitor) {
        indicator.object.position.copy(visitor.bubbleAnchor);
        indicator.object.visible = true;
      } else {
        const hotelGuest = this.hotelGuestMeshes.get(visitorKey);
        if (hotelGuest) {
          indicator.object.position.set(
            hotelGuest.position.x,
            hotelGuest.position.y + 1.25,
            hotelGuest.position.z
          );
          indicator.object.visible = hotelGuest.visible;
        } else {
          indicator.object.visible = false;
        }
      }
      indicator.update(elapsedSec);
    }

    if (this.interactPromptBasePos && this.interactPrompt.sprite.visible) {
      this.interactPrompt.sprite.position.set(
        this.interactPromptBasePos.x,
        this.interactPromptBasePos.y + Math.sin(elapsedSec * 4) * 0.06,
        this.interactPromptBasePos.z
      );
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
      const hop =
        Math.hypot(dx, dz) > 0.05 ? Math.abs(Math.sin(elapsedSec * 10)) * 0.06 : 0;
      fig.position.y += (ty + hop - fig.position.y) * charAlpha;
    }

    for (const fig of this.hotelStaffMeshes.values()) {
      const tx = (fig.userData.targetX as number | undefined) ?? fig.position.x;
      const ty = (fig.userData.targetY as number | undefined) ?? fig.position.y;
      const dx = tx - fig.position.x;
      fig.position.x += dx * charAlpha;
      const hop = Math.abs(dx) > 0.05 ? Math.abs(Math.sin(elapsedSec * 11)) * 0.06 : 0;
      fig.position.y += (ty + hop - fig.position.y) * charAlpha;
    }

    // 6. Build mode pulsing anchor markers
    if (this.isBuildMode) {
      for (const marker of this.buildMarkers.values()) {
        const isOccupied = Boolean(this.currentPlacedDecor[marker.slotId]);
        const isValid = this.selectedBuildDecorId
          ? isDecorAllowedAtAnchor(this.selectedBuildDecorId, marker.slotId)
          : true;

        if (isValid) {
          const pulse = 1 + Math.sin(elapsedSec * 4.2) * 0.14;
          marker.group.scale.setScalar(pulse);
          marker.ringMat.color.setHex(isOccupied ? 0x6ca074 : 0xf2b84b);
          marker.ringMat.opacity = 0.95;
          marker.discMat.color.setHex(isOccupied ? 0x84b582 : 0xffe49c);
          marker.discMat.opacity = 0.42;
        } else {
          marker.group.scale.setScalar(0.75);
          marker.ringMat.color.setHex(0xd6cbb8);
          marker.ringMat.opacity = 0.28;
          marker.discMat.color.setHex(0xfbf6ec);
          marker.discMat.opacity = 0.1;
        }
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

    // 8. Drifting golden firefly motes (bright in Pasko twilight & bedtime, soft dust motes in daylight)
    const fireflyMat = this.fireflyPoints.material as THREE.PointsMaterial;
    fireflyMat.opacity = Math.max(0.12 + t * 0.78, b * 0.85);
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

    // 1. In Build Mode, anchor slot markers take top priority
    if (this.isBuildMode) {
      const markerHits = this.raycaster.intersectObjects(
        this.buildMarkersRoot.children,
        true
      );
      for (const hit of markerHits) {
        const anchorId = hit.object.userData?.anchorSlotId as
          | AnchorSlotId
          | undefined;
        if (anchorId) {
          return { type: 'anchor', anchorId };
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

    loaded.position.set(opts.position[0], opts.position[1], opts.position[2]);
    if (opts.scale !== undefined) {
      loaded.scale.setScalar(opts.scale);
    }
    if (opts.rotationY !== undefined) {
      loaded.rotation.y = opts.rotationY;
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
    disposeObject3D(this.worldGroup);
    this.toonMap.dispose();
    this.particleTex.dispose();
    this.hotelRoomLights.length = 0;
    this.mountedDecor.clear();
    this.activeVisitors.clear();
    this.loadingVisitorIds.clear();
    this.activeGuestIds.clear();
    this.latestGuestSnapshots.clear();
    this.roomSignatures.clear();
    this.roomGroups.clear();
    this.fluffPillows.clear();
    this.hotelGuestMeshes.clear();
    this.hotelStaffMeshes.clear();
    this.carryingCupMesh = null;
    this.elevatorCarGroup = null;
    this.buildMarkers.clear();
    this.stationRings.clear();
  }
}
