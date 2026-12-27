import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  degToGridRotation,
  getDecorRotationDeg,
  normalizeRotationDeg,
  snapRotationDeg45,
} from '../../lib/decorCatalog';
import {
  HOTEL_ROOM_CATALOG,
  getElevatorShaftCost,
  getWingExpansionCost,
} from '../../lib/hotelEngine';
import { pickInteractTarget, type InteractTarget } from '../../lib/interactTargets';
import { getRecipeById } from '../../lib/recipes';
import {
  CourtyardSceneController,
  HOTEL_FLOOR_HEIGHT,
} from '../../lib/three/courtyardScene';
import {
  resolveIndicatorState,
  type IndicatorState,
} from '../../lib/three/guestIndicators';
import {
  INITIAL_PLAYER_STATE,
  computeGardenBloomStage,
  findNearestStation,
  getCafePlotSpec,
  getCheckInDeskLayout,
  getDynamicCourtyardBounds,
  getDynamicCourtyardObstacles,
  getDynamicCourtyardStations,
  getDynamicGuestApproachSpots,
  getDynamicGuestSeatPositions,
  stepPlayerMovement,
  stepWalkTowardTarget,
  type CourtyardStation,
  type PlayerWorldState,
  type StationId,
} from '../../lib/world25d';
import {
  getActiveHealthDaysCount,
  useSteepStore,
} from '../../store/useSteepStore';
import { computeDailyHealthPulse } from '../../lib/clinicalEngine';
import type { BuildableHotelRoomType } from '../../types/hotel';
import type { HeldItem, KitchenState } from '../../types/kitchen';
import type {
  ActiveGuestOrder,
  AnchorSlotId,
  BuildRotationMode,
  CameraFocusMode,
  DecorItemId,
  GridRotation,
} from '../../types/wellness';
import type { CarryingCupState } from '../../types/quiz';
import { TouchControlsOverlay } from './TouchControlsOverlay';

export interface Steep3DWorldProps {
  isTitleScreen: boolean;
  isPaused: boolean;
  isBedtimeLocked?: boolean;
  isShiftTimerPaused?: boolean;
  cameraFocus: CameraFocusMode;
  buildMode: boolean;
  selectedBuildDecorId: DecorItemId | null;
  buildRotation?: GridRotation;
  buildRotationDeg?: number;
  buildRotationMode?: BuildRotationMode;
  onChangeBuildRotationDeg?: (deg: number) => void;
  teleportToCounterTick?: number;
  walkToGuestTick?: { guestId: string; tick: number } | null;
  walkToStationTick?: { stationId: StationId; tick: number } | null;
  onSelectAnchorSlot?: (anchorId: AnchorSlotId) => void;
  onPlaceGridDecor?: (
    decorId: DecorItemId,
    col: number,
    row: number,
    rotation: GridRotation,
    rotationDeg?: number
  ) => void;
  onRemoveGridDecor?: (id: string) => void;
  onInteractStation: (station: StationId) => void;
  onInteractGuest?: (guestId: string) => void;
  onInteractHotelDesk?: () => void;
  onSelectOrder?: (orderId: string) => void;
  onClickSeatedGuest?: (guestId: string) => void;
  onClickHotelRoom?: (
    roomId: string,
    action: 'quiz' | 'fluff' | 'repair' | 'select'
  ) => void;
  onClickOwl: () => void;
  cafePlotTier?: number;
  // Stage 2 Overcooked! + Theme Hotel Tycoon Props
  towerZoomPreset?: 0.5 | 1 | 1.5;
  hotelToolMode?: 'select' | 'build' | 'demolish';
  selectedBuildRoomType?: BuildableHotelRoomType | null;
  onNearestKitchenStationChange?: (station: StationId | null) => void;
  onExpandWing?: () => void;
  onExpandShaft?: () => void;
  onBuildHotelRoomAtSlot?: (roomId: string, type: BuildableHotelRoomType) => void;
  onDemolishHotelRoom?: (roomId: string) => void;
  onInteractKitchenStation?: (stationId: StationId) => void;
}

interface WalkTarget {
  x: number;
  z: number;
  arrivalRadius: number;
  onArrive?: () => void;
}

const MIN_ZOOM = 0.42;
const MAX_ZOOM = 1.85;
const SIM_TICK_INTERVAL_SEC = 0.25;

const STATION_INTERACT_LABELS: Record<StationId, string> = {
  brew_counter: 'Brew',
  check_in_desk: 'Desk',
  breathing_lantern: 'Breathe',
  journal_table: 'Notes',
  cat_cart_shop: 'Decor',
  herb_garden: 'Tend',
  apothecary_station: 'Vitals & Meds',
  pantry: 'Pantry',
  kettle_0: 'Kettle 1',
  kettle_1: 'Kettle 2',
  kettle_2: 'Kettle 3',
  kettle_3: 'Kettle 4',
  kettle_4: 'Kettle 5',
  garnish_counter: 'Garnish',
  dish_sink: 'Sink',
  trash_bin: 'Trash',
};

const KITCHEN_STATION_IDS = new Set<StationId>([
  'pantry',
  'kettle_0',
  'kettle_1',
  'kettle_2',
  'kettle_3',
  'kettle_4',
  'garnish_counter',
  'dish_sink',
  'trash_bin',
]);

function getDynamicKitchenStations(
  slotsPerFloor: number,
  plotTier: number
): CourtyardStation[] {
  return getDynamicCourtyardStations(slotsPerFloor, plotTier).filter((s) =>
    KITCHEN_STATION_IDS.has(s.id)
  );
}

const TOWER_ZOOM_MULT: Record<0.5 | 1 | 1.5, number> = {
  0.5: 1.45,
  1: 1.0,
  1.5: 0.72,
};

const ROOM_META_BY_TYPE = new Map(
  HOTEL_ROOM_CATALOG.map((item) => [item.type, item])
);

interface DynamicStoreKitchenSlice {
  kitchen?: KitchenState;
  stepKitchen?: (deltaSec: number, paused: boolean) => void;
  busDirtyTable?: (tableIndex: 0 | 1 | 2) => unknown;
}

