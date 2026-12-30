import type * as THREE from 'three';
import type { ThreeNamespace } from './room-types';
import {
  COURTYARD_CENTER_X,
  COURTYARD_CENTER_Z,
  evaluateGardenPathCenterX,
  evaluateGardenPathTangentAngle,
} from '@core/garden-path-layout';
import { mergeIndexedGeometries, mergeStaticGeometries, type MergeGeometryPart } from './geometry-merge';
import type { GulshanTextureBundle } from './gulshan-shaders';

export interface SanctuaryPropsHandle {
  readonly group: THREE.Group;
  readonly benchClearings: readonly (readonly [number, number, number])[];
  update(elapsedSec: number): void;
  dispose(): void;
}

function composeLocal(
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

function makeRng(seedStart: number): () => number {
  let s = seedStart >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Builds original, grounded romantic sanctuary architecture & props exclusively for
 * Rukhsar's redesigned Gulshan-e-Gulab:
 * - 3 graduated antique-brass rose arches framing the central sightline to the waterfall
 *   with hanging warm-amber glass lanterns & lush velvet-rose garlands
 * - 2 carved warm-marble & velvet-rose Mughal garden benches with bolster cushions
 * - 4 overflowing warm-marble lotus urns (2 framing the entrance, 2 framing the pool terrace)
 * - 10 grounded brass candle lantern clusters along the marble path curbs
 * - 7 gently bobbing floating lotus diyas glowing across the twilight plunge pool
 */
export function buildGulshanSanctuaryProps(
  three: ThreeNamespace,
  textures: GulshanTextureBundle,
  options: { readonly suiteOriginMat: THREE.Matrix4; readonly isMobile: boolean }
): SanctuaryPropsHandle {
  const group = new three.Group();
  group.name = 'gulshan-rukhsar-sanctuary-props';
  const rand = makeRng(0x9f21b4);
  const origin = options.suiteOriginMat;

  const brassParts: MergeGeometryPart[] = [];
  const marbleParts: MergeGeometryPart[] = [];
  const velvetParts: MergeGeometryPart[] = [];
  const flameParts: MergeGeometryPart[] = [];
  const glassLanternParts: MergeGeometryPart[] = [];
  const roseClusterCenters: Array<{ x: number; y: number; z: number; scale: number; hex: number }> = [];
  const foliageClusterCenters: Array<{ x: number; y: number; z: number; scale: number }> = [];
  const benchClearings: Array<readonly [number, number, number]> = [];
  const haloPositions: THREE.Vector3[] = [];
  const trackedGeos: THREE.BufferGeometry[] = [];
  const trackedMats: THREE.Material[] = [];

  // -------------------------------------------------------------------------
  // 1. Three Graduated Antique-Brass Rose Arches Aligned to S-Curve & Plaza Portals
  // -------------------------------------------------------------------------
  const archConfigs: readonly { x: number; z: number; rotY: number; halfSpan: number; springY: number; riseY: number }[] = [
    {
      x: evaluateGardenPathCenterX(-1.05),
      z: -1.05,
      rotY: evaluateGardenPathTangentAngle(-1.05),
      halfSpan: 1.48,
      springY: 2.38,
      riseY: 0.96,
    },
    {
      x: evaluateGardenPathCenterX(-3.92),
      z: -3.92,
      rotY: evaluateGardenPathTangentAngle(-3.92) * 0.65,
      halfSpan: 1.66,
      springY: 2.52,
      riseY: 1.06,
    },
    {
      x: evaluateGardenPathCenterX(-10.15),
      z: -10.15,
      rotY: evaluateGardenPathTangentAngle(-10.15) * 0.72,
      halfSpan: 1.68,
      springY: 2.58,
      riseY: 1.04,
    },
  ];

  const rosePalette = [0x9e1f3e, 0xd4617c, 0xf2b5bf, 0xf6e6d8, 0xb83354];

  for (const [archIdx, cfg] of archConfigs.entries()) {
    const aMat = origin.clone().multiply(composeLocal(three, cfg.x, 0, cfg.z, cfg.rotY));
    const legH = cfg.springY;
    for (const side of [-1, 1] as const) {
      // Grounded marble plinth footing (sits cleanly at y = 0)
      marbleParts.push({
        geometry: new three.BoxGeometry(0.28, 0.24, 0.28),
        matrix: aMat.clone().multiply(composeLocal(three, side * cfg.halfSpan, 0.12, 0)),
      });
      marbleParts.push({
        geometry: new three.BoxGeometry(0.22, 0.08, 0.22),
        matrix: aMat.clone().multiply(composeLocal(three, side * cfg.halfSpan, 0.28, 0)),
      });
      // Slender twin antique-brass trellis posts
      for (const zOff of [-0.075, 0.075] as const) {
        brassParts.push({
          geometry: new three.CylinderGeometry(0.022, 0.026, legH - 0.26, 8),
          matrix: aMat
            .clone()
            .multiply(composeLocal(three, side * cfg.halfSpan, 0.30 + (legH - 0.26) * 0.5, zOff)),
        });
      }
      // Trellis crossbars
      for (let r = 0; r < 5; r += 1) {
        const ry = 0.58 + r * 0.42;
        brassParts.push({
          geometry: new three.BoxGeometry(0.02, 0.016, 0.17),
          matrix: aMat.clone().multiply(composeLocal(three, side * cfg.halfSpan, ry, 0)),
        });
      }
    }

    const toLocalArch = (lx: number, ly: number, lz: number) =>
      new three.Vector3(lx, ly, lz).applyMatrix4(composeLocal(three, cfg.x, 0, cfg.z, cfg.rotY));

    // Twin arched brass crown ribs connected by lattice rungs
    const segs = 14;
    for (let s = 0; s < segs; s += 1) {
      const a0 = (s / segs) * Math.PI;
      const a1 = ((s + 1) / segs) * Math.PI;
      const x0 = Math.cos(a0) * cfg.halfSpan;
      const y0 = cfg.springY + Math.sin(a0) * cfg.riseY;
      const x1 = Math.cos(a1) * cfg.halfSpan;
      const y1 = cfg.springY + Math.sin(a1) * cfg.riseY;
      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;
      const len = Math.hypot(x1 - x0, y1 - y0) + 0.025;
      const ang = Math.atan2(y1 - y0, x1 - x0);

      for (const zOff of [-0.075, 0.075] as const) {
        brassParts.push({
          geometry: new three.BoxGeometry(len, 0.032, 0.03),
          matrix: aMat.clone().multiply(composeLocal(three, mx, my, zOff, 0, 0, ang)),
        });
      }
      if (s % 2 === 0) {
        brassParts.push({
          geometry: new three.BoxGeometry(0.02, 0.018, 0.17),
          matrix: aMat.clone().multiply(composeLocal(three, mx, my, 0, 0, 0, ang)),
        });
      }

      // Climbing velvet roses & dark-emerald foliage clustered organically along arch ribs
      const blossomCount = options.isMobile ? 2 : 3;
      for (let b = 0; b < blossomCount; b += 1) {
        const pt = toLocalArch(mx + (rand() - 0.5) * 0.18, my + (rand() - 0.5) * 0.16, (rand() - 0.5) * 0.24);
        roseClusterCenters.push({
          x: pt.x,
          y: pt.y,
          z: pt.z,
          scale: 0.72 + rand() * 0.56,
          hex: rosePalette[(s + b + archIdx) % rosePalette.length]!,
        });
      }
      const fPt = toLocalArch(mx + (rand() - 0.5) * 0.14, my + (rand() - 0.5) * 0.14, (rand() - 0.5) * 0.2);
      foliageClusterCenters.push({
        x: fPt.x,
        y: fPt.y,
        z: fPt.z,
        scale: 0.9 + rand() * 0.45,
      });
    }

    // Lush roses climbing vertically up lower trellis posts
    for (const side of [-1, 1] as const) {
      const steps = options.isMobile ? 7 : 10;
      for (let k = 0; k < steps; k += 1) {
        const py = 0.55 + (k / steps) * (cfg.springY - 0.55);
        const pt = toLocalArch(side * (cfg.halfSpan + (rand() - 0.5) * 0.18), py, (rand() - 0.5) * 0.24);
        roseClusterCenters.push({
          x: pt.x,
          y: pt.y,
          z: pt.z,
          scale: 0.66 + rand() * 0.48,
          hex: rosePalette[(k + archIdx * 2) % rosePalette.length]!,
        });
        if (k % 2 === 0) {
          const fp = toLocalArch(side * (cfg.halfSpan - 0.04), py + 0.05, (rand() - 0.5) * 0.18);
          foliageClusterCenters.push({
            x: fp.x,
            y: fp.y,
            z: fp.z,
            scale: 0.85 + rand() * 0.4,
          });
        }
      }
    }

    // Hanging antique-brass amber lanterns suspended symmetrically from each arch curve
    for (const hangAng of [0.36 * Math.PI, 0.5 * Math.PI, 0.64 * Math.PI]) {
      const hx = Math.cos(hangAng) * cfg.halfSpan * 0.92;
      const topY = cfg.springY + Math.sin(hangAng) * cfg.riseY;
      const dropLen = hangAng === 0.5 * Math.PI ? 0.34 : 0.44;
      const ly = topY - dropLen;

      brassParts.push(
        {
          geometry: new three.CylinderGeometry(0.004, 0.004, dropLen, 4),
          matrix: aMat.clone().multiply(composeLocal(three, hx, topY - dropLen * 0.5, 0)),
        },
        {
          geometry: new three.ConeGeometry(0.095, 0.072, 6),
          matrix: aMat.clone().multiply(composeLocal(three, hx, ly + 0.068, 0)),
        },
        {
          geometry: new three.CylinderGeometry(0.068, 0.055, 0.025, 6),
          matrix: aMat.clone().multiply(composeLocal(three, hx, ly - 0.068, 0)),
        }
      );
      glassLanternParts.push({
        geometry: new three.CylinderGeometry(0.056, 0.046, 0.115, 6),
        matrix: aMat.clone().multiply(composeLocal(three, hx, ly, 0)),
      });
      flameParts.push({
        geometry: new three.SphereGeometry(0.022, 6, 5),
        matrix: aMat.clone().multiply(composeLocal(three, hx, ly - 0.01, 0)),
      });
      haloPositions.push(new three.Vector3(hx, ly, 0).applyMatrix4(aMat));
    }
  }

  // -------------------------------------------------------------------------
  // 2. Two Asymmetric Courtyard Marble & Velvet-Rose Benches (30°-45° toward centerpiece)
  // -------------------------------------------------------------------------
  const benchSpecs: readonly { x: number; z: number; rotY: number }[] = [
    // West quiet corner (~36° inward angle toward focal rose centerpiece, safely inside curb!)
    {
      x: COURTYARD_CENTER_X - 2.02,
      z: COURTYARD_CENTER_Z + 1.24,
      rotY: Math.atan2(2.02, -1.24) + 0.08,
    },
    // East dusk alcove (~34° inward angle toward centerpiece & western blossom tiers)
    {
      x: COURTYARD_CENTER_X + 2.06,
      z: COURTYARD_CENTER_Z - 1.18,
      rotY: Math.atan2(-2.06, 1.18) - 0.06,
    },
  ];

  for (const bs of benchSpecs) {
    benchClearings.push([bs.x, bs.z, 0.92]);
    const bMat = origin.clone().multiply(composeLocal(three, bs.x, 0, bs.z, bs.rotY));

    // Warm marble base pedestal legs grounded at y = 0
    for (const sx of [-0.62, 0.62] as const) {
      marbleParts.push(
        { geometry: new three.BoxGeometry(0.18, 0.08, 0.56), matrix: bMat.clone().multiply(composeLocal(three, sx, 0.04, 0)) },
        { geometry: new three.BoxGeometry(0.14, 0.34, 0.46), matrix: bMat.clone().multiply(composeLocal(three, sx, 0.25, 0)) }
      );
      // Antique brass scrolled armrests
      brassParts.push(
        { geometry: new three.BoxGeometry(0.055, 0.20, 0.055), matrix: bMat.clone().multiply(composeLocal(three, sx * 1.12, 0.54, 0.16)) },
        { geometry: new three.BoxGeometry(0.055, 0.20, 0.055), matrix: bMat.clone().multiply(composeLocal(three, sx * 1.12, 0.54, -0.18)) },
        { geometry: new three.BoxGeometry(0.065, 0.036, 0.48), matrix: bMat.clone().multiply(composeLocal(three, sx * 1.12, 0.65, -0.01)) }
      );
    }
    // Carved marble seat slab
    marbleParts.push({
      geometry: new three.BoxGeometry(1.56, 0.075, 0.54),
      matrix: bMat.clone().multiply(composeLocal(three, 0, 0.435, 0)),
    });
    // Backrest brass filigree frame
    brassParts.push(
      { geometry: new three.BoxGeometry(1.48, 0.038, 0.038), matrix: bMat.clone().multiply(composeLocal(three, 0, 0.88, -0.22)) },
      { geometry: new three.BoxGeometry(1.48, 0.032, 0.032), matrix: bMat.clone().multiply(composeLocal(three, 0, 0.66, -0.22)) }
    );
    for (const bx of [-0.66, -0.33, 0, 0.33, 0.66] as const) {
      brassParts.push({
        geometry: new three.CylinderGeometry(0.014, 0.014, 0.44, 6),
        matrix: bMat.clone().multiply(composeLocal(three, bx, 0.66, -0.22)),
      });
    }
    // Plush velvet-rose seat cushion & two bolster pillows
    velvetParts.push({
      geometry: new three.BoxGeometry(1.36, 0.068, 0.44),
      matrix: bMat.clone().multiply(composeLocal(three, 0, 0.506, 0.01)),
    });
    for (const px of [-0.52, 0.52] as const) {
      velvetParts.push({
        geometry: new three.CylinderGeometry(0.078, 0.078, 0.36, 10),
        matrix: bMat.clone().multiply(composeLocal(three, px, 0.585, 0.0, 0, Math.PI * 0.5, 0)),
      });
      brassParts.push({
        geometry: new three.SphereGeometry(0.024, 6, 5),
        matrix: bMat.clone().multiply(composeLocal(three, px, 0.585, 0.19)),
      });
    }
  }

  // -------------------------------------------------------------------------
  // 3. Four Staggered Warm-Marble Lotus Urns (grounded y = 0, outside stone curb!)
  // -------------------------------------------------------------------------
  const urnPositions: readonly [number, number, number][] = [
    [-2.12, 0, 0.42],
    [1.24, 0, -0.78],
    [COURTYARD_CENTER_X - 2.75, 0, COURTYARD_CENTER_Z - 2.18],
    [COURTYARD_CENTER_X + 2.78, 0, COURTYARD_CENTER_Z + 2.12],
  ];

  for (const [ux, uy, uz] of urnPositions) {
    const uMat = origin.clone().multiply(composeLocal(three, ux, uy, uz));
    marbleParts.push(
      { geometry: new three.BoxGeometry(0.50, 0.10, 0.50), matrix: uMat.clone().multiply(composeLocal(three, 0, 0.05, 0)) },
      { geometry: new three.CylinderGeometry(0.16, 0.21, 0.36, 10), matrix: uMat.clone().multiply(composeLocal(three, 0, 0.28, 0)) },
      { geometry: new three.CylinderGeometry(0.29, 0.15, 0.32, 12), matrix: uMat.clone().multiply(composeLocal(three, 0, 0.62, 0)) },
      { geometry: new three.TorusGeometry(0.29, 0.032, 8, 16), matrix: uMat.clone().multiply(composeLocal(three, 0, 0.78, 0, 0, Math.PI * 0.5, 0)) }
    );
    brassParts.push({
      geometry: new three.TorusGeometry(0.19, 0.016, 6, 16),
      matrix: uMat.clone().multiply(composeLocal(three, 0, 0.46, 0, 0, Math.PI * 0.5, 0)),
    });

    // Overflowing bouquet of velvet roses & trailing leaves
    for (let r = 0; r < 11; r += 1) {
      const ang = (r / 11) * Math.PI * 2 + rand() * 0.4;
      const rad = r < 4 ? 0.06 + rand() * 0.08 : 0.16 + rand() * 0.14;
      const ry = 0.84 + (r < 4 ? 0.16 + rand() * 0.12 : rand() * 0.11);
      roseClusterCenters.push({
        x: ux + Math.cos(ang) * rad,
        y: ry,
        z: uz + Math.sin(ang) * rad,
        scale: 0.78 + rand() * 0.44,
        hex: rosePalette[r % rosePalette.length]!,
      });
    }
    for (let f = 0; f < 5; f += 1) {
      const ang = (f / 5) * Math.PI * 2;
      foliageClusterCenters.push({
        x: ux + Math.cos(ang) * 0.24,
        y: 0.80,
        z: uz + Math.sin(ang) * 0.24,
        scale: 1.05,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 4. Organic Uneven Brass Candle Lantern Clusters (Trios & Pairs — ZERO military rows!)
  // -------------------------------------------------------------------------
  const candleSpots: readonly { x: number; z: number; scale: number }[] = [
    // Trio A: Flanking Entrance Arch West (staggered heights & spacing)
    { x: evaluateGardenPathCenterX(-0.92) - 1.18, z: -0.92, scale: 1.18 },
    { x: evaluateGardenPathCenterX(-1.12) - 1.42, z: -1.12, scale: 0.88 },
    { x: evaluateGardenPathCenterX(-0.74) - 1.32, z: -0.74, scale: 0.72 },
    // Pair B: Flanking Entrance Arch East
    { x: evaluateGardenPathCenterX(-1.18) + 1.14, z: -1.18, scale: 1.06 },
    { x: evaluateGardenPathCenterX(-1.38) + 1.34, z: -1.38, scale: 0.78 },
    // Trio C: Mid S-Curve Outer Western Bend
    { x: evaluateGardenPathCenterX(-2.55) - 1.08, z: -2.55, scale: 1.12 },
    { x: evaluateGardenPathCenterX(-2.78) - 1.26, z: -2.78, scale: 0.82 },
    { x: evaluateGardenPathCenterX(-2.42) - 1.32, z: -2.42, scale: 0.68 },
    // Pair D: Intimate Glow Beside West Bench
    { x: COURTYARD_CENTER_X - 2.48, z: COURTYARD_CENTER_Z + 0.56, scale: 0.96 },
    { x: COURTYARD_CENTER_X - 2.26, z: COURTYARD_CENTER_Z + 0.34, scale: 0.72 },
    // Trio E: Eastern Courtyard Rim Near Lotus Urn
    { x: COURTYARD_CENTER_X + 2.52, z: COURTYARD_CENTER_Z + 1.42, scale: 1.22 },
    { x: COURTYARD_CENTER_X + 2.74, z: COURTYARD_CENTER_Z + 1.18, scale: 0.86 },
    { x: COURTYARD_CENTER_X + 2.42, z: COURTYARD_CENTER_Z + 1.10, scale: 0.70 },
    // Pair F: Poolside Viewing Edge
    { x: evaluateGardenPathCenterX(-11.25) - 1.42, z: -11.25, scale: 1.08 },
    { x: evaluateGardenPathCenterX(-11.58) + 1.36, z: -11.58, scale: 0.86 },
  ];
  for (const cs of candleSpots) {
    const sc = cs.scale;
    const cMat = origin.clone().multiply(composeLocal(three, cs.x, 0.04, cs.z, 0, 0, 0, sc, sc, sc));
    brassParts.push(
      { geometry: new three.CylinderGeometry(0.082, 0.095, 0.032, 6), matrix: cMat.clone().multiply(composeLocal(three, 0, 0.016, 0)) },
      { geometry: new three.ConeGeometry(0.088, 0.068, 6), matrix: cMat.clone().multiply(composeLocal(three, 0, 0.23, 0)) }
    );
    glassLanternParts.push({
      geometry: new three.CylinderGeometry(0.064, 0.064, 0.17, 6),
      matrix: cMat.clone().multiply(composeLocal(three, 0, 0.115, 0)),
    });
    flameParts.push({
      geometry: new three.SphereGeometry(0.022, 6, 5),
      matrix: cMat.clone().multiply(composeLocal(three, 0, 0.095, 0)),
    });
    haloPositions.push(new three.Vector3(cs.x, 0.18 * sc, cs.z).applyMatrix4(origin));
  }

  // -------------------------------------------------------------------------
  // 4B. Focal Centerpiece at the Heart of the Circular Plaza
  //     (Stepped warm-marble plinth + fluted brass rose bowl + warm candles + low petal ring!)
  // -------------------------------------------------------------------------
  const cpMat = origin.clone().multiply(composeLocal(three, COURTYARD_CENTER_X, 0.036, COURTYARD_CENTER_Z));
  marbleParts.push(
    { geometry: new three.CylinderGeometry(0.56, 0.62, 0.10, 12), matrix: cpMat.clone().multiply(composeLocal(three, 0, 0.05, 0)) },
    { geometry: new three.CylinderGeometry(0.42, 0.48, 0.10, 12), matrix: cpMat.clone().multiply(composeLocal(three, 0, 0.15, 0)) },
    { geometry: new three.CylinderGeometry(0.18, 0.26, 0.46, 12), matrix: cpMat.clone().multiply(composeLocal(three, 0, 0.43, 0)) },
    { geometry: new three.CylinderGeometry(0.48, 0.20, 0.24, 16), matrix: cpMat.clone().multiply(composeLocal(three, 0, 0.78, 0)) }
  );
  brassParts.push(
    { geometry: new three.TorusGeometry(0.48, 0.032, 8, 24), matrix: cpMat.clone().multiply(composeLocal(three, 0, 0.90, 0, 0, Math.PI * 0.5, 0)) },
    { geometry: new three.TorusGeometry(0.24, 0.022, 8, 18), matrix: cpMat.clone().multiply(composeLocal(three, 0, 0.66, 0, 0, Math.PI * 0.5, 0)) }
  );
  // Overflowing velvet-rose bouquet crowning the central sculpture
  for (let r = 0; r < 22; r += 1) {
    const ang = (r / 22) * Math.PI * 2 + rand() * 0.32;
    const rad = r < 7 ? 0.06 + rand() * 0.12 : r < 14 ? 0.22 + rand() * 0.14 : 0.34 + rand() * 0.14;
    const ry = r < 7 ? 1.08 + rand() * 0.12 : r < 14 ? 0.98 + rand() * 0.10 : 0.92 + rand() * 0.08;
    roseClusterCenters.push({
      x: COURTYARD_CENTER_X + Math.cos(ang) * rad,
      y: ry,
      z: COURTYARD_CENTER_Z + Math.sin(ang) * rad,
      scale: 0.85 + rand() * 0.46,
      hex: rosePalette[r % rosePalette.length]!,
    });
  }
  for (let f = 0; f < 8; f += 1) {
    const ang = (f / 8) * Math.PI * 2;
    foliageClusterCenters.push({
      x: COURTYARD_CENTER_X + Math.cos(ang) * 0.38,
      y: 0.90,
      z: COURTYARD_CENTER_Z + Math.sin(ang) * 0.38,
      scale: 1.05,
    });
  }
  // 4 delicate warm votive candles resting cleanly on the stepped plinth rim
  for (let v = 0; v < 4; v += 1) {
    const ang = (v / 4) * Math.PI * 2 + 0.45;
    const vx = Math.cos(ang) * 0.49;
    const vz = Math.sin(ang) * 0.49;
    glassLanternParts.push({
      geometry: new three.CylinderGeometry(0.036, 0.032, 0.085, 8),
      matrix: cpMat.clone().multiply(composeLocal(three, vx, 0.142, vz)),
    });
    flameParts.push({
      geometry: new three.SphereGeometry(0.017, 6, 5),
      matrix: cpMat.clone().multiply(composeLocal(three, vx, 0.19, vz)),
    });
    haloPositions.push(new three.Vector3(COURTYARD_CENTER_X + vx, 0.24, COURTYARD_CENTER_Z + vz).applyMatrix4(origin));
  }
  // Dedicated warm amber-rose uplight illuminating the central apology sculpture & brass compass
  const centerpieceLight = new three.PointLight(0xffbe7a, 18.5, 11.5, 2.0);
  centerpieceLight.position.set(COURTYARD_CENTER_X, 0.88, COURTYARD_CENTER_Z).applyMatrix4(origin);
  centerpieceLight.castShadow = false;
  group.add(centerpieceLight);

  // Intimate warm candlelight cluster right beside the West quiet seating corner
  const seatingLight = new three.PointLight(0xffa86a, 12.5, 8.8, 2.0);
  seatingLight.position
    .set(COURTYARD_CENTER_X - 2.35, 0.72, COURTYARD_CENTER_Z + 0.52)
    .applyMatrix4(origin);
  seatingLight.castShadow = false;
  group.add(seatingLight);

  // Delicate low ring of scattered rose petals cradling the central plinth (strictly y = 0.043m!)
  const ringPetalGeo = new three.PlaneGeometry(0.072, 0.056, 1, 1);
  ringPetalGeo.rotateX(-Math.PI * 0.5);
  const ringPetalMat = new three.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.34,
    emissive: 0x3a101d,
    emissiveIntensity: 0.34,
    side: three.DoubleSide,
  });
  const RING_PETAL_COUNT = options.isMobile ? 54 : 88;
  const ringPetalInst = new three.InstancedMesh(ringPetalGeo, ringPetalMat, RING_PETAL_COUNT);
  ringPetalInst.frustumCulled = false;
  const rpDummy = new three.Object3D();
  const rpCol = new three.Color();
  for (let i = 0; i < RING_PETAL_COUNT; i += 1) {
    const a = (i / RING_PETAL_COUNT) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const rad = 0.72 + rand() * 0.56;
    const wpPetal = new three.Vector3(
      COURTYARD_CENTER_X + Math.cos(a) * rad,
      0.043,
      COURTYARD_CENTER_Z + Math.sin(a) * rad
    ).applyMatrix4(origin);
    rpDummy.position.copy(wpPetal);
    rpDummy.rotation.set(0, rand() * Math.PI * 2, 0);
    rpDummy.scale.setScalar(0.8 + rand() * 0.65);
    rpDummy.updateMatrix();
    ringPetalInst.setMatrixAt(i, rpDummy.matrix);
    rpCol.setHex(rosePalette[i % rosePalette.length]!);
    ringPetalInst.setColorAt(i, rpCol);
  }
  ringPetalInst.instanceMatrix.needsUpdate = true;
  if (ringPetalInst.instanceColor) ringPetalInst.instanceColor.needsUpdate = true;
  group.add(ringPetalInst);
  trackedGeos.push(ringPetalGeo);
  trackedMats.push(ringPetalMat);

  // Merge all static architectural parts into minimal draw calls!
  const brassMat = new three.MeshStandardMaterial({
    color: 0xc99c52,
    roughness: 0.28,
    metalness: 0.84,
    envMapIntensity: 1.32,
    emissive: 0x2c1b09,
    emissiveIntensity: 0.14,
  });
  const marbleMat = new three.MeshStandardMaterial({
    color: 0xdccbb8,
    roughness: 0.34,
    metalness: 0.06,
    envMapIntensity: 1.05,
    emissive: 0x1e1316,
    emissiveIntensity: 0.14,
  });
  const velvetMat = new three.MeshStandardMaterial({
    color: 0x6b1d36,
    roughness: 0.88,
    metalness: 0.04,
    emissive: 0x210812,
    emissiveIntensity: 0.22,
  });
  const lanternGlassMat = new three.MeshStandardMaterial({
    color: 0xffd59c,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.56,
    emissive: 0xffa652,
    emissiveIntensity: 0.92,
  });
  const flameMat = new three.MeshBasicMaterial({ color: 0xfff0c4 });

  const brassGeo = mergeStaticGeometries(three, brassParts);
  const marbleGeo = mergeStaticGeometries(three, marbleParts);
  const velvetGeo = mergeStaticGeometries(three, velvetParts);
  const glassGeo = mergeStaticGeometries(three, glassLanternParts);
  const flameGeo = mergeStaticGeometries(three, flameParts);

  const brassMesh = new three.Mesh(brassGeo, brassMat);
  const marbleMesh = new three.Mesh(marbleGeo, marbleMat);
  marbleMesh.receiveShadow = true;
  marbleMesh.castShadow = !options.isMobile;
  const velvetMesh = new three.Mesh(velvetGeo, velvetMat);
  velvetMesh.receiveShadow = true;
  const glassMesh = new three.Mesh(glassGeo, lanternGlassMat);
  const flameMesh = new three.Mesh(flameGeo, flameMat);

  group.add(brassMesh, marbleMesh, velvetMesh, glassMesh, flameMesh);
  trackedGeos.push(brassGeo, marbleGeo, velvetGeo, glassGeo, flameGeo);
  trackedMats.push(brassMat, marbleMat, velvetMat, lanternGlassMat, flameMat);

  // Instanced velvet-rose blossoms draping the arches & overflowing the urns (1 draw call!)
  const roseParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i += 1) {
    const p = new three.PlaneGeometry(0.088, 0.092, 2, 2);
    p.translate(0, 0.025, 0.022);
    p.rotateX(0.45 + (i % 2) * 0.25);
    p.rotateY((i / 6) * Math.PI * 2);
    roseParts.push(p);
  }
  const roseGeo = mergeIndexedGeometries(
    three,
    roseParts.map((geometry) => ({ geometry }))
  );
  const roseMat = new three.MeshStandardMaterial({
    map: textures.petalAlbedo,
    normalMap: textures.petalNormal,
    normalScale: new three.Vector2(0.75, 0.75),
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.04,
    emissive: 0x3b1220,
    emissiveIntensity: 0.36,
    side: three.DoubleSide,
  });
  const roseInst = new three.InstancedMesh(roseGeo, roseMat, Math.max(1, roseClusterCenters.length));
  roseInst.frustumCulled = false;

  const foliageGeo = new three.DodecahedronGeometry(0.11, 0);
  foliageGeo.scale(1.25, 0.65, 1.15);
  const foliageMat = new three.MeshStandardMaterial({
    color: 0x1e3f2b,
    roughness: 0.72,
    metalness: 0.02,
    emissive: 0x0b1a12,
    emissiveIntensity: 0.22,
  });
  const foliageInst = new three.InstancedMesh(
    foliageGeo,
    foliageMat,
    Math.max(1, foliageClusterCenters.length)
  );
  foliageInst.frustumCulled = false;

  const dummy = new three.Object3D();
  const col = new three.Color();
  const wp = new three.Vector3();

  for (let i = 0; i < roseClusterCenters.length; i += 1) {
    const rc = roseClusterCenters[i]!;
    wp.set(rc.x, rc.y, rc.z).applyMatrix4(origin);
    dummy.position.copy(wp);
    dummy.rotation.set(rand() * 0.9, rand() * Math.PI * 2, rand() * 0.9);
    dummy.scale.setScalar(rc.scale);
    dummy.updateMatrix();
    roseInst.setMatrixAt(i, dummy.matrix);
    col.setHex(rc.hex);
    roseInst.setColorAt(i, col);
  }
  roseInst.instanceMatrix.needsUpdate = true;
  if (roseInst.instanceColor) roseInst.instanceColor.needsUpdate = true;

  for (let i = 0; i < foliageClusterCenters.length; i += 1) {
    const fc = foliageClusterCenters[i]!;
    wp.set(fc.x, fc.y, fc.z).applyMatrix4(origin);
    dummy.position.copy(wp);
    dummy.rotation.set(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6);
    dummy.scale.setScalar(fc.scale);
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i, dummy.matrix);
  }
  foliageInst.instanceMatrix.needsUpdate = true;

  group.add(foliageInst, roseInst);
  trackedGeos.push(roseGeo, foliageGeo);
  trackedMats.push(roseMat, foliageMat);

  // Soft warm amber bokeh glow sprites around every hanging & curb lantern (1 batched Points call!)
  const haloArr = new Float32Array(haloPositions.length * 3);
  for (let i = 0; i < haloPositions.length; i += 1) {
    const hp = haloPositions[i]!;
    haloArr[i * 3] = hp.x;
    haloArr[i * 3 + 1] = hp.y;
    haloArr[i * 3 + 2] = hp.z;
  }
  const haloGeo = new three.BufferGeometry();
  haloGeo.setAttribute('position', new three.BufferAttribute(haloArr, 3));
  const haloMat = new three.PointsMaterial({
    map: textures.mistSpriteTex,
    color: 0xffc67d,
    size: 0.72,
    transparent: true,
    opacity: 0.42,
    blending: three.AdditiveBlending,
    depthWrite: false,
  });
  const haloPoints = new three.Points(haloGeo, haloMat);
  haloPoints.frustumCulled = false;
  group.add(haloPoints);
  trackedGeos.push(haloGeo);
  trackedMats.push(haloMat);

  // -------------------------------------------------------------------------
  // 5. Seven Floating Warm-Amber Lotus Diyas on the Twilight Plunge Pool
  // -------------------------------------------------------------------------
  const diyaSpots: readonly [number, number][] = [
    [-1.78, -13.92],
    [-0.95, -14.12],
    [-0.22, -13.86],
    [0.52, -14.08],
    [1.32, -13.90],
    [1.86, -14.18],
    [-0.58, -14.34],
  ];
  const diyaPetalGeo = new three.ConeGeometry(0.11, 0.045, 7);
  diyaPetalGeo.rotateX(Math.PI);
  const diyaFlameGeo = new three.SphereGeometry(0.022, 6, 5);
  const diyaMat = new three.MeshStandardMaterial({
    color: 0xf4b6c2,
    roughness: 0.35,
    emissive: 0x8f384e,
    emissiveIntensity: 0.42,
  });
  const diyaFlameMat = new three.MeshBasicMaterial({ color: 0xffe49e });
  trackedGeos.push(diyaPetalGeo, diyaFlameGeo);
  trackedMats.push(diyaMat, diyaFlameMat);

  const diyaNodes: Array<{
    group: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
  }> = [];

  for (let i = 0; i < diyaSpots.length; i += 1) {
    const [dx, dz] = diyaSpots[i]!;
    const dg = new three.Group();
    const dish = new three.Mesh(diyaPetalGeo, diyaMat);
    dish.position.y = 0.012;
    const fl = new three.Mesh(diyaFlameGeo, diyaFlameMat);
    fl.position.y = 0.048;
    dg.add(dish, fl);
    const w = new three.Vector3(dx, -0.025, dz).applyMatrix4(origin);
    dg.position.copy(w);
    group.add(dg);
    diyaNodes.push({
      group: dg,
      baseX: w.x,
      baseY: w.y,
      baseZ: w.z,
      phase: i * 1.13,
    });
  }

  return {
    group,
    benchClearings,
    update(elapsedSec: number): void {
      // Gentle living candlelight shimmer on lanterns & diyas
      // Gentle out-of-phase candlelight flicker on lanterns, seating nook & central focal sculpture
      const flickerA =
        0.84 + Math.sin(elapsedSec * 5.9) * 0.075 + Math.sin(elapsedSec * 11.3 + 1.2) * 0.045;
      const flickerB =
        0.92 + Math.sin(elapsedSec * 4.7 + 2.1) * 0.055 + Math.sin(elapsedSec * 9.8) * 0.03;
      lanternGlassMat.emissiveIntensity = flickerA;
      haloMat.opacity = 0.36 + (flickerA - 0.84) * 0.85;
      centerpieceLight.intensity = 18.5 * (0.94 + (flickerA - 0.84) * 0.72);
      seatingLight.intensity = 12.5 * flickerB;

      for (const d of diyaNodes) {
        d.group.position.y = d.baseY + Math.sin(elapsedSec * 1.85 + d.phase) * 0.01;
        d.group.position.x = d.baseX + Math.cos(elapsedSec * 0.7 + d.phase) * 0.016;
        d.group.rotation.y = elapsedSec * 0.18 + d.phase;
      }
    },
    dispose(): void {
      for (const g of trackedGeos) g.dispose();
      for (const m of trackedMats) m.dispose();
      centerpieceLight.dispose();
      seatingLight.dispose();
    },
  };
}
