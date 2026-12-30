import type * as THREE from 'three';
import {
  type GardenWildlifeInteractionState,
  type SparrowPerchNode,
} from '@core/garden-wildlife-interactions';
import {
  buildFrogSpecs,
  buildSwanSpecs,
  type KoelSex,
} from '@core/garden-wildlife-paths';
import {
  createWildlifeSchedulerPool,
  DEFAULT_GARDEN_WILDLIFE_MANIFEST,
  forceDepartWildlifeAgent,
  sampleScheduledAgentPosition,
  stepWildlifeAgent,
  type GardenWildlifeManifest,
  type WildlifeAgentSchedule,
  type WildlifeAnchor,
  type WildlifeSchedulerPool,
} from '@core/garden-wildlife-scheduler';
import { findContainingGardenPuddle, PLUNGE_POOL_WATER_Y } from '@core/garden-path-layout';
import type { ThreeNamespace } from './room-types';
import type { TreeBranchPerchAnchor } from './gulshan-botanical-builder';
import { createHeartRippleMaterial, type GulshanTextureBundle } from './gulshan-shaders';

export interface GardenWildlifeSystem {
  readonly group: THREE.Group;
  readonly gardenInteractableGroup: THREE.Group;
  readonly butterflyHitProxies: readonly THREE.Object3D[];
  readonly swanHitProxies: readonly THREE.Object3D[];
  readonly pigeonHitProxies: readonly THREE.Object3D[];
  readonly koelHitProxies: readonly THREE.Object3D[];
  readonly parakeetHitProxies: readonly THREE.Object3D[];
  readonly bulbulHitProxies: readonly THREE.Object3D[];
  readonly sunbirdHitProxies: readonly THREE.Object3D[];
  readonly sparrowHitProxies: readonly THREE.Object3D[];
  readonly frogHitProxies: readonly THREE.Object3D[];
  readonly butterflyCount: number;
  readonly koelCount: number;
  readonly pigeonCount: number;
  readonly parakeetCount: number;
  readonly bulbulCount: number;
  readonly sunbirdCount: number;
  readonly swanCount: number;
  readonly sparrowCount: number;
  readonly frogCount: number;
  readonly sparrowTreePerches: readonly SparrowPerchNode[];
  triggerPigeonFlybyGroup(pigeonId: string, cameraPos?: THREE.Vector3): void;
  triggerKoelTribute(koelId: string, cameraPos?: THREE.Vector3): void;
  triggerParakeetFlutter(parakeetId: string): void;
  triggerBulbulHop(bulbulId: string): void;
  triggerSunbirdDart(sunbirdId: string): void;
  triggerSparrowCrossTreeHop(
    birdId: string,
    targetPerchIndex: number,
    targetTreeId: string
  ): void;
  triggerFrogQuipHop(frogId: string): void;
  triggerClimaxCelebration(cameraPos?: THREE.Vector3): void;
  getSparrowPerchInfo(birdId: string): { readonly perchIndex: number; readonly treeId: string } | null;
  getActiveButterflyHitProxy(activeButterflyId: string | null): THREE.Object3D | null;
  getButterflyScreenPos(
    butterflyId: string | null,
    camera?: THREE.PerspectiveCamera
  ): { readonly x: number; readonly y: number };
  resetInteractionVisuals(): void;
  triggerKoelCallVisual(birdIndex: number, durationSec: number): void;
  triggerFrogCroakVisual(frogIndex: number, durationSec: number): void;
  triggerSongbirdChirpVisual(birdIndex: number, durationSec: number): void;
  update(
    elapsedSec: number,
    dtSec: number,
    camWorldPos?: THREE.Vector3,
    wingTriggerDistM?: number,
    onWingFlyby?: (pan: number, worldPos: THREE.Vector3) => void,
    onPuddleSplash?: (worldX: number, worldZ: number) => void,
    camera?: THREE.PerspectiveCamera,
    interactionState?: GardenWildlifeInteractionState
  ): void;
  dispose(): void;
}

export interface BuildGardenWildlifeOptions {
  readonly suiteOriginMat: THREE.Matrix4;
  readonly wildlifeConfig?: GardenWildlifeManifest;
  readonly treeBranchPerches?: readonly TreeBranchPerchAnchor[];
  readonly heroFlowerAnchors?: readonly WildlifeAnchor[];
}

/**
 * Complete JSON-driven Gulshan-e-Gulab living ecosystem:
 * - 24 big multi-color butterflies (1.55x, Rest-Fly-Rest flower hopping via scheduler)
 * - 8 pure-white pigeons (1.15x, `#f7f7f5` dove white, low/mid 1.45-2.95m Rest-Fly-Rest)
 * - 18 sparrows (1.15x, varied warm JSON palette, 1.25-2.75m Rest-Fly-Rest across trees)
 * - 3 Asian koels (1.15x, 1.65-2.85m Rest-Fly-Rest + golden sound rings)
 * - 4 emerald rose-ringed parakeets (1.12x, coral-red beak, long tail, 1.45-2.75m Rest-Fly-Rest)
 * - 4 red-vented bulbuls (1.12x, dark crest, crimson undertail, 1.35-2.65m Rest-Fly-Rest)
 * - 4 iridescent sunbirds (1.22x, teal/gold hovering near hero blooms, 0.95-2.15m Rest-Fly-Rest)
 * - 4 ALL-FRONT white swans (1.12x, front half of plunge pool before waterfall)
 * - 7 visible glossy frogs (1.48x, 4 on FRONT_FROG_BOULDERS + 3 on straight pathway stones)
 */
