import {
  FRONT_FROG_BOULDERS,
  PATH_EDGE_FROG_WAYPOINTS,
  PLUNGE_POOL_WATER_Y,
  WATERFALL_BOULDER_SPECS,
  evaluateGardenPathCenterX,
  getGardenPathHalfWidth,
} from './garden-path-layout';

export type ButterflyVariant =
  | 'monarch-orange'
  | 'blue-morpho'
  | 'saffron-yellow'
  | 'rose-pink'
  | 'emerald-turquoise'
  | 'amethyst-violet'
  | 'crimson-ivory';

export interface ButterflyFlowerAnchor {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ButterflySplineSpec {
  readonly id: string;
  readonly wishId: string;
  readonly colorHex: string;
  readonly paletteIndex: number;
  readonly variant: ButterflyVariant;
  readonly scale: number;
  readonly flapHz: number;
  readonly flightSpeed: number;
  readonly dwellDurationSec: number;
  readonly phase: number;
  readonly anchors: readonly ButterflyFlowerAnchor[];
}

export type KoelSex = 'male' | 'female';

export interface KoelPerchSpec {
  readonly id: string;
  readonly sex: KoelSex;
  readonly branchPosition: readonly [number, number, number];
  readonly facingYawRad: number;
  readonly scale: number;
  readonly phase: number;
}

export interface KoelFlightSpec {
  readonly id: string;
  readonly sex: KoelSex;
  readonly scale: number;
  readonly flapHz: number;
  readonly speed: number;
  readonly phase: number;
  readonly controlPoints: readonly (readonly [number, number, number])[];
}

export interface PigeonSpec {
  readonly id: string;
  readonly mode: 'flying' | 'perched';
  readonly scale: number;
  readonly flapHz: number;
  readonly speed: number;
  readonly phase: number;
  readonly perchPosition?: readonly [number, number, number];
  readonly facingYawRad?: number;
  readonly controlPoints?: readonly (readonly [number, number, number])[];
}

export interface SwanSpec {
  readonly id: string;
  readonly mode: 'swimming' | 'flying';
  readonly scale: number;
  readonly flapHz: number;
  readonly speed: number;
  readonly phase: number;
  readonly controlPoints: readonly (readonly [number, number, number])[];
}

export type SongbirdSpecies =
  | 'house-sparrow'
  | 'golden-warbler'
  | 'sky-finch'
  | 'ruby-robin';

export interface SongbirdSpec {
  readonly id: string;
  readonly species: SongbirdSpecies;
  readonly mode: 'flying' | 'perched';
  readonly scale: number;
  readonly flapHz: number;
  readonly speed: number;
  readonly phase: number;
  readonly perchPosition?: readonly [number, number, number];
  readonly facingYawRad?: number;
  readonly controlPoints?: readonly (readonly [number, number, number])[];
}

export interface FrogSpec {
  readonly id: string;
  readonly habitat: 'waterfall' | 'pathway';
  readonly hueShift: number;
  readonly scale: number;
  readonly phase: number;
  readonly jumpPeriodSec: number;
  readonly waypoints: readonly (readonly [number, number, number])[];
}

function mulberry32(seedInit: number): () => number {
  let a = seedInit >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 24 Vivid Multi-Color Flower-Hopping Butterflies matching `public/data/garden-wildlife.json`.
 */
export function buildButterflyPathSpecs(): readonly ButterflySplineSpec[] {
  const rand = mulberry32(0x7c3e12a9);
  const variants: readonly ButterflyVariant[] = [
    'monarch-orange',
    'blue-morpho',
    'saffron-yellow',
    'rose-pink',
    'emerald-turquoise',
    'amethyst-violet',
    'crimson-ivory',
  ];

  // Exact 24 distinct color palettes matching `public/data/garden-wildlife.json` & `garden-wishes.json`
  const colorHexList: readonly string[] = [
    '#ff7315', '#1ca7ff', '#ffde24', '#ff4fa3', '#1ee0a8', '#a855ff',
    '#ff2e4c', '#ff9e2c', '#38e8ff', '#f472b6', '#a3e635', '#fbbf24',
    '#fb7185', '#818cf8', '#fff3d1', '#ff5f8d', '#00e5a3', '#ffe156',
    '#c084fc', '#ff6b35', '#56cfe1', '#f72585', '#80ffdb', '#ffd166',
  ];

  // 24 Sightline stations along straight corridor from doorway (`+1.65`) to waterfall rim (`-12.6`)
  const zones: readonly { readonly x: number; readonly y: number; readonly z: number; readonly spread: number }[] = [
    { x: -1.05, y: 0.86, z: 1.65, spread: 0.65 },
    { x: 1.05, y: 0.90, z: 1.35, spread: 0.68 },
    { x: -1.25, y: 0.80, z: 0.45, spread: 0.78 },
    { x: 1.18, y: 0.88, z: 0.05, spread: 0.78 },
    { x: -0.95, y: 0.96, z: -0.85, spread: 0.85 },
    { x: 1.32, y: 0.84, z: -1.45, spread: 0.85 },
    { x: -1.45, y: 0.92, z: -2.25, spread: 0.95 },
    { x: 0.95, y: 0.86, z: -2.95, spread: 0.95 },
    { x: -1.85, y: 1.02, z: -3.75, spread: 1.05 },
    { x: 1.68, y: 0.90, z: -4.45, spread: 1.05 },
    { x: -1.15, y: 0.94, z: -5.25, spread: 1.10 },
    { x: 1.85, y: 0.86, z: -5.95, spread: 1.05 },
    { x: -2.05, y: 1.04, z: -6.75, spread: 1.15 },
    { x: 1.35, y: 0.92, z: -7.45, spread: 1.10 },
    { x: -1.35, y: 0.88, z: -8.15, spread: 1.10 },
    { x: 2.05, y: 0.96, z: -8.85, spread: 1.15 },
    { x: -1.95, y: 0.92, z: -9.55, spread: 1.10 },
    { x: 1.25, y: 0.86, z: -10.25, spread: 1.05 },
    { x: -1.45, y: 0.98, z: -10.95, spread: 1.05 },
    { x: 1.55, y: 0.90, z: -11.55, spread: 1.00 },
    { x: -0.95, y: 0.92, z: -12.15, spread: 0.95 },
    { x: 0.98, y: 0.88, z: -12.45, spread: 0.92 },
    { x: -2.35, y: 1.18, z: -4.95, spread: 1.00 },
    { x: 2.35, y: 1.22, z: -6.55, spread: 1.00 },
  ];

  return zones.map((zone, idx) => {
    const anchors: ButterflyFlowerAnchor[] = [];
    for (let k = 0; k < 3; k += 1) {
      const ang = (k / 3) * Math.PI * 2 + idx * 0.7;
      const zCand = Math.max(-13.4, Math.min(1.82, zone.z + Math.sin(ang) * zone.spread * 0.75));
      const pcx = evaluateGardenPathCenterX(zCand);
      let xCand = zone.x + Math.cos(ang) * zone.spread;
      // Pull border anchors close to bright blooming flowerbed borders rather than buried behind trunks
      if (Math.abs(xCand - pcx) < 0.35 && k !== 1) {
        xCand = pcx + (xCand >= pcx ? 1 : -1) * (getGardenPathHalfWidth(zCand) + 0.38);
      }
      xCand = Math.max(-3.9, Math.min(3.9, xCand));
      const yCand = Math.max(0.56, Math.min(1.18, zone.y + (k === 1 ? 0.16 : -0.14) + (rand() - 0.5) * 0.16));
      anchors.push({
        x: Number(xCand.toFixed(3)),
        y: Number(yCand.toFixed(3)),
        z: Number(zCand.toFixed(3)),
      });
    }

    return {
      id: `butterfly-${String(idx + 1).padStart(2, '0')}`,
      wishId: `bf-${String(idx + 1).padStart(2, '0')}`,
      colorHex: colorHexList[idx % colorHexList.length]!,
      paletteIndex: idx,
      variant: variants[idx % variants.length]!,
      scale: Number((1.12 + (idx % 3) * 0.11).toFixed(2)),
      flapHz: 9.2 + rand() * 3.2,
      flightSpeed: 0.28 + rand() * 0.10,
      dwellDurationSec: 1.85 + rand() * 1.45,
      phase: rand() * 10,
      anchors,
    };
  });
}

/**
 * 3 Asian Koels (`کوئل` — strictly 2 perched + 1 flying cleanly through upper garden).
 */
export function buildAsianKoelSpecs(): {
  readonly perched: readonly KoelPerchSpec[];
  readonly flying: readonly KoelFlightSpec[];
} {
  const perched: readonly KoelPerchSpec[] = [
    {
      id: 'koel-perch-1',
      sex: 'male',
      branchPosition: [-2.85, 2.78, -4.65],
      facingYawRad: 0.62,
      scale: 1.0,
      phase: 0.2,
    },
    {
      id: 'koel-perch-2',
      sex: 'female',
      branchPosition: [3.22, 3.24, -8.45],
      facingYawRad: -0.78,
      scale: 0.96,
      phase: 2.1,
    },
  ];

  const flying: readonly KoelFlightSpec[] = [
    {
      id: 'koel-fly-1',
      sex: 'male',
      scale: 1.0,
      flapHz: 4.3,
      speed: 0.056,
      phase: 0.0,
      controlPoints: [
        [-3.4, 3.85, -2.5],
        [0.4, 4.35, -4.4],
        [3.6, 4.55, -7.8],
        [2.2, 4.2, -11.9],
        [-1.8, 4.5, -12.1],
        [-3.5, 4.05, -7.5],
      ],
    },
  ];

  return { perched, flying };
}

/**
 * 6 Garden Pigeons (`کبوتر` — 5 flying in loose conservatory canopy loop + 1 perched).
 */
export function buildPigeonSpecs(): readonly PigeonSpec[] {
  const flying: PigeonSpec[] = [];
  for (let i = 0; i < 5; i += 1) {
    const rShift = (i - 2) * 0.42;
    const hShift = ((i % 3) - 1) * 0.38;
    flying.push({
      id: `pigeon-fly-${i + 1}`,
      mode: 'flying',
      scale: 0.95 + (i % 2) * 0.08,
      flapHz: 5.4 + (i % 3) * 0.35,
      speed: 0.068 + (i % 2) * 0.009,
      phase: i * 0.19,
      controlPoints: [
        [-2.8 + rShift, 3.6 + hShift, -1.6],
        [1.9 + rShift, 4.1 + hShift, -3.4],
        [3.8 - rShift * 0.4, 4.5 + hShift, -8.2],
        [1.2 + rShift, 4.2 + hShift, -12.8],
        [-3.1 + rShift * 0.5, 4.4 + hShift, -11.5],
        [-3.6, 3.8 + hShift, -5.8],
      ],
    });
  }
  const perched: PigeonSpec = {
    id: 'pigeon-perch-1',
    mode: 'perched',
    scale: 1.0,
    flapHz: 0,
    speed: 0,
    phase: 1.1,
    perchPosition: [WATERFALL_BOULDER_SPECS[2]!.x, WATERFALL_BOULDER_SPECS[2]!.flatTopY + 0.04, WATERFALL_BOULDER_SPECS[2]!.z],
    facingYawRad: -0.65,
  };
  return [...flying, perched];
}

/**
 * 4 Graceful White Swans (`ہنس`) — ALL 4 clearly visible in the viewer-facing FRONT half of the
 * plunge pool right in front of the waterfall (`z = -13.52 .. -14.12`, zero rock/cascade clipping!).
 */
export function buildSwanSpecs(): readonly SwanSpec[] {
  const yWater = PLUNGE_POOL_WATER_Y + 0.015;
  const makeOval = (cx: number, cz: number, rx: number, rz: number, dir = 1, off = 0): [number, number, number][] => {
    const pts: [number, number, number][] = [];
    for (let k = 0; k < 8; k += 1) {
      const a = dir * (k / 8) * Math.PI * 2 + off;
      pts.push([
        Number((cx + Math.cos(a) * rx).toFixed(3)),
        yWater,
        Number((cz + Math.sin(a) * rz).toFixed(3)),
      ]);
    }
    return pts;
  };

  return [
    {
      id: 'swan-swim-1',
      mode: 'swimming',
      scale: 1.0,
      flapHz: 0,
      speed: 0.026,
      phase: 0.0,
      controlPoints: makeOval(-0.46, -13.74, 0.34, 0.20, 1, 0),
    },
    {
      id: 'swan-swim-2',
      mode: 'swimming',
      scale: 0.96,
      flapHz: 0,
      speed: 0.024,
      phase: 0.45,
      controlPoints: makeOval(0.46, -13.74, 0.34, 0.20, -1, 1.0),
    },
    {
      id: 'swan-swim-3',
      mode: 'swimming',
      scale: 0.94,
      flapHz: 0,
      speed: 0.022,
      phase: 0.22,
      controlPoints: makeOval(-1.18, -14.04, 0.26, 0.16, 1, 0.5),
    },
    {
      id: 'swan-swim-4',
      mode: 'swimming',
      scale: 0.92,
      flapHz: 0,
      speed: 0.021,
      phase: 0.68,
      controlPoints: makeOval(1.18, -14.04, 0.26, 0.16, -1, 2.0),
    },
  ];
}

/**
 * 10 Vibrant Songbirds / Sparrows (`چڑیا` — 8 actively swooping across garden air + 2 perched near arches).
 */
export function buildSongbirdSpecs(): readonly SongbirdSpec[] {
  const rand = mulberry32(0x284b91e3);
  const speciesOrder: readonly SongbirdSpecies[] = [
    'house-sparrow',
    'golden-warbler',
    'sky-finch',
    'ruby-robin',
  ];
  const specs: SongbirdSpec[] = [];

  for (let i = 0; i < 8; i += 1) {
    const pts: [number, number, number][] = [];
    const baseZ = -1.2 - i * 1.45;
    const alt = 1.95 + (i % 3) * 0.72;
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const px = Math.cos(a + i * 0.6) * (2.2 + (i % 2) * 1.15);
      const pz = Math.max(-13.2, Math.min(1.4, baseZ + Math.sin(a) * 2.2));
      const py = alt + Math.sin(a * 2 + i) * 0.45;
      pts.push([Number(px.toFixed(2)), Number(py.toFixed(2)), Number(pz.toFixed(2))]);
    }
    specs.push({
      id: `songbird-fly-${i + 1}`,
      species: speciesOrder[i % speciesOrder.length]!,
      mode: 'flying',
      scale: 0.92 + rand() * 0.18,
      flapHz: 8.6 + rand() * 2.4,
      speed: 0.088 + rand() * 0.035,
      phase: rand(),
      controlPoints: pts,
    });
  }

  specs.push(
    {
      id: 'songbird-perch-1',
      species: 'ruby-robin',
      mode: 'perched',
      scale: 1.0,
      flapHz: 0,
      speed: 0,
      phase: 0.4,
      perchPosition: [-2.44, 3.09, 1.25],
      facingYawRad: 0.9,
    },
    {
      id: 'songbird-perch-2',
      species: 'golden-warbler',
      mode: 'perched',
      scale: 0.98,
      flapHz: 0,
      speed: 0,
      phase: 2.3,
      perchPosition: [2.44, 3.09, 1.25],
      facingYawRad: -1.1,
    }
  );

  return specs;
}

/**
 * 7 Glossy Garden Frogs (`مینڈک`):
 * - 4 seated prominently atop `FRONT_FROG_BOULDERS` (`y = exact yTop`, zero floating/sinking!)
 * - 3 hopping playfully along `PATH_EDGE_FROG_WAYPOINTS` on the straight wet stone edges.
 */
export function buildFrogSpecs(): readonly FrogSpec[] {
  const fb0 = FRONT_FROG_BOULDERS[0]!;
  const fb1 = FRONT_FROG_BOULDERS[1]!;
  const fb2 = FRONT_FROG_BOULDERS[2]!;
  const fb3 = FRONT_FROG_BOULDERS[3]!;
  const pw = PATH_EDGE_FROG_WAYPOINTS;

  return [
    {
      id: 'frog-wf-1',
      habitat: 'waterfall',
      hueShift: 0.0,
      scale: 1.0,
      phase: 0.2,
      jumpPeriodSec: 3.4,
      waypoints: [
        [fb0.x + 0.06, fb0.yTop, fb0.z + 0.04],
        [fb0.x - 0.08, fb0.yTop, fb0.z - 0.04],
      ],
    },
    {
      id: 'frog-wf-2',
      habitat: 'waterfall',
      hueShift: 0.05,
      scale: 0.96,
      phase: 1.4,
      jumpPeriodSec: 2.9,
      waypoints: [
        [fb1.x, fb1.yTop, fb1.z + 0.02],
        [fb1.x + 0.08, fb1.yTop, fb1.z - 0.08],
      ],
    },
    {
      id: 'frog-wf-3',
      habitat: 'waterfall',
      hueShift: -0.04,
      scale: 1.04,
      phase: 2.7,
      jumpPeriodSec: 3.8,
      waypoints: [
        [fb2.x, fb2.yTop, fb2.z + 0.02],
        [fb2.x - 0.09, fb2.yTop, fb2.z - 0.08],
      ],
    },
    {
      id: 'frog-wf-4',
      habitat: 'waterfall',
      hueShift: 0.03,
      scale: 0.95,
      phase: 3.9,
      jumpPeriodSec: 3.1,
      waypoints: [
        [fb3.x - 0.06, fb3.yTop, fb3.z + 0.04],
        [fb3.x + 0.08, fb3.yTop, fb3.z - 0.04],
      ],
    },
    {
      id: 'frog-path-1',
      habitat: 'pathway',
      hueShift: 0.04,
      scale: 1.0,
      phase: 0.6,
      jumpPeriodSec: 2.6,
      waypoints: [
        [pw[0]!.x, pw[0]!.y, pw[0]!.z],
        [pw[1]!.x, pw[1]!.y, pw[1]!.z],
      ],
    },
    {
      id: 'frog-path-2',
      habitat: 'pathway',
      hueShift: -0.03,
      scale: 1.02,
      phase: 2.1,
      jumpPeriodSec: 3.0,
      waypoints: [
        [pw[2]!.x, pw[2]!.y, pw[2]!.z],
        [pw[3]!.x, pw[3]!.y, pw[3]!.z],
      ],
    },
    {
      id: 'frog-path-3',
      habitat: 'pathway',
      hueShift: 0.02,
      scale: 0.98,
      phase: 3.5,
      jumpPeriodSec: 2.8,
      waypoints: [
        [pw[4]!.x, pw[4]!.y, pw[4]!.z],
        [pw[5]!.x, pw[5]!.y, pw[5]!.z],
      ],
    },
  ];
}
