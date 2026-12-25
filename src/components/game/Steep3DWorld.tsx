import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { getRecipeById } from '../../lib/recipes';
import { CourtyardSceneController } from '../../lib/three/courtyardScene';
import {
  COURTYARD_BOUNDS,
  COURTYARD_STATIONS,
  INITIAL_PLAYER_STATE,
  computeGardenBloomStage,
  findNearestStation,
  stepPlayerMovement,
  stepWalkTowardTarget,
  type CourtyardStation,
  type PlayerWorldState,
  type StationId,
} from '../../lib/world25d';
import {
  getActiveLoggedDaysCount,
  useSteepStore,
} from '../../store/useSteepStore';
import type {
  AnchorSlotId,
  CameraFocusMode,
  DecorItemId,
} from '../../types/wellness';
import { DrinkCupSvg } from './CafeIcons';
import { TouchControlsOverlay } from './TouchControlsOverlay';

export interface Steep3DWorldProps {
  isTitleScreen: boolean;
  isPaused: boolean;
  isBedtimeLocked?: boolean;
  isShiftTimerPaused?: boolean;
  cameraFocus: CameraFocusMode;
  buildMode: boolean;
  selectedBuildDecorId: DecorItemId | null;
  teleportToCounterTick?: number;
  walkToGuestTick?: { guestId: string; tick: number } | null;
  onSelectAnchorSlot: (anchorId: AnchorSlotId) => void;
  onInteractStation: (station: StationId) => void;
  onSelectOrder?: (orderId: string) => void;
  onClickSeatedGuest?: (guestId: string) => void;
  onClickHotelRoom?: (roomId: string, action: 'quiz' | 'fluff' | 'select') => void;
  onClickOwl: () => void;
}

interface WalkTarget {
  x: number;
  z: number;
  arrivalRadius: number;
  onArrive?: () => void;
}

const MIN_ZOOM = 0.72;
const MAX_ZOOM = 1.35;
const SIM_TICK_INTERVAL_SEC = 0.25;

const STATION_DISPLAY_LABELS: Partial<Record<StationId, string>> = {
  check_in_desk: 'Schedule Desk',
  journal_table: 'Notes Table',
};

const GUEST_APPROACH_SPOTS: Record<0 | 1 | 2, { x: number; z: number }> = {
  // Table 0: Outdoor West Patio [-3.5, 0, 1.8]
  0: { x: -2.1, z: 1.9 },
  // Table 1: Indoor Hotel Lobby Lounge [2.4, 0, -2.5]
  1: { x: 1.05, z: -2.35 },
  // Table 2: Outdoor East Patio [3.5, 0, 1.8]
  2: { x: 2.1, z: 1.9 },
};

