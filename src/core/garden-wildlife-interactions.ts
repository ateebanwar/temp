import type { GardenWishLang } from './garden-wishes-config';

export type ButterflyInteractionPhase = 'APPROACHING' | 'HOVERING' | 'RETURNING';

export type SwanMomentPhase = 'IDLE' | 'CONVERGING' | 'HEART_RIPPLE' | 'RELEASING';

export type ClimaxPhase =
  | 'IDLE'
  | 'AWAKENING'
  | 'GLIDING'
  | 'CELEBRATING'
  | 'REVEALED'
  | 'RETURNING';

export type ActiveWishMessageKind = 'butterfly' | 'pigeon' | 'parakeet' | 'koel' | 'frog';

export interface ActiveGardenWishMessage {
  readonly kind: ActiveWishMessageKind;
  readonly entityId: string;
  readonly wishId: string;
  readonly lang: GardenWishLang;
  readonly badge?: string;
  readonly colorHex?: string;
  readonly text: string;
  readonly epoch: number;
  readonly opacity01: number;
}

export interface ButterflyReturnRuntime {
  readonly id: string;
  readonly phase: 'RETURNING';
  progress: number;
  readonly epoch: number;
}

export interface SwanMomentState {
  phase: SwanMomentPhase;
  progress: number;
  holdRemainingSec: number;
  pairedIds: readonly [string, string];
  epoch: number;
}

export interface PigeonMomentState {
  active: boolean;
  pigeonId: string | null;
  wishId: string | null;
  text: string;
  lang: GardenWishLang;
  progress: number;
  remainingSec: number;
  featherTimerSec: number;
  epoch: number;
}

export interface KoelMomentState {
  active: boolean;
  activeKoelId: string | null;
  wishId: string | null;
  text: string;
  lang: GardenWishLang;
  progress: number;
  remainingSec: number;
  callBurstTimerSec: number;
  waveProgress: number;
  epoch: number;
}

export interface SparrowPerchNode {
  readonly perchIndex: number;
  readonly treeId: string;
}

export interface SparrowHopRuntime {
  readonly birdId: string;
  active: boolean;
  currentPerchIndex: number;
  targetPerchIndex: number;
  currentTreeId: string;
  targetTreeId: string;
  progress: number;
  epoch: number;
}

export interface FrogQuipState {
  active: boolean;
  frogId: string | null;
  wishId: string | null;
  text: string;
  lang: GardenWishLang;
  hopProgress: number;
  throatPuff01: number;
  remainingSec: number;
  epoch: number;
}

export interface ClimaxState {
  phase: ClimaxPhase;
  phaseElapsedSec: number;
  totalElapsedSec: number;
  autoReleaseCameraSec: number;
  cameraReleased: boolean;
  epoch: number;
}

export interface GardenWildlifeInteractionState {
  interactionEpoch: number;

  activeButterflyId: string | null;
  activeButterflyWishId: string | null;
  activeButterflyText: string;
  activeButterflyLang: GardenWishLang;
  activeButterflyBadge: string;
  activeButterflyColorHex: string;
  activeButterflyPhase: ButterflyInteractionPhase | null;
  activeButterflyProgress: number;
  activeButterflyHoldRemainingSec: number;
  returningButterflies: ButterflyReturnRuntime[];

  swanMoment: SwanMomentState;
  pigeonMoment: PigeonMomentState;
  koelMoment: KoelMomentState;
  parakeetMoment: PigeonMomentState;
  sparrowHops: Record<string, SparrowHopRuntime>;
  frogQuip: FrogQuipState;
  climaxState: ClimaxState;
}

export const BUTTERFLY_APPROACH_SEC = 0.95;
export const BUTTERFLY_HOLD_SEC = 5.2;
export const BUTTERFLY_RETURN_SEC = 0.9;

export const SWAN_CONVERGE_SEC = 1.6;
export const SWAN_HEART_RIPPLE_SEC = 3.2;
export const SWAN_RELEASE_SEC = 1.5;

export const PIGEON_MOMENT_SEC = 4.4;
export const PARAKEET_MOMENT_SEC = 4.0;
export const KOEL_MOMENT_SEC = 4.2;
export const SPARROW_HOP_SEC = 0.75;
export const FROG_QUIP_SEC = 3.4;

