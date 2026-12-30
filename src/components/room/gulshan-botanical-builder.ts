import type * as THREE from 'three';
import type { GulshanFlowerEntry, GulshanFlowerSpecies } from '@core/contracts/gulshan-conservatory';
import {
  COURTYARD_CENTER_X,
  COURTYARD_CENTER_Z,
  COURTYARD_RADIUS,
  evaluateGardenPathCenterX,
  evaluateGardenPathTangentAngle,
  FRONT_FROG_BOULDERS,
  getDistanceToCourtyard,
  getGardenPathHalfWidth,
  GULSHAN_PUDDLE_SPECS,
  isPointInPuddle,
  isPointOnGardenStone,
  PATH_EDGE_FROG_WAYPOINTS,
} from '@core/garden-path-layout';
import type { ThreeNamespace } from './room-types';
import { mergeIndexedGeometries, type MergeGeometryPart } from './geometry-merge';
import { freezeStaticMesh } from './freeze-static-matrices';
import {
  attachInstancedWindSway,
  attachPetalSubsurfaceWrap,
  createFallingGreenLeavesMaterial,
  createFallingPetalsMaterial,
  createWetPuddleWaterMaterial,
  type GulshanTextureBundle,
} from './gulshan-shaders';
export { buildGardenWildlife, type GardenWildlifeSystem } from './gulshan-wildlife-builder';
export {
  evaluateGardenPathCenterX,
  FRONT_FROG_BOULDERS,
  getGardenPathHalfWidth,
  isPointInPuddle,
  PATH_EDGE_FROG_WAYPOINTS,
};

export interface TreeBranchPerchAnchor {
  readonly id: string;
  readonly treeId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
}

export interface GulshanTreeCanopyResult {
  readonly group: THREE.Group;
  readonly treeClearings: readonly (readonly [number, number, number])[];
  readonly treeCount: number;
  readonly branchPerches: readonly TreeBranchPerchAnchor[];
  readonly branchPerchesWorld: readonly TreeBranchPerchAnchor[];
  dispose(): void;
}

export interface HeroFlowerNode {
  readonly entry: GulshanFlowerEntry;
  readonly rootGroup: THREE.Group;
  readonly headPivot: THREE.Group;
  readonly headWorldCenter: THREE.Vector3;
  readonly hitMesh: THREE.Mesh;
  readonly haloSprite: THREE.Sprite;
  readonly haloMaterial: THREE.SpriteMaterial;
  readonly baseEmissive: number;
  readonly petalMaterial: THREE.MeshStandardMaterial;
  readonly phase: number;
  openPulse01: number;
  tapSpringImpulse: number;
}

function makeRng(seedStart: number): () => number {
  let s = seedStart >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Curved organic volumetric petal geometry builder:
 * Longitudinal arch + transverse cupping + subtle outer lip roll & ruffled border.
 */
function buildSculptedPetalGeo(
  three: ThreeNamespace,
  width: number,
  length: number,
  cupDepth: number,
  archOut: number,
  tipRoll = 0.018,
  ruffleAmp = 0.008,
  segsX = 4,
  segsY = 5
): THREE.BufferGeometry {
  const g = new three.PlaneGeometry(width, length, segsX, segsY);
  g.translate(0, length * 0.5, 0);
  const pos = g.attributes.position!;
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const u = Math.max(0, Math.min(1, py / Math.max(0.01, length)));
    const nx = (px / Math.max(0.005, width * 0.5)); // -1..1 across petal width

    // Narrow base claw flaring smoothly to rounded organic petal lobe
    const lobeProfile = 0.24 + Math.sin(Math.pow(u, 0.72) * Math.PI * 0.92) * 0.92;
    const xShaped = px * lobeProfile;

    // Gentle cupping inward + longitudinal curve + delicately rolled tip + edge ruffle
    const cupZ = -(nx * nx) * cupDepth * Math.sin(u * Math.PI * 0.85);
    const archZ = Math.pow(u, 1.45) * archOut - Math.pow(Math.max(0, u - 0.72) / 0.28, 2.0) * tipRoll;
    const ruffleZ = Math.sin(nx * Math.PI * 2.5 + u * 5.0) * ruffleAmp * u * Math.abs(nx);

    pos.setX(i, xShaped);
    pos.setZ(i, archZ + cupZ + ruffleZ);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Rain-kissed wet flagstone pathway (`offset +2.45m` flush at doorway right down to waterfall terrace):
 * - Irregular chamfered dark slate slabs with `MeshPhysicalMaterial` (`clearcoat` puddle sheen)
 * - Tightly packed wet river pebbles + moss cushions inside joints (`InstancedMesh`)
 * - 5 shallow custom GLSL micro-ripple puddles reflecting lanterns & moonlight
 */
export function buildWetStonePathway(
  three: ThreeNamespace,
  textures: GulshanTextureBundle,
  timeUniform: { value: number },
  options: { readonly isMobile: boolean; readonly suiteOriginMat: THREE.Matrix4 }
): {
  readonly group: THREE.Group;
  triggerStepSplash(worldX: number, worldZ: number, elapsedSec: number, strength?: number): void;
  dispose(): void;
} {
  const group = new three.Group();
  group.name = 'gulshan-wet-stone-pathway';
  const rand = makeRng(0x52a18f);

  const stoneParts: MergeGeometryPart[] = [];
  const brassInlayParts: MergeGeometryPart[] = [];

  // 1. S-curve entrance walkway slabs (z = +2.48 -> -3.95) & exit crescent spur (z = -9.65 -> -12.45)
  const buildCurveSegment = (zStart: number, zEnd: number, step: number) => {
    for (let z = zStart; z >= zEnd; z -= step) {
      const cx = evaluateGardenPathCenterX(z);
      const tang = evaluateGardenPathTangentAngle(z);
      const cosT = Math.cos(tang);
      const sinT = Math.sin(tang);
      const inApron = z < -10.55;
      const hw = inApron ? Math.min(1.95, 0.92 + ((-10.55 - z) / 1.9) * 1.02) : 0.82;
      const cols = inApron ? 4 : 2;

      for (let c = 0; c < cols; c += 1) {
        const frac = (c / (cols - 1)) * 2 - 1;
        const lateral = frac * (hw * (inApron ? 0.68 : 0.44)) + (rand() - 0.5) * 0.04;
        const sx = cx + cosT * lateral;
        const sz = z - sinT * lateral;
        // Skip slabs overlapping courtyard disc to prevent z-fighting
        if (getDistanceToCourtyard(sx, sz) < COURTYARD_RADIUS - 0.14) continue;
        const rad = (inApron ? 0.36 : 0.32) + rand() * 0.04;

        const slab = new three.CylinderGeometry(rad * 0.94, rad * 1.02, 0.044, 8, 1);
        stoneParts.push({
          geometry: slab,
          matrix: options.suiteOriginMat
            .clone()
            .multiply(new three.Matrix4().makeTranslation(sx, 0.014, sz))
            .multiply(new three.Matrix4().makeRotationY(tang + (rand() - 0.5) * 0.18)),
        });
      }

      // Curved edging curb stones following the exact S-curve tangent (outside courtyard radius)
      for (const side of [-1, 1] as const) {
        const edgeX = cx + cosT * side * (hw + 0.08);
        const edgeZ = z - sinT * side * (hw + 0.08);
        if (getDistanceToCourtyard(edgeX, edgeZ) < COURTYARD_RADIUS + 0.04) continue;
        const curb = new three.BoxGeometry(0.11, 0.056, step * 1.08);
        stoneParts.push({
          geometry: curb,
          matrix: options.suiteOriginMat
            .clone()
            .multiply(new three.Matrix4().makeTranslation(edgeX, 0.028, edgeZ))
            .multiply(new three.Matrix4().makeRotationY(tang)),
        });
      }
    }
  };
  buildCurveSegment(2.48, -4.15, 0.44);
  buildCurveSegment(-9.45, -12.45, 0.44);

  // 2. Central Circular Gathering Courtyard Plaza (grounded at y = 0, top surface y = 0.036m)
  const plazaBase = new three.CylinderGeometry(COURTYARD_RADIUS, COURTYARD_RADIUS + 0.08, 0.044, 48, 1);
  stoneParts.push({
    geometry: plazaBase,
    matrix: options.suiteOriginMat
      .clone()
      .multiply(new three.Matrix4().makeTranslation(COURTYARD_CENTER_X, 0.014, COURTYARD_CENTER_Z)),
  });

  // Curved radial perimeter curb segments around the circular courtyard (with generous openings at entry & exit)
  const curbSegs = 40;
  for (let i = 0; i < curbSegs; i += 1) {
    const ang = (i / curbSegs) * Math.PI * 2;
    const cx = COURTYARD_CENTER_X + Math.cos(ang) * (COURTYARD_RADIUS + 0.05);
    const cz = COURTYARD_CENTER_Z + Math.sin(ang) * (COURTYARD_RADIUS + 0.05);
    // Leave clean entry & exit openings aligned to the S-curve path
    const entryDx = Math.abs(cx - evaluateGardenPathCenterX(-3.95));
    const exitDx = Math.abs(cx - evaluateGardenPathCenterX(-9.75));
    if (cz > COURTYARD_CENTER_Z + 1.8 && entryDx < 1.02) continue;
    if (cz < COURTYARD_CENTER_Z - 1.8 && exitDx < 1.02) continue;

    const segLen = ((2 * Math.PI * COURTYARD_RADIUS) / curbSegs) * 1.06;
    const curbBlock = new three.BoxGeometry(segLen, 0.058, 0.14);
    stoneParts.push({
      geometry: curbBlock,
      matrix: options.suiteOriginMat
        .clone()
        .multiply(new three.Matrix4().makeTranslation(cx, 0.029, cz))
        .multiply(new three.Matrix4().makeRotationY(-ang + Math.PI * 0.5)),
    });
  }

  // Concentric antique-brass inlaid rings & center compass rosette (strictly +3mm above stone top -> zero z-fighting!)
  for (const rInlay of [0.85, 1.82, COURTYARD_RADIUS - 0.18]) {
    const ringGeo = new three.RingGeometry(rInlay - 0.028, rInlay + 0.028, 48);
    ringGeo.rotateX(-Math.PI * 0.5);
    brassInlayParts.push({
      geometry: ringGeo,
      matrix: options.suiteOriginMat
        .clone()
        .multiply(new three.Matrix4().makeTranslation(COURTYARD_CENTER_X, 0.039, COURTYARD_CENTER_Z)),
    });
  }
  const starMedallion = new three.CylinderGeometry(0.42, 0.42, 0.008, 8);
  brassInlayParts.push({
    geometry: starMedallion,
    matrix: options.suiteOriginMat
      .clone()
      .multiply(new three.Matrix4().makeTranslation(COURTYARD_CENTER_X, 0.037, COURTYARD_CENTER_Z)),
  });
  const inlayMat = new three.MeshStandardMaterial({
    color: 0xc99c52,
    roughness: 0.30,
    metalness: 0.85,
    envMapIntensity: 1.28,
    emissive: 0x2c1b09,
    emissiveIntensity: 0.18,
  });
  const mergedInlay = mergeIndexedGeometries(three, brassInlayParts);
  for (const bp of brassInlayParts) bp.geometry.dispose();
  const inlayMesh = new three.Mesh(mergedInlay, inlayMat);
  inlayMesh.frustumCulled = false;
  inlayMesh.receiveShadow = true;
  freezeStaticMesh(inlayMesh);
  group.add(inlayMesh);

  const wetStoneMat = new three.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    roughnessMap: textures.stoneRoughness,
    normalMap: textures.stoneNormal,
    normalScale: new three.Vector2(1.05, 1.05),
    color: 0x9b847a,
    roughness: 0.18,
    metalness: 0.12,
    envMapIntensity: 1.38,
    emissive: 0x26151c,
    emissiveIntensity: 0.22,
  });

  const mergedSlabs = mergeIndexedGeometries(three, stoneParts);
  for (const sp of stoneParts) sp.geometry.dispose();
  const slabsMesh = new three.Mesh(mergedSlabs, wetStoneMat);
  slabsMesh.frustumCulled = false;
  slabsMesh.receiveShadow = true;
  freezeStaticMesh(slabsMesh);
  group.add(slabsMesh);

  // Tightly packed wet river pebbles & moss seams hugging narrowed stones
  const pebbleCount = options.isMobile ? 440 : 780;
  const pebbleGeo = new three.DodecahedronGeometry(0.038, 0);
  pebbleGeo.scale(1.25, 0.55, 1.0);
  const pebbleMat = new three.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.13,
    metalness: 0.1,
    envMapIntensity: 1.24,
  });
  const pebbleInst = new three.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbleInst.frustumCulled = false;

  const dummy = new three.Object3D();
  const col = new three.Color();
  const wPt = new three.Vector3();
  const pebbleHexes = [0x3d444d, 0x2d333a, 0x4e565e, 0x383e42, 0x585f66];

  for (let i = 0; i < pebbleCount; i += 1) {
    const lz = 2.38 - rand() * 14.9;
    const cx = evaluateGardenPathCenterX(lz);
    const hw = getGardenPathHalfWidth(lz);
    const lx = cx + (rand() * 2 - 1) * (hw + 0.12);
    wPt.set(lx, 0.011, lz).applyMatrix4(options.suiteOriginMat);
    dummy.position.copy(wPt);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.65 + rand() * 1.15);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
    col.setHex(pebbleHexes[i % pebbleHexes.length]!);
    pebbleInst.setColorAt(i, col);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  freezeStaticMesh(pebbleInst);
  group.add(pebbleInst);

  // Lush moss seam cushions hugging narrowed borders
  const mossCount = options.isMobile ? 160 : 280;
  const mossGeo = new three.SphereGeometry(0.09, 6, 4);
  mossGeo.scale(1.4, 0.34, 1.15);
  const mossMat = new three.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
    emissive: 0x0d2211,
    emissiveIntensity: 0.28,
  });
  const mossInst = new three.InstancedMesh(mossGeo, mossMat, mossCount);
  mossInst.frustumCulled = false;
  const mossCols = [0x225a2b, 0x2f7037, 0x1b4b22, 0x3a7d3e];
  for (let i = 0; i < mossCount; i += 1) {
    const lz = 2.35 - rand() * 14.8;
    const cx = evaluateGardenPathCenterX(lz);
    const hw = getGardenPathHalfWidth(lz);
    const onEdge = i % 3 !== 0;
    const lx = onEdge
      ? cx + (i % 2 === 0 ? -1 : 1) * (hw - 0.04 + rand() * 0.20)
      : cx + (rand() * 2 - 1) * hw;
    wPt.set(lx, 0.016, lz).applyMatrix4(options.suiteOriginMat);
    dummy.position.copy(wPt);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.85);
    dummy.updateMatrix();
    mossInst.setMatrixAt(i, dummy.matrix);
    col.setHex(mossCols[i % mossCols.length]!);
    mossInst.setColorAt(i, col);
  }
  mossInst.instanceMatrix.needsUpdate = true;
  if (mossInst.instanceColor) mossInst.instanceColor.needsUpdate = true;
  group.add(mossInst);

  // Bright scattered fallen petals clinging to wet stones
  const fallenCount = options.isMobile ? 96 : 165;
  const fallenGeo = new three.PlaneGeometry(0.058, 0.044, 1, 1);
  fallenGeo.rotateX(-Math.PI * 0.5);
  const fallenMat = new three.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.04,
    emissive: 0x2a0f18,
    emissiveIntensity: 0.34,
    side: three.DoubleSide,
  });
  const fallenInst = new three.InstancedMesh(fallenGeo, fallenMat, fallenCount);
  fallenInst.frustumCulled = false;
  const petalHexes = [0xe01f3d, 0xff4f8b, 0xfff9ee, 0xff82ad, 0xffa126, 0x9b59ff];
  for (let i = 0; i < fallenCount; i += 1) {
    const lz = 2.25 - rand() * 14.5;
    const cx = evaluateGardenPathCenterX(lz);
    const hw = getGardenPathHalfWidth(lz);
    const lx = cx + (rand() * 2 - 1) * hw;
    wPt.set(lx, 0.041, lz).applyMatrix4(options.suiteOriginMat);
    dummy.position.copy(wPt);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rand() * 0.65);
    dummy.updateMatrix();
    fallenInst.setMatrixAt(i, dummy.matrix);
    col.setHex(petalHexes[i % petalHexes.length]!);
    fallenInst.setColorAt(i, col);
  }
  fallenInst.instanceMatrix.needsUpdate = true;
  if (fallenInst.instanceColor) fallenInst.instanceColor.needsUpdate = true;
  group.add(fallenInst);

  // Shallow GLSL Wet Puddle Films along the narrowed path with live splash ripple uniform
  const splashUniform = { value: new three.Vector4(0, 0, -99, 0) };
  const puddleMat = createWetPuddleWaterMaterial(three, timeUniform, splashUniform);
  const puddleGeo = new three.PlaneGeometry(0.96, 0.84, 1, 1);
  puddleGeo.rotateX(-Math.PI * 0.5);

  const worldQ = new three.Quaternion();
  const worldS = new three.Vector3();
  options.suiteOriginMat.decompose(wPt, worldQ, worldS);

  for (const ps of GULSHAN_PUDDLE_SPECS) {
    const pMesh = new three.Mesh(puddleGeo, puddleMat);
    wPt.set(ps.xLocal, 0.043, ps.zLocal).applyMatrix4(options.suiteOriginMat);
    pMesh.position.copy(wPt);
    pMesh.quaternion.copy(worldQ);
    pMesh.rotateY(ps.rotY);
    pMesh.scale.set(ps.scaleX, 1, ps.scaleZ);
    pMesh.frustumCulled = false;
    group.add(pMesh);
  }

  return {
    group,
    triggerStepSplash(worldX: number, worldZ: number, elapsedSec: number, strength = 1.0): void {
      splashUniform.value.set(worldX, worldZ, elapsedSec, strength);
    },
    dispose() {
      mergedSlabs.dispose();
      mergedInlay.dispose();
      inlayMat.dispose();
      wetStoneMat.dispose();
      pebbleGeo.dispose();
      pebbleMat.dispose();
      mossGeo.dispose();
      mossMat.dispose();
      fallenGeo.dispose();
      fallenMat.dispose();
      puddleGeo.dispose();
      puddleMat.dispose();
    },
  };
}

