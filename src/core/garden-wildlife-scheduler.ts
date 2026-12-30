/**
 * Pure TypeScript config sanitizer + Rest-Fly-Rest non-repeating perch scheduler
 * for Gulshan-e-Gulab (`public/data/garden-wildlife.json`).
 * ZERO `three`, `react`, or `DOM` imports allowed.
 */

export type DurationRangeSec = readonly [number, number];

export interface ButterfliesWildlifeConfig {
  readonly count: number;
  readonly scaleMultiplier: number;
  readonly minAltitude: number;
  readonly maxAltitude: number;
  readonly restDurationSec: DurationRangeSec;
  readonly flightDurationSec: DurationRangeSec;
  readonly hitRadius: number;
  readonly colors: readonly string[];
}

export interface PigeonsWildlifeConfig {
  readonly count: number;
  readonly colorHex: string;
  readonly accentColorHex: string;
  readonly scaleMultiplier: number;
  readonly minFlightAltitude: number;
  readonly maxFlightAltitude: number;
  readonly restDurationSec: DurationRangeSec;
  readonly flightDurationSec: DurationRangeSec;
  readonly hitRadius: number;
  readonly showText: boolean;
}

export interface SparrowsWildlifeConfig {
  readonly count: number;
  readonly scaleMultiplier: number;
  readonly minFlightAltitude: number;
  readonly maxFlightAltitude: number;
  readonly restDurationSec: DurationRangeSec;
  readonly flightDurationSec: DurationRangeSec;
  readonly hitRadius: number;
  readonly showText: boolean;
  readonly palette: readonly string[];
}

export interface KoelsWildlifeConfig {
  readonly count: number;
  readonly scaleMultiplier: number;
  readonly minFlightAltitude: number;
  readonly maxFlightAltitude: number;
  readonly restDurationSec: DurationRangeSec;
  readonly flightDurationSec: DurationRangeSec;
  readonly hitRadius: number;
  readonly showText: boolean;
}

export interface ParakeetsWildlifeConfig {
  readonly count: number;
  readonly colorHex: string;
  readonly beakColorHex: string;
  readonly scaleMultiplier: number;
  readonly minFlightAltitude: number;
  readonly maxFlightAltitude: number;
  readonly restDurationSec: DurationRangeSec;
  readonly flightDurationSec: DurationRangeSec;
  readonly hitRadius: number;
  readonly showText: boolean;
}

export interface BulbulsWildlifeConfig {
  readonly count: number;
  readonly colorHex: string;
  readonly ventColorHex: string;
  readonly scaleMultiplier: number;
  readonly minFlightAltitude: number;
  readonly maxFlightAltitude: number;
  readonly restDurationSec: DurationRangeSec;
  readonly flightDurationSec: DurationRangeSec;
  readonly hitRadius: number;
  readonly showText: boolean;
}

export interface SunbirdsWildlifeConfig {
  readonly count: number;
  readonly colorHex: string;
  readonly chestColorHex: string;
  readonly scaleMultiplier: number;
  readonly minFlightAltitude: number;
  readonly maxFlightAltitude: number;
  readonly restDurationSec: DurationRangeSec;
  readonly flightDurationSec: DurationRangeSec;
  readonly hitRadius: number;
  readonly showText: boolean;
}

export interface SwansWildlifeConfig {
  readonly count: number;
  readonly placement: 'front_of_waterfall';
  readonly scaleMultiplier: number;
  readonly hitRadius: number;
  readonly showText: boolean;
}

export interface FrogsWildlifeConfig {
  readonly count: number;
  readonly frontWaterfallCount: number;
  readonly pathwayCount: number;
  readonly scaleMultiplier: number;
  readonly hopIntervalSec: DurationRangeSec;
  readonly hitRadius: number;
  readonly showText: boolean;
}

export interface GardenWildlifeManifest {
  readonly schemaVersion: number;
  readonly butterflies: ButterfliesWildlifeConfig;
  readonly pigeons: PigeonsWildlifeConfig;
  readonly sparrows: SparrowsWildlifeConfig;
  readonly koels: KoelsWildlifeConfig;
  readonly parakeets: ParakeetsWildlifeConfig;
  readonly bulbuls: BulbulsWildlifeConfig;
  readonly sunbirds: SunbirdsWildlifeConfig;
  readonly swans: SwansWildlifeConfig;
  readonly frogs: FrogsWildlifeConfig;
}

