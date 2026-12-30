'use client';

import { useEffect, useMemo, useState } from 'react';

export interface LoadingScreenProps {
  /** Real loading progress from 0 to 100 driven by actual scene initialization */
  readonly progress: number;
  /** True once the 3D scene has compiled shaders and rendered its first frame */
  readonly isReady: boolean;
  /** Optional error message if WebGL initialization fails */
  readonly error?: string | null;
  /** Fires after the smooth fade-out transition finishes */
  readonly onFadeComplete?: () => void;
}

interface DustMoteSpec {
  readonly id: number;
  readonly leftPct: number;
  readonly topPct: number;
  readonly sizePx: number;
  readonly durationSec: number;
  readonly delaySec: number;
  readonly driftX: number;
  readonly driftY: number;
  readonly opacity: number;
}

const DUST_MOTES: readonly DustMoteSpec[] = [
  { id: 1, leftPct: 7, topPct: 80, sizePx: 3.5, durationSec: 12, delaySec: 0, driftX: 22, driftY: -120, opacity: 0.42 },
  { id: 2, leftPct: 14, topPct: 30, sizePx: 2.5, durationSec: 14, delaySec: -3, driftX: 28, driftY: -90, opacity: 0.34 },
  { id: 3, leftPct: 21, topPct: 66, sizePx: 3, durationSec: 10.5, delaySec: -1.5, driftX: -20, driftY: -110, opacity: 0.48 },
  { id: 4, leftPct: 29, topPct: 22, sizePx: 4, durationSec: 15.5, delaySec: -6, driftX: 24, driftY: -82, opacity: 0.3 },
  { id: 5, leftPct: 37, topPct: 88, sizePx: 3, durationSec: 12.5, delaySec: -2, driftX: 16, driftY: -135, opacity: 0.42 },
  { id: 6, leftPct: 45, topPct: 16, sizePx: 2.5, durationSec: 13.5, delaySec: -5, driftX: -14, driftY: -72, opacity: 0.34 },
  { id: 7, leftPct: 53, topPct: 76, sizePx: 3.5, durationSec: 14.8, delaySec: -7, driftX: -26, driftY: -108, opacity: 0.38 },
  { id: 8, leftPct: 60, topPct: 40, sizePx: 2.5, durationSec: 11, delaySec: -4, driftX: 22, driftY: -95, opacity: 0.46 },
  { id: 9, leftPct: 68, topPct: 82, sizePx: 3.5, durationSec: 12.2, delaySec: -2.2, driftX: -18, driftY: -125, opacity: 0.4 },
  { id: 10, leftPct: 75, topPct: 24, sizePx: 3, durationSec: 14.5, delaySec: -8, driftX: -24, driftY: -88, opacity: 0.32 },
  { id: 11, leftPct: 83, topPct: 62, sizePx: 2.5, durationSec: 10.2, delaySec: -1, driftX: 16, driftY: -112, opacity: 0.44 },
  { id: 12, leftPct: 90, topPct: 36, sizePx: 4, durationSec: 15, delaySec: -4.5, driftX: -22, driftY: -96, opacity: 0.28 },
  { id: 13, leftPct: 93, topPct: 78, sizePx: 3, durationSec: 12.8, delaySec: -6.2, driftX: -16, driftY: -130, opacity: 0.38 },
  { id: 14, leftPct: 18, topPct: 50, sizePx: 2, durationSec: 10.8, delaySec: -3.7, driftX: 14, driftY: -88, opacity: 0.34 },
  { id: 15, leftPct: 64, topPct: 18, sizePx: 2, durationSec: 11.6, delaySec: -5.4, driftX: 20, driftY: -78, opacity: 0.36 },
  { id: 16, leftPct: 48, topPct: 92, sizePx: 3.5, durationSec: 13.4, delaySec: -2.8, driftX: 10, driftY: -140, opacity: 0.38 },
];

function getApologyLine(pct: number): string {
  if (pct <= 35) return 'میں معذرت خواہ ہوں… دل کی گہرائیوں سے';
  if (pct <= 75) return 'میری ہر خطا کے لیے، بس ایک بار معاف کر دینا…';
  return 'یہ خاموش باغ صرف تمہارے نام، رخسار…';
}