/**
 * 15 Sculpted Colorful Garden Trees framing the straight corridor while keeping the central
 * doorway-to-waterfall sightline cleanly open:
 * - 3 Pink Sakura / Blossom (`#ff8db8`, `#ffb3cf`)
 * - 3 Golden Amaltas / Laburnum (`#ffd23b`, `#ffe57a`)
 * - 3 Vibrant Gulmohar Flame Orange-Red (`#ff5a26`, `#ff8238`)
 * - 2 Jacaranda Lavender-Violet (`#9a6bff`, `#bd9aff`)
 * - 4 Lush Emerald / Weeping Willow (`#2eb85c`, `#4ad67a`)
 * Exports 24 real curved branch perch anchors (`y ~ 1.48m-2.70m`) for birds across distinct trees.
 */
export function buildMohabbateinTrees(
  three: ThreeNamespace,
  textures: GulshanTextureBundle,
  timeUniform: { value: number },
  options: { readonly isMobile: boolean; readonly suiteOriginMat: THREE.Matrix4 }
): GulshanTreeCanopyResult {
  const group = new three.Group();
  group.name = 'gulshan-conservatory-trees';
  const rand = makeRng(0x8831a2);

  const barkMat = new three.MeshStandardMaterial({
    map: textures.barkAlbedo,
    normalMap: textures.barkNormal,
    normalScale: new three.Vector2(1.15, 1.15),
    roughness: 0.86,
    metalness: 0.02,
  });

  const branchGeos: THREE.BufferGeometry[] = [];
  type CanopyGroupKey = 'sakura' | 'amaltas' | 'gulmohar' | 'jacaranda' | 'emerald';
  interface CanopyAnchorItem {
    x: number;
    y: number;
    z: number;
    scale: number;
    colorHex: number;
    droop?: boolean;
  }
  const canopyBuckets: Record<CanopyGroupKey, CanopyAnchorItem[]> = {
    sakura: [],
    amaltas: [],
    gulmohar: [],
    jacaranda: [],
    emerald: [],
  };

  type TreeKind = 'sakura' | 'amaltas' | 'gulmohar' | 'jacaranda' | 'willow' | 'emerald';
  const treeSpecs: readonly {
    id: string;
    kind: TreeKind;
    x: number;
    z: number;
    leanX: number;
    leanZ: number;
    height: number;
    palettes: readonly number[];
    koelBranchPoint?: readonly [number, number, number];
    perchAngles?: readonly number[];
  }[] = [
    // Left Corridor & Rear Flank (8 trees)
    {
      id: 'sakura-w1',
      kind: 'sakura',
      x: -4.45,
      z: -0.95,
      leanX: 0.92,
      leanZ: -0.32,
      height: 5.5,
      palettes: [0xff8db8, 0xffb3cf, 0xff9ec2],
      perchAngles: [0.25, -0.55],
    },
    {
      id: 'amaltas-w1',
      kind: 'amaltas',
      x: -4.95,
      z: -4.25,
      leanX: 1.08,
      leanZ: -0.45,
      height: 5.9,
      palettes: [0xffd23b, 0xffe57a, 0xffc824],
      koelBranchPoint: [-3.45, 2.78, -4.95],
      perchAngles: [0.15, -0.75],
    },
    {
      id: 'gulmohar-w1',
      kind: 'gulmohar',
      x: -4.85,
      z: -7.15,
      leanX: 1.05,
      leanZ: 0.12,
      height: 6.2,
      palettes: [0xff5a26, 0xff8238, 0xff6e2e],
      perchAngles: [0.35, -0.45],
    },
    {
      id: 'gulmohar-w2',
      kind: 'gulmohar',
      x: -6.15,
      z: -4.85,
      leanX: 0.72,
      leanZ: -0.15,
      height: 6.6,
      palettes: [0xff5a26, 0xff8238, 0xff491c],
      perchAngles: [0.1],
    },
    {
      id: 'jacaranda-w1',
      kind: 'jacaranda',
      x: -5.35,
      z: -8.65,
      leanX: 1.15,
      leanZ: 0.15,
      height: 6.4,
      palettes: [0x9a6bff, 0xbd9aff, 0xa87eff],
      perchAngles: [0.22, -0.62],
    },
    {
      id: 'willow-w1',
      kind: 'willow',
      x: -4.75,
      z: -11.35,
      leanX: 1.25,
      leanZ: -0.1,
      height: 6.3,
      palettes: [0x2eb85c, 0x4ad67a, 0x24994b],
      koelBranchPoint: [-3.18, 3.85, -12.35],
      perchAngles: [0.12, -0.58],
    },
    {
      id: 'sakura-w2',
      kind: 'sakura',
      x: -5.65,
      z: -13.65,
      leanX: 0.88,
      leanZ: 0.25,
      height: 6.5,
      palettes: [0xff8db8, 0xffb3cf, 0xffa6c9],
      perchAngles: [0.35],
    },
    {
      id: 'emerald-w1',
      kind: 'emerald',
      x: -6.15,
      z: -15.25,
      leanX: 0.32,
      leanZ: 0.15,
      height: 7.3,
      palettes: [0x2eb85c, 0x4ad67a, 0x1e8f45],
    },
    // Right Corridor & Rear Flank (7 trees)
    {
      id: 'amaltas-e1',
      kind: 'amaltas',
      x: 4.15,
      z: -1.55,
      leanX: -0.95,
      leanZ: -0.35,
      height: 5.5,
      palettes: [0xffd23b, 0xffe57a, 0xffc61a],
      perchAngles: [Math.PI - 0.28, Math.PI + 0.52],
    },
    {
      id: 'gulmohar-e1',
      kind: 'gulmohar',
      x: 4.95,
      z: -4.65,
      leanX: -1.08,
      leanZ: -0.25,
      height: 6.1,
      palettes: [0xff5a26, 0xff8238, 0xff6b2c],
      perchAngles: [Math.PI - 0.22, Math.PI + 0.58],
    },
    {
      id: 'jacaranda-e1',
      kind: 'jacaranda',
      x: 5.15,
      z: -7.65,
      leanX: -1.12,
      leanZ: -0.15,
      height: 6.4,
      palettes: [0x9a6bff, 0xbd9aff, 0xab82ff],
      perchAngles: [Math.PI - 0.32, Math.PI + 0.45],
    },
    {
      id: 'willow-e1',
      kind: 'willow',
      x: 4.65,
      z: -8.95,
      leanX: -1.18,
      leanZ: 0.10,
      height: 6.2,
      palettes: [0x2eb85c, 0x4ad67a, 0x249b4d],
      koelBranchPoint: [3.22, 3.24, -8.45],
      perchAngles: [Math.PI - 0.15, Math.PI + 0.62],
    },
    {
      id: 'sakura-e1',
      kind: 'sakura',
      x: 5.25,
      z: -11.55,
      leanX: -1.02,
      leanZ: 0.20,
      height: 6.4,
      palettes: [0xff8db8, 0xffb3cf, 0xff9ec2],
      perchAngles: [Math.PI - 0.28, Math.PI + 0.5],
    },
    {
      id: 'amaltas-e2',
      kind: 'amaltas',
      x: 5.15,
      z: -13.65,
      leanX: -0.92,
      leanZ: 0.25,
      height: 6.6,
      palettes: [0xffd23b, 0xffe57a, 0xffcf33],
      perchAngles: [Math.PI + 0.3],
    },
    {
      id: 'emerald-e1',
      kind: 'emerald',
      x: 6.05,
      z: -15.25,
      leanX: -0.32,
      leanZ: 0.15,
      height: 7.4,
      palettes: [0x2eb85c, 0x4ad67a, 0x1e8f45],
    },
  ];

  const treeClearings: [number, number, number][] = [];
  const branchPerches: TreeBranchPerchAnchor[] = [];
  const branchPerchesWorld: TreeBranchPerchAnchor[] = [];
  const pWorldTmp = new three.Vector3();

  const addTaperedTube = (
    pts: THREE.Vector3[],
    rStart: number,
    rEnd: number,
    tubularSegs: number,
    radSegs: number
  ) => {
    const curve = new three.CatmullRomCurve3(pts);
    const tube = new three.TubeGeometry(curve, tubularSegs, 1, radSegs, false);
    const pos = tube.attributes.position!;
    const vTmp = new three.Vector3();
    const cTmp = new three.Vector3();
    const uStep = 1 / tubularSegs;
    for (let ring = 0; ring <= tubularSegs; ring += 1) {
      const t = Math.min(1, ring * uStep);
      curve.getPointAt(t, cTmp);
      const rad = rStart + (rEnd - rStart) * t;
      for (let s = 0; s <= radSegs; s += 1) {
        const vi = ring * (radSegs + 1) + s;
        vTmp.fromBufferAttribute(pos, vi);
        vTmp.sub(cTmp).multiplyScalar(rad).add(cTmp);
        pos.setXYZ(vi, vTmp.x, vTmp.y, vTmp.z);
      }
    }
    tube.computeVertexNormals();
    branchGeos.push(tube);
    return curve;
  };

  for (const spec of treeSpecs) {
    treeClearings.push([spec.x, spec.z, 0.85]);
    const tx = spec.x;
    const tz = spec.z;
    const h = spec.height;
    const trunkBaseRad = spec.kind === 'emerald' ? 0.24 : 0.30;

    // 3 sculpted surface roots gripping soil/moss
    for (let rt = 0; rt < 3; rt += 1) {
      const ra = (rt / 3) * Math.PI * 2 + rand() * 0.6;
      addTaperedTube(
        [
          new three.Vector3(tx, 0.24, tz),
          new three.Vector3(tx + Math.cos(ra) * 0.38, 0.06, tz + Math.sin(ra) * 0.38),
          new three.Vector3(tx + Math.cos(ra) * 0.72, -0.06, tz + Math.sin(ra) * 0.72),
        ],
        trunkBaseRad * 0.52,
        0.04,
        4,
        4
      );
    }

    const trunkPts = [
      new three.Vector3(tx, -0.08, tz),
      new three.Vector3(tx + spec.leanX * 0.14, h * 0.26, tz + spec.leanZ * 0.18),
      new three.Vector3(tx + spec.leanX * 0.42, h * 0.54, tz + spec.leanZ * 0.38),
      new three.Vector3(tx + spec.leanX * 0.68, h * 0.78, tz + spec.leanZ * 0.52),
    ];
    addTaperedTube(trunkPts, trunkBaseRad, 0.095, 10, 7);

    // Real lower curved boughs spanning eye-level to mid-canopy (`~1.50m-2.68m`) for bird perches!
    if (spec.perchAngles && spec.perchAngles.length > 0) {
      spec.perchAngles.forEach((pAng, pIdx) => {
        const rootLerp = 0.25 + (pIdx % 2) * 0.32;
        const bOrigin = trunkPts[1]!.clone().lerp(trunkPts[2]!, rootLerp);
        const reach = 1.05 + (pIdx % 2) * 0.28;
        const targetY = Math.max(1.52, Math.min(2.68, bOrigin.y + 0.18 + (pIdx % 2) * 0.22));
        const bMid = new three.Vector3(
          bOrigin.x + Math.cos(pAng) * reach * 0.58,
          (bOrigin.y + targetY) * 0.5 + 0.08,
          bOrigin.z + Math.sin(pAng) * reach * 0.58
        );
        const bTip = new three.Vector3(
          bOrigin.x + Math.cos(pAng) * reach,
          targetY,
          bOrigin.z + Math.sin(pAng) * reach
        );
        const bCurve = addTaperedTube([bOrigin, bMid, bTip], 0.072, 0.024, 6, 5);
        const ptOnBranch = bCurve.getPointAt(0.72);
        const perchRad = 0.036;
        const localY = ptOnBranch.y + perchRad;
        const perchId = `perch-${spec.id}-${pIdx + 1}`;
        branchPerches.push({
          id: perchId,
          treeId: spec.id,
          x: Number(ptOnBranch.x.toFixed(3)),
          y: Number(localY.toFixed(3)),
          z: Number(ptOnBranch.z.toFixed(3)),
          radius: perchRad,
        });
        pWorldTmp.set(ptOnBranch.x, localY, ptOnBranch.z).applyMatrix4(options.suiteOriginMat);
        branchPerchesWorld.push({
          id: perchId,
          treeId: spec.id,
          x: Number(pWorldTmp.x.toFixed(3)),
          y: Number(pWorldTmp.y.toFixed(3)),
          z: Number(pWorldTmp.z.toFixed(3)),
          radius: perchRad,
        });
      });
    }

    // Explicit Koel perch bough connecting straight from trunk fork through the exact bird claw coordinate
    if (spec.koelBranchPoint) {
      const [kx, ky, kz] = spec.koelBranchPoint;
      const forkSrc = trunkPts[1]!.clone().lerp(trunkPts[2]!, 0.75);
      const midPerch = forkSrc.clone().lerp(new three.Vector3(kx, ky - 0.02, kz), 0.55);
      const tipExt = new three.Vector3(
        kx + (kx - forkSrc.x) * 0.28,
        ky + 0.08,
        kz + (kz - forkSrc.z) * 0.28
      );
      addTaperedTube([forkSrc, midPerch, new three.Vector3(kx, ky - 0.02, kz), tipExt], 0.095, 0.028, 7, 5);
    }

    if (spec.kind === 'emerald') {
      // Conical tiered lush emerald evergreen flanking rear corners
      const leafTiers = options.isMobile ? 28 : 42;
      for (let tIdx = 0; tIdx < leafTiers; tIdx += 1) {
        const u = tIdx / leafTiers;
        const py = 1.45 + u * (h - 1.55);
        const tierR = (1.0 - u * 0.80) * 1.18;
        const a = tIdx * 2.399;
        canopyBuckets.emerald.push({
          x: tx + spec.leanX * u * 0.5 + Math.cos(a) * tierR * 0.65,
          y: py,
          z: tz + spec.leanZ * u * 0.5 + Math.sin(a) * tierR * 0.65,
          scale: 0.78 + (1 - u) * 0.45,
          colorHex: spec.palettes[tIdx % spec.palettes.length]!,
        });
      }
      continue;
    }

    const bucketKey: CanopyGroupKey = spec.kind === 'willow' ? 'emerald' : spec.kind;
    const isWeeping = spec.kind === 'willow' || spec.kind === 'amaltas';
    const branchCount = 4;
    const forkTop = trunkPts[trunkPts.length - 1]!;
    for (let b = 0; b < branchCount; b += 1) {
      const az = (b / branchCount) * Math.PI * 2 + rand() * 0.55;
      const spread = isWeeping ? 1.80 + rand() * 0.75 : 1.48 + rand() * 0.85;
      const branchRoot = trunkPts[2]!.clone().lerp(forkTop, 0.42 + (b % 2) * 0.48);
      const mid = new three.Vector3(
        branchRoot.x + Math.cos(az) * spread * 0.56 + spec.leanX * 0.20,
        branchRoot.y + 0.68 + rand() * 0.38,
        branchRoot.z + Math.sin(az) * spread * 0.56
      );
      const tip = new three.Vector3(
        branchRoot.x + Math.cos(az) * spread + spec.leanX * 0.30,
        branchRoot.y + (isWeeping ? 0.84 : 1.12) + rand() * 0.58,
        branchRoot.z + Math.sin(az) * spread
      );
      addTaperedTube([branchRoot, mid, tip], 0.095, 0.024, 6, 5);

      const cardsPerBough = options.isMobile ? 11 : 18;
      for (let c = 0; c < cardsPerBough; c += 1) {
        const lerpPt = c < cardsPerBough * 0.38 ? mid : tip;
        const jRad = 0.34 + rand() * 0.92;
        const ja = rand() * Math.PI * 2;
        if (isWeeping) {
          const dropCount = c % 2 === 0 ? 2 : 1;
          for (let dStep = 0; dStep < dropCount; dStep += 1) {
            canopyBuckets[bucketKey].push({
              x: lerpPt.x + Math.cos(ja) * jRad,
              y: lerpPt.y - dStep * 0.68 + (rand() - 0.3) * 0.38,
              z: lerpPt.z + Math.sin(ja) * jRad,
              scale: 0.76 + rand() * 0.52,
              colorHex: spec.palettes[Math.floor(rand() * spec.palettes.length)]!,
              droop: dStep > 0,
            });
          }
        } else {
          canopyBuckets[bucketKey].push({
            x: lerpPt.x + Math.cos(ja) * jRad,
            y: lerpPt.y + (rand() - 0.30) * 0.78,
            z: lerpPt.z + Math.sin(ja) * jRad,
            scale: 0.76 + rand() * 0.56,
            colorHex: spec.palettes[Math.floor(rand() * spec.palettes.length)]!,
          });
        }
      }
    }
  }

  const mergedBark = mergeIndexedGeometries(
    three,
    branchGeos.map((geometry) => ({ geometry }))
  );
  for (const g of branchGeos) g.dispose();
  const barkMesh = new three.Mesh(mergedBark, barkMat);
  barkMesh.applyMatrix4(options.suiteOriginMat);
  barkMesh.castShadow = false;
  barkMesh.receiveShadow = true;
  group.add(barkMesh);

  // Curved crossed 2-card cluster geometry shared across all 5 canopy batches
  const pA = new three.PlaneGeometry(1.12, 1.02, 2, 2);
  const posA = pA.attributes.position!;
  for (let i = 0; i < posA.count; i += 1) {
    const px = posA.getX(i);
    const py = posA.getY(i);
    posA.setZ(i, -(px * px + py * py) * 0.18);
  }
  pA.computeVertexNormals();
  const pB = pA.clone();
  pB.rotateY(Math.PI * 0.52);
  pB.rotateX(0.22);
  const canopyGeo = mergeIndexedGeometries(three, [{ geometry: pA }, { geometry: pB }]);
  pA.dispose();
  pB.dispose();

  const canopyMaterials: THREE.Material[] = [];
  const makeCanopyBatch = (
    items: CanopyAnchorItem[],
    tex: THREE.CanvasTexture,
    emissiveHex: number,
    emissiveIntensity: number,
    swayAmp: number,
    swaySpd: number
  ): THREE.InstancedMesh => {
    const mat = new three.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.42,
      roughness: 0.66,
      metalness: 0.02,
      emissive: emissiveHex,
      emissiveIntensity,
      side: three.DoubleSide,
    });
    attachInstancedWindSway(mat, timeUniform, swayAmp, swaySpd);
    canopyMaterials.push(mat);

    const inst = new three.InstancedMesh(canopyGeo, mat, Math.max(1, items.length));
    inst.frustumCulled = false;
    const dummy = new three.Object3D();
    const col = new three.Color();
    const worldPt = new three.Vector3();
    for (let i = 0; i < items.length; i += 1) {
      const a = items[i]!;
      worldPt.set(a.x, a.y, a.z).applyMatrix4(options.suiteOriginMat);
      dummy.position.copy(worldPt);
      dummy.rotation.set((rand() - 0.5) * 0.44, rand() * Math.PI * 2, (rand() - 0.5) * 0.44);
      dummy.scale.set(a.scale * (a.droop ? 0.72 : 1.0), a.scale * (a.droop ? 1.42 : 1.0), a.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      col.setHex(a.colorHex);
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    return inst;
  };

  const canopyBatches = [
    makeCanopyBatch(canopyBuckets.sakura, textures.canopyCardTex, 0x521d30, 0.42, 0.082, 1.30),
    makeCanopyBatch(canopyBuckets.amaltas, textures.canopyCardTex, 0x523414, 0.38, 0.092, 1.24),
    makeCanopyBatch(canopyBuckets.gulmohar, textures.canopyCardTex, 0x4d1720, 0.44, 0.080, 1.34),
    makeCanopyBatch(canopyBuckets.jacaranda, textures.canopyCardTex, 0x321840, 0.44, 0.084, 1.28),
    makeCanopyBatch(canopyBuckets.emerald, textures.greenLeafCardTex, 0x16241b, 0.28, 0.095, 1.18),
  ];
  group.add(...canopyBatches);

  return {
    group,
    treeClearings,
    treeCount: treeSpecs.length,
    branchPerches,
    branchPerchesWorld,
    dispose() {
      mergedBark.dispose();
      barkMat.dispose();
      canopyGeo.dispose();
      for (const m of canopyMaterials) m.dispose();
    },
  };
}