function syncGuestIndicators(
  controller: CourtyardSceneController,
  guests: readonly ActiveGuestOrder[],
  mode: string,
  carryingCup: CarryingCupState | null,
  activeInteractGuestId: string | null = null,
  heldItem: HeldItem = null
): void {
  const isReviewMode = mode === 'review';
  for (const guest of guests) {
    let baseState: IndicatorState | null = null;
    let interactLabel: string | null = null;
    if (guest.phase === 'seated_unordered') {
      baseState = { kind: 'order' };
      if (activeInteractGuestId === guest.id) {
        interactLabel = 'Take Order';
      }
    } else if (guest.phase === 'seated_ordered') {
      if (heldItem?.kind === 'cup' || carryingCup?.guestId === guest.id) {
        baseState = { kind: 'deliver' };
        if (activeInteractGuestId === guest.id) {
          interactLabel = 'Serve!';
        }
      } else {
        const recipe = getRecipeById(guest.recipeId);
        const ratio = isReviewMode
          ? guest.maxSec > 0
            ? clamp(1 - guest.elapsedSec / guest.maxSec, 0, 1)
            : 1
          : null;
        baseState = {
          kind: 'drink',
          base: recipe?.base ?? 'chamomile',
          ratio,
        };
        if (activeInteractGuestId === guest.id) {
          interactLabel = 'Order Info';
        }
      }
    }
    const resolved = resolveIndicatorState(baseState, interactLabel);
    controller.setGuestIndicator(guest.id, resolved);
  }
}

