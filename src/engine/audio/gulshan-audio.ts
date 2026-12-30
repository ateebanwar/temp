import { fetchPublicJson } from '@core/public-json-cache';
import {
  DEFAULT_GARDEN_AUDIO_MANIFEST,
  computeEffectiveSoundGain,
  normalizeGardenAudioManifest,
  resolveGardenAudioUrl,
  type GardenAudioManifest,
  type GardenSoundId,
} from '@core/garden-audio-config';
import {
  computeWaterfallSoundParams,
  createKoelCallSchedule,
} from '@core/garden-audio-curves';
import type { NodeLifecycleCallbacks } from '@/components/room/room-types';

export type GulshanAudioReactionKind =
  | 'koel'
  | 'pigeon'
  | 'swan'
  | 'sparrow'
  | 'parakeet'
  | 'bulbul'
  | 'sunbird'
  | 'frog'
  | 'birdWings'
  | 'waterRipple'
  | 'climaxChime'
  | 'climaxChorus';

export interface GulshanAudioScape {
  readonly isActive: () => boolean;
  readonly getManifest: () => GardenAudioManifest;
  setActive(active: boolean, waterfallDistM?: number, envelope01?: number): void;
  setWaterfallDistance(distM: number, envelope01?: number): void;
  setVisualCallbacks(cbs: {
    onKoelPulse?: ((birdIndex: number, durationSec: number) => void) | null;
    onFrogCroak?: ((frogIndex: number, durationSec: number) => void) | null;
    onSongbirdChirp?: ((birdIndex: number, durationSec: number) => void) | null;
  }): void;
  setKoelPulseCallback(cb: ((birdIndex: number, durationSec: number) => void) | null): void;
  triggerBirdWingFlyby(pan?: number): void;
  triggerWetFootstep(inPuddle: boolean, pan?: number): void;
  triggerReaction(
    kind: GulshanAudioReactionKind,
    pan?: number,
    index?: number
  ): void;
  setPaused(paused: boolean): void;
  dispose(): void;
}

function createPinkBrownNoiseBuffer(ctx: AudioContext, durationSec = 4.5): AudioBuffer {
  const sr = ctx.sampleRate || 44100;
  const sampleCount = Math.max(2048, Math.floor(sr * durationSec));
  const buffer = ctx.createBuffer(2, sampleCount, sr);
  let seedL = 0x72a31c;
  let seedR = 0x39e84b;
  const nextRand = (ch: number) => {
    if (ch === 0) {
      seedL = (seedL * 1664525 + 1013904223) >>> 0;
      return (seedL / 0xffffffff) * 2 - 1;
    }
    seedR = (seedR * 1664525 + 1013904223) >>> 0;
    return (seedR / 0xffffffff) * 2 - 1;
  };

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let brown = 0;
    for (let i = 0; i < sampleCount; i += 1) {
      const w = nextRand(ch);
      b0 = 0.997 * b0 + w * 0.085;
      b1 = 0.962 * b1 + w * 0.245;
      b2 = 0.58 * b2 + w * 0.72;
      const pink = (b0 + b1 + b2 + w * 0.14) * 0.13;
      brown = (brown + 0.022 * w) / 1.022;
      data[i] = Math.max(-0.92, Math.min(0.92, pink * 0.62 + brown * 1.32));
    }
    const fadeSamples = Math.min(Math.floor(sr * 0.2), Math.floor(sampleCount / 8));
    for (let i = 0; i < fadeSamples; i += 1) {
      const tailIdx = sampleCount - fadeSamples + i;
      const mix = i / fadeSamples;
      const blended = data[tailIdx]! * (1 - mix) + data[i]! * mix;
      data[i] = blended * mix;
      data[tailIdx] = blended * (1 - mix);
    }
  }
  return buffer;
}

function safeDisconnect(node: AudioNode | null): void {
  if (!node) return;
  try {
    node.disconnect();
  } catch {
    // Ignore disconnected nodes.
  }
}

function safeStop(node: AudioScheduledSourceNode | null): void {
  if (!node) return;
  try {
    node.stop();
  } catch {
    // Ignore stopped nodes.
  }
}

/**
 * JSON-configurable spatial soundscape strictly scoped to Gulshan-e-Gulab (`ROOM_5`):
 * Reads `/data/garden-audio.json` (`volumeDb`, `masterVolumeDb`, `sourceMode: 'synth' | 'file'`, `audioUrls`).
 * Includes softer waterfall/breeze, 3 woodwind Koels, Pigeon coos, Swans, Sparrow chirps,
 * proximity stereo Bird-Wing flybys, Frog croaks synced with throat-sac visuals, and Stride-synced Wet Footsteps.
 */
