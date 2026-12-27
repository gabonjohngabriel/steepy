import { HOTEL_ROOM_CATALOG } from '@/features/hotel/engine';
import { getRecipeById } from '@/features/cafe';
import type { ActiveGuestOrder, CarryingCupState } from '@/features/cafe';
import { resolveIndicatorState, type IndicatorState } from '../../three/guestIndicators';
import { getDynamicCourtyardStations, type CourtyardStation, type StationId } from '../../engine/world25d';
import type { HeldItem, KitchenState } from '@/features/kitchen/types';
import type { CourtyardSceneController } from '../../three/scene';

export const MIN_ZOOM = 0.42;
export const MAX_ZOOM = 1.85;
export const SIM_TICK_INTERVAL_SEC = 0.25;

export const STATION_INTERACT_LABELS: Record<StationId, string> = {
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

export const KITCHEN_STATION_IDS = new Set<StationId>([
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

export function getDynamicKitchenStations(
  slotsPerFloor: number,
  plotTier: number
): CourtyardStation[] {
  return getDynamicCourtyardStations(slotsPerFloor, plotTier).filter((s) =>
    KITCHEN_STATION_IDS.has(s.id)
  );
}

export const TOWER_ZOOM_MULT: Record<0.5 | 1 | 1.5, number> = {
  0.5: 1.45,
  1: 1.0,
  1.5: 0.72,
};

export const ROOM_META_BY_TYPE = new Map(
  HOTEL_ROOM_CATALOG.map((item) => [item.type, item])
);

export interface DynamicStoreKitchenSlice {
  kitchen?: KitchenState;
  stepKitchen?: (deltaSec: number, paused: boolean) => void;
  busDirtyTable?: (tableIndex: 0 | 1 | 2) => unknown;
}

export function syncGuestIndicators(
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

export const STATION_DISPLAY_LABELS: Partial<Record<StationId, string>> = {
  check_in_desk: 'Schedule Desk',
  journal_table: 'Notes Table',
  apothecary_station: 'Vitals & Meds',
};

export function getStationDisplayLabel(station: CourtyardStation | null): string {
  if (!station) return '';
  return STATION_DISPLAY_LABELS[station.id] ?? station.label;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}