function getStationDisplayLabel(station: CourtyardStation | null): string {
  if (!station) return '';
  return STATION_DISPLAY_LABELS[station.id] ?? station.label;
}

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function Steep3DWorld({
  isTitleScreen,
  isPaused,
  isBedtimeLocked = false,
  isShiftTimerPaused = false,
  cameraFocus,
  buildMode,
  selectedBuildDecorId,
  teleportToCounterTick,
  walkToGuestTick,
  onSelectAnchorSlot,
  onInteractStation,
  onSelectOrder,
  onClickSeatedGuest,
  onClickHotelRoom,
  onClickOwl,
}: Steep3DWorldProps) {
  const lightingMode = useSteepStore((s) => s.lightingMode);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const cafeFlow = useSteepStore((s) => s.cafeFlow);
  const tickCafeShift = useSteepStore((s) => s.tickCafeShift);
  const hotel = useSteepStore((s) => s.hotel);
  const carryingCup = useSteepStore((s) => s.carryingCup);
  const tickHotelSimulation = useSteepStore((s) => s.tickHotelSimulation);
  const checkIns = useSteepStore((s) => s.checkIns);

  const seatedGuests = useMemo(
    () =>
      cafeFlow.guests.filter(
        (g) => g.phase === 'seated_unordered' || g.phase === 'seated_ordered'
      ),
    [cafeFlow.guests]
  );

  const gardenBloomStage = useMemo(
    () => computeGardenBloomStage(getActiveLoggedDaysCount(checkIns)),
    [checkIns]
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<CourtyardSceneController | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [nearestStation, setNearestStation] = useState<CourtyardStation | null>(
    null
  );

  // Refs synced with latest React props for the RAF loop (zero stale closures)
  const propsRef = useRef({
    isTitleScreen,
    isPaused,
    isBedtimeLocked,
    isShiftTimerPaused,
    cameraFocus,
    buildMode,
    selectedBuildDecorId,
    tickCafeShift,
    tickHotelSimulation,
    onSelectAnchorSlot,
    onInteractStation,
    onSelectOrder,
    onClickSeatedGuest,
    onClickHotelRoom,
    onClickOwl,
  });
  propsRef.current = {
    isTitleScreen,
    isPaused,
    isBedtimeLocked,
    isShiftTimerPaused,
    cameraFocus,
    buildMode,
    selectedBuildDecorId,
    tickCafeShift,
    tickHotelSimulation,
    onSelectAnchorSlot,
    onInteractStation,
    onSelectOrder,
    onClickSeatedGuest,
    onClickHotelRoom,
    onClickOwl,
  };

  // Simulation refs
  const playerRef = useRef<PlayerWorldState>({ ...INITIAL_PLAYER_STATE });
  const walkTargetRef = useRef<WalkTarget | null>(null);
  const nearestStationRef = useRef<CourtyardStation | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const touchInputRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const zoomRef = useRef<number>(1.0);
  const towerPanYRef = useRef<number>(0);
  const pinchDistRef = useRef<number | null>(null);

  // DOM refs for 60fps projected overlays without React re-renders
  const stationBadgeElRef = useRef<HTMLButtonElement | null>(null);
  const bubbleElMapRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const hotelBadgeElMapRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const hotelPopupElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const invokeSeatedGuestHandler = useCallback((guestId: string) => {
    const p = propsRef.current;
    if (p.onClickSeatedGuest) {
      p.onClickSeatedGuest(guestId);
    } else if (p.onSelectOrder) {
      p.onSelectOrder(guestId);
    }
  }, []);

  const startWalkToGuest = useCallback(
    (guestId: string) => {
      const guest = useSteepStore
        .getState()
        .cafeFlow.guests.find((g) => g.id === guestId);
      if (
        !guest ||
        (guest.phase !== 'seated_unordered' && guest.phase !== 'seated_ordered')
      ) {
        return;
      }
      const spot = GUEST_APPROACH_SPOTS[guest.tableIndex] ?? { x: 0, z: 1.5 };
      const dist = Math.hypot(
        spot.x - playerRef.current.x,
        spot.z - playerRef.current.z
      );
      if (dist <= 0.95) {
        walkTargetRef.current = null;
        invokeSeatedGuestHandler(guestId);
        return;
      }
      walkTargetRef.current = {
        x: spot.x,
        z: spot.z,
        arrivalRadius: 0.55,
        onArrive: () => invokeSeatedGuestHandler(guestId),
      };
    },
    [invokeSeatedGuestHandler]
  );

  const handleTouchMove = useCallback((vec: { x: number; z: number }) => {
    touchInputRef.current = vec;
    if (Math.hypot(vec.x, vec.z) > 0.08) {
      walkTargetRef.current = null;
    }
  }, []);

  // Sync store state into CourtyardSceneController
  useEffect(() => {
    controllerRef.current?.setLightingMode(lightingMode);
  }, [lightingMode]);

  useEffect(() => {
    controllerRef.current?.setGardenBloomStage(gardenBloomStage);
  }, [gardenBloomStage]);

  useEffect(() => {
    void controllerRef.current?.syncPlacedDecor(placedDecor);
  }, [placedDecor]);

  useEffect(() => {
    controllerRef.current?.updateBuildMode(
      buildMode,
      selectedBuildDecorId,
      placedDecor
    );
  }, [buildMode, selectedBuildDecorId, placedDecor]);

  useEffect(() => {
    void controllerRef.current?.syncActiveGuests(cafeFlow.guests);
  }, [cafeFlow.guests]);

  useEffect(() => {
    controllerRef.current?.syncHotelState(hotel);
  }, [hotel]);

  useEffect(() => {
    controllerRef.current?.setCarryingCup(carryingCup);
  }, [carryingCup]);

  useEffect(() => {
    controllerRef.current?.setBedtimeLocked(Boolean(isBedtimeLocked));
  }, [isBedtimeLocked]);

  // External walk-to-guest trigger (e.g. clicking a HUD Order Ticket)
  useEffect(() => {
    if (walkToGuestTick && walkToGuestTick.tick > 0) {
      startWalkToGuest(walkToGuestTick.guestId);
    }
  }, [walkToGuestTick, startWalkToGuest]);

  // Keyboard controls (WASD / Arrows + E) — disabled when paused, title, bedtime, buildMode, or typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const p = propsRef.current;
      if (p.isPaused || p.isTitleScreen || p.isBedtimeLocked || p.buildMode) return;
      if (isTypingElement(e.target) || isTypingElement(document.activeElement)) {
        return;
      }

      const key = e.key.toLowerCase();
      if (
        key === 'w' ||
        key === 'a' ||
        key === 's' ||
        key === 'd' ||
        key === 'arrowup' ||
        key === 'arrowdown' ||
        key === 'arrowleft' ||
        key === 'arrowright'
      ) {
        walkTargetRef.current = null;
        keysPressedRef.current.add(key);
      } else if (key === 'e' && !e.repeat) {
        const nearest = nearestStationRef.current;
        if (nearest) {
          e.preventDefault();
          walkTargetRef.current = null;
          p.onInteractStation(nearest.id);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      keysPressedRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Teleport the Owl directly behind the Indoor Lobby Brew Bar whenever requested
  useEffect(() => {
    if (teleportToCounterTick && teleportToCounterTick > 0) {
      walkTargetRef.current = null;
      playerRef.current = {
        ...playerRef.current,
        x: -0.5,
        z: -2.15,
        yaw: 0,
        speed: 0,
        isMoving: false,
      };
    }
  }, [teleportToCounterTick]);

  // Reset vertical tower pan when leaving tower mode
  useEffect(() => {
    if (cameraFocus !== 'tower') {
      towerPanYRef.current = 0;
    }
  }, [cameraFocus]);

  // Clear held keys immediately whenever paused, bedtime-locked, or entering build mode
  useEffect(() => {
    if (isPaused || isTitleScreen || isBedtimeLocked || buildMode) {
      keysPressedRef.current.clear();
      touchInputRef.current = { x: 0, z: 0 };
      walkTargetRef.current = null;
    }
  }, [isPaused, isTitleScreen, isBedtimeLocked, buildMode]);

  // Main Three.js renderer, ResizeObserver, pointer/zoom & RAF loop
  useEffect(() => {
    const container = containerRef.current;
    const host = canvasHostRef.current;
    if (!container || !host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'WebGL context could not be initialized.'
      );
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    const initialW = Math.max(1, container.clientWidth);
    const initialH = Math.max(1, container.clientHeight);
    renderer.setSize(initialW, initialH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.2, 110);
    camera.position.set(0, 7.6, 9.6);
    camera.lookAt(0, 0.9, -0.5);
    cameraRef.current = camera;

    const controller = new CourtyardSceneController();
    controllerRef.current = controller;

    // Seed initial store state into controller right away
    const snap = useSteepStore.getState();
    controller.setLightingMode(snap.lightingMode);
    controller.setGardenBloomStage(
      computeGardenBloomStage(getActiveLoggedDaysCount(snap.checkIns))
    );
    void controller.syncPlacedDecor(snap.placedDecor);
    controller.updateBuildMode(
      propsRef.current.buildMode,
      propsRef.current.selectedBuildDecorId,
      snap.placedDecor
    );
    void controller.syncActiveGuests(snap.cafeFlow.guests);
    controller.syncHotelState(snap.hotel);
    controller.setCarryingCup(snap.carryingCup);
    controller.setBedtimeLocked(Boolean(propsRef.current.isBedtimeLocked));

    // ResizeObserver for full-viewport responsiveness
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // Safe scroll-wheel zoom (0.72..1.35) or vertical pan in 'tower' mode
    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.isPaused || propsRef.current.isTitleScreen) return;
      e.preventDefault();
      if (propsRef.current.cameraFocus === 'tower') {
        const floors = Math.max(2, useSteepStore.getState().hotel.unlockedFloors);
        const maxPan = Math.max(1.5, (floors - 2) * 2.2);
        towerPanYRef.current = clamp(
          towerPanYRef.current - e.deltaY * 0.008,
          -2.2,
          maxPan
        );
      } else {
        zoomRef.current = clamp(
          zoomRef.current + e.deltaY * 0.0008,
          MIN_ZOOM,
          MAX_ZOOM
        );
      }
    };

    // Safe 2-finger pinch zoom
    const onTouchMovePinch = (e: TouchEvent) => {
      if (e.touches.length !== 2) {
        pinchDistRef.current = null;
        return;
      }
      if (propsRef.current.isPaused || propsRef.current.isTitleScreen) return;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchDistRef.current !== null && dist > 0) {
        const ratio = pinchDistRef.current / dist;
        zoomRef.current = clamp(zoomRef.current * ratio, MIN_ZOOM, MAX_ZOOM);
      }
      pinchDistRef.current = dist;
    };

    const onTouchEndPinch = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchDistRef.current = null;
      }
    };

    // Click / tap raycasting + Hybrid Click-to-Walk on ground / stations / guests
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const groundRaycaster = new THREE.Raycaster();
    const groundNdc = new THREE.Vector2();
    const groundHitPoint = new THREE.Vector3();

    let pointerDownPos: { x: number; y: number } | null = null;
    let lastDragY: number | null = null;
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastDragY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (lastDragY === null) return;
      const p = propsRef.current;
      if (p.cameraFocus !== 'tower' || p.isPaused || p.isTitleScreen) return;
      const dy = e.clientY - lastDragY;
      lastDragY = e.clientY;
      const floors = Math.max(2, useSteepStore.getState().hotel.unlockedFloors);
      const maxPan = Math.max(1.5, (floors - 2) * 2.2);
      towerPanYRef.current = clamp(
        towerPanYRef.current + dy * 0.025,
        -2.2,
        maxPan
      );
    };
    const onPointerUp = (e: PointerEvent) => {
      lastDragY = null;
      if (!pointerDownPos) return;
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      pointerDownPos = null;
      if (moved > 10) return; // ignore drags

      const p = propsRef.current;
      if (p.isTitleScreen || p.isBedtimeLocked || (p.isPaused && !p.buildMode)) {
        return;
      }

      const hit = controller.raycastClick(
        e.clientX,
        e.clientY,
        renderer.domElement,
        camera
      );

      if (hit) {
        if (hit.type === 'anchor' && hit.anchorId) {
          p.onSelectAnchorSlot(hit.anchorId);
        } else if (hit.type === 'owl') {
          p.onClickOwl();
        } else if (hit.type === 'order' && hit.orderId) {
          startWalkToGuest(hit.orderId);
        } else if (hit.type === 'hotel_room' && hit.roomId) {
          const room = useSteepStore
            .getState()
            .hotel.rooms.find((r) => r.id === hit.roomId);
          if (room && p.onClickHotelRoom) {
            if (p.cameraFocus === 'tower') {
              if (room.quizBellActive) {
                p.onClickHotelRoom(room.id, 'quiz');
              } else if (room.needsFluff) {
                p.onClickHotelRoom(room.id, 'fluff');
              } else {
                p.onClickHotelRoom(room.id, 'select');
              }
            }
          }
        } else if (hit.type === 'station' && hit.stationId) {
          const station = COURTYARD_STATIONS.find((s) => s.id === hit.stationId);
          if (!station || p.cameraFocus !== 'roam') {
            p.onInteractStation(hit.stationId);
          } else {
            const dist = Math.hypot(
              station.x - playerRef.current.x,
              station.z - playerRef.current.z
            );
            if (dist <= station.radius) {
              walkTargetRef.current = null;
              p.onInteractStation(station.id);
            } else {
              walkTargetRef.current = {
                x: station.x,
                z: station.z,
                arrivalRadius: Math.min(0.85, station.radius * 0.55),
                onArrive: () => p.onInteractStation(station.id),
              };
            }
          }
        }
        return;
      }

      // Open Floor 1 ground click -> Hybrid Click-to-Walk in 'roam' mode
      if (!p.buildMode && p.cameraFocus === 'roam') {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          groundNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          groundNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          groundRaycaster.setFromCamera(groundNdc, camera);
          if (groundRaycaster.ray.intersectPlane(groundPlane, groundHitPoint)) {
            const tx = clamp(
              groundHitPoint.x,
              COURTYARD_BOUNDS.minX,
              COURTYARD_BOUNDS.maxX
            );
            const tz = clamp(
              groundHitPoint.z,
              COURTYARD_BOUNDS.minZ,
              COURTYARD_BOUNDS.maxZ
            );
            walkTargetRef.current = { x: tx, z: tz, arrivalRadius: 0.25 };
          }
        }
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('wheel', onWheel, { passive: false });
    domEl.addEventListener('touchmove', onTouchMovePinch, { passive: true });
    domEl.addEventListener('touchend', onTouchEndPinch, { passive: true });
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);

    // Camera glide vectors
    const camPos = camera.position.clone();
    const camLook = new THREE.Vector3(0, 0.9, -0.5);
    const desiredCamPos = new THREE.Vector3();
    const desiredCamLook = new THREE.Vector3();
    const projVec = new THREE.Vector3();

    let rafId = 0;
    let lastTime = performance.now();
    let elapsedSec = 0;
    let shiftTickAccumSec = 0;
    let hotelTickAccumSec = 0;
    let walkStallSec = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);

      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      elapsedSec += dt;

      const p = propsRef.current;

      // 0a. Advance café shift simulation at ~4Hz when an active shift is running
      const currentFlow = useSteepStore.getState().cafeFlow;
      if (
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        currentFlow.mode !== 'idle' &&
        !currentFlow.isComplete
      ) {
        if (p.isShiftTimerPaused) {
          shiftTickAccumSec = 0;
        } else {
          shiftTickAccumSec += dt;
          if (shiftTickAccumSec >= SIM_TICK_INTERVAL_SEC) {
            const stepSec = shiftTickAccumSec;
            shiftTickAccumSec = 0;
            p.tickCafeShift(stepSec, false);
          }
        }
      } else {
        shiftTickAccumSec = 0;
      }

      // 0b. Advance Steepy Hotel simulation gently at ~4Hz
      hotelTickAccumSec += dt;
      if (hotelTickAccumSec >= SIM_TICK_INTERVAL_SEC) {
        const stepSec = hotelTickAccumSec;
        hotelTickAccumSec = 0;
        p.tickHotelSimulation(stepSec, Boolean(p.isTitleScreen || p.isBedtimeLocked));
      }

      // 1. Update Owl movement (Hybrid WASD + Click-to-Walk)
      const canMove =
        !p.isPaused &&
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        !p.buildMode &&
        p.cameraFocus === 'roam';

      if (canMove) {
        let ix = touchInputRef.current.x;
        let iz = touchInputRef.current.z;
        const keys = keysPressedRef.current;
        if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
        if (keys.has('d') || keys.has('arrowright')) ix += 1;
        if (keys.has('w') || keys.has('arrowup')) iz -= 1;
        if (keys.has('s') || keys.has('arrowdown')) iz += 1;

        if (Math.hypot(ix, iz) > 0.05) {
          walkTargetRef.current = null;
          walkStallSec = 0;
          playerRef.current = stepPlayerMovement(
            playerRef.current,
            { x: ix, z: iz },
            dt
          );
        } else if (walkTargetRef.current) {
          const target = walkTargetRef.current;
          const prevX = playerRef.current.x;
          const prevZ = playerRef.current.z;
          const stepRes = stepWalkTowardTarget(
            playerRef.current,
            { x: target.x, z: target.z },
            dt,
            target.arrivalRadius
          );
          playerRef.current = stepRes.state;
          const movedDist = Math.hypot(
            stepRes.state.x - prevX,
            stepRes.state.z - prevZ
          );
          if (stepRes.arrived) {
            const onArrive = target.onArrive;
            walkTargetRef.current = null;
            walkStallSec = 0;
            onArrive?.();
          } else if (movedDist < 0.002) {
            walkStallSec += dt;
            if (walkStallSec > 0.35) {
              const distLeft = Math.hypot(
                target.x - stepRes.state.x,
                target.z - stepRes.state.z
              );
              const onArrive = target.onArrive;
              walkTargetRef.current = null;
              walkStallSec = 0;
              if (distLeft <= 1.25) {
                onArrive?.();
              }
            }
          } else {
            walkStallSec = 0;
          }
        } else {
          playerRef.current = {
            ...playerRef.current,
            speed: 0,
            isMoving: false,
          };
        }
      } else {
        walkTargetRef.current = null;
        playerRef.current = {
          ...playerRef.current,
          speed: 0,
          isMoving: false,
        };
      }

      controller.syncPlayer(playerRef.current, elapsedSec);

      // 2. Nearest station detection
      const nearest =
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        !p.buildMode &&
        p.cameraFocus === 'roam'
          ? findNearestStation(playerRef.current)
          : null;
      if (nearest?.id !== nearestStationRef.current?.id) {
        nearestStationRef.current = nearest;
        setNearestStation(nearest);
      }
      controller.highlightNearestStation(nearest?.id ?? null, elapsedSec);

      // 3. Smooth cinematic camera glide
      const zoom = zoomRef.current;
      const isDesktopSplit = container.clientWidth >= 768;
      if (p.isTitleScreen) {
        desiredCamPos.set(
          Math.sin(elapsedSec * 0.16) * 2.4,
          7.4,
          11.2 + Math.cos(elapsedSec * 0.12) * 0.6
        );
        desiredCamLook.set(0, 2.1, -2.0);
      } else if (p.cameraFocus === 'tower') {
        const framing = controller.getTowerCameraFraming();
        desiredCamPos.copy(framing.position).multiplyScalar(zoom);
        desiredCamPos.y += towerPanYRef.current;
        desiredCamLook.copy(framing.lookAt);
        desiredCamLook.y += towerPanYRef.current;
      } else if (p.cameraFocus === 'brew') {
        if (isDesktopSplit) {
          desiredCamPos.set(1.45, 3.45, 1.85);
          desiredCamLook.set(0.95, 1.35, -3.1);
        } else {
          desiredCamPos.set(-0.2, 3.45, 1.35);
          desiredCamLook.set(-0.5, 1.45, -3.3);
        }
      } else if (p.cameraFocus === 'breathe') {
        if (isDesktopSplit) {
          desiredCamPos.set(-2.4, 3.3, 8.1);
          desiredCamLook.set(-3.9, 1.3, 4.1);
        } else {
          desiredCamPos.set(-2.9, 3.4, 6.7);
          desiredCamLook.set(-5.8, 1.35, 4.1);
        }
      } else if (p.cameraFocus === 'build' || p.buildMode) {
        desiredCamPos.set(0, 11.0 * zoom, 11.4 * zoom);
        desiredCamLook.set(0, 1.1, -1.2);
      } else {
        // Default roam camera frames BOTH Outdoor Terrace & Boutique Hotel Facade (Floors 1-2)
        const px = playerRef.current.x;
        const pz = playerRef.current.z;
        desiredCamPos.set(px * 0.65, 8.2 * zoom, pz * 0.62 + 10.6 * zoom);
        desiredCamLook.set(px * 0.78, 1.65, pz * 0.65 - 1.35);
      }

      const camAlpha = 1 - Math.exp(-5.5 * dt);
      camPos.lerp(desiredCamPos, camAlpha);
      camLook.lerp(desiredCamLook, camAlpha);
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      // 4. Advance courtyard & hotel animations & render
      controller.update(dt, elapsedSec);
      renderer.render(controller.scene, camera);

      // 5. Project 3D overlays (Station badge, Café guest bubbles, Hotel room badges & popups)
      const viewW = container.clientWidth;
      const viewH = container.clientHeight;

      const stationEl = stationBadgeElRef.current;
      if (stationEl) {
        if (
          nearest &&
          !p.isPaused &&
          !p.isTitleScreen &&
          !p.isBedtimeLocked &&
          !p.buildMode &&
          p.cameraFocus === 'roam'
        ) {
          projVec.set(
            nearest.badgeAnchor.x,
            nearest.badgeAnchor.y,
            nearest.badgeAnchor.z
          );
          projVec.project(camera);
          if (projVec.z < 1) {
            const sx = (projVec.x * 0.5 + 0.5) * viewW;
            const sy = (-projVec.y * 0.5 + 0.5) * viewH;
            stationEl.style.opacity = '1';
            stationEl.style.pointerEvents = 'auto';
            stationEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
          } else {
            stationEl.style.opacity = '0';
            stationEl.style.pointerEvents = 'none';
          }
        } else {
          stationEl.style.opacity = '0';
          stationEl.style.pointerEvents = 'none';
        }
      }

      const showCafeBubbles =
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        !p.buildMode &&
        !p.isPaused &&
        p.cameraFocus !== 'tower';
      const guestAnchors = controller.getVisitorBubbleAnchors();
      const guestAnchorById = new Map(
        guestAnchors.map((a) => [a.orderId, a.worldPos])
      );

      for (const [orderId, el] of bubbleElMapRef.current.entries()) {
        const worldPos = guestAnchorById.get(orderId);
        if (!showCafeBubbles || !worldPos) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        projVec.copy(worldPos).project(camera);
        if (projVec.z >= 1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * viewW;
        const sy = (-projVec.y * 0.5 + 0.5) * viewH;
        const onScreen =
          sx > -40 && sx < viewW + 40 && sy > 20 && sy < viewH + 20;
        el.style.opacity = onScreen ? '1' : '0';
        el.style.pointerEvents = onScreen ? 'auto' : 'none';
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
      }

      // Project 3D Hotel room badges ONLY when cameraFocus === 'tower' (zero overlap in roam/lobby mode!)
      const showHotelBadges =
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        !p.buildMode &&
        !p.isPaused &&
        p.cameraFocus === 'tower';
      const roomAnchors = controller.getHotelRoomAnchors();
      const roomAnchorById = new Map(
        roomAnchors.map((a) => [a.roomId, a])
      );

      for (const [roomId, el] of hotelBadgeElMapRef.current.entries()) {
        const anchor = roomAnchorById.get(roomId);
        if (!showHotelBadges || !anchor) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        projVec.copy(anchor.worldPos).project(camera);
        if (projVec.z >= 1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * viewW;
        const sy = (-projVec.y * 0.5 + 0.5) * viewH;
        const onScreen =
          sx > -30 && sx < viewW + 30 && sy > 20 && sy < viewH + 20;
        el.style.opacity = onScreen ? '1' : '0';
        el.style.pointerEvents = onScreen ? 'auto' : 'none';
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
      }

      for (const el of hotelPopupElMapRef.current.values()) {
        const roomId = el.dataset.roomId;
        const anchor = roomId ? roomAnchorById.get(roomId) : undefined;
        if (!showHotelBadges || !anchor) {
          el.style.opacity = '0';
          continue;
        }
        projVec
          .set(anchor.worldPos.x, anchor.worldPos.y + 0.55, anchor.worldPos.z)
          .project(camera);
        if (projVec.z >= 1) {
          el.style.opacity = '0';
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * viewW;
        const sy = (-projVec.y * 0.5 + 0.5) * viewH;
        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('touchmove', onTouchMovePinch);
      domEl.removeEventListener('touchend', onTouchEndPinch);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);

      controller.dispose();
      controllerRef.current = null;
      cameraRef.current = null;

      renderer.dispose();
      if (domEl.parentNode === host) {
        host.removeChild(domEl);
      }
    };
  }, [startWalkToGuest]);

  if (webglError) {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#DCEEC8] to-[#B7D49A] p-6 text-center text-[#241C18]">
        <div className="max-w-md rounded-3xl border-[2.5px] border-[#241C18] bg-[#FBF6EC] p-6 shadow-[0_6px_0_#241C18]">
          <p className="text-2xl">🦉☕</p>
          <h2 className="mt-2 text-lg font-black">
            Steepy Courtyard (2D Fallback)
          </h2>
          <p className="mt-1 text-xs font-medium text-[#5A4A42]">
            WebGL 3D view is unavailable on this browser ({webglError}). You can
            still visit every cozy station below!
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {COURTYARD_STATIONS.map((station) => (
              <button
                key={station.id}
                type="button"
                onClick={() => onInteractStation(station.id)}
                className="ac-pill-btn cursor-pointer bg-[#F5BA4B] px-3 py-1.5 text-xs font-extrabold text-[#3B261C]"
              >
                {getStationDisplayLabel(station)}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden select-none"
    >
      {/* Full-Viewport Three.js Canvas Host */}
      <div
        ref={canvasHostRef}
        className={`h-full w-full ${buildMode ? 'cursor-crosshair' : 'cursor-pointer'}`}
      />

      {/* Projected In-World 3D Overlays */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {/* Seated Café Guest Speech Bubbles (both seated_unordered & seated_ordered) */}
        {seatedGuests.map((guest) => {
          const recipe = getRecipeById(guest.recipeId);
          const shortName = guest.visitorName.split(' ')[0];
          const isUnordered = guest.phase === 'seated_unordered';
          const isDeliveryTarget = carryingCup?.guestId === guest.id;
          const remainingRatio =
            guest.maxSec > 0
              ? clamp(1 - guest.elapsedSec / guest.maxSec, 0, 1)
              : 1;
          const isReviewMode = cafeFlow.mode === 'review';
          const barColor =
            remainingRatio > 0.5
              ? '#6A9C78'
              : remainingRatio > 0.2
                ? '#F2B84B'
                : '#D96B52';
          const isLowPatience =
            !isUnordered && isReviewMode && remainingRatio <= 0.2;

          return (
            <button
              key={guest.id}
              type="button"
              ref={(el) => {
                if (el) {
                  bubbleElMapRef.current.set(guest.id, el);
                } else {
                  bubbleElMapRef.current.delete(guest.id);
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                startWalkToGuest(guest.id);
              }}
              style={{ opacity: 0, willChange: 'transform, opacity' }}
              className={`ac-card absolute top-0 left-0 flex cursor-pointer flex-col gap-1 overflow-visible px-2.5 py-1.5 text-left text-[#3B261C] ${
                isDeliveryTarget
                  ? 'animate-bounce bg-[#FFF3C4] ring-2 ring-[#F6C453]'
                  : isUnordered
                    ? 'animate-float bg-[#FFF8DC] hover:bg-[#FEF0B8]'
                    : 'bg-[#FFFDF7] hover:bg-[#FEF6DE]'
              } ${isLowPatience ? 'animate-patience-pulse' : ''}`}
            >
              {isUnordered ? (
                <div className="flex items-center gap-1.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#3B261C] bg-[#F6C453] font-display text-sm font-black text-[#3B261C]">
                    ?
                  </span>
                  <div className="flex flex-col leading-tight">
                    <span className="font-display text-[10px] font-bold tracking-wide text-[#7A5944] uppercase">
                      {shortName}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#3B261C]">
                      Take Order!
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1.5">
                    <DrinkCupSvg
                      base={recipe?.base ?? 'chamomile'}
                      size={22}
                      className="shrink-0"
                    />
                    <div className="flex flex-col leading-tight">
                      <span className="font-display text-[10px] font-bold tracking-wide text-[#7A5944] uppercase">
                        {shortName}
                      </span>
                      <span className="max-w-[120px] truncate text-[11px] font-extrabold text-[#3B261C]">
                        {isDeliveryTarget
                          ? 'Deliver! ☕'
                          : recipe?.name ?? 'Warm Tea'}
                      </span>
                    </div>
                  </div>

                  {isReviewMode && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE0CE]">
                      <div
                        className="h-full rounded-full transition-[width,background-color] duration-200"
                        style={{
                          width: `${Math.round(remainingRatio * 100)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  )}
                </>
              )}

              {/* Little cream speech tail */}
              <span
                aria-hidden="true"
                className={`absolute -bottom-[6px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-[#3B261C] ${
                  isDeliveryTarget
                    ? 'bg-[#FFF3C4]'
                    : isUnordered
                      ? 'bg-[#FFF8DC]'
                      : 'bg-[#FFFDF7]'
                }`}
              />
            </button>
          );
        })}

        {/* Projected 3D Steepy Hotel Room Badges (shown ONLY in 'tower' mode) */}
        {hotel.rooms.map((room) => {
          const action: 'quiz' | 'fluff' | 'select' = room.quizBellActive
            ? 'quiz'
            : room.needsFluff
              ? 'fluff'
              : 'select';
          const isBuilt = room.type !== null;

          return (
            <button
              key={room.id}
              type="button"
              ref={(el) => {
                if (el) {
                  hotelBadgeElMapRef.current.set(room.id, el);
                } else {
                  hotelBadgeElMapRef.current.delete(room.id);
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                onClickHotelRoom?.(room.id, action);
              }}
              style={{ opacity: 0, willChange: 'transform, opacity' }}
              className={`ac-pill-btn absolute top-0 left-0 flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-extrabold text-[#3B261C] ${
                room.quizBellActive
                  ? 'animate-bounce bg-[#F6C453]'
                  : room.needsFluff
                    ? 'bg-[#FFF3C4]'
                    : isBuilt
                      ? 'bg-[#FFFBF0]/88 hover:bg-[#FEF3D4]'
                      : 'bg-[#FFFBF0]/90 hover:bg-[#FEF3D4]'
              }`}
            >
              {room.quizBellActive ? (
                <>
                  <span className="font-display text-sm font-black">?</span>
                  <span className="whitespace-nowrap">Quiz Bell</span>
                </>
              ) : room.needsFluff ? (
                <span className="whitespace-nowrap">✨ Fluff +4</span>
              ) : isBuilt ? (
                <span className="whitespace-nowrap">Lv.{room.level ?? 1} · Inspect</span>
              ) : (
                <span className="whitespace-nowrap">+ Build</span>
              )}
            </button>
          );
        })}

        {/* Floating Green Bean Popups from Hotel Checkouts / Fluffs */}
        {hotel.floatingPopups.map((popup) => (
          <div
            key={popup.id}
            data-room-id={popup.roomId}
            ref={(el) => {
              if (el) {
                hotelPopupElMapRef.current.set(popup.id, el);
              } else {
                hotelPopupElMapRef.current.delete(popup.id);
              }
            }}
            style={{ opacity: 0, willChange: 'transform, opacity' }}
            className="floating-bean-pop pointer-events-none absolute top-0 left-0 rounded-full border-2 border-[#3B261C] bg-[#6FB07B] px-2.5 py-0.5 font-display text-xs font-black whitespace-nowrap text-[#FFFBF0] shadow-[0_2px_0_#3B261C]"
          >
            +{popup.amount} Beans
          </div>
        ))}

        {/* Projected Floating [E] Station Prompt Badge */}
        <button
          ref={stationBadgeElRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (nearestStation) {
              onInteractStation(nearestStation.id);
            }
          }}
          style={{ opacity: 0, willChange: 'transform, opacity' }}
          className="ac-pill-btn absolute top-0 left-0 flex cursor-pointer items-center gap-1.5 bg-[#FFFDF7] px-3 py-1.5 text-[#3B261C] hover:bg-[#FEF6DE]"
        >
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#3B261C] font-mono text-[11px] font-black text-[#FFFDF7]"
            style={{
              backgroundColor: nearestStation?.accentHex ?? '#C86A4B',
            }}
          >
            E
          </span>
          <span className="font-display whitespace-nowrap text-xs font-bold">
            {getStationDisplayLabel(nearestStation)}
          </span>
        </button>
      </div>

      {/* Coarse-Pointer / Mobile Virtual Thumbstick + Action Button */}
      <TouchControlsOverlay
        disabled={
          isPaused ||
          isTitleScreen ||
          isBedtimeLocked ||
          buildMode ||
          cameraFocus !== 'roam'
        }
        nearestStation={nearestStation}
        onMove={handleTouchMove}
        onInteract={onInteractStation}
      />
    </div>
  );
}