export const DEFAULT_GARDEN_WILDLIFE_MANIFEST: GardenWildlifeManifest = {
  schemaVersion: 1,
  butterflies: {
    count: 24,
    scaleMultiplier: 1.55,
    minAltitude: 0.48,
    maxAltitude: 1.95,
    restDurationSec: [1.8, 3.8],
    flightDurationSec: [2.4, 4.8],
    hitRadius: 0.30,
    colors: [
      '#ff7315', '#1ca7ff', '#ffde24', '#ff4fa3', '#1ee0a8', '#a855ff',
      '#ff2e4c', '#ff9e2c', '#38e8ff', '#f472b6', '#a3e635', '#fbbf24',
      '#fb7185', '#818cf8', '#fff3d1', '#ff5f8d', '#00e5a3', '#ffe156',
      '#c084fc', '#ff6b35', '#56cfe1', '#f72585', '#80ffdb', '#ffd166',
    ],
  },
  pigeons: {
    count: 8,
    colorHex: '#f7f7f5',
    accentColorHex: '#e6e2dc',
    scaleMultiplier: 1.15,
    minFlightAltitude: 1.45,
    maxFlightAltitude: 2.95,
    restDurationSec: [3.5, 7.5],
    flightDurationSec: [2.2, 4.2],
    hitRadius: 0.36,
    showText: true,
  },
  sparrows: {
    count: 18,
    scaleMultiplier: 1.15,
    minFlightAltitude: 1.25,
    maxFlightAltitude: 2.75,
    restDurationSec: [2.8, 6.5],
    flightDurationSec: [1.6, 3.2],
    hitRadius: 0.32,
    showText: false,
    palette: ['#a46c43', '#ffd23f', '#4ea8ff', '#ff5d73', '#c88a55'],
  },
  koels: {
    count: 3,
    scaleMultiplier: 1.15,
    minFlightAltitude: 1.65,
    maxFlightAltitude: 2.85,
    restDurationSec: [4.5, 9.0],
    flightDurationSec: [2.5, 4.5],
    hitRadius: 0.36,
    showText: true,
  },
  parakeets: {
    count: 4,
    colorHex: '#28c74f',
    beakColorHex: '#e63946',
    scaleMultiplier: 1.12,
    minFlightAltitude: 1.45,
    maxFlightAltitude: 2.75,
    restDurationSec: [3.2, 6.8],
    flightDurationSec: [2.0, 3.8],
    hitRadius: 0.34,
    showText: true,
  },
  bulbuls: {
    count: 4,
    colorHex: '#4d382d',
    ventColorHex: '#e62e3d',
    scaleMultiplier: 1.12,
    minFlightAltitude: 1.35,
    maxFlightAltitude: 2.65,
    restDurationSec: [3.0, 6.0],
    flightDurationSec: [1.8, 3.5],
    hitRadius: 0.32,
    showText: false,
  },
  sunbirds: {
    count: 4,
    colorHex: '#12b886',
    chestColorHex: '#ffd43b',
    scaleMultiplier: 1.22,
    minFlightAltitude: 0.95,
    maxFlightAltitude: 2.15,
    restDurationSec: [2.2, 4.5],
    flightDurationSec: [1.8, 3.4],
    hitRadius: 0.30,
    showText: false,
  },
  swans: {
    count: 4,
    placement: 'front_of_waterfall',
    scaleMultiplier: 1.12,
    hitRadius: 0.48,
    showText: false,
  },
  frogs: {
    count: 7,
    frontWaterfallCount: 4,
    pathwayCount: 3,
    scaleMultiplier: 1.48,
    hopIntervalSec: [1.8, 4.2],
    hitRadius: 0.28,
    showText: true,
  },
};

function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function sanitizeInt(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.round(clampNum(raw, min, max));
}

function sanitizeFloat(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return clampNum(raw, min, max);
}