/**
 * Continuous GPU-driven falling green leaves ("Hari Pattiyan Ki Barish") fluttering gracefully
 * alongside the dense blossom petal rain.
 */
export function buildFallingGreenLeafRain(
  three: ThreeNamespace,
  timeUniform: { value: number },
  options: { readonly isMobile: boolean; readonly suiteOriginMat: THREE.Matrix4 }
): { readonly mesh: THREE.InstancedMesh; dispose(): void } {
  const count = options.isMobile ? 280 : 480;
  const rand = makeRng(0x47d2a5);

  const leafGeo = buildSculptedPetalGeo(three, 0.068, 0.132, 0.016, 0.022, 0.018, 0.008, 2, 3);
  const seedData = new Float32Array(count * 4);
  const leafMat = createFallingGreenLeavesMaterial(three, timeUniform);
  const inst = new three.InstancedMesh(leafGeo, leafMat, count);
  inst.frustumCulled = false;

  const dummy = new three.Object3D();
  const col = new three.Color();
  const worldPt = new three.Vector3();
  const greens = [0x2eb85c, 0x4ad67a, 0x5fe36e, 0x3da34d, 0x84cc16, 0x229954];

  for (let i = 0; i < count; i += 1) {
    const lx = (rand() - 0.5) * 13.6;
    const lz = 2.05 - rand() * 18.4;
    worldPt.set(lx, 0, lz).applyMatrix4(options.suiteOriginMat);
    dummy.position.copy(worldPt);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.82 + rand() * 0.72);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    col.setHex(greens[i % greens.length]!);
    inst.setColorAt(i, col);

    seedData[i * 4] = rand();
    seedData[i * 4 + 1] = rand();
    seedData[i * 4 + 2] = rand();
    seedData[i * 4 + 3] = rand();
  }
  leafGeo.setAttribute('aSeed', new three.InstancedBufferAttribute(seedData, 4));
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

  return {
    mesh: inst,
    dispose() {
      leafGeo.dispose();
      leafMat.dispose();
    },
  };
}

