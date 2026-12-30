'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_GULSHAN_FLOWERS_MANIFEST,
  normalizeGulshanFlowersManifest,
  type GulshanConservatoryHudSnapshot,
  type GulshanFlowersManifest,
} from '@core/contracts/gulshan-conservatory';
import {
  DEFAULT_GARDEN_WILDLIFE_MANIFEST,
  normalizeGardenWildlifeManifest,
  type GardenWildlifeManifest,
} from '@core/garden-wildlife-scheduler';
import {
  DEFAULT_GARDEN_WISHES_MANIFEST,
  normalizeGardenWishesManifest,
  type GardenWishesManifest,
} from '@core/garden-wishes-config';
import { COURTYARD_CENTER_X, COURTYARD_CENTER_Z } from '@core/garden-path-layout';
import { fetchPublicJson } from '@core/public-json-cache';
import { createGulshanAudioScape, type GulshanAudioScape } from '@/engine/audio/gulshan-audio';
import { buildGulshanConservatoryRoom } from './gulshan-conservatory-room';
import { createPalaceEnvironmentMap } from './palace-environment';
import {
  createSliceBudget,
  createStandaloneDoorMaterials,
  STANDALONE_GULSHAN_DOOR,
  type GulshanRoomHandle,
} from './room-types';
import { GulshanFlowerMistText } from './GulshanFlowerMistText';
import { GulshanWildlifeWishOverlay } from './GulshanWildlifeWishOverlay';
import { GulshanClimaxOverlay } from './GulshanClimaxOverlay';

export interface GulshanSceneProps {
  readonly onProgress?: (pct: number) => void;
  readonly onReady?: () => void;
  readonly onError?: (message: string) => void;
  readonly revealed?: boolean;
}

const SUITE_WORLD_Z_OFFSET = -2.88; // matches suiteOriginMat offset (worldZ = localZ - 2.88)

// Focal centerpiece target at the heart of the circular courtyard plaza (world coordinates)
const CENTER_TARGET = {
  x: COURTYARD_CENTER_X,
  y: 0.9,
  z: COURTYARD_CENTER_Z + SUITE_WORLD_Z_OFFSET, // -9.73
} as const;

// Diagonal three-quarter elevated start pose (behind the Rukhsar loading screen)
// swept gently across the S-curve walkway into the settled landing framing
const REVEAL_START_POS = { x: -3.55, y: 3.38, z: -3.48 } as const;
const LANDING_CAM_POS = { x: -2.88, y: 2.62, z: -4.58 } as const;
const REVEAL_DURATION_SEC = 1.85;
const RESET_DURATION_SEC = 1.35;

// Safe interior bounds so OrbitControls can never clip walls, ceiling vault, or floor
const SAFE_CAM_MIN_X = -6.15;
const SAFE_CAM_MAX_X = 6.15;
const SAFE_CAM_MIN_Z = -17.2;
const SAFE_CAM_MAX_Z = -3.32;
const SAFE_CAM_MIN_Y = 0.68;
const SAFE_CAM_MAX_Y = 5.6;

function computeResponsiveFov(width: number, height: number): number {
  const aspect = width / Math.max(1, height);
  if (aspect < 0.72) return 68;
  if (aspect < 1.0) return 60;
  return 52;
}