const STATION_DISPLAY_LABELS: Partial<Record<StationId, string>> = {
  check_in_desk: 'Schedule Desk',
  journal_table: 'Notes Table',
  apothecary_station: 'Vitals & Meds',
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
  buildRotation = 0,
  buildRotationDeg,
  buildRotationMode = 'snap45',
  onChangeBuildRotationDeg,
  teleportToCounterTick,
  walkToGuestTick,
  walkToStationTick,
  onSelectAnchorSlot,
  onPlaceGridDecor,
  onRemoveGridDecor,
  onInteractStation,
  onInteractGuest,
  onInteractHotelDesk,
  onSelectOrder,
  onClickSeatedGuest,
  onClickHotelRoom,
  onClickOwl,
  cafePlotTier: cafePlotTierProp,
  towerZoomPreset = 1,
  hotelToolMode = 'select',
  selectedBuildRoomType = null,
  onNearestKitchenStationChange,
  onExpandWing,
  onExpandShaft,
  onBuildHotelRoomAtSlot,
  onDemolishHotelRoom,
  onInteractKitchenStation,
}: Steep3DWorldProps) {
  const dayCycleMode = useSteepStore((s) => s.dayCycleMode);
  const setCycleHour = useSteepStore((s) => s.setCycleHour);
  const placedDecor = useSteepStore((s) => s.placedDecor);
  const placedGridDecor = useSteepStore((s) => s.placedGridDecor);
  const cafeFlow = useSteepStore((s) => s.cafeFlow);
  const tickCafeShift = useSteepStore((s) => s.tickCafeShift);
  const hotel = useSteepStore((s) => s.hotel);
  const storeCafePlotTier = useSteepStore((s) => s.cafePlotTier);
  const resolvedCafePlotTier = cafePlotTierProp ?? storeCafePlotTier;
  const carryingCup = useSteepStore((s) => s.carryingCup);
  const kitchenHeld = useSteepStore(
    (s) => (s as unknown as DynamicStoreKitchenSlice).kitchen?.held ?? null
  );
  const tickHotelSimulation = useSteepStore((s) => s.tickHotelSimulation);
  const checkIns = useSteepStore((s) => s.checkIns);
  const clinicalVitals = useSteepStore((s) => s.clinicalVitals);
  const medicationLogs = useSteepStore((s) => s.medicationLogs);
  const sleepCheckIns = useSteepStore((s) => s.sleepCheckIns);
  const cycleCheckIns = useSteepStore((s) => s.cycleCheckIns);
  const enabledHealthTrackers = useSteepStore((s) => s.enabledHealthTrackers);
  const activeCareAlert = useSteepStore((s) => s.activeCareAlert);

  const gardenBloomStage = useMemo(
    () =>
      computeGardenBloomStage(
        getActiveHealthDaysCount(
          checkIns,
          clinicalVitals,
          medicationLogs,
          cycleCheckIns
        )
      ),
    [checkIns, clinicalVitals, medicationLogs, cycleCheckIns]
  );

  const dailyHealthPulse = useMemo(
    () =>
      computeDailyHealthPulse({
        vitals: clinicalVitals,
        medicationLogs,
        sleepCheckIns,
        cycleCheckIns,
        enabledTrackers: enabledHealthTrackers,
        activeCareAlert,
      }),
    [
      clinicalVitals,
      medicationLogs,
      sleepCheckIns,
      cycleCheckIns,
      enabledHealthTrackers,
      activeCareAlert,
    ]
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<CourtyardSceneController | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [nearestStation, setNearestStation] = useState<CourtyardStation | null>(
    null
  );

  const resolvedBuildRotationDeg = getDecorRotationDeg(
    buildRotation,
    buildRotationDeg
  );
  const liveBuildRotationDegRef = useRef<number>(resolvedBuildRotationDeg);
  const rHoldRef = useRef({
    held: false,
    shift: false,
    elapsed: 0,
    lastReportedInt: Math.round(resolvedBuildRotationDeg) % 360,
  });

  // Refs synced with latest React props for the RAF loop (zero stale closures)
  const propsRef = useRef({
    isTitleScreen,
    isPaused,
    isBedtimeLocked,
    isShiftTimerPaused,
    cameraFocus,
    buildMode,
    selectedBuildDecorId,
    buildRotation,
    buildRotationDeg: resolvedBuildRotationDeg,
    buildRotationMode,
    onChangeBuildRotationDeg,
    placedGridDecor,
    tickCafeShift,
    tickHotelSimulation,
    onSelectAnchorSlot,
    onPlaceGridDecor,
    onRemoveGridDecor,
    onInteractStation,
    onInteractGuest,
    onInteractHotelDesk,
    onSelectOrder,
    onClickSeatedGuest,
    onClickHotelRoom,
    onClickOwl,
    cafePlotTier: resolvedCafePlotTier,
    towerZoomPreset,
    hotelToolMode,
    selectedBuildRoomType,
    onNearestKitchenStationChange,
    onExpandWing,
    onExpandShaft,
    onBuildHotelRoomAtSlot,
    onDemolishHotelRoom,
    onInteractKitchenStation,
  });
  propsRef.current = {
    isTitleScreen,
    isPaused,
    isBedtimeLocked,
    isShiftTimerPaused,
    cameraFocus,
    buildMode,
    selectedBuildDecorId,
    buildRotation,
    buildRotationDeg: resolvedBuildRotationDeg,
    buildRotationMode,
    onChangeBuildRotationDeg,
    placedGridDecor,
    tickCafeShift,
    tickHotelSimulation,
    onSelectAnchorSlot,
    onPlaceGridDecor,
    onRemoveGridDecor,
    onInteractStation,
    onInteractGuest,
    onInteractHotelDesk,
    onSelectOrder,
    onClickSeatedGuest,
    onClickHotelRoom,
    onClickOwl,
    cafePlotTier: resolvedCafePlotTier,
    towerZoomPreset,
    hotelToolMode,
    selectedBuildRoomType,
    onNearestKitchenStationChange,
    onExpandWing,
    onExpandShaft,
    onBuildHotelRoomAtSlot,
    onDemolishHotelRoom,
    onInteractKitchenStation,
  };

  // Simulation refs
  const playerRef = useRef<PlayerWorldState>({ ...INITIAL_PLAYER_STATE });
  const walkTargetRef = useRef<WalkTarget | null>(null);
  const nearestStationRef = useRef<CourtyardStation | null>(null);
  const nearestKitchenStationRef = useRef<StationId | null>(null);
  const interactTargetRef = useRef<InteractTarget | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const touchInputRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const zoomRef = useRef<number>(1.0);
  const towerPanYRef = useRef<number>(0);
  const pinchDistRef = useRef<number | null>(null);

  // DOM refs for 60fps projected overlays without React re-renders
  const stationBadgeElRef = useRef<HTMLButtonElement | null>(null);
  const expandWingBtnRef = useRef<HTMLButtonElement | null>(null);
  const expandShaftBtnRef = useRef<HTMLButtonElement | null>(null);
  const hotelBadgeElMapRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const hotelPopupElMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const dispatchStationInteract = useCallback((stationId: StationId) => {
    const p = propsRef.current;
    if (KITCHEN_STATION_IDS.has(stationId) && p.onInteractKitchenStation) {
      p.onInteractKitchenStation(stationId);
    } else {
      p.onInteractStation(stationId);
    }
  }, []);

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
      const storeState = useSteepStore.getState();
      const guest = storeState.cafeFlow.guests.find((g) => g.id === guestId);
      if (
        !guest ||
        (guest.phase !== 'seated_unordered' && guest.phase !== 'seated_ordered')
      ) {
        return;
      }
      const plotTier = propsRef.current.cafePlotTier ?? storeState.cafePlotTier;
      const approachSpots = getDynamicGuestApproachSpots(
        plotTier,
        storeState.hotel.slotsPerFloor
      );
      const spot = approachSpots[guest.tableIndex] ?? { x: 0, z: 1.5 };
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
    controllerRef.current?.setDayCycleMode(dayCycleMode);
  }, [dayCycleMode]);

  useEffect(() => {
    controllerRef.current?.setGardenBloomStage(gardenBloomStage);
  }, [gardenBloomStage]);

  useEffect(() => {
    controllerRef.current?.setApothecaryAlertState(
      !dailyHealthPulse.hasLoggedToday,
      Boolean(activeCareAlert)
    );
  }, [dailyHealthPulse.hasLoggedToday, activeCareAlert]);

  useEffect(() => {
    void controllerRef.current?.syncPlacedDecor(placedDecor);
  }, [placedDecor]);

  useEffect(() => {
    void controllerRef.current?.syncPlacedGridDecor(placedGridDecor);
  }, [placedGridDecor]);

  useLayoutEffect(() => {
    const normalizedProp = Math.round(resolvedBuildRotationDeg) % 360;
    const normalizedLive = Math.round(liveBuildRotationDegRef.current) % 360;
    if (rHoldRef.current.held && normalizedProp === normalizedLive) {
      return;
    }
    liveBuildRotationDegRef.current = resolvedBuildRotationDeg;
    controllerRef.current?.setBuildRotationDeg(resolvedBuildRotationDeg);
  }, [resolvedBuildRotationDeg]);

  useEffect(() => {
    const liveDeg = liveBuildRotationDegRef.current;
    controllerRef.current?.updateBuildMode(
      buildMode,
      selectedBuildDecorId,
      placedDecor,
      degToGridRotation(liveDeg),
      placedGridDecor,
      liveDeg
    );
  }, [buildMode, selectedBuildDecorId, placedDecor, placedGridDecor]);

  useEffect(() => {
    void controllerRef.current?.syncActiveGuests(cafeFlow.guests);
  }, [cafeFlow.guests]);

  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    const activeGuestId =
      interactTargetRef.current?.kind === 'guest'
        ? interactTargetRef.current.id
        : null;
    syncGuestIndicators(
      controller,
      cafeFlow.guests,
      cafeFlow.mode,
      carryingCup,
      activeGuestId,
      kitchenHeld
    );
    const hasOrderedGuest = cafeFlow.guests.some(
      (g) => g.phase === 'seated_ordered'
    );
    controller.setBrewStationBeacon(hasOrderedGuest);
    controller.setActiveShiftMode(cafeFlow.mode !== 'idle');
  }, [cafeFlow.guests, cafeFlow.mode, carryingCup, kitchenHeld]);

  useEffect(() => {
    controllerRef.current?.setTowerOverlayVisible(cameraFocus === 'tower');
  }, [cameraFocus]);

  useEffect(() => {
    controllerRef.current?.syncHotelState(hotel);
  }, [hotel]);

  useEffect(() => {
    controllerRef.current?.syncCafePlot(resolvedCafePlotTier, hotel.slotsPerFloor);
  }, [resolvedCafePlotTier, hotel.slotsPerFloor]);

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

  // External walk-to-station trigger (e.g. clicking KitchenHudOverlay station chips or recipe reminders)
  useEffect(() => {
    if (!walkToStationTick || walkToStationTick.tick <= 0) return;
    const snap = useSteepStore.getState();
    const dynStations = getDynamicCourtyardStations(
      snap.hotel.slotsPerFloor,
      propsRef.current.cafePlotTier ?? snap.cafePlotTier
    );
    const station = dynStations.find(
      (s) => s.id === walkToStationTick.stationId
    );
    if (!station) return;
    if (propsRef.current.cameraFocus !== 'roam') {
      dispatchStationInteract(station.id);
      return;
    }
    const dist = Math.hypot(
      station.x - playerRef.current.x,
      station.z - playerRef.current.z
    );
    if (dist <= station.radius) {
      walkTargetRef.current = null;
      dispatchStationInteract(station.id);
    } else {
      walkTargetRef.current = {
        x: station.x,
        z: station.z,
        arrivalRadius: Math.min(0.85, station.radius * 0.55),
        onArrive: () => dispatchStationInteract(station.id),
      };
    }
  }, [walkToStationTick, dispatchStationInteract]);

  // Keyboard controls (WASD / Arrows + E, plus smooth hold-[R] rotation in Free Build Mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const p = propsRef.current;
      const key = e.key.toLowerCase();

      if (
        p.buildMode &&
        p.buildRotationMode === 'free' &&
        !p.isPaused &&
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isTypingElement(e.target) &&
        !isTypingElement(document.activeElement)
      ) {
        if (key === 'r') {
          if (!rHoldRef.current.held) {
            rHoldRef.current = {
              held: true,
              shift: e.shiftKey,
              elapsed: 0,
              lastReportedInt:
                Math.round(liveBuildRotationDegRef.current) % 360,
            };
          } else {
            rHoldRef.current.shift = e.shiftKey;
          }
        } else if (e.key === 'Shift') {
          rHoldRef.current.shift = true;
        }
      }

      if (p.isPaused || p.isTitleScreen || p.isBedtimeLocked || p.buildMode) return;
      if (isTypingElement(e.target) || isTypingElement(document.activeElement)) {
        return;
      }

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
        const target = interactTargetRef.current;
        if (target) {
          e.preventDefault();
          walkTargetRef.current = null;
          if (target.kind === 'guest') {
            if (p.onInteractGuest) {
              p.onInteractGuest(target.id);
            } else {
              invokeSeatedGuestHandler(target.id);
            }
          } else if (target.kind === 'station') {
            dispatchStationInteract(target.id as StationId);
          } else if (target.kind === 'hotel_desk') {
            p.onInteractHotelDesk?.();
          } else if (target.kind === 'hotel_room') {
            p.onClickHotelRoom?.(target.id, 'fluff');
          }
        } else {
          const nearest = nearestStationRef.current;
          if (nearest) {
            e.preventDefault();
            walkTargetRef.current = null;
            dispatchStationInteract(nearest.id);
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keysPressedRef.current.delete(key);
      if (key === 'r') {
        rHoldRef.current.held = false;
        rHoldRef.current.elapsed = 0;
      } else if (e.key === 'Shift') {
        rHoldRef.current.shift = false;
      }
    };

    const onBlur = () => {
      keysPressedRef.current.clear();
      rHoldRef.current.held = false;
      rHoldRef.current.shift = false;
      rHoldRef.current.elapsed = 0;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [invokeSeatedGuestHandler]);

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

  // Clear Tower build ghost preview when exiting build tool or tower view
  useEffect(() => {
    const showPlacement =
      cameraFocus === 'tower' &&
      hotelToolMode === 'build' &&
      Boolean(selectedBuildRoomType);
    controllerRef.current?.setHotelPlacementHighlight(showPlacement);
    if (!showPlacement) {
      controllerRef.current?.setHotelBuildHover(null, false, null);
    }
  }, [cameraFocus, hotelToolMode, selectedBuildRoomType, hotel.rooms, hotel.unlockedFloors]);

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

  // Reset hold-[R] rotation state when exiting build mode or leaving Free mode
  useEffect(() => {
    if (
      !buildMode ||
      buildRotationMode !== 'free' ||
      isPaused ||
      isTitleScreen ||
      isBedtimeLocked
    ) {
      rHoldRef.current.held = false;
      rHoldRef.current.shift = false;
      rHoldRef.current.elapsed = 0;
    }
  }, [buildMode, buildRotationMode, isPaused, isTitleScreen, isBedtimeLocked]);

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

    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    renderer.setPixelRatio(dpr);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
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
    controller.setDayCycleMode(snap.dayCycleMode);
    controller.setOnCycleHourChange(setCycleHour);
    controller.setGardenBloomStage(
      computeGardenBloomStage(
        getActiveHealthDaysCount(
          snap.checkIns,
          snap.clinicalVitals,
          snap.medicationLogs,
          snap.cycleCheckIns
        )
      )
    );
    const initPulse = computeDailyHealthPulse({
      vitals: snap.clinicalVitals,
      medicationLogs: snap.medicationLogs,
      sleepCheckIns: snap.sleepCheckIns,
      cycleCheckIns: snap.cycleCheckIns,
      enabledTrackers: snap.enabledHealthTrackers,
      activeCareAlert: snap.activeCareAlert,
    });
    controller.setApothecaryAlertState(
      !initPulse.hasLoggedToday,
      Boolean(snap.activeCareAlert)
    );
    void controller.syncPlacedDecor(snap.placedDecor);
    void controller.syncPlacedGridDecor(snap.placedGridDecor);
    const initialBuildDeg = liveBuildRotationDegRef.current;
    controller.updateBuildMode(
      propsRef.current.buildMode,
      propsRef.current.selectedBuildDecorId,
      snap.placedDecor,
      degToGridRotation(initialBuildDeg),
      snap.placedGridDecor,
      initialBuildDeg
    );
    void controller.syncActiveGuests(snap.cafeFlow.guests);
    syncGuestIndicators(
      controller,
      snap.cafeFlow.guests,
      snap.cafeFlow.mode,
      snap.carryingCup,
      null,
      (snap as unknown as DynamicStoreKitchenSlice).kitchen?.held ?? null
    );
    controller.setBrewStationBeacon(
      snap.cafeFlow.guests.some((g) => g.phase === 'seated_ordered')
    );
    controller.setActiveShiftMode(snap.cafeFlow.mode !== 'idle');
    controller.setTowerOverlayVisible(propsRef.current.cameraFocus === 'tower');
    controller.syncCafePlot(
      propsRef.current.cafePlotTier ?? snap.cafePlotTier,
      snap.hotel.slotsPerFloor
    );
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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // Safe scroll-wheel zoom (0.72..1.35), Shift+Scroll build rotation, or vertical pan in 'tower' mode
    const onWheel = (e: WheelEvent) => {
      const p = propsRef.current;
      if (p.isPaused || p.isTitleScreen) return;
      e.preventDefault();
      if (p.buildMode && e.shiftKey && !p.isBedtimeLocked) {
        const dir = e.deltaY > 0 ? 1 : -1;
        const live = liveBuildRotationDegRef.current;
        const nextDeg =
          p.buildRotationMode === 'free'
            ? normalizeRotationDeg(live + dir * 5)
            : snapRotationDeg45(live + dir * 45);
        liveBuildRotationDegRef.current = nextDeg;
        controller.setBuildRotationDeg(nextDeg);
        p.onChangeBuildRotationDeg?.(nextDeg);
        return;
      }
      if (p.cameraFocus === 'tower') {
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
      const p = propsRef.current;
      if (p.buildMode && !p.isTitleScreen && !p.isBedtimeLocked) {
        controller.updateGridHover(e.clientX, e.clientY, renderer.domElement, camera);
      }
      if (
        p.cameraFocus === 'tower' &&
        p.hotelToolMode === 'build' &&
        p.selectedBuildRoomType &&
        !p.isTitleScreen &&
        !p.isBedtimeLocked
      ) {
        const hoverHit = controller.raycastClick(
          e.clientX,
          e.clientY,
          renderer.domElement,
          camera
        );
        if (hoverHit?.type === 'hotel_room' && hoverHit.roomId) {
          const snapStore = useSteepStore.getState();
          const room = snapStore.hotel.rooms.find((r) => r.id === hoverHit.roomId);
          const meta = ROOM_META_BY_TYPE.get(p.selectedBuildRoomType);
          const canBuild = Boolean(
            room &&
              room.type === null &&
              room.floor >= 2 &&
              room.floor <= snapStore.hotel.unlockedFloors &&
              meta &&
              snapStore.beans >= meta.cost &&
              (meta.minStars ?? 1) <= (snapStore.hotel.certifiedStars ?? 1)
          );
          controller.setHotelBuildHover(room?.id ?? null, canBuild, p.selectedBuildRoomType);
        } else {
          controller.setHotelBuildHover(null, false, null);
        }
      }
      if (lastDragY === null) return;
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
    const onPointerLeave = () => {
      lastDragY = null;
      const p = propsRef.current;
      if (!(p.buildMode && p.selectedBuildDecorId)) {
        controller.clearGridHover();
      }
      controller.setHotelBuildHover(null, false, null);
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
        if (
          hit.type === 'grid_cell' &&
          hit.valid &&
          hit.col !== undefined &&
          hit.row !== undefined &&
          p.selectedBuildDecorId
        ) {
          const liveDeg = liveBuildRotationDegRef.current;
          p.onPlaceGridDecor?.(
            p.selectedBuildDecorId,
            hit.col,
            hit.row,
            degToGridRotation(liveDeg),
            liveDeg
          );
        } else if (hit.type === 'placed_grid_decor' && hit.gridDecorId) {
          p.onRemoveGridDecor?.(hit.gridDecorId);
        } else if (hit.type === 'anchor' && hit.anchorId) {
          p.onSelectAnchorSlot?.(hit.anchorId);
        } else if (hit.type === 'owl') {
          p.onClickOwl();
        } else if (hit.type === 'order' && hit.orderId) {
          startWalkToGuest(hit.orderId);
        } else if (hit.type === 'dirty_table' && hit.dirtyTableIndex !== undefined) {
          const tableIdx = hit.dirtyTableIndex as 0 | 1 | 2;
          const plotTier = propsRef.current.cafePlotTier ?? useSteepStore.getState().cafePlotTier;
          const approachSpots = getDynamicGuestApproachSpots(
            plotTier,
            useSteepStore.getState().hotel.slotsPerFloor
          );
          const spot = approachSpots[tableIdx] ?? { x: 0, z: 1.5 };
          const bus = () => {
            const st = useSteepStore.getState() as unknown as DynamicStoreKitchenSlice;
            st.busDirtyTable?.(tableIdx);
          };
          if (Math.hypot(spot.x - playerRef.current.x, spot.z - playerRef.current.z) <= 1.25) {
            walkTargetRef.current = null;
            bus();
          } else {
            walkTargetRef.current = {
              x: spot.x,
              z: spot.z,
              arrivalRadius: 0.75,
              onArrive: bus,
            };
          }
        } else if (hit.type === 'hotel_room' && hit.roomId) {
          const room = useSteepStore
            .getState()
            .hotel.rooms.find((r) => r.id === hit.roomId);
          if (room) {
            if (
              p.cameraFocus === 'tower' &&
              p.hotelToolMode === 'build' &&
              p.selectedBuildRoomType &&
              room.type === null
            ) {
              p.onBuildHotelRoomAtSlot?.(room.id, p.selectedBuildRoomType);
            } else if (
              p.cameraFocus === 'tower' &&
              p.hotelToolMode === 'demolish' &&
              room.type !== null &&
              room.floor >= 2
            ) {
              p.onDemolishHotelRoom?.(room.id);
            } else if (p.onClickHotelRoom) {
              const currentHotel = useSteepStore.getState().hotel;
              const elevMax =
                currentHotel.elevatorMaxFloor ?? currentHotel.unlockedFloors;
              const isBuilt = room.type !== null;
              const needsLift = isBuilt && room.floor > elevMax;
              const needsClean =
                isBuilt && (room.needsFluff || (room.messLevel ?? 0) >= 40);
              const needsRepair = isBuilt && (room.condition ?? 100) < 65;

              if (needsLift) {
                if (p.cameraFocus === 'tower') {
                  p.onClickHotelRoom(room.id, 'select');
                }
              } else if (isBuilt && room.quizBellActive) {
                p.onClickHotelRoom(room.id, 'quiz');
              } else if (needsClean) {
                p.onClickHotelRoom(room.id, 'fluff');
              } else if (needsRepair) {
                p.onClickHotelRoom(room.id, 'repair');
              } else if (p.cameraFocus === 'tower') {
                p.onClickHotelRoom(room.id, 'select');
              }
            }
          }
        } else if (hit.type === 'station' && hit.stationId) {
          const snapStore = useSteepStore.getState();
          const dynStations = getDynamicCourtyardStations(
            snapStore.hotel.slotsPerFloor,
            p.cafePlotTier ?? snapStore.cafePlotTier
          );
          const station = dynStations.find((s) => s.id === hit.stationId);
          if (!station || p.cameraFocus !== 'roam') {
            dispatchStationInteract(hit.stationId);
          } else {
            const dist = Math.hypot(
              station.x - playerRef.current.x,
              station.z - playerRef.current.z
            );
            if (dist <= station.radius) {
              walkTargetRef.current = null;
              dispatchStationInteract(station.id);
            } else {
              walkTargetRef.current = {
                x: station.x,
                z: station.z,
                arrivalRadius: Math.min(0.85, station.radius * 0.55),
                onArrive: () => dispatchStationInteract(station.id),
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
            const snapStore = useSteepStore.getState();
            const bounds = getDynamicCourtyardBounds(
              snapStore.hotel.slotsPerFloor,
              p.cafePlotTier ?? snapStore.cafePlotTier
            );
            const tx = clamp(groundHitPoint.x, bounds.minX, bounds.maxX);
            const tz = clamp(groundHitPoint.z, bounds.minZ, bounds.maxZ);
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
    domEl.addEventListener('pointerleave', onPointerLeave);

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
    let kitchenTickAccumSec = 0;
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

      // 0. Smooth 60fps hold-[R] rotation in Free Build Mode
      if (
        rHoldRef.current.held &&
        p.buildMode &&
        p.buildRotationMode === 'free' &&
        !p.isPaused &&
        !p.isTitleScreen &&
        !p.isBedtimeLocked
      ) {
        rHoldRef.current.elapsed += dt;
        if (rHoldRef.current.elapsed > 0.16) {
          const dir = rHoldRef.current.shift ? -1 : 1;
          const nextDeg = normalizeRotationDeg(
            liveBuildRotationDegRef.current + dir * 120 * dt
          );
          liveBuildRotationDegRef.current = nextDeg;
          controller.setBuildRotationDeg(nextDeg);
          const roundedInt = Math.round(nextDeg) % 360;
          if (roundedInt !== rHoldRef.current.lastReportedInt) {
            rHoldRef.current.lastReportedInt = roundedInt;
            p.onChangeBuildRotationDeg?.(roundedInt);
          }
        }
      }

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

      // 0a2. Advance Overcooked! kitchen simulation (kettles, sink rinse, dirty table auto-clear)
      const storeWithKitchen = useSteepStore.getState() as unknown as DynamicStoreKitchenSlice;
      if (storeWithKitchen.stepKitchen && !p.isTitleScreen && !p.isBedtimeLocked) {
        kitchenTickAccumSec += dt;
        if (kitchenTickAccumSec >= 0.08) {
          const stepSec = kitchenTickAccumSec;
          kitchenTickAccumSec = 0;
          storeWithKitchen.stepKitchen(stepSec, Boolean(p.isShiftTimerPaused));
        }
      }
      if (storeWithKitchen.kitchen) {
        controller.syncKitchen(storeWithKitchen.kitchen, elapsedSec);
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
        const snapMove = useSteepStore.getState();
        const activePlotTier = p.cafePlotTier ?? snapMove.cafePlotTier;
        const activeSlots = snapMove.hotel.slotsPerFloor;
        const dynObstacles = getDynamicCourtyardObstacles(activeSlots, activePlotTier);
        const dynBounds = getDynamicCourtyardBounds(activeSlots, activePlotTier);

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
            dt,
            dynObstacles,
            dynBounds
          );
        } else if (walkTargetRef.current) {
          const target = walkTargetRef.current;
          const prevX = playerRef.current.x;
          const prevZ = playerRef.current.z;
          const stepRes = stepWalkTowardTarget(
            playerRef.current,
            { x: target.x, z: target.z },
            dt,
            target.arrivalRadius,
            dynObstacles,
            dynBounds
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

      // 2. Nearest station & unified interact target detection
      const canInteract =
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        !p.buildMode &&
        !p.isPaused &&
        p.cameraFocus === 'roam';
      const snapInteract = useSteepStore.getState();
      const interactPlotTier = p.cafePlotTier ?? snapInteract.cafePlotTier;
      const interactSlots = snapInteract.hotel.slotsPerFloor;
      const dynStations = getDynamicCourtyardStations(
        interactSlots,
        interactPlotTier
      );
      const dynKitchenStations = getDynamicKitchenStations(
        interactSlots,
        interactPlotTier
      );
      const nearest =
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        !p.buildMode &&
        p.cameraFocus === 'roam'
          ? findNearestStation(playerRef.current, dynStations)
          : null;
      if (nearest?.id !== nearestStationRef.current?.id) {
        nearestStationRef.current = nearest;
        setNearestStation(nearest);
      }
      const nearestKitchen =
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        !p.buildMode &&
        p.cameraFocus === 'roam'
          ? findNearestStation(playerRef.current, dynKitchenStations)
          : null;
      const nextKitchenId = nearestKitchen?.id ?? null;
      if (nextKitchenId !== nearestKitchenStationRef.current) {
        nearestKitchenStationRef.current = nextKitchenId;
        p.onNearestKitchenStationChange?.(nextKitchenId);
      }
      controller.highlightNearestStation(nearest?.id ?? null, elapsedSec);

      if (canInteract) {
        const targets: InteractTarget[] = [];
        const currentHotel = snapInteract.hotel;
        const hasReceptionist = currentHotel.staffPositions.some(
          (s) => s.role === 'receptionist'
        );
        const hasAwaitingCheckin =
          !hasReceptionist &&
          currentHotel.guests.some((g) => g.phase === 'awaiting_checkin');

        const seatPositions = getDynamicGuestSeatPositions(
          interactPlotTier,
          interactSlots
        );
        for (const guest of currentFlow.guests) {
          if (
            guest.phase === 'seated_unordered' ||
            guest.phase === 'seated_ordered'
          ) {
            const seat = seatPositions[guest.tableIndex];
            if (seat) {
              targets.push({
                kind: 'guest',
                id: guest.id,
                x: seat.x,
                z: seat.z,
              });
            }
          }
        }

        if (hasAwaitingCheckin) {
          const deskStation = dynStations.find((s) => s.id === 'check_in_desk');
          const deskLayout = getCheckInDeskLayout(interactSlots);
          targets.push({
            kind: 'hotel_desk',
            id: 'front_desk',
            x: deskStation?.x ?? deskLayout.interactX,
            z: deskStation?.z ?? deskLayout.interactZ,
          });
        }

        // Floor 2+ housekeeping is automated by Maids / clickable in Tower View only (never leaks [E] Fluff onto Floor 1!)

        for (const station of dynStations) {
          if (hasAwaitingCheckin && station.id === 'check_in_desk') {
            continue;
          }
          // Prefer specific Overcooked! kitchen stations over broad brew_counter during active shifts
          if (currentFlow.mode !== 'idle' && station.id === 'brew_counter') {
            continue;
          }
          targets.push({
            kind: 'station',
            id: station.id,
            x: station.x,
            z: station.z,
          });
        }

        const picked = pickInteractTarget(playerRef.current, targets);
        interactTargetRef.current = picked;

        // Strict swap-in [E] exclusivity: ZERO '?' + 'E' overlap on any guest!
        const activeGuestId = picked?.kind === 'guest' ? picked.id : null;
        const activeCarry = useSteepStore.getState().carryingCup;
        const activeHeld =
          (useSteepStore.getState() as unknown as DynamicStoreKitchenSlice)
            .kitchen?.held ?? null;
        syncGuestIndicators(
          controller,
          currentFlow.guests,
          currentFlow.mode,
          activeCarry,
          activeGuestId,
          activeHeld
        );

        // Front Desk waiting hotel guests: swap { kind: 'desk_wait' } <-> { kind: 'interact', label: 'Check In' }
        const awaitingHotelGuests = currentHotel.guests.filter(
          (g) => g.phase === 'awaiting_checkin'
        );
        const frontDeskLeadId =
          awaitingHotelGuests.find((g) => g.deskSlotIndex === 0)?.id ??
          awaitingHotelGuests[0]?.id ??
          null;
        for (const hg of awaitingHotelGuests) {
          const swapLabel =
            picked?.kind === 'hotel_desk' && hg.id === frontDeskLeadId
              ? 'Check In'
              : null;
          controller.setGuestIndicator(
            hg.id,
            resolveIndicatorState({ kind: 'desk_wait' }, swapLabel)
          );
        }

        if (picked && (picked.kind === 'station' || picked.kind === 'hotel_room')) {
          let promptY = 1.9;
          let label = 'Interact';
          if (picked.kind === 'hotel_room') {
            label = 'Fluff';
            const room = currentHotel.rooms.find((r) => r.id === picked.id);
            if (room && room.floor >= 2) {
              promptY = (room.floor - 1) * HOTEL_FLOOR_HEIGHT + 1.9;
            }
          } else {
            label = STATION_INTERACT_LABELS[picked.id as StationId] ?? 'Interact';
            if (picked.id === 'brew_counter') {
              promptY = 2.05;
            }
          }
          controller.setInteractPrompt({
            x: picked.x,
            y: promptY,
            z: picked.z,
            label,
          });
        } else {
          // Guest or Front Desk already displays its swap-in [E] pill; hide separate prompt
          controller.setInteractPrompt(null);
        }
      } else {
        if (interactTargetRef.current !== null) {
          interactTargetRef.current = null;
          const activeCarry = useSteepStore.getState().carryingCup;
          const activeHeld =
            (useSteepStore.getState() as unknown as DynamicStoreKitchenSlice)
              .kitchen?.held ?? null;
          syncGuestIndicators(
            controller,
            currentFlow.guests,
            currentFlow.mode,
            activeCarry,
            null,
            activeHeld
          );
          const currentHotel = useSteepStore.getState().hotel;
          for (const hg of currentHotel.guests) {
            if (hg.phase === 'awaiting_checkin') {
              controller.setGuestIndicator(
                hg.id,
                resolveIndicatorState({ kind: 'desk_wait' }, null)
              );
            }
          }
        }
        controller.setInteractPrompt(null);
      }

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
        const presetMult = TOWER_ZOOM_MULT[p.towerZoomPreset ?? 1] ?? 1.0;
        desiredCamPos.copy(framing.position).multiplyScalar(presetMult * zoom);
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
        const plotSpec = getCafePlotSpec(Math.max(0, p.cafePlotTier ?? 0));
        const extraZ = Math.max(0, plotSpec.maxZ - 5.2);
        desiredCamPos.set(
          0,
          (11.0 + extraZ * 1.2) * zoom,
          (11.4 + extraZ * 1.85) * zoom
        );
        desiredCamLook.set(0, 0.9, -0.6 + extraZ * 0.8);
      } else {
        // Default roam camera stays at a cozy normal zoom centered around the Owl even on large expanded plots
        const px = playerRef.current.x;
        const pz = playerRef.current.z;
        const plotSpec = getCafePlotSpec(Math.max(0, p.cafePlotTier ?? 0));
        const extraZ = Math.max(0, plotSpec.maxZ - 5.2);
        const extraW = Math.max(0, plotSpec.halfWidth - 5.6);
        const roamPull = Math.min(2.0, extraZ * 0.16 + extraW * 0.1);
        desiredCamPos.set(
          px * 0.72,
          (7.8 + roamPull * 0.55) * zoom,
          pz * 0.72 + (9.8 + roamPull * 0.9) * zoom
        );
        desiredCamLook.set(
          px * 0.82,
          1.4,
          pz * 0.72 - 1.1
        );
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

      // Project 3D Hotel room badges: show all in 'tower' mode, and always show dirty/quiz rooms when visible
      const canShowOverlays =
        !p.isTitleScreen &&
        !p.isBedtimeLocked &&
        !p.buildMode &&
        !p.isPaused;
      const isTowerFocus = p.cameraFocus === 'tower';
      const roomAnchors = controller.getHotelRoomAnchors();
      const roomAnchorById = new Map(
        roomAnchors.map((a) => [a.roomId, a])
      );

      for (const [roomId, el] of hotelBadgeElMapRef.current.entries()) {
        const anchor = roomAnchorById.get(roomId);
        const visibleInMode = canShowOverlays && Boolean(anchor) && isTowerFocus;
        if (!visibleInMode || !anchor) {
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

      // Project on-map Tower View Expand Wing & Expand Shaft floating buttons
      const wingEl = expandWingBtnRef.current;
      if (wingEl) {
        const wingAnchor = isTowerFocus && canShowOverlays ? controller.getExpandWingAnchor() : null;
        if (wingAnchor) {
          projVec.copy(wingAnchor).project(camera);
          if (projVec.z < 1) {
            const sx = (projVec.x * 0.5 + 0.5) * viewW;
            const sy = (-projVec.y * 0.5 + 0.5) * viewH;
            wingEl.style.opacity = '1';
            wingEl.style.pointerEvents = 'auto';
            wingEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
          } else {
            wingEl.style.opacity = '0';
            wingEl.style.pointerEvents = 'none';
          }
        } else {
          wingEl.style.opacity = '0';
          wingEl.style.pointerEvents = 'none';
        }
      }

      const shaftEl = expandShaftBtnRef.current;
      if (shaftEl) {
        const shaftAnchor = isTowerFocus && canShowOverlays ? controller.getExpandShaftAnchor() : null;
        if (shaftAnchor) {
          projVec.copy(shaftAnchor).project(camera);
          if (projVec.z < 1) {
            const sx = (projVec.x * 0.5 + 0.5) * viewW;
            const sy = (-projVec.y * 0.5 + 0.5) * viewH;
            shaftEl.style.opacity = '1';
            shaftEl.style.pointerEvents = 'auto';
            shaftEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
          } else {
            shaftEl.style.opacity = '0';
            shaftEl.style.pointerEvents = 'none';
          }
        } else {
          shaftEl.style.opacity = '0';
          shaftEl.style.pointerEvents = 'none';
        }
      }

      for (const el of hotelPopupElMapRef.current.values()) {
        const roomId = el.dataset.roomId;
        const anchor = roomId ? roomAnchorById.get(roomId) : undefined;
        if (!canShowOverlays || !anchor) {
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
      domEl.removeEventListener('pointerleave', onPointerLeave);

      controller.setOnCycleHourChange(null);
      controller.dispose();
      controllerRef.current = null;
      cameraRef.current = null;

      renderer.dispose();
      if (domEl.parentNode === host) {
        host.removeChild(domEl);
      }
    };
  }, [startWalkToGuest, setCycleHour]);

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
            {getDynamicCourtyardStations(
              hotel.slotsPerFloor,
              resolvedCafePlotTier
            ).map((station) => (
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
        {/* Projected 3D Steepy Hotel Room Badges (shown ONLY in 'tower' mode) */}
        {hotel.rooms.map((room) => {
          const isBuilt = room.type !== null;
          const elevMax = hotel.elevatorMaxFloor ?? hotel.unlockedFloors;
          const needsLift = isBuilt && room.floor > elevMax;
          const needsClean =
            isBuilt && (room.needsFluff || (room.messLevel ?? 0) >= 40);
          const condition = Math.round(room.condition ?? 100);
          const needsRepair = isBuilt && condition < 65;

          const action: 'quiz' | 'fluff' | 'repair' | 'select' = needsLift
            ? 'select'
            : isBuilt && room.quizBellActive
              ? 'quiz'
              : needsClean
                ? 'fluff'
                : needsRepair
                  ? 'repair'
                  : 'select';

          const pillClass = needsLift
            ? 'bg-[#E5E9EE] text-[#3B261C] hover:bg-[#FFF3C4]'
            : isBuilt && room.quizBellActive
              ? 'animate-bounce bg-[#F6C453] text-[#3B261C]'
              : needsClean
                ? 'bg-[#FFF3C4] text-[#3B261C]'
                : needsRepair
                  ? condition < 30
                    ? 'bg-[#FCE4E4] text-[#8E2A2A] hover:bg-[#FAD2D2]'
                    : 'bg-[#FFE7B3] text-[#7D4F12] hover:bg-[#FFDA8A]'
                  : isBuilt
                    ? 'bg-[#FFFBF0]/88 text-[#3B261C] hover:bg-[#FEF3D4]'
                    : 'bg-[#FFFBF0]/90 text-[#3B261C] hover:bg-[#FEF3D4]';

          const isCompactPill =
            (hotel.slotsPerFloor ?? 4) >= 5 || towerZoomPreset === 0.5;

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
              className={`ac-pill-btn absolute top-0 left-0 flex cursor-pointer items-center gap-0.5 ${
                isCompactPill
                  ? 'px-1.5 py-0.5 text-[10px] leading-tight'
                  : 'px-2.5 py-1 text-xs'
              } font-extrabold ${pillClass}`}
            >
              {needsLift ? (
                <span className="whitespace-nowrap">
                  {isCompactPill ? '🛗 Lift' : '🛗 Needs Lift'}
                </span>
              ) : isBuilt && room.quizBellActive ? (
                <>
                  <span className={`font-display font-black ${isCompactPill ? 'text-xs' : 'text-sm'}`}>?</span>
                  <span className="whitespace-nowrap">{isCompactPill ? 'Quiz' : 'Quiz Bell'}</span>
                </>
              ) : needsClean ? (
                <span className="whitespace-nowrap">
                  {isCompactPill ? '✨ Clean' : '✨ Clean +4'}
                </span>
              ) : needsRepair ? (
                <span className="whitespace-nowrap">
                  {isCompactPill ? `🔧 ${condition}%` : `🔧 Repair ${condition}%`}
                </span>
              ) : isBuilt ? (
                <span className="whitespace-nowrap">
                  {isCompactPill ? `Lv.${room.level ?? 1}` : `Lv.${room.level ?? 1} · Inspect`}
                </span>
              ) : (
                <span className="whitespace-nowrap">
                  {isCompactPill ? '+' : '+ Build'}
                </span>
              )}
            </button>
          );
        })}

        {/* Floating Green Bean Popups from Hotel Checkouts / Fluffs / Repairs */}
        {hotel.floatingPopups.map((popup) => {
          const isLabelOnly = popup.amount === 0;
          return (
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
              className={`floating-bean-pop pointer-events-none absolute top-0 left-0 rounded-full border-2 border-[#3B261C] px-2.5 py-0.5 font-display text-xs font-black whitespace-nowrap shadow-[0_2px_0_#3B261C] ${
                isLabelOnly
                  ? 'bg-[#7EC4CF] text-[#241C18]'
                  : 'bg-[#6FB07B] text-[#FFFBF0]'
              }`}
            >
              {isLabelOnly
                ? (popup.label ?? 'Done!')
                : `+${popup.amount} Beans`}
            </div>
          );
        })}

        {/* On-Map Tower View Expand Wing floating button */}
        <button
          ref={expandWingBtnRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpandWing?.();
          }}
          style={{ opacity: 0, willChange: 'transform, opacity' }}
          className="ac-pill-btn absolute top-0 left-0 flex cursor-pointer items-center gap-1 bg-[#F6C453] px-3 py-1.5 text-xs font-black whitespace-nowrap text-[#3B261C] shadow-[0_3px_0_#3B261C] hover:bg-[#FFDA78]"
        >
          + Expand Wing
          <span className="rounded-full bg-[#3B261C]/15 px-1.5 py-0.5 text-[10px]">
            {getWingExpansionCost((hotel.slotsPerFloor ?? 4) + 1)} Beans
          </span>
        </button>

        {/* On-Map Tower View Expand Shaft floating button */}
        <button
          ref={expandShaftBtnRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpandShaft?.();
          }}
          style={{ opacity: 0, willChange: 'transform, opacity' }}
          className="ac-pill-btn absolute top-0 left-0 flex cursor-pointer items-center gap-1 bg-[#7EC4CF] px-3 py-1.5 text-xs font-black whitespace-nowrap text-[#241C18] shadow-[0_3px_0_#241C18] hover:bg-[#9FD6E0]"
        >
          ↑ Expand Shaft
          {(hotel.elevatorMaxFloor ?? hotel.unlockedFloors) < hotel.unlockedFloors && (
            <span className="rounded-full bg-[#241C18]/15 px-1.5 py-0.5 text-[10px]">
              {getElevatorShaftCost((hotel.elevatorMaxFloor ?? hotel.unlockedFloors) + 1)} Beans
            </span>
          )}
        </button>

        {/* Projected Floating [E] Station Prompt Badge (hidden; 3D E sprite handles desktop prompt) */}
        <button
          ref={stationBadgeElRef}
          type="button"
          aria-hidden="true"
          tabIndex={-1}
          style={{ display: 'none' }}
        />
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
