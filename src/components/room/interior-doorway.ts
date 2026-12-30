import type * as THREE from 'three';
import type { ThreeNamespace } from './room-types';

export type InteriorArchCurveType = 'ellipse' | 'quad-arch';

export interface InteriorDoorwaySurroundOptions {
  readonly name?: string;
  readonly doorCenterX?: number;
  readonly floorY?: number;
  readonly openingHalfW: number;
  readonly springY: number;
  readonly apexY: number;
  /** Interior Z coordinate facing INTO the room (more negative Z). */
  readonly wallZFront: number;
  /** Outer/vestibule Z coordinate facing AWAY from the room (more positive Z). */
  readonly wallZBack: number;
  readonly curveType?: InteriorArchCurveType;
  /** Control point Y for `quad-arch` matching `quadraticCurveTo(±openingHalfW, quadControlY, 0, apexY)`. */
  readonly quadControlY?: number;
  /** When defined, fills the upper arch spandrel corners up to this height (sealing rectangular wall cutouts). */
  readonly spandrelTopY?: number;
  /** Half-width of the spandrel box (defaults to `openingHalfW + 0.08`). */
  readonly spandrelHalfW?: number;
  readonly casingWidth?: number;
  readonly casingDepth?: number;
  readonly revealThickness?: number;
  readonly includeInnerBead?: boolean;
  readonly includeThresholdSill?: boolean;
  readonly includeContactAo?: boolean;
  readonly contactAoDepth?: number;
  readonly contactAoOpacity?: number;
  readonly segments?: number;

  // Material palette (used when no override material is supplied)
  readonly wallColor?: number;
  readonly wallRoughness?: number;
  readonly wallMetalness?: number;
  readonly wallEmissiveColor?: number;
  readonly wallEmissiveIntensity?: number;

  readonly trimColor?: number;
  readonly trimRoughness?: number;
  readonly trimMetalness?: number;
  readonly trimEmissiveColor?: number;
  readonly trimEmissiveIntensity?: number;

  readonly revealColor?: number;
  readonly revealRoughness?: number;
  readonly revealMetalness?: number;
  readonly revealEmissiveColor?: number;
  readonly revealEmissiveIntensity?: number;

  readonly sillColor?: number;
  readonly sillRoughness?: number;
  readonly sillMetalness?: number;
  readonly sillEmissiveColor?: number;
  readonly sillEmissiveIntensity?: number;

  // Optional shared material overrides (not disposed by this handle!)
  readonly spandrelMaterial?: THREE.Material;
  readonly trimMaterial?: THREE.Material;
  readonly revealMaterial?: THREE.Material;
  readonly sillMaterial?: THREE.Material;
}

export interface InteriorDoorwaySurroundHandle {
  readonly group: THREE.Group;
  readonly spandrelMesh: THREE.Mesh | null;
  readonly casingMesh: THREE.Mesh;
  readonly revealMesh: THREE.Mesh;
  readonly sillMesh: THREE.Mesh | null;
  dispose(): void;
}

interface Pt2 {
  x: number;
  y: number;
}

// Shared ref-counted feathered contact-AO strip (128x64, <= 512px)
let sharedAoTex: THREE.CanvasTexture | null = null;
let sharedAoRefCount = 0;

function acquireContactAoTexture(three: ThreeNamespace): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (!sharedAoTex) {
    const w = 128;
    const h = 64;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, w, h);
    const img = ctx.createImageData(w, h);
    const data = img.data;
    for (let y = 0; y < h; y += 1) {
      // Strongest right along the threshold seam (v ≈ 0.5), feathered softly to both edges
      const vn = Math.abs((y + 0.5) / h - 0.5) * 2.0;
      const vy = Math.pow(Math.max(0, 1 - vn), 1.85);
      for (let x = 0; x < w; x += 1) {
        const un = Math.abs((x + 0.5) / w - 0.5) * 2.0;
        const vx = Math.pow(Math.max(0, 1 - Math.max(0, (un - 0.55) / 0.45)), 1.5);
        const alpha = Math.round(Math.min(1, vy * vx * 0.9) * 255);
        const idx = (y * w + x) * 4;
        data[idx] = 8;
        data[idx + 1] = 6;
        data[idx + 2] = 4;
        data[idx + 3] = alpha;
      }
    }
    ctx.putImageData(img, 0, 0);

    const tex = new three.CanvasTexture(canvas);
    tex.colorSpace = three.SRGBColorSpace;
    tex.needsUpdate = true;
    sharedAoTex = tex;
  }
  sharedAoRefCount += 1;
  return sharedAoTex;
}