/**
 * Continuous GPU-driven falling petals & mini-blossoms raining softly straight from the doorway inward.
 */
export function buildFallingPetalRain(
  three: ThreeNamespace,
  timeUniform: { value: number },
  options: { readonly isMobile: boolean; readonly suiteOriginMat: THREE.Matrix4 }
): { readonly mesh: THREE.InstancedMesh; dispose(): void } {
  const count = options.isMobile ? 460 : 860;
  const rand = makeRng(0x2194f1);

  const petalGeo = buildSculptedPetalGeo(three, 0.082, 0.072, 0.014, 0.016, 0.01, 0.004, 2, 2);
  const seedData = new Float32Array(count * 4);
  const petalMat = createFallingPetalsMaterial(three, timeUniform);
  const inst = new three.InstancedMesh(petalGeo, petalMat, count);
  inst.frustumCulled = false;

  const dummy = new three.Object3D();
  const col = new three.Color();
  const worldPt = new three.Vector3();
  const colors = [0x9e1b3b, 0xd46a82, 0xf3b8c4, 0xfae6d2, 0xe8b498, 0xf2c97d];

  for (let i = 0; i < count; i += 1) {
    // 65% swirl gently across the expansive circular courtyard, 35% drift along S-curve & pool
    let lx: number;
    let lz: number;
    if (i < count * 0.65) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 6.6;
      lx = COURTYARD_CENTER_X + Math.cos(ang) * rad;
      lz = COURTYARD_CENTER_Z + Math.sin(ang) * rad;
      lx = Math.max(-6.9, Math.min(6.9, lx));
      lz = Math.max(-16.2, Math.min(2.1, lz));
    } else {
      lx = (rand() - 0.5) * 13.8;
      lz = 2.0 - rand() * 18.6;
    }
    worldPt.set(lx, 0, lz).applyMatrix4(options.suiteOriginMat);
    dummy.position.copy(wPtFallback(worldPt));
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.75 + rand() * 0.85);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    col.setHex(colors[i % colors.length]!);
    inst.setColorAt(i, col);

    seedData[i * 4] = rand();
    seedData[i * 4 + 1] = rand();
    seedData[i * 4 + 2] = rand();
    seedData[i * 4 + 3] = rand();
  }
  petalGeo.setAttribute('aSeed', new three.InstancedBufferAttribute(seedData, 4));
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

  return {
    mesh: inst,
    dispose() {
      petalGeo.dispose();
      petalMat.dispose();
    },
  };
}

