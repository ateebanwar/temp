'use client';

import type { GulshanConservatoryHudSnapshot } from '@core/contracts/gulshan-conservatory';
import { NastaleeqText } from '@shared/typography/NastaleeqText';

export interface GulshanClimaxOverlayProps {
  readonly gulshanState: GulshanConservatoryHudSnapshot | null;
  readonly onReplay: () => void;
  readonly onContinue: () => void;
}

/**
 * Grand panoramic misty reveal overlay for Rukhsar (`رخسار`):
 * - Zero opaque rectangle boxes or blinding bloom blowout; subtle radial dark-mist readability halo (>= 8:1 contrast).
 * - Appears cleanly over the upper-center twilight sky / waterfall mist region during CELEBRATING / REVEALED.
 * - Shows Replay & Continue Exploring actions neatly inside the bottom safe area once revealed.
 * - Zero spoilers before discovery (renders null during IDLE / AWAKENING / GLIDING).
 */
export function GulshanClimaxOverlay({
  gulshanState,
  onReplay,
  onContinue,
}: GulshanClimaxOverlayProps) {
  if (!gulshanState?.active) return null;
  const phase = gulshanState.climaxPhase ?? 'IDLE';
  if (phase === 'IDLE' || phase === 'AWAKENING' || phase === 'GLIDING') {
    return null;
  }

  const showText = phase === 'CELEBRATING' || phase === 'REVEALED';
  const showButtons = phase === 'REVEALED';
  const headlineUrdu = gulshanState.climaxHeadlineUrdu ?? '';
  const sublineUrdu = gulshanState.climaxSublineUrdu ?? '';
  const sublineEn = gulshanState.climaxSublineEn ?? '';
  const replayLabel = gulshanState.climaxReplayLabel || 'دوبارہ پڑھیں';
  const continueLabel = gulshanState.climaxContinueLabel || 'خاموشی سے باغ دیکھیں';

  const hasAnyCopy = Boolean(headlineUrdu.trim() || sublineUrdu.trim() || sublineEn.trim());

  return (
    <div
      data-gulshan-climax-overlay="true"
      data-gulshan-climax-phase={phase}
      className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between px-4 select-none"
      style={{
        paddingTop: 'max(4.4rem, calc(var(--safe-top) + 3.6rem))',
        paddingBottom: 'max(1.25rem, calc(var(--safe-bottom) + 0.85rem))',
      }}
    >
      {/* Grand Mist Reveal (Upper-Center Sky / Waterfall Mist) */}
      <div
        className="flex max-w-[min(92vw,580px)] flex-col items-center gap-2 text-center transition-all duration-1000 ease-out"
        style={{
          opacity: showText && hasAnyCopy ? 1 : 0,
          transform: showText && hasAnyCopy ? 'translateY(0px) scale(1)' : 'translateY(14px) scale(0.96)',
          background:
            'radial-gradient(ellipse 72% 62% at 50% 50%, rgba(7, 13, 24, 0.56) 0%, rgba(7, 13, 24, 0.24) 56%, transparent 82%)',
          padding: '1.1rem 1.4rem',
        }}
      >
        {headlineUrdu.trim() ? (
          <NastaleeqText
            as="h2"
            goldGlow
            className="text-center font-semibold text-[#fff7e2]"
            style={{
              fontSize: 'clamp(1.7rem, 5.2vmin, 2.75rem)',
              lineHeight: 1.9,
              textShadow:
                '0 0 24px rgba(255, 206, 112, 0.65), 0 3px 14px rgba(2, 4, 10, 0.96), 0 0 4px rgba(0, 0, 0, 0.95)',
            }}
          >
            {headlineUrdu}
          </NastaleeqText>
        ) : null}

        {sublineUrdu.trim() ? (
          <NastaleeqText
            as="p"
            className="text-center text-[#ffeec9]"
            style={{
              fontSize: 'clamp(1.06rem, 2.8vmin, 1.42rem)',
              lineHeight: 2.0,
              textShadow: '0 2px 12px rgba(2, 4, 10, 0.96), 0 0 4px rgba(0, 0, 0, 0.95)',
            }}
          >
            {sublineUrdu}
          </NastaleeqText>
        ) : null}

        {sublineEn.trim() ? (
          <p
            className="mt-0.5 max-w-[460px] text-center font-serif italic text-[#fff8ee]/95"
            style={{
              fontSize: 'clamp(0.84rem, 2.2vmin, 1.06rem)',
              lineHeight: 1.5,
              textShadow: '0 2px 10px rgba(2, 4, 10, 0.98), 0 0 4px rgba(0, 0, 0, 0.95)',
            }}
          >
            {sublineEn}
          </p>
        ) : null}
      </div>

      {/* Bottom Safe-Area Replay & Continue Exploring Buttons */}
      <div
        className="flex flex-wrap items-center justify-center gap-3 transition-opacity duration-700"
        style={{
          opacity: showButtons ? 1 : 0,
          pointerEvents: showButtons ? 'auto' : 'none',
        }}
      >
        <button
          type="button"
          data-gulshan-climax-replay="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onReplay();
          }}
          className="qasr-romantic-pill flex h-[44px] cursor-pointer items-center justify-center rounded-full border border-[#e7be62]/45 px-5 text-xs text-[#ffe8a6] active:scale-95"
        >
          <NastaleeqText as="span" goldGlow>
            {replayLabel}
          </NastaleeqText>
        </button>

        <button
          type="button"
          data-gulshan-climax-continue="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onContinue();
          }}
          className="qasr-romantic-pill-bright flex h-[44px] cursor-pointer items-center justify-center rounded-full px-5 text-xs font-semibold text-[#fff7e2] active:scale-95"
        >
          <NastaleeqText as="span" goldGlow>
            {continueLabel}
          </NastaleeqText>
        </button>
      </div>
    </div>
  );
}
