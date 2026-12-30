export interface GardenPuddleSpec {
  readonly id: string;
  readonly xLocal: number;
  readonly zLocal: number;
  readonly scaleX: number;
  readonly scaleZ: number;
  readonly rotY: number;
}

export interface FrontFrogBoulderSpec {
  readonly id: string;
  readonly x: number;
  readonly yTop: number;
  readonly z: number;
  readonly radiusX: number;
  readonly radiusY: number;
  readonly radiusZ: number;
}

export interface PathEdgeFrogWaypoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface WaterfallRimBoulderSpec {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radiusX: number;
  readonly radiusY: number;
  readonly radiusZ: number;
  readonly flatTopY: number;
  readonly frogPerch: boolean;
}

/**
 * Circular gathering plaza (courtyard) sitting at the heart of Gulshan-e-Mazirat.
 * Slightly offset from dead-center to break rigid left-right symmetry.
 */
export const COURTYARD_CENTER_X = 0.28;
export const COURTYARD_CENTER_Z = -6.85;
export const COURTYARD_RADIUS = 2.95;

/**
 * Graceful S-curve stone walkway centerline from entrance portico (`z = +2.48`)
 * sweeping west, then arching diagonally into the central circular courtyard (`z = -6.85`),
 * and gently meandering toward the plunge pool apron (`z = -12.35`).
 */
export function evaluateGardenPathCenterX(zLocal: number): number {
  if (zLocal >= 2.2) return 0.0;
  // Upper entrance S-curve: 0.0 at z=+2.2 -> sweeps west (-1.12 at z=-0.35) -> arcs east (+0.28 at z=-6.85)
  if (zLocal > -6.85) {
    const t = Math.max(0, Math.min(1, (2.2 - zLocal) / 9.05));
    const smoothEnd = t * t * (3 - 2 * t);
    const sWave = -Math.sin(t * Math.PI * 1.42) * 1.18 * Math.pow(1 - t * 0.42, 1.15);
    return sWave + COURTYARD_CENTER_X * smoothEnd;
  }
  // Exit crescent spur: glides softly from plaza (+0.28 at z=-6.85) to pool apron (0.0 at z=-12.35)
  const u = Math.max(0, Math.min(1, (-6.85 - zLocal) / 5.5));
  const ease = u * u * (3 - 2 * u);
  const drift = Math.sin(u * Math.PI) * -0.44;
  return COURTYARD_CENTER_X * (1 - ease) + drift;
}

/**
 * Approximate horizontal tangent angle (`rotY`) of the S-curve walkway at `zLocal`
 * so paving slabs, curbs, and rose arches align cleanly perpendicular to the path.
 */
export function evaluateGardenPathTangentAngle(zLocal: number): number {
  const eps = 0.08;
  const xPrev = evaluateGardenPathCenterX(zLocal + eps);
  const xNext = evaluateGardenPathCenterX(zLocal - eps);
  return Math.atan2(xNext - xPrev, -2 * eps);
}

/**
 * Variable walkway half-width: cozy curved garden path (`0.84m` half = `1.68m` wide)
 * flaring smoothly into the circular courtyard plaza and poolside viewing apron.
 */
export function getGardenPathHalfWidth(zLocal: number): number {
  const dz = zLocal - COURTYARD_CENTER_Z;
  if (Math.abs(dz) < COURTYARD_RADIUS + 0.15) {
    const chord = Math.sqrt(Math.max(0, COURTYARD_RADIUS * COURTYARD_RADIUS - dz * dz));
    return Math.max(0.84, chord);
  }
  if (zLocal < -10.2) {
    const t = Math.max(0, Math.min(1, (-10.2 - zLocal) / 2.15));
    return 0.88 + t * 1.18;
  }
  return 0.84;
}

export function getDistanceToCourtyard(xLocal: number, zLocal: number): number {
  return Math.hypot(xLocal - COURTYARD_CENTER_X, zLocal - COURTYARD_CENTER_Z);
}

/**
 * Unified footprint test used by terrain flattening, flower bed exclusion, and collision bounds.
 */
export function isPointOnGardenStone(xLocal: number, zLocal: number, padding = 0): boolean {
  if (getDistanceToCourtyard(xLocal, zLocal) <= COURTYARD_RADIUS + padding) {
    return true;
  }
  if (zLocal >= -12.6 - padding && zLocal <= 2.6 + padding) {
    const pcx = evaluateGardenPathCenterX(zLocal);
    const hw = getGardenPathHalfWidth(zLocal);
    if (Math.abs(xLocal - pcx) <= hw + padding) {
      return true;
    }
  }
  return false;
}

/**
 * Plunge-pool surface measurements so swimming swans, floating diyas & frogs align cleanly.
 */