export function buildGardenWildlife(
  three: ThreeNamespace,
  textures: GulshanTextureBundle,
  options: BuildGardenWildlifeOptions
): GardenWildlifeSystem {
  const cfg = options.wildlifeConfig ?? DEFAULT_GARDEN_WILDLIFE_MANIFEST;
  const group = new three.Group();
  group.name = 'gulshan-living-wildlife';
  const gardenInteractableGroup = new three.Group();
  gardenInteractableGroup.name = 'gulshan-interactable-proxies';
  group.add(gardenInteractableGroup);

  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];

  const proxyHiddenMat = new three.MeshBasicMaterial({
    visible: false,
    depthWrite: false,
  });
  matsToDispose.push(proxyHiddenMat);

  const makeProxyGeo = (radius: number): THREE.SphereGeometry => {
    const g = new three.SphereGeometry(Math.max(0.18, radius), 8, 6);
    geosToDispose.push(g);
    return g;
  };
  const bfProxyGeo = makeProxyGeo(cfg.butterflies.hitRadius);
  const pgProxyGeo = makeProxyGeo(cfg.pigeons.hitRadius);
  const spProxyGeo = makeProxyGeo(cfg.sparrows.hitRadius);
  const klProxyGeo = makeProxyGeo(cfg.koels.hitRadius);
  const pkProxyGeo = makeProxyGeo(cfg.parakeets.hitRadius);
  const bbProxyGeo = makeProxyGeo(cfg.bulbuls.hitRadius);
  const sbProxyGeo = makeProxyGeo(cfg.sunbirds.hitRadius);
  const swProxyGeo = makeProxyGeo(cfg.swans.hitRadius);
  const frProxyGeo = makeProxyGeo(cfg.frogs.hitRadius);

  const butterflyHitProxies: THREE.Mesh[] = [];
  const swanHitProxies: THREE.Object3D[] = [];
  const pigeonHitProxies: THREE.Object3D[] = [];
  const koelHitProxies: THREE.Object3D[] = [];
  const parakeetHitProxies: THREE.Object3D[] = [];
  const bulbulHitProxies: THREE.Object3D[] = [];
  const sunbirdHitProxies: THREE.Object3D[] = [];
  const sparrowHitProxies: THREE.Object3D[] = [];
  const frogHitProxies: THREE.Object3D[] = [];

  const invSuiteMat = options.suiteOriginMat.clone().invert();
  const suiteQuat = new three.Quaternion();
  const suiteScale = new three.Vector3();
  const suiteOrigin = new three.Vector3();
  options.suiteOriginMat.decompose(suiteOrigin, suiteQuat, suiteScale);

  // Convert Part 1's real curved tree perches into world-space scheduler anchors
  const fallbackLocalPerches: readonly WildlifeAnchor[] = [
    { id: 'fb-p0', treeId: 'sakura-w1', x: -2.85, y: 1.98, z: -1.45 },
    { id: 'fb-p1', treeId: 'amaltas-e1', x: 2.95, y: 2.08, z: -1.75 },
    { id: 'fb-p2', treeId: 'amaltas-w1', x: -3.05, y: 2.25, z: -3.85 },
    { id: 'fb-p3', treeId: 'gulmohar-e1', x: 3.15, y: 2.38, z: -4.45 },
    { id: 'fb-p4', treeId: 'gulmohar-w1', x: -3.25, y: 2.18, z: -6.35 },
    { id: 'fb-p5', treeId: 'jacaranda-e1', x: 3.35, y: 2.48, z: -7.15 },
    { id: 'fb-p6', treeId: 'jacaranda-w1', x: -3.45, y: 2.32, z: -8.95 },
    { id: 'fb-p7', treeId: 'willow-e1', x: 3.22, y: 2.44, z: -8.65 },
    { id: 'fb-p8', treeId: 'willow-w1', x: -3.28, y: 2.52, z: -11.45 },
    { id: 'fb-p9', treeId: 'sakura-e1', x: 3.45, y: 2.42, z: -11.75 },
  ];
  const rawTreePerches: readonly WildlifeAnchor[] =
    options.treeBranchPerches && options.treeBranchPerches.length > 0
      ? options.treeBranchPerches.map((p) => ({
          id: p.id,
          treeId: p.treeId,
          x: p.x,
          y: p.y,
          z: p.z,
        }))
      : fallbackLocalPerches;

  const birdPerchWorldAnchors: WildlifeAnchor[] = rawTreePerches.map((a) => {
    const wp = new three.Vector3(a.x, a.y, a.z).applyMatrix4(options.suiteOriginMat);
    return { id: a.id, treeId: a.treeId, x: wp.x, y: wp.y, z: wp.z };
  });

  // Ensure classic Koel boughs are included in the bird perch pool
  const koelClassicAnchors: WildlifeAnchor[] = [
    { id: 'koel-bough-w', treeId: 'amaltas-w1', x: -2.85, y: 2.78, z: -4.65 },
    { id: 'koel-bough-e', treeId: 'willow-e1', x: 3.22, y: 2.74, z: -8.45 },
  ].map((a) => {
    const wp = new three.Vector3(a.x, a.y, a.z).applyMatrix4(options.suiteOriginMat);
    return { id: a.id, treeId: a.treeId, x: wp.x, y: wp.y, z: wp.z };
  });
  const allTreePerchesWorld: WildlifeAnchor[] = [...birdPerchWorldAnchors, ...koelClassicAnchors];

  // Flower anchors for butterflies & sunbirds (Hero Story Flowers + lush border blooms along straight corridor)
  const flowerWorldAnchors: WildlifeAnchor[] = [];
  if (options.heroFlowerAnchors && options.heroFlowerAnchors.length > 0) {
    for (const h of options.heroFlowerAnchors) {
      flowerWorldAnchors.push(h);
    }
  }
  const extraLocalFlowerPts: readonly [number, number, number][] = [
    [-1.12, 0.72, 1.55], [1.14, 0.74, 1.25],
    [-1.28, 0.68, 0.35], [1.26, 0.72, -0.15],
    [-1.36, 0.76, -1.25], [1.34, 0.70, -1.75],
    [-1.52, 0.80, -2.85], [1.48, 0.74, -3.45],
    [-1.44, 0.78, -4.55], [1.54, 0.76, -5.25],
    [-1.62, 0.82, -6.35], [1.42, 0.72, -7.05],
    [-1.48, 0.76, -8.05], [1.62, 0.80, -8.85],
    [-1.58, 0.74, -9.85], [1.44, 0.78, -10.55],
    [-1.72, 0.80, -11.45], [1.72, 0.82, -11.95],
  ];
  extraLocalFlowerPts.forEach((pt, idx) => {
    const wp = new three.Vector3(...pt).applyMatrix4(options.suiteOriginMat);
    flowerWorldAnchors.push({
      id: `flower-anchor-${idx + 1}`,
      treeId: idx % 2 === 0 ? `bed-west-${Math.floor(idx / 2)}` : `bed-east-${Math.floor(idx / 2)}`,
      x: wp.x,
      y: wp.y,
      z: wp.z,
    });
  });

  const sparrowTreePerches: readonly SparrowPerchNode[] = allTreePerchesWorld.map((p, idx) => ({
    perchIndex: idx,
    treeId: p.treeId ?? `tree-${idx}`,
  }));

  // =========================================================================
  // Shared Zero-Allocation Effect Pools (Sparkles, Heart Ripple, Feathers, Sound Rings, Water Rings)
  // =========================================================================
  const HOVER_MOTE_COUNT = 28;
  const RELEASE_SPECK_SLOTS = 3;
  const SPECKS_PER_BURST = 10;
  const TOTAL_SPARKLES = HOVER_MOTE_COUNT + RELEASE_SPECK_SLOTS * SPECKS_PER_BURST;
  const sparklePosArr = new Float32Array(TOTAL_SPARKLES * 3);
  const sparkleColArr = new Float32Array(TOTAL_SPARKLES * 3);
  const sparkleGeo = new three.BufferGeometry();
  sparkleGeo.setAttribute('position', new three.BufferAttribute(sparklePosArr, 3));
  sparkleGeo.setAttribute('color', new three.BufferAttribute(sparkleColArr, 3));
  const sparkleMat = new three.PointsMaterial({
    map: textures.mistSpriteTex,
    size: 0.052,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: three.AdditiveBlending,
    depthWrite: false,
  });
  const sparklePoints = new three.Points(sparkleGeo, sparkleMat);
  sparklePoints.frustumCulled = false;
  sparklePoints.visible = false;
  group.add(sparklePoints);
  geosToDispose.push(sparkleGeo);
  matsToDispose.push(sparkleMat);

  const hoverMoteSeeds = Array.from({ length: HOVER_MOTE_COUNT }, (_, i) => ({
    phase: i / HOVER_MOTE_COUNT,
    driftX: Math.sin(i * 2.3999) * 0.16,
    driftZ: Math.cos(i * 1.713) * 0.12,
    speed: 0.42 + (i % 5) * 0.08,
    wingSide: (i % 2 === 0 ? -1 : 1) as -1 | 1,
  }));

  const releaseBursts = Array.from({ length: RELEASE_SPECK_SLOTS }, () => ({
    ageSec: 0,
    active: false,
    origin: new three.Vector3(),
    vx: new Float32Array(SPECKS_PER_BURST),
    vy: new Float32Array(SPECKS_PER_BURST),
    vz: new Float32Array(SPECKS_PER_BURST),
  }));
  let releaseBurstCursor = 0;

  function spawnReleaseGoldSpecks(originWorld: THREE.Vector3): void {
    const slot = releaseBursts[releaseBurstCursor % RELEASE_SPECK_SLOTS]!;
    releaseBurstCursor += 1;
    slot.active = true;
    slot.ageSec = 0;
    slot.origin.copy(originWorld);
    for (let i = 0; i < SPECKS_PER_BURST; i += 1) {
      const ang = (i / SPECKS_PER_BURST) * Math.PI * 2 + releaseBurstCursor * 0.6;
      const rad = 0.07 + (i % 3) * 0.048;
      slot.vx[i] = Math.cos(ang) * rad;
      slot.vy[i] = 0.25 + (i % 4) * 0.08;
      slot.vz[i] = Math.sin(ang) * rad;
    }
  }

  // Heart Ripple right in front of the waterfall (`z = -13.74`)
  const frontHeartCenterWorld = new three.Vector3(0, PLUNGE_POOL_WATER_Y + 0.018, -13.74).applyMatrix4(
    options.suiteOriginMat
  );
  const heartRipple = createHeartRippleMaterial(three);
  const heartPlaneGeo = new three.PlaneGeometry(1.72, 1.72, 1, 1);
  heartPlaneGeo.rotateX(-Math.PI * 0.5);
  const heartRippleMesh = new three.Mesh(heartPlaneGeo, heartRipple.material);
  heartRippleMesh.visible = false;
  heartRippleMesh.frustumCulled = false;
  heartRippleMesh.position.copy(frontHeartCenterWorld);
  group.add(heartRippleMesh);
  geosToDispose.push(heartPlaneGeo);

  const WATERLIGHT_COUNT = 16;
  const wlPos = new Float32Array(WATERLIGHT_COUNT * 3);
  const wlGeo = new three.BufferGeometry();
  wlGeo.setAttribute('position', new three.BufferAttribute(wlPos, 3));
  const wlMat = new three.PointsMaterial({
    map: textures.mistSpriteTex,
    color: 0xffe8dc,
    size: 0.092,
    transparent: true,
    opacity: 0.0,
    blending: three.AdditiveBlending,
    depthWrite: false,
  });
  const wlPoints = new three.Points(wlGeo, wlMat);
  wlPoints.visible = false;
  wlPoints.frustumCulled = false;
  group.add(wlPoints);
  geosToDispose.push(wlGeo);
  matsToDispose.push(wlMat);

  // 24 Tumbling 3D Curved Pure-White Dove Feathers + Vibrant Rose Petals
  const featherGeo = new three.PlaneGeometry(0.058, 0.15, 2, 4);
  const fGeoPos = featherGeo.attributes.position!;
  for (let i = 0; i < fGeoPos.count; i += 1) {
    const fy = fGeoPos.getY(i);
    const fx = fGeoPos.getX(i);
    fGeoPos.setX(i, fx * (1 - Math.abs(fy / 0.088) * 0.48));
    fGeoPos.setZ(i, Math.sin((fy + 0.075) * 20) * 0.012 - Math.abs(fx) * 0.14);
  }
  featherGeo.computeVertexNormals();
  const featherWhiteMat = new three.MeshStandardMaterial({
    color: 0xfdfcf9,
    emissive: 0x454a54,
    emissiveIntensity: 0.36,
    roughness: 0.46,
    side: three.DoubleSide,
    transparent: true,
    opacity: 0.94,
  });
  const petalRoseMat = new three.MeshStandardMaterial({
    color: 0xe83b68,
    emissive: 0x4f0e22,
    emissiveIntensity: 0.38,
    roughness: 0.42,
    side: three.DoubleSide,
    transparent: true,
    opacity: 0.94,
  });
  geosToDispose.push(featherGeo);
  matsToDispose.push(featherWhiteMat, petalRoseMat);

  const featherPool = Array.from({ length: 24 }, (_, i) => {
    const isFeather = i % 2 === 0;
    const mesh = new three.Mesh(featherGeo, isFeather ? featherWhiteMat : petalRoseMat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    if (!isFeather) mesh.scale.set(1.05, 0.62, 1.0);
    group.add(mesh);
    return {
      mesh,
      active: false,
      ageSec: 0,
      lifeSec: 3.4,
      vx: ((i % 7) - 3) * 0.16,
      vy: -(0.38 + (i % 4) * 0.09),
      vz: (((i + 2) % 5) - 2) * 0.14,
      spinSeed: i * 1.73,
    };
  });

  // 4 Expanding Golden Sound-Wave Rings (Koel beak -> camera)
  const waveRingGeo = new three.RingGeometry(0.08, 0.105, 24);
  geosToDispose.push(waveRingGeo);
  const waveRings = Array.from({ length: 4 }, (_, i) => {
    const mat = new three.MeshBasicMaterial({
      color: 0xffdd78,
      transparent: true,
      opacity: 0,
      blending: three.AdditiveBlending,
      depthWrite: false,
      side: three.DoubleSide,
    });
    matsToDispose.push(mat);
    const mesh = new three.Mesh(waveRingGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, mat, active: false, ageSec: 0, delaySec: i * 0.28, origin: new three.Vector3() };
  });

  // 2 Expanding Water-Ring Ripples (for frogs hopping near pool or puddles)
  const frogRingGeo = new three.RingGeometry(0.09, 0.13, 20);
  frogRingGeo.rotateX(-Math.PI * 0.5);
  geosToDispose.push(frogRingGeo);
  const frogRings = Array.from({ length: 2 }, () => {
    const mat = new three.MeshBasicMaterial({
      color: 0xdff5ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: three.DoubleSide,
    });
    matsToDispose.push(mat);
    const mesh = new three.Mesh(frogRingGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, mat, active: false, ageSec: 0 };
  });
  let frogRingCursor = 0;
  function spawnFrogWaterRing(worldPos: THREE.Vector3): void {
    const r = frogRings[frogRingCursor % frogRings.length]!;
    frogRingCursor += 1;
    r.active = true;
    r.ageSec = 0;
    r.mesh.position.set(worldPos.x, worldPos.y + 0.016, worldPos.z);
    r.mesh.scale.setScalar(0.5);
    r.mesh.visible = true;
  }

  // =========================================================================
  // 1. 24 Larger Multi-Color Butterflies (Scheduler-Driven Flower-to-Flower Hopping)
  // =========================================================================
  const bfBodyGeo = new three.CapsuleGeometry(0.011, 0.062, 4, 6);
  bfBodyGeo.rotateX(Math.PI * 0.5);
  const bfWingGeoR = new three.PlaneGeometry(0.135, 0.135, 3, 2);
  bfWingGeoR.translate(0.0675, 0, 0);
  bfWingGeoR.rotateX(-Math.PI * 0.5);
  const bfWingPos = bfWingGeoR.attributes.position!;
  for (let i = 0; i < bfWingPos.count; i += 1) {
    const px = bfWingPos.getX(i);
    bfWingPos.setY(i, bfWingPos.getY(i) + Math.sin(px * 12) * 0.008);
  }
  bfWingGeoR.computeVertexNormals();
  const bfWingGeoL = bfWingGeoR.clone();
  bfWingGeoL.scale(-1, 1, 1);
  const antGeo = new three.CylinderGeometry(0.0016, 0.0022, 0.032, 4);
  antGeo.translate(0, 0.016, 0);
  antGeo.rotateX(-0.55);
  geosToDispose.push(bfBodyGeo, bfWingGeoR, bfWingGeoL, antGeo);

  const bfThoraxMat = new three.MeshStandardMaterial({ color: 0x161210, roughness: 0.68 });
  matsToDispose.push(bfThoraxMat);

  interface ButterflyUnit {
    readonly id: string;
    readonly wishId: string;
    readonly colorHex: string;
    readonly root: THREE.Group;
    readonly proxyMesh: THREE.Mesh;
    readonly leftWing: THREE.Object3D;
    readonly rightWing: THREE.Object3D;
    readonly wingMat: THREE.MeshStandardMaterial;
    readonly schedule: WildlifeAgentSchedule;
    readonly flapHz: number;
    readonly phase: number;
    readonly loopPos: THREE.Vector3;
    readonly loopQuat: THREE.Quaternion;
    readonly hoverLagPos: THREE.Vector3;
    readonly liftSnapshotPos: THREE.Vector3;
    hoverLagReady: boolean;
    wasHoveringOrApproaching: boolean;
    sparkleBurstDone: boolean;
  }

  const bfSchedulerPool = createWildlifeSchedulerPool(
    Array.from({ length: cfg.butterflies.count }, (_, idx) => ({
      id: `butterfly-${String(idx + 1).padStart(2, '0')}`,
      species: 'butterfly' as const,
      anchors: flowerWorldAnchors,
      initialAnchorIndex: idx % Math.max(1, flowerWorldAnchors.length),
      restDurationSec: cfg.butterflies.restDurationSec,
      flightDurationSec: cfg.butterflies.flightDurationSec,
      minFlightAltitude: cfg.butterflies.minAltitude,
      maxFlightAltitude: cfg.butterflies.maxAltitude,
      seed: 0x19a31 + idx * 977,
    })),
    0.42
  );

  const butterflyUnits: ButterflyUnit[] = [];
  const butterflyById = new Map<string, ButterflyUnit>();

  for (let idx = 0; idx < cfg.butterflies.count; idx += 1) {
    const colorHex = cfg.butterflies.colors[idx % cfg.butterflies.colors.length]!;
    const uniqueTex =
      textures.butterflyUniqueWings[idx % textures.butterflyUniqueWings.length]!;
    const wMat = new three.MeshStandardMaterial({
      map: uniqueTex,
      transparent: true,
      alphaTest: 0.28,
      roughness: 0.30,
      metalness: 0.14,
      emissive: new three.Color(colorHex),
      emissiveMap: uniqueTex,
      emissiveIntensity: 0.46,
      side: three.DoubleSide,
    });
    matsToDispose.push(wMat);

    const root = new three.Group();
    const scaleVar = cfg.butterflies.scaleMultiplier * (0.94 + (idx % 3) * 0.08);
    root.scale.setScalar(scaleVar);
    root.add(new three.Mesh(bfBodyGeo, bfThoraxMat));
    const antL = new three.Mesh(antGeo, bfThoraxMat);
    antL.position.set(-0.005, 0.008, -0.030);
    antL.rotation.z = 0.25;
    const antR = new three.Mesh(antGeo, bfThoraxMat);
    antR.position.set(0.005, 0.008, -0.030);
    antR.rotation.z = -0.25;
    const leftWing = new three.Mesh(bfWingGeoL, wMat);
    const rightWing = new three.Mesh(bfWingGeoR, wMat);
    root.add(antL, antR, leftWing, rightWing);
    group.add(root);

    const id = `butterfly-${String(idx + 1).padStart(2, '0')}`;
    const wishId = `bf-${String(idx + 1).padStart(2, '0')}`;
    const proxyMesh = new three.Mesh(bfProxyGeo, proxyHiddenMat);
    proxyMesh.userData = {
      gulshanWildlifeKind: 'butterfly',
      gulshanButterflyId: id,
      gulshanWishId: wishId,
    };
    gardenInteractableGroup.add(proxyMesh);
    butterflyHitProxies.push(proxyMesh);

    const unit: ButterflyUnit = {
      id,
      wishId,
      colorHex,
      root,
      proxyMesh,
      leftWing,
      rightWing,
      wingMat: wMat,
      schedule: bfSchedulerPool.agents[idx]!,
      flapHz: 9.2 + (idx % 4) * 0.9,
      phase: idx * 0.71,
      loopPos: new three.Vector3(),
      loopQuat: new three.Quaternion(),
      hoverLagPos: new three.Vector3(),
      liftSnapshotPos: new three.Vector3(),
      hoverLagReady: false,
      wasHoveringOrApproaching: false,
      sparkleBurstDone: false,
    };
    butterflyUnits.push(unit);
    butterflyById.set(id, unit);
  }

  // =========================================================================
  // Shared Bird Geometries (Flight Wings + Folded Resting Wings!)
  // =========================================================================
  const koelBodyGeo = new three.SphereGeometry(0.064, 10, 8);
  koelBodyGeo.scale(0.88, 0.92, 1.85);
  const koelHeadGeo = new three.SphereGeometry(0.044, 9, 7);
  const koelTailGeo = new three.BoxGeometry(0.056, 0.014, 0.22);
  koelTailGeo.translate(0, 0, 0.11);
  const parakeetTailGeo = new three.ConeGeometry(0.022, 0.29, 6);
  parakeetTailGeo.rotateX(Math.PI * 0.5);
  parakeetTailGeo.translate(0, 0, 0.15);
  const koelBeakU = new three.ConeGeometry(0.013, 0.058, 6);
  koelBeakU.rotateX(-Math.PI * 0.5);
  koelBeakU.translate(0, 0.004, -0.028);
  const koelBeakL = new three.ConeGeometry(0.009, 0.05, 5);
  koelBeakL.rotateX(-Math.PI * 0.5);
  koelBeakL.translate(0, -0.004, -0.024);
  const sunbirdBeakGeo = new three.ConeGeometry(0.006, 0.055, 5);
  sunbirdBeakGeo.rotateX(-Math.PI * 0.58);
  sunbirdBeakGeo.translate(0, -0.003, -0.032);
  const koelEyeGeo = new three.SphereGeometry(0.0095, 6, 5);
  const crestGeo = new three.ConeGeometry(0.022, 0.046, 5);
  crestGeo.translate(0, 0.032, 0.006);

  const birdWingFlyR = new three.BufferGeometry();
  birdWingFlyR.setAttribute(
    'position',
    new three.BufferAttribute(
      new Float32Array([0, 0, 0.05, 0.26, 0.02, 0.02, 0.34, 0.0, -0.07, 0.0, 0, -0.08]),
      3
    )
  );
  birdWingFlyR.setIndex([0, 1, 2, 0, 2, 3]);
  birdWingFlyR.computeVertexNormals();
  const birdWingFlyL = birdWingFlyR.clone();
  birdWingFlyL.scale(-1, 1, 1);

  const spBodyGeo = new three.SphereGeometry(0.036, 8, 6);
  spBodyGeo.scale(0.9, 0.92, 1.48);
  const spHeadGeo = new three.SphereGeometry(0.026, 7, 6);
  const spTailGeo = new three.BoxGeometry(0.026, 0.008, 0.085);
  spTailGeo.translate(0, 0, 0.055);
  const spWingR = new three.BufferGeometry();
  spWingR.setAttribute(
    'position',
    new three.BufferAttribute(new Float32Array([0, 0, 0.025, 0.14, 0.01, 0.01, 0.17, 0, -0.04, 0, 0, -0.04]), 3)
  );
  spWingR.setIndex([0, 1, 2, 0, 2, 3]);
  spWingR.computeVertexNormals();
  const spWingL = spWingR.clone();
  spWingL.scale(-1, 1, 1);

  const pigeonBodyGeo = new three.SphereGeometry(0.062, 10, 8);
  pigeonBodyGeo.scale(0.95, 0.92, 1.55);
  const pigeonTailGeo = new three.ConeGeometry(0.048, 0.14, 5);
  pigeonTailGeo.rotateX(-Math.PI * 0.5);
  pigeonTailGeo.scale(1.3, 0.25, 1.0);
  pigeonTailGeo.translate(0, 0, 0.11);

  const birdFoldedWingGeo = new three.SphereGeometry(0.048, 8, 6);
  birdFoldedWingGeo.scale(0.36, 0.68, 2.15);
  const darkEyeMat = new three.MeshStandardMaterial({ color: 0x161618, roughness: 0.18 });
  const paleBeakMat = new three.MeshStandardMaterial({ color: 0x9aa378, roughness: 0.45 });
  geosToDispose.push(
    koelBodyGeo, koelHeadGeo, koelTailGeo, parakeetTailGeo, koelBeakU, koelBeakL,
    sunbirdBeakGeo, koelEyeGeo, crestGeo, birdWingFlyR, birdWingFlyL, birdFoldedWingGeo,
    spBodyGeo, spHeadGeo, spTailGeo, spWingR, spWingL, pigeonBodyGeo, pigeonTailGeo
  );
  matsToDispose.push(darkEyeMat, paleBeakMat);

  interface ScheduledBirdUnit {
    readonly id: string;
    readonly index: number;
    readonly root: THREE.Group;
    readonly proxyMesh: THREE.Mesh;
    readonly headPivot: THREE.Group;
    readonly lowerBeak: THREE.Mesh;
    readonly throatMesh: THREE.Mesh;
    readonly tailPivot: THREE.Group;
    readonly flyWingL: THREE.Object3D;
    readonly flyWingR: THREE.Object3D;
    readonly foldWingL: THREE.Object3D;
    readonly foldWingR: THREE.Object3D;
    readonly schedule: WildlifeAgentSchedule;
    readonly pool: WildlifeSchedulerPool;
    readonly anchors: readonly WildlifeAnchor[];
    readonly flapHz: number;
    readonly phase: number;
    readonly headBobRate: number;
    callTimerSec: number;
    lastFlybyMs: number;
    flybyTimerSec: number;
    flybyDurationSec: number;
    readonly flybyOrigin: THREE.Vector3;
    readonly flybyCenter: THREE.Vector3;
    tributeTimerSec: number;
    readonly prevPos: THREE.Vector3;
  }

  // Unified scheduler pool across all tree-dwelling birds so perched birds never clip into each other!
  const sharedBirdPerchPool: WildlifeSchedulerPool = {
    agents: [],
    occupiedPerchIds: new Set<string>(),
  };

  function createBirdScheduleAgent(
    id: string,
    species: WildlifeAgentSchedule['species'],
    anchors: readonly WildlifeAnchor[],
    initialAnchorIndex: number,
    startPerched: boolean,
    restDurationSec: readonly [number, number],
    flightDurationSec: readonly [number, number],
    minFlightAltitude: number,
    maxFlightAltitude: number,
    seed: number
  ): WildlifeAgentSchedule {
    const subPool = createWildlifeSchedulerPool(
      [{
        id,
        species,
        anchors,
        initialAnchorIndex,
        restDurationSec,
        flightDurationSec,
        minFlightAltitude,
        maxFlightAltitude,
        seed,
      }],
      startPerched ? 0.8 : 0.2
    );
    const agent = subPool.agents[0]!;
    if (agent.state === 'PERCHED') {
      sharedBirdPerchPool.occupiedPerchIds.add(agent.targetAnchor.id);
    }
    (sharedBirdPerchPool.agents as WildlifeAgentSchedule[]).push(agent);
    return agent;
  }

  const scratchPos = new three.Vector3();
  const scratchNext = new three.Vector3();
  const scratchCamLocal = new three.Vector3();
  const scratchCamForward = new three.Vector3();
  const scratchCamRight = new three.Vector3();
  const scratchCamUp = new three.Vector3();
  const scratchHoverTarget = new three.Vector3();
  const scratchWingTip = new three.Vector3();
  const scratchProj = new three.Vector3();
  const scratchColor = new three.Color();
  const scratchGold = new three.Color(0xffdf80);
  const scratchLookMat = new three.Matrix4();
  const scratchHoverQuat = new three.Quaternion();
  const scratchHoverOffsetQuat = new three.Quaternion();
  const scratchMeetOffset = new three.Vector3();
  const scratchEuler = new three.Euler(0, 0, 0, 'YXZ');
  const tmpPt = { x: 0, y: 0, z: 0 };

  function stepScheduledBirds(
    list: readonly ScheduledBirdUnit[],
    elapsedSec: number,
    dt: number,
    camWorldPos?: THREE.Vector3,
    wingTriggerDistM = 6.5,
    onWingFlyby?: (pan: number, pos: THREE.Vector3) => void
  ): void {
    const nowMs = elapsedSec * 1000;
    for (const b of list) {
      if (b.callTimerSec > 0) {
        b.callTimerSec = Math.max(0, b.callTimerSec - dt);
        const pulse = Math.max(0, Math.sin(elapsedSec * 12.0));
        b.lowerBeak.rotation.x = pulse * 0.44;
        b.throatMesh.scale.set(0.8 + pulse * 0.18, 0.8 + pulse * 0.16, 0.84 + pulse * 0.14);
      } else {
        b.lowerBeak.rotation.x = 0;
        b.throatMesh.scale.setScalar(1.0);
      }

      if (b.flybyTimerSec > 0) {
        b.flybyTimerSec = Math.max(0, b.flybyTimerSec - dt);
        const progress = 1 - b.flybyTimerSec / Math.max(0.5, b.flybyDurationSec);
        const env = Math.sin(progress * Math.PI);
        const ang = progress * Math.PI * 2 + b.phase * 1.4;
        scratchPos.set(
          b.flybyCenter.x + Math.cos(ang) * (1.55 + (b.index % 3) * 0.3),
          b.flybyCenter.y + 0.55 + Math.sin(progress * Math.PI) * 0.4,
          b.flybyCenter.z + Math.sin(ang) * (1.35 + (b.index % 2) * 0.25)
        );
        b.root.position.lerpVectors(b.flybyOrigin, scratchPos, Math.min(1, env * 1.65));
        b.root.rotation.set(0.06, Math.atan2(Math.sin(ang), -Math.cos(ang)), -0.32 * env);
        b.flyWingL.visible = true;
        b.flyWingR.visible = true;
        b.foldWingL.visible = false;
        b.foldWingR.visible = false;
        const beat = Math.sin(elapsedSec * b.flapHz * Math.PI * 2 + b.phase) * 0.94 + 0.1;
        b.flyWingL.rotation.z = -beat;
        b.flyWingR.rotation.z = beat;
        b.proxyMesh.position.copy(b.root.position);
        continue;
      }

      const evt = stepWildlifeAgent(b.schedule, dt, b.anchors, b.pool.occupiedPerchIds);
      sampleScheduledAgentPosition(b.schedule, tmpPt);

      if (b.schedule.state === 'PERCHED') {
        b.root.position.set(tmpPt.x, tmpPt.y + 0.032, tmpPt.z);
        b.flyWingL.visible = false;
        b.flyWingR.visible = false;
        b.foldWingL.visible = true;
        b.foldWingR.visible = true;

        if (b.tributeTimerSec > 0 && camWorldPos) {
          b.tributeTimerSec = Math.max(0, b.tributeTimerSec - dt);
          const targetYaw = Math.atan2(
            -(camWorldPos.x - b.root.position.x),
            -(camWorldPos.z - b.root.position.z)
          );
          b.root.rotation.y += (targetYaw - b.root.rotation.y) * Math.min(1, dt * 4.2);
          b.headPivot.rotation.x = 0.26 + Math.sin(elapsedSec * 8.5) * 0.08;
        } else {
          // Gentle perched breathing, head-turn, and tail-bob
          b.root.rotation.x = Math.sin(elapsedSec * 1.4 + b.phase) * 0.03;
          b.root.rotation.z = 0;
          b.headPivot.rotation.y = Math.sin(elapsedSec * b.headBobRate + b.phase) * 0.48;
          b.headPivot.rotation.x = Math.sin(elapsedSec * b.headBobRate * 1.7 + b.phase) * 0.12;
        }
        b.tailPivot.rotation.x = Math.sin(elapsedSec * 1.9 + b.phase) * 0.09;
      } else {
        b.flyWingL.visible = true;
        b.flyWingR.visible = true;
        b.foldWingL.visible = false;
        b.foldWingR.visible = false;

        b.root.position.set(tmpPt.x, tmpPt.y, tmpPt.z);
        const dx = b.root.position.x - b.prevPos.x;
        const dy = b.root.position.y - b.prevPos.y;
        const dz = b.root.position.z - b.prevPos.z;
        const moveSq = dx * dx + dz * dz;
        if (moveSq > 0.00001) {
          b.root.rotation.y = Math.atan2(-dx, -dz);
          b.root.rotation.x = Math.max(-0.35, Math.min(0.35, dy * 6.5));
          b.root.rotation.z = Math.sin(b.schedule.flightProgress * Math.PI * 2) * 0.18;
        }
        const soar = b.schedule.state === 'GLIDING_LOOP' && Math.sin(elapsedSec * 1.1 + b.phase) > 0.4;
        const amp = soar ? 0.16 : 0.92;
        const beat = Math.sin(elapsedSec * b.flapHz * Math.PI * 2 + b.phase) * amp + 0.10;
        b.flyWingL.rotation.z = -beat;
        b.flyWingR.rotation.z = beat;

        if ((evt === 'TOOK_OFF' || (camWorldPos && b.root.position.distanceTo(camWorldPos) <= wingTriggerDistM)) && onWingFlyby && nowMs - b.lastFlybyMs > 2600) {
          b.lastFlybyMs = nowMs;
          scratchCamLocal.copy(b.root.position).applyMatrix4(invSuiteMat);
          const pan = camWorldPos ? Math.max(-0.9, Math.min(0.9, (b.root.position.x - camWorldPos.x) * 0.18)) : 0;
          onWingFlyby(pan, b.root.position);
        }
      }

      b.prevPos.copy(b.root.position);
      b.proxyMesh.position.copy(b.root.position);
    }
  }

  // =========================================================================
  // 2. 8 PURE-WHITE PIGEONS (`#f7f7f5` dove white, `#e6e2dc` subtle wing shading!)
  // =========================================================================
  const whitePigeonMat = new three.MeshStandardMaterial({
    color: new three.Color(cfg.pigeons.colorHex),
    roughness: 0.44,
    metalness: 0.03,
    envMapIntensity: 0.72,
    emissive: 0x3b4048,
    emissiveIntensity: 0.34,
    side: three.DoubleSide,
  });
  const whitePigeonAccentMat = new three.MeshStandardMaterial({
    color: new three.Color(cfg.pigeons.accentColorHex),
    roughness: 0.50,
    emissive: 0x32363d,
    emissiveIntensity: 0.28,
    side: three.DoubleSide,
  });
  matsToDispose.push(whitePigeonMat, whitePigeonAccentMat);

  const pigeons: ScheduledBirdUnit[] = [];
  for (let i = 0; i < cfg.pigeons.count; i += 1) {
    const id = `pigeon-${i + 1}`;
    const root = new three.Group();
    root.scale.setScalar(cfg.pigeons.scaleMultiplier * (0.95 + (i % 2) * 0.08));
    root.add(new three.Mesh(pigeonBodyGeo, whitePigeonMat));

    const throatMesh = new three.Mesh(koelHeadGeo, whitePigeonAccentMat);
    throatMesh.position.set(0, 0.032, -0.062);
    throatMesh.scale.set(0.84, 0.78, 0.84);
    root.add(throatMesh);

    const headPivot = new three.Group();
    headPivot.position.set(0, 0.056, -0.088);
    const hd = new three.Mesh(koelHeadGeo, whitePigeonMat);
    hd.scale.setScalar(0.86);
    const eyeL = new three.Mesh(koelEyeGeo, darkEyeMat);
    eyeL.scale.setScalar(0.75);
    eyeL.position.set(-0.028, 0.012, -0.016);
    const eyeR = new three.Mesh(koelEyeGeo, darkEyeMat);
    eyeR.scale.setScalar(0.75);
    eyeR.position.set(0.028, 0.012, -0.016);
    const lowerBeak = new three.Mesh(koelBeakL, paleBeakMat);
    lowerBeak.position.set(0, -0.002, -0.032);
    headPivot.add(hd, eyeL, eyeR, new three.Mesh(koelBeakU, paleBeakMat).translateZ(-0.032), lowerBeak);
    root.add(headPivot);

    const tailPivot = new three.Group();
    tailPivot.position.set(0, 0, 0.055);
    tailPivot.add(new three.Mesh(pigeonTailGeo, whitePigeonAccentMat));
    root.add(tailPivot);

    const flyWingL = new three.Mesh(birdWingFlyL, whitePigeonAccentMat);
    const flyWingR = new three.Mesh(birdWingFlyR, whitePigeonAccentMat);
    flyWingL.position.set(-0.04, 0.018, -0.01);
    flyWingR.position.set(0.04, 0.018, -0.01);
    flyWingL.scale.setScalar(1.08);
    flyWingR.scale.setScalar(1.08);
    const foldWingL = new three.Mesh(birdFoldedWingGeo, whitePigeonAccentMat);
    const foldWingR = new three.Mesh(birdFoldedWingGeo, whitePigeonAccentMat);
    foldWingL.position.set(-0.044, -0.002, 0.015);
    foldWingR.position.set(0.044, -0.002, 0.015);
    foldWingL.rotation.set(-0.18, 0.05, 0.14);
    foldWingR.rotation.set(-0.18, -0.05, -0.14);
    root.add(flyWingL, flyWingR, foldWingL, foldWingR);
    group.add(root);

    const proxyMesh = new three.Mesh(pgProxyGeo, proxyHiddenMat);
    proxyMesh.userData = { gulshanWildlifeKind: 'pigeon', gulshanPigeonId: id, gulshanPigeonIndex: i };
    gardenInteractableGroup.add(proxyMesh);
    pigeonHitProxies.push(proxyMesh);

    const sched = createBirdScheduleAgent(
      id, 'pigeon', allTreePerchesWorld, i * 2, i % 2 === 0,
      cfg.pigeons.restDurationSec, cfg.pigeons.flightDurationSec,
      cfg.pigeons.minFlightAltitude, cfg.pigeons.maxFlightAltitude, 0x31a01 + i * 313
    );
    pigeons.push({
      id, index: i, root, proxyMesh, headPivot, lowerBeak, throatMesh, tailPivot,
      flyWingL, flyWingR, foldWingL, foldWingR,
      schedule: sched, pool: sharedBirdPerchPool, anchors: allTreePerchesWorld,
      flapHz: 5.6 + (i % 3) * 0.3, phase: i * 0.82, headBobRate: 2.2,
      callTimerSec: 0, lastFlybyMs: 0, flybyTimerSec: 0, flybyDurationSec: 3.8,
      flybyOrigin: new three.Vector3(), flybyCenter: new three.Vector3(), tributeTimerSec: 0,
      prevPos: new three.Vector3(),
    });
  }

  // =========================================================================
  // 3. 3 Asian Koels (Scheduler Rest-Fly-Rest 1.65-2.85m)
  // =========================================================================
  const maleKoelMat = new three.MeshStandardMaterial({
    color: 0x0b1018, roughness: 0.4, metalness: 0.12, envMapIntensity: 0.78,
    emissive: 0x04080f, emissiveIntensity: 0.24, side: three.DoubleSide,
  });
  const femaleKoelMat = new three.MeshStandardMaterial({
    color: 0x4b382a, roughness: 0.62, emissive: 0x18110c, emissiveIntensity: 0.24, side: three.DoubleSide,
  });
  const crimsonEyeMat = new three.MeshStandardMaterial({
    color: 0xd91a2e, emissive: 0xb81024, emissiveIntensity: 0.85, roughness: 0.2,
  });
  const femaleEyeMat = new three.MeshStandardMaterial({
    color: 0xb33e26, emissive: 0x701e12, emissiveIntensity: 0.5, roughness: 0.25,
  });
  matsToDispose.push(maleKoelMat, femaleKoelMat, crimsonEyeMat, femaleEyeMat);

  const koels: ScheduledBirdUnit[] = [];
  for (let i = 0; i < cfg.koels.count; i += 1) {
    const sex: KoelSex = i === 1 ? 'female' : 'male';
    const fMat = sex === 'male' ? maleKoelMat : femaleKoelMat;
    const eMat = sex === 'male' ? crimsonEyeMat : femaleEyeMat;
    const id = `koel-${i + 1}`;
    const root = new three.Group();
    root.scale.setScalar(cfg.koels.scaleMultiplier);
    root.add(new three.Mesh(koelBodyGeo, fMat));

    const throatMesh = new three.Mesh(koelHeadGeo, fMat);
    throatMesh.position.set(0, 0.036, -0.068);
    throatMesh.scale.set(0.75, 0.72, 0.8);
    root.add(throatMesh);

    const headPivot = new three.Group();
    headPivot.position.set(0, 0.066, -0.105);
    const bu = new three.Mesh(koelBeakU, paleBeakMat);
    bu.position.set(0, 0.002, -0.035);
    const lowerBeak = new three.Mesh(koelBeakL, paleBeakMat);
    lowerBeak.position.set(0, -0.002, -0.035);
    const eyeL = new three.Mesh(koelEyeGeo, eMat);
    eyeL.position.set(-0.034, 0.014, -0.018);
    const eyeR = new three.Mesh(koelEyeGeo, eMat);
    eyeR.position.set(0.034, 0.014, -0.018);
    headPivot.add(new three.Mesh(koelHeadGeo, fMat), bu, lowerBeak, eyeL, eyeR);
    root.add(headPivot);

    const tailPivot = new three.Group();
    tailPivot.position.set(0, -0.025, 0.095);
    tailPivot.add(new three.Mesh(koelTailGeo, fMat));
    root.add(tailPivot);

    const flyWingL = new three.Mesh(birdWingFlyL, fMat);
    const flyWingR = new three.Mesh(birdWingFlyR, fMat);
    flyWingL.position.set(-0.038, 0.02, -0.01);
    flyWingR.position.set(0.038, 0.02, -0.01);
    const foldWingL = new three.Mesh(birdFoldedWingGeo, fMat);
    const foldWingR = new three.Mesh(birdFoldedWingGeo, fMat);
    foldWingL.position.set(-0.044, -0.004, 0.022);
    foldWingR.position.set(0.044, -0.004, 0.022);
    foldWingL.rotation.set(-0.22, 0.06, 0.14);
    foldWingR.rotation.set(-0.22, -0.06, -0.14);
    root.add(flyWingL, flyWingR, foldWingL, foldWingR);
    group.add(root);

    const proxyMesh = new three.Mesh(klProxyGeo, proxyHiddenMat);
    proxyMesh.userData = { gulshanWildlifeKind: 'koel', gulshanKoelId: id, gulshanKoelIndex: i };
    gardenInteractableGroup.add(proxyMesh);
    koelHitProxies.push(proxyMesh);

    const startAnchorIdx =
      i < koelClassicAnchors.length ? birdPerchWorldAnchors.length + i : 3;
    const sched = createBirdScheduleAgent(
      id, 'koel', allTreePerchesWorld, startAnchorIdx, i < 2,
      cfg.koels.restDurationSec, cfg.koels.flightDurationSec,
      cfg.koels.minFlightAltitude, cfg.koels.maxFlightAltitude, 0x52c11 + i * 211
    );
    koels.push({
      id, index: i, root, proxyMesh, headPivot, lowerBeak, throatMesh, tailPivot,
      flyWingL, flyWingR, foldWingL, foldWingR,
      schedule: sched, pool: sharedBirdPerchPool, anchors: allTreePerchesWorld,
      flapHz: 4.3, phase: i * 1.4, headBobRate: 0.9,
      callTimerSec: 0, lastFlybyMs: 0, flybyTimerSec: 0, flybyDurationSec: 3.4,
      flybyOrigin: new three.Vector3(), flybyCenter: new three.Vector3(), tributeTimerSec: 0,
      prevPos: new three.Vector3(),
    });
  }

  // =========================================================================
  // 4. NEW 4 Emerald Rose-Ringed Parakeets (`طوطے` — Long Tail, Coral Beak, Rose Collar)
  // =========================================================================
  const parakeetMat = new three.MeshStandardMaterial({
    color: new three.Color(cfg.parakeets.colorHex),
    roughness: 0.36, metalness: 0.05, envMapIntensity: 0.76,
    emissive: 0x0e3b1b, emissiveIntensity: 0.36, side: three.DoubleSide,
  });
  const parakeetBeakMat = new three.MeshStandardMaterial({
    color: new three.Color(cfg.parakeets.beakColorHex),
    roughness: 0.32, emissive: 0x450b10, emissiveIntensity: 0.30,
  });
  const roseCollarMat = new three.MeshStandardMaterial({
    color: 0xff6b9d, roughness: 0.44, emissive: 0x3b1020, emissiveIntensity: 0.25,
  });
  matsToDispose.push(parakeetMat, parakeetBeakMat, roseCollarMat);

  const parakeets: ScheduledBirdUnit[] = [];
  for (let i = 0; i < cfg.parakeets.count; i += 1) {
    const id = `parakeet-${i + 1}`;
    const root = new three.Group();
    root.scale.setScalar(cfg.parakeets.scaleMultiplier);
    root.add(new three.Mesh(koelBodyGeo, parakeetMat));

    const throatMesh = new three.Mesh(new three.TorusGeometry(0.036, 0.008, 6, 12), roseCollarMat);
    throatMesh.rotation.x = Math.PI * 0.45;
    throatMesh.position.set(0, 0.036, -0.072);
    geosToDispose.push(throatMesh.geometry);
    root.add(throatMesh);

    const headPivot = new three.Group();
    headPivot.position.set(0, 0.062, -0.098);
    const bu = new three.Mesh(koelBeakU, parakeetBeakMat);
    bu.scale.set(1.1, 1.35, 0.85);
    bu.position.set(0, 0.002, -0.034);
    const lowerBeak = new three.Mesh(koelBeakL, parakeetBeakMat);
    lowerBeak.scale.set(0.95, 1.1, 0.72);
    lowerBeak.position.set(0, -0.005, -0.032);
    const eyeL = new three.Mesh(koelEyeGeo, darkEyeMat);
    eyeL.scale.setScalar(0.75);
    eyeL.position.set(-0.032, 0.014, -0.016);
    const eyeR = new three.Mesh(koelEyeGeo, darkEyeMat);
    eyeR.scale.setScalar(0.75);
    eyeR.position.set(0.032, 0.014, -0.016);
    headPivot.add(new three.Mesh(koelHeadGeo, parakeetMat), bu, lowerBeak, eyeL, eyeR);
    root.add(headPivot);

    const tailPivot = new three.Group();
    tailPivot.position.set(0, -0.018, 0.088);
    tailPivot.add(new three.Mesh(parakeetTailGeo, parakeetMat));
    root.add(tailPivot);

    const flyWingL = new three.Mesh(birdWingFlyL, parakeetMat);
    const flyWingR = new three.Mesh(birdWingFlyR, parakeetMat);
    flyWingL.position.set(-0.038, 0.018, -0.01);
    flyWingR.position.set(0.038, 0.018, -0.01);
    flyWingL.scale.setScalar(0.95);
    flyWingR.scale.setScalar(0.95);
    const foldWingL = new three.Mesh(birdFoldedWingGeo, parakeetMat);
    const foldWingR = new three.Mesh(birdFoldedWingGeo, parakeetMat);
    foldWingL.position.set(-0.042, -0.002, 0.018);
    foldWingR.position.set(0.042, -0.002, 0.018);
    root.add(flyWingL, flyWingR, foldWingL, foldWingR);
    group.add(root);

    const proxyMesh = new three.Mesh(pkProxyGeo, proxyHiddenMat);
    proxyMesh.userData = { gulshanWildlifeKind: 'parakeet', gulshanParakeetId: id, gulshanParakeetIndex: i };
    gardenInteractableGroup.add(proxyMesh);
    parakeetHitProxies.push(proxyMesh);

    const sched = createBirdScheduleAgent(
      id, 'parakeet', allTreePerchesWorld, 1 + i * 3, i % 2 === 0,
      cfg.parakeets.restDurationSec, cfg.parakeets.flightDurationSec,
      cfg.parakeets.minFlightAltitude, cfg.parakeets.maxFlightAltitude, 0x71b31 + i * 419
    );
    parakeets.push({
      id, index: i, root, proxyMesh, headPivot, lowerBeak, throatMesh, tailPivot,
      flyWingL, flyWingR, foldWingL, foldWingR,
      schedule: sched, pool: sharedBirdPerchPool, anchors: allTreePerchesWorld,
      flapHz: 6.4, phase: i * 1.1, headBobRate: 1.9,
      callTimerSec: 0, lastFlybyMs: 0, flybyTimerSec: 0, flybyDurationSec: 2.8,
      flybyOrigin: new three.Vector3(), flybyCenter: new three.Vector3(), tributeTimerSec: 0,
      prevPos: new three.Vector3(),
    });
  }

  // =========================================================================
  // 5. NEW 4 Red-Vented Bulbuls (`بلبل` — Dark Crest, Warm Brown Back, Crimson Undertail!)
  // =========================================================================
  const bulbulBodyMat = new three.MeshStandardMaterial({
    color: new three.Color(cfg.bulbuls.colorHex),
    roughness: 0.56, emissive: 0x1c130e, emissiveIntensity: 0.28, side: three.DoubleSide,
  });
  const bulbulHeadMat = new three.MeshStandardMaterial({
    color: 0x171412, roughness: 0.48, emissive: 0x0b0908, emissiveIntensity: 0.22,
  });
  const bulbulVentMat = new three.MeshStandardMaterial({
    color: new three.Color(cfg.bulbuls.ventColorHex),
    roughness: 0.42, emissive: 0x5c0c14, emissiveIntensity: 0.48,
  });
  matsToDispose.push(bulbulBodyMat, bulbulHeadMat, bulbulVentMat);

  const bulbuls: ScheduledBirdUnit[] = [];
  for (let i = 0; i < cfg.bulbuls.count; i += 1) {
    const id = `bulbul-${i + 1}`;
    const root = new three.Group();
    root.scale.setScalar(cfg.bulbuls.scaleMultiplier * 1.15);
    root.add(new three.Mesh(spBodyGeo, bulbulBodyMat));

    const throatMesh = new three.Mesh(spHeadGeo, bulbulHeadMat);
    throatMesh.position.set(0, 0.015, -0.038);
    throatMesh.scale.setScalar(0.75);
    root.add(throatMesh);

    const headPivot = new three.Group();
    headPivot.position.set(0, 0.028, -0.048);
    const crest = new three.Mesh(crestGeo, bulbulHeadMat);
    crest.scale.setScalar(0.85);
    const lowerBeak = new three.Mesh(koelBeakL, darkEyeMat);
    lowerBeak.scale.setScalar(0.55);
    lowerBeak.position.set(0, -0.002, -0.022);
    headPivot.add(new three.Mesh(spHeadGeo, bulbulHeadMat), crest, lowerBeak);
    root.add(headPivot);

    const vent = new three.Mesh(spHeadGeo, bulbulVentMat);
    vent.scale.set(0.68, 0.56, 0.72);
    vent.position.set(0, -0.018, 0.038);
    root.add(vent);

    const tailPivot = new three.Group();
    tailPivot.position.set(0, -0.008, 0.042);
    tailPivot.add(new three.Mesh(spTailGeo, bulbulHeadMat));
    root.add(tailPivot);

    const flyWingL = new three.Mesh(spWingL, bulbulBodyMat);
    const flyWingR = new three.Mesh(spWingR, bulbulBodyMat);
    flyWingL.position.set(-0.022, 0.01, 0);
    flyWingR.position.set(0.022, 0.01, 0);
    const foldWingL = new three.Mesh(birdFoldedWingGeo, bulbulBodyMat);
    const foldWingR = new three.Mesh(birdFoldedWingGeo, bulbulBodyMat);
    foldWingL.scale.setScalar(0.50);
    foldWingR.scale.setScalar(0.50);
    foldWingL.position.set(-0.028, 0, 0.01);
    foldWingR.position.set(0.028, 0, 0.01);
    root.add(flyWingL, flyWingR, foldWingL, foldWingR);
    group.add(root);

    const proxyMesh = new three.Mesh(bbProxyGeo, proxyHiddenMat);
    proxyMesh.userData = { gulshanWildlifeKind: 'bulbul', gulshanBulbulId: id, gulshanBulbulIndex: i };
    gardenInteractableGroup.add(proxyMesh);
    bulbulHitProxies.push(proxyMesh);

    const sched = createBirdScheduleAgent(
      id, 'bulbul', allTreePerchesWorld, 4 + i * 4, i % 2 === 1,
      cfg.bulbuls.restDurationSec, cfg.bulbuls.flightDurationSec,
      cfg.bulbuls.minFlightAltitude, cfg.bulbuls.maxFlightAltitude, 0x82d41 + i * 509
    );
    bulbuls.push({
      id, index: i, root, proxyMesh, headPivot, lowerBeak, throatMesh, tailPivot,
      flyWingL, flyWingR, foldWingL, foldWingR,
      schedule: sched, pool: sharedBirdPerchPool, anchors: allTreePerchesWorld,
      flapHz: 8.2, phase: i * 1.5, headBobRate: 2.8,
      callTimerSec: 0, lastFlybyMs: 0, flybyTimerSec: 0, flybyDurationSec: 2.2,
      flybyOrigin: new three.Vector3(), flybyCenter: new three.Vector3(), tributeTimerSec: 0,
      prevPos: new three.Vector3(),
    });
  }

  // =========================================================================
  // 6. NEW 4 Iridescent Sunbirds (`شکرخورے` — Teal Back, Saffron Belly, Near Hero Flowers!)
  // =========================================================================
  const sunbirdBackMat = new three.MeshStandardMaterial({
    color: new three.Color(cfg.sunbirds.colorHex),
    roughness: 0.18, metalness: 0.48, envMapIntensity: 1.2,
    emissive: 0x0b4a36, emissiveIntensity: 0.42, side: three.DoubleSide,
  });
  const sunbirdChestMat = new three.MeshStandardMaterial({
    color: new three.Color(cfg.sunbirds.chestColorHex),
    roughness: 0.36, emissive: 0x5c4408, emissiveIntensity: 0.44,
  });
  matsToDispose.push(sunbirdBackMat, sunbirdChestMat);

  const sunbirds: ScheduledBirdUnit[] = [];
  for (let i = 0; i < cfg.sunbirds.count; i += 1) {
    const id = `sunbird-${i + 1}`;
    const root = new three.Group();
    root.scale.setScalar(cfg.sunbirds.scaleMultiplier * 0.95);
    root.add(new three.Mesh(spBodyGeo, sunbirdBackMat));

    const throatMesh = new three.Mesh(spHeadGeo, sunbirdChestMat);
    throatMesh.position.set(0, -0.008, -0.022);
    throatMesh.scale.set(0.92, 0.85, 1.05);
    root.add(throatMesh);

    const headPivot = new three.Group();
    headPivot.position.set(0, 0.024, -0.044);
    const beak = new three.Mesh(sunbirdBeakGeo, darkEyeMat);
    const lowerBeak = new three.Mesh(koelBeakL, darkEyeMat);
    lowerBeak.scale.setScalar(0.35);
    headPivot.add(new three.Mesh(spHeadGeo, sunbirdBackMat), beak, lowerBeak);
    root.add(headPivot);

    const tailPivot = new three.Group();
    tailPivot.position.set(0, -0.008, 0.036);
    tailPivot.add(new three.Mesh(spTailGeo, sunbirdBackMat));
    root.add(tailPivot);

    const flyWingL = new three.Mesh(spWingL, sunbirdBackMat);
    const flyWingR = new three.Mesh(spWingR, sunbirdBackMat);
    flyWingL.position.set(-0.020, 0.01, 0);
    flyWingR.position.set(0.020, 0.01, 0);
    const foldWingL = new three.Mesh(birdFoldedWingGeo, sunbirdBackMat);
    const foldWingR = new three.Mesh(birdFoldedWingGeo, sunbirdBackMat);
    foldWingL.scale.setScalar(0.38);
    foldWingR.scale.setScalar(0.38);
    foldWingL.position.set(-0.024, 0, 0.008);
    foldWingR.position.set(0.024, 0, 0.008);
    root.add(flyWingL, flyWingR, foldWingL, foldWingR);
    group.add(root);

    const proxyMesh = new three.Mesh(sbProxyGeo, proxyHiddenMat);
    proxyMesh.userData = { gulshanWildlifeKind: 'sunbird', gulshanSunbirdId: id, gulshanSunbirdIndex: i };
    gardenInteractableGroup.add(proxyMesh);
    sunbirdHitProxies.push(proxyMesh);

    const sched = createBirdScheduleAgent(
      id, 'sunbird', flowerWorldAnchors, 2 + i * 4, i % 2 === 0,
      cfg.sunbirds.restDurationSec, cfg.sunbirds.flightDurationSec,
      cfg.sunbirds.minFlightAltitude, cfg.sunbirds.maxFlightAltitude, 0x94e17 + i * 607
    );
    sunbirds.push({
      id, index: i, root, proxyMesh, headPivot, lowerBeak, throatMesh, tailPivot,
      flyWingL, flyWingR, foldWingL, foldWingR,
      schedule: sched, pool: sharedBirdPerchPool, anchors: flowerWorldAnchors,
      flapHz: 14.5, phase: i * 1.9, headBobRate: 3.4,
      callTimerSec: 0, lastFlybyMs: 0, flybyTimerSec: 0, flybyDurationSec: 1.8,
      flybyOrigin: new three.Vector3(), flybyCenter: new three.Vector3(), tributeTimerSec: 0,
      prevPos: new three.Vector3(),
    });
  }

  // =========================================================================
  // 7. 18 Sparrows / Songbirds (`چڑیا`) — Scheduler Rest-Fly-Rest (1.25-2.75m)
  // =========================================================================
  const sparrowMats = cfg.sparrows.palette.map((hex) => {
    const m = new three.MeshStandardMaterial({
      color: new three.Color(hex),
      roughness: 0.56,
      emissive: new three.Color(hex).multiplyScalar(0.22),
      emissiveIntensity: 0.30,
      side: three.DoubleSide,
    });
    matsToDispose.push(m);
    return m;
  });

  const songbirds: ScheduledBirdUnit[] = [];
  for (let i = 0; i < cfg.sparrows.count; i += 1) {
    const sMat = sparrowMats[i % sparrowMats.length]!;
    const id = `sparrow-${i + 1}`;
    const root = new three.Group();
    root.scale.setScalar(cfg.sparrows.scaleMultiplier * (0.94 + (i % 3) * 0.06));
    root.add(new three.Mesh(spBodyGeo, sMat));

    const throatMesh = new three.Mesh(spHeadGeo, sMat);
    throatMesh.position.set(0, 0.015, -0.036);
    throatMesh.scale.setScalar(0.75);
    root.add(throatMesh);

    const headPivot = new three.Group();
    headPivot.position.set(0, 0.025, -0.048);
    const lowerBeak = new three.Mesh(koelBeakL, paleBeakMat);
    lowerBeak.scale.setScalar(0.6);
    lowerBeak.position.set(0, -0.002, -0.024);
    headPivot.add(new three.Mesh(spHeadGeo, sMat), lowerBeak);
    root.add(headPivot);

    const tailPivot = new three.Group();
    tailPivot.position.set(0, -0.01, 0.04);
    tailPivot.add(new three.Mesh(spTailGeo, sMat));
    root.add(tailPivot);

    const flyWingL = new three.Mesh(spWingL, sMat);
    const flyWingR = new three.Mesh(spWingR, sMat);
    flyWingL.position.set(-0.022, 0.01, 0);
    flyWingR.position.set(0.022, 0.01, 0);
    const foldWingL = new three.Mesh(birdFoldedWingGeo, sMat);
    const foldWingR = new three.Mesh(birdFoldedWingGeo, sMat);
    foldWingL.scale.setScalar(0.45);
    foldWingR.scale.setScalar(0.45);
    foldWingL.position.set(-0.026, 0, 0.01);
    foldWingR.position.set(0.026, 0, 0.01);
    root.add(flyWingL, flyWingR, foldWingL, foldWingR);
    group.add(root);

    const proxyMesh = new three.Mesh(spProxyGeo, proxyHiddenMat);
    proxyMesh.userData = { gulshanWildlifeKind: 'sparrow', gulshanSparrowId: id, gulshanSparrowIndex: i };
    gardenInteractableGroup.add(proxyMesh);
    sparrowHitProxies.push(proxyMesh);

    const sched = createBirdScheduleAgent(
      id, 'sparrow', allTreePerchesWorld, i % allTreePerchesWorld.length, i % 2 === 0,
      cfg.sparrows.restDurationSec, cfg.sparrows.flightDurationSec,
      cfg.sparrows.minFlightAltitude, cfg.sparrows.maxFlightAltitude, 0x22f89 + i * 257
    );
    songbirds.push({
      id, index: i, root, proxyMesh, headPivot, lowerBeak, throatMesh, tailPivot,
      flyWingL, flyWingR, foldWingL, foldWingR,
      schedule: sched, pool: sharedBirdPerchPool, anchors: allTreePerchesWorld,
      flapHz: 9.2 + (i % 4) * 0.6, phase: i * 0.65, headBobRate: 3.1,
      callTimerSec: 0, lastFlybyMs: 0, flybyTimerSec: 0, flybyDurationSec: 2.0,
      flybyOrigin: new three.Vector3(), flybyCenter: new three.Vector3(), tributeTimerSec: 0,
      prevPos: new three.Vector3(),
    });
  }

  // =========================================================================
  // 8. 4 ALL-FRONT White Swans (`ہنس` — Clearly in Front of the Waterfall!)
  // =========================================================================
  const sSpecs = buildSwanSpecs().slice(0, cfg.swans.count);
  const swanBodyGeo = new three.SphereGeometry(0.14, 12, 9);
  swanBodyGeo.scale(0.88, 0.72, 1.58);
  const swanNeckGeo = new three.TubeGeometry(
    new three.CatmullRomCurve3([
      new three.Vector3(0, 0.04, -0.15),
      new three.Vector3(0, 0.18, -0.22),
      new three.Vector3(0, 0.34, -0.19),
      new three.Vector3(0, 0.42, -0.27),
    ]),
    10, 0.032, 7, false
  );
  const swanHeadGeo = new three.SphereGeometry(0.042, 8, 7);
  const swanBillGeo = new three.ConeGeometry(0.018, 0.068, 6);
  swanBillGeo.rotateX(-Math.PI * 0.5);
  const swanArchWingGeo = new three.SphereGeometry(0.11, 8, 6);
  swanArchWingGeo.scale(0.45, 0.72, 1.48);
  const swanWakeGeo = new three.RingGeometry(0.14, 0.28, 16, 1, Math.PI * 0.25, Math.PI * 1.5);
  swanWakeGeo.rotateX(-Math.PI * 0.5);
  geosToDispose.push(swanBodyGeo, swanNeckGeo, swanHeadGeo, swanBillGeo, swanArchWingGeo, swanWakeGeo);

  const swanWhiteMat = new three.MeshStandardMaterial({
    color: 0xfbfaf6, roughness: 0.42, metalness: 0.03, envMapIntensity: 0.74,
    emissive: 0x2f343e, emissiveIntensity: 0.36, side: three.DoubleSide,
  });
  const swanBillMat = new three.MeshStandardMaterial({
    color: 0xf28c28, roughness: 0.40, emissive: 0x3b1d04, emissiveIntensity: 0.24,
  });
  const swanWakeMat = new three.MeshBasicMaterial({
    color: 0xdff2ff, transparent: true, opacity: 0.34, depthWrite: false, side: three.DoubleSide,
  });
  matsToDispose.push(swanWhiteMat, swanBillMat, swanWakeMat);

  interface SwanUnit {
    readonly id: string;
    readonly index: number;
    readonly root: THREE.Group;
    readonly proxyMesh: THREE.Mesh;
    readonly neckGroup: THREE.Group;
    readonly leftWing: THREE.Object3D;
    readonly rightWing: THREE.Object3D;
    readonly wakeMesh: THREE.Mesh;
    readonly curve: THREE.CatmullRomCurve3;
    readonly speed: number;
    readonly phase: number;
  }
  const swans: SwanUnit[] = [];
  for (let i = 0; i < sSpecs.length; i += 1) {
    const sw = sSpecs[i]!;
    const root = new three.Group();
    root.scale.setScalar(sw.scale * cfg.swans.scaleMultiplier);
    root.add(new three.Mesh(swanBodyGeo, swanWhiteMat));

    const neckGroup = new three.Group();
    const hd = new three.Mesh(swanHeadGeo, swanWhiteMat);
    hd.position.set(0, 0.42, -0.28);
    const bill = new three.Mesh(swanBillGeo, swanBillMat);
    bill.position.set(0, 0.412, -0.336);
    neckGroup.add(new three.Mesh(swanNeckGeo, swanWhiteMat), hd, bill);
    root.add(neckGroup);

    const leftWing = new three.Mesh(swanArchWingGeo, swanWhiteMat);
    const rightWing = new three.Mesh(swanArchWingGeo, swanWhiteMat);
    leftWing.position.set(-0.088, 0.058, 0.035);
    rightWing.position.set(0.088, 0.058, 0.035);
    leftWing.rotation.set(0.14, 0, 0.18);
    rightWing.rotation.set(0.14, 0, -0.18);
    root.add(leftWing, rightWing);

    const wakeMesh = new three.Mesh(swanWakeGeo, swanWakeMat);
    wakeMesh.position.set(0, 0.008, 0.08);
    root.add(wakeMesh);
    group.add(root);

    const curve = new three.CatmullRomCurve3(
      sw.controlPoints.map((pt) => new three.Vector3(...pt).applyMatrix4(options.suiteOriginMat)),
      true, 'catmullrom', 0.5
    );
    const proxyMesh = new three.Mesh(swProxyGeo, proxyHiddenMat);
    proxyMesh.userData = { gulshanWildlifeKind: 'swan', gulshanSwanId: sw.id, gulshanSwanIndex: i };
    gardenInteractableGroup.add(proxyMesh);
    swanHitProxies.push(proxyMesh);

    swans.push({ id: sw.id, index: i, root, proxyMesh, neckGroup, leftWing, rightWing, wakeMesh, curve, speed: sw.speed, phase: sw.phase });
  }

  // =========================================================================
  // 9. 7 Visible Playful Glossy Frogs (`1.48x` scale — 4 FRONT_FROG_BOULDERS + 3 Pathway!)
  // =========================================================================
  const fSpecs = buildFrogSpecs().slice(0, cfg.frogs.count);
  const frogBodyGeo = new three.SphereGeometry(0.044, 10, 8);
  frogBodyGeo.scale(1.05, 0.72, 1.38);
  const frogHeadGeo = new three.SphereGeometry(0.030, 8, 6);
  frogHeadGeo.scale(1.12, 0.78, 1.0);
  const frogEyeGeo = new three.SphereGeometry(0.009, 6, 5);
  const frogThroatGeo = new three.SphereGeometry(0.023, 8, 6);
  const frogHindLegGeo = new three.CapsuleGeometry(0.011, 0.055, 3, 5);
  frogHindLegGeo.rotateX(Math.PI * 0.42);
  frogHindLegGeo.translate(0, -0.008, 0.028);
  const frogForeLegGeo = new three.CapsuleGeometry(0.007, 0.034, 3, 4);
  frogForeLegGeo.rotateX(-0.35);
  const frogShadowGeo = new three.CircleGeometry(0.075, 12);
  frogShadowGeo.rotateX(-Math.PI * 0.5);
  geosToDispose.push(frogBodyGeo, frogHeadGeo, frogEyeGeo, frogThroatGeo, frogHindLegGeo, frogForeLegGeo, frogShadowGeo);

  const frogEyeMat = new three.MeshStandardMaterial({ color: 0xffe054, emissive: 0x5c4408, emissiveIntensity: 0.45, roughness: 0.14 });
  const frogSacMat = new three.MeshStandardMaterial({ color: 0xf4ffe4, emissive: 0x5f8545, emissiveIntensity: 0.42, roughness: 0.34 });
  const frogShadowMat = new three.MeshBasicMaterial({ map: textures.mistSpriteTex, color: 0x050907, transparent: true, opacity: 0.42, depthWrite: false });
  matsToDispose.push(frogEyeMat, frogSacMat, frogShadowMat);

  interface FrogUnit {
    readonly id: string;
    readonly index: number;
    readonly root: THREE.Group;
    readonly proxyMesh: THREE.Mesh;
    readonly bodyPivot: THREE.Group;
    readonly throatSac: THREE.Mesh;
    readonly hindLegL: THREE.Mesh;
    readonly hindLegR: THREE.Mesh;
    readonly habitat: 'waterfall' | 'pathway';
    readonly waypointsWorld: readonly THREE.Vector3[];
    readonly waypointsLocal: readonly (readonly [number, number])[];
    readonly jumpPeriodSec: number;
    readonly phase: number;
    croakTimerSec: number;
    quipHopTimerSec: number;
    wasAirborne: boolean;
  }
  const frogs: FrogUnit[] = [];
  for (let i = 0; i < fSpecs.length; i += 1) {
    const fs = fSpecs[i]!;
    const fCol = new three.Color(0x3ad14e).offsetHSL(fs.hueShift, 0.06, 0.06);
    const frogSkinMat = new three.MeshStandardMaterial({
      color: fCol, roughness: 0.13, metalness: 0.08, envMapIntensity: 1.28,
      emissive: 0x15451b, emissiveIntensity: 0.38,
    });
    matsToDispose.push(frogSkinMat);

    const root = new three.Group();
    root.scale.setScalar(fs.scale * cfg.frogs.scaleMultiplier);
    const shadow = new three.Mesh(frogShadowGeo, frogShadowMat);
    shadow.position.y = 0.004;
    root.add(shadow);

    const bodyPivot = new three.Group();
    bodyPivot.position.y = 0.032;
    const torso = new three.Mesh(frogBodyGeo, frogSkinMat);
    torso.rotation.x = 0.26;
    const head = new three.Mesh(frogHeadGeo, frogSkinMat);
    head.position.set(0, 0.024, -0.042);
    const eL = new three.Mesh(frogEyeGeo, frogEyeMat);
    eL.position.set(-0.018, 0.042, -0.046);
    const eR = new three.Mesh(frogEyeGeo, frogEyeMat);
    eR.position.set(0.018, 0.042, -0.046);
    const throatSac = new three.Mesh(frogThroatGeo, frogSacMat);
    throatSac.position.set(0, 0.008, -0.048);
    const foreL = new three.Mesh(frogForeLegGeo, frogSkinMat);
    foreL.position.set(-0.028, -0.006, -0.032);
    const foreR = new three.Mesh(frogForeLegGeo, frogSkinMat);
    foreR.position.set(0.028, -0.006, -0.032);
    const hindLegL = new three.Mesh(frogHindLegGeo, frogSkinMat);
    hindLegL.position.set(-0.034, -0.010, 0.022);
    const hindLegR = new three.Mesh(frogHindLegGeo, frogSkinMat);
    hindLegR.position.set(0.034, -0.010, 0.022);
    bodyPivot.add(torso, head, eL, eR, throatSac, foreL, foreR, hindLegL, hindLegR);
    root.add(bodyPivot);
    group.add(root);

    const waypointsWorld = fs.waypoints.map((pt) => new three.Vector3(...pt).applyMatrix4(options.suiteOriginMat));
    const waypointsLocal = fs.waypoints.map((pt) => [pt[0], pt[2]] as const);
    root.position.copy(waypointsWorld[0]!);

    const proxyMesh = new three.Mesh(frProxyGeo, proxyHiddenMat);
    proxyMesh.userData = { gulshanWildlifeKind: 'frog', gulshanFrogId: fs.id, gulshanFrogIndex: i };
    gardenInteractableGroup.add(proxyMesh);
    frogHitProxies.push(proxyMesh);

    const [loHop, hiHop] = cfg.frogs.hopIntervalSec;
    const hopDur = loHop + ((i * 0.37) % 1) * Math.max(0.2, hiHop - loHop);
    frogs.push({
      id: fs.id, index: i, root, proxyMesh, bodyPivot, throatSac, hindLegL, hindLegR,
      habitat: fs.habitat, waypointsWorld, waypointsLocal,
      jumpPeriodSec: hopDur, phase: fs.phase,
      croakTimerSec: 0, quipHopTimerSec: 0, wasAirborne: false,
    });
  }

  return {
    group,
    gardenInteractableGroup,
    butterflyHitProxies,
    swanHitProxies,
    pigeonHitProxies,
    koelHitProxies,
    parakeetHitProxies,
    bulbulHitProxies,
    sunbirdHitProxies,
    sparrowHitProxies,
    frogHitProxies,
    butterflyCount: butterflyUnits.length,
    koelCount: koels.length,
    pigeonCount: pigeons.length,
    parakeetCount: parakeets.length,
    bulbulCount: bulbuls.length,
    sunbirdCount: sunbirds.length,
    swanCount: swans.length,
    sparrowCount: songbirds.length,
    frogCount: frogs.length,
    sparrowTreePerches,
    triggerPigeonFlybyGroup(pigeonId: string, cameraPos?: THREE.Vector3): void {
      const target = pigeons.find((p) => p.id === pigeonId) ?? pigeons[0];
      if (!target) return;
      const center = cameraPos
        ? cameraPos.clone().add(new three.Vector3(0, 1.45, -1.6).applyQuaternion(suiteQuat))
        : target.root.position.clone().add(new three.Vector3(0, 1.2, 0));
      const ranked = [...pigeons].sort(
        (a, b) => a.root.position.distanceToSquared(target.root.position) - b.root.position.distanceToSquared(target.root.position)
      );
      const trio = [target, ...ranked.filter((p) => p.id !== target.id).slice(0, 2)];
      for (const pg of trio) {
        pg.flybyOrigin.copy(pg.root.position);
        pg.flybyCenter.copy(center);
        pg.flybyDurationSec = 3.8;
        pg.flybyTimerSec = 3.8;
        forceDepartWildlifeAgent(pg.schedule, pg.anchors, pg.pool.occupiedPerchIds, true);
      }
      for (let i = 0; i < featherPool.length; i += 1) {
        const f = featherPool[i]!;
        f.active = true;
        f.ageSec = (i % 6) * 0.08;
        f.lifeSec = 3.2 + (i % 4) * 0.35;
        f.mesh.visible = true;
        f.mesh.position.set(
          center.x + ((i % 7) - 3) * 0.46,
          center.y + 0.85 + (i % 3) * 0.32,
          center.z + (((i + 1) % 5) - 2) * 0.42
        );
      }
    },
    triggerKoelTribute(koelId: string, cameraPos?: THREE.Vector3): void {
      const k = koels.find((item) => item.id === koelId) ?? koels[0];
      if (!k) return;
      k.callTimerSec = 3.2;
      if (k.schedule.state !== 'PERCHED' && cameraPos) {
        k.flybyOrigin.copy(k.root.position);
        k.flybyCenter.copy(cameraPos).add(new three.Vector3(0, 1.55, -2.0).applyQuaternion(suiteQuat));
        k.flybyDurationSec = 3.2;
        k.flybyTimerSec = 3.2;
      } else {
        k.tributeTimerSec = 4.0;
      }
      const beakWorld = k.headPivot.getWorldPosition(new three.Vector3());
      for (const ring of waveRings) {
        ring.active = true;
        ring.ageSec = -ring.delaySec;
        ring.origin.copy(beakWorld);
        ring.mesh.position.copy(beakWorld);
        ring.mesh.scale.setScalar(0.5);
        ring.mesh.visible = false;
      }
    },
    triggerParakeetFlutter(parakeetId: string): void {
      const pk = parakeets.find((p) => p.id === parakeetId);
      if (!pk) return;
      pk.callTimerSec = 2.0;
      forceDepartWildlifeAgent(pk.schedule, pk.anchors, pk.pool.occupiedPerchIds, true);
    },
    triggerBulbulHop(bulbulId: string): void {
      const bb = bulbuls.find((b) => b.id === bulbulId);
      if (!bb) return;
      bb.callTimerSec = 1.6;
      forceDepartWildlifeAgent(bb.schedule, bb.anchors, bb.pool.occupiedPerchIds, false);
    },
    triggerSunbirdDart(sunbirdId: string): void {
      const sb = sunbirds.find((s) => s.id === sunbirdId);
      if (!sb) return;
      sb.callTimerSec = 1.3;
      forceDepartWildlifeAgent(sb.schedule, sb.anchors, sb.pool.occupiedPerchIds, false);
    },
    triggerSparrowCrossTreeHop(birdId: string): void {
      const sp = songbirds.find((item) => item.id === birdId);
      if (!sp) return;
      sp.callTimerSec = 1.6;
      forceDepartWildlifeAgent(sp.schedule, sp.anchors, sp.pool.occupiedPerchIds, false);
    },
    triggerFrogQuipHop(frogId: string): void {
      const f = frogs.find((item) => item.id === frogId);
      if (!f) return;
      f.croakTimerSec = 2.6;
      f.quipHopTimerSec = 1.15;
      if (f.habitat === 'waterfall' || findContainingGardenPuddle(f.waypointsLocal[0]![0], f.waypointsLocal[0]![1]) !== null) {
        spawnFrogWaterRing(f.root.position);
      }
    },
    triggerClimaxCelebration(cameraPos?: THREE.Vector3): void {
      const center = cameraPos
        ? cameraPos.clone().add(new three.Vector3(0, 1.85, -4.5).applyQuaternion(suiteQuat))
        : new three.Vector3(0, 2.5, -5.5).applyMatrix4(options.suiteOriginMat);
      for (const list of [pigeons.slice(0, 3), parakeets.slice(0, 2), bulbuls.slice(0, 2)]) {
        for (const b of list) {
          b.flybyOrigin.copy(b.root.position);
          b.flybyCenter.copy(center);
          b.flybyDurationSec = 4.6;
          b.flybyTimerSec = 4.6;
        }
      }
      for (let i = 0; i < featherPool.length; i += 1) {
        const f = featherPool[i]!;
        f.active = true;
        f.ageSec = (i % 6) * 0.1;
        f.lifeSec = 5.2 + (i % 4) * 0.45;
        f.mesh.visible = true;
        f.mesh.position.set(
          center.x + ((i % 9) - 4) * 0.72,
          center.y + 1.4 + (i % 3) * 0.48,
          center.z + (((i + 1) % 6) - 2.5) * 0.78
        );
      }
    },
    getSparrowPerchInfo(birdId: string): { readonly perchIndex: number; readonly treeId: string } | null {
      const sp = songbirds.find((item) => item.id === birdId);
      if (!sp) return null;
      const idx = Math.max(0, allTreePerchesWorld.findIndex((a) => a.id === sp.schedule.targetAnchor.id));
      return { perchIndex: idx, treeId: sp.schedule.targetAnchor.treeId ?? 'tree-0' };
    },
    getActiveButterflyHitProxy(activeButterflyId: string | null): THREE.Object3D | null {
      if (!activeButterflyId) return null;
      return butterflyById.get(activeButterflyId)?.proxyMesh ?? null;
    },
    getButterflyScreenPos(butterflyId: string | null, camera?: THREE.PerspectiveCamera): { readonly x: number; readonly y: number } {
      if (!butterflyId || !camera) return { x: 50, y: 50 };
      const unit = butterflyById.get(butterflyId);
      if (!unit) return { x: 50, y: 50 };
      scratchProj.copy(unit.root.position).project(camera);
      if (scratchProj.z <= -1 || scratchProj.z >= 1) return { x: 50, y: 50 };
      return {
        x: Number(Math.max(10, Math.min(90, (scratchProj.x + 1) * 50)).toFixed(2)),
        y: Number(Math.max(10, Math.min(90, (1 - scratchProj.y) * 50)).toFixed(2)),
      };
    },
    resetInteractionVisuals(): void {
      for (const bf of butterflyUnits) {
        bf.hoverLagReady = false;
        bf.wasHoveringOrApproaching = false;
        bf.sparkleBurstDone = false;
        bf.wingMat.emissiveIntensity = 0.46;
      }
      for (const b of releaseBursts) { b.active = false; b.ageSec = 0; }
      for (const f of featherPool) { f.active = false; f.mesh.visible = false; }
      for (const wr of waveRings) { wr.active = false; wr.mesh.visible = false; wr.mat.opacity = 0; }
      for (const fr of frogRings) { fr.active = false; fr.mesh.visible = false; fr.mat.opacity = 0; }
      for (const list of [pigeons, koels, parakeets, bulbuls, sunbirds, songbirds]) {
        for (const b of list) { b.flybyTimerSec = 0; b.tributeTimerSec = 0; }
      }
      for (const fr of frogs) { fr.quipHopTimerSec = 0; }
      heartRippleMesh.visible = false;
      heartRipple.material.uniforms.uAlpha!.value = 0;
      wlPoints.visible = false;
      wlMat.opacity = 0;
      sparklePoints.visible = false;
    },
    triggerKoelCallVisual(birdIndex: number, durationSec: number): void {
      const k = koels[birdIndex % Math.max(1, koels.length)];
      if (k) k.callTimerSec = Math.max(k.callTimerSec, durationSec);
    },
    triggerFrogCroakVisual(frogIndex: number, durationSec: number): void {
      const f = frogs[frogIndex % Math.max(1, frogs.length)];
      if (f) f.croakTimerSec = Math.max(f.croakTimerSec, durationSec);
    },
    triggerSongbirdChirpVisual(birdIndex: number, durationSec: number): void {
      const s = songbirds[birdIndex % Math.max(1, songbirds.length)];
      if (s) s.callTimerSec = Math.max(s.callTimerSec, durationSec);
    },
    update(
      elapsedSec: number,
      dtSec: number,
      camWorldPos?: THREE.Vector3,
      wingTriggerDistM = 6.5,
      onWingFlyby?: (pan: number, worldPos: THREE.Vector3) => void,
      onPuddleSplash?: (worldX: number, worldZ: number) => void,
      camera?: THREE.PerspectiveCamera,
      interactionState?: GardenWildlifeInteractionState
    ): void {
      const dt = Math.min(0.05, Math.max(0.001, dtSec));

      let hasForegroundTarget = false;
      if (camera) {
        camera.getWorldDirection(scratchCamForward).normalize();
        scratchCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
        scratchCamRight.crossVectors(scratchCamForward, scratchCamUp).normalize();
        scratchHoverTarget
          .copy(camera.position)
          .addScaledVector(scratchCamForward, 0.80)
          .addScaledVector(scratchCamRight, -0.06)
          .addScaledVector(scratchCamUp, -0.10);
        scratchLookMat.lookAt(scratchHoverTarget, camera.position, scratchCamUp);
        scratchHoverQuat.setFromRotationMatrix(scratchLookMat);
        scratchEuler.set(-0.52, 0.16, Math.sin(elapsedSec * 1.1) * 0.08, 'YXZ');
        scratchHoverOffsetQuat.setFromEuler(scratchEuler);
        scratchHoverQuat.multiply(scratchHoverOffsetQuat);
        hasForegroundTarget = true;
      }

      const activeBfId = interactionState?.activeButterflyId ?? null;
      const activeBfPhase = interactionState?.activeButterflyPhase ?? null;
      const activeBfProgress = interactionState?.activeButterflyProgress ?? 0;
      const climaxPhase = interactionState?.climaxState.phase ?? 'IDLE';
      const climaxTotalSec = interactionState?.climaxState.totalElapsedSec ?? 0;
      const isVortexActive =
        climaxPhase === 'GLIDING' || climaxPhase === 'CELEBRATING' || climaxPhase === 'REVEALED' || climaxPhase === 'RETURNING';
      const vortexBlend =
        climaxPhase === 'GLIDING'
          ? Math.min(1, (interactionState?.climaxState.phaseElapsedSec ?? 0) / 1.8)
          : climaxPhase === 'CELEBRATING' || climaxPhase === 'REVEALED'
            ? 1.0
            : climaxPhase === 'RETURNING'
              ? Math.max(0, 1 - (interactionState?.climaxState.phaseElapsedSec ?? 0) / 1.4)
              : 0;

      // 1. Update ALL 24 Scheduler-Driven Multi-Color Butterflies + Foreground Hover + Climax Double-Helix Vortex
      let hoveringUnitForSparkles: ButterflyUnit | null = null;
      for (let bfOrder = 0; bfOrder < butterflyUnits.length; bfOrder += 1) {
        const bf = butterflyUnits[bfOrder]!;
        stepWildlifeAgent(bf.schedule, dt, flowerWorldAnchors, bfSchedulerPool.occupiedPerchIds);
        sampleScheduledAgentPosition(bf.schedule, tmpPt);

        let loopFlapAngle = 0;
        if (bf.schedule.state === 'PERCHED') {
          bf.loopPos.set(tmpPt.x, tmpPt.y + Math.sin(elapsedSec * 2.1 + bf.phase) * 0.014, tmpPt.z);
          scratchEuler.set(0.08, Math.sin(elapsedSec * 0.4 + bf.phase) * 0.3, 0, 'YXZ');
          bf.loopQuat.setFromEuler(scratchEuler);
          loopFlapAngle = 0.28 + 0.58 * (0.5 + 0.5 * Math.sin(elapsedSec * 3.8 + bf.phase));
        } else {
          const prevX = bf.loopPos.x;
          const prevZ = bf.loopPos.z;
          const wobbleX = Math.sin(elapsedSec * 2.8 + bf.phase) * 0.12;
          const wobbleZ = Math.cos(elapsedSec * 2.1 + bf.phase) * 0.10;
          bf.loopPos.set(tmpPt.x + wobbleX, tmpPt.y, tmpPt.z + wobbleZ);
          scratchEuler.set(0.14, Math.atan2(-(bf.loopPos.x - prevX), -(bf.loopPos.z - prevZ)), Math.sin(elapsedSec * 4.5 + bf.phase) * 0.16, 'YXZ');
          bf.loopQuat.setFromEuler(scratchEuler);
          loopFlapAngle = Math.sin(elapsedSec * bf.flapHz * Math.PI * 2 + bf.phase) * 1.08 + 0.16;
        }

        const isActive = activeBfId === bf.id && activeBfPhase !== null && hasForegroundTarget;
        const retEntry = interactionState?.returningButterflies.find((r) => r.id === bf.id) ?? null;

        if (isVortexActive && vortexBlend > 0.01) {
          // Luminous golden double-helix sweeping ALL 24 butterflies across front sky above waterfall!
          const strand = bfOrder % 2 === 0 ? 1 : -1;
          const baseAng = climaxTotalSec * 1.15 + (bfOrder / Math.max(1, butterflyUnits.length)) * Math.PI * 2;
          const zArc = -5.6 - Math.sin(baseAng * 0.5) * 4.4 + Math.cos(bfOrder * 0.9) * 0.7;
          const radius = 1.65 + (bfOrder % 4) * 0.36;
          const vx = Math.cos(baseAng) * radius * strand;
          const vy = 1.95 + Math.sin(baseAng * 1.5 + bfOrder * 0.4) * 0.95 + (bfOrder % 2) * 0.32;
          scratchNext.set(vx, vy, zArc).applyMatrix4(options.suiteOriginMat);
          const easeV = vortexBlend * vortexBlend * (3 - 2 * vortexBlend);
          bf.root.position.lerpVectors(bf.loopPos, scratchNext, easeV);
          scratchEuler.set(0.18, Math.atan2(-Math.sin(baseAng) * strand, Math.cos(baseAng)), Math.sin(baseAng) * 0.36, 'YXZ');
          bf.root.quaternion.setFromEuler(scratchEuler);
          const vFlap = Math.sin(elapsedSec * 10.5 * Math.PI * 2 + bf.phase) * 1.05 + 0.14;
          bf.leftWing.rotation.z = -vFlap;
          bf.rightWing.rotation.z = vFlap;
          bf.wingMat.emissiveIntensity = 0.46 + easeV * 0.28;
        } else if (isActive && (activeBfPhase === 'APPROACHING' || activeBfPhase === 'HOVERING')) {
          if (!bf.wasHoveringOrApproaching) {
            bf.liftSnapshotPos.copy(bf.root.position);
            bf.hoverLagPos.copy(scratchHoverTarget);
            bf.hoverLagReady = true;
            bf.wasHoveringOrApproaching = true;
            bf.sparkleBurstDone = false;
          }
          bf.hoverLagPos.lerp(scratchHoverTarget, 1 - Math.exp(-dt * 4.5));
          const p = Math.max(0, Math.min(1, activeBfProgress));
          const easeCubic = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
          bf.root.position.lerpVectors(bf.liftSnapshotPos, bf.hoverLagPos, easeCubic);
          if (activeBfPhase === 'APPROACHING') {
            bf.root.position.y += Math.sin(p * Math.PI) * 0.24;
          } else {
            bf.root.position.y += Math.sin(elapsedSec * 1.4 + bf.phase) * 0.018;
            hoveringUnitForSparkles = bf;
          }
          bf.root.quaternion.slerpQuaternions(bf.loopQuat, scratchHoverQuat, easeCubic);
          const hoverFlap = activeBfPhase === 'HOVERING'
            ? 0.22 + 0.68 * (0.5 + 0.5 * Math.sin(elapsedSec * 0.9 * Math.PI * 2))
            : loopFlapAngle * (1 - easeCubic * 0.5) + 0.55 * (easeCubic * 0.5);
          bf.leftWing.rotation.z = -hoverFlap;
          bf.rightWing.rotation.z = hoverFlap;
          bf.wingMat.emissiveIntensity = 0.46 + easeCubic * 0.28;
        } else if (retEntry && hasForegroundTarget) {
          if (bf.wasHoveringOrApproaching && !bf.sparkleBurstDone) {
            bf.sparkleBurstDone = true;
            bf.wasHoveringOrApproaching = false;
            spawnReleaseGoldSpecks(bf.root.position);
          }
          const rp = Math.max(0, Math.min(1, retEntry.progress));
          const easeRet = rp * rp * (3 - 2 * rp);
          bf.root.position.lerpVectors(bf.loopPos, bf.hoverLagReady ? bf.hoverLagPos : scratchHoverTarget, easeRet);
          bf.root.quaternion.slerpQuaternions(bf.loopQuat, scratchHoverQuat, easeRet);
          bf.leftWing.rotation.z = -loopFlapAngle;
          bf.rightWing.rotation.z = loopFlapAngle;
        } else {
          if (bf.wasHoveringOrApproaching) {
            bf.wasHoveringOrApproaching = false;
            bf.sparkleBurstDone = true;
            spawnReleaseGoldSpecks(bf.root.position);
          }
          bf.hoverLagReady = false;
          bf.root.position.copy(bf.loopPos);
          bf.root.quaternion.copy(bf.loopQuat);
          bf.leftWing.rotation.z = -loopFlapAngle;
          bf.rightWing.rotation.z = loopFlapAngle;
          bf.wingMat.emissiveIntensity += (0.46 - bf.wingMat.emissiveIntensity) * Math.min(1, dt * 4);
        }
        // Sync hit-proxy every single frame to animated world mesh position!
        bf.proxyMesh.position.copy(bf.root.position);
      }

      // Sparkle-dust pool
      let anySparkleVisible = false;
      const posAttr = sparkleGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = sparkleGeo.attributes.color as THREE.BufferAttribute;
      if (hoveringUnitForSparkles) {
        anySparkleVisible = true;
        scratchColor.set(hoveringUnitForSparkles.colorHex);
        for (let i = 0; i < HOVER_MOTE_COUNT; i += 1) {
          const seed = hoverMoteSeeds[i]!;
          const age = (elapsedSec * seed.speed + seed.phase) % 1.0;
          const fade = Math.sin(age * Math.PI);
          scratchWingTip
            .set(seed.wingSide * (0.065 + (i % 4) * 0.02), 0.01, (i % 3 - 1) * 0.03)
            .applyQuaternion(hoveringUnitForSparkles.root.quaternion)
            .add(hoveringUnitForSparkles.root.position);
          sparklePosArr[i * 3] = scratchWingTip.x + seed.driftX * age;
          sparklePosArr[i * 3 + 1] = scratchWingTip.y - age * 0.24;
          sparklePosArr[i * 3 + 2] = scratchWingTip.z + seed.driftZ * age;
          const blend = i % 2 === 0 ? 0.65 : 0.25;
          sparkleColArr[i * 3] = (scratchGold.r * blend + scratchColor.r * (1 - blend)) * fade;
          sparkleColArr[i * 3 + 1] = (scratchGold.g * blend + scratchColor.g * (1 - blend)) * fade;
          sparkleColArr[i * 3 + 2] = (scratchGold.b * blend + scratchColor.b * (1 - blend)) * fade;
        }
      } else {
        for (let i = 0; i < HOVER_MOTE_COUNT; i += 1) sparklePosArr[i * 3 + 1] = -999;
      }
      for (let bIdx = 0; bIdx < RELEASE_SPECK_SLOTS; bIdx += 1) {
        const slot = releaseBursts[bIdx]!;
        const base = HOVER_MOTE_COUNT + bIdx * SPECKS_PER_BURST;
        if (!slot.active) {
          for (let j = 0; j < SPECKS_PER_BURST; j += 1) sparklePosArr[(base + j) * 3 + 1] = -999;
          continue;
        }
        slot.ageSec += dt;
        if (slot.ageSec >= 1.05) { slot.active = false; continue; }
        anySparkleVisible = true;
        const fade = Math.max(0, 1 - (slot.ageSec / 1.05) * (slot.ageSec / 1.05));
        for (let j = 0; j < SPECKS_PER_BURST; j += 1) {
          const idx = base + j;
          sparklePosArr[idx * 3] = slot.origin.x + slot.vx[j]! * slot.ageSec;
          sparklePosArr[idx * 3 + 1] = slot.origin.y + slot.vy[j]! * slot.ageSec;
          sparklePosArr[idx * 3 + 2] = slot.origin.z + slot.vz[j]! * slot.ageSec;
          sparkleColArr[idx * 3] = scratchGold.r * fade;
          sparkleColArr[idx * 3 + 1] = scratchGold.g * fade;
          sparkleColArr[idx * 3 + 2] = scratchGold.b * fade;
        }
      }
      sparklePoints.visible = anySparkleVisible;
      if (anySparkleVisible) { posAttr.needsUpdate = true; colAttr.needsUpdate = true; }

      // 2. Step ALL scheduled birds (8 white pigeons, 3 koels, 4 parakeets, 4 bulbuls, 4 sunbirds, 18 sparrows)
      stepScheduledBirds(pigeons, elapsedSec, dt, camWorldPos, wingTriggerDistM, onWingFlyby);
      stepScheduledBirds(koels, elapsedSec, dt, camWorldPos, wingTriggerDistM, onWingFlyby);
      stepScheduledBirds(parakeets, elapsedSec, dt, camWorldPos, wingTriggerDistM, onWingFlyby);
      stepScheduledBirds(bulbuls, elapsedSec, dt, camWorldPos, wingTriggerDistM, onWingFlyby);
      stepScheduledBirds(sunbirds, elapsedSec, dt, camWorldPos, wingTriggerDistM, onWingFlyby);
      stepScheduledBirds(songbirds, elapsedSec, dt, camWorldPos, wingTriggerDistM, onWingFlyby);

      // 3. 4 ALL-FRONT White Swans + Romantic Heart Ripple right in front of the waterfall
      const swanPhase = interactionState?.swanMoment.phase ?? 'IDLE';
      const swanProg = interactionState?.swanMoment.progress ?? 0;
      const climaxSwanHeart = climaxPhase === 'GLIDING' || climaxPhase === 'CELEBRATING' || climaxPhase === 'REVEALED';
      const isSwanHeartMoment = swanPhase !== 'IDLE' || climaxSwanHeart;
      let heartX = frontHeartCenterWorld.x;
      let heartZ = frontHeartCenterWorld.z;

      for (let i = 0; i < swans.length; i += 1) {
        const sw = swans[i]!;
        const u = ((elapsedSec * sw.speed + sw.phase) % 1 + 1) % 1;
        sw.curve.getPointAt(u, scratchPos);
        sw.curve.getTangentAt(u, scratchNext);

        if (i < 2 && isSwanHeartMoment) {
          const sideSign = i === 0 ? -1 : 1;
          const blend = climaxSwanHeart ? 1.0 : swanPhase === 'CONVERGING' ? swanProg * swanProg * (3 - 2 * swanProg) : swanPhase === 'HEART_RIPPLE' ? 1.0 : 1.0 - swanProg * swanProg * (3 - 2 * swanProg);
          scratchMeetOffset.set(sideSign * 0.44, 0, 0).applyQuaternion(suiteQuat);
          scratchHoverTarget.copy(frontHeartCenterWorld).add(scratchMeetOffset);
          sw.root.position.lerpVectors(scratchPos, scratchHoverTarget, blend);
          sw.root.position.y = PLUNGE_POOL_WATER_Y + 0.015 + Math.sin(elapsedSec * 1.8 + sw.phase) * 0.005;
          const faceYaw = Math.atan2(-(frontHeartCenterWorld.x - sw.root.position.x), -(frontHeartCenterWorld.z - sw.root.position.z));
          const normYaw = Math.atan2(-scratchNext.x, -scratchNext.z);
          sw.root.rotation.set(0, normYaw + (faceYaw - normYaw) * blend, 0);
          sw.neckGroup.rotation.x = 0.08 * blend + Math.sin(elapsedSec * 0.9 + sw.phase * 4) * 0.05;
          if (i === 0) { heartX = sw.root.position.x; heartZ = sw.root.position.z; }
          else { heartX = (heartX + sw.root.position.x) * 0.5; heartZ = (heartZ + sw.root.position.z) * 0.5; }
        } else {
          sw.root.position.copy(scratchPos);
          sw.root.position.y = PLUNGE_POOL_WATER_Y + 0.015 + Math.sin(elapsedSec * 1.8 + sw.phase) * 0.006;
          sw.root.rotation.set(Math.sin(elapsedSec * 1.4 + sw.phase) * 0.03, Math.atan2(-scratchNext.x, -scratchNext.z), Math.cos(elapsedSec * 1.1 + sw.phase) * 0.03);
          sw.neckGroup.rotation.x = Math.sin(elapsedSec * 0.75 + sw.phase * 4.0) * 0.11;
        }
        sw.leftWing.rotation.z = 0.18 + Math.sin(elapsedSec * 1.2 + sw.phase) * 0.04;
        sw.rightWing.rotation.z = -0.18 - Math.sin(elapsedSec * 1.2 + sw.phase) * 0.04;
        const wakePulse = 0.95 + 0.14 * Math.sin(elapsedSec * 3.5 + sw.phase);
        sw.wakeMesh.scale.set(wakePulse, 1, wakePulse * 1.25);
        sw.proxyMesh.position.copy(sw.root.position);
      }

      if (climaxSwanHeart || swanPhase === 'HEART_RIPPLE' || swanPhase === 'CONVERGING' || swanPhase === 'RELEASING') {
        const hAlpha = climaxSwanHeart ? 0.96 : swanPhase === 'HEART_RIPPLE' ? 0.92 : swanPhase === 'CONVERGING' ? swanProg * 0.65 : (1 - swanProg) * 0.75;
        heartRippleMesh.visible = hAlpha > 0.02;
        heartRippleMesh.position.set(heartX, PLUNGE_POOL_WATER_Y + 0.018, heartZ);
        heartRipple.material.uniforms.uPulse!.value = elapsedSec * 0.42;
        heartRipple.material.uniforms.uAlpha!.value = hAlpha;
        wlPoints.visible = hAlpha > 0.05;
        wlMat.opacity = hAlpha * 0.72;
        const wlAttr = wlGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < WATERLIGHT_COUNT; i += 1) {
          const a = (i / WATERLIGHT_COUNT) * Math.PI * 2 + elapsedSec * 0.4;
          const lift = ((elapsedSec * 0.35 + i * 0.13) % 1.0) * 0.75;
          wlPos[i * 3] = heartX + Math.cos(a) * (0.28 + (i % 3) * 0.16);
          wlPos[i * 3 + 1] = PLUNGE_POOL_WATER_Y + 0.05 + lift;
          wlPos[i * 3 + 2] = heartZ + Math.sin(a) * (0.28 + (i % 3) * 0.16);
        }
        wlAttr.needsUpdate = true;
      } else {
        heartRippleMesh.visible = false;
        wlPoints.visible = false;
      }

      // Pooled feathers, sound rings, water rings
      for (const f of featherPool) {
        if (!f.active) continue;
        f.ageSec += dt;
        if (f.ageSec >= f.lifeSec) { f.active = false; f.mesh.visible = false; continue; }
        const rock = Math.sin(elapsedSec * 2.6 + f.spinSeed) * 0.55;
        f.mesh.position.x += (f.vx + Math.cos(elapsedSec * 1.4 + f.spinSeed) * 0.18) * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        f.mesh.rotation.set(rock, elapsedSec * 1.2 + f.spinSeed, rock * 0.8);
      }
      for (const wr of waveRings) {
        if (!wr.active) continue;
        wr.ageSec += dt;
        if (wr.ageSec < 0) continue;
        if (wr.ageSec >= 1.15) { wr.active = false; wr.mesh.visible = false; wr.mat.opacity = 0; continue; }
        wr.mesh.visible = true;
        const tNorm = wr.ageSec / 1.15;
        const easeOut = 1 - Math.pow(1 - tNorm, 2.2);
        wr.mesh.scale.setScalar(0.6 + easeOut * 5.2);
        wr.mat.opacity = (1 - tNorm) * 0.72;
        if (camWorldPos) {
          wr.mesh.lookAt(camWorldPos);
          scratchPos.subVectors(camWorldPos, wr.origin).normalize();
          wr.mesh.position.copy(wr.origin).addScaledVector(scratchPos, easeOut * 1.4);
        }
      }
      for (const fr of frogRings) {
        if (!fr.active) continue;
        fr.ageSec += dt;
        if (fr.ageSec >= 1.1) { fr.active = false; fr.mesh.visible = false; fr.mat.opacity = 0; continue; }
        const tNorm = fr.ageSec / 1.1;
        fr.mesh.scale.setScalar(0.6 + tNorm * 3.8);
        fr.mat.opacity = (1 - tNorm) * 0.72;
      }

      // 4. 7 Visible Playful Glossy Frogs on FRONT_FROG_BOULDERS & straight pathway stones!
      for (const f of frogs) {
        if (f.croakTimerSec > 0) {
          f.croakTimerSec = Math.max(0, f.croakTimerSec - dt);
          const sacPulse = 1 + Math.max(0, Math.sin(elapsedSec * 16.0)) * 0.95;
          f.throatSac.scale.set(sacPulse, sacPulse * 0.92, sacPulse);
        } else {
          const breathe = 1 + Math.sin(elapsedSec * 3.2 + f.phase) * 0.16;
          f.throatSac.scale.set(breathe, breathe * 0.9, breathe);
        }

        const nWp = f.waypointsWorld.length;
        const total = elapsedSec + f.phase;
        const cycleIdx = Math.floor(total / f.jumpPeriodSec);
        const inCycle = total - cycleIdx * f.jumpPeriodSec;
        const fromIdx = ((cycleIdx % nWp) + nWp) % nWp;
        const wpA = f.waypointsWorld[fromIdx]!;
        const wpB = f.waypointsWorld[(fromIdx + 1) % nWp]!;

        if (f.quipHopTimerSec > 0) {
          f.quipHopTimerSec = Math.max(0, f.quipHopTimerSec - dt);
          const t = 1 - f.quipHopTimerSec / 1.15;
          const hopWave = Math.abs(Math.sin(t * Math.PI * 2));
          f.root.position.copy(wpA);
          f.root.position.y = wpA.y + hopWave * 0.24;
          f.bodyPivot.position.y = 0.032;
          f.bodyPivot.rotation.x = Math.cos(t * Math.PI * 4) * 0.28;
          f.hindLegL.rotation.x = -hopWave * 0.9;
          f.hindLegR.rotation.x = -hopWave * 0.9;
          if (camWorldPos) {
            f.root.rotation.y = Math.atan2(-(camWorldPos.x - wpA.x), -(camWorldPos.z - wpA.z));
          }
          f.proxyMesh.position.copy(f.root.position);
          continue;
        }

        const hopStart = f.jumpPeriodSec - 0.54;
        if (inCycle < hopStart) {
          f.root.position.copy(wpA);
          const prep = Math.max(0, 1 - (hopStart - inCycle) / 0.18);
          f.bodyPivot.position.y = 0.032 - prep * 0.011;
          f.bodyPivot.rotation.x = -prep * 0.24;
          f.hindLegL.rotation.x = prep * 0.45;
          f.hindLegR.rotation.x = prep * 0.45;
          f.root.rotation.y = Math.atan2(-(wpB.x - wpA.x), -(wpB.z - wpA.z));
          if (f.wasAirborne) {
            f.wasAirborne = false;
            const localEnd = f.waypointsLocal[fromIdx]!;
            if (f.habitat === 'waterfall' || findContainingGardenPuddle(localEnd[0], localEnd[1]) !== null) {
              onPuddleSplash?.(wpA.x, wpA.z);
            }
          }
        } else {
          f.wasAirborne = true;
          const hT = Math.min(1, (inCycle - hopStart) / 0.54);
          f.root.position.lerpVectors(wpA, wpB, hT);
          f.root.position.y += Math.sin(hT * Math.PI) * 0.17;
          f.bodyPivot.position.y = 0.032;
          f.bodyPivot.rotation.x = Math.cos(hT * Math.PI) * 0.35;
          const stretch = Math.sin(hT * Math.PI) * 0.85;
          f.hindLegL.rotation.x = -stretch;
          f.hindLegR.rotation.x = -stretch;
          f.root.rotation.y = Math.atan2(-(wpB.x - wpA.x), -(wpB.z - wpA.z));
        }
        f.proxyMesh.position.copy(f.root.position);
      }
    },
    dispose(): void {
      heartRipple.dispose();
      for (const g of geosToDispose) g.dispose();
      for (const m of matsToDispose) m.dispose();
    },
  };
}
