import type * as THREE from 'three';
import type { GulshanConservatoryHudSnapshot } from '@core/contracts/gulshan-conservatory';

export type ThreeNamespace = typeof import('three');

export const GULSHAN_WIDTH = 15.0;
export const GULSHAN_DEPTH = 19.0;
export const GULSHAN_HEIGHT = 9.6;

export interface HallDoorPlacement {
  readonly actId: string;
  readonly roomId: string;
  readonly titleUrdu: string;
  readonly x: number;
  readonly yBase: number;
  readonly z: number;
  readonly rotY: number;
  readonly scale: number;
  readonly isUpperFloor: boolean;
}

export interface RoomWalkBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly isThresholdFoyer?: boolean;
}

export interface RoomWalkBoundsSpec {
  readonly actId: string;
  readonly roomId: string;
  readonly originX: number;
  readonly originY: number;
  readonly originZ: number;
  readonly rotY: number;
  readonly exitDoorLocalX: number;
  readonly exitDoorLocalZ: number;
  readonly boxes: readonly RoomWalkBox[];
}

export interface WallTapTargetSpec {
  readonly id: string;
  readonly label?: string;
}

export interface GulshanDoorMaterials {
  readonly mirrorSilverHardware: THREE.Material;
  readonly brushedBrass: THREE.Material;
}

export interface NodeLifecycleCallbacks {
  readonly onNodesCreated: (count: number) => void;
  readonly onNodesDisposed: (count: number) => void;
}

export interface GulshanCameraPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly fov: number;
}

export interface GulshanRoomHandle {
  readonly actId: string;
  readonly roomId: string;
  readonly group: THREE.Group;
  readonly roomLight: THREE.PointLight;
  readonly floorY: number;
  getWalkableObjects(): THREE.Object3D[];
  getObstacleObjects(): THREE.Object3D[];
  getWallTapHitMeshes(): THREE.Object3D[];
  getWallTapTargets(): WallTapTargetSpec[];
  getWalkBounds(): RoomWalkBoundsSpec;
  setLightsVisible(visible: boolean): void;
  setExitDoorOpenProgress(progress: number): void;
  setExitDoorVisible(visible: boolean): void;
  update(
    elapsedSec: number,
    dtSec: number,
    camX: number,
    camY: number,
    camZ: number,
    canAutoTrigger?: boolean,
    camera?: THREE.PerspectiveCamera
  ): void;
  handleRoomInteract(userData: Record<string, unknown>): boolean;
  handleRoomRayTap(raycaster: THREE.Raycaster, camera: THREE.PerspectiveCamera): string | null;
  getGulshanHudSnapshot(): GulshanConservatoryHudSnapshot;
  getGulshanCameraPose(): GulshanCameraPose | null;
  closeGulshanFlowerText(): boolean;
  replayGulshanClimax(): boolean;
  continueFromGulshanClimax(): boolean;
  onRoomEnter(): void;
  onRoomExit(): void;
  dispose(): void;
}

/**
 * Cooperative frame-budget yield helper so heavy Three.js scene setup never freezes
 * the LoadingScreen progress animations or pointer events on low-RAM mobile devices.
 */
export interface SliceBudget {
  yieldIfNeeded(isCancelled?: () => boolean): Promise<boolean>;
  forceYield(isCancelled?: () => boolean): Promise<boolean>;
  reset(): void;
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function waitOneTurn(): Promise<void> {
  return new Promise((resolve) => {
    const hidden = typeof document !== 'undefined' && document.hidden;
    if (!hidden && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export function createSliceBudget(budgetMs = 10): SliceBudget {
  const safeBudget = Math.max(1, Number.isFinite(budgetMs) ? budgetMs : 10);
  let sliceStart = nowMs();
  return {
    async yieldIfNeeded(isCancelled?: () => boolean): Promise<boolean> {
      if (isCancelled?.()) return false;
      if (nowMs() - sliceStart >= safeBudget) {
        await waitOneTurn();
        sliceStart = nowMs();
        if (isCancelled?.()) return false;
      }
      return true;
    },
    async forceYield(isCancelled?: () => boolean): Promise<boolean> {
      if (isCancelled?.()) return false;
      await waitOneTurn();
      sliceStart = nowMs();
      return !(isCancelled?.() ?? false);
    },
    reset(): void {
      sliceStart = nowMs();
    },
  };
}

export async function yieldRoomSliceOrAbort(
  _group: THREE.Group,
  _materials: GulshanDoorMaterials,
  sliceBudget?: SliceBudget,
  isCancelled?: () => boolean,
  onAbortCleanup?: () => void
): Promise<void> {
  if (!sliceBudget) return;
  const ok = await sliceBudget.yieldIfNeeded(isCancelled);
  if (!ok) {
    try {
      onAbortCleanup?.();
    } catch {
      // ignore partial cleanup error
    }
    throw new DOMException('Room build aborted', 'AbortError');
  }
}

export function createStandaloneDoorMaterials(three: ThreeNamespace): {
  materials: GulshanDoorMaterials;
  dispose(): void;
} {
  const mirrorSilverHardware = new three.MeshStandardMaterial({
    color: 0xe6ebf2,
    metalness: 0.9,
    roughness: 0.16,
    envMapIntensity: 1.45,
  });
  const brushedBrass = new three.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.85,
    roughness: 0.25,
    envMapIntensity: 1.25,
    emissive: 0x3b2a08,
    emissiveIntensity: 0.08,
  });
  return {
    materials: { mirrorSilverHardware, brushedBrass },
    dispose() {
      mirrorSilverHardware.dispose();
      brushedBrass.dispose();
    },
  };
}

/**
 * Default standalone door placement placing Gulshan-e-Gulab straight ahead along -Z
 * with the garden floor at y = 0 and the entry foyer at z = 0..+2.6m.
 */
export const STANDALONE_GULSHAN_DOOR: HallDoorPlacement = {
  actId: 'act-5',
  roomId: 'ROOM_5',
  titleUrdu: 'گلشنِ گلاب',
  x: 0,
  yBase: 0,
  z: 0,
  rotY: 0,
  scale: 1,
  isUpperFloor: false,
};