export const PLUNGE_POOL_WATER_Y = -0.045;
export const PLUNGE_POOL_CENTER_Z = -14.85;
export const PLUNGE_POOL_SAFE_SWIM_HALF_X = 2.05;
export const PLUNGE_POOL_SAFE_SWIM_HALF_Z = 0.85;

/**
 * Shallow GLSL wet puddles placed organically along S-curve bends & inside courtyard stone rings.
 */
export const GULSHAN_PUDDLE_SPECS: readonly GardenPuddleSpec[] = [
  { id: 'puddle-0', xLocal: -0.45, zLocal: 1.05, scaleX: 0.78, scaleZ: 0.72, rotY: 0.34 },
  { id: 'puddle-1', xLocal: -0.96, zLocal: -1.45, scaleX: 0.88, scaleZ: 0.76, rotY: -0.28 },
  { id: 'puddle-2', xLocal: -0.78, zLocal: -5.45, scaleX: 0.96, scaleZ: 0.88, rotY: 0.42 },
  { id: 'puddle-3', xLocal: 1.48, zLocal: -7.95, scaleX: 0.92, scaleZ: 0.86, rotY: -0.52 },
  { id: 'puddle-4', xLocal: -0.18, zLocal: -11.35, scaleX: 1.28, scaleZ: 0.98, rotY: 0.16 },
];

export function findContainingGardenPuddle(
  xLocal: number,
  zLocal: number
): GardenPuddleSpec | null {
  for (const p of GULSHAN_PUDDLE_SPECS) {
    const rx = 0.48 * p.scaleX;
    const rz = 0.42 * p.scaleZ;
    const dx = (xLocal - p.xLocal) / rx;
    const dz = (zLocal - p.zLocal) / rz;
    if (dx * dx + dz * dz <= 1.0) {
      return p;
    }
  }
  return null;
}

export function isPointInPuddle(xLocal: number, zLocal: number): boolean {
  return findContainingGardenPuddle(xLocal, zLocal) !== null;
}

/**
 * 4 Flat-topped wet mossy foreground boulders asymmetrically framing the pool edge.
 */
export const FRONT_FROG_BOULDERS: readonly FrontFrogBoulderSpec[] = [
  { id: 'front-frog-boulder-1', x: -1.68, yTop: 0.36, z: -12.74, radiusX: 0.44, radiusY: 0.26, radiusZ: 0.38 },
  { id: 'front-frog-boulder-2', x: -0.68, yTop: 0.28, z: -13.22, radiusX: 0.38, radiusY: 0.22, radiusZ: 0.34 },
  { id: 'front-frog-boulder-3', x: 0.92, yTop: 0.31, z: -13.10, radiusX: 0.40, radiusY: 0.23, radiusZ: 0.35 },
  { id: 'front-frog-boulder-4', x: 1.74, yTop: 0.39, z: -12.66, radiusX: 0.46, radiusY: 0.27, radiusZ: 0.38 },
];

/**
 * Staggered stone-edge waypoints following the S-curve and circular courtyard rim for frogs.
 */
export const PATH_EDGE_FROG_WAYPOINTS: readonly PathEdgeFrogWaypoint[] = [
  { id: 'path-frog-w1', x: -1.48, y: 0.044, z: -0.75 },
  { id: 'path-frog-w2', x: -1.24, y: 0.044, z: -1.85 },
  { id: 'path-frog-e1', x: 2.38, y: 0.044, z: -5.35 },
  { id: 'path-frog-e2', x: 2.68, y: 0.044, z: -6.45 },
  { id: 'path-frog-w3', x: -1.92, y: 0.044, z: -8.65 },
  { id: 'path-frog-w4', x: -0.94, y: 0.044, z: -10.55 },
];

export const WATERFALL_BOULDER_SPECS: readonly WaterfallRimBoulderSpec[] = [
  { id: 'wf-rim-l1', x: -2.45, y: 0.26, z: -14.1, radiusX: 0.56, radiusY: 0.26, radiusZ: 0.48, flatTopY: 0.44, frogPerch: true },
  { id: 'wf-rim-l2', x: -1.62, y: 0.16, z: -14.65, radiusX: 0.42, radiusY: 0.18, radiusZ: 0.38, flatTopY: 0.28, frogPerch: false },
  { id: 'wf-rim-r1', x: 2.52, y: 0.28, z: -14.08, radiusX: 0.58, radiusY: 0.28, radiusZ: 0.50, flatTopY: 0.46, frogPerch: true },
  { id: 'wf-rim-r2', x: 1.66, y: 0.18, z: -14.62, radiusX: 0.44, radiusY: 0.19, radiusZ: 0.40, flatTopY: 0.30, frogPerch: false },
];
