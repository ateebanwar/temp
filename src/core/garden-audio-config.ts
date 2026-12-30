export type GardenSoundId =
  | 'waterfall'
  | 'breeze'
  | 'koel'
  | 'pigeon'
  | 'swan'
  | 'sparrow'
  | 'parakeet'
  | 'bulbul'
  | 'sunbird'
  | 'birdWings'
  | 'frog'
  | 'wetFootsteps';

export type GardenSoundSourceMode = 'synth' | 'file';

export interface GardenSoundConfig {
  readonly enabled: boolean;
  readonly sourceMode: GardenSoundSourceMode;
  readonly audioUrls: readonly string[];
  readonly volumeDb: number;
  readonly volumeLinear?: number;
  readonly loop: boolean;
  readonly minDistance?: number;
  readonly maxDistance?: number;
  readonly lowpassMinHz?: number;
  readonly lowpassMaxHz?: number;
  readonly intervalMinSec?: number;
  readonly intervalMaxSec?: number;
  readonly playbackRateJitter?: number;
  readonly stereoPan?: boolean;
  readonly triggerDistance?: number;
  readonly cooldownSec?: number;
  readonly strideMeters?: number;
  readonly puddleBoostDb?: number;
}

export interface GardenAudioManifest {
  readonly schemaVersion: number;
  readonly roomTitle: string;
  readonly audioBaseUrl: string;
  readonly masterVolumeDb: number;
  readonly fadeInMs: number;
  readonly fadeOutMs: number;
  readonly sounds: Readonly<Record<GardenSoundId, GardenSoundConfig>>;
}

export const GARDEN_SOUND_IDS: readonly GardenSoundId[] = [
  'waterfall',
  'breeze',
  'koel',
  'pigeon',
  'swan',
  'sparrow',
  'parakeet',
  'bulbul',
  'sunbird',
  'birdWings',
  'frog',
  'wetFootsteps',
];

export const DEFAULT_GARDEN_AUDIO_MANIFEST: GardenAudioManifest = {
  schemaVersion: 1,
  roomTitle: 'Ú¯Ù„Ø´Ù†Ù Ú¯Ù„Ø§Ø¨',
  audioBaseUrl: '',
  masterVolumeDb: 0,
  fadeInMs: 450,
  fadeOutMs: 400,
  sounds: {
    waterfall: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/waterfall.mp3'],
      volumeDb: -17,
      loop: true,
      minDistance: 2.2,
      maxDistance: 18.0,
      lowpassMinHz: 950,
      lowpassMaxHz: 4200,
    },
    breeze: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/breeze.mp3'],
      volumeDb: -22,
      loop: true,
    },
    koel: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/koel-call.mp3'],
      volumeDb: -12,
      loop: false,
      intervalMinSec: 6.5,
      intervalMaxSec: 13.0,
      playbackRateJitter: 0.06,
      stereoPan: true,
    },
    pigeon: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/pigeon-coo.mp3'],
      volumeDb: -16,
      loop: false,
      intervalMinSec: 7.0,
      intervalMaxSec: 15.0,
      playbackRateJitter: 0.08,
      stereoPan: true,
    },
    swan: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/swan-call.mp3'],
      volumeDb: -19,
      loop: false,
      intervalMinSec: 11.0,
      intervalMaxSec: 24.0,
      playbackRateJitter: 0.05,
      stereoPan: true,
    },
    sparrow: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/sparrow-chirp.mp3'],
      volumeDb: -14,
      loop: false,
      intervalMinSec: 2.8,
      intervalMaxSec: 7.5,
      playbackRateJitter: 0.14,
      stereoPan: true,
    },
    parakeet: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/parakeet-call.mp3'],
      volumeDb: -15,
      loop: false,
      intervalMinSec: 5.5,
      intervalMaxSec: 12.0,
      playbackRateJitter: 0.1,
      stereoPan: true,
    },
    bulbul: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/bulbul-song.mp3'],
      volumeDb: -14,
      loop: false,
      intervalMinSec: 4.8,
      intervalMaxSec: 10.5,
      playbackRateJitter: 0.08,
      stereoPan: true,
    },
    sunbird: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/sunbird-trill.mp3'],
      volumeDb: -17,
      loop: false,
      intervalMinSec: 4.2,
      intervalMaxSec: 9.2,
      playbackRateJitter: 0.12,
      stereoPan: true,
    },
    birdWings: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/bird-wings.mp3'],
      volumeDb: -15,
      loop: false,
      triggerDistance: 6.5,
      cooldownSec: 1.6,
      playbackRateJitter: 0.12,
      stereoPan: true,
    },
    frog: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: ['/gulshan-e-gulab/audio/frog-croak.mp3'],
      volumeDb: -14,
      loop: false,
      intervalMinSec: 3.5,
      intervalMaxSec: 8.5,
      playbackRateJitter: 0.12,
      stereoPan: true,
    },
    wetFootsteps: {
      enabled: true,
      sourceMode: 'synth',
      audioUrls: [
        '/gulshan-e-gulab/audio/wet-step-1.mp3',
        '/gulshan-e-gulab/audio/wet-step-2.mp3',
        '/gulshan-e-gulab/audio/wet-step-3.mp3',
      ],
      volumeDb: -10,
      loop: false,
      strideMeters: 0.72,
      puddleBoostDb: 3.5,
      playbackRateJitter: 0.1,
    },
  },
};

