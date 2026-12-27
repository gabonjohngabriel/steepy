import type * as THREE from 'three';
import type { CustomerPhase } from '@/features/cafe/types';
import type { AnchorSlotId, DecorItemId } from '@/features/decor/types';
import type { VisitorId } from '@/shared/types';
import type { StationId } from '../../engine/world25d';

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

export interface KettleWorldAnchor {
  index: number;
  id: string;
  worldPos: THREE.Vector3;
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

export interface MountedDecorRecord {
  decorId: DecorItemId;
  group: THREE.Group;
  hangingPivot?: THREE.Object3D;
  swayPhase: number;
  isHanging: boolean;
  baseRotY: number;
}

export interface ActiveVisitorRecord {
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

export interface BuildMarkerRecord {
  slotId: AnchorSlotId;
  category: 'ground' | 'arch' | 'tabletop' | 'hanging';
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  discMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  discMat: THREE.MeshBasicMaterial;
  baseY: number;
}