function getSafePixelRatio(isMobile: boolean): number {
  if (typeof window === 'undefined') return 1;
  const raw = window.devicePixelRatio || 1;
  const devMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const isLowRam = typeof devMem === 'number' && devMem <= 4;
  if (isMobile || isLowRam) {
    return Math.min(raw, 1.5);
  }
  return Math.min(raw, 2.0);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

export function GulshanScene({ onProgress, onReady, onError, revealed = false }: GulshanSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const roomRef = useRef<GulshanRoomHandle | null>(null);
  const resetViewFnRef = useRef<(() => void) | null>(null);
  const audioRef = useRef<GulshanAudioScape | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioUnlockedRef = useRef(false);

  const [hudState, setHudState] = useState<GulshanConservatoryHudSnapshot | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [sceneReady, setSceneReady] = useState(false);
  const [showSubtitle, setShowSubtitle] = useState(true);

  const revealedRef = useRef(revealed);
  useEffect(() => {
    revealedRef.current = revealed;
  }, [revealed]);

  const soundEnabledRef = useRef(true);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    if (audioRef.current) {
      audioRef.current.setPaused(!soundEnabled);
    }
  }, [soundEnabled]);

  const onProgressRef = useRef(onProgress);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onProgressRef.current = onProgress;
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
  }, [onProgress, onReady, onError]);

  const ensureAudioStarted = useCallback(() => {
    if (audioUnlockedRef.current) {
      if (audioCtxRef.current?.state === 'suspended' && soundEnabledRef.current) {
        void audioCtxRef.current.resume().catch(() => undefined);
      }
      return;
    }
    if (typeof window === 'undefined') return;
    const AudioCtor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    try {
      const ctx = new AudioCtor();
      audioCtxRef.current = ctx;
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.92;
      masterGain.connect(ctx.destination);

      const scape = createGulshanAudioScape(ctx, masterGain, {
        onNodesCreated: () => undefined,
        onNodesDisposed: () => undefined,
      });
      scape.setVisualCallbacks({
        onKoelPulse: (idx, dur) => {
          (
            roomRef.current?.group.userData as {
              triggerKoelCallVisual?: (i: number, d: number) => void;
            }
          )?.triggerKoelCallVisual?.(idx, dur);
        },
        onFrogCroak: (idx, dur) => {
          (
            roomRef.current?.group.userData as {
              triggerFrogCroakVisual?: (i: number, d: number) => void;
            }
          )?.triggerFrogCroakVisual?.(idx, dur);
        },
        onSongbirdChirp: (idx, dur) => {
          (
            roomRef.current?.group.userData as {
              triggerSongbirdChirpVisual?: (i: number, d: number) => void;
            }
          )?.triggerSongbirdChirpVisual?.(idx, dur);
        },
      });
      scape.setActive(true, 10, 1.0);
      scape.setPaused(!soundEnabledRef.current);
      audioRef.current = scape;
      audioUnlockedRef.current = true;

      if (ctx.state === 'suspended' && soundEnabledRef.current) {
        void ctx.resume().catch(() => undefined);
      }
    } catch {
      // Ignore Web Audio blocks gracefully
    }
  }, []);

  const handleToggleSound = useCallback(() => {
    ensureAudioStarted();
    setSoundEnabled((prev) => !prev);
  }, [ensureAudioStarted]);

  const handleDismissOverlay = useCallback(() => {
    roomRef.current?.closeGulshanFlowerText();
  }, []);

  const handleReplayClimax = useCallback(() => {
    ensureAudioStarted();
    roomRef.current?.replayGulshanClimax();
  }, [ensureAudioStarted]);

  const handleContinueClimax = useCallback(() => {
    roomRef.current?.continueFromGulshanClimax();
  }, []);

  const handleResetView = useCallback(() => {
    resetViewFnRef.current?.();
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId = 0;
    let renderer: import('three').WebGLRenderer | null = null;
    let scene: import('three').Scene | null = null;
    let controls: import('three/examples/jsm/controls/OrbitControls.js').OrbitControls | null = null;
    let envHandle: ReturnType<typeof createPalaceEnvironmentMap> | null = null;
    let doorMats: ReturnType<typeof createStandaloneDoorMaterials> | null = null;
    let roomHandle: GulshanRoomHandle | null = null;

    const cleanupListeners: Array<() => void> = [];

    const report = (pct: number) => {
      if (!cancelled) {
        onProgressRef.current?.(Math.max(0, Math.min(100, Math.round(pct))));
      }
    };

    const init = async () => {
      try {
        report(4);
        const [THREE, { OrbitControls }] = await Promise.all([
          import('three'),
          import('three/examples/jsm/controls/OrbitControls.js'),
        ]);
        if (cancelled) return;

        report(8);
        const width = Math.max(1, container.clientWidth || window.innerWidth);
        const height = Math.max(1, container.clientHeight || window.innerHeight);
        const isMobile = window.innerWidth <= 768;
        const dpr = getSafePixelRatio(isMobile);

        renderer = new THREE.WebGLRenderer({
          antialias: !isMobile,
          alpha: false,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(dpr);
        renderer.setSize(width, height, false);
        renderer.setClearColor(0x090814, 1);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = isMobile ? 0.96 : 1.04;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.shadowMap.enabled = !isMobile;
        if (!isMobile) {
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }

        const canvas = renderer.domElement;
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.display = 'block';
        canvas.style.touchAction = 'none';
        container.appendChild(canvas);

        const onContextLost = (ev: Event) => {
          ev.preventDefault();
        };
        canvas.addEventListener('webglcontextlost', onContextLost, false);
        cleanupListeners.push(() => canvas.removeEventListener('webglcontextlost', onContextLost));

        // Fetch all real manifests in parallel while reporting progress
        report(12);
        let flowersManifest: GulshanFlowersManifest = DEFAULT_GULSHAN_FLOWERS_MANIFEST;
        let wishesManifest: GardenWishesManifest = DEFAULT_GARDEN_WISHES_MANIFEST;
        let wildlifeConfig: GardenWildlifeManifest = DEFAULT_GARDEN_WILDLIFE_MANIFEST;
        let fetchedCount = 0;
        const bumpFetch = () => {
          fetchedCount += 1;
          report(12 + Math.round((fetchedCount / 3) * 14));
        };

        await Promise.all([
          fetchPublicJson('/gulshan-e-gulab/data/gulshan-flowers.json')
            .then((raw) => {
              flowersManifest = normalizeGulshanFlowersManifest(raw);
            })
            .catch(() => undefined)
            .finally(bumpFetch),
          fetchPublicJson('/gulshan-e-gulab/data/garden-wishes.json')
            .then((raw) => {
              wishesManifest = normalizeGardenWishesManifest(raw);
            })
            .catch(() => undefined)
            .finally(bumpFetch),
          fetchPublicJson('/gulshan-e-gulab/data/garden-wildlife.json')
            .then((raw) => {
              wildlifeConfig = normalizeGardenWildlifeManifest(raw);
            })
            .catch(() => undefined)
            .finally(bumpFetch),
        ]);
        if (cancelled) return;

        report(28);
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x090814);
        scene.fog = new THREE.FogExp2(0x140d21, 0.022);

        const baseFov = computeResponsiveFov(width, height);
        const camera = new THREE.PerspectiveCamera(baseFov + 4, width / height, 0.1, 110);
        camera.position.set(REVEAL_START_POS.x, REVEAL_START_POS.y, REVEAL_START_POS.z);

        // Configure damped OrbitControls around the circular courtyard centerpiece
        controls = new OrbitControls(camera, canvas);
        controls.target.set(CENTER_TARGET.x, CENTER_TARGET.y, CENTER_TARGET.z);
        controls.enableDamping = true;
        controls.dampingFactor = 0.055;
        controls.enablePan = false;
        controls.rotateSpeed = isMobile ? 0.56 : 0.65;
        controls.zoomSpeed = 0.72;
        controls.minDistance = 2.6;
        controls.maxDistance = 6.6;
        controls.minPolarAngle = 0.62; // keep comfortably below barrel vault ceiling
        controls.maxPolarAngle = Math.PI * 0.485; // never dip below the courtyard marble
        controls.update();

        envHandle = createPalaceEnvironmentMap(THREE, renderer, 'twilight-rose');
        scene.environment = envHandle.texture;

        doorMats = createStandaloneDoorMaterials(THREE);
        const maxAniso = Math.min(isMobile ? 2 : 4, renderer.capabilities.getMaxAnisotropy());
        const sliceBudget = createSliceBudget(10);

        roomHandle = await buildGulshanConservatoryRoom(
          THREE,
          doorMats.materials,
          STANDALONE_GULSHAN_DOOR,
          0,
          {
            isMobile,
            maxAnisotropy: maxAniso,
            manifest: flowersManifest,
            wishesManifest,
            wildlifeConfig,
            sliceBudget,
            isCancelled: () => cancelled,
            onProgress: (roomPct) => report(roomPct),
          }
        );

        if (cancelled) {
          roomHandle.dispose();
          return;
        }

        roomHandle.setExitDoorOpenProgress(1.0);
        roomHandle.setExitDoorVisible(false);
        roomHandle.onRoomEnter();

        const ud = roomHandle.group.userData as {
          onWetFootstep?: (inPuddle: boolean, pan: number) => void;
          onBirdWingFlyby?: (pan: number) => void;
          onWildlifeReaction?: (kind: string, pan?: number, idx?: number) => void;
          getWingTriggerDist?: () => number;
          getFootstepStrideMeters?: () => number;
        };
        ud.onWetFootstep = (inPuddle, pan) => {
          audioRef.current?.triggerWetFootstep(inPuddle, pan);
        };
        ud.onBirdWingFlyby = (pan) => {
          audioRef.current?.triggerBirdWingFlyby(pan);
        };
        ud.onWildlifeReaction = (kind, pan = 0, idx = 0) => {
          audioRef.current?.triggerReaction(
            kind as Parameters<GulshanAudioScape['triggerReaction']>[0],
            pan,
            idx
          );
        };
        ud.getWingTriggerDist = () =>
          audioRef.current?.getManifest().sounds.birdWings.triggerDistance ?? 6.5;
        ud.getFootstepStrideMeters = () =>
          audioRef.current?.getManifest().sounds.wetFootsteps.strideMeters ?? 0.72;

        scene.add(roomHandle.group);
        roomRef.current = roomHandle;

        // Pre-compile shaders & render first frame before hitting 100%
        report(98);
        try {
          renderer.compile(scene, camera);
        } catch {
          // Ignore compile warnings on exotic drivers
        }
        roomHandle.update(0.016, 0.016, camera.position.x, camera.position.y, camera.position.z, false, camera);
        renderer.render(scene, camera);

        // Camera glide state (handles both the 1.85s opening reveal & smooth Reset View)
        let userInteracting = false;
        let lastInteractionSec = 0;
        let elapsedSec = 0;
        let revealStarted = false;
        let activeGlide: {
          fromPos: import('three').Vector3;
          toPos: import('three').Vector3;
          fromTarget: import('three').Vector3;
          toTarget: import('three').Vector3;
          fromFov: number;
          toFov: number;
          elapsed: number;
          duration: number;
        } | null = null;

        const startGlideToLanding = (durationSec: number) => {
          if (!controls) return;
          const targetFov = computeResponsiveFov(
            container.clientWidth || window.innerWidth,
            container.clientHeight || window.innerHeight
          );
          activeGlide = {
            fromPos: camera.position.clone(),
            toPos: new THREE.Vector3(LANDING_CAM_POS.x, LANDING_CAM_POS.y, LANDING_CAM_POS.z),
            fromTarget: controls.target.clone(),
            toTarget: new THREE.Vector3(CENTER_TARGET.x, CENTER_TARGET.y, CENTER_TARGET.z),
            fromFov: camera.fov,
            toFov: targetFov,
            elapsed: 0,
            duration: durationSec,
          };
        };

        resetViewFnRef.current = () => {
          roomHandle?.closeGulshanFlowerText();
          startGlideToLanding(RESET_DURATION_SEC);
          lastInteractionSec = elapsedSec;
        };

        const onControlsStart = () => {
          userInteracting = true;
          lastInteractionSec = elapsedSec;
          activeGlide = null; // user drag/zoom immediately takes priority
        };
        const onControlsEnd = () => {
          userInteracting = false;
          lastInteractionSec = elapsedSec;
        };
        controls.addEventListener('start', onControlsStart);
        controls.addEventListener('end', onControlsEnd);
        cleanupListeners.push(() => {
          controls?.removeEventListener('start', onControlsStart);
          controls?.removeEventListener('end', onControlsEnd);
        });

        // Subtle tap-to-interact (drag < 8px) alongside OrbitControls
        const raycaster = new THREE.Raycaster();
        const pointerNdc = new THREE.Vector2();
        let tapStartX = 0;
        let tapStartY = 0;
        let tapActive = false;

        const onPointerDown = (ev: PointerEvent) => {
          ensureAudioStarted();
          if (ev.button !== 0 && ev.pointerType === 'mouse') return;
          tapActive = true;
          tapStartX = ev.clientX;
          tapStartY = ev.clientY;
        };

        const onPointerUp = (ev: PointerEvent) => {
          if (!tapActive || !roomHandle) return;
          tapActive = false;
          const dist = Math.hypot(ev.clientX - tapStartX, ev.clientY - tapStartY);
          if (dist >= 8) return;

          lastInteractionSec = elapsedSec;
          const rect = canvas.getBoundingClientRect();
          pointerNdc.x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
          pointerNdc.y = -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          roomHandle.handleRoomRayTap(raycaster, camera);
        };

        const onKeyDown = (ev: KeyboardEvent) => {
          if (ev.key === 'Escape') {
            roomHandle?.closeGulshanFlowerText();
          } else if (ev.key.toLowerCase() === 'r') {
            resetViewFnRef.current?.();
          }
        };

        const onResize = () => {
          if (!renderer || cancelled) return;
          const nw = Math.max(1, container.clientWidth || window.innerWidth);
          const nh = Math.max(1, container.clientHeight || window.innerHeight);
          const nextIsMobile = window.innerWidth <= 768;
          renderer.setPixelRatio(getSafePixelRatio(nextIsMobile));
          renderer.setSize(nw, nh, false);
          camera.aspect = nw / nh;
          camera.fov = computeResponsiveFov(nw, nh);
          camera.updateProjectionMatrix();
        };

        canvas.addEventListener('pointerdown', onPointerDown);
        canvas.addEventListener('pointerup', onPointerUp);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('resize', onResize);

        cleanupListeners.push(() => {
          canvas.removeEventListener('pointerdown', onPointerDown);
          canvas.removeEventListener('pointerup', onPointerUp);
          window.removeEventListener('keydown', onKeyDown);
          window.removeEventListener('resize', onResize);
        });

        let lastTime = performance.now();
        let lastHudPushMs = 0;
        let lastHudKey = '';
        let introDone = false;
        const idleOffsetPrev = new THREE.Vector3();
        const idleOffsetCurr = new THREE.Vector3();

        const clampInsideConservatory = () => {
          camera.position.x = Math.max(SAFE_CAM_MIN_X, Math.min(SAFE_CAM_MAX_X, camera.position.x));
          camera.position.z = Math.max(SAFE_CAM_MIN_Z, Math.min(SAFE_CAM_MAX_Z, camera.position.z));
          camera.position.y = Math.max(SAFE_CAM_MIN_Y, Math.min(SAFE_CAM_MAX_Y, camera.position.y));
        };

        const tick = (nowMs: number) => {
          if (cancelled || !renderer || !scene || !roomHandle || !controls) return;
          rafId = requestAnimationFrame(tick);

          const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) * 0.001));
          lastTime = nowMs;
          elapsedSec += dt;

          // Trigger the 1.85s ease-out diagonal glide right as the Rukhsar loading screen begins fading
          if (!revealStarted && revealedRef.current) {
            revealStarted = true;
            startGlideToLanding(REVEAL_DURATION_SEC);
          }

          const climaxPose = roomHandle.getGulshanCameraPose();
          if (climaxPose) {
            controls.enabled = false;
            camera.position.set(climaxPose.x, climaxPose.y, climaxPose.z);
            camera.rotation.set(climaxPose.pitch, climaxPose.yaw, 0, 'YXZ');
            if (Math.abs(camera.fov - climaxPose.fov) > 0.05) {
              camera.fov = climaxPose.fov;
              camera.updateProjectionMatrix();
            }
          } else {
            controls.enabled = true;

            // Remove previous frame's idle drift before OrbitControls/glide computes damping cleanly
            camera.position.sub(idleOffsetPrev);
            idleOffsetPrev.set(0, 0, 0);

            if (activeGlide) {
              activeGlide.elapsed += dt;
              const t = Math.min(1, activeGlide.elapsed / activeGlide.duration);
              const e = easeOutCubic(t);
              camera.position.lerpVectors(activeGlide.fromPos, activeGlide.toPos, e);
              controls.target.lerpVectors(activeGlide.fromTarget, activeGlide.toTarget, e);
              const nextFov = activeGlide.fromFov + (activeGlide.toFov - activeGlide.fromFov) * e;
              if (Math.abs(camera.fov - nextFov) > 0.02) {
                camera.fov = nextFov;
                camera.updateProjectionMatrix();
              }
              if (t >= 1) {
                activeGlide = null;
                lastInteractionSec = elapsedSec;
              }
            }

            controls.update();
            clampInsideConservatory();

            // Very subtle idle breathing/drift when user is inactive (never fights user drag)
            const idleSec = elapsedSec - lastInteractionSec;
            if (!userInteracting && !activeGlide && revealedRef.current && idleSec > 2.4) {
              const weight = Math.min(1, (idleSec - 2.4) / 3.2);
              idleOffsetCurr.set(
                Math.sin(elapsedSec * 0.22) * 0.14 * weight,
                Math.sin(elapsedSec * 0.56) * 0.045 * weight,
                Math.cos(elapsedSec * 0.18) * 0.08 * weight
              );
              camera.position.add(idleOffsetCurr);
              clampInsideConservatory();
              idleOffsetPrev.copy(idleOffsetCurr);
            }

            camera.lookAt(controls.target);
          }

          camera.updateMatrixWorld();

          roomHandle.update(
            elapsedSec,
            dt,
            camera.position.x,
            camera.position.y,
            camera.position.z,
            true,
            camera
          );

          if (audioRef.current) {
            const snap = roomHandle.getGulshanHudSnapshot();
            audioRef.current.setWaterfallDistance(snap.waterfallDistM, 1.0);
          }

          renderer.render(scene, camera);

          if (nowMs - lastHudPushMs >= 65) {
            lastHudPushMs = nowMs;
            const snap = roomHandle.getGulshanHudSnapshot();
            const key = `${snap.activeFlowerId ?? ''}|${snap.flowerPhase}|${Math.round(
              snap.coneProgress01 * 50
            )}|${snap.activeMessages?.length ?? 0}|${snap.activeWishMessage?.wishId ?? ''}|${
              snap.activeWishMessage ? Math.round(snap.activeWishMessage.opacity01 * 20) : 0
            }|${snap.activeButterflyId ?? ''}|${Math.round(snap.activeButterflyScreenX ?? 0)}|${Math.round(
              snap.activeButterflyScreenY ?? 0
            )}|${snap.climaxPhase ?? 'IDLE'}|${snap.climaxCameraReleased ? 1 : 0}`;
            if (key !== lastHudKey) {
              lastHudKey = key;
              setHudState(snap);
            }
          }

          if (!introDone) {
            introDone = true;
            report(100);
            setSceneReady(true);
            onReadyRef.current?.();
          }
        };

        rafId = requestAnimationFrame(tick);
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Unable to initialize 3D garden.';
          onErrorRef.current?.(message);
        }
      }
    };

    void init();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      for (const fn of cleanupListeners) fn();

      if (controls) {
        controls.dispose();
        controls = null;
      }
      if (audioRef.current) {
        audioRef.current.dispose();
        audioRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => undefined);
        audioCtxRef.current = null;
      }
      audioUnlockedRef.current = false;

      if (roomHandle) {
        roomHandle.onRoomExit();
        roomHandle.dispose();
        roomHandle = null;
      }
      roomRef.current = null;
      resetViewFnRef.current = null;

      if (envHandle) {
        envHandle.dispose();
        envHandle = null;
      }
      if (doorMats) {
        doorMats.dispose();
        doorMats = null;
      }
      if (scene) {
        scene.environment = null;
        scene.clear();
        scene = null;
      }
      if (renderer) {
        const canvas = renderer.domElement;
        renderer.dispose();
        try {
          renderer.forceContextLoss();
        } catch {
          // Ignore if already lost
        }
        canvas.width = 0;
        canvas.height = 0;
        canvas.remove();
        renderer = null;
      }
    };
  }, [ensureAudioStarted]);

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#090814]"
      style={{
        opacity: revealed ? 1 : 0.96,
        transition: 'opacity 1100ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <div
        ref={containerRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="گُلشنِ معذرت — رخسار کے نام"
      />

      {/* Interactive Hero Flower Cone-Mist Calligraphy */}
      <GulshanFlowerMistText gulshanState={hudState} onRetractText={handleDismissOverlay} />

      {/* Interactive Wildlife Wish Overlay */}
      <GulshanWildlifeWishOverlay gulshanState={hudState} onDismiss={handleDismissOverlay} />

      {/* Secret Flower Panoramic Climax Reveal */}
      <GulshanClimaxOverlay
        gulshanState={hudState}
        onReplay={handleReplayClimax}
        onContinue={handleContinueClimax}
      />

      {/* Whisper-Thin Floating Obsidian-Glass Bottom Pill (Ultra-Minimal HUD) */}
      {sceneReady ? (
        <div
          dir="rtl"
          lang="ur"
          data-hud-pill="true"
          className="fixed bottom-4 left-1/2 z-20 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col items-center gap-2 select-none"
          style={{
            opacity: revealed ? 1 : 0,
            transform: revealed ? 'translate(-50%, 0)' : 'translate(-50%, 10px)',
            transition: 'opacity 1000ms cubic-bezier(0.22, 1, 0.36, 1), transform 1000ms cubic-bezier(0.22, 1, 0.36, 1)',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          }}
        >
          {/* Toggleable Intro Subtitle Whisper */}
          <p
            className="pointer-events-none text-center text-[#f2d8c8]/84 transition-all duration-700 ease-out"
            style={{
              fontFamily: 'var(--font-urdu-stack)',
              fontSize: 'clamp(0.78rem, 2vw, 0.92rem)',
              lineHeight: 2.0,
              opacity: showSubtitle ? 0.9 : 0,
              transform: showSubtitle ? 'translateY(0)' : 'translateY(6px)',
              textShadow: '0 2px 14px rgba(6, 4, 12, 0.96)',
              maxHeight: showSubtitle ? '3rem' : '0px',
              overflow: showSubtitle ? 'visible' : 'hidden',
            }}
          >
            کچھ لفظ زبان پر نہیں آتے، بس دل میں رہ جاتے ہیں…
          </p>

          {/* Single Refined Obsidian-Glass Pill with Hairline Rose-Gold Border */}
          <div
            className="flex items-center gap-2.5 rounded-full border border-[#e8b49c]/28 bg-[#0b0710]/62 px-4 py-1.5 backdrop-blur-md"
            style={{
              boxShadow:
                '0 10px 30px rgba(4, 2, 10, 0.65), inset 0 1px 0 rgba(255, 224, 200, 0.12)',
            }}
          >
            <button
              type="button"
              onClick={() => setShowSubtitle((prev) => !prev)}
              aria-label={showSubtitle ? 'ذیلی تحریر چھپائیں' : 'ذیلی تحریر دکھائیں'}
              className="cursor-pointer border-0 bg-transparent px-1 outline-none transition-opacity hover:opacity-100"
            >
              <span
                className="block whitespace-nowrap text-[#f7e2d0]/94"
                style={{
                  fontFamily: 'var(--font-urdu-stack)',
                  fontSize: 'clamp(0.84rem, 2.2vw, 0.98rem)',
                  lineHeight: 1.7,
                  paddingBottom: '2px',
                  textShadow: '0 0 16px rgba(232, 174, 148, 0.25)',
                }}
              >
                گُلشنِ معذرت — رخسار کے نام
              </span>
            </button>

            <span aria-hidden="true" className="h-4 w-px bg-[#e8b49c]/24" />

            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'آواز بند کریں' : 'آواز چلائیں'}
              title={soundEnabled ? 'آواز بند کریں' : 'آواز چلائیں'}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#f5dfcb]/88 outline-none transition hover:bg-[#e8b49c]/14 hover:text-[#ffe1a6] active:scale-90"
            >
              {soundEnabled ? (
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-[#f4c27a]"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              ) : (
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-[#9e7d88]"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetView}
              aria-label="منظر دوبارہ آغاز پر لائیں"
              title="نظرِ آغاز"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#e8b4a0]/88 outline-none transition hover:bg-[#e8b49c]/14 hover:text-[#ffe1a6] active:scale-90"
            >
              <svg
                aria-hidden="true"
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