function wPtFallback(v: THREE.Vector3): THREE.Vector3 {
  return v;
}

/**
 * Dense GPU-instanced multi-species botanical carpet + floating lotus pool + cascading vines.
 * Starts flush right inside the doorway portico (`z = +2.38m`) so zero barren dirt exists.
 */
export function buildDenseGardenCarpet(
  three: ThreeNamespace,
  textures: GulshanTextureBundle,
  timeUniform: { value: number },
  options: { readonly isMobile: boolean; readonly suiteOriginMat: THREE.Matrix4 }
): { readonly group: THREE.Group; dispose(): void } {
  const group = new three.Group();
  group.name = 'gulshan-dense-garden-carpet';
  const rand = makeRng(0x63d91b);

  // 1. Lush Velvet Grass & Clovers
  const makeTuftGeo = (): THREE.BufferGeometry => {
    const blades: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 5; b += 1) {
      const g = new three.ConeGeometry(0.032, 0.32 + (b % 2) * 0.08, 3, 2);
      g.translate(0, 0.16, 0);
      g.rotateZ((b - 2.0) * 0.16);
      g.rotateY((b / 5) * Math.PI * 2);
      blades.push(g);
    }
    return mergeIndexedGeometries(three, blades.map((geometry) => ({ geometry })));
  };
  const tuftGeo = makeTuftGeo();
  const grassMat = new three.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
    emissive: 0x091c0f,
    emissiveIntensity: 0.30,
  });
  attachInstancedWindSway(grassMat, timeUniform, 0.052, 1.8);

  // 2. Compound Arching Fern Clusters
  const makeFernGeo = (): THREE.BufferGeometry => {
    const fronds: THREE.BufferGeometry[] = [];
    for (let f = 0; f < 6; f += 1) {
      const a = (f / 6) * Math.PI * 2;
      const g = new three.PlaneGeometry(0.16, 0.56, 2, 4);
      g.translate(0, 0.28, 0);
      const pos = g.attributes.position!;
      for (let i = 0; i < pos.count; i += 1) {
        const y = pos.getY(i);
        const x = pos.getX(i);
        pos.setZ(i, y * y * 0.45 - Math.abs(x) * 0.15);
        pos.setX(i, x * Math.max(0.12, 1 - y * 1.12));
      }
      g.rotateX(0.55);
      g.rotateY(a);
      g.computeVertexNormals();
      fronds.push(g);
    }
    return mergeIndexedGeometries(three, fronds.map((geometry) => ({ geometry })));
  };
  const fernGeo = makeFernGeo();
  const fernMat = new three.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.64,
    metalness: 0.02,
    emissive: 0x0c2413,
    emissiveIntensity: 0.28,
    side: three.DoubleSide,
  });
  attachInstancedWindSway(fernMat, timeUniform, 0.068, 1.55);

  // 3A. Volumetric Multi-Ring Cupped Rose Head
  const makeVolRoseGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const stem = new three.CylinderGeometry(0.011, 0.014, 0.34, 5);
    stem.translate(0, 0.17, 0);
    parts.push(stem);

    const rings = [5, 7];
    rings.forEach((cnt, rIdx) => {
      for (let p = 0; p < cnt; p += 1) {
        const pt = buildSculptedPetalGeo(
          three,
          0.072 + rIdx * 0.018,
          0.092 + rIdx * 0.018,
          0.028,
          -0.024 - rIdx * 0.012,
          0.015,
          0.005,
          3,
          3
        );
        pt.rotateX(0.32 + rIdx * 0.26);
        pt.translate(0, 0, 0.012 + rIdx * 0.016);
        pt.rotateY((p / cnt) * Math.PI * 2 + rIdx * 0.45);
        pt.translate(0, 0.34, 0);
        parts.push(pt);
      }
    });
    const dot = new three.SphereGeometry(0.022, 6, 4);
    dot.translate(0, 0.36, 0);
    parts.push(dot);
    return mergeIndexedGeometries(three, parts.map((geometry) => ({ geometry })));
  };

  // 3B. Satin Tulip Goblet Chalice
  const makeTulipGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const stem = new three.CylinderGeometry(0.010, 0.013, 0.44, 5);
    stem.translate(0, 0.22, 0);
    parts.push(stem);

    for (let p = 0; p < 6; p += 1) {
      const pt = buildSculptedPetalGeo(three, 0.082, 0.145, 0.036, -0.044, 0.008, 0.002, 3, 4);
      pt.rotateX(0.24 + (p % 2) * 0.08);
      pt.translate(0, 0, 0.026);
      pt.rotateY((p / 6) * Math.PI * 2 + (p % 2) * 0.18);
      pt.translate(0, 0.44, 0);
      parts.push(pt);
    }
    return mergeIndexedGeometries(three, parts.map((geometry) => ({ geometry })));
  };

  // 3C. Lavender & Lupine Whorled Spires
  const makeLavenderGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 3; s += 1) {
      const ox = (s - 1) * 0.042;
      const oz = (s % 2) * 0.035;
      const h = 0.56 + (s % 2) * 0.08;
      const stem = new three.CylinderGeometry(0.007, 0.01, h, 4);
      stem.translate(ox, h * 0.5, oz);
      parts.push(stem);

      for (let tier = 0; tier < 5; tier += 1) {
        const y = h - 0.18 + tier * 0.045;
        const bud = new three.OctahedronGeometry(0.028 - tier * 0.003, 0);
        bud.scale(1.0, 1.35, 1.0);
        bud.translate(ox, y, oz);
        parts.push(bud);
      }
    }
    return mergeIndexedGeometries(three, parts.map((geometry) => ({ geometry })));
  };

  // 3D. Sunflower & Golden Daisy Ray Blooms
  const makeSunflowerGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const stem = new three.CylinderGeometry(0.012, 0.016, 0.48, 5);
    stem.translate(0, 0.24, 0);
    parts.push(stem);

    const disc = new three.CylinderGeometry(0.056, 0.052, 0.024, 10);
    disc.rotateX(0.45);
    disc.translate(0, 0.49, 0.01);
    parts.push(disc);

    for (let p = 0; p < 10; p += 1) {
      const ray = buildSculptedPetalGeo(three, 0.042, 0.11, 0.012, 0.022, 0.006, 0.003, 2, 3);
      ray.rotateX(1.12);
      ray.rotateY((p / 10) * Math.PI * 2);
      ray.rotateX(0.45);
      ray.translate(0, 0.49, 0.01);
      parts.push(ray);
    }
    return mergeIndexedGeometries(three, parts.map((geometry) => ({ geometry })));
  };

  // 3E. Ruffled Peony / Starry Jasmine Hydrangea Cluster
  const makeJasmineClusterGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const stem = new three.CylinderGeometry(0.009, 0.012, 0.28, 4);
    stem.translate(0, 0.14, 0);
    parts.push(stem);

    for (let f = 0; f < 4; f += 1) {
      const fa = (f / 4) * Math.PI * 2;
      const ox = Math.cos(fa) * 0.05;
      const oz = Math.sin(fa) * 0.05;
      const oy = 0.27 + (f % 2) * 0.03;
      for (let p = 0; p < 5; p += 1) {
        const pt = buildSculptedPetalGeo(three, 0.036, 0.054, 0.010, 0.014, 0.005, 0.002, 2, 2);
        pt.rotateX(1.08);
        pt.rotateY((p / 5) * Math.PI * 2);
        pt.translate(ox, oy, oz);
        parts.push(pt);
      }
    }
    return mergeIndexedGeometries(three, parts.map((geometry) => ({ geometry })));
  };

  // 3F. Plump Vivid Hydrangea & Marigold Dome Clusters (Hugging Narrowed Borders)
  const makeHydrangeaDomeGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const stem = new three.CylinderGeometry(0.011, 0.014, 0.25, 4);
    stem.translate(0, 0.125, 0);
    parts.push(stem);

    for (let f = 0; f < 9; f += 1) {
      const a = f * 2.3999;
      const r = 0.015 + Math.sqrt(f / 8) * 0.075;
      const ox = Math.cos(a) * r;
      const oz = Math.sin(a) * r;
      const oy = 0.25 + (1 - f / 12) * 0.055;
      for (let p = 0; p < 4; p += 1) {
        const pt = buildSculptedPetalGeo(three, 0.036, 0.046, 0.012, -0.010, 0.005, 0.002, 2, 2);
        pt.rotateX(0.95);
        pt.rotateY((p / 4) * Math.PI * 2 + f * 0.4);
        pt.translate(ox, oy, oz);
        parts.push(pt);
      }
    }
    return mergeIndexedGeometries(three, parts.map((geometry) => ({ geometry })));
  };

  const roseGeo = makeVolRoseGeo();
  const tulipGeo = makeTulipGeo();
  const lavenderGeo = makeLavenderGeo();
  const sunflowerGeo = makeSunflowerGeo();
  const jasmineGeo = makeJasmineClusterGeo();
  const hydrangeaGeo = makeHydrangeaDomeGeo();

  const botanicalPetalMat = new three.MeshStandardMaterial({
    map: textures.petalAlbedo,
    normalMap: textures.petalNormal,
    normalScale: new three.Vector2(0.75, 0.75),
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.03,
    envMapIntensity: 0.85,
    emissive: 0x3d1e2b,
    emissiveIntensity: 0.38,
    side: three.DoubleSide,
  });
  attachInstancedWindSway(botanicalPetalMat, timeUniform, 0.088, 1.88, 0.0);

  // Layered semicircular botanical tiers around the outer circular plaza rim:
  // - Tier 1 (low edge-huggers: R = 3.05..3.65m)
  // - Tier 2 (midground velvet roses: R = 3.65..4.75m)
  // - Tier 3 (tall outer shrubs/spires: R = 4.75..6.45m)
  const sampleTierXZ = (tier: 'low' | 'mid' | 'tall'): [number, number] => {
    for (let attempt = 0; attempt < 28; attempt += 1) {
      if (attempt < 18) {
        // Semicircular arcs wrapping west & east plaza flanks (leaving entry S-curve & pool vista open)
        const westSide = rand() > 0.5;
        const baseAng = westSide ? Math.PI : 0;
        const ang = baseAng + (rand() - 0.5) * Math.PI * 0.92;
        const r =
          tier === 'low'
            ? COURTYARD_RADIUS + 0.14 + rand() * 0.58
            : tier === 'mid'
              ? COURTYARD_RADIUS + 0.68 + rand() * 1.15
              : COURTYARD_RADIUS + 1.72 + rand() * 1.85;
        const x = COURTYARD_CENTER_X + Math.cos(ang) * r;
        const z = COURTYARD_CENTER_Z + Math.sin(ang) * r;
        if (Math.abs(x) <= 7.0 && z <= 2.35 && z >= -15.6 && !isPointOnGardenStone(x, z, 0.12)) {
          if (!(z <= -13.35 && Math.abs(x) < 3.2)) return [x, z];
        }
      } else {
        const z = 2.35 - rand() * 17.8;
        const maxX = z > -0.1 ? 2.45 : 7.0;
        const x = (rand() * 2 - 1) * maxX;
        if (!isPointOnGardenStone(x, z, 0.12) && !(z <= -13.35 && Math.abs(x) < 3.2)) {
          return [x, z];
        }
      }
    }
    return [rand() > 0.5 ? 4.35 : -4.35, COURTYARD_CENTER_Z + (rand() - 0.5) * 4.0];
  };

  const grassCount = options.isMobile ? 2100 : 3200;
  const fernCount = options.isMobile ? 380 : 600;
  const roseCount = options.isMobile ? 680 : 1100;
  const tulipCount = options.isMobile ? 460 : 720;
  const lavenderCount = options.isMobile ? 440 : 680;
  const sunCount = options.isMobile ? 290 : 450;
  const jasmineCount = options.isMobile ? 480 : 760;
  const hydrangeaCount = options.isMobile ? 400 : 640;

  const dummy = new three.Object3D();
  const col = new three.Color();
  const wPos = new three.Vector3();

  const populateInst = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    count: number,
    cols: readonly number[],
    scaleMin: number,
    scaleSpan: number,
    tier: 'low' | 'mid' | 'tall' = 'mid'
  ): THREE.InstancedMesh => {
    const inst = new three.InstancedMesh(geo, mat, count);
    inst.frustumCulled = false;
    for (let i = 0; i < count; i += 1) {
      let lx: number;
      let lz: number;
      if (tier === 'low' && i < count * 0.25) {
        lz = 2.30 - rand() * 14.5;
        const pcx = evaluateGardenPathCenterX(lz);
        const halfW = getGardenPathHalfWidth(lz);
        const side = i % 2 === 0 ? -1 : 1;
        lx = pcx + side * (halfW + 0.16 + rand() * 0.42);
        if (isPointOnGardenStone(lx, lz, 0.08)) {
          [lx, lz] = sampleTierXZ('low');
        }
      } else {
        [lx, lz] = sampleTierXZ(tier);
      }
      const distOut = Math.max(0, getDistanceToCourtyard(lx, lz) - COURTYARD_RADIUS);
      const tierLift = tier === 'tall' ? Math.min(0.22, distOut * 0.06) : tier === 'mid' ? Math.min(0.10, distOut * 0.04) : 0;
      wPos.set(lx, tierLift, lz).applyMatrix4(options.suiteOriginMat);
      dummy.position.copy(wPos);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      dummy.scale.setScalar(scaleMin + rand() * scaleSpan);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      col.setHex(cols[Math.floor(rand() * cols.length)]!);
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    return inst;
  };

  group.add(
    populateInst(tuftGeo, grassMat, grassCount, [0x245d2d, 0x2f7537, 0x1d4d25, 0x3b8440], 0.72, 0.92, 'low'),
    populateInst(fernGeo, fernMat, fernCount, [0x266332, 0x347c3e, 0x20542b], 1.12, 0.68, 'tall'),
    populateInst(roseGeo, botanicalPetalMat, roseCount, [0x9e1b3b, 0xc83558, 0xe06b88, 0xf2a7ba, 0x8f2247], 0.94, 0.62, 'mid'),
    populateInst(tulipGeo, botanicalPetalMat, tulipCount, [0x7e467c, 0xc9767a, 0xa82e4e, 0xe69fb0, 0xdcae6a], 0.90, 0.56, 'mid'),
    populateInst(lavenderGeo, botanicalPetalMat, lavenderCount, [0x6e4a80, 0x9b6da6, 0x5c4c86, 0xba8ebf], 1.08, 0.58, 'tall'),
    populateInst(sunflowerGeo, botanicalPetalMat, sunCount, [0xe6b462, 0xf5d491, 0xd48e58, 0xebb06c], 1.04, 0.52, 'tall'),
    populateInst(jasmineGeo, botanicalPetalMat, jasmineCount, [0xfff2e4, 0xf5cdd8, 0xf8dfc0, 0xe89db2], 0.68, 0.44, 'low'),
    populateInst(hydrangeaGeo, botanicalPetalMat, hydrangeaCount, [0x7d4c7a, 0xa86f94, 0xd46a88, 0x9b3656, 0xe8b498, 0x624472], 0.74, 0.48, 'low')
  );

  // 4. Floating Lotus Blossoms & Emerald Water Lilies bobbing smoothly on water ripples
  const lilyPadGeo = new three.CylinderGeometry(0.24, 0.24, 0.012, 16, 1, false, 0, Math.PI * 1.84);
  const lilyMat = new three.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.06,
    envMapIntensity: 1.15,
    emissive: 0x0e2a16,
    emissiveIntensity: 0.30,
  });
  attachInstancedWindSway(lilyMat, timeUniform, 0.014, 1.5, 0.011);

  const floatPetalMat = botanicalPetalMat.clone();
  attachInstancedWindSway(floatPetalMat, timeUniform, 0.022, 1.5, 0.012);
  const lilyCount = 18;
  const lilyInst = new three.InstancedMesh(lilyPadGeo, lilyMat, lilyCount);
  lilyInst.frustumCulled = false;
  const lilyCols = [0x1c4a26, 0x265e32, 0x163d1e];
  const lotusSpots: [number, number][] = [];
  for (let i = 0; i < lilyCount; i += 1) {
    const px = -2.45 + (i / (lilyCount - 1)) * 4.9 + (rand() - 0.5) * 0.4;
    const pz = -14.05 - rand() * 1.25;
    wPos.set(px, -0.045, pz).applyMatrix4(options.suiteOriginMat);
    dummy.position.copy(wPos);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.68 + rand() * 0.65);
    dummy.updateMatrix();
    lilyInst.setMatrixAt(i, dummy.matrix);
    col.setHex(lilyCols[i % lilyCols.length]!);
    lilyInst.setColorAt(i, col);
    if (i % 3 === 0) lotusSpots.push([px, pz]);
  }
  lilyInst.instanceMatrix.needsUpdate = true;
  if (lilyInst.instanceColor) lilyInst.instanceColor.needsUpdate = true;
  group.add(lilyInst);

  const makeLotusGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let ring = 0; ring < 2; ring += 1) {
      const cnt = ring === 0 ? 7 : 6;
      for (let p = 0; p < cnt; p += 1) {
        const pt = buildSculptedPetalGeo(three, 0.088, 0.14 - ring * 0.025, 0.032, -0.038, 0.008, 0.003, 3, 3);
        pt.rotateX(0.48 + (1 - ring) * 0.35);
        pt.translate(0, 0, 0.032);
        pt.rotateY((p / cnt) * Math.PI * 2 + ring * 0.4);
        parts.push(pt);
      }
    }
    const pod = new three.CylinderGeometry(0.028, 0.018, 0.026, 8);
    pod.translate(0, 0.022, 0);
    parts.push(pod);
    return mergeIndexedGeometries(three, parts.map((geometry) => ({ geometry })));
  };
  const lotusGeo = makeLotusGeo();
  const lotusInst = new three.InstancedMesh(lotusGeo, floatPetalMat, Math.max(1, lotusSpots.length));
  lotusInst.frustumCulled = false;
  const lotusHexes = [0xf7b2c6, 0xfff4ee, 0xe87fa0];
  for (let i = 0; i < lotusSpots.length; i += 1) {
    const [px, pz] = lotusSpots[i]!;
    wPos.set(px, -0.032, pz).applyMatrix4(options.suiteOriginMat);
    dummy.position.copy(wPos);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(1.05 + rand() * 0.35);
    dummy.updateMatrix();
    lotusInst.setMatrixAt(i, dummy.matrix);
    col.setHex(lotusHexes[i % lotusHexes.length]!);
    lotusInst.setColorAt(i, col);
  }
  lotusInst.instanceMatrix.needsUpdate = true;
  if (lotusInst.instanceColor) lotusInst.instanceColor.needsUpdate = true;
  group.add(lotusInst);

  // 5. Cascading Wisteria & Jasmine Vine Garlands anchored cleanly to conservatory iron arches
  const makeWisteriaGarlandGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 9; b += 1) {
      const t = b / 8;
      const y = -b * 0.055;
      const spread = (1 - t) * 0.048;
      for (let side = 0; side < 2; side += 1) {
        const ang = (b * 1.9 + side * Math.PI) % (Math.PI * 2);
        const floret = buildSculptedPetalGeo(
          three,
          0.036 * (1 - t * 0.42),
          0.056 * (1 - t * 0.35),
          0.012,
          -0.012,
          0.006,
          0.002,
          2,
          3
        );
        floret.rotateX(0.45);
        floret.rotateY(ang);
        floret.translate(Math.cos(ang) * spread, y, Math.sin(ang) * spread);
        parts.push(floret);
      }
    }
    return mergeIndexedGeometries(three, parts.map((geometry) => ({ geometry })));
  };
  const vineGeo = makeWisteriaGarlandGeo();
  const vineAnchors: readonly [number, number, number][] = [
    [-1.42, 3.85, 2.24], [1.42, 3.85, 2.24],
    [-1.25, 3.92, 1.24], [1.25, 3.92, 1.24],
    [-1.12, 3.85, 0.16], [1.12, 3.85, 0.16],
    [-5.85, 4.72, -3.3], [-4.45, 5.98, -3.3], [4.45, 5.98, -3.3], [5.85, 4.72, -3.3],
    [-5.85, 4.72, -9.4], [-4.15, 6.22, -9.4], [4.15, 6.22, -9.4], [5.85, 4.72, -9.4],
  ];
  const vineInst = new three.InstancedMesh(vineGeo, botanicalPetalMat, vineAnchors.length);
  vineInst.frustumCulled = false;
  const vineCols = [0xc98be8, 0xf4e8fa, 0xf2a8c2, 0xb27ce0];
  for (let i = 0; i < vineAnchors.length; i += 1) {
    const [vx, vy, vz] = vineAnchors[i]!;
    wPos.set(vx, vy, vz).applyMatrix4(options.suiteOriginMat);
    dummy.position.copy(wPos);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(1.0 + (i % 3) * 0.22);
    dummy.updateMatrix();
    vineInst.setMatrixAt(i, dummy.matrix);
    col.setHex(vineCols[i % vineCols.length]!);
    vineInst.setColorAt(i, col);
  }
  vineInst.instanceMatrix.needsUpdate = true;
  if (vineInst.instanceColor) vineInst.instanceColor.needsUpdate = true;
  group.add(vineInst);

  return {
    group,
    dispose() {
      tuftGeo.dispose();
      fernGeo.dispose();
      roseGeo.dispose();
      tulipGeo.dispose();
      lavenderGeo.dispose();
      sunflowerGeo.dispose();
      jasmineGeo.dispose();
      hydrangeaGeo.dispose();
      lilyPadGeo.dispose();
      lotusGeo.dispose();
      vineGeo.dispose();
      grassMat.dispose();
      fernMat.dispose();
      lilyMat.dispose();
      botanicalPetalMat.dispose();
      floatPetalMat.dispose();
    },
  };
}

