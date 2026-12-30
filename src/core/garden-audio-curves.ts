export interface GulshanEnvelopeInput {
  readonly insideRoom: boolean;
  readonly doorOpenProgress: number;
  readonly distToDoorwayM: number;
}

export interface WaterfallAudioParams {
  readonly rumbleGain: number;
  readonly cascadeGain: number;
  readonly sprayGain: number;
  readonly babbleGain: number;
  readonly breezeGain: number;
  readonly cascadeFilterHz: number;
}

export interface KoelCallBout {
  readonly birdIndex: number;
  readonly nextIntervalSec: number;
  readonly pulseCount: number;
  readonly baseStartHz: number;
  readonly basePeakHz: number;
  readonly pulseStepSec: number;
  readonly totalDurationSec: number;
}

export interface StrideAdvanceResult {
  readonly nextAccumMeters: number;
  readonly triggered: boolean;
}

/**
 * Room-scoped audio gate:
 * - Strictly 0.0 outside Gulshan-e-Gulab when door is closed or camera > 2.45m away.
 * - Gentle doorway whisper bleed (0.04 -> 0.45) when approaching open silver doors.
 * - Smooth full 1.0 presence inside Gulshan-e-Gulab.
 */
export function computeGulshanRoomEnvelope(input: GulshanEnvelopeInput): number {
  if (input.insideRoom) {
    return 1.0;
  }
  const open = Math.max(0, Math.min(1, input.doorOpenProgress));
  if (open <= 0.12 || input.distToDoorwayM > 2.55) {
    return 0;
  }
  const distFactor = Math.max(0, Math.min(1, 1 - input.distToDoorwayM / 2.55));
  const openFactor = (open - 0.12) / 0.88;
  return Number(Math.min(0.46, distFactor * openFactor * 0.48).toFixed(4));
}

/**
 * Distance-reactive multi-band waterfall + garden breeze acoustics calibrated
 * for gentle, serene realism (`minDistance`..`maxDistance`, soft lowpass roll-off).
 */
export function computeWaterfallSoundParams(
  distToWaterfallM: number,
  options?: {
    readonly minDistance?: number;
    readonly maxDistance?: number;
    readonly lowpassMinHz?: number;
    readonly lowpassMaxHz?: number;
  }
): WaterfallAudioParams {
  const minD = options?.minDistance ?? 2.2;
  const maxD = options?.maxDistance ?? 18.0;
  const lpMin = options?.lowpassMinHz ?? 950;
  const lpMax = options?.lowpassMaxHz ?? 4200;

  const safeDist = Math.max(1.2, Math.min(maxD + 6, Number.isFinite(distToWaterfallM) ? distToWaterfallM : 14));
  const norm = Math.max(0, Math.min(1, (safeDist - minD) / Math.max(0.5, maxD - minD)));
  const proximity = 0.20 + Math.pow(1 - norm, 1.35) * 0.80;

  return {
    rumbleGain: Number((0.055 + proximity * 0.14).toFixed(4)),
    cascadeGain: Number((0.036 + proximity * 0.12).toFixed(4)),
    sprayGain: Number((0.006 + proximity * 0.032).toFixed(4)),
    babbleGain: Number((0.012 + proximity * 0.025).toFixed(4)),
    breezeGain: Number((0.024 - proximity * 0.006).toFixed(4)),
    cascadeFilterHz: Math.round(lpMin + proximity * (lpMax - lpMin) * 0.34),
  };
}

/**
 * Generates a natural, woodwind-like Asian Koel ("ku-oo") bout across the 3 living koels.
 */
export function createKoelCallSchedule(
  randA: number,
  randB: number,
  birdCount = 3,
  minIntervalSec = 6.5,
  maxIntervalSec = 13.0
): KoelCallBout {
  const safeA = Math.max(0, Math.min(0.999, randA));
  const safeB = Math.max(0, Math.min(0.999, randB));
  const nextIntervalSec = minIntervalSec + safeA * Math.max(0.5, maxIntervalSec - minIntervalSec);
  const birdIndex = Math.floor(safeB * Math.max(1, birdCount));
  const pulseCount = safeA < 0.35 ? 2 : safeA < 0.84 ? 3 : 4;
  const baseStartHz = 455 + safeB * 40;
  const basePeakHz = 840 + safeA * 105;
  const pulseStepSec = 0.68;
  const totalDurationSec = pulseCount * pulseStepSec + 0.42;

  return {
    birdIndex,
    nextIntervalSec: Number(nextIntervalSec.toFixed(2)),
    pulseCount,
    baseStartHz: Math.round(baseStartHz),
    basePeakHz: Math.round(basePeakHz),
    pulseStepSec,
    totalDurationSec: Number(totalDurationSec.toFixed(2)),
  };
}

/**
 * Accumulates real walking distance along the wet stone path and emits a trigger
 * strictly when crossing `strideMeters` (`0` while stationary).
 */
export function advanceStrideFootstep(
  accumMeters: number,
  moveDx: number,
  moveDz: number,
  strideMeters = 0.72
): StrideAdvanceResult {
  const stepDist = Math.hypot(moveDx, moveDz);
  if (stepDist < 0.002) {
    return { nextAccumMeters: accumMeters, triggered: false };
  }
  const safeStride = Math.max(0.32, Math.min(1.6, strideMeters));
  const next = accumMeters + stepDist;
  if (next >= safeStride) {
    return {
      nextAccumMeters: next % safeStride,
      triggered: true,
    };
  }
  return { nextAccumMeters: next, triggered: false };
}