function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

/**
 * Pure decibel-to-linear gain conversion (`-60 dB` mutes cleanly to `0`, clamped to `[-60, +6] dB`).
 */
export function dbToLinearGain(db: number): number {
  if (!Number.isFinite(db)) return 0;
  const clamped = clampNum(db, -60, 6);
  if (clamped <= -60) return 0;
  return clampNum(Math.pow(10, clamped / 20), 0, 2.0);
}

/**
 * Computes effective linear gain combining per-sound `volumeDb` (or explicit `volumeLinear` override)
 * with `masterVolumeDb`, plus optional extra dB boost (e.g., `puddleBoostDb`).
 */
export function computeEffectiveSoundGain(
  sound: Pick<GardenSoundConfig, 'enabled' | 'volumeDb' | 'volumeLinear'>,
  masterVolumeDb: number,
  extraBoostDb = 0
): number {
  if (!sound.enabled) return 0;
  const masterGain = dbToLinearGain(masterVolumeDb);
  const boostMult = extraBoostDb !== 0 ? dbToLinearGain(extraBoostDb) : 1;
  if (typeof sound.volumeLinear === 'number' && Number.isFinite(sound.volumeLinear)) {
    return clampNum(sound.volumeLinear * masterGain * boostMult, 0, 2.0);
  }
  return clampNum(dbToLinearGain(sound.volumeDb) * masterGain * boostMult, 0, 2.0);
}

import { normalizeLocalAudioUrl } from './audio/local-audio-path';

export function resolveGardenAudioUrl(
  rawUrl: string,
  configBaseUrl: string,
  envBaseUrl?: string
): string {
  return normalizeLocalAudioUrl(rawUrl, {
    baseUrl: envBaseUrl?.trim() || configBaseUrl?.trim() || '',
  });
}