function releaseContactAoTexture(): void {
  if (sharedAoRefCount <= 0) return;
  sharedAoRefCount -= 1;
  if (sharedAoRefCount === 0 && sharedAoTex) {
    sharedAoTex.dispose();
    sharedAoTex = null;
  }
}

function quadBezier(p0: number, p1: number, p2: number, t: number): number {
  const it = 1 - t;
  return it * it * p0 + 2 * it * t * p1 + t * t * p2;
}

/**
 * Samples the doorway inner profile from bottom-left (`-halfW, floorY`)
 * up along the straight jamb, across the arch crown, and down to bottom-right (`+halfW, floorY`).
 */
function sampleDoorwayProfile(
  cx: number,
  floorY: number,
  halfW: number,
  springY: number,
  apexY: number,
  curveType: InteriorArchCurveType,
  quadControlY: number,
  segments: number
): Pt2[] {
  const pts: Pt2[] = [];
  const rise = Math.max(0.05, apexY - springY);
  const halfSeg = Math.max(4, Math.floor(segments / 2));

  // Left jamb base -> spring
  pts.push({ x: cx - halfW, y: floorY });
  pts.push({ x: cx - halfW, y: springY });

  if (curveType === 'quad-arch') {
    for (let i = 1; i <= halfSeg; i += 1) {
      const t = i / halfSeg;
      pts.push({
        x: cx + quadBezier(-halfW, -halfW, 0, t),
        y: quadBezier(springY, quadControlY, apexY, t),
      });
    }
    for (let i = 1; i <= halfSeg; i += 1) {
      const t = i / halfSeg;
      pts.push({
        x: cx + quadBezier(0, halfW, halfW, t),
        y: quadBezier(apexY, quadControlY, springY, t),
      });
    }
  } else {
    const total = halfSeg * 2;
    for (let i = 1; i <= total; i += 1) {
      const a = Math.PI - (i / total) * Math.PI;
      pts.push({
        x: cx + Math.cos(a) * halfW,
        y: springY + Math.sin(a) * rise,
      });
    }
  }

  // Right jamb spring -> base
  pts.push({ x: cx + halfW, y: floorY });
  return pts;
}

/**
 * Computes outward unit normals in the XY plane for each point of an open polyline
 * progressing left-jamb-up -> arch-right -> right-jamb-down.
 */
function computeOutwardNormals(pts: readonly Pt2[]): Pt2[] {
  const normals: Pt2[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i += 1) {
    const prev = pts[Math.max(0, i - 1)]!;
    const next = pts[Math.min(n - 1, i + 1)]!;
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    // Left-hand normal of (+tx, +ty) going up->right->down points OUTWARD (-ty, +tx)
    normals.push({ x: -ty / len, y: tx / len });
  }
  return normals;
}

class IndexedGeoBuilder {
  private readonly pos: number[] = [];
  private readonly uv: number[] = [];
  private readonly idx: number[] = [];

  addQuad(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    dx: number, dy: number, dz: number,
    nx: number, ny: number, nz: number,
    u0 = 0, v0 = 0, u1 = 1, v1 = 1
  ): void {
    const base = this.pos.length / 3;
    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    const crx = aby * acz - abz * acy;
    const cry = abz * acx - abx * acz;
    const crz = abx * acy - aby * acx;
    const flip = crx * nx + cry * ny + crz * nz < 0;

    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);