export const CLIMAX_AWAKENING_SEC = 1.2;
export const CLIMAX_GLIDING_SEC = 2.6;
export const CLIMAX_CELEBRATING_SEC = 4.2;
export const CLIMAX_RETURN_SEC = 1.4;
export const DEFAULT_CLIMAX_AUTO_RELEASE_SEC = 11.5;

const MAX_DT_SEC = 0.05;

function clampDt(dtSec: number): number {
  if (!Number.isFinite(dtSec) || dtSec <= 0) return 0;
  return Math.min(MAX_DT_SEC, dtSec);
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export function isClimaxActive(state: GardenWildlifeInteractionState): boolean {
  return state.climaxState.phase !== 'IDLE';
}

export function createGardenWildlifeInteractionState(
  options?: {
    readonly pairedSwanIds?: readonly [string, string];
    readonly autoReleaseCameraSec?: number;
  }
): GardenWildlifeInteractionState {
  const autoReleaseCameraSec =
    typeof options?.autoReleaseCameraSec === 'number' &&
    Number.isFinite(options.autoReleaseCameraSec)
      ? Math.max(4.0, Math.min(30.0, options.autoReleaseCameraSec))
      : DEFAULT_CLIMAX_AUTO_RELEASE_SEC;

  return {
    interactionEpoch: 0,

    activeButterflyId: null,
    activeButterflyWishId: null,
    activeButterflyText: '',
    activeButterflyLang: 'en',
    activeButterflyBadge: 'WISH',
    activeButterflyColorHex: '#ff7315',
    activeButterflyPhase: null,
    activeButterflyProgress: 0,
    activeButterflyHoldRemainingSec: 0,
    returningButterflies: [],

    swanMoment: {
      phase: 'IDLE',
      progress: 0,
      holdRemainingSec: 0,
      pairedIds: options?.pairedSwanIds ?? ['swan-swim-1', 'swan-swim-2'],
      epoch: 0,
    },

    pigeonMoment: {
      active: false,
      pigeonId: null,
      wishId: null,
      text: '',
      lang: 'en',
      progress: 0,
      remainingSec: 0,
      featherTimerSec: 0,
      epoch: 0,
    },

    koelMoment: {
      active: false,
      activeKoelId: null,
      wishId: null,
      text: '',
      lang: 'ur',
      progress: 0,
      remainingSec: 0,
      callBurstTimerSec: 0,
      waveProgress: 0,
      epoch: 0,
    },

    parakeetMoment: {
      active: false,
      pigeonId: null,
      wishId: null,
      text: '',
      lang: 'rh',
      progress: 0,
      remainingSec: 0,
      featherTimerSec: 0,
      epoch: 0,
    },

    sparrowHops: {},

    frogQuip: {
      active: false,
      frogId: null,
      wishId: null,
      text: '',
      lang: 'rh',
      hopProgress: 0,
      throatPuff01: 0,
      remainingSec: 0,
      epoch: 0,
    },

    climaxState: {
      phase: 'IDLE',
      phaseElapsedSec: 0,
      totalElapsedSec: 0,
      autoReleaseCameraSec,
      cameraReleased: false,
      epoch: 0,
    },
  };
}

function nextEpoch(state: GardenWildlifeInteractionState): number {
  state.interactionEpoch += 1;
  return state.interactionEpoch;
}

function returnActiveButterflySmoothly(
  state: GardenWildlifeInteractionState,
  epoch: number
): void {
  if (!state.activeButterflyId) return;
  const id = state.activeButterflyId;
  const curProgress = clamp01(state.activeButterflyProgress);
  if (state.activeButterflyPhase !== 'RETURNING' && curProgress > 0.01) {
    const existing = state.returningButterflies.find((b) => b.id === id);
    if (existing) {
      existing.progress = Math.max(existing.progress, curProgress);
    } else {
      state.returningButterflies.push({
        id,
        phase: 'RETURNING',
        progress: curProgress,
        epoch,
      });
    }
  }
  state.activeButterflyId = null;
  state.activeButterflyWishId = null;
  state.activeButterflyPhase = null;
  state.activeButterflyProgress = 0;
  state.activeButterflyHoldRemainingSec = 0;
}

function dismissNonButterflyMessages(state: GardenWildlifeInteractionState): void {
  if (state.pigeonMoment.active) {
    state.pigeonMoment.remainingSec = 0;
    state.pigeonMoment.active = false;
  }
  if (state.koelMoment.active) {
    state.koelMoment.remainingSec = 0;
    state.koelMoment.active = false;
    state.koelMoment.callBurstTimerSec = 0;
  }
  if (state.parakeetMoment.active) {
    state.parakeetMoment.remainingSec = 0;
    state.parakeetMoment.active = false;
  }
  if (state.frogQuip.active) {
    state.frogQuip.remainingSec = 0;
    state.frogQuip.active = false;
  }
}

export function resetGardenWildlifeInteractionState(
  state: GardenWildlifeInteractionState
): void {
  const epoch = nextEpoch(state);
  state.activeButterflyId = null;
  state.activeButterflyWishId = null;
  state.activeButterflyText = '';
  state.activeButterflyPhase = null;
  state.activeButterflyProgress = 0;
  state.activeButterflyHoldRemainingSec = 0;
  state.returningButterflies = [];

  state.swanMoment.phase = 'IDLE';
  state.swanMoment.progress = 0;
  state.swanMoment.holdRemainingSec = 0;
  state.swanMoment.epoch = epoch;

  state.pigeonMoment.active = false;
  state.pigeonMoment.pigeonId = null;
  state.pigeonMoment.wishId = null;
  state.pigeonMoment.text = '';
  state.pigeonMoment.progress = 0;
  state.pigeonMoment.remainingSec = 0;
  state.pigeonMoment.featherTimerSec = 0;
  state.pigeonMoment.epoch = epoch;

  state.koelMoment.active = false;
  state.koelMoment.activeKoelId = null;
  state.koelMoment.wishId = null;
  state.koelMoment.text = '';
  state.koelMoment.progress = 0;
  state.koelMoment.remainingSec = 0;
  state.koelMoment.callBurstTimerSec = 0;
  state.koelMoment.waveProgress = 0;
  state.koelMoment.epoch = epoch;

  state.parakeetMoment.active = false;
  state.parakeetMoment.pigeonId = null;
  state.parakeetMoment.wishId = null;
  state.parakeetMoment.text = '';
  state.parakeetMoment.progress = 0;
  state.parakeetMoment.remainingSec = 0;
  state.parakeetMoment.featherTimerSec = 0;
  state.parakeetMoment.epoch = epoch;

  state.sparrowHops = {};

  state.frogQuip.active = false;
  state.frogQuip.frogId = null;
  state.frogQuip.wishId = null;
  state.frogQuip.text = '';
  state.frogQuip.hopProgress = 0;
  state.frogQuip.throatPuff01 = 0;
  state.frogQuip.remainingSec = 0;
  state.frogQuip.epoch = epoch;

  state.climaxState.phase = 'IDLE';
  state.climaxState.phaseElapsedSec = 0;
  state.climaxState.totalElapsedSec = 0;
  state.climaxState.cameraReleased = false;
  state.climaxState.epoch = epoch;
}

export function triggerButterflyTap(
  state: GardenWildlifeInteractionState,
  payload: {
    readonly butterflyId: string;
    readonly wishId: string;
    readonly text: string;
    readonly lang: GardenWishLang;
    readonly badge: string;
    readonly colorHex: string;
  }
): boolean {
  if (isClimaxActive(state)) return false;
  const epoch = nextEpoch(state);

  // Re-tapping the currently hovering/approaching butterfly smoothly releases it back.
  if (
    state.activeButterflyId === payload.butterflyId &&
    (state.activeButterflyPhase === 'APPROACHING' ||
      state.activeButterflyPhase === 'HOVERING')
  ) {
    returnActiveButterflySmoothly(state, epoch);
    return true;
  }

  // Smoothly return any prior butterfly & clear other creature messages (mutual readability guard).
  returnActiveButterflySmoothly(state, epoch);
  dismissNonButterflyMessages(state);

  // If the newly tapped butterfly was currently returning, resume from its current progress!
  let startProgress = 0;
  const retIdx = state.returningButterflies.findIndex(
    (b) => b.id === payload.butterflyId
  );
  if (retIdx >= 0) {
    startProgress = clamp01(state.returningButterflies[retIdx]!.progress);
    state.returningButterflies.splice(retIdx, 1);
  }

  state.activeButterflyId = payload.butterflyId;
  state.activeButterflyWishId = payload.wishId;
  state.activeButterflyText = payload.text;
  state.activeButterflyLang = payload.lang;
  state.activeButterflyBadge = payload.badge;
  state.activeButterflyColorHex = payload.colorHex;
  state.activeButterflyPhase = startProgress >= 0.99 ? 'HOVERING' : 'APPROACHING';
  state.activeButterflyProgress = startProgress;
  state.activeButterflyHoldRemainingSec = BUTTERFLY_HOLD_SEC;
  return true;
}

export function dismissActiveButterfly(state: GardenWildlifeInteractionState): boolean {
  if (!state.activeButterflyId) return false;
  const epoch = nextEpoch(state);
  returnActiveButterflySmoothly(state, epoch);
  return true;
}

export function triggerSwanTap(state: GardenWildlifeInteractionState): boolean {
  if (isClimaxActive(state)) return false;
  if (
    state.swanMoment.phase === 'CONVERGING' ||
    state.swanMoment.phase === 'HEART_RIPPLE'
  ) {
    return false;
  }
  const epoch = nextEpoch(state);
  // No text card for swans; leave peaceful lake moment clean.
  state.swanMoment.phase = 'CONVERGING';
  state.swanMoment.progress = 0;
  state.swanMoment.holdRemainingSec = SWAN_HEART_RIPPLE_SEC;
  state.swanMoment.epoch = epoch;
  return true;
}

export function triggerPigeonTap(
  state: GardenWildlifeInteractionState,
  payload: {
    readonly pigeonId: string;
    readonly wishId: string;
    readonly text: string;
    readonly lang: GardenWishLang;
  }
): boolean {
  if (isClimaxActive(state)) return false;
  const epoch = nextEpoch(state);
  returnActiveButterflySmoothly(state, epoch);
  dismissNonButterflyMessages(state);

  state.pigeonMoment.active = true;
  state.pigeonMoment.pigeonId = payload.pigeonId;
  state.pigeonMoment.wishId = payload.wishId;
  state.pigeonMoment.text = payload.text;
  state.pigeonMoment.lang = payload.lang;
  state.pigeonMoment.progress = 0;
  state.pigeonMoment.remainingSec = PIGEON_MOMENT_SEC;
  state.pigeonMoment.featherTimerSec = PIGEON_MOMENT_SEC;
  state.pigeonMoment.epoch = epoch;
  return true;
}

export function triggerKoelTap(
  state: GardenWildlifeInteractionState,
  payload: {
    readonly koelId: string;
    readonly wishId: string;
    readonly text: string;
    readonly lang: GardenWishLang;
  }
): boolean {
  if (isClimaxActive(state)) return false;
  const epoch = nextEpoch(state);
  returnActiveButterflySmoothly(state, epoch);
  dismissNonButterflyMessages(state);

  state.koelMoment.active = true;
  state.koelMoment.activeKoelId = payload.koelId;
  state.koelMoment.wishId = payload.wishId;
  state.koelMoment.text = payload.text;
  state.koelMoment.lang = payload.lang;
  state.koelMoment.progress = 0;
  state.koelMoment.remainingSec = KOEL_MOMENT_SEC;
  state.koelMoment.callBurstTimerSec = 2.6;
  state.koelMoment.waveProgress = 0;
  state.koelMoment.epoch = epoch;
  return true;
}

export function triggerParakeetTap(
  state: GardenWildlifeInteractionState,
  payload: {
    readonly parakeetId: string;
    readonly wishId: string;
    readonly text: string;
    readonly lang: GardenWishLang;
  }
): boolean {
  if (isClimaxActive(state)) return false;
  const epoch = nextEpoch(state);
  returnActiveButterflySmoothly(state, epoch);
  dismissNonButterflyMessages(state);

  state.parakeetMoment.active = true;
  state.parakeetMoment.pigeonId = payload.parakeetId;
  state.parakeetMoment.wishId = payload.wishId;
  state.parakeetMoment.text = payload.text;
  state.parakeetMoment.lang = payload.lang;
  state.parakeetMoment.progress = 0;
  state.parakeetMoment.remainingSec = PARAKEET_MOMENT_SEC;
  state.parakeetMoment.featherTimerSec = 0;
  state.parakeetMoment.epoch = epoch;
  return true;
}

/**
 * Guarantees target perch index is strictly different from current perch index AND
 * from a different treeId whenever multiple distinct trees exist.
 */
export function selectNextSparrowPerch(
  perches: readonly SparrowPerchNode[],
  currentPerchIndex: number,
  currentTreeId: string,
  rand01 = 0.37
): SparrowPerchNode | null {
  if (perches.length === 0) return null;
  if (perches.length === 1) return perches[0]!;

  const diffTreeAndPerch = perches.filter(
    (p) => p.perchIndex !== currentPerchIndex && p.treeId !== currentTreeId
  );
  const candidates =
    diffTreeAndPerch.length > 0
      ? diffTreeAndPerch
      : perches.filter((p) => p.perchIndex !== currentPerchIndex);

  if (candidates.length === 0) return null;
  const safeR = clamp01(Number.isFinite(rand01) ? rand01 : 0.37);
  const pickIdx = Math.min(candidates.length - 1, Math.floor(safeR * candidates.length));
  return candidates[pickIdx]!;
}

export function triggerSparrowHop(
  state: GardenWildlifeInteractionState,
  payload: {
    readonly birdId: string;
    readonly currentPerchIndex: number;
    readonly currentTreeId: string;
    readonly availablePerches: readonly SparrowPerchNode[];
    readonly rand01?: number;
  }
): SparrowHopRuntime | null {
  if (isClimaxActive(state)) return null;
  const nextPerch = selectNextSparrowPerch(
    payload.availablePerches,
    payload.currentPerchIndex,
    payload.currentTreeId,
    payload.rand01
  );
  if (!nextPerch) return null;

  const epoch = nextEpoch(state);
  const runtime: SparrowHopRuntime = {
    birdId: payload.birdId,
    active: true,
    currentPerchIndex: payload.currentPerchIndex,
    targetPerchIndex: nextPerch.perchIndex,
    currentTreeId: payload.currentTreeId,
    targetTreeId: nextPerch.treeId,
    progress: 0,
    epoch,
  };
  state.sparrowHops[payload.birdId] = runtime;
  return runtime;
}

export function triggerFrogTap(
  state: GardenWildlifeInteractionState,
  payload: {
    readonly frogId: string;
    readonly wishId: string;
    readonly text: string;
    readonly lang: GardenWishLang;
  }
): boolean {
  if (isClimaxActive(state)) return false;
  const epoch = nextEpoch(state);
  returnActiveButterflySmoothly(state, epoch);
  dismissNonButterflyMessages(state);

  state.frogQuip.active = true;
  state.frogQuip.frogId = payload.frogId;
  state.frogQuip.wishId = payload.wishId;
  state.frogQuip.text = payload.text;
  state.frogQuip.lang = payload.lang;
  state.frogQuip.hopProgress = 0;
  state.frogQuip.throatPuff01 = 1.0;
  state.frogQuip.remainingSec = FROG_QUIP_SEC;
  state.frogQuip.epoch = epoch;
  return true;
}

export function triggerSecretFlowerClimax(
  state: GardenWildlifeInteractionState,
  autoReleaseCameraSec?: number
): boolean {
  const epoch = nextEpoch(state);
  // Gracefully dismiss any individual creature popups while climax runs.
  returnActiveButterflySmoothly(state, epoch);
  dismissNonButterflyMessages(state);

  if (typeof autoReleaseCameraSec === 'number' && Number.isFinite(autoReleaseCameraSec)) {
    state.climaxState.autoReleaseCameraSec = Math.max(4.0, Math.min(30.0, autoReleaseCameraSec));
  }
  state.climaxState.phase = 'AWAKENING';
  state.climaxState.phaseElapsedSec = 0;
  state.climaxState.totalElapsedSec = 0;
  state.climaxState.cameraReleased = false;
  state.climaxState.epoch = epoch;
  return true;
}

export function replaySecretFlowerClimax(state: GardenWildlifeInteractionState): boolean {
  return triggerSecretFlowerClimax(state, state.climaxState.autoReleaseCameraSec);
}

export function continueFromSecretFlowerClimax(
  state: GardenWildlifeInteractionState
): boolean {
  if (state.climaxState.phase === 'IDLE') return false;
  const epoch = nextEpoch(state);
  state.climaxState.phase = 'RETURNING';
  state.climaxState.phaseElapsedSec = 0;
  state.climaxState.cameraReleased = true;
  state.climaxState.epoch = epoch;
  return true;
}

export function stepGardenWildlifeInteractions(
  state: GardenWildlifeInteractionState,
  dtSec: number
): void {
  const dt = clampDt(dtSec);
  if (dt <= 0) return;

  // 1. Step active foreground butterfly (`APPROACHING -> HOVERING -> RETURNING`).
  if (state.activeButterflyId && state.activeButterflyPhase) {
    if (state.activeButterflyPhase === 'APPROACHING') {
      state.activeButterflyProgress = Math.min(
        1,
        state.activeButterflyProgress + dt / BUTTERFLY_APPROACH_SEC
      );
      if (state.activeButterflyProgress >= 1) {
        state.activeButterflyPhase = 'HOVERING';
        state.activeButterflyHoldRemainingSec = BUTTERFLY_HOLD_SEC;
      }
    } else if (state.activeButterflyPhase === 'HOVERING') {
      state.activeButterflyHoldRemainingSec -= dt;
      if (state.activeButterflyHoldRemainingSec <= 0) {
        returnActiveButterflySmoothly(state, state.interactionEpoch);
      }
    } else if (state.activeButterflyPhase === 'RETURNING') {
      state.activeButterflyProgress = Math.max(
        0,
        state.activeButterflyProgress - dt / BUTTERFLY_RETURN_SEC
      );
      if (state.activeButterflyProgress <= 0) {
        state.activeButterflyId = null;
        state.activeButterflyWishId = null;
        state.activeButterflyPhase = null;
        state.activeButterflyProgress = 0;
        state.activeButterflyHoldRemainingSec = 0;
      }
    }
  }

  // 2. Step concurrently returning butterflies (prevents ghost or stuck butterflies).
  if (state.returningButterflies.length > 0) {
    const remaining: ButterflyReturnRuntime[] = [];
    for (const rb of state.returningButterflies) {
      rb.progress = Math.max(0, rb.progress - dt / BUTTERFLY_RETURN_SEC);
      if (rb.progress > 0.005) {
        remaining.push(rb);
      }
    }
    state.returningButterflies = remaining;
  }

  // 3. Step paired swan moment.
  if (state.swanMoment.phase === 'CONVERGING') {
    state.swanMoment.progress = Math.min(1, state.swanMoment.progress + dt / SWAN_CONVERGE_SEC);
    if (state.swanMoment.progress >= 1) {
      state.swanMoment.phase = 'HEART_RIPPLE';
      state.swanMoment.progress = 0;
      state.swanMoment.holdRemainingSec = SWAN_HEART_RIPPLE_SEC;
    }
  } else if (state.swanMoment.phase === 'HEART_RIPPLE') {
    state.swanMoment.holdRemainingSec -= dt;
    state.swanMoment.progress = clamp01(
      1 - state.swanMoment.holdRemainingSec / SWAN_HEART_RIPPLE_SEC
    );
    if (state.swanMoment.holdRemainingSec <= 0) {
      state.swanMoment.phase = 'RELEASING';
      state.swanMoment.progress = 0;
    }
  } else if (state.swanMoment.phase === 'RELEASING') {
    state.swanMoment.progress = Math.min(1, state.swanMoment.progress + dt / SWAN_RELEASE_SEC);
    if (state.swanMoment.progress >= 1) {
      state.swanMoment.phase = 'IDLE';
      state.swanMoment.progress = 0;
      state.swanMoment.holdRemainingSec = 0;
    }
  }

  // 4. Step pigeon moment.
  if (state.pigeonMoment.active) {
    state.pigeonMoment.remainingSec = Math.max(0, state.pigeonMoment.remainingSec - dt);
    state.pigeonMoment.featherTimerSec = Math.max(0, state.pigeonMoment.featherTimerSec - dt);
    state.pigeonMoment.progress = clamp01(
      1 - state.pigeonMoment.remainingSec / PIGEON_MOMENT_SEC
    );
    if (state.pigeonMoment.remainingSec <= 0) {
      state.pigeonMoment.active = false;
      state.pigeonMoment.pigeonId = null;
      state.pigeonMoment.wishId = null;
      state.pigeonMoment.progress = 0;
    }
  }

  // 5. Step koel moment.
  if (state.koelMoment.active) {
    state.koelMoment.remainingSec = Math.max(0, state.koelMoment.remainingSec - dt);
    state.koelMoment.callBurstTimerSec = Math.max(0, state.koelMoment.callBurstTimerSec - dt);
    state.koelMoment.progress = clamp01(1 - state.koelMoment.remainingSec / KOEL_MOMENT_SEC);
    state.koelMoment.waveProgress = (state.koelMoment.waveProgress + dt * 0.85) % 1;
    if (state.koelMoment.remainingSec <= 0) {
      state.koelMoment.active = false;
      state.koelMoment.activeKoelId = null;
      state.koelMoment.wishId = null;
      state.koelMoment.progress = 0;
      state.koelMoment.waveProgress = 0;
    }
  }

  // 5B. Step parakeet cheerful moment.
  if (state.parakeetMoment.active) {
    state.parakeetMoment.remainingSec = Math.max(0, state.parakeetMoment.remainingSec - dt);
    state.parakeetMoment.progress = clamp01(
      1 - state.parakeetMoment.remainingSec / PARAKEET_MOMENT_SEC
    );
    if (state.parakeetMoment.remainingSec <= 0) {
      state.parakeetMoment.active = false;
      state.parakeetMoment.pigeonId = null;
      state.parakeetMoment.wishId = null;
      state.parakeetMoment.progress = 0;
    }
  }

  // 6. Step per-bird sparrow hops across distinct tree perches.
  for (const birdId of Object.keys(state.sparrowHops)) {
    const hop = state.sparrowHops[birdId];
    if (!hop || !hop.active) continue;
    hop.progress = Math.min(1, hop.progress + dt / SPARROW_HOP_SEC);
    if (hop.progress >= 1) {
      hop.active = false;
      hop.currentPerchIndex = hop.targetPerchIndex;
      hop.currentTreeId = hop.targetTreeId;
      hop.progress = 0;
    }
  }

  // 7. Step frog quip + hop arc + vocal sac decay.
  if (state.frogQuip.active) {
    state.frogQuip.remainingSec = Math.max(0, state.frogQuip.remainingSec - dt);
    const elapsed = FROG_QUIP_SEC - state.frogQuip.remainingSec;
    state.frogQuip.hopProgress = clamp01(elapsed / 0.62);
    state.frogQuip.throatPuff01 =
      elapsed < 1.8 ? Math.abs(Math.sin(elapsed * 9.5)) * (1 - elapsed / 2.2) : 0;
    if (state.frogQuip.remainingSec <= 0) {
      state.frogQuip.active = false;
      state.frogQuip.frogId = null;
      state.frogQuip.wishId = null;
      state.frogQuip.hopProgress = 0;
      state.frogQuip.throatPuff01 = 0;
    }
  }

  // 8. Step Secret Flower climax state machine.
  if (state.climaxState.phase !== 'IDLE') {
    state.climaxState.phaseElapsedSec += dt;
    state.climaxState.totalElapsedSec += dt;

    if (
      state.climaxState.phase === 'AWAKENING' &&
      state.climaxState.phaseElapsedSec >= CLIMAX_AWAKENING_SEC
    ) {
      state.climaxState.phase = 'GLIDING';
      state.climaxState.phaseElapsedSec = 0;
    } else if (
      state.climaxState.phase === 'GLIDING' &&
      state.climaxState.phaseElapsedSec >= CLIMAX_GLIDING_SEC
    ) {
      state.climaxState.phase = 'CELEBRATING';
      state.climaxState.phaseElapsedSec = 0;
    } else if (
      state.climaxState.phase === 'CELEBRATING' &&
      state.climaxState.phaseElapsedSec >= CLIMAX_CELEBRATING_SEC
    ) {
      state.climaxState.phase = 'REVEALED';
      state.climaxState.phaseElapsedSec = 0;
    } else if (
      state.climaxState.phase === 'REVEALED' &&
      !state.climaxState.cameraReleased &&
      state.climaxState.totalElapsedSec >= state.climaxState.autoReleaseCameraSec
    ) {
      state.climaxState.cameraReleased = true;
    } else if (
      state.climaxState.phase === 'RETURNING' &&
      state.climaxState.phaseElapsedSec >= CLIMAX_RETURN_SEC
    ) {
      state.climaxState.phase = 'IDLE';
      state.climaxState.phaseElapsedSec = 0;
      state.climaxState.totalElapsedSec = 0;
      state.climaxState.cameraReleased = false;
    }
  }
}

function fadeEnvelope(remainingSec: number, totalSec: number, fadeInSec = 0.25, fadeOutSec = 0.45): number {
  const elapsed = Math.max(0, totalSec - remainingSec);
  const inF = fadeInSec > 0 ? clamp01(elapsed / fadeInSec) : 1;
  const outF = fadeOutSec > 0 ? clamp01(remainingSec / fadeOutSec) : 1;
  return Number(Math.min(inF, outF).toFixed(3));
}

/**
 * Mutual Readability Guard selector: returns STRICTLY 1 active wish/text message at a time
 * (and `null` during any active Secret Flower climax phase).
 */
export function getActiveGardenWishMessage(
  state: GardenWildlifeInteractionState
): ActiveGardenWishMessage | null {
  if (isClimaxActive(state)) return null;

  if (state.activeButterflyId && state.activeButterflyWishId && state.activeButterflyPhase) {
    const opacity =
      state.activeButterflyPhase === 'APPROACHING'
        ? clamp01((state.activeButterflyProgress - 0.35) / 0.65)
        : state.activeButterflyPhase === 'HOVERING'
          ? fadeEnvelope(state.activeButterflyHoldRemainingSec, BUTTERFLY_HOLD_SEC, 0.2, 0.45)
          : 0;
    return {
      kind: 'butterfly',
      entityId: state.activeButterflyId,
      wishId: state.activeButterflyWishId,
      lang: state.activeButterflyLang,
      badge: state.activeButterflyBadge,
      colorHex: state.activeButterflyColorHex,
      text: state.activeButterflyText,
      epoch: state.interactionEpoch,
      opacity01: Number(opacity.toFixed(3)),
    };
  }

  if (state.pigeonMoment.active && state.pigeonMoment.pigeonId && state.pigeonMoment.wishId) {
    return {
      kind: 'pigeon',
      entityId: state.pigeonMoment.pigeonId,
      wishId: state.pigeonMoment.wishId,
      lang: state.pigeonMoment.lang,
      text: state.pigeonMoment.text,
      epoch: state.pigeonMoment.epoch,
      opacity01: fadeEnvelope(state.pigeonMoment.remainingSec, PIGEON_MOMENT_SEC),
    };
  }

  if (state.koelMoment.active && state.koelMoment.activeKoelId && state.koelMoment.wishId) {
    return {
      kind: 'koel',
      entityId: state.koelMoment.activeKoelId,
      wishId: state.koelMoment.wishId,
      lang: state.koelMoment.lang,
      text: state.koelMoment.text,
      epoch: state.koelMoment.epoch,
      opacity01: fadeEnvelope(state.koelMoment.remainingSec, KOEL_MOMENT_SEC),
    };
  }

  if (state.parakeetMoment.active && state.parakeetMoment.pigeonId && state.parakeetMoment.wishId) {
    return {
      kind: 'parakeet',
      entityId: state.parakeetMoment.pigeonId,
      wishId: state.parakeetMoment.wishId,
      lang: state.parakeetMoment.lang,
      colorHex: '#4ef07c',
      text: state.parakeetMoment.text,
      epoch: state.parakeetMoment.epoch,
      opacity01: fadeEnvelope(state.parakeetMoment.remainingSec, PARAKEET_MOMENT_SEC),
    };
  }

  if (state.frogQuip.active && state.frogQuip.frogId && state.frogQuip.wishId) {
    return {
      kind: 'frog',
      entityId: state.frogQuip.frogId,
      wishId: state.frogQuip.wishId,
      lang: state.frogQuip.lang,
      text: state.frogQuip.text,
      epoch: state.frogQuip.epoch,
      opacity01: fadeEnvelope(state.frogQuip.remainingSec, FROG_QUIP_SEC, 0.16, 0.4),
    };
  }

  return null;
}