export function normalizeGardenAudioManifest(raw: unknown): GardenAudioManifest {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_GARDEN_AUDIO_MANIFEST;
  }
  const rec = raw as Record<string, unknown>;
  const rawSounds =
    rec.sounds && typeof rec.sounds === 'object'
      ? (rec.sounds as Record<string, unknown>)
      : {};

  const normalizedSounds = {} as Record<GardenSoundId, GardenSoundConfig>;
  for (const id of GARDEN_SOUND_IDS) {
    const def = DEFAULT_GARDEN_AUDIO_MANIFEST.sounds[id];
    const item =
      rawSounds[id] && typeof rawSounds[id] === 'object'
        ? (rawSounds[id] as Record<string, unknown>)
        : {};

    const urls = Array.isArray(item.audioUrls)
      ? item.audioUrls.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      : [...def.audioUrls];

    const minInt =
      typeof item.intervalMinSec === 'number' && Number.isFinite(item.intervalMinSec)
        ? Math.max(0.4, item.intervalMinSec)
        : def.intervalMinSec;
    const maxInt =
      typeof item.intervalMaxSec === 'number' && Number.isFinite(item.intervalMaxSec)
        ? Math.max(minInt ?? 0.5, item.intervalMaxSec)
        : def.intervalMaxSec;

    normalizedSounds[id] = {
      enabled: typeof item.enabled === 'boolean' ? item.enabled : def.enabled,
      sourceMode: item.sourceMode === 'file' ? 'file' : 'synth',
      audioUrls: urls.length > 0 ? urls : [...def.audioUrls],
      volumeDb:
        typeof item.volumeDb === 'number' && Number.isFinite(item.volumeDb)
          ? clampNum(item.volumeDb, -60, 6)
          : def.volumeDb,
      volumeLinear:
        typeof item.volumeLinear === 'number' && Number.isFinite(item.volumeLinear)
          ? clampNum(item.volumeLinear, 0, 2.0)
          : undefined,
      loop: typeof item.loop === 'boolean' ? item.loop : def.loop,
      minDistance:
        typeof item.minDistance === 'number' && Number.isFinite(item.minDistance)
          ? clampNum(item.minDistance, 0.5, 25)
          : def.minDistance,
      maxDistance:
        typeof item.maxDistance === 'number' && Number.isFinite(item.maxDistance)
          ? clampNum(item.maxDistance, 2.0, 45)
          : def.maxDistance,
      lowpassMinHz:
        typeof item.lowpassMinHz === 'number' && Number.isFinite(item.lowpassMinHz)
          ? clampNum(item.lowpassMinHz, 200, 12000)
          : def.lowpassMinHz,
      lowpassMaxHz:
        typeof item.lowpassMaxHz === 'number' && Number.isFinite(item.lowpassMaxHz)
          ? clampNum(item.lowpassMaxHz, 400, 18000)
          : def.lowpassMaxHz,
      intervalMinSec: minInt,
      intervalMaxSec: maxInt,
      playbackRateJitter:
        typeof item.playbackRateJitter === 'number' && Number.isFinite(item.playbackRateJitter)
          ? clampNum(item.playbackRateJitter, 0, 0.45)
          : def.playbackRateJitter,
      stereoPan: typeof item.stereoPan === 'boolean' ? item.stereoPan : def.stereoPan,
      triggerDistance:
        typeof item.triggerDistance === 'number' && Number.isFinite(item.triggerDistance)
          ? clampNum(item.triggerDistance, 1.5, 20)
          : def.triggerDistance,
      cooldownSec:
        typeof item.cooldownSec === 'number' && Number.isFinite(item.cooldownSec)
          ? clampNum(item.cooldownSec, 0.3, 15)
          : def.cooldownSec,
      strideMeters:
        typeof item.strideMeters === 'number' && Number.isFinite(item.strideMeters)
          ? clampNum(item.strideMeters, 0.28, 2.0)
          : def.strideMeters,
      puddleBoostDb:
        typeof item.puddleBoostDb === 'number' && Number.isFinite(item.puddleBoostDb)
          ? clampNum(item.puddleBoostDb, -12, 12)
          : def.puddleBoostDb,
    };
  }

  return {
    schemaVersion:
      typeof rec.schemaVersion === 'number' && Number.isFinite(rec.schemaVersion)
        ? rec.schemaVersion
        : 1,
    roomTitle:
      typeof rec.roomTitle === 'string' && rec.roomTitle.trim().length > 0
        ? rec.roomTitle.trim()
        : DEFAULT_GARDEN_AUDIO_MANIFEST.roomTitle,
    audioBaseUrl:
      typeof rec.audioBaseUrl === 'string' ? rec.audioBaseUrl.trim() : '',
    masterVolumeDb:
      typeof rec.masterVolumeDb === 'number' && Number.isFinite(rec.masterVolumeDb)
        ? clampNum(rec.masterVolumeDb, -60, 6)
        : 0,
    fadeInMs:
      typeof rec.fadeInMs === 'number' && Number.isFinite(rec.fadeInMs)
        ? clampNum(rec.fadeInMs, 50, 4000)
        : DEFAULT_GARDEN_AUDIO_MANIFEST.fadeInMs,
    fadeOutMs:
      typeof rec.fadeOutMs === 'number' && Number.isFinite(rec.fadeOutMs)
        ? clampNum(rec.fadeOutMs, 50, 4000)
        : DEFAULT_GARDEN_AUDIO_MANIFEST.fadeOutMs,
    sounds: normalizedSounds,
  };
}