export function LoadingScreen({ progress, isReady, error, onFadeComplete }: LoadingScreenProps) {
  const clampedPct = Math.max(0, Math.min(100, Math.round(progress)));
  const [fadingOut, setFadingOut] = useState(false);
  const [unmounted, setUnmounted] = useState(false);

  const urduLine = useMemo(() => getApologyLine(isReady ? 100 : clampedPct), [clampedPct, isReady]);

  useEffect(() => {
    if (!isReady || error) return;
    // Brief velvet pause at 100% so the sincere dedication lands gently before dissolving
    const startTimer = setTimeout(() => {
      setFadingOut(true);
    }, 520);
    const doneTimer = setTimeout(() => {
      setUnmounted(true);
      onFadeComplete?.();
    }, 1680);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(doneTimer);
    };
  }, [isReady, error, onFadeComplete]);

  if (unmounted) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`گُلشنِ معذرت — رخسار کے نام: ${clampedPct}%`}
      data-rukhsar-preloader="true"
      data-loading-progress={clampedPct}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(ellipse 88% 76% at 50% 42%, #260d1f 0%, #170814 42%, #0b040a 78%, #050205 100%)',
        opacity: fadingOut ? 0 : 1,
        transform: fadingOut ? 'scale(1.032)' : 'scale(1)',
        transition:
          'opacity 1120ms cubic-bezier(0.22, 1, 0.36, 1), transform 1200ms cubic-bezier(0.22, 1, 0.36, 1)',
        pointerEvents: fadingOut ? 'none' : 'auto',
        padding:
          'max(1.25rem, env(safe-area-inset-top, 0px)) max(1.25rem, env(safe-area-inset-right, 0px)) max(1.25rem, env(safe-area-inset-bottom, 0px)) max(1.25rem, env(safe-area-inset-left, 0px))',
      }}
    >
      {/* Soft warm amber & deep-plum ambient glow */}
      <div
        aria-hidden="true"
        className="rukhsar-halo pointer-events-none absolute left-1/2 top-[43%] h-[min(560px,84vw)] w-[min(560px,84vw)] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(244, 194, 122, 0.13) 0%, rgba(206, 122, 140, 0.08) 38%, rgba(112, 42, 76, 0.04) 64%, transparent 80%)',
        }}
      />

      {/* Lightweight pure-CSS floating dust motes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {DUST_MOTES.map((m) => (
          <span
            key={m.id}
            className="rukhsar-mote absolute rounded-full"
            style={
              {
                left: `${m.leftPct}%`,
                top: `${m.topPct}%`,
                width: `${m.sizePx}px`,
                height: `${m.sizePx}px`,
                background:
                  'radial-gradient(circle, rgba(255, 228, 184, 0.92) 0%, rgba(232, 178, 144, 0.34) 60%, transparent 100%)',
                boxShadow: '0 0 8px rgba(244, 194, 122, 0.48)',
                animationDuration: `${m.durationSec}s`,
                animationDelay: `${m.delaySec}s`,
                '--mote-dx': `${m.driftX}px`,
                '--mote-dy': `${m.driftY}px`,
                '--mote-o': m.opacity,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Delicate hairline border frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-2xl sm:inset-7"
        style={{
          border: '1px solid rgba(232, 180, 156, 0.09)',
        }}
      />

      {/* Centerpiece Emotional Urdu Apology Composition */}
      <div className="relative z-10 flex w-full max-w-[min(92vw,540px)] flex-col items-center overflow-visible text-center">
        {/* Delicate top ornament */}
        <div aria-hidden="true" className="mb-1 flex items-center gap-3 opacity-65">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#e8b4a0]/65" />
          <span className="h-1.5 w-1.5 rotate-45 border border-[#f4c27a]/85" />
          <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#e8b4a0]/65" />
        </div>

        {/* Centerpiece Urdu Name: رخسار (generous padding so Nastaleeq strokes/dots never clip) */}
        <h1
          dir="rtl"
          lang="ur"
          className="rukhsar-name-shimmer font-normal"
          style={{
            fontSize: 'clamp(3.25rem, 11vw, 5.2rem)',
            lineHeight: 1.9,
            paddingBlock: '0.32em 0.24em',
            paddingInline: '0.42em',
            marginBlock: '-0.12em -0.18em',
            unicodeBidi: 'isolate',
            overflow: 'visible',
          }}
        >
          رخسار
        </h1>

        {/* Subtle Urdu Subtitle */}
        <span
          dir="rtl"
          lang="ur"
          className="rukhsar-urdu-line mb-6 text-[0.95rem] font-normal text-[#ecc4b2]/72"
          style={{
            lineHeight: 1.9,
            paddingBlock: '0.1em',
            textShadow: '0 1px 12px rgba(244, 194, 122, 0.18)',
          }}
        >
          گُلشنِ معذرت
        </span>

        {error ? (
          <div
            dir="rtl"
            lang="ur"
            className="rukhsar-urdu-line rounded-xl border border-[#c9848f]/35 bg-[#1b0915]/85 px-5 py-3 text-sm text-[#f5d5ce]"
          >
            معاف کیجیے، اس وقت یہ باغ کھل نہیں سکا۔
          </div>
        ) : (
          <>
            {/* Minimal delicate rose-gold hairline progress bar */}
            <div className="relative h-[2px] w-full max-w-[280px] overflow-visible rounded-full bg-[#f3cfb8]/14">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${isReady ? 100 : clampedPct}%`,
                  background:
                    'linear-gradient(90deg, rgba(164, 88, 112, 0.72) 0%, #c9848f 38%, #e8b4a0 76%, #f8d8a2 100%)',
                  boxShadow: '0 0 12px rgba(244, 194, 122, 0.48)',
                  transition: 'width 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
              {/* Warm amber ember glow at leading edge */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${isReady ? 100 : clampedPct}%`,
                  width: clampedPct > 0 ? '8px' : '0px',
                  height: clampedPct > 0 ? '8px' : '0px',
                  backgroundColor: '#fff5e0',
                  boxShadow:
                    '0 0 10px 2px rgba(244, 194, 122, 0.92), 0 0 24px 6px rgba(232, 180, 160, 0.55)',
                  opacity: clampedPct > 0 ? 1 : 0,
                  transition: 'left 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease',
                }}
              />
            </div>

            {/* Tabular percentage */}
            <span className="mt-4 font-display text-xs tracking-[0.28em] text-[#e8b4a0]/85 tabular-nums">
              {isReady ? 100 : clampedPct}%
            </span>

            {/* Emotional Urdu Apology Milestone Line (RTL, unclipped Nastaleeq) */}
            <div className="mt-1 flex min-h-[4.2rem] w-full items-center justify-center overflow-visible px-2">
              <p
                key={urduLine}
                dir="rtl"
                lang="ur"
                className="rukhsar-copy-fade rukhsar-urdu-line text-center text-[#f7e2d4]/92"
                style={{
                  fontSize: 'clamp(1.06rem, 2.9vw, 1.38rem)',
                  textShadow:
                    '0 0 18px rgba(244, 194, 122, 0.24), 0 2px 14px rgba(10, 4, 10, 0.92)',
                }}
              >
                {urduLine}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