/**
 * Generates high-detail 24-32 petal sculptural species heads with sepal calyx & golden stamen filaments.
 */
function buildSpeciesHeadGeometries(
  three: ThreeNamespace,
  species: GulshanFlowerSpecies
): {
  readonly petalGeo: THREE.BufferGeometry;
  readonly calyxGeo: THREE.BufferGeometry;
  readonly stamenGeo: THREE.BufferGeometry;
  readonly dewDrops: readonly (readonly [number, number, number])[];
} {
  const petalParts: THREE.BufferGeometry[] = [];
  const GOLDEN_ANGLE = 2.3999632; // ~137.508 deg phyllotactic spiral!

  if (species === 'velvet-crimson-rose' || species === 'dusty-rose-camellia') {
    const count = species === 'velvet-crimson-rose' ? 34 : 30;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1); // 0 = inner bud -> 1 = outer recurved lip
      const ang = i * GOLDEN_ANGLE;
      const p = buildSculptedPetalGeo(
        three,
        0.078 + t * 0.082,
        0.102 + t * 0.085,
        0.028 + t * 0.018,
        -0.024 - t * 0.052,
        0.016 + t * 0.026,
        0.009 * t,
        4,
        5
      );
      p.rotateX(0.16 + Math.pow(t, 0.85) * 0.90);
      p.translate(0, t * 0.007, 0.012 + t * 0.060);
      p.rotateY(ang);
      petalParts.push(p);
    }
  } else if (species === 'ivory-stargazer-lily' || species === 'midnight-sapphire-iris') {
    const outerCount = 6;
    for (let i = 0; i < outerCount; i += 1) {
      const ang = (i / outerCount) * Math.PI * 2;
      const isOuter = i % 2 === 0;
      const p = buildSculptedPetalGeo(
        three,
        species === 'ivory-stargazer-lily' ? 0.122 : 0.104,
        0.25,
        0.026,
        0.072,
        0.040,
        0.016,
        4,
        5
      );
      p.rotateX(species === 'midnight-sapphire-iris' && !isOuter ? 0.38 : 0.94);
      p.rotateY(ang);
      petalParts.push(p);
    }
    for (let i = 0; i < 3; i += 1) {
      const ang = (i / 3) * Math.PI * 2 + 0.52;
      const crest = buildSculptedPetalGeo(three, 0.072, 0.145, 0.020, -0.020, 0.018, 0.010, 3, 4);
      crest.rotateX(0.32);
      crest.rotateY(ang);
      petalParts.push(crest);
    }
  } else if (species === 'royal-violet-tulip') {
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2 + (i % 2) * 0.14;
      const p = buildSculptedPetalGeo(three, 0.132, 0.225, 0.044, -0.070, 0.012, 0.005, 4, 5);
      p.rotateX(0.24 + (i % 2) * 0.10);
      p.translate(0, 0, 0.044);
      p.rotateY(ang);
      petalParts.push(p);
    }
  } else if (species === 'golden-amber-dahlia' || species === 'blush-pink-peony') {
    const count = species === 'golden-amber-dahlia' ? 36 : 30;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const ang = i * GOLDEN_ANGLE;
      const p = buildSculptedPetalGeo(
        three,
        species === 'golden-amber-dahlia' ? 0.062 : 0.102 + t * 0.044,
        0.104 + t * 0.092,
        0.026,
        0.020 * t,
        0.017,
        0.012 * t,
        3,
        4
      );
      p.rotateX(0.30 + t * 0.88);
      p.translate(0, 0, 0.016 + t * 0.046);
      p.rotateY(ang);
      petalParts.push(p);
    }
  } else {
    const count = species === 'champagne-magnolia' ? 12 : 8;
    for (let i = 0; i < count; i += 1) {
      const ang = (i / count) * Math.PI * 2;
      const p = buildSculptedPetalGeo(three, 0.152, 0.225, 0.030, 0.048, 0.024, 0.013, 4, 5);
      p.rotateX(0.72 + (i % 2) * 0.18);
      p.rotateY(ang);
      petalParts.push(p);
    }
  }

  // Green cupped calyx sepals beneath the blossom head
  const calyxParts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s += 1) {
    const sep = buildSculptedPetalGeo(three, 0.046, 0.095, 0.015, 0.028, 0.012, 0.002, 2, 3);
    sep.rotateX(1.36);
    sep.rotateY((s / 5) * Math.PI * 2 + 0.3);
    sep.translate(0, -0.012, 0);
    calyxParts.push(sep);
  }

  // Clustered filament anthers & pollen head
  const stamenParts: THREE.BufferGeometry[] = [];
  const centerCore = new three.SphereGeometry(0.032, 8, 6);
  stamenParts.push(centerCore);
  for (let a = 0; a < 8; a += 1) {
    const ang = (a / 8) * Math.PI * 2;
    const tip = new three.SphereGeometry(0.011, 5, 4);
    tip.translate(Math.cos(ang) * 0.042, 0.048 + (a % 2) * 0.012, Math.sin(ang) * 0.042);
    stamenParts.push(tip);
  }

  const petalGeo = mergeIndexedGeometries(three, petalParts.map((geometry) => ({ geometry })));
  const calyxGeo = mergeIndexedGeometries(three, calyxParts.map((geometry) => ({ geometry })));
  const stamenGeo = mergeIndexedGeometries(three, stamenParts.map((geometry) => ({ geometry })));

  const dewDrops: readonly (readonly [number, number, number])[] = [
    [0.072, 0.048, 0.056],
    [-0.062, 0.055, 0.048],
    [0.026, 0.066, -0.072],
    [-0.032, 0.042, -0.058],
    [0.082, 0.036, -0.028],
  ];

  return { petalGeo, calyxGeo, stamenGeo, dewDrops };
}