function sanitizeHex(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function sanitizeHexList(raw: unknown, fallback: readonly string[]): readonly string[] {
  if (!Array.isArray(raw) || raw.length === 0) return fallback;
  const out = raw
    .filter((v): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim()))
    .map((v) => v.trim());
  return out.length > 0 ? out : fallback;
}

function sanitizeRange(
  raw: unknown,
  fallback: DurationRangeSec,
  minAllowed: number,
  maxAllowed: number
): DurationRangeSec {
  if (!Array.isArray(raw) || raw.length < 2) return fallback;
  const lo = sanitizeFloat(raw[0], fallback[0], minAllowed, maxAllowed);
  const hi = sanitizeFloat(raw[1], fallback[1], lo, maxAllowed);
  return [lo, hi];
}

function objOf(rec: Record<string, unknown>, key: string): Record<string, unknown> {
  const val = rec[key];
  return val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
}

export function normalizeGardenWildlifeManifest(raw: unknown): GardenWildlifeManifest {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_GARDEN_WILDLIFE_MANIFEST;
  }
  const rec = raw as Record<string, unknown>;
  const d = DEFAULT_GARDEN_WILDLIFE_MANIFEST;

  const bf = objOf(rec, 'butterflies');
  const pg = objOf(rec, 'pigeons');
  const sp = objOf(rec, 'sparrows');
  const kl = objOf(rec, 'koels');
  const pk = objOf(rec, 'parakeets');
  const bb = objOf(rec, 'bulbuls');
  const sb = objOf(rec, 'sunbirds');
  const sw = objOf(rec, 'swans');
  const fr = objOf(rec, 'frogs');

  const bfMinAlt = sanitizeFloat(bf.minAltitude, d.butterflies.minAltitude, 0.25, 3.0);
  const pgMinAlt = sanitizeFloat(pg.minFlightAltitude, d.pigeons.minFlightAltitude, 0.8, 4.5);
  const spMinAlt = sanitizeFloat(sp.minFlightAltitude, d.sparrows.minFlightAltitude, 0.8, 4.5);
  const klMinAlt = sanitizeFloat(kl.minFlightAltitude, d.koels.minFlightAltitude, 0.9, 4.5);
  const pkMinAlt = sanitizeFloat(pk.minFlightAltitude, d.parakeets.minFlightAltitude, 0.9, 4.5);
  const bbMinAlt = sanitizeFloat(bb.minFlightAltitude, d.bulbuls.minFlightAltitude, 0.8, 4.5);
  const sbMinAlt = sanitizeFloat(sb.minFlightAltitude, d.sunbirds.minFlightAltitude, 0.5, 4.0);

  const frogCount = sanitizeInt(fr.count, d.frogs.count, 0, 20);
  const frontWfCount = sanitizeInt(
    fr.frontWaterfallCount,
    Math.min(frogCount, d.frogs.frontWaterfallCount),
    0,
    frogCount
  );
  const pathwayCount = sanitizeInt(
    fr.pathwayCount,
    Math.max(0, frogCount - frontWfCount),
    0,
    Math.max(0, frogCount - frontWfCount)
  );

  return {
    schemaVersion: sanitizeInt(rec.schemaVersion, 1, 1, 99),
    butterflies: {
      count: sanitizeInt(bf.count, d.butterflies.count, 0, 60),
      scaleMultiplier: sanitizeFloat(bf.scaleMultiplier, d.butterflies.scaleMultiplier, 0.4, 3.5),
      minAltitude: bfMinAlt,
      maxAltitude: sanitizeFloat(bf.maxAltitude, d.butterflies.maxAltitude, bfMinAlt + 0.1, 4.5),
      restDurationSec: sanitizeRange(bf.restDurationSec, d.butterflies.restDurationSec, 0.5, 20),
      flightDurationSec: sanitizeRange(bf.flightDurationSec, d.butterflies.flightDurationSec, 0.8, 20),
      hitRadius: sanitizeFloat(bf.hitRadius, d.butterflies.hitRadius, 0.12, 1.0),
      colors: sanitizeHexList(bf.colors, d.butterflies.colors),
    },
    pigeons: {
      count: sanitizeInt(pg.count, d.pigeons.count, 0, 24),
      colorHex: sanitizeHex(pg.colorHex, d.pigeons.colorHex),
      accentColorHex: sanitizeHex(pg.accentColorHex, d.pigeons.accentColorHex),
      scaleMultiplier: sanitizeFloat(pg.scaleMultiplier, d.pigeons.scaleMultiplier, 0.5, 3.0),
      minFlightAltitude: pgMinAlt,
      maxFlightAltitude: sanitizeFloat(pg.maxFlightAltitude, d.pigeons.maxFlightAltitude, pgMinAlt + 0.2, 5.5),
      restDurationSec: sanitizeRange(pg.restDurationSec, d.pigeons.restDurationSec, 0.8, 25),
      flightDurationSec: sanitizeRange(pg.flightDurationSec, d.pigeons.flightDurationSec, 0.8, 20),
      hitRadius: sanitizeFloat(pg.hitRadius, d.pigeons.hitRadius, 0.15, 1.2),
      showText: typeof pg.showText === 'boolean' ? pg.showText : d.pigeons.showText,
    },
    sparrows: {
      count: sanitizeInt(sp.count, d.sparrows.count, 0, 40),
      scaleMultiplier: sanitizeFloat(sp.scaleMultiplier, d.sparrows.scaleMultiplier, 0.5, 3.0),
      minFlightAltitude: spMinAlt,
      maxFlightAltitude: sanitizeFloat(sp.maxFlightAltitude, d.sparrows.maxFlightAltitude, spMinAlt + 0.2, 5.0),
      restDurationSec: sanitizeRange(sp.restDurationSec, d.sparrows.restDurationSec, 0.8, 25),
      flightDurationSec: sanitizeRange(sp.flightDurationSec, d.sparrows.flightDurationSec, 0.6, 18),
      hitRadius: sanitizeFloat(sp.hitRadius, d.sparrows.hitRadius, 0.12, 1.0),
      showText: typeof sp.showText === 'boolean' ? sp.showText : d.sparrows.showText,
      palette: sanitizeHexList(sp.palette, d.sparrows.palette),
    },
    koels: {
      count: sanitizeInt(kl.count, d.koels.count, 0, 12),
      scaleMultiplier: sanitizeFloat(kl.scaleMultiplier, d.koels.scaleMultiplier, 0.5, 3.0),
      minFlightAltitude: klMinAlt,
      maxFlightAltitude: sanitizeFloat(kl.maxFlightAltitude, d.koels.maxFlightAltitude, klMinAlt + 0.2, 5.5),
      restDurationSec: sanitizeRange(kl.restDurationSec, d.koels.restDurationSec, 1.0, 30),
      flightDurationSec: sanitizeRange(kl.flightDurationSec, d.koels.flightDurationSec, 0.8, 20),
      hitRadius: sanitizeFloat(kl.hitRadius, d.koels.hitRadius, 0.15, 1.2),
      showText: typeof kl.showText === 'boolean' ? kl.showText : d.koels.showText,
    },
    parakeets: {
      count: sanitizeInt(pk.count, d.parakeets.count, 0, 16),
      colorHex: sanitizeHex(pk.colorHex, d.parakeets.colorHex),
      beakColorHex: sanitizeHex(pk.beakColorHex, d.parakeets.beakColorHex),
      scaleMultiplier: sanitizeFloat(pk.scaleMultiplier, d.parakeets.scaleMultiplier, 0.5, 3.0),
      minFlightAltitude: pkMinAlt,
      maxFlightAltitude: sanitizeFloat(pk.maxFlightAltitude, d.parakeets.maxFlightAltitude, pkMinAlt + 0.2, 5.5),
      restDurationSec: sanitizeRange(pk.restDurationSec, d.parakeets.restDurationSec, 0.8, 25),
      flightDurationSec: sanitizeRange(pk.flightDurationSec, d.parakeets.flightDurationSec, 0.8, 20),
      hitRadius: sanitizeFloat(pk.hitRadius, d.parakeets.hitRadius, 0.15, 1.2),
      showText: typeof pk.showText === 'boolean' ? pk.showText : d.parakeets.showText,
    },
    bulbuls: {
      count: sanitizeInt(bb.count, d.bulbuls.count, 0, 16),
      colorHex: sanitizeHex(bb.colorHex, d.bulbuls.colorHex),
      ventColorHex: sanitizeHex(bb.ventColorHex, d.bulbuls.ventColorHex),
      scaleMultiplier: sanitizeFloat(bb.scaleMultiplier, d.bulbuls.scaleMultiplier, 0.5, 3.0),
      minFlightAltitude: bbMinAlt,
      maxFlightAltitude: sanitizeFloat(bb.maxFlightAltitude, d.bulbuls.maxFlightAltitude, bbMinAlt + 0.2, 5.0),
      restDurationSec: sanitizeRange(bb.restDurationSec, d.bulbuls.restDurationSec, 0.8, 25),
      flightDurationSec: sanitizeRange(bb.flightDurationSec, d.bulbuls.flightDurationSec, 0.8, 20),
      hitRadius: sanitizeFloat(bb.hitRadius, d.bulbuls.hitRadius, 0.12, 1.0),
      showText: typeof bb.showText === 'boolean' ? bb.showText : d.bulbuls.showText,
    },
    sunbirds: {
      count: sanitizeInt(sb.count, d.sunbirds.count, 0, 16),
      colorHex: sanitizeHex(sb.colorHex, d.sunbirds.colorHex),
      chestColorHex: sanitizeHex(sb.chestColorHex, d.sunbirds.chestColorHex),
      scaleMultiplier: sanitizeFloat(sb.scaleMultiplier, d.sunbirds.scaleMultiplier, 0.5, 3.0),
      minFlightAltitude: sbMinAlt,
      maxFlightAltitude: sanitizeFloat(sb.maxFlightAltitude, d.sunbirds.maxFlightAltitude, sbMinAlt + 0.2, 4.5),
      restDurationSec: sanitizeRange(sb.restDurationSec, d.sunbirds.restDurationSec, 0.6, 20),
      flightDurationSec: sanitizeRange(sb.flightDurationSec, d.sunbirds.flightDurationSec, 0.8, 18),
      hitRadius: sanitizeFloat(sb.hitRadius, d.sunbirds.hitRadius, 0.12, 1.0),
      showText: typeof sb.showText === 'boolean' ? sb.showText : d.sunbirds.showText,
    },
    swans: {
      count: sanitizeInt(sw.count, d.swans.count, 0, 12),
      placement: 'front_of_waterfall',
      scaleMultiplier: sanitizeFloat(sw.scaleMultiplier, d.swans.scaleMultiplier, 0.5, 3.0),
      hitRadius: sanitizeFloat(sw.hitRadius, d.swans.hitRadius, 0.2, 1.5),
      showText: typeof sw.showText === 'boolean' ? sw.showText : d.swans.showText,
    },
    frogs: {
      count: frogCount,
      frontWaterfallCount: frontWfCount,
      pathwayCount,
      scaleMultiplier: sanitizeFloat(fr.scaleMultiplier, d.frogs.scaleMultiplier, 0.5, 3.5),
      hopIntervalSec: sanitizeRange(fr.hopIntervalSec, d.frogs.hopIntervalSec, 0.6, 15),
      hitRadius: sanitizeFloat(fr.hitRadius, d.frogs.hitRadius, 0.12, 1.0),
      showText: typeof fr.showText === 'boolean' ? fr.showText : d.frogs.showText,
    },
  };
}