export function createGulshanAudioScape(
  ctx: AudioContext,
  targetBus: AudioNode,
  callbacks: NodeLifecycleCallbacks
): GulshanAudioScape {
  let manifest: GardenAudioManifest = DEFAULT_GARDEN_AUDIO_MANIFEST;
  let manifestLoaded = false;

  let started = false;
  let active = false;
  let paused = false;
  let disposed = false;
  let currentDistM = 14;
  let currentEnvelope01 = 0;

  let dropletTimer: ReturnType<typeof setTimeout> | null = null;
  let koelTimer: ReturnType<typeof setTimeout> | null = null;
  let pigeonTimer: ReturnType<typeof setTimeout> | null = null;
  let swanTimer: ReturnType<typeof setTimeout> | null = null;
  let sparrowTimer: ReturnType<typeof setTimeout> | null = null;
  let parakeetTimer: ReturnType<typeof setTimeout> | null = null;
  let bulbulTimer: ReturnType<typeof setTimeout> | null = null;
  let sunbirdTimer: ReturnType<typeof setTimeout> | null = null;
  let frogTimer: ReturnType<typeof setTimeout> | null = null;

  let koelPulseCb: ((birdIndex: number, durationSec: number) => void) | null = null;
  let frogCroakCb: ((frogIndex: number, durationSec: number) => void) | null = null;
  let songbirdChirpCb: ((birdIndex: number, durationSec: number) => void) | null = null;
  const ephemeralCleanups = new Set<() => void>();
  const climaxTimers = new Set<ReturnType<typeof setTimeout>>();

  let lastWingTriggerAtMs = 0;
  let roundRobinCursor = 0;

  // Cached decoded user-supplied audio buffers (when sourceMode === "file")
  const bufferCache = new Map<string, AudioBuffer | null>();
  const pendingFetches = new Set<string>();
  const missingLogged = new Set<string>();

  let gulshanBus: GainNode | null = null;
  let sharedNoiseBuf: AudioBuffer | null = null;
  let waterSource: AudioBufferSourceNode | null = null;
  let waterFileSource: AudioBufferSourceNode | null = null;
  let waterFileFilter: BiquadFilterNode | null = null;
  let waterFileGain: GainNode | null = null;
  let rumbleLowpass: BiquadFilterNode | null = null;
  let rumbleGain: GainNode | null = null;
  let streamBandpass: BiquadFilterNode | null = null;
  let streamGain: GainNode | null = null;
  let sprayBandpass: BiquadFilterNode | null = null;
  let sprayGain: GainNode | null = null;
  let breezeBandpass: BiquadFilterNode | null = null;
  let breezeGain: GainNode | null = null;
  let streamLfo: OscillatorNode | null = null;
  let streamLfoDepth: GainNode | null = null;

  let prng = 0x918273;
  const nextRand01 = () => {
    prng = (prng * 1664525 + 1013904223) >>> 0;
    return prng / 0xffffffff;
  };

  function getEnvBaseUrl(): string {
    return typeof process !== 'undefined'
      ? (process.env.NEXT_PUBLIC_GARDEN_AUDIO_BASE_URL ?? '')
      : '';
  }

  function loadAudioManifestOnce(): void {
    if (manifestLoaded || disposed || typeof fetch !== 'function') return;
    manifestLoaded = true;
    void fetchPublicJson('/gulshan-e-gulab/data/garden-audio.json')
      .then((raw) => {
        if (!disposed && raw) {
          manifest = normalizeGardenAudioManifest(raw);
          if (started) {
            applySpatialWaterfallParams(currentDistM);
            prefetchConfiguredFiles();
          }
        }
      })
      .catch(() => {
        // Safely retain DEFAULT_GARDEN_AUDIO_MANIFEST
      });
  }

  function fetchAudioBufferForUrl(rawUrl: string): AudioBuffer | null {
    const url = resolveGardenAudioUrl(rawUrl, manifest.audioBaseUrl, getEnvBaseUrl());
    if (!url) return null;
    if (bufferCache.has(url)) return bufferCache.get(url) ?? null;
    if (pendingFetches.has(url) || typeof fetch !== 'function') return null;

    pendingFetches.add(url);
    void fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab && !disposed ? ctx.decodeAudioData(ab) : null))
      .then((decoded) => {
        if (!disposed) {
          bufferCache.set(url, decoded);
        }
      })
      .catch(() => {
        bufferCache.set(url, null);
        if (!missingLogged.has(url) && typeof process !== 'undefined' && process.env.NODE_ENV === 'development') {
          missingLogged.add(url);
          console.info(`[GulshanAudio] Optional file "${url}" unavailable; seamlessly using synth fallback.`);
        }
      })
      .finally(() => {
        pendingFetches.delete(url);
      });
    return null;
  }

  function prefetchConfiguredFiles(): void {
    for (const cfg of Object.values(manifest.sounds)) {
      if (cfg.enabled && cfg.sourceMode === 'file') {
        for (const u of cfg.audioUrls) {
          fetchAudioBufferForUrl(u);
        }
      }
    }
  }

  function tryPlayConfiguredFile(
    soundId: GardenSoundId,
    pan: number,
    extraBoostDb = 0
  ): boolean {
    if (!gulshanBus || disposed) return false;
    const cfg = manifest.sounds[soundId];
    if (!cfg.enabled || cfg.sourceMode !== 'file' || cfg.audioUrls.length === 0) return false;

    const chosenRaw = cfg.audioUrls[roundRobinCursor % cfg.audioUrls.length]!;
    roundRobinCursor += 1;
    const buf = fetchAudioBufferForUrl(chosenRaw);
    if (!buf) return false;

    const gainVal = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb, extraBoostDb);
    if (gainVal <= 0.0001) return true;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const jitter = cfg.playbackRateJitter ?? 0;
    if (jitter > 0) {
      src.playbackRate.setValueAtTime(1 + (nextRand01() * 2 - 1) * jitter, now);
    }

    const gNode = ctx.createGain();
    gNode.gain.setValueAtTime(gainVal, now);
    src.connect(gNode);

    const usePan = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function';
    const panner = usePan ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, pan)), now);
      gNode.connect(panner);
      panner.connect(gulshanBus);
    } else {
      gNode.connect(gulshanBus);
    }
    const count = panner ? 3 : 2;
    callbacks.onNodesCreated(count);

    let cleaned = false;
    let safety: ReturnType<typeof setTimeout> | null = null;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (safety !== null) clearTimeout(safety);
      ephemeralCleanups.delete(cleanup);
      safeDisconnect(src);
      safeDisconnect(gNode);
      safeDisconnect(panner);
      callbacks.onNodesDisposed(count);
    };
    ephemeralCleanups.add(cleanup);
    src.onended = cleanup;
    safety = setTimeout(cleanup, Math.ceil((buf.duration + 0.3) * 1000));
    src.start(now);
    return true;
  }

  function registerTempNodes(nodes: (AudioNode | null)[], maxMs: number, primary: AudioScheduledSourceNode): void {
    const valid = nodes.filter((n): n is AudioNode => n !== null);
    callbacks.onNodesCreated(valid.length);
    let cleaned = false;
    let safety: ReturnType<typeof setTimeout> | null = null;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (safety !== null) clearTimeout(safety);
      ephemeralCleanups.delete(cleanup);
      for (const n of valid) safeDisconnect(n);
      callbacks.onNodesDisposed(valid.length);
    };
    ephemeralCleanups.add(cleanup);
    primary.onended = cleanup;
    safety = setTimeout(cleanup, maxMs);
  }

  function clearTimers(): void {
    for (const ref of [
      dropletTimer,
      koelTimer,
      pigeonTimer,
      swanTimer,
      sparrowTimer,
      parakeetTimer,
      bulbulTimer,
      sunbirdTimer,
      frogTimer,
    ]) {
      if (ref !== null) clearTimeout(ref);
    }
    dropletTimer = null;
    koelTimer = null;
    pigeonTimer = null;
    swanTimer = null;
    sparrowTimer = null;
    parakeetTimer = null;
    bulbulTimer = null;
    sunbirdTimer = null;
    frogTimer = null;
    for (const ct of Array.from(climaxTimers)) clearTimeout(ct);
    climaxTimers.clear();
  }

  function applySpatialWaterfallParams(distM: number): void {
    currentDistM = Math.max(1.2, Math.min(28, Number.isFinite(distM) ? distM : 14));
    if (!ctx || !streamGain || !rumbleGain || !streamBandpass || !sprayGain || !breezeGain) return;
    const wfCfg = manifest.sounds.waterfall;
    const brCfg = manifest.sounds.breeze;
    const wfScale = computeEffectiveSoundGain(wfCfg, manifest.masterVolumeDb);
    const brScale = computeEffectiveSoundGain(brCfg, manifest.masterVolumeDb);
    const p = computeWaterfallSoundParams(currentDistM, {
      minDistance: wfCfg.minDistance,
      maxDistance: wfCfg.maxDistance,
      lowpassMinHz: wfCfg.lowpassMinHz,
      lowpassMaxHz: wfCfg.lowpassMaxHz,
    });
    const now = ctx.currentTime;

    let usingWaterfallFile = false;
    if (wfCfg.enabled && wfCfg.sourceMode === 'file' && wfCfg.audioUrls.length > 0 && gulshanBus) {
      const wfBuf = fetchAudioBufferForUrl(wfCfg.audioUrls[0]!);
      if (wfBuf) {
        usingWaterfallFile = true;
        if (!waterFileSource) {
          waterFileSource = ctx.createBufferSource();
          waterFileSource.buffer = wfBuf;
          waterFileSource.loop = wfCfg.loop;
          waterFileFilter = ctx.createBiquadFilter();
          waterFileFilter.type = 'lowpass';
          waterFileGain = ctx.createGain();
          waterFileGain.gain.setValueAtTime(0.0001, now);
          waterFileSource.connect(waterFileFilter);
          waterFileFilter.connect(waterFileGain);
          waterFileGain.connect(gulshanBus);
          waterFileSource.start(now);
          callbacks.onNodesCreated(3);
        }
        const proximity = Math.max(0.18, Math.min(1.0, (p.cascadeGain - 0.036) / 0.12));
        waterFileFilter?.frequency.setTargetAtTime(
          (wfCfg.lowpassMinHz ?? 950) + proximity * ((wfCfg.lowpassMaxHz ?? 4200) - (wfCfg.lowpassMinHz ?? 950)),
          now,
          0.25
        );
        waterFileGain?.gain.setTargetAtTime(wfScale * (0.28 + 0.72 * proximity), now, 0.25);
      }
    }

    const synthMul = usingWaterfallFile ? 0.0 : 1.0;
    rumbleGain.gain.setTargetAtTime(p.rumbleGain * wfScale * 1.45 * synthMul, now, 0.24);
    streamGain.gain.setTargetAtTime(p.cascadeGain * wfScale * 1.35 * synthMul, now, 0.22);
    sprayGain.gain.setTargetAtTime(p.sprayGain * wfScale * 1.1 * synthMul, now, 0.22);
    breezeGain.gain.setTargetAtTime(p.breezeGain * brScale * 2.2, now, 0.35);
    streamBandpass.frequency.setTargetAtTime(p.cascadeFilterHz, now, 0.28);
  }

  function spawnWaterDroplet(): void {
    if (disposed || paused || !active || !ctx || !gulshanBus) return;
    const wfScale = computeEffectiveSoundGain(manifest.sounds.waterfall, manifest.masterVolumeDb);
    if (wfScale <= 0.001) return;

    const now = ctx.currentTime;
    const baseHz = 1050 + nextRand01() * 1250;
    const peakGain = (0.018 + nextRand01() * 0.018) * wfScale;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 0.72, now + 0.068);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(baseHz * 0.9, now);
    filter.Q.setValueAtTime(6.5, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(filter);
    filter.connect(gain);
    if (panner) {
      panner.pan.setValueAtTime((nextRand01() - 0.5) * 0.72, now);
      gain.connect(panner);
      panner.connect(gulshanBus);
    } else {
      gain.connect(gulshanBus);
    }
    registerTempNodes([osc, filter, gain, panner], 250, osc);
    osc.start(now);
    osc.stop(now + 0.125);
  }

  function spawnKoelCallBout(): void {
    if (disposed || paused || !active || !ctx || !gulshanBus || currentEnvelope01 < 0.25) return;
    const cfg = manifest.sounds.koel;
    if (!cfg.enabled) return;

    const bout = createKoelCallSchedule(
      nextRand01(),
      nextRand01(),
      3,
      cfg.intervalMinSec ?? 6.5,
      cfg.intervalMaxSec ?? 13.0
    );
    koelPulseCb?.(bout.birdIndex, bout.totalDurationSec);

    const panVal = [-0.46, 0.44, -0.14][bout.birdIndex % 3] ?? 0;
    if (tryPlayConfiguredFile('koel', panVal)) return;

    const gainMul = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb);
    if (gainMul <= 0.001) return;

    // Softer organic woody flute-like koel "ku-oo" with subtle warm breath vibrato
    for (let i = 0; i < bout.pulseCount; i += 1) {
      const t0 = ctx.currentTime + i * bout.pulseStepSec;
      const pitchStep = 1 + i * 0.06;
      const startHz = bout.baseStartHz * pitchStep;
      const peakHz = bout.basePeakHz * pitchStep;

      const osc1 = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      const masterG = ctx.createGain();
      const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(startHz, t0);
      osc1.frequency.exponentialRampToValueAtTime(startHz * 1.10, t0 + 0.12);
      osc1.frequency.exponentialRampToValueAtTime(peakHz, t0 + 0.40);
      osc1.frequency.exponentialRampToValueAtTime(peakHz * 0.93, t0 + 0.56);

      vib.type = 'sine';
      vib.frequency.setValueAtTime(6.2, t0);
      vibG.gain.setValueAtTime(7.5, t0);
      vib.connect(vibG);
      vibG.connect(osc1.frequency);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1650, t0);
      lp.Q.setValueAtTime(0.8, t0);

      const amp = (0.095 + i * 0.014) * gainMul;
      masterG.gain.setValueAtTime(0.0001, t0);
      masterG.gain.linearRampToValueAtTime(amp * 0.52, t0 + 0.05);
      masterG.gain.linearRampToValueAtTime(amp * 0.28, t0 + 0.14);
      masterG.gain.linearRampToValueAtTime(amp, t0 + 0.28);
      masterG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.58);

      osc1.connect(lp);
      lp.connect(masterG);
      if (panner) {
        panner.pan.setValueAtTime(panVal, t0);
        masterG.connect(panner);
        panner.connect(gulshanBus);
      } else {
        masterG.connect(gulshanBus);
      }
      registerTempNodes([osc1, vib, vibG, lp, masterG, panner], (i * bout.pulseStepSec + 0.72) * 1000, osc1);
      osc1.start(t0);
      vib.start(t0);
      osc1.stop(t0 + 0.60);
      vib.stop(t0 + 0.60);
    }
  }

  function spawnPigeonCoo(): void {
    if (disposed || paused || !active || !ctx || !gulshanBus || currentEnvelope01 < 0.25) return;
    const cfg = manifest.sounds.pigeon;
    if (!cfg.enabled) return;
    const pan = (nextRand01() - 0.5) * 1.1;
    if (tryPlayConfiguredFile('pigeon', pan)) return;

    const gainMul = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb);
    if (gainMul <= 0.001) return;

    // Rhythmic soft throaty "goo-gu-goo" pigeon coo (~245-290 Hz gentle vibrato)
    const syllables = [
      { delay: 0, dur: 0.22, f0: 255, f1: 278, amp: 0.10 },
      { delay: 0.28, dur: 0.13, f0: 242, f1: 252, amp: 0.075 },
      { delay: 0.46, dur: 0.32, f0: 262, f1: 292, amp: 0.11 },
    ];
    for (const s of syllables) {
      const t0 = ctx.currentTime + s.delay;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(s.f0, t0);
      osc.frequency.exponentialRampToValueAtTime(s.f1, t0 + s.dur);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(24, t0);
      lfoG.gain.setValueAtTime(0.03 * gainMul, t0);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(s.amp * gainMul, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + s.dur);
      lfo.connect(lfoG);
      lfoG.connect(g.gain);

      osc.connect(lp);
      lp.connect(g);
      if (panner) {
        panner.pan.setValueAtTime(pan, t0);
        g.connect(panner);
        panner.connect(gulshanBus);
      } else {
        g.connect(gulshanBus);
      }
      registerTempNodes([osc, lfo, lfoG, lp, g, panner], (s.delay + s.dur + 0.2) * 1000, osc);
      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + s.dur + 0.02);
      lfo.stop(t0 + s.dur + 0.02);
    }
  }

  function spawnSwanCall(): void {
    if (disposed || paused || !active || !ctx || !gulshanBus || currentEnvelope01 < 0.25) return;
    const cfg = manifest.sounds.swan;
    if (!cfg.enabled) return;
    const pan = (nextRand01() - 0.5) * 0.55;
    if (tryPlayConfiguredFile('swan', pan)) return;

    const gainMul = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb);
    if (gainMul <= 0.001) return;

    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, t0);
    osc.frequency.exponentialRampToValueAtTime(415, t0 + 0.14);
    osc.frequency.exponentialRampToValueAtTime(295, t0 + 0.44);

    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(780, t0);
    lp.Q.setValueAtTime(2.6, t0);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.08 * gainMul, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.46);

    osc.connect(lp);
    lp.connect(g);
    if (panner) {
      panner.pan.setValueAtTime(pan, t0);
      g.connect(panner);
      panner.connect(gulshanBus);
    } else {
      g.connect(gulshanBus);
    }
    registerTempNodes([osc, lp, g, panner], 650, osc);
    osc.start(t0);
    osc.stop(t0 + 0.48);
  }

  function spawnSparrowChirp(): void {
    if (disposed || paused || !active || !ctx || !gulshanBus || currentEnvelope01 < 0.25) return;
    const cfg = manifest.sounds.sparrow;
    if (!cfg.enabled) return;
    const birdIdx = Math.floor(nextRand01() * 10);
    const pan = (nextRand01() - 0.5) * 1.4;
    songbirdChirpCb?.(birdIdx, 0.45);
    if (tryPlayConfiguredFile('sparrow', pan)) return;

    const gainMul = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb);
    if (gainMul <= 0.001) return;

    const noteCount = nextRand01() > 0.45 ? 3 : 2;
    for (let i = 0; i < noteCount; i += 1) {
      const t0 = ctx.currentTime + i * 0.13;
      const baseHz = 2350 + nextRand01() * 1450;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseHz, t0);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.38, t0 + 0.045);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.92, t0 + 0.09);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.068 * gainMul, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);

      osc.connect(g);
      if (panner) {
        panner.pan.setValueAtTime(pan, t0);
        g.connect(panner);
        panner.connect(gulshanBus);
      } else {
        g.connect(gulshanBus);
      }
      registerTempNodes([osc, g, panner], (i * 0.13 + 0.22) * 1000, osc);
      osc.start(t0);
      osc.stop(t0 + 0.105);
    }
  }

  function spawnFrogCroak(): void {
    if (disposed || paused || !active || !ctx || !gulshanBus || currentEnvelope01 < 0.25) return;
    const cfg = manifest.sounds.frog;
    if (!cfg.enabled) return;
    const frogIdx = Math.floor(nextRand01() * 7);
    const pan = (frogIdx % 2 === 0 ? -1 : 1) * (0.25 + nextRand01() * 0.45);
    frogCroakCb?.(frogIdx, 0.55);
    if (tryPlayConfiguredFile('frog', pan)) return;

    const gainMul = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb);
    if (gainMul <= 0.001) return;

    // Dual-grain earthy resonant "ribbit / tarr-tarr" croak
    for (let gIdx = 0; gIdx < 2; gIdx += 1) {
      const t0 = ctx.currentTime + gIdx * 0.18;
      const dur = gIdx === 0 ? 0.11 : 0.19;
      const osc = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modG = ctx.createGain();
      const bp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145 + gIdx * 24, t0);
      osc.frequency.linearRampToValueAtTime(210 + gIdx * 32, t0 + dur);

      mod.type = 'square';
      mod.frequency.setValueAtTime(34, t0);
      modG.gain.setValueAtTime(0.08 * gainMul, t0);
      mod.connect(modG);
      modG.connect(gain.gain);

      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420 + nextRand01() * 90, t0);
      bp.Q.setValueAtTime(4.2, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.16 * gainMul, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(bp);
      bp.connect(gain);
      if (panner) {
        panner.pan.setValueAtTime(pan, t0);
        gain.connect(panner);
        panner.connect(gulshanBus);
      } else {
        gain.connect(gulshanBus);
      }
      registerTempNodes([osc, mod, modG, bp, gain, panner], (gIdx * 0.18 + dur + 0.18) * 1000, osc);
      osc.start(t0);
      mod.start(t0);
      osc.stop(t0 + dur + 0.02);
      mod.stop(t0 + dur + 0.02);
    }
  }

  function triggerBirdWingFlyby(pan = 0): void {
    if (disposed || paused || !active || !ctx || !gulshanBus || currentEnvelope01 < 0.25) return;
    const cfg = manifest.sounds.birdWings;
    if (!cfg.enabled) return;
    const nowMs = Date.now();
    const cooldownMs = (cfg.cooldownSec ?? 1.6) * 1000;
    if (nowMs - lastWingTriggerAtMs < cooldownMs) return;
    lastWingTriggerAtMs = nowMs;

    if (tryPlayConfiguredFile('birdWings', pan)) return;
    const gainMul = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb);
    if (gainMul <= 0.001 || !sharedNoiseBuf) return;

    // Feathered airy "whump-flut-flut" noise pulses matching ~6 Hz wingbeats
    const src = ctx.createBufferSource();
    src.buffer = sharedNoiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, ctx.currentTime);
    bp.Q.setValueAtTime(1.1, ctx.currentTime);
    const gain = ctx.createGain();
    const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

    const t0 = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, t0);
    for (let flap = 0; flap < 4; flap += 1) {
      const fT = t0 + flap * 0.14;
      const env = (1 - flap * 0.18) * 0.24 * gainMul;
      gain.gain.linearRampToValueAtTime(env, fT + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.005 * gainMul + 0.0001, fT + 0.12);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.62);

    src.connect(bp);
    bp.connect(gain);
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, pan)), t0);
      gain.connect(panner);
      panner.connect(gulshanBus);
    } else {
      gain.connect(gulshanBus);
    }
    registerTempNodes([src, bp, gain, panner], 720, src);
    src.start(t0, nextRand01() * 1.5);
    src.stop(t0 + 0.64);
  }

  function triggerWetFootstep(inPuddle: boolean, pan = 0): void {
    if (disposed || paused || !active || !ctx || !gulshanBus || currentEnvelope01 < 0.25) return;
    const cfg = manifest.sounds.wetFootsteps;
    if (!cfg.enabled) return;

    const boostDb = inPuddle ? (cfg.puddleBoostDb ?? 3.5) : 0;
    if (tryPlayConfiguredFile('wetFootsteps', pan, boostDb)) return;

    const gainMul = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb, boostDb);
    if (gainMul <= 0.001 || !sharedNoiseBuf) return;

    const t0 = ctx.currentTime;
    const rateJitter = 1 + (nextRand01() * 2 - 1) * (cfg.playbackRateJitter ?? 0.1);

    // 1. Damp stone heel thud
    const osc = ctx.createOscillator();
    const oscG = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125 * rateJitter, t0);
    osc.frequency.exponentialRampToValueAtTime(54, t0 + 0.075);
    oscG.gain.setValueAtTime(0.0001, t0);
    oscG.gain.linearRampToValueAtTime(0.20 * gainMul, t0 + 0.008);
    oscG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
    osc.connect(oscG);

    // 2. Crisp shallow-water "chhap / splish" filtered splash burst
    const src = ctx.createBufferSource();
    src.buffer = sharedNoiseBuf;
    src.playbackRate.setValueAtTime(rateJitter, t0);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(inPuddle ? 2250 : 1480, t0);
    bp.Q.setValueAtTime(inPuddle ? 0.85 : 1.35, t0);
    const sprG = ctx.createGain();
    sprG.gain.setValueAtTime(0.0001, t0);
    sprG.gain.linearRampToValueAtTime((inPuddle ? 0.34 : 0.16) * gainMul, t0 + 0.014);
    sprG.gain.exponentialRampToValueAtTime(0.0001, t0 + (inPuddle ? 0.24 : 0.12));
    src.connect(bp);
    bp.connect(sprG);

    const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(Math.max(-0.6, Math.min(0.6, pan)), t0);
      oscG.connect(panner);
      sprG.connect(panner);
      panner.connect(gulshanBus);
    } else {
      oscG.connect(gulshanBus);
      sprG.connect(gulshanBus);
    }
    registerTempNodes([osc, oscG, src, bp, sprG, panner], 360, src);
    osc.start(t0);
    src.start(t0, nextRand01() * 2.0);
    osc.stop(t0 + 0.1);
    src.stop(t0 + (inPuddle ? 0.26 : 0.14));
  }

  function scheduleSpeciesTimer(
    minSec: number,
    maxSec: number,
    initialDelayMs: number | null,
    spawnFn: () => void,
    setter: (id: ReturnType<typeof setTimeout> | null) => void,
    getter: () => ReturnType<typeof setTimeout> | null
  ): void {
    if (disposed || paused || !active || getter() !== null) return;
    const ms =
      initialDelayMs ?? Math.round((minSec + nextRand01() * Math.max(0.4, maxSec - minSec)) * 1000);
    setter(
      setTimeout(() => {
        setter(null);
        if (disposed || paused || !active || !ctx || !gulshanBus) return;
        spawnFn();
        scheduleSpeciesTimer(minSec, maxSec, null, spawnFn, setter, getter);
      }, ms)
    );
  }

  function spawnParakeetCall(panOverride?: number): void {
    if (disposed || paused || !active || !ctx || !gulshanBus) return;
    const cfg = manifest.sounds.parakeet;
    if (!cfg.enabled) return;
    const pan = panOverride ?? (cfg.stereoPan !== false ? (nextRand01() * 2 - 1) * 0.72 : 0);
    if (tryPlayConfiguredFile('parakeet', pan)) return;
    const gScale = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb);
    if (gScale <= 0.001) return;

    const bus = gulshanBus;
    const t0 = ctx.currentTime;
    const jitter = 1 + (nextRand01() * 2 - 1) * (cfg.playbackRateJitter ?? 0.1);
    for (let i = 0; i < 2; i += 1) {
      const ts = t0 + i * 0.15;
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime((1620 + i * 240) * jitter, ts);
      osc.frequency.exponentialRampToValueAtTime((2460 + i * 190) * jitter, ts + 0.075);
      osc.frequency.exponentialRampToValueAtTime(1780 * jitter, ts + 0.13);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2080 * jitter, ts);
      bp.Q.setValueAtTime(2.6, ts);
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.linearRampToValueAtTime(0.14 * gScale, ts + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.14);
      const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      osc.connect(bp);
      bp.connect(g);
      if (panner) {
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), ts);
        g.connect(panner);
        panner.connect(bus);
      } else {
        g.connect(bus);
      }
      registerTempNodes([osc, bp, g, panner], 460, osc);
      osc.start(ts);
      osc.stop(ts + 0.15);
    }
  }

  function spawnBulbulSong(panOverride?: number): void {
    if (disposed || paused || !active || !ctx || !gulshanBus) return;
    const cfg = manifest.sounds.bulbul;
    if (!cfg.enabled) return;
    const pan = panOverride ?? (cfg.stereoPan !== false ? (nextRand01() * 2 - 1) * 0.72 : 0);
    if (tryPlayConfiguredFile('bulbul', pan)) return;
    const gScale = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb);
    if (gScale <= 0.001) return;

    const bus = gulshanBus;
    const jitter = 1 + (nextRand01() * 2 - 1) * (cfg.playbackRateJitter ?? 0.08);
    // Sweet descending-rising 4-note garden bulbul flute melody
    const phrase: readonly [number, number][] = [
      [1480, 1280],
      [1180, 1340],
      [1620, 1860],
      [1520, 2040],
    ];
    phrase.forEach(([f0, f1], i) => {
      const ts = ctx.currentTime + i * 0.115;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0 * jitter, ts);
      osc.frequency.exponentialRampToValueAtTime(f1 * jitter, ts + 0.095);
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.linearRampToValueAtTime(0.18 * gScale, ts + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.13);
      const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      osc.connect(g);
      if (panner) {
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), ts);
        g.connect(panner);
        panner.connect(bus);
      } else {
        g.connect(bus);
      }
      registerTempNodes([osc, g, panner], 580, osc);
      osc.start(ts);
      osc.stop(ts + 0.14);
    });
  }

  function spawnSunbirdTrill(panOverride?: number): void {
    if (disposed || paused || !active || !ctx || !gulshanBus) return;
    const cfg = manifest.sounds.sunbird;
    if (!cfg.enabled) return;
    const pan = panOverride ?? (cfg.stereoPan !== false ? (nextRand01() * 2 - 1) * 0.65 : 0);
    if (tryPlayConfiguredFile('sunbird', pan)) return;
    const gScale = computeEffectiveSoundGain(cfg, manifest.masterVolumeDb);
    if (gScale <= 0.001) return;

    const bus = gulshanBus;
    const jitter = 1 + (nextRand01() * 2 - 1) * (cfg.playbackRateJitter ?? 0.12);
    for (let i = 0; i < 5; i += 1) {
      const ts = ctx.currentTime + i * 0.052;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((3350 + (i % 2) * 560) * jitter, ts);
      osc.frequency.exponentialRampToValueAtTime((4150 + i * 70) * jitter, ts + 0.042);
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.linearRampToValueAtTime(0.12 * gScale, ts + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.048);
      const panner = cfg.stereoPan !== false && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      osc.connect(g);
      if (panner) {
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), ts);
        g.connect(panner);
        panner.connect(bus);
      } else {
        g.connect(bus);
      }
      registerTempNodes([osc, g, panner], 380, osc);
      osc.start(ts);
      osc.stop(ts + 0.052);
    }
  }

  function startAllLoops(): void {
    scheduleSpeciesTimer(1.0, 2.8, 700, spawnWaterDroplet, (v) => (dropletTimer = v), () => dropletTimer);
    const kCfg = manifest.sounds.koel;
    scheduleSpeciesTimer(kCfg.intervalMinSec ?? 6.5, kCfg.intervalMaxSec ?? 13.0, 1500, spawnKoelCallBout, (v) => (koelTimer = v), () => koelTimer);
    const pCfg = manifest.sounds.pigeon;
    scheduleSpeciesTimer(pCfg.intervalMinSec ?? 7.0, pCfg.intervalMaxSec ?? 15.0, 2400, spawnPigeonCoo, (v) => (pigeonTimer = v), () => pigeonTimer);
    const sCfg = manifest.sounds.swan;
    scheduleSpeciesTimer(sCfg.intervalMinSec ?? 11.0, sCfg.intervalMaxSec ?? 24.0, 4200, spawnSwanCall, (v) => (swanTimer = v), () => swanTimer);
    const spCfg = manifest.sounds.sparrow;
    scheduleSpeciesTimer(spCfg.intervalMinSec ?? 2.8, spCfg.intervalMaxSec ?? 7.5, 950, spawnSparrowChirp, (v) => (sparrowTimer = v), () => sparrowTimer);
    const pkCfg = manifest.sounds.parakeet;
    scheduleSpeciesTimer(pkCfg.intervalMinSec ?? 5.5, pkCfg.intervalMaxSec ?? 12.0, 3100, () => spawnParakeetCall(), (v) => (parakeetTimer = v), () => parakeetTimer);
    const bbCfg = manifest.sounds.bulbul;
    scheduleSpeciesTimer(bbCfg.intervalMinSec ?? 4.8, bbCfg.intervalMaxSec ?? 10.5, 2100, () => spawnBulbulSong(), (v) => (bulbulTimer = v), () => bulbulTimer);
    const sbCfg = manifest.sounds.sunbird;
    scheduleSpeciesTimer(sbCfg.intervalMinSec ?? 4.2, sbCfg.intervalMaxSec ?? 9.2, 1750, () => spawnSunbirdTrill(), (v) => (sunbirdTimer = v), () => sunbirdTimer);
    const fCfg = manifest.sounds.frog;
    scheduleSpeciesTimer(fCfg.intervalMinSec ?? 3.5, fCfg.intervalMaxSec ?? 8.5, 1900, spawnFrogCroak, (v) => (frogTimer = v), () => frogTimer);
  }

  function ensureStarted(): void {
    if (started || disposed) return;
    started = true;
    loadAudioManifestOnce();
    const now = ctx.currentTime;
    sharedNoiseBuf = createPinkBrownNoiseBuffer(ctx, 4.5);

    gulshanBus = ctx.createGain();
    gulshanBus.gain.setValueAtTime(0.0001, now);
    gulshanBus.connect(targetBus);

    waterSource = ctx.createBufferSource();
    waterSource.buffer = sharedNoiseBuf;
    waterSource.loop = true;

    rumbleLowpass = ctx.createBiquadFilter();
    rumbleLowpass.type = 'lowpass';
    rumbleLowpass.frequency.setValueAtTime(165, now);
    rumbleLowpass.Q.setValueAtTime(0.7, now);
    rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.02, now);

    streamBandpass = ctx.createBiquadFilter();
    streamBandpass.type = 'bandpass';
    streamBandpass.frequency.setValueAtTime(520, now);
    streamBandpass.Q.setValueAtTime(0.75, now);
    streamGain = ctx.createGain();
    streamGain.gain.setValueAtTime(0.02, now);

    streamLfo = ctx.createOscillator();
    streamLfo.type = 'sine';
    streamLfo.frequency.setValueAtTime(0.16, now);
    streamLfoDepth = ctx.createGain();
    streamLfoDepth.gain.setValueAtTime(85, now);
    streamLfo.connect(streamLfoDepth);
    streamLfoDepth.connect(streamBandpass.frequency);

    sprayBandpass = ctx.createBiquadFilter();
    sprayBandpass.type = 'bandpass';
    sprayBandpass.frequency.setValueAtTime(2200, now);
    sprayBandpass.Q.setValueAtTime(0.9, now);
    sprayGain = ctx.createGain();
    sprayGain.gain.setValueAtTime(0.004, now);

    breezeBandpass = ctx.createBiquadFilter();
    breezeBandpass.type = 'bandpass';
    breezeBandpass.frequency.setValueAtTime(380, now);
    breezeBandpass.Q.setValueAtTime(1.3, now);
    breezeGain = ctx.createGain();
    breezeGain.gain.setValueAtTime(0.006, now);

    waterSource.connect(rumbleLowpass);
    rumbleLowpass.connect(rumbleGain);
    rumbleGain.connect(gulshanBus);

    waterSource.connect(streamBandpass);
    streamBandpass.connect(streamGain);
    streamGain.connect(gulshanBus);

    waterSource.connect(sprayBandpass);
    sprayBandpass.connect(sprayGain);
    sprayGain.connect(gulshanBus);

    waterSource.connect(breezeBandpass);
    breezeBandpass.connect(breezeGain);
    breezeGain.connect(gulshanBus);

    waterSource.start(now);
    streamLfo.start(now);
    callbacks.onNodesCreated(12);

    applySpatialWaterfallParams(currentDistM);
    prefetchConfiguredFiles();
  }

  function syncGainEnvelope(): void {
    if (!gulshanBus || disposed) return;
    const now = ctx.currentTime;
    const env = active && !paused ? Math.max(0.0001, Math.min(1.0, currentEnvelope01)) : 0.0001;
    const rampSec =
      active && !paused
        ? Math.max(0.15, manifest.fadeInMs / 1000)
        : Math.max(0.15, manifest.fadeOutMs / 1000);
    const cur = Math.max(0.0001, Math.min(1.0, gulshanBus.gain.value));
    gulshanBus.gain.cancelScheduledValues(now);
    gulshanBus.gain.setValueAtTime(cur, now);
    gulshanBus.gain.exponentialRampToValueAtTime(env, now + rampSec);

    if (active && !paused && currentEnvelope01 > 0.05) {
      startAllLoops();
    } else {
      clearTimers();
    }
  }

  loadAudioManifestOnce();

  function spawnClimaxHarpChord(): void {
    const bus = gulshanBus;
    if (disposed || paused || !active || !ctx || !bus) return;
    const masterGain = computeEffectiveSoundGain({ enabled: true, volumeDb: -11 }, manifest.masterVolumeDb);
    if (masterGain <= 0.001) return;
    // Warm crystalline pentatonic harp/chime arpeggio (D major 9 feel, zero harshness)
    const freqs = [293.66, 369.99, 440.0, 554.37, 659.25, 880.0];
    freqs.forEach((hz, i) => {
      const t0 = ctx.currentTime + i * 0.095;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(hz, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.082 * masterGain * (1 - i * 0.06), t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.6);
      osc.connect(g);
      if (panner) {
        panner.pan.setValueAtTime((i / (freqs.length - 1) - 0.5) * 0.72, t0);
        g.connect(panner);
        panner.connect(bus);
      } else {
        g.connect(bus);
      }
      registerTempNodes([osc, g, panner], (i * 0.095 + 2.8) * 1000, osc);
      osc.start(t0);
      osc.stop(t0 + 2.65);
    });
  }

  function triggerReaction(
    kind: GulshanAudioReactionKind,
    pan = 0,
    index = 0
  ): void {
    if (disposed || paused || !active || !ctx || !gulshanBus || currentEnvelope01 < 0.2) return;
    if (kind === 'climaxChime') {
      spawnClimaxHarpChord();
    } else if (kind === 'climaxChorus') {
      // Joyous softly mixed garden chorus (~4.0s) honoring masterVolumeDb
      spawnClimaxHarpChord();
      spawnKoelCallBout();
      spawnSparrowChirp();
      triggerBirdWingFlyby(-0.35);
      const t1 = setTimeout(() => {
        climaxTimers.delete(t1);
        if (!disposed && !paused && active) {
          spawnSparrowChirp();
          triggerBirdWingFlyby(0.42);
        }
      }, 950);
      const t2 = setTimeout(() => {
        climaxTimers.delete(t2);
        if (!disposed && !paused && active) {
          spawnKoelCallBout();
          spawnSparrowChirp();
        }
      }, 1900);
      const t3 = setTimeout(() => {
        climaxTimers.delete(t3);
        if (!disposed && !paused && active) {
          spawnPigeonCoo();
        }
      }, 2700);
      climaxTimers.add(t1);
      climaxTimers.add(t2);
      climaxTimers.add(t3);
    } else if (kind === 'koel') {
      spawnKoelCallBout();
    } else if (kind === 'pigeon') {
      spawnPigeonCoo();
    } else if (kind === 'swan') {
      spawnSwanCall();
    } else if (kind === 'sparrow') {
      spawnSparrowChirp();
    } else if (kind === 'parakeet') {
      spawnParakeetCall(pan);
    } else if (kind === 'bulbul') {
      spawnBulbulSong(pan);
    } else if (kind === 'sunbird') {
      spawnSunbirdTrill(pan);
    } else if (kind === 'frog') {
      spawnFrogCroak();
    } else if (kind === 'birdWings') {
      triggerBirdWingFlyby(pan);
    } else if (kind === 'waterRipple') {
      // Hush-soft calm water ripple swell on plunge pool for swan convergence
      const wfScale = computeEffectiveSoundGain(manifest.sounds.waterfall, manifest.masterVolumeDb);
      if (wfScale <= 0.001 || !sharedNoiseBuf) return;
      const t0 = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = sharedNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, t0);
      bp.frequency.exponentialRampToValueAtTime(1180, t0 + 0.45);
      bp.Q.setValueAtTime(1.1, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.14 * wfScale, t0 + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);
      const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      src.connect(bp);
      bp.connect(g);
      if (panner) {
        panner.pan.setValueAtTime(Math.max(-0.6, Math.min(0.6, pan)), t0);
        g.connect(panner);
        panner.connect(gulshanBus);
      } else {
        g.connect(gulshanBus);
      }
      registerTempNodes([src, bp, g, panner], 1300, src);
      src.start(t0, ((index % 5) * 0.45) % 2.0);
      src.stop(t0 + 1.18);
    }
  }

  return {
    isActive: () => Boolean(active && !paused && !disposed && currentEnvelope01 > 0.005),
    getManifest: () => manifest,
    setActive(nextActive: boolean, waterfallDistM?: number, envelope01 = 1.0): void {
      if (disposed) return;
      if (waterfallDistM !== undefined) currentDistM = waterfallDistM;
      const clampedEnv = nextActive ? Math.max(0, Math.min(1, envelope01)) : 0;
      const envChanged = Math.abs(clampedEnv - currentEnvelope01) > 0.015;
      currentEnvelope01 = clampedEnv;

      if (nextActive && clampedEnv > 0.005 && !started) {
        ensureStarted();
      }
      if (active !== nextActive || envChanged) {
        active = nextActive && clampedEnv > 0.005;
        syncGainEnvelope();
      }
      if (active && started) {
        applySpatialWaterfallParams(currentDistM);
      }
    },
    setWaterfallDistance(distM: number, envelope01?: number): void {
      if (disposed || !started) return;
      if (envelope01 !== undefined) {
        currentEnvelope01 = Math.max(0, Math.min(1, envelope01));
        syncGainEnvelope();
      }
      applySpatialWaterfallParams(distM);
    },
    setVisualCallbacks(cbs): void {
      if (cbs.onKoelPulse !== undefined) koelPulseCb = cbs.onKoelPulse;
      if (cbs.onFrogCroak !== undefined) frogCroakCb = cbs.onFrogCroak;
      if (cbs.onSongbirdChirp !== undefined) songbirdChirpCb = cbs.onSongbirdChirp;
    },
    setKoelPulseCallback(cb: ((birdIndex: number, durationSec: number) => void) | null): void {
      koelPulseCb = cb;
    },
    triggerBirdWingFlyby,
    triggerWetFootstep,
    triggerReaction,
    setPaused(nextPaused: boolean): void {
      if (disposed || paused === nextPaused) return;
      paused = nextPaused;
      if (started) syncGainEnvelope();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      active = false;
      currentEnvelope01 = 0;
      koelPulseCb = null;
      frogCroakCb = null;
      songbirdChirpCb = null;
      clearTimers();
      for (const fn of Array.from(ephemeralCleanups)) fn();
      ephemeralCleanups.clear();

      safeStop(waterSource);
      safeStop(waterFileSource);
      safeStop(streamLfo);
      safeDisconnect(waterSource);
      safeDisconnect(waterFileSource);
      safeDisconnect(waterFileFilter);
      safeDisconnect(waterFileGain);
      safeDisconnect(rumbleLowpass);
      safeDisconnect(rumbleGain);
      safeDisconnect(streamBandpass);
      safeDisconnect(streamGain);
      safeDisconnect(sprayBandpass);
      safeDisconnect(sprayGain);
      safeDisconnect(breezeBandpass);
      safeDisconnect(breezeGain);
      safeDisconnect(streamLfo);
      safeDisconnect(streamLfoDepth);
      safeDisconnect(gulshanBus);

      if (started) callbacks.onNodesDisposed(12 + (waterFileSource ? 3 : 0));
    },
  };
}