export interface HeroFlowerGardenResult {
  readonly group: THREE.Group;
  readonly nodes: readonly HeroFlowerNode[];
  readonly hitMeshes: readonly THREE.Mesh[];
  triggerFlowerImpulse(flowerId: string): void;
  update(elapsedSec: number, dtSec: number, activeId: string | null): void;
  dispose(): void;
}

/**
 * Places 18 prominent, richly sculpted, softly highlighted Hero Story Flowers (`9` left / `9` right)
 * straight along both pathway borders (`zLocal = +0.95..-11.85`) clearly elevated above background carpet:
 * - ~1.52x-1.66x larger blooms with 24-36 curved layered petals, petal vein normals, velvet sheen & 5 dewdrops
 * - Soft warm golden backlit halo rim + gentle breathing inner glow + 5 tiny rising shimmer motes per flower
 */
export function buildHeroFlowerGarden(
  three: ThreeNamespace,
  entries: readonly GulshanFlowerEntry[],
  textures: GulshanTextureBundle,
  options: { readonly suiteOriginMat: THREE.Matrix4 }
): HeroFlowerGardenResult {
  const group = new three.Group();
  group.name = 'gulshan-hero-flowers';
  const nodes: HeroFlowerNode[] = [];
  const hitMeshes: THREE.Mesh[] = [];

  const stemMat = new three.MeshStandardMaterial({
    color: 0x265e33,
    roughness: 0.60,
    metalness: 0.02,
    emissive: 0x091f0d,
    emissiveIntensity: 0.28,
  });
  const stamenMat = new three.MeshStandardMaterial({
    color: 0xffea9c,
    emissive: 0xffcf64,
    emissiveIntensity: 0.92,
    roughness: 0.30,
  });
  const dewMat = new three.MeshStandardMaterial({
    color: 0xf4fbff,
    roughness: 0.03,
    metalness: 0.14,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.92,
  });
  const hitMat = new three.MeshBasicMaterial({ visible: false });
  const hitGeo = new three.SphereGeometry(0.46, 8, 6);
  const dewGeo = new three.SphereGeometry(0.0125, 6, 5);

  const cachedSpeciesGeos = new Map<
    GulshanFlowerSpecies,
    ReturnType<typeof buildSpeciesHeadGeometries>
  >();
  const disposableGeos: THREE.BufferGeometry[] = [hitGeo, dewGeo];
  const disposableMats: THREE.Material[] = [stemMat, stamenMat, dewMat, hitMat];

  const total = entries.length;
  const MOTES_PER_FLOWER = 5;
  const shimmerPos = new Float32Array(total * MOTES_PER_FLOWER * 3);
  const shimmerCol = new Float32Array(total * MOTES_PER_FLOWER * 3);
  const shimmerBaseCol = new three.Color(0xffdfa0);

  // Asymmetric, organically staggered hero flower positions cradling the S-curve bends
  // and circling the central courtyard plaza (breaking all mirrored left-right rows!)
  const organicHeroSpots: readonly (readonly [number, number, number])[] = [
    // Entry S-curve western sweep & eastern pocket
    [-1.42, 0.92, 0.72],
    [0.86, 1.18, 0.68],
    [-2.02, -0.35, 0.84],
    [0.42, -1.52, 0.76],
    [-1.78, -2.55, 0.80],
    [0.98, -3.15, 0.90],
    // Circular courtyard asymmetric crescent drifts (outside R = 2.95m rim)
    [-2.62, -4.45, 0.86],
    [2.32, -3.92, 0.74],
    [-3.18, -6.28, 0.92],
    [3.38, -5.85, 0.82],
    [-2.96, -8.35, 0.78],
    [3.42, -7.25, 0.88],
    [-1.55, -9.85, 0.84],
    [2.52, -9.45, 0.94],
    // North crescent spur flanking pool vista
    [-1.68, -10.95, 0.76],
    [1.42, -10.62, 0.82],
    [-2.35, -11.98, 0.88],
    [2.12, -12.02, 0.74],
  ];

  for (let i = 0; i < total; i += 1) {
    const entry = entries[i]!;
    const spot = organicHeroSpots[i % organicHeroSpots.length]!;
    const xLocal = spot[0];
    const zLocal = spot[1];
    const stemHeight = spot[2];
    const faceAngle = Math.atan2(COURTYARD_CENTER_X - xLocal, COURTYARD_CENTER_Z - zLocal);
    const side = xLocal < 0 ? -1 : 1;

    const rootGroup = new three.Group();
    const localPos = new three.Vector3(xLocal, 0, zLocal).applyMatrix4(options.suiteOriginMat);
    rootGroup.position.copy(localPos);
    // Prominent ~1.52x-1.66x larger scale vs filler carpet blooms so Rukhsar spots tappable flowers immediately!
    const scaleFactor = 1.52 + (i % 3) * 0.07;
    rootGroup.scale.setScalar(scaleFactor);

    const stemCurve = new three.CatmullRomCurve3([
      new three.Vector3(0, -0.02, 0),
      new three.Vector3(-side * 0.04, stemHeight * 0.5, 0.03),
      new three.Vector3(-side * 0.08, stemHeight, 0.0),
    ]);
    const stemGeo = new three.TubeGeometry(stemCurve, 6, 0.015, 5, false);
    const leafA = buildSculptedPetalGeo(three, 0.12, 0.22, 0.02, 0.04, 0.02, 0.008, 2, 3);
    leafA.rotateX(0.92);
    leafA.rotateY(side * 0.8 + 0.4);
    leafA.translate(-side * 0.025, stemHeight * 0.38, 0.02);
    const leafB = leafA.clone();
    leafB.rotateY(Math.PI * 0.85);
    const stemMerged = mergeIndexedGeometries(three, [
      { geometry: stemGeo },
      { geometry: leafA },
      { geometry: leafB },
    ]);
    disposableGeos.push(stemMerged);
    rootGroup.add(new three.Mesh(stemMerged, stemMat));

    const headPivot = new three.Group();
    headPivot.position.set(-side * 0.08, stemHeight, 0);
    headPivot.rotation.set(0.26, faceAngle, 0);
    rootGroup.add(headPivot);

    let spGeos = cachedSpeciesGeos.get(entry.species);
    if (!spGeos) {
      spGeos = buildSpeciesHeadGeometries(three, entry.species);
      cachedSpeciesGeos.set(entry.species, spGeos);
      disposableGeos.push(spGeos.petalGeo, spGeos.calyxGeo, spGeos.stamenGeo);
    }

    const petalMat = new three.MeshStandardMaterial({
      map: textures.petalAlbedo,
      normalMap: textures.petalNormal,
      normalScale: new three.Vector2(0.95, 0.95),
      color: entry.colorHex,
      roughness: 0.30,
      metalness: 0.04,
      envMapIntensity: 0.78,
      emissive: entry.glowHex,
      emissiveIntensity: 0.34,
      side: three.DoubleSide,
    });
    attachPetalSubsurfaceWrap(petalMat, entry.glowHex, 0.34);
    disposableMats.push(petalMat);

    const petalMesh = new three.Mesh(spGeos.petalGeo, petalMat);
    const calyxMesh = new three.Mesh(spGeos.calyxGeo, stemMat);
    const coreMesh = new three.Mesh(spGeos.stamenGeo, stamenMat);
    headPivot.add(petalMesh, calyxMesh, coreMesh);

    for (const [dx, dy, dz] of spGeos.dewDrops) {
      const dew = new three.Mesh(dewGeo, dewMat);
      dew.position.set(dx, dy, dz);
      headPivot.add(dew);
    }

    // Soft warm golden backlit halo rim behind/around the blossom (below bloom threshold!)
    const haloMaterial = new three.SpriteMaterial({
      map: textures.mistSpriteTex,
      color: 0xf4b6a0,
      transparent: true,
      opacity: 0.32,
      blending: three.AdditiveBlending,
      depthWrite: false,
    });
    disposableMats.push(haloMaterial);
    const haloSprite = new three.Sprite(haloMaterial);
    haloSprite.position.set(0, 0.05, -0.02);
    haloSprite.scale.setScalar(0.84);
    headPivot.add(haloSprite);

    const hitMesh = new three.Mesh(hitGeo, hitMat);
    hitMesh.position.set(0, 0.06, 0);
    hitMesh.userData = {
      gulshanFlowerId: entry.id,
      tapTargetId: `room-act-5-${entry.id}`,
    };
    headPivot.add(hitMesh);
    hitMeshes.push(hitMesh);

    group.add(rootGroup);
    rootGroup.updateMatrixWorld(true);
    const headWorldCenter = new three.Vector3();
    headPivot.getWorldPosition(headWorldCenter);

    for (let m = 0; m < MOTES_PER_FLOWER; m += 1) {
      const idx = (i * MOTES_PER_FLOWER + m) * 3;
      shimmerPos[idx] = headWorldCenter.x;
      shimmerPos[idx + 1] = headWorldCenter.y + 0.1;
      shimmerPos[idx + 2] = headWorldCenter.z;
      shimmerCol[idx] = shimmerBaseCol.r;
      shimmerCol[idx + 1] = shimmerBaseCol.g;
      shimmerCol[idx + 2] = shimmerBaseCol.b;
    }

    nodes.push({
      entry,
      rootGroup,
      headPivot,
      headWorldCenter,
      hitMesh,
      haloSprite,
      haloMaterial,
      baseEmissive: 0.34,
      petalMaterial: petalMat,
      phase: i * 0.67,
      openPulse01: 0,
      tapSpringImpulse: 0,
    });
  }

  // Single batched GPU draw call for all 5 x 18 = 90 slow-rising hero flower shimmer motes!
  const shimmerGeo = new three.BufferGeometry();
  shimmerGeo.setAttribute('position', new three.BufferAttribute(shimmerPos, 3));
  shimmerGeo.setAttribute('color', new three.BufferAttribute(shimmerCol, 3));
  const shimmerMat = new three.PointsMaterial({
    map: textures.mistSpriteTex,
    size: 0.072,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: three.AdditiveBlending,
    depthWrite: false,
  });
  const shimmerPoints = new three.Points(shimmerGeo, shimmerMat);
  shimmerPoints.frustumCulled = false;
  group.add(shimmerPoints);
  disposableGeos.push(shimmerGeo);
  disposableMats.push(shimmerMat);

  return {
    group,
    nodes,
    hitMeshes,
    triggerFlowerImpulse(flowerId: string): void {
      const node = nodes.find((n) => n.entry.id === flowerId);
      if (node) {
        node.tapSpringImpulse = 1.0;
      }
    },
    update(elapsedSec: number, dtSec: number, activeId: string | null): void {
      const dt = Math.min(0.05, Math.max(0.001, dtSec));
      const sPosAttr = shimmerGeo.attributes.position as THREE.BufferAttribute;
      const sColAttr = shimmerGeo.attributes.color as THREE.BufferAttribute;
      const sPosArr = sPosAttr.array as Float32Array;
      const sColArr = sColAttr.array as Float32Array;

      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i]!;
        const isActive = node.entry.id === activeId;
        const targetPulse = isActive ? 1 : 0;
        node.openPulse01 += (targetPulse - node.openPulse01) * Math.min(1, dt * 8.0);
        node.tapSpringImpulse *= Math.exp(-dt * 4.5);

        const breathe = 0.5 + 0.5 * Math.sin(elapsedSec * 2.1 + node.phase);
        const flutter = node.tapSpringImpulse * Math.sin(elapsedSec * 16.0 + node.phase) * 0.16;
        const sway = Math.sin(elapsedSec * 1.75 + node.phase) * 0.088 + flutter;
        const nod = Math.cos(elapsedSec * 1.35 + node.phase) * 0.056 - node.tapSpringImpulse * 0.11;
        node.headPivot.rotation.z = sway;
        node.headPivot.rotation.x = 0.28 + nod;
        const sBoost = 1 + node.openPulse01 * 0.12 + node.tapSpringImpulse * 0.06;
        node.headPivot.scale.setScalar(sBoost);
        node.petalMaterial.emissiveIntensity =
          node.baseEmissive +
          breathe * 0.14 +
          node.openPulse01 * 0.36;

        node.haloMaterial.opacity = 0.24 + breathe * 0.14 + node.openPulse01 * 0.24;
        node.haloSprite.scale.setScalar(0.80 + breathe * 0.12 + node.openPulse01 * 0.26);

        for (let m = 0; m < MOTES_PER_FLOWER; m += 1) {
          const idx = (i * MOTES_PER_FLOWER + m) * 3;
          const cyc = (elapsedSec * 0.24 + node.phase * 0.17 + m / MOTES_PER_FLOWER) % 1.0;
          const ang = elapsedSec * 0.85 + m * 1.256 + node.phase;
          const rad = 0.12 + cyc * 0.14;
          sPosArr[idx] = node.headWorldCenter.x + Math.cos(ang) * rad;
          sPosArr[idx + 1] = node.headWorldCenter.y + 0.04 + cyc * 0.56;
          sPosArr[idx + 2] = node.headWorldCenter.z + Math.sin(ang) * rad;
          const fade = Math.sin(cyc * Math.PI) * (0.62 + node.openPulse01 * 0.38);
          sColArr[idx] = shimmerBaseCol.r * fade;
          sColArr[idx + 1] = shimmerBaseCol.g * fade;
          sColArr[idx + 2] = shimmerBaseCol.b * fade;
        }
      }
      sPosAttr.needsUpdate = true;
      sColAttr.needsUpdate = true;
    },
    dispose(): void {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}

