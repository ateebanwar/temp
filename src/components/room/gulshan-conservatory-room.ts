import type * as THREE from 'three';
import { fetchPublicJson } from '@core/public-json-cache';
import {
  DEFAULT_GULSHAN_FLOWERS_MANIFEST,
  GULSHAN_TITLE_URDU,
  type GulshanActiveMistMessage,
  type GulshanConservatoryHudSnapshot,
  type GulshanFlowerMistPhase,
  type GulshanFlowersManifest,
} from '@core/contracts/gulshan-conservatory';
import { advanceStrideFootstep } from '@core/garden-audio-curves';
import {
  COURTYARD_RADIUS,
  findContainingGardenPuddle,
  FRONT_FROG_BOULDERS,
  getDistanceToCourtyard,
  isPointOnGardenStone,
  WATERFALL_BOULDER_SPECS,
} from '@core/garden-path-layout';
import {
  DEFAULT_GARDEN_WISHES_MANIFEST,
  normalizeGardenWishesManifest,
  resolveButterflyWish,
  resolveFrogWish,
  resolveKoelWish,
  resolveParakeetWish,
  resolvePigeonWish,
  type GardenWishesManifest,
} from '@core/garden-wishes-config';
import {
  continueFromSecretFlowerClimax,
  createGardenWildlifeInteractionState,
  dismissActiveButterfly,
  getActiveGardenWishMessage,
  isClimaxActive,
  replaySecretFlowerClimax,
  resetGardenWildlifeInteractionState,
  stepGardenWildlifeInteractions,
  triggerButterflyTap,
  triggerFrogTap,
  triggerKoelTap,
  triggerParakeetTap,
  triggerPigeonTap,
  triggerSecretFlowerClimax,
  triggerSparrowHop,
  triggerSwanTap,
} from '@core/garden-wildlife-interactions';
import {
  DEFAULT_GARDEN_WILDLIFE_MANIFEST,
  normalizeGardenWildlifeManifest,
  type GardenWildlifeManifest,
} from '@core/garden-wildlife-scheduler';
import {
  createGardenInteractionState,
  listNonClosedFlowerSlots,
  resetGardenInteractionState,
  retractAllGardenFlowers,
  stepGardenInteractionState,
  tapGardenFlower,
  type HeroFlowerAnimState,
} from '@core/garden-interaction-state';
import {
  GULSHAN_DEPTH,
  GULSHAN_HEIGHT,
  GULSHAN_WIDTH,
  yieldRoomSliceOrAbort,
  type GulshanDoorMaterials,
  type GulshanRoomHandle,
  type HallDoorPlacement,
  type RoomWalkBoundsSpec,
  type SliceBudget,
  type ThreeNamespace,
  type WallTapTargetSpec,
} from './room-types';
import { createCarvedDoorLeafGeometry, createDoorHardwareGeometry } from './carved-door-geometry';
import { mergeIndexedGeometries, mergeStaticGeometries, type MergeGeometryPart } from './geometry-merge';
import { freezeStaticMesh } from './freeze-static-matrices';
import { createInteriorArchedDoorwaySurround } from './interior-doorway';
import {
  buildDenseGardenCarpet,
  buildFallingGreenLeafRain,
  buildFallingPetalRain,
  buildGardenWildlife,
  buildHeroFlowerGarden,
  buildMohabbateinTrees,
  buildWetStonePathway,
  evaluateGardenPathCenterX,
  getGardenPathHalfWidth,
} from './gulshan-botanical-builder';
import {
  createGulshanTextureBundle,
  createPondWaterMaterial,
  createWaterfallRibbonMaterial,
  fbm2D,
} from './gulshan-shaders';
import { buildGulshanSanctuaryProps } from './gulshan-sanctuary-props';

export interface GulshanConservatoryOptions {
  readonly shadowMapSize?: number;
  readonly maxAnisotropy?: number;
  readonly isMobile?: boolean;
  readonly manifest?: GulshanFlowersManifest;
  readonly wishesManifest?: GardenWishesManifest;
  readonly wildlifeConfig?: GardenWildlifeManifest;
  readonly sliceBudget?: SliceBudget;
  readonly isCancelled?: () => boolean;
  readonly onProgress?: (progressPct: number) => void;
}