// ===========================================================================
// Pure Deterministic Rest-Fly-Rest + Non-Repeating Perch Scheduler
// ===========================================================================

export type ScheduledWildlifeSpecies =
  | 'butterfly'
  | 'pigeon'
  | 'sparrow'
  | 'koel'
  | 'parakeet'
  | 'bulbul'
  | 'sunbird';

export type WildlifeScheduleState = 'PERCHED' | 'FLYING_TO_PERCH' | 'GLIDING_LOOP';

export interface WildlifeAnchor {
  readonly id: string;
  readonly treeId?: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface WildlifeAgentSchedule {
  readonly id: string;
  readonly species: ScheduledWildlifeSpecies;
  state: WildlifeScheduleState;
  timerSec: number;
  durationSec: number;
  flightProgress: number;
  startAnchor: WildlifeAnchor;
  targetAnchor: WildlifeAnchor;
  arcHeight: number;
  readonly lastPerchIds: string[];
  readonly restDurationSec: DurationRangeSec;
  readonly flightDurationSec: DurationRangeSec;
  readonly minFlightAltitude: number;
  readonly maxFlightAltitude: number;
  rngState: number;
}

const MAX_LAST_PERCH_MEMORY = 3;

function nextRand(agent: { rngState: number }): number {
  const a = (agent.rngState + 0x6d2b79f5) | 0;
  agent.rngState = a >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function sampleRange(agent: { rngState: number }, range: DurationRangeSec): number {
  const [lo, hi] = range;
  return lo + nextRand(agent) * Math.max(0.05, hi - lo);
}

function pushLastPerch(history: string[], anchorId: string): void {
  const existing = history.indexOf(anchorId);
  if (existing >= 0) history.splice(existing, 1);
  history.push(anchorId);
  while (history.length > MAX_LAST_PERCH_MEMORY) {
    history.shift();
  }
}

export function easeInOutFlight(progress01: number): number {
  const t = Math.max(0, Math.min(1, progress01));
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Computes current interpolated 3D coordinates along a smooth Rest-Fly-Rest arc.
 */
export function sampleScheduledAgentPosition(
  agent: WildlifeAgentSchedule,
  out?: { x: number; y: number; z: number }
): { x: number; y: number; z: number } {
  const dst = out ?? { x: 0, y: 0, z: 0 };
  if (agent.state === 'PERCHED') {
    dst.x = agent.targetAnchor.x;
    dst.y = agent.targetAnchor.y;
    dst.z = agent.targetAnchor.z;
    return dst;
  }
  const e = easeInOutFlight(agent.flightProgress);
  const s = agent.startAnchor;
  const g = agent.targetAnchor;
  const baseX = s.x + (g.x - s.x) * e;
  const baseY = s.y + (g.y - s.y) * e;
  const baseZ = s.z + (g.z - s.z) * e;

  const arc = Math.sin(e * Math.PI);
  const lateralSwing =
    agent.state === 'GLIDING_LOOP'
      ? Math.sin(e * Math.PI * 2) * 0.85
      : Math.sin(e * Math.PI) * 0.28 * ((agent.id.length % 2 === 0 ? 1 : -1));

  const dx = g.x - s.x;
  const dz = g.z - s.z;
  const len = Math.hypot(dx, dz) || 1;
  const perpX = -dz / len;
  const perpZ = dx / len;

  const rawY = baseY + arc * agent.arcHeight;
  dst.x = baseX + perpX * lateralSwing;
  dst.y = Math.max(
    Math.min(s.y, g.y),
    Math.min(agent.maxFlightAltitude + 0.35, rawY)
  );
  dst.z = baseZ + perpZ * lateralSwing;
  return dst;
}

/**
 * Strictly picks a varied next landing anchor:
 * 1. Excludes `lastPerchIds` (last 2-3 visited perches) and currently occupied perch IDs
 * 2. Strongly prefers a DIFFERENT `treeId` than the current anchor
 * 3. Falls back gracefully only if the anchor pool is smaller than history/occupancy
 */
export function pickNextVariedAnchor(
  anchors: readonly WildlifeAnchor[],
  currentAnchor: WildlifeAnchor,
  lastPerchIds: readonly string[],
  occupiedIds: ReadonlySet<string>,
  rand01: number
): WildlifeAnchor {
  if (anchors.length === 0) return currentAnchor;
  if (anchors.length === 1) return anchors[0]!;

  const recentSet = new Set(lastPerchIds);
  const currentTree = currentAnchor.treeId;

  const tier = (
    requireUnoccupied: boolean,
    requireNotRecent: boolean,
    requireDiffTree: boolean
  ): WildlifeAnchor[] =>
    anchors.filter((a) => {
      if (a.id === currentAnchor.id) return false;
      if (requireUnoccupied && occupiedIds.has(a.id)) return false;
      if (requireNotRecent && recentSet.has(a.id)) return false;
      if (requireDiffTree && currentTree && a.treeId === currentTree) return false;
      return true;
    });

  let candidates = tier(true, true, true);
  if (candidates.length === 0) candidates = tier(true, true, false);
  if (candidates.length === 0) candidates = tier(false, true, true);
  if (candidates.length === 0) candidates = tier(false, true, false);
  if (candidates.length === 0) candidates = tier(true, false, false);
  if (candidates.length === 0) {
    candidates = anchors.filter((a) => a.id !== currentAnchor.id);
  }
  if (candidates.length === 0) return currentAnchor;

  const safeRand = ((rand01 % 1) + 1) % 1;
  return candidates[Math.floor(safeRand * candidates.length)]!;
}

export interface CreateScheduledAgentInput {
  readonly id: string;
  readonly species: ScheduledWildlifeSpecies;
  readonly anchors: readonly WildlifeAnchor[];
  readonly initialAnchorIndex: number;
  readonly startPerched: boolean;
  readonly occupiedIds: Set<string>;
  readonly restDurationSec: DurationRangeSec;
  readonly flightDurationSec: DurationRangeSec;
  readonly minFlightAltitude: number;
  readonly maxFlightAltitude: number;
  readonly seed: number;
}

export function createScheduledWildlifeAgent(
  input: CreateScheduledAgentInput
): WildlifeAgentSchedule {
  const safeAnchors =
    input.anchors.length > 0
      ? input.anchors
      : [{ id: `${input.id}-fallback`, x: 0, y: input.minFlightAltitude, z: -4.0 }];
  const startAnchor =
    safeAnchors[
      ((input.initialAnchorIndex % safeAnchors.length) + safeAnchors.length) %
        safeAnchors.length
    ]!;

  const rngBox = { rngState: (input.seed >>> 0) || 1 };
  const lastPerchIds: string[] = [startAnchor.id];

  if (input.startPerched) {
    input.occupiedIds.add(startAnchor.id);
    const restDur = sampleRange(rngBox, input.restDurationSec);
    // Offset initial timer so birds don't all take off in lockstep!
    const initialElapsed = nextRand(rngBox) * restDur * 0.85;
    return {
      id: input.id,
      species: input.species,
      state: 'PERCHED',
      timerSec: initialElapsed,
      durationSec: restDur,
      flightProgress: 1,
      startAnchor,
      targetAnchor: startAnchor,
      arcHeight: 0.45,
      lastPerchIds,
      restDurationSec: input.restDurationSec,
      flightDurationSec: input.flightDurationSec,
      minFlightAltitude: input.minFlightAltitude,
      maxFlightAltitude: input.maxFlightAltitude,
      rngState: rngBox.rngState,
    };
  }

  const nextAnchor = pickNextVariedAnchor(
    safeAnchors,
    startAnchor,
    lastPerchIds,
    input.occupiedIds,
    nextRand(rngBox)
  );
  input.occupiedIds.add(nextAnchor.id);
  const flightDur = sampleRange(rngBox, input.flightDurationSec);
  const initProg = 0.08 + nextRand(rngBox) * 0.72;
  const maxBaseY = Math.max(startAnchor.y, nextAnchor.y);
  const targetPeak =
    input.minFlightAltitude +
    nextRand(rngBox) * Math.max(0.2, input.maxFlightAltitude - input.minFlightAltitude);

  return {
    id: input.id,
    species: input.species,
    state: nextRand(rngBox) < 0.22 ? 'GLIDING_LOOP' : 'FLYING_TO_PERCH',
    timerSec: initProg * flightDur,
    durationSec: flightDur,
    flightProgress: initProg,
    startAnchor,
    targetAnchor: nextAnchor,
    arcHeight: Math.max(0.32, Math.min(1.15, targetPeak - maxBaseY + 0.45)),
    lastPerchIds,
    restDurationSec: input.restDurationSec,
    flightDurationSec: input.flightDurationSec,
    minFlightAltitude: input.minFlightAltitude,
    maxFlightAltitude: input.maxFlightAltitude,
    rngState: rngBox.rngState,
  };
}

/**
 * Forces an agent (e.g. on tap!) to launch cleanly to a DIFFERENT tree / non-repeating perch.
 */
export function forceDepartWildlifeAgent(
  agent: WildlifeAgentSchedule,
  anchors: readonly WildlifeAnchor[],
  occupiedIds: Set<string>,
  preferGlidingLoop = false
): WildlifeAnchor {
  if (agent.state === 'PERCHED') {
    occupiedIds.delete(agent.targetAnchor.id);
  } else {
    occupiedIds.delete(agent.targetAnchor.id);
  }
  const currentPos = sampleScheduledAgentPosition(agent);
  const startFrom: WildlifeAnchor = {
    id: agent.targetAnchor.id,
    treeId: agent.targetAnchor.treeId,
    x: currentPos.x,
    y: currentPos.y,
    z: currentPos.z,
  };
  const nextAnchor = pickNextVariedAnchor(
    anchors,
    agent.targetAnchor,
    agent.lastPerchIds,
    occupiedIds,
    nextRand(agent)
  );
  occupiedIds.add(nextAnchor.id);
  agent.startAnchor = startFrom;
  agent.targetAnchor = nextAnchor;
  agent.state = preferGlidingLoop ? 'GLIDING_LOOP' : 'FLYING_TO_PERCH';
  agent.timerSec = 0;
  agent.durationSec = sampleRange(agent, agent.flightDurationSec);
  agent.flightProgress = 0;
  const maxBaseY = Math.max(startFrom.y, nextAnchor.y);
  const peakTarget =
    agent.minFlightAltitude +
    nextRand(agent) * Math.max(0.25, agent.maxFlightAltitude - agent.minFlightAltitude);
  agent.arcHeight = Math.max(0.38, Math.min(1.25, peakTarget - maxBaseY + 0.5));
  return nextAnchor;
}

/**
 * Steps a single scheduled agent (`dtSec` clamped to `<= 0.05`).
 * Transitions cleanly `PERCHED -> FLYING_TO_PERCH / GLIDING_LOOP -> PERCHED` with zero repeats.
 */
export function stepWildlifeAgent(
  agent: WildlifeAgentSchedule,
  dtSec: number,
  anchors: readonly WildlifeAnchor[],
  occupiedIds: Set<string>
): 'NONE' | 'TOOK_OFF' | 'LANDED' {
  const dt = Math.max(0, Math.min(0.05, dtSec));
  agent.timerSec += dt;

  if (agent.state === 'PERCHED') {
    if (agent.timerSec >= agent.durationSec) {
      forceDepartWildlifeAgent(
        agent,
        anchors,
        occupiedIds,
        nextRand(agent) < 0.2
      );
      return 'TOOK_OFF';
    }
    return 'NONE';
  }

  agent.flightProgress = Math.min(1, agent.timerSec / Math.max(0.25, agent.durationSec));
  if (agent.flightProgress >= 1) {
    pushLastPerch(agent.lastPerchIds, agent.targetAnchor.id);
    agent.state = 'PERCHED';
    agent.startAnchor = agent.targetAnchor;
    agent.timerSec = 0;
    agent.durationSec = sampleRange(agent, agent.restDurationSec);
    agent.flightProgress = 1;
    occupiedIds.add(agent.targetAnchor.id);
    return 'LANDED';
  }
  return 'NONE';
}

export interface WildlifeSchedulerPool {
  readonly agents: readonly WildlifeAgentSchedule[];
  readonly occupiedPerchIds: Set<string>;
}

/**
 * Initializes a balanced Rest-Fly-Rest agent pool enforcing ~45-55% visibly perched ratio at start!
 */
export function createWildlifeSchedulerPool(
  items: readonly Omit<CreateScheduledAgentInput, 'occupiedIds' | 'startPerched'>[],
  targetPerchedRatio = 0.5
): WildlifeSchedulerPool {
  const occupiedPerchIds = new Set<string>();
  const ratio = clampNum(targetPerchedRatio, 0.2, 0.8);
  const agents: WildlifeAgentSchedule[] = items.map((item, idx) => {
    const startPerched = Math.floor((idx + 1) * ratio) > Math.floor(idx * ratio);
    return createScheduledWildlifeAgent({
      ...item,
      occupiedIds: occupiedPerchIds,
      startPerched,
    });
  });
  return { agents, occupiedPerchIds };
}

export function countPerchedRatio(pool: WildlifeSchedulerPool): number {
  if (pool.agents.length === 0) return 0;
  let perched = 0;
  for (const a of pool.agents) {
    if (a.state === 'PERCHED') perched += 1;
  }
  return perched / pool.agents.length;
}