    if (flip) {
      this.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    } else {
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  addBox(
    minX: number, maxX: number,
    minY: number, maxY: number,
    minZ: number, maxZ: number
  ): void {
    // Front (-Z)
    this.addQuad(minX, minY, minZ, maxX, minY, minZ, maxX, maxY, minZ, minX, maxY, minZ, 0, 0, -1);
    // Back (+Z)
    this.addQuad(maxX, minY, maxZ, minX, minY, maxZ, minX, maxY, maxZ, maxX, maxY, maxZ, 0, 0, 1);
    // Left (-X)
    this.addQuad(minX, minY, maxZ, minX, minY, minZ, minX, maxY, minZ, minX, maxY, maxZ, -1, 0, 0);
    // Right (+X)
    this.addQuad(maxX, minY, minZ, maxX, minY, maxZ, maxX, maxY, maxZ, maxX, maxY, minZ, 1, 0, 0);
    // Top (+Y)
    this.addQuad(minX, maxY, minZ, maxX, maxY, minZ, maxX, maxY, maxZ, minX, maxY, maxZ, 0, 1, 0);
    // Bottom (-Y)
    this.addQuad(minX, minY, maxZ, maxX, minY, maxZ, maxX, minY, minZ, minX, minY, minZ, 0, -1, 0);
  }

  build(three: ThreeNamespace): THREE.BufferGeometry {
    const geo = new three.BufferGeometry();
    geo.setAttribute('position', new three.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('uv', new three.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.idx);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
}

function appendArchBand(
  b: IndexedGeoBuilder,
  innerPts: readonly Pt2[],
  outerPts: readonly Pt2[],
  zMin: number,
  zMax: number,
  cx: number,
  springY: number
): void {
  const n = innerPts.length;
  for (let i = 0; i < n - 1; i += 1) {
    const i0 = innerPts[i]!;
    const i1 = innerPts[i + 1]!;
    const o0 = outerPts[i]!;
    const o1 = outerPts[i + 1]!;
    const v0 = i / (n - 1);
    const v1 = (i + 1) / (n - 1);

    // Front face (-Z)
    b.addQuad(i0.x, i0.y, zMin, o0.x, o0.y, zMin, o1.x, o1.y, zMin, i1.x, i1.y, zMin, 0, 0, -1, 0, v0, 1, v1);
    // Back face (+Z)
    b.addQuad(o0.x, o0.y, zMax, i0.x, i0.y, zMax, i1.x, i1.y, zMax, o1.x, o1.y, zMax, 0, 0, 1, 0, v0, 1, v1);

    // Inner intrados face (points toward doorway center!)
    const midIx = (i0.x + i1.x) * 0.5;
    const midIy = (i0.y + i1.y) * 0.5;
    const inNx = cx - midIx;
    const inNy = Math.min(0, springY - midIy);
    b.addQuad(i0.x, i0.y, zMin, i1.x, i1.y, zMin, i1.x, i1.y, zMax, i0.x, i0.y, zMax, inNx, inNy, 0, 0, v0, 1, v1);

    // Outer extrados face (points away from doorway center!)
    const midOx = (o0.x + o1.x) * 0.5;
    const midOy = (o0.y + o1.y) * 0.5;
    b.addQuad(o0.x, o0.y, zMax, o1.x, o1.y, zMax, o1.x, o1.y, zMin, o0.x, o0.y, zMin, midOx - cx, midOy - springY * 0.5, 0, 0, v0, 1, v1);
  }
  // End caps at jamb bases
  const sI = innerPts[0]!;
  const sO = outerPts[0]!;
  b.addQuad(sI.x, sI.y, zMin, sO.x, sO.y, zMin, sO.x, sO.y, zMax, sI.x, sI.y, zMax, 0, -1, 0);
  const eI = innerPts[n - 1]!;
  const eO = outerPts[n - 1]!;
  b.addQuad(eI.x, eI.y, zMax, eO.x, eO.y, zMax, eO.x, eO.y, zMin, eI.x, eI.y, zMin, 0, -1, 0);
}

/**
 * Lightweight reusable rounded-arch interior doorway surround (indexed geometry,
 * zero `transmission`, zero planar RT, single-sided outward-facing normals,
 * clean `dispose()`). Seals upper arch spandrels, frames openings with sculpted
 * architrave molding + inner soffit reveal, grounds doorways on a raised
 * threshold sill + plinth blocks + feathered contact-AO strip, and keeps back
 * doorway walls softly illuminated matching each room's palette.
 */
export function createInteriorArchedDoorwaySurround(
  three: ThreeNamespace,
  opts: InteriorDoorwaySurroundOptions
): InteriorDoorwaySurroundHandle {
  const cx = opts.doorCenterX ?? 0;
  const floorY = opts.floorY ?? 0;
  const halfW = opts.openingHalfW;
  const springY = opts.springY;
  const apexY = opts.apexY;
  const zFront = Math.min(opts.wallZFront, opts.wallZBack);
  const zBack = Math.max(opts.wallZFront, opts.wallZBack);
  const curveType = opts.curveType ?? 'ellipse';
  const quadControlY = opts.quadControlY ?? apexY - 0.06;
  const segments = opts.segments ?? 18;
  const casingWidth = opts.casingWidth ?? 0.14;
  const casingDepth = opts.casingDepth ?? 0.065;
  const revealThickness = opts.revealThickness ?? 0.032;

  const group = new three.Group();
  group.name = opts.name ?? 'interior-arched-doorway-surround';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  let usedContactAo = false;

  const fullProfile = sampleDoorwayProfile(
    cx,
    floorY,
    halfW,
    springY,
    apexY,
    curveType,
    quadControlY,
    segments
  );

  // Only the curved arch span (skip floor endpoints index 0 and last) for spandrel
  const archOnlyPts = fullProfile.slice(1, fullProfile.length - 1);

  // 1. Optional Solid Upper Arch Spandrel (seals rectangular cutout corners airtight!)
  let spandrelMesh: THREE.Mesh | null = null;
  if (typeof opts.spandrelTopY === 'number' && opts.spandrelTopY > apexY - 0.02) {
    const spandrelTopY = Math.max(opts.spandrelTopY, apexY + 0.02);
    const spandrelHalfW = opts.spandrelHalfW ?? halfW + 0.08;
    const sb = new IndexedGeoBuilder();

    const n = archOnlyPts.length;
    for (let i = 0; i < n - 1; i += 1) {
      const p0 = archOnlyPts[i]!;
      const p1 = archOnlyPts[i + 1]!;
      const u0 = (p0.x - (cx - halfW)) / (halfW * 2);
      const u1 = (p1.x - (cx - halfW)) / (halfW * 2);
      const v0 = (p0.y - springY) / Math.max(0.1, spandrelTopY - springY);
      const v1 = (p1.y - springY) / Math.max(0.1, spandrelTopY - springY);

      // Front face (-Z, facing into room)
      sb.addQuad(p0.x, p0.y, zFront, p1.x, p1.y, zFront, p1.x, spandrelTopY, zFront, p0.x, spandrelTopY, zFront, 0, 0, -1, u0, v0, u1, 1);
      // Back face (+Z, facing vestibule)
      sb.addQuad(p1.x, p1.y, zBack, p0.x, p0.y, zBack, p0.x, spandrelTopY, zBack, p1.x, spandrelTopY, zBack, 0, 0, 1, u1, v1, u0, 1);
      // Underside arch intrados soffit
      const midX = (p0.x + p1.x) * 0.5;
      sb.addQuad(p0.x, p0.y, zFront, p1.x, p1.y, zFront, p1.x, p1.y, zBack, p0.x, p0.y, zBack, cx - midX, -1, 0, u0, 0, u1, 1);
      // Top cap
      sb.addQuad(p0.x, spandrelTopY, zFront, p1.x, spandrelTopY, zFront, p1.x, spandrelTopY, zBack, p0.x, spandrelTopY, zBack, 0, 1, 0);
    }

    // Small overlapping side ears sealing into flanking vertical wall piers
    if (spandrelHalfW > halfW + 0.002) {
      sb.addBox(cx - spandrelHalfW, cx - halfW + 0.005, springY - 0.02, spandrelTopY, zFront, zBack);
      sb.addBox(cx + halfW - 0.005, cx + spandrelHalfW, springY - 0.02, spandrelTopY, zFront, zBack);
    }

    const spandrelGeo = sb.build(three);
    ownedGeos.push(spandrelGeo);

    const spandrelMat =
      opts.spandrelMaterial ??
      new three.MeshStandardMaterial({
        color: opts.wallColor ?? 0xe8dfd0,
        roughness: opts.wallRoughness ?? 0.86,
        metalness: opts.wallMetalness ?? 0.02,
        emissive: opts.wallEmissiveColor ?? opts.wallColor ?? 0x3b3328,
        emissiveIntensity: opts.wallEmissiveIntensity ?? 0.16,
      });
    if (!opts.spandrelMaterial) ownedMats.push(spandrelMat);

    spandrelMesh = new three.Mesh(spandrelGeo, spandrelMat);
    spandrelMesh.name = 'doorway-arch-spandrel';
    spandrelMesh.receiveShadow = true;
    group.add(spandrelMesh);
  }

  // 2. Sculpted Rounded-Arch Casing / Architrave Molding (+ optional stepped inner bead)
  const normals = computeOutwardNormals(fullProfile);
  const outerCasingPts = fullProfile.map((p, idx) => {
    const nm = normals[idx]!;
    // Keep straight jamb bases strictly horizontal at floorY
    if (idx === 0 || idx === fullProfile.length - 1) {
      return { x: p.x + (idx === 0 ? -casingWidth : casingWidth), y: floorY };
    }
    return { x: p.x + nm.x * casingWidth, y: p.y + nm.y * casingWidth };
  });

  const cb = new IndexedGeoBuilder();
  // Slight inset overlap (+0.012m into wall) eliminates any Z-gap from oblique angles
  appendArchBand(cb, fullProfile, outerCasingPts, zFront - casingDepth, zFront + 0.012, cx, springY);

  if (opts.includeInnerBead !== false) {
    const beadW = Math.min(0.036, casingWidth * 0.28);
    const beadD = casingDepth * 1.28;
    const beadOuterPts = fullProfile.map((p, idx) => {
      const nm = normals[idx]!;
      if (idx === 0 || idx === fullProfile.length - 1) {
        return { x: p.x + (idx === 0 ? -beadW : beadW), y: floorY };
      }
      return { x: p.x + nm.x * beadW, y: p.y + nm.y * beadW };
    });
    appendArchBand(cb, fullProfile, beadOuterPts, zFront - beadD, zFront + 0.008, cx, springY);
  }

  const casingGeo = cb.build(three);
  ownedGeos.push(casingGeo);

  const trimMat =
    opts.trimMaterial ??
    new three.MeshStandardMaterial({
      color: opts.trimColor ?? 0xd8b464,
      roughness: opts.trimRoughness ?? 0.38,
      metalness: opts.trimMetalness ?? 0.68,
      emissive: opts.trimEmissiveColor ?? opts.trimColor ?? 0x423318,
      emissiveIntensity: opts.trimEmissiveIntensity ?? 0.14,
    });
  if (!opts.trimMaterial) ownedMats.push(trimMat);

  const casingMesh = new three.Mesh(casingGeo, trimMat);
  casingMesh.name = 'doorway-arch-casing';
  group.add(casingMesh);

  // 3. Solid Inner Arch Soffit / Reveal Lining Wall Thickness (zero thin edges!)
  const revealInnerPts = fullProfile.map((p, idx) => {
    const nm = normals[idx]!;
    if (idx === 0 || idx === fullProfile.length - 1) {
      return { x: p.x + (idx === 0 ? revealThickness : -revealThickness), y: floorY };
    }
    return { x: p.x - nm.x * revealThickness, y: p.y - nm.y * revealThickness };
  });
  const rb = new IndexedGeoBuilder();
  appendArchBand(rb, revealInnerPts, fullProfile, zFront + 0.002, zBack + 0.004, cx, springY);
  const revealGeo = rb.build(three);
  ownedGeos.push(revealGeo);

  const revealMat =
    opts.revealMaterial ??
    new three.MeshStandardMaterial({
      color: opts.revealColor ?? opts.wallColor ?? 0xdfd4c0,
      roughness: opts.revealRoughness ?? 0.72,
      metalness: opts.revealMetalness ?? 0.08,
      emissive: opts.revealEmissiveColor ?? opts.revealColor ?? 0x3b3124,
      emissiveIntensity: opts.revealEmissiveIntensity ?? 0.18,
    });
  if (!opts.revealMaterial) ownedMats.push(revealMat);

  const revealMesh = new three.Mesh(revealGeo, revealMat);
  revealMesh.name = 'doorway-arch-reveal';
  revealMesh.receiveShadow = true;
  group.add(revealMesh);

  // 4. Grounded Raised Threshold Sill + Left/Right Architrave Plinth Blocks
  let sillMesh: THREE.Mesh | null = null;
  if (opts.includeThresholdSill !== false) {
    const sb = new IndexedGeoBuilder();
    const sillPad = casingWidth + 0.06;
    sb.addBox(
      cx - halfW - sillPad,
      cx + halfW + sillPad,
      floorY - 0.02,
      floorY + 0.022,
      zFront - casingDepth - 0.035,
      zBack + 0.055
    );
    // Grounded plinth blocks anchoring both architrave jambs solidly to floor sill
    const plinthH = 0.18;
    const plinthPad = 0.028;
    sb.addBox(
      cx - halfW - casingWidth - plinthPad,
      cx - halfW + revealThickness + 0.004,
      floorY,
      floorY + plinthH,
      zFront - casingDepth - 0.024,
      zFront + 0.015
    );
    sb.addBox(
      cx + halfW - revealThickness - 0.004,
      cx + halfW + casingWidth + plinthPad,
      floorY,
      floorY + plinthH,
      zFront - casingDepth - 0.024,
      zFront + 0.015
    );
    const sillGeo = sb.build(three);
    ownedGeos.push(sillGeo);

    const sillMat =
      opts.sillMaterial ??
      new three.MeshStandardMaterial({
        color: opts.sillColor ?? 0xd7cbb8,
        roughness: opts.sillRoughness ?? 0.34,
        metalness: opts.sillMetalness ?? 0.12,
        emissive: opts.sillEmissiveColor ?? opts.sillColor ?? 0x2c241b,
        emissiveIntensity: opts.sillEmissiveIntensity ?? 0.12,
      });
    if (!opts.sillMaterial) ownedMats.push(sillMat);

    sillMesh = new three.Mesh(sillGeo, sillMat);
    sillMesh.name = 'doorway-threshold-sill';
    sillMesh.receiveShadow = true;
    group.add(sillMesh);
  }

  // 5. Soft Feathered Contact-AO Strip directly underneath threshold
  if (opts.includeContactAo !== false) {
    const aoTex = acquireContactAoTexture(three);
    if (aoTex) {
      usedContactAo = true;
      const aoDepth = opts.contactAoDepth ?? 0.58;
      const aoGeo = new three.PlaneGeometry(halfW * 2 + casingWidth * 2 + 0.24, aoDepth);
      aoGeo.rotateX(-Math.PI * 0.5);
      ownedGeos.push(aoGeo);

      const aoMat = new three.MeshBasicMaterial({
        map: aoTex,
        transparent: true,
        opacity: opts.contactAoOpacity ?? 0.42,
        depthWrite: false,
      });
      ownedMats.push(aoMat);

      const aoMesh = new three.Mesh(aoGeo, aoMat);
      aoMesh.name = 'doorway-contact-ao';
      aoMesh.position.set(cx, floorY + 0.004, zFront - aoDepth * 0.24);
      group.add(aoMesh);
    }
  }

  return {
    group,
    spandrelMesh,
    casingMesh,
    revealMesh,
    sillMesh,
    dispose(): void {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      if (usedContactAo) {
        releaseContactAoTexture();
      }
    },
  };
}