function makeRng(seedStart: number): () => number {
  let s = seedStart >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function composeMat(
  three: ThreeNamespace,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.Matrix4 {
  const m = new three.Matrix4();
  const q = new three.Quaternion().setFromEuler(new three.Euler(rotX, rotY, rotZ, 'YXZ'));
  m.compose(new three.Vector3(x, y, z), q, new three.Vector3(sx, sy, sz));
  return m;
}

function toHudPhase(s: HeroFlowerAnimState): GulshanFlowerMistPhase {
  if (s === 'OPENING') return 'emerging';
  if (s === 'OPEN') return 'floating';
  if (s === 'RETRACTING') return 'retracting';
  return 'idle';
}

/**
 * Builds `ROOM_5` (`act-5`, East ground floor) — **"Gulshan-e-Gulab" (`گلشنِ گلاب`)**:
 * Nocturnal royal botanical glasshouse conservatory featuring:
 * - Zero-gap flush floral portico starting right at the open silver doorway (`offset 0.05m`)
 * - Rain-kissed wet flagstone pathway, pebbles, moss & custom GLSL micro-ripple puddles
 * - Multi-species sculpted 3D flowers + dense layered groundcover + floating lotus plunge pool
 * - 12 sculpted branching trees (flowering Gulmohar, weeping willows & mossy cypresses)
 * - Natural multi-ridge FBM mountain backdrop + misty layered atmospheric horizons
 * - Multi-layer GLSL waterfall + splash droplets + volumetric spray mist
 * - 7 articulated fluttering butterflies + 6 Asian Koels (3 perched + 3 flying) + breathing fireflies
 * - Multi-slot `garden-interaction-state` engine delivering brisk `A -> B` reverse message retract
 */
export async function buildGulshanConservatoryRoom(
  three: ThreeNamespace,
  materials: GulshanDoorMaterials,
  door: HallDoorPlacement,
  floorOffsetY = 0,
  options?: GulshanConservatoryOptions
): Promise<GulshanRoomHandle> {
  const sliceBudget = options?.sliceBudget;
  const isCancelled = options?.isCancelled;
  const reportProgress = (pct: number) => {
    options?.onProgress?.(Math.max(0, Math.min(100, Math.round(pct))));
  };
  const isMobile = options?.isMobile ?? (typeof window !== 'undefined' && window.innerWidth <= 768);
  const maxAnisotropy = options?.maxAnisotropy ?? (isMobile ? 2 : 4);
  const manifest = options?.manifest ?? DEFAULT_GULSHAN_FLOWERS_MANIFEST;

  const group = new three.Group();
  group.name = `mansion-suite-${door.roomId}-gulshan`;
  group.position.y = floorOffsetY;

  const sinD = Math.sin(door.rotY);
  const cosD = Math.cos(door.rotY);
  const foyerDepth = 2.6;
  const worldRoomFloorY = door.yBase;

  const rx = door.x - sinD * 0.28;
  const ry = door.yBase;
  const rz = door.z - cosD * 0.28;
  const doorFrameMat = composeMat(three, rx, ry, rz, door.rotY);
  const suiteOriginMat = doorFrameMat.clone().multiply(composeMat(three, 0, 0, -foyerDepth));

  const timeUniform = { value: 0 };
  reportProgress(32);
  const textures = createGulshanTextureBundle(three, { isMobile, maxAnisotropy });
  reportProgress(44);
  const abortGulshan = (): void => {
    textures.dispose();
  };
  await yieldRoomSliceOrAbort(group, materials, sliceBudget, isCancelled, abortGulshan);

  const trackedGeos: THREE.BufferGeometry[] = [];
  const trackedMats: THREE.Material[] = [];
  const obstacleParts: MergeGeometryPart[] = [];
  const walkableParts: MergeGeometryPart[] = [];

  const halfW = GULSHAN_WIDTH * 0.5;
  const roomD = GULSHAN_DEPTH;
  const vaultH = GULSHAN_HEIGHT;
  const midZ = -roomD * 0.5;

  // -------------------------------------------------------------------------
  // 1. Airtight Extruded Arched Doorway Lintel & Vaulted Conservatory End-Wall
  //    (Solid thick masonry up to full barrel crown `7.4m`, zero seams / zero Z-fighting)
  // -------------------------------------------------------------------------
  const archHalf = 0.80;
  const archSpring = 1.88;
  const archApex = 2.74;
  const porticoHalfW = 2.55;
  const tunnelStoneParts: MergeGeometryPart[] = [];
  const brassTrimParts: MergeGeometryPart[] = [];
  const archSpanR = halfW - 0.18;
  const springY = 3.35;
  const crownRise = vaultH - springY;

  // Single continuous closed contour (ZERO holes -> never fails EarCut triangulation!) sealing
  // South Gable Arch (`y = 0..vaultH`) while leaving the `-porticoHalfW..+porticoHalfW` archway 100% open air
  const southGableShape = new three.Shape();
  southGableShape.moveTo(-halfW, 0);
  southGableShape.lineTo(-porticoHalfW, 0);
  southGableShape.lineTo(-porticoHalfW, 3.05);
  for (let i = 1; i <= 12; i += 1) {
    const a = Math.PI - (i / 12) * Math.PI;
    southGableShape.lineTo(Math.cos(a) * porticoHalfW, 3.05 + Math.sin(a) * 1.38);
  }
  southGableShape.lineTo(porticoHalfW, 0);
  southGableShape.lineTo(halfW, 0);
  southGableShape.lineTo(halfW, springY);
  for (let i = 1; i <= 16; i += 1) {
    const a = (i / 16) * Math.PI;
    southGableShape.lineTo(Math.cos(a) * archSpanR, springY + Math.sin(a) * crownRise);
  }
  southGableShape.closePath();

  const southGableGeo = new three.ExtrudeGeometry(southGableShape, {
    depth: 0.32,
    bevelEnabled: false,
    curveSegments: 12,
  });
  tunnelStoneParts.push({
    geometry: southGableGeo,
    matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, 0, -0.14)),
  });

  // Solid Portico Exit Doorway Header Wall (single continuous perimeter leaving `-archHalf..+archHalf` open!)
  const portalOuterW = porticoHalfW + 0.24;
  const portalEndShape = new three.Shape();
  portalEndShape.moveTo(-portalOuterW, 0);
  portalEndShape.lineTo(-archHalf, 0);
  portalEndShape.lineTo(-archHalf, archSpring);
  for (let i = 1; i <= 10; i += 1) {
    const a = Math.PI - (i / 10) * Math.PI;
    portalEndShape.lineTo(Math.cos(a) * archHalf, archSpring + Math.sin(a) * (archApex - archSpring));
  }
  portalEndShape.lineTo(archHalf, 0);
  portalEndShape.lineTo(portalOuterW, 0);
  portalEndShape.lineTo(portalOuterW, 3.05);
  for (let i = 1; i <= 12; i += 1) {
    const a = (i / 12) * Math.PI;
    portalEndShape.lineTo(Math.cos(a) * portalOuterW, 3.05 + Math.sin(a) * 1.44);
  }
  portalEndShape.closePath();

  const portalEndGeo = new three.ExtrudeGeometry(portalEndShape, {
    depth: 0.28,
    bevelEnabled: false,
    curveSegments: 10,
  });
  tunnelStoneParts.push({
    geometry: portalEndGeo,
    matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, 0, foyerDepth - 0.25)),
  });

  // Sculpted rounded-arch doorway casing, inner reveal, grounded limestone sill & contact-AO
  // (replaces flat segmented trim boxes to eliminate oblique gaps & Z-fighting!)
  const doorwaySurround = createInteriorArchedDoorwaySurround(three, {
    name: 'gulshan-interior-doorway',
    doorCenterX: 0,
    floorY: 0,
    openingHalfW: archHalf,
    springY: archSpring,
    apexY: archApex,
    wallZFront: foyerDepth - 0.25,
    wallZBack: foyerDepth + 0.03,
    casingWidth: 0.13,
    casingDepth: 0.064,
    revealThickness: 0.032,
    trimColor: 0xc8a454,
    trimRoughness: 0.38,
    trimMetalness: 0.72,
    trimEmissiveColor: 0x332814,
    trimEmissiveIntensity: 0.18,
    revealColor: 0x6f7880,
    revealRoughness: 0.72,
    revealEmissiveColor: 0x1a222b,
    revealEmissiveIntensity: 0.26,
    sillColor: 0x8a9096,
    sillRoughness: 0.56,
    sillMetalness: 0.08,
    sillEmissiveColor: 0x1c242d,
    sillEmissiveIntensity: 0.16,
    contactAoOpacity: 0.4,
    contactAoDepth: 0.58,
  });
  doorwaySurround.group.applyMatrix4(suiteOriginMat);
  group.add(doorwaySurround.group);

  tunnelStoneParts.push(
    // Entry threshold stone sill bridging cleanly to Grand Hall floor (`y = 0`)
    {
      geometry: new three.BoxGeometry(2.55, 0.14, 0.52),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, -0.065, foyerDepth - 0.12)),
    },
    // Low carved limestone garden curbs flanking open-planted portico (`z = 0..foyerDepth`)
    {
      geometry: new three.BoxGeometry(0.24, 0.42, foyerDepth + 0.14),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, -porticoHalfW - 0.04, 0.21, foyerDepth * 0.5)),
    },
    {
      geometry: new three.BoxGeometry(0.24, 0.42, foyerDepth + 0.14),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, porticoHalfW + 0.04, 0.21, foyerDepth * 0.5)),
    }
  );
  walkableParts.push({
    geometry: new three.BoxGeometry(2.4, 0.16, foyerDepth + 2.2),
    matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, -0.06, foyerDepth * 0.5 + 0.6)),
  });

  // Grand Hall Vista Seal (soft moonlit limestone slate instead of pitch-black void!)
  const hallVistaGroup = new three.Group();
  const hallVistaMat = new three.MeshBasicMaterial({ color: 0x283242 });
  const hallVistaSlab = new three.Mesh(new three.BoxGeometry(2.4, 3.2, 0.12), hallVistaMat);
  const vTmp = new three.Vector3(0, 1.6, foyerDepth + 0.52).applyMatrix4(suiteOriginMat);
  hallVistaSlab.position.copy(vTmp);
  hallVistaSlab.rotation.y = door.rotY;
  hallVistaGroup.add(hallVistaSlab);
  group.add(hallVistaGroup);
  trackedGeos.push(hallVistaSlab.geometry);
  trackedMats.push(hallVistaMat);

  const leafW = 0.84;
  const leafH = 2.48;
  const leafD = 0.088;
  const leftExitGeo = createCarvedDoorLeafGeometry(three, leafW, leafH, leafD);
  leftExitGeo.translate(leafW * 0.5, leafH * 0.5, 0);
  const rightExitGeo = createCarvedDoorLeafGeometry(three, leafW, leafH, leafD);
  rightExitGeo.translate(-leafW * 0.5, leafH * 0.5, 0);
  const exitHandleGeo = createDoorHardwareGeometry(three);
  trackedGeos.push(leftExitGeo, rightExitGeo, exitHandleGeo);

  const leftExitLeaf = new three.Mesh(leftExitGeo, materials.mirrorSilverHardware);
  const leftHandleMesh = new three.Mesh(exitHandleGeo, materials.brushedBrass);
  leftHandleMesh.position.set(leafW * 0.84, 1.06, -leafD * 0.5 - 0.015);
  leftExitLeaf.add(leftHandleMesh);
  leftExitLeaf.position.set(door.x - cosD * leafW, worldRoomFloorY, door.z + sinD * leafW);
  leftExitLeaf.rotation.y = door.rotY;

  const rightExitLeaf = new three.Mesh(rightExitGeo, materials.mirrorSilverHardware);
  const rightHandleMesh = new three.Mesh(exitHandleGeo, materials.brushedBrass);
  rightHandleMesh.position.set(-leafW * 0.84, 1.06, -leafD * 0.5 - 0.015);
  rightExitLeaf.add(rightHandleMesh);
  rightExitLeaf.position.set(door.x + cosD * leafW, worldRoomFloorY, door.z - sinD * leafW);
  rightExitLeaf.rotation.y = door.rotY;
  group.add(leftExitLeaf, rightExitLeaf);

  // Carved dark limestone perimeter dwarf wall (`z = 0..-roomD`)
  const parapetH = 0.88;
  const wallT = 0.36;
  tunnelStoneParts.push(
    {
      geometry: new three.BoxGeometry(wallT, parapetH, roomD),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, -halfW + wallT * 0.5, parapetH * 0.5, midZ)),
    },
    {
      geometry: new three.BoxGeometry(wallT, parapetH, roomD),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, halfW - wallT * 0.5, parapetH * 0.5, midZ)),
    },
    {
      geometry: new three.BoxGeometry(GULSHAN_WIDTH, parapetH, wallT),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, parapetH * 0.5, -roomD + wallT * 0.5)),
    }
  );

  // Solid perimeter & south portico side colliders
  const parapetSouthSideW = halfW - porticoHalfW;
  obstacleParts.push(
    { geometry: new three.BoxGeometry(parapetSouthSideW, 6.0, 0.55), matrix: suiteOriginMat.clone().multiply(composeMat(three, -halfW + parapetSouthSideW * 0.5, 3.0, 0)) },
    { geometry: new three.BoxGeometry(parapetSouthSideW, 6.0, 0.55), matrix: suiteOriginMat.clone().multiply(composeMat(three, halfW - parapetSouthSideW * 0.5, 3.0, 0)) },
    { geometry: new three.BoxGeometry(0.45, 4.0, foyerDepth), matrix: suiteOriginMat.clone().multiply(composeMat(three, -porticoHalfW - 0.15, 2.0, foyerDepth * 0.5)) },
    { geometry: new three.BoxGeometry(0.45, 4.0, foyerDepth), matrix: suiteOriginMat.clone().multiply(composeMat(three, porticoHalfW + 0.15, 2.0, foyerDepth * 0.5)) },
    { geometry: new three.BoxGeometry(0.55, 6.0, roomD + 0.6), matrix: suiteOriginMat.clone().multiply(composeMat(three, -halfW - 0.1, 3.0, midZ)) },
    { geometry: new three.BoxGeometry(0.55, 6.0, roomD + 0.6), matrix: suiteOriginMat.clone().multiply(composeMat(three, halfW + 0.1, 3.0, midZ)) },
    { geometry: new three.BoxGeometry(GULSHAN_WIDTH + 0.6, 6.0, 0.55), matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, 3.0, -roomD - 0.1)) }
  );

  const stoneMat = new three.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    normalMap: textures.stoneNormal,
    normalScale: new three.Vector2(0.85, 0.85),
    color: 0x8a746c,
    roughness: 0.62,
    metalness: 0.08,
    emissive: 0x1d1016,
    emissiveIntensity: 0.22,
  });
  const mergedStone = mergeStaticGeometries(three, tunnelStoneParts);
  const stoneMesh = new three.Mesh(mergedStone, stoneMat);
  stoneMesh.frustumCulled = false;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  trackedGeos.push(mergedStone);
  trackedMats.push(stoneMat);

  // Ornate Wrought-Iron & Aged-Bronze Arched Conservatory Ribs (`8` vaulted arches including portico entry arch!)
  const ironParts: MergeGeometryPart[] = [];
  const ribZList = [-0.25, -3.3, -6.35, -9.4, -12.45, -15.5, -18.65];

  // Delicate doorway portico iron arches framing entry sky/garden cleanly
  for (const pz of [0.15, 1.25, 2.25]) {
    const segsP = 8;
    for (let s = 0; s < segsP; s += 1) {
      const a0 = (s / segsP) * Math.PI;
      const a1 = ((s + 1) / segsP) * Math.PI;
      const x0 = -Math.cos(a0) * 2.45;
      const y0 = 3.05 + Math.sin(a0) * 1.35;
      const x1 = -Math.cos(a1) * 2.45;
      const y1 = 3.05 + Math.sin(a1) * 1.35;
      const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.03;
      const ang = Math.atan2(y1 - y0, x1 - x0);
      ironParts.push({
        geometry: new three.BoxGeometry(segLen, 0.11, 0.12),
        matrix: suiteOriginMat.clone().multiply(composeMat(three, (x0 + x1) * 0.5, (y0 + y1) * 0.5, pz, 0, 0, ang)),
      });
    }
    for (const side of [-1, 1] as const) {
      ironParts.push({
        geometry: new three.BoxGeometry(0.11, 2.75, 0.12),
        matrix: suiteOriginMat.clone().multiply(composeMat(three, side * 2.45, 1.72, pz)),
      });
    }
  }

  for (const rzLocal of ribZList) {
    for (const side of [-1, 1] as const) {
      ironParts.push({
        geometry: new three.BoxGeometry(0.18, springY - parapetH + 0.15, 0.22),
        matrix: suiteOriginMat.clone().multiply(composeMat(three, side * archSpanR, parapetH + (springY - parapetH) * 0.5, rzLocal)),
      });
    }
    const segs = 14;
    for (let s = 0; s < segs; s += 1) {
      const a0 = (s / segs) * Math.PI;
      const a1 = ((s + 1) / segs) * Math.PI;
      const x0 = -Math.cos(a0) * archSpanR;
      const y0 = springY + Math.sin(a0) * crownRise;
      const x1 = -Math.cos(a1) * archSpanR;
      const y1 = springY + Math.sin(a1) * crownRise;
      const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.04;
      const ang = Math.atan2(y1 - y0, x1 - x0);
      ironParts.push({
        geometry: new three.BoxGeometry(segLen, 0.18, 0.20),
        matrix: suiteOriginMat.clone().multiply(composeMat(three, (x0 + x1) * 0.5, (y0 + y1) * 0.5, rzLocal, 0, 0, ang)),
      });
    }
    brassTrimParts.push({
      geometry: new three.OctahedronGeometry(0.16, 0),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, vaultH + 0.06, rzLocal)),
    });
  }

  for (const angDeg of [0, 32, 62, 118, 148, 180]) {
    const a = (angDeg * Math.PI) / 180;
    const px = -Math.cos(a) * archSpanR;
    const py = springY + Math.sin(a) * crownRise;
    ironParts.push({
      geometry: new three.BoxGeometry(0.11, 0.11, roomD),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, px, py, midZ)),
    });
  }

  const ironMat = new three.MeshStandardMaterial({
    color: 0x4b3524,
    roughness: 0.34,
    metalness: 0.86,
    envMapIntensity: 1.25,
    emissive: 0x1d1108,
    emissiveIntensity: 0.24,
  });
  const mergedIron = mergeStaticGeometries(three, ironParts);
  const ironMesh = new three.Mesh(mergedIron, ironMat);
  ironMesh.frustumCulled = false;
  group.add(ironMesh);
  trackedGeos.push(mergedIron);
  trackedMats.push(ironMat);

  if (brassTrimParts.length > 0) {
    const mergedBrass = mergeStaticGeometries(three, brassTrimParts);
    const brassMesh = new three.Mesh(mergedBrass, materials.brushedBrass);
    brassMesh.frustumCulled = false;
    group.add(brassMesh);
    trackedGeos.push(mergedBrass);
  }

  // Translucent Moonlit Glasshouse Roof Dome & Side Panes
  const roofCurvePts: THREE.Vector3[] = [];
  const profileSamples = 14;
  for (let i = 0; i <= profileSamples; i += 1) {
    const a = (i / profileSamples) * Math.PI;
    roofCurvePts.push(new three.Vector3(-Math.cos(a) * (archSpanR + 0.02), springY + Math.sin(a) * crownRise, 0));
  }
  const glassParts: MergeGeometryPart[] = [];
  for (let i = 0; i < profileSamples; i += 1) {
    const p0 = roofCurvePts[i]!;
    const p1 = roofCurvePts[i + 1]!;
    const segW = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    glassParts.push({
      geometry: new three.PlaneGeometry(segW + 0.02, roomD),
      matrix: suiteOriginMat
        .clone()
        .multiply(composeMat(three, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, midZ, 0, -Math.PI * 0.5, 0))
        .multiply(composeMat(three, 0, 0, 0, 0, 0, ang)),
    });
  }
  const glassWallH = springY - parapetH;
  glassParts.push(
    { geometry: new three.PlaneGeometry(roomD, glassWallH), matrix: suiteOriginMat.clone().multiply(composeMat(three, -archSpanR, parapetH + glassWallH * 0.5, midZ, Math.PI * 0.5)) },
    { geometry: new three.PlaneGeometry(roomD, glassWallH), matrix: suiteOriginMat.clone().multiply(composeMat(three, archSpanR, parapetH + glassWallH * 0.5, midZ, -Math.PI * 0.5)) },
    { geometry: new three.PlaneGeometry(GULSHAN_WIDTH, glassWallH + 3.2), matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, parapetH + (glassWallH + 3.2) * 0.5, -roomD + 0.16)) }
  );

  const glassMat = new three.MeshStandardMaterial({
    color: 0x3a2034,
    emissive: 0x1e0e18,
    emissiveIntensity: 0.22,
    transparent: true,
    opacity: 0.11,
    roughness: 0.86,
    metalness: 0.0,
    side: three.DoubleSide,
    depthWrite: false,
  });
  // Add curved barrel glass roof over doorway portico (`z = 0..foyerDepth`) matching `portalEndShape` arch!
  const pSegments = 12;
  for (let s = 0; s < pSegments; s += 1) {
    const a0 = (s / pSegments) * Math.PI;
    const a1 = ((s + 1) / pSegments) * Math.PI;
    const x0 = Math.cos(a0) * porticoHalfW;
    const y0 = 3.05 + Math.sin(a0) * 1.38;
    const x1 = Math.cos(a1) * porticoHalfW;
    const y1 = 3.05 + Math.sin(a1) * 1.38;
    const segW = Math.hypot(x1 - x0, y1 - y0);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    glassParts.push({
      geometry: new three.PlaneGeometry(segW + 0.02, foyerDepth),
      matrix: suiteOriginMat
        .clone()
        .multiply(composeMat(three, (x0 + x1) * 0.5, (y0 + y1) * 0.5, foyerDepth * 0.5, 0, -Math.PI * 0.5, 0))
        .multiply(composeMat(three, 0, 0, 0, 0, 0, ang)),
    });
  }
  const mergedGlass = mergeStaticGeometries(three, glassParts);
  const glassMesh = new three.Mesh(mergedGlass, glassMat);
  glassMesh.frustumCulled = false;
  group.add(glassMesh);
  trackedGeos.push(mergedGlass);
  trackedMats.push(glassMat);

  // Golden-Dusk / Twilight-Rose Sky Gradient Dome & Warm Sunset Crescent
  const nightSkyGeo = new three.SphereGeometry(38, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const nightSkyMat = new three.ShaderMaterial({
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 horizonGold = vec3(0.42, 0.19, 0.24);
        vec3 dustyRose = vec3(0.16, 0.08, 0.18);
        vec3 zenithPlum = vec3(0.03, 0.03, 0.10);
        vec3 col = mix(horizonGold, dustyRose, smoothstep(0.0, 0.28, h));
        col = mix(col, zenithPlum, smoothstep(0.22, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: three.BackSide,
    fog: false,
  });
  const nightSkyMesh = new three.Mesh(nightSkyGeo, nightSkyMat);
  vTmp.set(0, 0, midZ).applyMatrix4(suiteOriginMat);
  nightSkyMesh.position.copy(vTmp);
  nightSkyMesh.frustumCulled = false;
  group.add(nightSkyMesh);
  trackedGeos.push(nightSkyGeo);
  trackedMats.push(nightSkyMat);

  const starCount = isMobile ? 220 : 380;
  const starPos = new Float32Array(starCount * 3);
  let skySeed = 0x4129b;
  const skyRand = () => {
    skySeed = (skySeed * 1664525 + 1013904223) >>> 0;
    return skySeed / 0xffffffff;
  };
  for (let i = 0; i < starCount; i += 1) {
    const theta = skyRand() * Math.PI * 2;
    const phi = 0.12 + skyRand() * 1.15;
    const rad = 33.5;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * rad;
    starPos[i * 3 + 1] = Math.cos(phi) * rad;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * rad;
  }
  const starGeo = new three.BufferGeometry();
  starGeo.setAttribute('position', new three.BufferAttribute(starPos, 3));
  const starMat = new three.PointsMaterial({
    map: textures.mistSpriteTex,
    color: 0xddeaff,
    size: 0.36,
    transparent: true,
    opacity: 0.88,
    fog: false,
    depthWrite: false,
  });
  const starPoints = new three.Points(starGeo, starMat);
  starPoints.position.copy(vTmp);
  starPoints.frustumCulled = false;
  group.add(starPoints);
  trackedGeos.push(starGeo);
  trackedMats.push(starMat);

  const moonDiscGeo = new three.CircleGeometry(1.95, 24);
  const moonDiscMat = new three.MeshBasicMaterial({
    color: 0xcfdcf8,
    transparent: true,
    opacity: 0.9,
    fog: false,
  });
  const moonDisc = new three.Mesh(moonDiscGeo, moonDiscMat);
  vTmp.set(-7.6, 20.5, -18.5).applyMatrix4(suiteOriginMat);
  moonDisc.position.copy(vTmp);
  moonDisc.lookAt(0, 1.72, 0);
  const moonHalo = new three.Mesh(
    new three.PlaneGeometry(14.5, 14.5),
    new three.MeshBasicMaterial({
      map: textures.mistSpriteTex,
      color: 0x6a7ec2,
      transparent: true,
      opacity: 0.36,
      blending: three.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  moonHalo.position.copy(vTmp);
  moonHalo.lookAt(0, 1.72, 0);
  group.add(moonDisc, moonHalo);
  trackedGeos.push(moonDiscGeo, moonHalo.geometry);
  trackedMats.push(moonDiscMat, moonHalo.material as THREE.Material);

  // -------------------------------------------------------------------------
  reportProgress(54);
  await yieldRoomSliceOrAbort(group, materials, sliceBudget, isCancelled, abortGulshan);
  // 2. Curved Wet-Soil Terrain (Extended Flush Into Portico `+2.55m -> -19.0m`),
  //    Wet Slate Flagstone Pathway & Puddles, and Amber Portico/Path Lanterns
  // -------------------------------------------------------------------------
  const fullFloorD = roomD + foyerDepth;
  const fullMidZ = (foyerDepth - roomD) * 0.5;
  const terrainGeo = new three.PlaneGeometry(GULSHAN_WIDTH, fullFloorD, 36, 48);
  terrainGeo.rotateX(-Math.PI * 0.5);
  terrainGeo.translate(0, 0, fullMidZ);
  const tPos = terrainGeo.attributes.position!;
  const tCol = new Float32Array(tPos.count * 3);
  const colSoil = new three.Color(0xffffff);
  const colMossBed = new three.Color(0x28472b);

  for (let i = 0; i < tPos.count; i += 1) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const pcx = evaluateGardenPathCenterX(z);
    const halfPath = getGardenPathHalfWidth(z);
    const dFromPath = Math.abs(x - pcx);

    let y = 0;
    let bedBlend = 0;
    if (z <= -13.4 && Math.abs(x) < 3.6) {
      const poolR = Math.hypot(x / 3.3, (z + 15.1) / 1.8);
      if (poolR < 1.0) {
        y = -0.36 * Math.cos(poolR * Math.PI * 0.5);
      }
    } else if (!isPointOnGardenStone(x, z, 0.22)) {
      const dPlaza = Math.max(0, getDistanceToCourtyard(x, z) - (COURTYARD_RADIUS + 0.22));
      const dPath = Math.max(0, dFromPath - (halfPath + 0.22));
      const dEdge = Math.min(dPlaza, dPath);
      bedBlend = Math.min(1, dEdge / 0.72);
      const undulate = fbm2D(x * 0.45 + 4.1, z * 0.45 + 2.7, 3) * 0.15;
      const sideMound = Math.max(0, Math.abs(x) - 4.8) * 0.08;
      y = bedBlend * (0.05 + undulate + sideMound);
    }
    tPos.setY(i, y);

    tCol[i * 3] = colSoil.r * (1 - bedBlend) + colMossBed.r * bedBlend;
    tCol[i * 3 + 1] = colSoil.g * (1 - bedBlend) + colMossBed.g * bedBlend;
    tCol[i * 3 + 2] = colSoil.b * (1 - bedBlend) + colMossBed.b * bedBlend;
  }
  terrainGeo.setAttribute('color', new three.BufferAttribute(tCol, 3));
  terrainGeo.computeVertexNormals();
  terrainGeo.applyMatrix4(suiteOriginMat);

  const terrainMat = new three.MeshStandardMaterial({
    map: textures.soilAlbedo,
    roughnessMap: textures.soilRoughness,
    normalMap: textures.soilNormal,
    normalScale: new three.Vector2(1.25, 1.25),
    vertexColors: true,
    roughness: 1.0,
    metalness: 0.08,
    emissive: 0x09120b,
    emissiveIntensity: 0.22,
  });
  const terrainMesh = new three.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.frustumCulled = false;
  group.add(terrainMesh);
  trackedGeos.push(terrainGeo);
  trackedMats.push(terrainMat);

  walkableParts.push({
    geometry: new three.BoxGeometry(9.2, 0.12, 16.5),
    matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, -0.05, -5.6)),
  });

  // Rich wet marble S-curve pathway + central circular courtyard plaza + GLSL ripple puddles
  const wetPathway = buildWetStonePathway(three, textures, timeUniform, {
    isMobile,
    suiteOriginMat,
  });
  group.add(wetPathway.group);

  // Remove straight military row of bollards; keep organic staggered stone boulders framing S-curve
  const pathBoulderParts: MergeGeometryPart[] = [];
  const bollardBodyParts: MergeGeometryPart[] = [];
  const bollardGlowParts: MergeGeometryPart[] = [];
  const soilHaloParts: MergeGeometryPart[] = [];

  for (let b = 0; b < 14; b += 1) {
    const side = b % 2 === 0 ? -1 : 1;
    const lz = 1.95 - b * 1.05;
    const pcx = evaluateGardenPathCenterX(lz);
    const pHalf = getGardenPathHalfWidth(lz);
    const bx = pcx + side * (pHalf + 0.36 + (b % 3) * 0.14);
    if (getDistanceToCourtyard(bx, lz) < COURTYARD_RADIUS + 0.28) continue;
    const bGeo = new three.DodecahedronGeometry(0.20 + (b % 3) * 0.04, 1);
    bGeo.scale(1.18, 0.52, 0.96);
    pathBoulderParts.push({
      geometry: bGeo,
      matrix: suiteOriginMat.clone().multiply(composeMat(three, bx, 0.065, lz, (b * 0.7) % Math.PI)),
    });
  }
  // Keep 1 subtle pair of low bronze accents near the far waterfall bend (zero military rows!)
  for (const [lx, lz] of [
    [-1.72, -12.15],
    [1.48, -12.38],
  ] as const) {
    bollardBodyParts.push(
      { geometry: new three.CylinderGeometry(0.042, 0.055, 0.40, 8), matrix: suiteOriginMat.clone().multiply(composeMat(three, lx, 0.20, lz)) },
      { geometry: new three.ConeGeometry(0.092, 0.068, 8), matrix: suiteOriginMat.clone().multiply(composeMat(three, lx, 0.44, lz)) }
    );
    bollardGlowParts.push({
      geometry: new three.CylinderGeometry(0.036, 0.036, 0.09, 8),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, lx, 0.37, lz)),
    });
    soilHaloParts.push({
      geometry: new three.CircleGeometry(1.05, 16),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, lx, 0.044, lz, 0, -Math.PI * 0.5)),
    });
  }

  const bollardBronzeMat = new three.MeshStandardMaterial({ color: 0x3b2d1b, roughness: 0.45, metalness: 0.78 });
  const bollardGlowMat = new three.MeshBasicMaterial({ color: 0xffd78e });
  const soilHaloMat = new three.MeshBasicMaterial({
    map: textures.mistSpriteTex,
    color: 0xffbe68,
    transparent: true,
    opacity: 0.32,
    blending: three.AdditiveBlending,
    depthWrite: false,
  });

  const mergedBollard = mergeStaticGeometries(three, bollardBodyParts);
  const mergedBollardGlow = mergeStaticGeometries(three, bollardGlowParts);
  const mergedHalos = mergeStaticGeometries(three, soilHaloParts);
  group.add(
    new three.Mesh(mergedBollard, bollardBronzeMat),
    new three.Mesh(mergedBollardGlow, bollardGlowMat),
    new three.Mesh(mergedHalos, soilHaloMat)
  );
  trackedGeos.push(mergedBollard, mergedBollardGlow, mergedHalos);
  trackedMats.push(bollardBronzeMat, bollardGlowMat, soilHaloMat);

  // -------------------------------------------------------------------------
  reportProgress(64);
  await yieldRoomSliceOrAbort(group, materials, sliceBudget, isCancelled, abortGulshan);
  // 3. Natural Layered Ridged Mountain Backdrop + Waterfall Cliff & Multi-Layer GLSL Waterfall
  // -------------------------------------------------------------------------
  const buildMountainRidgeMesh = (
    width: number,
    height: number,
    zLocal: number,
    ridgeFreq: number,
    seedOff: number,
    baseColorHex: number,
    mistColorHex: number
  ): THREE.Mesh => {
    const geo = new three.PlaneGeometry(width, height, 34, 14);
    const pos = geo.attributes.position!;
    const vCols = new Float32Array(pos.count * 3);
    const cBase = new three.Color(baseColorHex);
    const cMist = new three.Color(mistColorHex);

    for (let i = 0; i < pos.count; i += 1) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const vNorm = (ly + height * 0.5) / height; // 0 = foot -> 1 = summit
      const xNorm = lx / (width * 0.5);

      const ridgeA = 1 - Math.abs(fbm2D(xNorm * ridgeFreq + seedOff, seedOff * 0.7, 4) * 2 - 1);
      const ridgeB = fbm2D(xNorm * ridgeFreq * 2.1 + 3.4, vNorm * 2.2, 3);
      const peakShape = Math.sin((xNorm * 0.5 + 0.5) * Math.PI);
      const summitY =
        vNorm * height * (0.48 + ridgeA * 0.48 * peakShape + ridgeB * 0.16);
      const depthBump = (1 - vNorm) * 1.4 + ridgeB * 1.65;

      pos.setXYZ(i, lx, summitY, depthBump);
      const mistMix = Math.min(1, vNorm * 0.78 + (1 - ridgeA) * 0.16);
      const fc = cBase.clone().lerp(cMist, mistMix);
      vCols[i * 3] = fc.r;
      vCols[i * 3 + 1] = fc.g;
      vCols[i * 3 + 2] = fc.b;
    }
    geo.setAttribute('color', new three.BufferAttribute(vCols, 3));
    geo.computeVertexNormals();
    geo.applyMatrix4(suiteOriginMat.clone().multiply(composeMat(three, 0, -0.2, zLocal)));

    const mat = new three.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
      emissive: mistColorHex,
      emissiveIntensity: 0.32,
      fog: false,
    });
    trackedGeos.push(geo);
    trackedMats.push(mat);
    const m = new three.Mesh(geo, mat);
    m.frustumCulled = false;
    return m;
  };

  // Progressive deep midnight-indigo & plum-rose misty mountain ridges
  group.add(
    buildMountainRidgeMesh(30, 11.8, -22.2, 2.2, 1.4, 0x110e20, 0x331932),
    buildMountainRidgeMesh(38, 15.2, -26.5, 1.8, 4.9, 0x0b0918, 0x3e1e30)
  );

  // Foreground Mossy Basalt Waterfall Crags
  const rockGeoParts: THREE.BufferGeometry[] = [];
  const makeStratifiedCrag = (
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    detail: number,
    seedOff: number,
    splashZoneStrength: number
  ): void => {
    const g = new three.IcosahedronGeometry(1.0, detail);
    const pos = g.attributes.position!;
    const uvAttr = g.attributes.uv!;
    const vCol = new Float32Array(pos.count * 3);
    const worldMat = suiteOriginMat.clone().multiply(composeMat(three, cx, cy, cz, seedOff * 0.7));

    for (let i = 0; i < pos.count; i += 1) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const n1 = fbm2D(x * 1.9 + seedOff, z * 1.9 + y * 1.4, 3);
      const strata = Math.sin(y * 7.5 + n1 * 2.5) * 0.08;
      const disp = 0.74 + n1 * 0.48 + strata;
      x *= sx * disp;
      y *= sy * disp;
      z *= sz * disp;
      pos.setXYZ(i, x, y, z);
      uvAttr.setXY(i, (x + z) * 0.42, y * 0.48);
    }
    g.computeVertexNormals();
    const norm = g.attributes.normal!;

    for (let i = 0; i < pos.count; i += 1) {
      const ny = norm.getY(i);
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const isMoss = ny > 0.40 && Math.abs(lx) > 0.35 * splashZoneStrength;
      const isWetCorridor = Math.abs(lx + cx) < 2.25 && ly + cy < 5.0;
      if (isWetCorridor && splashZoneStrength > 0.2) {
        vCol[i * 3] = 0.34;
        vCol[i * 3 + 1] = 0.41;
        vCol[i * 3 + 2] = 0.48;
      } else if (isMoss) {
        vCol[i * 3] = 0.30;
        vCol[i * 3 + 1] = 0.58;
        vCol[i * 3 + 2] = 0.29;
      } else {
        vCol[i * 3] = 0.70;
        vCol[i * 3 + 1] = 0.72;
        vCol[i * 3 + 2] = 0.76;
      }
    }
    g.setAttribute('color', new three.BufferAttribute(vCol, 3));
    g.applyMatrix4(worldMat);
    rockGeoParts.push(g);
  };

  makeStratifiedCrag(0, 3.35, -17.35, 3.7, 3.45, 1.85, isMobile ? 2 : 3, 1.1, 1.0);
  makeStratifiedCrag(-2.85, 2.55, -16.95, 2.5, 2.65, 1.75, 2, 3.7, 0.75);
  makeStratifiedCrag(2.95, 2.65, -16.85, 2.55, 2.75, 1.75, 2, 5.4, 0.75);
  makeStratifiedCrag(-5.15, 1.75, -15.75, 2.2, 1.95, 1.9, 2, 7.2, 0.2);
  makeStratifiedCrag(5.15, 1.80, -15.75, 2.25, 2.00, 1.9, 2, 9.1, 0.2);
  makeStratifiedCrag(0.05, 2.58, -16.12, 1.85, 0.58, 1.48, 2, 11.3, 1.0);
  makeStratifiedCrag(0.02, 1.65, -16.48, 1.48, 1.18, 1.18, 2, 13.7, 1.0);
  makeStratifiedCrag(-0.15, 4.78, -16.35, 1.85, 0.52, 0.95, 2, 14.8, 1.0);

  const rimBoulders: readonly [number, number, number, number][] = [
    [-2.85, 0.34, -14.25, 0.72],
    [-2.15, 0.26, -13.55, 0.54],
    [2.85, 0.36, -14.2, 0.76],
    [2.18, 0.25, -13.58, 0.52],
    [-1.42, 0.18, -14.85, 0.42],
    [1.48, 0.20, -14.82, 0.44],
  ];
  for (let i = 0; i < rimBoulders.length; i += 1) {
    const [rxB, ryB, rzB, rsB] = rimBoulders[i]!;
    makeStratifiedCrag(rxB, ryB, rzB, rsB * 1.3, rsB * 0.75, rsB, 1, 20 + i * 2.3, 1.0);
  }
  // Add flat-topped mossy waterfall plunge-pool rim boulders (exact perches for waterfall frogs & pigeon!)
  const flatRockGeoParts: THREE.BufferGeometry[] = [];
  for (const rb of WATERFALL_BOULDER_SPECS) {
    const bg = new three.CylinderGeometry(rb.radiusX * 0.86, rb.radiusX * 1.06, rb.radiusY * 1.8, 9, 2);
    const bPos = bg.attributes.position!;
    for (let i = 0; i < bPos.count; i += 1) {
      const vx = bPos.getX(i);
      const vy = bPos.getY(i);
      const vz = bPos.getZ(i);
      const topFlatten = vy > 0 ? rb.flatTopY - rb.y : vy;
      const scaleZ = rb.radiusZ / Math.max(0.1, rb.radiusX);
      const jit = vy > 0 ? 1.0 : 0.88 + fbm2D(vx * 3.1 + rb.x, vz * 3.1 + rb.z, 2) * 0.24;
      bPos.setXYZ(i, vx * jit, topFlatten, vz * scaleZ * jit);
    }
    bg.computeVertexNormals();
    const vCol = new Float32Array(bg.attributes.position!.count * 3);
    const normAttr = bg.attributes.normal!;
    for (let i = 0; i < bg.attributes.position!.count; i += 1) {
      const isTopMoss = normAttr.getY(i) > 0.52;
      vCol[i * 3] = isTopMoss ? 0.28 : 0.46;
      vCol[i * 3 + 1] = isTopMoss ? 0.58 : 0.50;
      vCol[i * 3 + 2] = isTopMoss ? 0.28 : 0.54;
    }
    bg.setAttribute('color', new three.BufferAttribute(vCol, 3));
    bg.applyMatrix4(suiteOriginMat.clone().multiply(composeMat(three, rb.x, rb.y, rb.z)));
    flatRockGeoParts.push(bg);
  }
  for (const fg of flatRockGeoParts) rockGeoParts.push(fg);

  // 4 Prominent flat-topped wet mossy foreground frog boulders right where straight path meets pool!
  for (const fb of FRONT_FROG_BOULDERS) {
    const baseY = -0.05;
    const height = Math.max(0.18, fb.yTop - baseY);
    const midY = baseY + height * 0.5;
    const fbg = new three.CylinderGeometry(fb.radiusX * 0.88, fb.radiusX * 1.12, height, 10, 2);
    const fbPos = fbg.attributes.position!;
    for (let i = 0; i < fbPos.count; i += 1) {
      const vx = fbPos.getX(i);
      const vy = fbPos.getY(i);
      const vz = fbPos.getZ(i);
      const topFlatten = vy > 0 ? fb.yTop - midY : vy;
      const scaleZ = fb.radiusZ / Math.max(0.1, fb.radiusX);
      const jit = vy > 0.02 ? 0.98 : 0.90 + fbm2D(vx * 3.4 + fb.x, vz * 3.4 + fb.z, 2) * 0.20;
      fbPos.setXYZ(i, vx * jit, topFlatten, vz * scaleZ * jit);
    }
    fbg.computeVertexNormals();
    const fvCol = new Float32Array(fbg.attributes.position!.count * 3);
    const fNorm = fbg.attributes.normal!;
    for (let i = 0; i < fbg.attributes.position!.count; i += 1) {
      const isTopMoss = fNorm.getY(i) > 0.58;
      fvCol[i * 3] = isTopMoss ? 0.27 : 0.42;
      fvCol[i * 3 + 1] = isTopMoss ? 0.62 : 0.47;
      fvCol[i * 3 + 2] = isTopMoss ? 0.30 : 0.52;
    }
    fbg.setAttribute('color', new three.BufferAttribute(fvCol, 3));
    fbg.applyMatrix4(suiteOriginMat.clone().multiply(composeMat(three, fb.x, midY, fb.z)));
    rockGeoParts.push(fbg);
  }

  for (const bp of pathBoulderParts) {
    const g = bp.geometry.clone();
    const pos = g.attributes.position!;
    const vCol = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) {
      vCol[i * 3] = 0.34;
      vCol[i * 3 + 1] = 0.54;
      vCol[i * 3 + 2] = 0.31;
    }
    g.setAttribute('color', new three.BufferAttribute(vCol, 3));
    if (bp.matrix) g.applyMatrix4(bp.matrix);
    rockGeoParts.push(g);
    bp.geometry.dispose();
  }

  const mergedCliffGeo = mergeIndexedGeometries(
    three,
    rockGeoParts.map((g) => ({ geometry: g, matrix: new three.Matrix4() }))
  );

  const cliffMat = new three.MeshStandardMaterial({
    map: textures.cliffAlbedo,
    roughnessMap: textures.cliffRoughness,
    normalMap: textures.cliffNormal,
    normalScale: new three.Vector2(1.15, 1.15),
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.68,
    emissive: 0x0b141e,
    emissiveIntensity: 0.20,
  });
  const cliffMesh = new three.Mesh(mergedCliffGeo, cliffMat);
  cliffMesh.frustumCulled = false;
  cliffMesh.receiveShadow = true;
  freezeStaticMesh(cliffMesh);
  group.add(cliffMesh);
  trackedGeos.push(mergedCliffGeo);
  trackedMats.push(cliffMat);

  obstacleParts.push({
    geometry: new three.BoxGeometry(GULSHAN_WIDTH, 6.5, 5.2),
    matrix: suiteOriginMat.clone().multiply(composeMat(three, 0, 3.25, -16.1)),
  });

  // Clinging cliffside ferns & moss fronds
  const cliffFloraParts: MergeGeometryPart[] = [];
  const cliffGreeneryAnchors: readonly [number, number, number][] = [
    [-2.4, 4.1, -16.1],
    [2.3, 4.2, -16.05],
    [-3.1, 2.7, -15.65],
    [3.0, 2.8, -15.6],
    [-1.7, 2.8, -15.5],
    [1.6, 2.9, -15.48],
    [-4.1, 1.9, -14.8],
    [4.2, 2.0, -14.8],
  ];
  for (const [fx, fy, fz] of cliffGreeneryAnchors) {
    for (let f = 0; f < 5; f += 1) {
      const frond = new three.PlaneGeometry(0.18, 0.62, 1, 2);
      frond.translate(0, 0.31, 0);
      frond.rotateX(0.95);
      frond.rotateY((f / 5) * Math.PI * 2);
      cliffFloraParts.push({
        geometry: frond,
        matrix: suiteOriginMat.clone().multiply(composeMat(three, fx, fy, fz)),
      });
    }
  }
  const cliffFloraMat = new three.MeshStandardMaterial({
    color: 0x224c28,
    roughness: 0.72,
    emissive: 0x091c0e,
    emissiveIntensity: 0.25,
    side: three.DoubleSide,
  });
  const mergedCliffFlora = mergeStaticGeometries(three, cliffFloraParts);
  group.add(new three.Mesh(mergedCliffFlora, cliffFloraMat));
  trackedGeos.push(mergedCliffFlora);
  trackedMats.push(cliffFloraMat);

  // Multi-Layer Curved GLSL Waterfall Ribbons + Frothy Plunge Pond
  const buildCurvedRibbonGeo = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    widthTop: number,
    widthBot: number,
    segsY = 14,
    segsX = 4
  ): THREE.BufferGeometry => {
    const curve = new three.QuadraticBezierCurve3(p0, p1, p2);
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let iy = 0; iy <= segsY; iy += 1) {
      const v = 1 - iy / segsY;
      const pt = curve.getPointAt(iy / segsY);
      const halfSpan = (widthTop + (widthBot - widthTop) * (iy / segsY)) * 0.5;
      for (let ix = 0; ix <= segsX; ix += 1) {
        const u = ix / segsX;
        const arcBow = Math.sin(u * Math.PI) * 0.14;
        verts.push(pt.x + (u - 0.5) * halfSpan * 2, pt.y, pt.z + arcBow);
        uvs.push(u, v);
      }
    }
    const stride = segsX + 1;
    for (let iy = 0; iy < segsY; iy += 1) {
      for (let ix = 0; ix < segsX; ix += 1) {
        const a = iy * stride + ix;
        const b = a + 1;
        const c = (iy + 1) * stride + ix;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new three.BufferGeometry();
    geo.setAttribute('position', new three.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new three.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const upperCoreMat = createWaterfallRibbonMaterial(three, timeUniform, { speedScale: 1.15, foamBias: 0.58, opacityScale: 0.90 });
  const lowerCoreMat = createWaterfallRibbonMaterial(three, timeUniform, { speedScale: 1.32, foamBias: 0.64, opacityScale: 0.92 });
  const outerVeilMat = createWaterfallRibbonMaterial(three, timeUniform, { speedScale: 0.94, foamBias: 0.80, opacityScale: 0.52 });
  trackedMats.push(upperCoreMat, lowerCoreMat, outerVeilMat);

  const streamsGroup = new three.Group();
  const ribbonSpecs: readonly {
    p0: [number, number, number];
    p1: [number, number, number];
    p2: [number, number, number];
    wt: number;
    wb: number;
    mat: THREE.ShaderMaterial;
  }[] = [
    { p0: [-0.62, 5.08, -16.12], p1: [-0.56, 4.18, -15.42], p2: [-0.46, 2.74, -15.32], wt: 0.72, wb: 0.98, mat: upperCoreMat },
    { p0: [0.58, 5.04, -16.10], p1: [0.54, 4.12, -15.45], p2: [0.46, 2.74, -15.35], wt: 0.66, wb: 0.92, mat: upperCoreMat },
    { p0: [-0.88, 2.78, -15.30], p1: [-0.94, 1.65, -14.78], p2: [-0.96, -0.16, -14.72], wt: 0.70, wb: 0.94, mat: lowerCoreMat },
    { p0: [0.04, 2.82, -15.22], p1: [0.05, 1.62, -14.62], p2: [0.06, -0.18, -14.52], wt: 0.96, wb: 1.24, mat: lowerCoreMat },
    { p0: [0.92, 2.76, -15.32], p1: [0.96, 1.64, -14.78], p2: [1.02, -0.16, -14.74], wt: 0.68, wb: 0.92, mat: lowerCoreMat },
    { p0: [-0.02, 2.86, -15.10], p1: [0.02, 1.58, -14.48], p2: [0.02, -0.15, -14.40], wt: 2.10, wb: 2.65, mat: outerVeilMat },
  ];
  for (const r of ribbonSpecs) {
    const rGeo = buildCurvedRibbonGeo(
      new three.Vector3(...r.p0),
      new three.Vector3(...r.p1),
      new three.Vector3(...r.p2),
      r.wt,
      r.wb
    );
    rGeo.applyMatrix4(suiteOriginMat);
    const mesh = new three.Mesh(rGeo, r.mat);
    mesh.frustumCulled = false;
    streamsGroup.add(mesh);
    trackedGeos.push(rGeo);
  }
  group.add(streamsGroup);

  const pondCenterZ = -14.95;
  const pondGeo = new three.PlaneGeometry(6.8, 3.6, 28, 18);
  const pondMat = createPondWaterMaterial(three, timeUniform, [
    new three.Vector2(-0.96, -14.72 - pondCenterZ),
    new three.Vector2(0.06, -14.52 - pondCenterZ),
    new three.Vector2(1.02, -14.74 - pondCenterZ),
  ]);
  const pondMesh = new three.Mesh(pondGeo, pondMat);
  pondMesh.rotation.x = -Math.PI * 0.5;
  vTmp.set(0, -0.055, pondCenterZ).applyMatrix4(suiteOriginMat);
  pondMesh.position.copy(vTmp);
  pondMesh.rotation.z = door.rotY;
  pondMesh.frustumCulled = false;
  group.add(pondMesh);
  trackedGeos.push(pondGeo);
  trackedMats.push(pondMat);

  // Localized Volumetric Mist Sprites (`0.08..0.18` subtle rolling translucency)
  const mistCount = isMobile ? 24 : 36;
  const mistSprites: {
    sprite: THREE.Sprite;
    baseX: number;
    baseY: number;
    baseZ: number;
    speed: number;
    phase: number;
    baseScale: number;
  }[] = [];
  const mistRand = makeRng(0x18a391);
  for (let i = 0; i < mistCount; i += 1) {
    const sMat = new three.SpriteMaterial({
      map: textures.mistSpriteTex,
      color: i % 3 === 0 ? 0xf2bfd0 : 0xfae0d0,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    trackedMats.push(sMat);
    const sprite = new three.Sprite(sMat);
    const onMidShelf = i < mistCount * 0.3;
    const lx = (mistRand() - 0.5) * (onMidShelf ? 2.1 : 3.2);
    const ly = onMidShelf ? 2.65 + mistRand() * 0.45 : 0.14 + mistRand() * 0.65;
    const lz = onMidShelf ? -15.2 + mistRand() * 0.55 : -14.5 + mistRand() * 0.85;
    const wp = new three.Vector3(lx, ly, lz).applyMatrix4(suiteOriginMat);
    const baseScale = onMidShelf ? 0.72 + mistRand() * 0.55 : 0.95 + mistRand() * 0.85;
    sprite.position.copy(wp);
    sprite.scale.setScalar(baseScale);
    group.add(sprite);
    mistSprites.push({
      sprite,
      baseX: wp.x,
      baseY: wp.y,
      baseZ: wp.z,
      speed: 0.55 + mistRand() * 0.55,
      phase: mistRand() * Math.PI * 2,
      baseScale,
    });
  }

  // Sparkling Waterfall Splash Droplets
  const dropCount = isMobile ? 90 : 160;
  const dropPos = new Float32Array(dropCount * 3);
  const dropSeeds: {
    originX: number;
    originY: number;
    originZ: number;
    vx: number;
    vy: number;
    vz: number;
    phase: number;
  }[] = [];
  for (let i = 0; i < dropCount; i += 1) {
    const onShelf = i < dropCount * 0.35;
    const ox = (mistRand() - 0.5) * 2.1;
    const oy = onShelf ? 2.74 : 0.04;
    const oz = onShelf ? -15.18 : -14.55;
    const wp = new three.Vector3(ox, oy, oz).applyMatrix4(suiteOriginMat);
    dropSeeds.push({
      originX: wp.x,
      originY: wp.y,
      originZ: wp.z,
      vx: (mistRand() - 0.5) * 0.9,
      vy: 1.4 + mistRand() * 1.45,
      vz: 0.65 + mistRand() * 0.95,
      phase: mistRand(),
    });
  }
  const dropGeo = new three.BufferGeometry();
  dropGeo.setAttribute('position', new three.BufferAttribute(dropPos, 3));
  const dropMat = new three.PointsMaterial({
    map: textures.mistSpriteTex,
    color: 0xe6f8ff,
    size: 0.068,
    transparent: true,
    opacity: 0.84,
    blending: three.AdditiveBlending,
    depthWrite: false,
  });
  const dropPoints = new three.Points(dropGeo, dropMat);
  dropPoints.frustumCulled = false;
  group.add(dropPoints);
  trackedGeos.push(dropGeo);
  trackedMats.push(dropMat);

  // -------------------------------------------------------------------------
  reportProgress(74);
  await yieldRoomSliceOrAbort(group, materials, sliceBudget, isCancelled, abortGulshan);
  // 4. 15 Sculpted Colorful Trees + GPU Petal Rain + Falling Green Leaves + Carpet + 18 Hero Flowers
  // -------------------------------------------------------------------------
  const trees = buildMohabbateinTrees(three, textures, timeUniform, { isMobile, suiteOriginMat });
  group.add(trees.group);
  for (const [tx, tz, tr] of trees.treeClearings) {
    obstacleParts.push({
      geometry: new three.CylinderGeometry(tr * 0.55, tr * 0.65, 3.2, 8),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, tx, 1.6, tz)),
    });
  }

  const petalRain = buildFallingPetalRain(three, timeUniform, { isMobile, suiteOriginMat });
  group.add(petalRain.mesh);

  const fallingGreenLeaves = buildFallingGreenLeafRain(three, timeUniform, { isMobile, suiteOriginMat });
  group.add(fallingGreenLeaves.mesh);

  const gardenCarpet = buildDenseGardenCarpet(three, textures, timeUniform, { isMobile, suiteOriginMat });
  group.add(gardenCarpet.group);

  // Rukhsar's Redesigned Sanctuary Props: 3 antique-brass rose arches, 2 velvet-marble benches,
  // 4 overflowing lotus urns, 10 grounded brass candle lanterns, and 7 floating pool diyas
  const sanctuaryProps = buildGulshanSanctuaryProps(three, textures, {
    suiteOriginMat,
    isMobile,
  });
  group.add(sanctuaryProps.group);
  for (const [bx, bz, br] of sanctuaryProps.benchClearings) {
    obstacleParts.push({
      geometry: new three.BoxGeometry(br * 1.4, 1.2, br * 0.9),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, bx, 0.6, bz)),
    });
  }
  // Collision keep-out cylinder for the central focal rose sculpture plinth
  obstacleParts.push({
    geometry: new three.CylinderGeometry(0.72, 0.72, 1.4, 12),
    matrix: suiteOriginMat.clone().multiply(composeMat(three, 0.28, 0.7, -6.85)),
  });

  let currentEntries = manifest.flowers;
  let heroGarden = buildHeroFlowerGarden(three, currentEntries, textures, { suiteOriginMat });
  group.add(heroGarden.group);

  const heroFlowerAnchors = heroGarden.nodes.map((n, idx) => ({
    id: `hero-flower-${n.entry.id}`,
    treeId: idx % 2 === 0 ? `hero-west-${Math.floor(idx / 2)}` : `hero-east-${Math.floor(idx / 2)}`,
    x: n.headWorldCenter.x,
    y: n.headWorldCenter.y + 0.08,
    z: n.headWorldCenter.z,
  }));

  let activeWildlifeConfig: GardenWildlifeManifest =
    options?.wildlifeConfig ?? DEFAULT_GARDEN_WILDLIFE_MANIFEST;
  let wildlife = buildGardenWildlife(three, textures, {
    suiteOriginMat,
    wildlifeConfig: activeWildlifeConfig,
    treeBranchPerches: trees.branchPerches,
    heroFlowerAnchors,
  });
  group.add(wildlife.group);
  reportProgress(84);

  // -------------------------------------------------------------------------
  // 4B. Hidden Secret Suspense Flower (`سسپنس پھول`) — Rare Celestial Ivory-Gold
  //     Starlight Lotus-Rose Hybrid (`32` curved volumetric petals, ZERO pre-discovery text!)
  //     Local pos: `[1.08, 0.0, 0.25]` (`~2.35m` past doorway threshold, right straight foreground edge)
  // -------------------------------------------------------------------------
  const SECRET_FLOWER_LOCAL_POS = new three.Vector3(3.18, 0.0, -5.05);
  const secretFlowerRoot = new three.Group();
  secretFlowerRoot.name = 'gulshan-secret-suspense-flower';
  const secretFlowerWorldBase = SECRET_FLOWER_LOCAL_POS.clone().applyMatrix4(suiteOriginMat);
  secretFlowerRoot.position.copy(secretFlowerWorldBase);

  const secretStemMat = new three.MeshStandardMaterial({
    color: 0x265934,
    roughness: 0.56,
    metalness: 0.04,
    emissive: 0x0b1f10,
    emissiveIntensity: 0.25,
  });
  const secretStemCurve = new three.CatmullRomCurve3([
    new three.Vector3(0, 0, 0),
    new three.Vector3(-0.04, 0.28, -0.02),
    new three.Vector3(0.02, 0.56, 0.03),
    new three.Vector3(0.0, 0.74, 0.02),
  ]);
  const secretStemGeo = new three.TubeGeometry(secretStemCurve, 10, 0.017, 6, false);
  const secretStemMesh = new three.Mesh(secretStemGeo, secretStemMat);
  secretFlowerRoot.add(secretStemMesh);

  // Sculpted basal veined leaves
  const secretLeafGeo = new three.PlaneGeometry(0.11, 0.22, 2, 3);
  secretLeafGeo.translate(0, 0.11, 0);
  const slPos = secretLeafGeo.attributes.position!;
  for (let i = 0; i < slPos.count; i += 1) {
    const ly = slPos.getY(i);
    const lx = slPos.getX(i);
    slPos.setX(i, lx * Math.sin(Math.min(1, ly / 0.22) * Math.PI));
    slPos.setZ(i, ly * ly * 1.1);
  }
  secretLeafGeo.computeVertexNormals();
  for (let i = 0; i < 3; i += 1) {
    const lf = new three.Mesh(secretLeafGeo, secretStemMat);
    lf.position.set(0, 0.24 + i * 0.11, 0);
    lf.rotation.set(0.82, i * 2.1, 0.15);
    secretFlowerRoot.add(lf);
  }

  // Head pivot holds 32 curved volumetric petals across 4 concentric whorls + glowing antique-gold heart
  const secretHeadPivot = new three.Group();
  secretHeadPivot.position.set(0.0, 0.75, 0.02);
  secretHeadPivot.rotation.set(0.22, -0.45, 0);
  secretFlowerRoot.add(secretHeadPivot);

  const secretIvoryMat = new three.MeshStandardMaterial({
    color: 0xfff8eb,
    roughness: 0.23,
    metalness: 0.08,
    envMapIntensity: 1.05,
    emissive: 0x5c461f,
    emissiveIntensity: 0.28,
    side: three.DoubleSide,
  });
  const secretGoldRimMat = new three.MeshStandardMaterial({
    color: 0xf7e1b2,
    roughness: 0.19,
    metalness: 0.32,
    envMapIntensity: 1.15,
    emissive: 0x8f6620,
    emissiveIntensity: 0.34,
    side: three.DoubleSide,
  });
  const secretHeartMat = new three.MeshBasicMaterial({
    color: 0xffe396,
  });

  const makeCurvedSecretPetalGeo = (w: number, h: number, cup: number): THREE.BufferGeometry => {
    const g = new three.PlaneGeometry(w, h, 3, 4);
    g.translate(0, h * 0.5, 0);
    const pos = g.attributes.position!;
    for (let i = 0; i < pos.count; i += 1) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const v = Math.max(0, Math.min(1, py / h));
      const taper = Math.sin(Math.pow(v, 0.72) * Math.PI * 0.92);
      const cupped = (px * px) * cup + Math.sin(v * Math.PI) * 0.028;
      pos.setX(i, px * taper * 1.15);
      pos.setZ(i, -cupped + Math.pow(v, 2.1) * 0.032);
    }
    g.computeVertexNormals();
    return g;
  };
  const secretPetalGeoInner = makeCurvedSecretPetalGeo(0.088, 0.135, 3.2);
  const secretPetalGeoMid = makeCurvedSecretPetalGeo(0.118, 0.165, 2.6);
  const secretPetalGeoOuter = makeCurvedSecretPetalGeo(0.138, 0.195, 2.0);
  const secretPetalGeoLotus = makeCurvedSecretPetalGeo(0.125, 0.215, 1.4);

  const secretOuterPivots: { readonly pivot: THREE.Group; readonly baseTiltX: number }[] = [];
  const whorlConfigs: readonly {
    count: number;
    geo: THREE.BufferGeometry;
    mat: THREE.Material;
    tiltX: number;
    radius: number;
    yOff: number;
  }[] = [
    { count: 6, geo: secretPetalGeoInner, mat: secretIvoryMat, tiltX: 0.26, radius: 0.014, yOff: 0.01 },
    { count: 8, geo: secretPetalGeoMid, mat: secretIvoryMat, tiltX: 0.56, radius: 0.032, yOff: 0.005 },
    { count: 10, geo: secretPetalGeoOuter, mat: secretGoldRimMat, tiltX: 0.88, radius: 0.048, yOff: 0.0 },
    { count: 8, geo: secretPetalGeoLotus, mat: secretGoldRimMat, tiltX: 1.18, radius: 0.062, yOff: -0.01 },
  ];
  for (const [wIdx, wc] of whorlConfigs.entries()) {
    for (let i = 0; i < wc.count; i += 1) {
      const piv = new three.Group();
      piv.rotation.y = (i / wc.count) * Math.PI * 2 + wIdx * 0.41;
      const pMesh = new three.Mesh(wc.geo, wc.mat);
      pMesh.position.set(0, wc.yOff, wc.radius);
      pMesh.rotation.x = wc.tiltX;
      piv.add(pMesh);
      secretHeadPivot.add(piv);
      if (wIdx >= 2) {
        secretOuterPivots.push({ pivot: piv, baseTiltX: wc.tiltX });
      }
    }
  }
  const secretHeartGeo = new three.SphereGeometry(0.034, 10, 8);
  const secretHeartMesh = new three.Mesh(secretHeartGeo, secretHeartMat);
  secretHeartMesh.position.y = 0.045;
  secretHeadPivot.add(secretHeartMesh);

  // Two subtle glistening golden dewdrop glints on outer petals
  const dewGeo = new three.SphereGeometry(0.012, 8, 6);
  const dewMat = new three.MeshStandardMaterial({
    color: 0xfff8e6,
    roughness: 0.04,
    metalness: 0.15,
    envMapIntensity: 1.45,
    emissive: 0xffd578,
    emissiveIntensity: 0.65,
  });
  const dewA = new three.Mesh(dewGeo, dewMat);
  dewA.position.set(0.085, 0.042, 0.11);
  const dewB = new three.Mesh(dewGeo, dewMat);
  dewB.position.set(-0.072, 0.056, -0.095);
  secretHeadPivot.add(dewA, dewB);

  // 4 tiny slow-drifting champagne-gold pollen motes (ONLY visible within ~4.2m — subtle fairness clue!)
  const SECRET_CLUE_MOTES = 4;
  const secretCluePos = new Float32Array(SECRET_CLUE_MOTES * 3);
  const secretClueGeo = new three.BufferGeometry();
  secretClueGeo.setAttribute('position', new three.BufferAttribute(secretCluePos, 3));
  const secretClueMat = new three.PointsMaterial({
    map: textures.mistSpriteTex,
    color: 0xffe49e,
    size: 0.068,
    transparent: true,
    opacity: 0.0,
    blending: three.AdditiveBlending,
    depthWrite: false,
  });
  const secretCluePoints = new three.Points(secretClueGeo, secretClueMat);
  secretCluePoints.frustumCulled = false;
  secretFlowerRoot.add(secretCluePoints);

  // 28 pooled champagne-gold upward spiral awakening sparks during climax Phase 1–3
  const SECRET_SPIRAL_COUNT = 28;
  const secretSpiralPos = new Float32Array(SECRET_SPIRAL_COUNT * 3);
  const secretSpiralGeo = new three.BufferGeometry();
  secretSpiralGeo.setAttribute('position', new three.BufferAttribute(secretSpiralPos, 3));
  const secretSpiralMat = new three.PointsMaterial({
    map: textures.mistSpriteTex,
    color: 0xffe08c,
    size: 0.096,
    transparent: true,
    opacity: 0.0,
    blending: three.AdditiveBlending,
    depthWrite: false,
  });
  const secretSpiralPoints = new three.Points(secretSpiralGeo, secretSpiralMat);
  secretSpiralPoints.visible = false;
  secretSpiralPoints.frustumCulled = false;
  group.add(secretSpiralPoints);

  // Priority #1 generous invisible sphere hit-proxy (`radius = 0.34m`) inside `gardenInteractableGroup`
  const secretProxyGeo = new three.SphereGeometry(0.34, 8, 6);
  const secretProxyMat = new three.MeshBasicMaterial({ visible: false, depthWrite: false });
  const secretFlowerProxy = new three.Mesh(secretProxyGeo, secretProxyMat);
  secretFlowerProxy.position.set(
    secretFlowerWorldBase.x,
    secretFlowerWorldBase.y + 0.72,
    secretFlowerWorldBase.z
  );
  secretFlowerProxy.userData = { gulshanWildlifeKind: 'secret-flower' };
  wildlife.gardenInteractableGroup.add(secretFlowerProxy);
  group.add(secretFlowerRoot);

  trackedGeos.push(
    secretStemGeo,
    secretLeafGeo,
    secretPetalGeoInner,
    secretPetalGeoMid,
    secretPetalGeoOuter,
    secretPetalGeoLotus,
    secretHeartGeo,
    dewGeo,
    secretClueGeo,
    secretSpiralGeo,
    secretProxyGeo
  );
  trackedMats.push(
    secretStemMat,
    secretIvoryMat,
    secretGoldRimMat,
    secretHeartMat,
    dewMat,
    secretClueMat,
    secretSpiralMat,
    secretProxyMat
  );

  // Panoramic Single-Frame Climax Camera Pose (`climaxCameraPos` & `climaxLookTarget`)
  const climaxCamWorld = new three.Vector3(0.0, 1.88, 1.05).applyMatrix4(suiteOriginMat);
  const climaxLookWorld = new three.Vector3(0.0, 1.85, -14.8).applyMatrix4(suiteOriginMat);
  const climaxDirTmp = new three.Vector3().subVectors(climaxLookWorld, climaxCamWorld).normalize();
  const climaxTargetYaw = Math.atan2(-climaxDirTmp.x, -climaxDirTmp.z);
  const climaxTargetPitch = Math.asin(Math.max(-0.5, Math.min(0.5, climaxDirTmp.y)));
  let savedClimaxCam: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    fov: number;
  } | null = null;
  let lastClimaxPhaseSeen: string = 'IDLE';
  let climaxChorusPlayed = false;

  // -------------------------------------------------------------------------
  reportProgress(89);
  await yieldRoomSliceOrAbort(group, materials, sliceBudget, isCancelled, abortGulshan);
  // 5. Bio-Luminescent Fireflies ("Jugnu" — unsynchronized soft breathing glow straight from portico!)
  // -------------------------------------------------------------------------
  const fireflyCount = isMobile ? 76 : 120;
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflyCol = new Float32Array(fireflyCount * 3);
  const fireflyBaseCols: [number, number, number][] = [];
  const fireflyBases: {
    bx: number;
    by: number;
    bz: number;
    rx: number;
    ry: number;
    rz: number;
    sp: number;
    ph: number;
  }[] = [];
  const fRand = makeRng(0x74c2b8);
  const fColorA = new three.Color(0xd6ff7a);
  const fColorB = new three.Color(0xffdc68);
  const fColorC = new three.Color(0xffe89e);

  for (let i = 0; i < fireflyCount; i += 1) {
    const inFrontPortico = i < 16;
    const lx = inFrontPortico ? (fRand() - 0.5) * 4.4 : (fRand() - 0.5) * 13.6;
    const ly = 0.55 + fRand() * 3.4;
    const lz = inFrontPortico ? 2.15 - fRand() * 3.2 : -0.4 - fRand() * 16.5;
    const wp = new three.Vector3(lx, ly, lz).applyMatrix4(suiteOriginMat);
    fireflyBases.push({
      bx: wp.x,
      by: wp.y,
      bz: wp.z,
      rx: 0.42 + fRand() * 0.72,
      ry: 0.24 + fRand() * 0.42,
      rz: 0.42 + fRand() * 0.72,
      sp: 0.45 + fRand() * 0.65,
      ph: fRand() * Math.PI * 2,
    });
    fireflyPos[i * 3] = wp.x;
    fireflyPos[i * 3 + 1] = wp.y;
    fireflyPos[i * 3 + 2] = wp.z;
    const fc = i % 3 === 0 ? fColorB : i % 3 === 1 ? fColorA : fColorC;
    fireflyBaseCols.push([fc.r, fc.g, fc.b]);
    fireflyCol[i * 3] = fc.r;
    fireflyCol[i * 3 + 1] = fc.g;
    fireflyCol[i * 3 + 2] = fc.b;
  }
  const fireflyGeo = new three.BufferGeometry();
  fireflyGeo.setAttribute('position', new three.BufferAttribute(fireflyPos, 3));
  fireflyGeo.setAttribute('color', new three.BufferAttribute(fireflyCol, 3));
  const fireflyMat = new three.PointsMaterial({
    map: textures.mistSpriteTex,
    size: 0.145,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: three.AdditiveBlending,
    depthWrite: false,
  });
  const fireflyPoints = new three.Points(fireflyGeo, fireflyMat);
  fireflyPoints.frustumCulled = false;
  group.add(fireflyPoints);
  trackedGeos.push(fireflyGeo);
  trackedMats.push(fireflyMat);

  // -------------------------------------------------------------------------
  reportProgress(93);
  await yieldRoomSliceOrAbort(group, materials, sliceBudget, isCancelled, abortGulshan);
  // 6. Dual-Slot Pooled Cone-Mist Fragrant Plumes + `garden-interaction-state` Engine
  // -------------------------------------------------------------------------
  let interactionState = createGardenInteractionState(currentEntries.map((f) => f.id));
  const initialWishes = options?.wishesManifest ?? DEFAULT_GARDEN_WISHES_MANIFEST;
  const wildlifeInteractionState = createGardenWildlifeInteractionState({
    autoReleaseCameraSec: initialWishes.secretFlower.autoReleaseCameraSec,
  });
  let wishesManifest: GardenWishesManifest = initialWishes;
  let wishesDisposed = false;
  if (typeof fetch === 'function') {
    if (!options?.wishesManifest) {
      void fetchPublicJson('/gulshan-e-gulab/data/garden-wishes.json')
        .then((raw) => {
          if (!wishesDisposed && raw) {
            wishesManifest = normalizeGardenWishesManifest(raw);
            wildlifeInteractionState.climaxState.autoReleaseCameraSec =
              wishesManifest.secretFlower.autoReleaseCameraSec;
          }
        })
        .catch(() => {
          // Retain DEFAULT_GARDEN_WISHES_MANIFEST safely
        });
    }

    if (!options?.wildlifeConfig) {
      void fetchPublicJson('/gulshan-e-gulab/data/garden-wildlife.json')
        .then((raw) => {
          if (wishesDisposed || !raw) return;
          const nextCfg = normalizeGardenWildlifeManifest(raw);
          if (JSON.stringify(nextCfg) === JSON.stringify(activeWildlifeConfig)) return;
          activeWildlifeConfig = nextCfg;
          group.remove(wildlife.group);
          wildlife.dispose();
          wildlife = buildGardenWildlife(three, textures, {
            suiteOriginMat,
            wildlifeConfig: activeWildlifeConfig,
            treeBranchPerches: trees.branchPerches,
            heroFlowerAnchors,
          });
          wildlife.gardenInteractableGroup.add(secretFlowerProxy);
          group.add(wildlife.group);
        })
        .catch(() => {
          // Retain DEFAULT_GARDEN_WILDLIFE_MANIFEST safely
        });
    }
  }

  const CONE_PARTICLE_COUNT = 32;
  const conePool = [0, 1].map(() => {
    const cPos = new Float32Array(CONE_PARTICLE_COUNT * 3);
    const cGeo = new three.BufferGeometry();
    cGeo.setAttribute('position', new three.BufferAttribute(cPos, 3));
    const cMat = new three.PointsMaterial({
      map: textures.mistSpriteTex,
      color: 0xffd7e2,
      size: 0.22,
      transparent: true,
      opacity: 0.0,
      blending: three.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new three.Points(cGeo, cMat);
    pts.visible = false;
    pts.frustumCulled = false;
    group.add(pts);
    trackedGeos.push(cGeo);
    trackedMats.push(cMat);
    reportProgress(96);

  return { pts, geo: cGeo, mat: cMat };
  });

  const scratchOrig = new three.Vector3();
  const scratchTarget = new three.Vector3();
  const projCoordCache = new Map<
    string,
    { ox: number; oy: number; px: number; py: number }
  >();

  const activateFlowerById = (flowerId: string): boolean => {
    // Mutual readability guard: smoothly dismiss any foreground butterfly when opening a hero flower
    if (wildlifeInteractionState.activeButterflyId) {
      dismissActiveButterfly(wildlifeInteractionState);
    }
    const changed = tapGardenFlower(interactionState, flowerId);
    if (changed) {
      heroGarden.triggerFlowerImpulse(flowerId);
    }
    return changed;
  };

  function closeGulshanFlowerText(): boolean {
    const dismissedBf = dismissActiveButterfly(wildlifeInteractionState);
    if (wildlifeInteractionState.pigeonMoment.active) {
      wildlifeInteractionState.pigeonMoment.active = false;
      wildlifeInteractionState.pigeonMoment.remainingSec = 0;
    }
    if (wildlifeInteractionState.koelMoment.active) {
      wildlifeInteractionState.koelMoment.active = false;
      wildlifeInteractionState.koelMoment.remainingSec = 0;
    }
    if (wildlifeInteractionState.frogQuip.active) {
      wildlifeInteractionState.frogQuip.active = false;
      wildlifeInteractionState.frogQuip.remainingSec = 0;
    }
    const retractedFlower = retractAllGardenFlowers(interactionState);
    return dismissedBf || retractedFlower;
  }

  // -------------------------------------------------------------------------
  // 7. Grounded Contact AO Decals (1 batched draw call!) + Balanced Twilight Lighting Rig
  // -------------------------------------------------------------------------
  const aoParts: MergeGeometryPart[] = [];
  for (const fb of FRONT_FROG_BOULDERS) {
    aoParts.push({
      geometry: new three.CircleGeometry(Math.max(fb.radiusX, fb.radiusZ) * 1.48, 16),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, fb.x, 0.015, fb.z, 0, -Math.PI * 0.5)),
    });
  }
  for (const [tx, tz] of trees.treeClearings) {
    aoParts.push({
      geometry: new three.CircleGeometry(1.15, 16),
      matrix: suiteOriginMat.clone().multiply(composeMat(three, tx, 0.02, tz, 0, -Math.PI * 0.5)),
    });
  }
  for (const node of heroGarden.nodes) {
    aoParts.push({
      geometry: new three.CircleGeometry(0.42, 12),
      matrix: composeMat(three, node.rootGroup.position.x, worldRoomFloorY + 0.022, node.rootGroup.position.z, 0, -Math.PI * 0.5),
    });
  }
  if (aoParts.length > 0) {
    const aoGeo = mergeStaticGeometries(three, aoParts);
    for (const p of aoParts) p.geometry.dispose();
    const aoMat = new three.MeshBasicMaterial({
      map: textures.mistSpriteTex,
      color: 0x050a08,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const aoMesh = new three.Mesh(aoGeo, aoMat);
    aoMesh.frustumCulled = false;
    group.add(aoMesh);
    trackedGeos.push(aoGeo);
    trackedMats.push(aoMat);
  }

  const roomLightsGroup = new three.Group();
  roomLightsGroup.name = `room-lights-${door.roomId}`;

  // Deep midnight-indigo ambient fill contrasted against angled cool moonlight & warm amber clusters
  const moonHemi = new three.HemisphereLight(0x5c68a6, 0x2d1824, 0.82);
  const moonDir = new three.DirectionalLight(0xaec6f0, 0.96);
  vTmp.set(-7.8, 14.5, -3.5).applyMatrix4(suiteOriginMat);
  moonDir.position.copy(vTmp);
  const moonTarget = new three.Object3D();
  moonTarget.position.set(0.28, 0, -6.85).applyMatrix4(suiteOriginMat);
  moonDir.target = moonTarget;
  // Soft poetic moonlight shadows on desktop; disabled on mobile for silky FPS
  moonDir.castShadow = !isMobile;
  if (!isMobile) {
    moonDir.shadow.mapSize.set(1024, 1024);
    moonDir.shadow.camera.near = 2;
    moonDir.shadow.camera.far = 38;
    moonDir.shadow.camera.left = -10;
    moonDir.shadow.camera.right = 10;
    moonDir.shadow.camera.top = 12;
    moonDir.shadow.camera.bottom = -12;
    moonDir.shadow.bias = -0.0005;
  }

  vTmp.set(0, 2.65, -13.2).applyMatrix4(suiteOriginMat);
  const roomLight = new three.PointLight(0xc88ba8, 16.0, 16.5, 2.0);
  roomLight.position.copy(vTmp);
  roomLight.castShadow = false;

  vTmp.set(-0.6, 2.25, -4.4).applyMatrix4(suiteOriginMat);
  const warmGardenLight = new three.PointLight(0xffb46e, 14.5, 13.5, 2.0);
  warmGardenLight.position.copy(vTmp);
  warmGardenLight.castShadow = false;

  vTmp.set(-0.3, 1.55, -0.9).applyMatrix4(suiteOriginMat);
  const entryCandleLight = new three.PointLight(0xffb874, 13.5, 11.5, 2.0);
  entryCandleLight.position.copy(vTmp);
  entryCandleLight.castShadow = false;

  roomLightsGroup.add(moonHemi, moonDir, moonTarget, roomLight, warmGardenLight, entryCandleLight);
  group.add(roomLightsGroup);

  function setLightsVisible(visible: boolean): void {
    roomLightsGroup.visible = visible;
    roomLight.visible = visible;
    moonHemi.visible = visible;
    moonDir.visible = visible;
    warmGardenLight.visible = visible;
    entryCandleLight.visible = visible;
  }

  // -------------------------------------------------------------------------
  // 8. Colliders, Hitboxes & Walkable Curved Path Bounds
  // -------------------------------------------------------------------------
  const colliderDummyMat = new three.MeshBasicMaterial();
  const walkableMesh = new three.Mesh(mergeStaticGeometries(three, walkableParts), colliderDummyMat);
  walkableMesh.position.y = floorOffsetY;
  walkableMesh.updateMatrixWorld(true);

  const obstacleMesh = new three.Mesh(mergeStaticGeometries(three, obstacleParts), colliderDummyMat);
  obstacleMesh.position.y = floorOffsetY;
  obstacleMesh.updateMatrixWorld(true);

  const tapBoxGeo = new three.BoxGeometry(1, 1, 1);
  const wallTapHitMat = new three.MeshBasicMaterial({ visible: false });
  const roomExitHitMesh = new three.Mesh(tapBoxGeo, wallTapHitMat);
  roomExitHitMesh.position.set(
    door.x - sinD * 0.08,
    worldRoomFloorY + floorOffsetY + 1.48,
    door.z - cosD * 0.08
  );
  roomExitHitMesh.rotation.y = door.rotY;
  roomExitHitMesh.scale.set(1.58, 2.55, 0.36);
  roomExitHitMesh.userData.roomExitDoorActId = door.actId;
  roomExitHitMesh.updateMatrixWorld(true);

  let wallTapHitMeshes: THREE.Object3D[] = [roomExitHitMesh, ...heroGarden.hitMeshes];
  trackedGeos.push(tapBoxGeo);
  trackedMats.push(colliderDummyMat, wallTapHitMat);

  // Clean single continuous straight corridor collider (zero step seams / zero side-snagging!)
  const walkBoxes: RoomWalkBoundsSpec['boxes'][number][] = [
    { minX: -0.76, maxX: 0.76, minZ: foyerDepth - 0.20, maxZ: foyerDepth + 2.25, isThresholdFoyer: true },
    { minX: -0.72, maxX: 0.72, minZ: -10.60, maxZ: foyerDepth - 0.10 },
    { minX: -1.80, maxX: 1.80, minZ: -12.35, maxZ: -10.25 },
  ];

  const suiteOriginWorld = new three.Vector3(0, 0, 0).applyMatrix4(suiteOriginMat);
  const gulshanWalkBounds: RoomWalkBoundsSpec = {
    actId: door.actId,
    roomId: door.roomId,
    originX: suiteOriginWorld.x,
    originY: suiteOriginWorld.y + floorOffsetY,
    originZ: suiteOriginWorld.z,
    rotY: door.rotY,
    exitDoorLocalX: 0,
    exitDoorLocalZ: foyerDepth,
    boxes: walkBoxes,
  };

  const waterfallFocalWorld = new three.Vector3(0, 1.5, -14.5).applyMatrix4(suiteOriginMat);
  let lastWaterfallDistM = 14.5;
  let nearWaterfall = false;
  let activeAudioEnvelope01 = 0;

  const invSuiteOriginMat = suiteOriginMat.clone().invert();
  const camWorldVec = new three.Vector3();
  const camLocalVec = new three.Vector3();
  let lastStepSampleX: number | null = null;
  let lastStepSampleZ: number | null = null;
  let accumStrideM = 0;
  let footstepCount = 0;
  let isCurrentlyInPuddle = false;
  let lastActiveBfScreen: { readonly x: number; readonly y: number } = { x: 50, y: 50 };

  function update(
    elapsedSec: number,
    dtSec: number,
    camX: number,
    camY: number,
    camZ: number,
    _canAutoTrigger?: boolean,
    camera?: THREE.PerspectiveCamera
  ): void {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    timeUniform.value = elapsedSec;
    camWorldVec.set(camX, camY, camZ);

    // Subtle living candlelight shimmer on warm amber entrance & arch lights
    sanctuaryProps.update(elapsedSec);
    const candleWave = 1.0 + Math.sin(elapsedSec * 5.7) * 0.055 + Math.sin(elapsedSec * 10.3 + 0.8) * 0.03;
    warmGardenLight.intensity = 14.5 * candleWave;
    entryCandleLight.intensity = 13.5 * (1.0 + Math.sin(elapsedSec * 6.4 + 1.5) * 0.06);

    lastWaterfallDistM = Math.hypot(camX - waterfallFocalWorld.x, camZ - waterfallFocalWorld.z);
    nearWaterfall = lastWaterfallDistM <= 5.4;

    // Track real horizontal walking stride strictly when moving inside Gulshan-e-Gulab
    if (lastStepSampleX !== null && lastStepSampleZ !== null && activeAudioEnvelope01 > 0.2) {
      const moveDx = camX - lastStepSampleX;
      const moveDz = camZ - lastStepSampleZ;
      const stepDelta = Math.hypot(moveDx, moveDz);
      if (stepDelta > 0.002 && stepDelta < 0.85) {
        camLocalVec.set(camX, 0, camZ).applyMatrix4(invSuiteOriginMat);
        const puddle = findContainingGardenPuddle(camLocalVec.x, camLocalVec.z);
        isCurrentlyInPuddle = puddle !== null;
        const strideTarget =
          (group.userData as { getFootstepStrideMeters?: () => number }).getFootstepStrideMeters?.() ??
          0.72;
        const res = advanceStrideFootstep(accumStrideM, moveDx, moveDz, strideTarget);
        accumStrideM = res.nextAccumMeters;
        if (res.triggered) {
          footstepCount += 1;
          const pan = footstepCount % 2 === 0 ? -0.18 : 0.18;
          (
            group.userData as {
              onWetFootstep?: (inPuddle: boolean, pan: number) => void;
            }
          ).onWetFootstep?.(isCurrentlyInPuddle, pan);
          if (isCurrentlyInPuddle) {
            wetPathway.triggerStepSplash(camX, camZ, elapsedSec, 1.0);
          }
        }
      }
    }
    lastStepSampleX = camX;
    lastStepSampleZ = camZ;

    // 1. Waterfall mist & droplets
    for (const m of mistSprites) {
      const cyc = (elapsedSec * m.speed + m.phase) % (Math.PI * 2);
      const lift = (Math.sin(cyc) * 0.5 + 0.5) * 0.65;
      m.sprite.position.set(m.baseX + Math.cos(cyc * 0.8) * 0.14, m.baseY + lift, m.baseZ + Math.sin(cyc) * 0.12);
      m.sprite.scale.setScalar(m.baseScale * (0.9 + lift * 0.45));
      m.sprite.material.opacity = 0.08 + 0.10 * Math.sin(cyc * 0.5 + 0.4);
    }

    const dAttr = dropGeo.attributes.position as THREE.BufferAttribute;
    const dArr = dAttr.array as Float32Array;
    for (let i = 0; i < dropCount; i += 1) {
      const d = dropSeeds[i]!;
      const t = (elapsedSec * 1.15 + d.phase) % 1.0;
      const g = 5.4;
      const py = d.originY + d.vy * t - 0.5 * g * t * t;
      dArr[i * 3] = d.originX + d.vx * t;
      dArr[i * 3 + 1] = Math.max(worldRoomFloorY - 0.04, py);
      dArr[i * 3 + 2] = d.originZ + d.vz * t;
    }
    dAttr.needsUpdate = true;

    // 2. Bio-luminescent fireflies with individual unsynchronized breathing brightness cycles
    const curClimaxPhase = wildlifeInteractionState.climaxState.phase;
    const isClimaxLift =
      curClimaxPhase === 'GLIDING' ||
      curClimaxPhase === 'CELEBRATING' ||
      curClimaxPhase === 'REVEALED';
    const fireflyBrightBoost = isClimaxLift ? 1.35 : 1.0;
    const fAttr = fireflyGeo.attributes.position as THREE.BufferAttribute;
    const fColAttr = fireflyGeo.attributes.color as THREE.BufferAttribute;
    const fArr = fAttr.array as Float32Array;
    const fColArr = fColAttr.array as Float32Array;
    for (let i = 0; i < fireflyCount; i += 1) {
      const f = fireflyBases[i]!;
      const bc = fireflyBaseCols[i]!;
      const t = elapsedSec * f.sp + f.ph;
      const liftBonus = isClimaxLift && i < 82 ? ((elapsedSec * 0.42 + f.ph) % 1.0) * 1.4 : 0;
      fArr[i * 3] = f.bx + Math.sin(t) * f.rx;
      fArr[i * 3 + 1] = f.by + Math.sin(t * 1.7 + 0.6) * f.ry + liftBonus;
      fArr[i * 3 + 2] = f.bz + Math.cos(t * 0.85) * f.rz;
      const pulse =
        (0.32 + 0.68 * Math.pow(0.5 + 0.5 * Math.sin(elapsedSec * (1.2 + (i % 5) * 0.25) + f.ph * 2.1), 1.6)) *
        fireflyBrightBoost;
      fColArr[i * 3] = Math.min(1, bc[0] * pulse);
      fColArr[i * 3 + 1] = Math.min(1, bc[1] * pulse);
      fColArr[i * 3 + 2] = Math.min(1, bc[2] * pulse);
    }
    fAttr.needsUpdate = true;
    fColAttr.needsUpdate = true;

    // 2B. Secret Suspense Flower subtle fairness clues + Phase 1-3 spiral sparks
    const distToSecret = Math.hypot(
      camX - secretFlowerWorldBase.x,
      camZ - secretFlowerWorldBase.z
    );
    const clueFade = distToSecret <= 4.2 ? Math.max(0, 1 - distToSecret / 4.2) * 0.72 : 0;
    secretClueMat.opacity = clueFade * (0.65 + 0.35 * Math.sin(elapsedSec * 2.2));
    if (clueFade > 0.01) {
      const scAttr = secretClueGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < SECRET_CLUE_MOTES; i += 1) {
        const cyc = (elapsedSec * 0.26 + i * 0.25) % 1.0;
        const a = elapsedSec * 0.8 + i * 1.57;
        secretCluePos[i * 3] = Math.cos(a) * (0.14 + cyc * 0.14);
        secretCluePos[i * 3 + 1] = 0.78 + cyc * 0.58;
        secretCluePos[i * 3 + 2] = Math.sin(a) * (0.14 + cyc * 0.14);
      }
      scAttr.needsUpdate = true;
    }

    const climaxActiveNow = isClimaxActive(wildlifeInteractionState);
    const unfoldTarget = climaxActiveNow ? 0.24 : 0.0;
    for (const op of secretOuterPivots) {
      const mesh = op.pivot.children[0] as THREE.Mesh | undefined;
      if (mesh) {
        mesh.rotation.x += (op.baseTiltX + unfoldTarget - mesh.rotation.x) * Math.min(1, dt * 3.0);
      }
    }
    secretHeartMat.color.setHex(climaxActiveNow ? 0xfff0b8 : 0xffe396);
    secretGoldRimMat.emissiveIntensity = climaxActiveNow ? 0.58 : 0.34;
    secretHeadPivot.rotation.z = Math.sin(elapsedSec * 1.3) * 0.04;

    if (curClimaxPhase !== lastClimaxPhaseSeen) {
      lastClimaxPhaseSeen = curClimaxPhase;
      if (curClimaxPhase === 'AWAKENING') {
        climaxChorusPlayed = false;
        (
          group.userData as {
            onWildlifeReaction?: (k: 'climaxChime' | 'climaxChorus', p?: number, i?: number) => void;
          }
        ).onWildlifeReaction?.('climaxChime', 0, 0);
      } else if (curClimaxPhase === 'CELEBRATING' && !climaxChorusPlayed) {
        climaxChorusPlayed = true;
        wildlife.triggerClimaxCelebration(camera?.position);
        (
          group.userData as {
            onWildlifeReaction?: (k: 'climaxChime' | 'climaxChorus', p?: number, i?: number) => void;
          }
        ).onWildlifeReaction?.('climaxChorus', 0, 0);
      }
    }

    if (
      curClimaxPhase === 'AWAKENING' ||
      curClimaxPhase === 'GLIDING' ||
      curClimaxPhase === 'CELEBRATING'
    ) {
      secretSpiralPoints.visible = true;
      const spAlpha =
        curClimaxPhase === 'CELEBRATING'
          ? 0.55
          : 0.88;
      secretSpiralMat.opacity = spAlpha;
      const sAttr = secretSpiralGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < SECRET_SPIRAL_COUNT; i += 1) {
        const cyc = (elapsedSec * 0.55 + i / SECRET_SPIRAL_COUNT) % 1.0;
        const a = cyc * Math.PI * 5 + i * 0.4;
        const r = 0.08 + cyc * 0.65;
        secretSpiralPos[i * 3] = secretFlowerWorldBase.x + Math.cos(a) * r;
        secretSpiralPos[i * 3 + 1] = secretFlowerWorldBase.y + 0.78 + cyc * 3.1;
        secretSpiralPos[i * 3 + 2] = secretFlowerWorldBase.z + Math.sin(a) * r;
      }
      sAttr.needsUpdate = true;
    } else {
      secretSpiralPoints.visible = false;
    }

    // 3. Living wildlife (15 unique butterflies + 3 koels + 6 pigeons + 4 swans + 10 songbirds + 7 frogs) + flower sway
    stepGardenWildlifeInteractions(wildlifeInteractionState, dt);
    const wingTriggerDist =
      (group.userData as { getWingTriggerDist?: () => number }).getWingTriggerDist?.() ?? 6.5;
    wildlife.update(
      elapsedSec,
      dt,
      camWorldVec,
      wingTriggerDist,
      (pan) => {
        (group.userData as { onBirdWingFlyby?: (p: number) => void }).onBirdWingFlyby?.(pan);
      },
      (wx, wz) => {
        wetPathway.triggerStepSplash(wx, wz, elapsedSec, 0.58);
      },
      camera,
      wildlifeInteractionState
    );
    heroGarden.update(elapsedSec, dt, interactionState.activeFlowerId);
    if (camera && wildlifeInteractionState.activeButterflyId) {
      lastActiveBfScreen = wildlife.getButterflyScreenPos(
        wildlifeInteractionState.activeButterflyId,
        camera
      );
    }

    // 4. Advance multi-slot Hero Flower state machine & update 3D cone plumes + screen coords
    stepGardenInteractionState(interactionState, dt);
    const nonClosed = listNonClosedFlowerSlots(interactionState);

    for (let slotIdx = 0; slotIdx < conePool.length; slotIdx += 1) {
      conePool[slotIdx]!.pts.visible = false;
    }

    let coneCursor = 0;
    for (const slot of nonClosed) {
      const node = heroGarden.nodes.find((n) => n.entry.id === slot.id);
      if (!node) continue;

      const eased = 1 - Math.pow(1 - slot.progress, 2.4);
      const origin = node.headWorldCenter;

      if (coneCursor < conePool.length && slot.progress > 0.008) {
        const plume = conePool[coneCursor]!;
        coneCursor += 1;
        plume.pts.visible = true;
        plume.mat.color.set(node.entry.glowHex);
        plume.mat.opacity = Math.min(0.84, eased * 0.86);
        const cAttr = plume.geo.attributes.position as THREE.BufferAttribute;
        const cArr = cAttr.array as Float32Array;
        const topHeight = 1.06;
        for (let i = 0; i < CONE_PARTICLE_COUNT; i += 1) {
          const rank = i / (CONE_PARTICLE_COUNT - 1);
          const hFrac = rank * eased;
          const spiralAng = rank * 11.5 + elapsedSec * 1.85;
          const coneRad = 0.02 + Math.pow(hFrac, 1.15) * 0.42;
          const mistSpreadY = topHeight * hFrac + Math.sin(elapsedSec * 1.9 + i) * 0.026 * hFrac;
          cArr[i * 3] = origin.x + Math.cos(spiralAng) * coneRad;
          cArr[i * 3 + 1] = origin.y + mistSpreadY;
          cArr[i * 3 + 2] = origin.z + Math.sin(spiralAng) * coneRad;
        }
        cAttr.needsUpdate = true;
      }

      if (camera) {
        let ox = 50;
        let oy = 60;
        let px = 50;
        let py = 36;
        scratchOrig.copy(origin).project(camera);
        if (scratchOrig.z > -1 && scratchOrig.z < 1) {
          ox = Math.max(8, Math.min(92, ((scratchOrig.x + 1) * 0.5) * 100));
          oy = Math.max(12, Math.min(88, ((1 - scratchOrig.y) * 0.5) * 100));
        }
        scratchTarget.copy(origin);
        scratchTarget.y += 1.02 * eased;
        scratchTarget.x += Math.sin(elapsedSec * 1.1 + node.phase) * 0.03 * eased;
        scratchTarget.project(camera);
        if (scratchTarget.z > -1 && scratchTarget.z < 1) {
          const rawX = ((scratchTarget.x + 1) * 0.5) * 100;
          const rawY = ((1 - scratchTarget.y) * 0.5) * 100;
          px = Math.max(22, Math.min(78, rawX));
          py = Math.max(16, Math.min(74, rawY));
        }
        projCoordCache.set(slot.id, { ox, oy, px, py });
      }
    }
  }

  function handleRoomInteract(userData: Record<string, unknown>): boolean {
    const fId = userData.gulshanFlowerId;
    if (typeof fId === 'string') {
      return activateFlowerById(fId);
    }
    return false;
  }

  /**
   * Pointer-up ONLY (drag < 8px) exact 5-tier Tap Priority Order:
   * 1. Secret Suspense Flower (hook slot ready for Part 4)
   * 2. Active Close-Up Foreground Butterfly (tap again releases smoothly back early)
   * 3. Interactive Wildlife Proxies (15 butterflies now; Swans/Pigeons/Koels/Sparrows/Frogs wired for Part 3)
   * 4. Regular Hero Story Flowers & exit silver door
   * 5. Ground TapToWalkNavigator (returns null so caller walks only when tiers 1-4 missed)
   */
  function handleRoomRayTap(
    raycaster: THREE.Raycaster,
    camera: THREE.PerspectiveCamera
  ): string | null {
    const reactAudio = (
      kind: 'koel' | 'pigeon' | 'swan' | 'sparrow' | 'parakeet' | 'bulbul' | 'sunbird' | 'frog' | 'birdWings' | 'waterRipple',
      pan = 0,
      index = 0
    ) => {
      (
        group.userData as {
          onWildlifeReaction?: (
            k: 'koel' | 'pigeon' | 'swan' | 'sparrow' | 'parakeet' | 'bulbul' | 'sunbird' | 'frog' | 'birdWings' | 'waterRipple',
            p?: number,
            i?: number
          ) => void;
        }
      ).onWildlifeReaction?.(kind, pan, index);
    };

    wildlife.gardenInteractableGroup.updateMatrixWorld(true);

    // Tier 1: Secret Suspense Flower (Priority #1 generous sphere proxy)
    if (wishesManifest.secretFlower.enabled && !isClimaxActive(wildlifeInteractionState)) {
      const secretHits = raycaster.intersectObject(secretFlowerProxy, false);
      if (secretHits.length > 0) {
        retractAllGardenFlowers(interactionState);
        // Save exact standing camera pose cleanly so Continue Exploring returns here
        const euler = new three.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
        savedClimaxCam = {
          x: camera.position.x,
          y: camera.position.y,
          z: camera.position.z,
          yaw: euler.y,
          pitch: euler.x,
          fov: camera.fov,
        };
        triggerSecretFlowerClimax(
          wildlifeInteractionState,
          wishesManifest.secretFlower.autoReleaseCameraSec
        );
        return '__gulshan_secret_flower__';
      }
    }

    // Tier 2: Active Close-Up Foreground Butterfly (tap again to release smoothly)
    const activeBfProxy = wildlife.getActiveButterflyHitProxy(
      wildlifeInteractionState.activeButterflyId
    );
    if (activeBfProxy) {
      const activeHits = raycaster.intersectObject(activeBfProxy, false);
      if (activeHits.length > 0) {
        dismissActiveButterfly(wildlifeInteractionState);
        return '__gulshan_butterfly_dismiss__';
      }
    }

    // Tier 3: Interactive Wildlife Proxies (24 bf, 4 swans, 8 pigeons, 3 koels, 4 parakeets, 4 bulbuls, 4 sunbirds, 18 sparrows, 7 frogs)
    const wildlifeTargets: THREE.Object3D[] = [
      ...wildlife.butterflyHitProxies,
      ...wildlife.swanHitProxies,
      ...wildlife.pigeonHitProxies,
      ...wildlife.koelHitProxies,
      ...wildlife.parakeetHitProxies,
      ...wildlife.bulbulHitProxies,
      ...wildlife.sunbirdHitProxies,
      ...wildlife.sparrowHitProxies,
      ...wildlife.frogHitProxies,
    ];
    if (wildlifeTargets.length > 0) {
      const wHits = raycaster.intersectObjects(wildlifeTargets, false);
      const hitObj = wHits[0]?.object;
      if (hitObj) {
        const kind = hitObj.userData?.gulshanWildlifeKind;
        const hitPan = Math.max(-0.85, Math.min(0.85, (hitObj.position.x - camera.position.x) * 0.16));

        if (kind === 'butterfly') {
          const bfId = hitObj.userData?.gulshanButterflyId;
          const wishId = hitObj.userData?.gulshanWishId;
          if (typeof bfId === 'string') {
            const wish = resolveButterflyWish(wishesManifest, typeof wishId === 'string' ? wishId : bfId);
            retractAllGardenFlowers(interactionState);
            const changed = triggerButterflyTap(wildlifeInteractionState, {
              butterflyId: bfId,
              wishId: wish.id,
              text: wish.text,
              lang: wish.lang,
              badge: wish.badge,
              colorHex: wish.colorHex,
            });
            if (changed) return `__gulshan_butterfly_${bfId}__`;
          }
        } else if (kind === 'swan') {
          // Strict ZERO text romantic swan convergence + heart ripple
          if (triggerSwanTap(wildlifeInteractionState)) {
            reactAudio('waterRipple', hitPan, 0);
            reactAudio('swan', hitPan, 0);
            return '__gulshan_swan_heart__';
          }
          return '__gulshan_swan_busy__';
        } else if (kind === 'pigeon') {
          const pgId = String(hitObj.userData?.gulshanPigeonId ?? 'pigeon-fly-1');
          const pgIdx = Number(hitObj.userData?.gulshanPigeonIndex ?? 0);
          const wish = resolvePigeonWish(wishesManifest, pgIdx);
          retractAllGardenFlowers(interactionState);
          if (
            triggerPigeonTap(wildlifeInteractionState, {
              pigeonId: pgId,
              wishId: wish.id,
              text: wish.text,
              lang: wish.lang,
            })
          ) {
            wildlife.triggerPigeonFlybyGroup(pgId, camera.position);
            reactAudio('birdWings', hitPan, pgIdx);
            reactAudio('pigeon', hitPan, pgIdx);
            return `__gulshan_pigeon_${pgId}__`;
          }
        } else if (kind === 'koel') {
          const klId = String(hitObj.userData?.gulshanKoelId ?? 'koel-1');
          const klIdx = Number(hitObj.userData?.gulshanKoelIndex ?? 0);
          const wish = resolveKoelWish(wishesManifest, klIdx);
          retractAllGardenFlowers(interactionState);
          if (
            triggerKoelTap(wildlifeInteractionState, {
              koelId: klId,
              wishId: wish.id,
              text: wish.text,
              lang: wish.lang,
            })
          ) {
            wildlife.triggerKoelTribute(klId, camera.position);
            reactAudio('koel', hitPan, klIdx);
            return `__gulshan_koel_${klId}__`;
          }
        } else if (kind === 'parakeet') {
          const pkId = String(hitObj.userData?.gulshanParakeetId ?? 'parakeet-1');
          const pkIdx = Number(hitObj.userData?.gulshanParakeetIndex ?? 0);
          const wish = resolveParakeetWish(wishesManifest, pkIdx);
          retractAllGardenFlowers(interactionState);
          if (
            activeWildlifeConfig.parakeets.showText &&
            triggerParakeetTap(wildlifeInteractionState, {
              parakeetId: pkId,
              wishId: wish.id,
              text: wish.text,
              lang: wish.lang,
            })
          ) {
            wildlife.triggerParakeetFlutter(pkId);
            reactAudio('parakeet', hitPan, pkIdx);
            reactAudio('birdWings', hitPan, pkIdx);
            return `__gulshan_parakeet_${pkId}__`;
          }
          wildlife.triggerParakeetFlutter(pkId);
          reactAudio('parakeet', hitPan, pkIdx);
          reactAudio('birdWings', hitPan, pkIdx);
          return `__gulshan_parakeet_${pkId}__`;
        } else if (kind === 'bulbul') {
          // Strict ZERO text melodic bulbul hop to another tree perch
          const bbId = String(hitObj.userData?.gulshanBulbulId ?? 'bulbul-1');
          const bbIdx = Number(hitObj.userData?.gulshanBulbulIndex ?? 0);
          wildlife.triggerBulbulHop(bbId);
          reactAudio('bulbul', hitPan, bbIdx);
          reactAudio('birdWings', hitPan, bbIdx);
          return `__gulshan_bulbul_${bbId}__`;
        } else if (kind === 'sunbird') {
          // Strict ZERO text iridescent sunbird dart to another bloom
          const sbId = String(hitObj.userData?.gulshanSunbirdId ?? 'sunbird-1');
          const sbIdx = Number(hitObj.userData?.gulshanSunbirdIndex ?? 0);
          wildlife.triggerSunbirdDart(sbId);
          reactAudio('sunbird', hitPan, sbIdx);
          return `__gulshan_sunbird_${sbId}__`;
        } else if (kind === 'sparrow') {
          // Strict ZERO text playful cross-tree sparrow hop
          const spId = String(hitObj.userData?.gulshanSparrowId ?? 'songbird-fly-1');
          const spIdx = Number(hitObj.userData?.gulshanSparrowIndex ?? 0);
          const perchInfo = wildlife.getSparrowPerchInfo(spId) ?? {
            perchIndex: 0,
            treeId: 'blossom-nw',
          };
          const hop = triggerSparrowHop(wildlifeInteractionState, {
            birdId: spId,
            currentPerchIndex: perchInfo.perchIndex,
            currentTreeId: perchInfo.treeId,
            availablePerches: wildlife.sparrowTreePerches,
            rand01: ((spIdx * 0.37 + performance.now() * 0.001) % 1 + 1) % 1,
          });
          if (hop) {
            wildlife.triggerSparrowCrossTreeHop(spId, hop.targetPerchIndex, hop.targetTreeId);
            reactAudio('sparrow', hitPan, spIdx);
            reactAudio('birdWings', hitPan, spIdx);
            return `__gulshan_sparrow_${spId}__`;
          }
        } else if (kind === 'frog') {
          const frId = String(hitObj.userData?.gulshanFrogId ?? 'frog-wf-1');
          const frIdx = Number(hitObj.userData?.gulshanFrogIndex ?? 0);
          const wish = resolveFrogWish(wishesManifest, frIdx);
          retractAllGardenFlowers(interactionState);
          if (
            triggerFrogTap(wildlifeInteractionState, {
              frogId: frId,
              wishId: wish.id,
              text: wish.text,
              lang: wish.lang,
            })
          ) {
            wildlife.triggerFrogQuipHop(frId);
            reactAudio('frog', hitPan, frIdx);
            return `__gulshan_frog_${frId}__`;
          }
        }
      }
    }

    // Tier 4: Regular Hero Story Flowers & silver exit doorway
    const roomHits = raycaster.intersectObjects(wallTapHitMeshes, false);
    const firstRoomHit = roomHits[0]?.object;
    if (firstRoomHit) {
      const exitActId = firstRoomHit.userData?.roomExitDoorActId;
      if (typeof exitActId === 'string') {
        return `__exit_door__:${exitActId}`;
      }
      const fId = firstRoomHit.userData?.gulshanFlowerId;
      if (typeof fId === 'string' && activateFlowerById(fId)) {
        return fId;
      }
    }

    // Tier 5: Nothing interactive hit -> caller proceeds with ground TapToWalkNavigator
    return null;
  }

  function getGulshanHudSnapshot(): GulshanConservatoryHudSnapshot {
    const nonClosed = listNonClosedFlowerSlots(interactionState);
    const activeMessages: GulshanActiveMistMessage[] = [];
    for (const slot of nonClosed) {
      const node = heroGarden.nodes.find((n) => n.entry.id === slot.id);
      if (!node) continue;
      const coords = projCoordCache.get(slot.id) ?? { ox: 50, oy: 60, px: 50, py: 36 };
      activeMessages.push({
        flowerId: slot.id,
        entry: node.entry,
        flowerPhase: toHudPhase(slot.state),
        coneProgress01: Number(slot.progress.toFixed(3)),
        projectedX: Number(coords.px.toFixed(2)),
        projectedY: Number(coords.py.toFixed(2)),
        flowerOriginX: Number(coords.ox.toFixed(2)),
        flowerOriginY: Number(coords.oy.toFixed(2)),
      });
    }

    const primaryMsg =
      (interactionState.activeFlowerId
        ? activeMessages.find((m) => m.flowerId === interactionState.activeFlowerId)
        : null) ??
      activeMessages[0] ??
      null;

    const activeWishMsg = getActiveGardenWishMessage(wildlifeInteractionState);
    const hideHeroForWish = activeWishMsg !== null;

    reportProgress(96);

  return {
      active: true,
      roomTitleUrdu: manifest.roomTitleUrdu || GULSHAN_TITLE_URDU,
      activeFlowerId: hideHeroForWish ? null : (primaryMsg?.flowerId ?? null),
      flowerPhase: hideHeroForWish ? 'idle' : (primaryMsg?.flowerPhase ?? 'idle'),
      coneProgress01: hideHeroForWish ? 0 : (primaryMsg?.coneProgress01 ?? 0),
      projectedX: primaryMsg?.projectedX ?? 50,
      projectedY: primaryMsg?.projectedY ?? 50,
      flowerOriginX: primaryMsg?.flowerOriginX ?? 50,
      flowerOriginY: primaryMsg?.flowerOriginY ?? 60,
      activeEntry: hideHeroForWish ? null : (primaryMsg?.entry ?? null),
      activeMessages: hideHeroForWish ? [] : activeMessages,
      nearWaterfall,
      waterfallDistM: Number(lastWaterfallDistM.toFixed(2)),
      audioEnvelope01: activeAudioEnvelope01,
      heroFlowerCount: currentEntries.length,
      butterflyCount: wildlife.butterflyCount,
      koelCount: wildlife.koelCount,
      pigeonCount: wildlife.pigeonCount,
      parakeetCount: wildlife.parakeetCount,
      bulbulCount: wildlife.bulbulCount,
      sunbirdCount: wildlife.sunbirdCount,
      swanCount: wildlife.swanCount,
      sparrowCount: wildlife.sparrowCount,
      frogCount: wildlife.frogCount,
      footstepCount,
      inPuddle: isCurrentlyInPuddle,
      activeWishMessage: activeWishMsg,
      activeButterflyId: wildlifeInteractionState.activeButterflyId,
      activeButterflyPhase: wildlifeInteractionState.activeButterflyPhase,
      activeButterflyScreenX: lastActiveBfScreen.x,
      activeButterflyScreenY: lastActiveBfScreen.y,
      climaxPhase: wildlifeInteractionState.climaxState.phase,
      climaxElapsedSec: Number(wildlifeInteractionState.climaxState.totalElapsedSec.toFixed(2)),
      climaxHeadlineUrdu: wishesManifest.secretFlower.climaxHeadlineUrdu,
      climaxSublineUrdu: wishesManifest.secretFlower.climaxSublineUrdu,
      climaxSublineEn: wishesManifest.secretFlower.climaxSublineEn,
      climaxReplayLabel: wishesManifest.secretFlower.replayLabel,
      climaxContinueLabel: wishesManifest.secretFlower.continueLabel,
      climaxCameraReleased: wildlifeInteractionState.climaxState.cameraReleased,
    };
  }

  function getGulshanCameraPose(): {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yaw: number;
    readonly pitch: number;
    readonly fov: number;
  } | null {
    const cs = wildlifeInteractionState.climaxState;
    if (cs.phase === 'IDLE' || cs.phase === 'AWAKENING' || !savedClimaxCam) {
      return null;
    }
    if (cs.phase === 'REVEALED' && cs.cameraReleased) {
      return null;
    }
    const isPortrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
    const targetFov = isPortrait ? 76 : 60;

    const shortestYaw = (fromY: number, toY: number, t: number): number => {
      let d = toY - fromY;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return fromY + d * t;
    };

    if (cs.phase === 'GLIDING') {
      const t = Math.max(0, Math.min(1, cs.phaseElapsedSec / 2.6));
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      reportProgress(96);

  return {
        x: savedClimaxCam.x + (climaxCamWorld.x - savedClimaxCam.x) * e,
        y: savedClimaxCam.y + (climaxCamWorld.y - savedClimaxCam.y) * e + Math.sin(t * Math.PI) * 0.28,
        z: savedClimaxCam.z + (climaxCamWorld.z - savedClimaxCam.z) * e,
        yaw: shortestYaw(savedClimaxCam.yaw, climaxTargetYaw, e),
        pitch: savedClimaxCam.pitch + (climaxTargetPitch - savedClimaxCam.pitch) * e,
        fov: savedClimaxCam.fov + (targetFov - savedClimaxCam.fov) * e,
      };
    }
    if (cs.phase === 'RETURNING') {
      const t = Math.max(0, Math.min(1, cs.phaseElapsedSec / 1.4));
      const e = t * t * (3 - 2 * t);
      reportProgress(96);

  return {
        x: climaxCamWorld.x + (savedClimaxCam.x - climaxCamWorld.x) * e,
        y: climaxCamWorld.y + (savedClimaxCam.y - climaxCamWorld.y) * e,
        z: climaxCamWorld.z + (savedClimaxCam.z - climaxCamWorld.z) * e,
        yaw: shortestYaw(climaxTargetYaw, savedClimaxCam.yaw, e),
        pitch: climaxTargetPitch + (savedClimaxCam.pitch - climaxTargetPitch) * e,
        fov: targetFov + (savedClimaxCam.fov - targetFov) * e,
      };
    }
    reportProgress(96);

  return {
      x: climaxCamWorld.x,
      y: climaxCamWorld.y,
      z: climaxCamWorld.z,
      yaw: climaxTargetYaw,
      pitch: climaxTargetPitch,
      fov: targetFov,
    };
  }

  function replayGulshanClimax(): boolean {
    climaxChorusPlayed = false;
    lastClimaxPhaseSeen = 'IDLE';
    return replaySecretFlowerClimax(wildlifeInteractionState);
  }

  function continueFromGulshanClimax(): boolean {
    return continueFromSecretFlowerClimax(wildlifeInteractionState);
  }

  function updateManifest(nextManifest: GulshanFlowersManifest): void {
    if (nextManifest.flowers.length === 0) return;
    currentEntries = nextManifest.flowers;
    group.remove(heroGarden.group);
    heroGarden.dispose();
    heroGarden = buildHeroFlowerGarden(three, currentEntries, textures, { suiteOriginMat });
    group.add(heroGarden.group);
    wallTapHitMeshes = [roomExitHitMesh, ...heroGarden.hitMeshes];
    interactionState = createGardenInteractionState(currentEntries.map((f) => f.id));
    projCoordCache.clear();
  }

  function setExitDoorOpenProgress(progress: number): void {
    const p = Math.max(0, Math.min(1, progress));
    const swing = p * 1.68;
    leftExitLeaf.rotation.y = door.rotY + swing;
    rightExitLeaf.rotation.y = door.rotY - swing;
  }

  function setExitDoorVisible(visible: boolean): void {
    leftExitLeaf.visible = visible;
    rightExitLeaf.visible = visible;
    hallVistaGroup.visible = visible;
  }

  function onRoomEnter(): void {
    activeAudioEnvelope01 = 1.0;
    accumStrideM = 0;
    lastStepSampleX = null;
    lastStepSampleZ = null;
    resetGardenInteractionState(interactionState);
    resetGardenWildlifeInteractionState(wildlifeInteractionState);
    wildlife.resetInteractionVisuals();
    projCoordCache.clear();
  }

  function onRoomExit(): void {
    activeAudioEnvelope01 = 0;
    accumStrideM = 0;
    isCurrentlyInPuddle = false;
    lastStepSampleX = null;
    lastStepSampleZ = null;
    savedClimaxCam = null;
    climaxChorusPlayed = false;
    lastClimaxPhaseSeen = 'IDLE';
    secretSpiralPoints.visible = false;
    resetGardenInteractionState(interactionState);
    resetGardenWildlifeInteractionState(wildlifeInteractionState);
    wildlife.resetInteractionVisuals();
    projCoordCache.clear();
    for (const c of conePool) c.pts.visible = false;
  }

  const wallTapTargets: WallTapTargetSpec[] = [];
  const frontFrogBouldersWorld = FRONT_FROG_BOULDERS.map((fb) => {
    const wp = new three.Vector3(fb.x, fb.yTop, fb.z).applyMatrix4(suiteOriginMat);
    reportProgress(96);

  return {
      id: fb.id,
      x: Number(wp.x.toFixed(3)),
      yTop: Number(wp.y.toFixed(3)),
      z: Number(wp.z.toFixed(3)),
    };
  });
  group.userData.frontFrogBoulders = FRONT_FROG_BOULDERS;
  group.userData.frontFrogBouldersWorld = frontFrogBouldersWorld;
  group.userData.treeCount = trees.treeCount;
  group.userData.treeBranchPerches = trees.branchPerches;
  group.userData.treeBranchPerchesWorld = trees.branchPerchesWorld;
  group.userData.updateGulshanManifest = updateManifest;
  group.userData.triggerKoelCallVisual = (birdIndex: number, durationSec: number) =>
    wildlife.triggerKoelCallVisual(birdIndex, durationSec);
  group.userData.triggerFrogCroakVisual = (frogIndex: number, durationSec: number) =>
    wildlife.triggerFrogCroakVisual(frogIndex, durationSec);
  group.userData.triggerSongbirdChirpVisual = (birdIndex: number, durationSec: number) =>
    wildlife.triggerSongbirdChirpVisual(birdIndex, durationSec);
  group.userData.setAudioEnvelope = (env01: number) => {
    activeAudioEnvelope01 = env01;
  };

  function dispose(): void {
    doorwaySurround.dispose();
    wishesDisposed = true;
    resetGardenWildlifeInteractionState(wildlifeInteractionState);
    wildlife.resetInteractionVisuals();
    for (const g of trackedGeos) g.dispose();
    for (const m of trackedMats) m.dispose();
    wetPathway.dispose();
    trees.dispose();
    petalRain.dispose();
    fallingGreenLeaves.dispose();
    gardenCarpet.dispose();
    sanctuaryProps.dispose();
    heroGarden.dispose();
    wildlife.dispose();
    textures.dispose();
    walkableMesh.geometry.dispose();
    obstacleMesh.geometry.dispose();
    moonHemi.dispose();
    moonDir.dispose();
    roomLight.dispose();
    warmGardenLight.dispose();
    entryCandleLight.dispose();
  }

  reportProgress(96);

  return {
    actId: door.actId,
    roomId: door.roomId,
    group,
    roomLight,
    floorY: worldRoomFloorY + floorOffsetY,
    getWalkableObjects: () => [walkableMesh],
    getObstacleObjects: () => [obstacleMesh],
    getWallTapHitMeshes: () => wallTapHitMeshes,
    getWallTapTargets: () => wallTapTargets,
    getWalkBounds: () => gulshanWalkBounds,
    setLightsVisible,
    setExitDoorOpenProgress,
    setExitDoorVisible,
    update,
    handleRoomInteract,
    handleRoomRayTap,
    getGulshanHudSnapshot,
    getGulshanCameraPose,
    closeGulshanFlowerText,
    replayGulshanClimax,
    continueFromGulshanClimax,
    onRoomEnter,
    onRoomExit,
    dispose,
  };
}
