'use client';

import type { GulshanConservatoryHudSnapshot } from '@core/contracts/gulshan-conservatory';
import { NastaleeqText } from '@shared/typography/NastaleeqText';

export interface GulshanWildlifeWishOverlayProps {
  readonly gulshanState: GulshanConservatoryHudSnapshot | null;
  readonly onDismiss: () => void;
}

/**
 * Airy, glassless floating typography wish overlay for Gulshan-e-Gulab wildlife interactions:
 * - Supports `butterfly` foreground eye-level wishes now, and `pigeon` / `koel` / `frog` hooks for Part 3.
 * - Zero opaque plastic modal boxes — pure glowing floating typography with crisp readability shadows.
 * - Guaranteed max 1 active wish message visible at a time and safe-area clamped on 360x800 mobile.
 */
export function GulshanWildlifeWishOverlay({
  gulshanState,
  onDismiss,
}: GulshanWildlifeWishOverlayProps) {
  if (!gulshanState?.active) return null;
  if ((gulshanState.climaxPhase ?? 'IDLE') !== 'IDLE') return null;
  const msg = gulshanState.activeWishMessage;
  if (!msg || msg.opacity01 <= 0.02 || !msg.text.trim()) return null;

  const isUrdu = msg.lang === 'ur';
  const accentHex = msg.colorHex || '#ffe299';
  const isButterfly = msg.kind === 'butterfly';
  const isFrog = msg.kind === 'frog';

  // Position butterfly wish gently above/beside the fluttering butterfly without clipping viewport edges
  const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 560;
  const rawX = isButterfly ? gulshanState.activeButterflyScreenX ?? 50 : 50;
  const rawY = isButterfly ? Math.max(20, (gulshanState.activeButterflyScreenY ?? 56) - (isNarrow ? 19 : 21)) : isFrog ? 64 : 26;
  const safeX = isNarrow ? 50 : Math.max(26, Math.min(74, rawX));
  const safeY = Math.max(19, Math.min(68, rawY));

  return (
    <div
      data-gulshan-wish-overlay="true"
      data-gulshan-wish-kind={msg.kind}
      data-gulshan-wish-id={msg.wishId}
      data-gulshan-wish-entity-id={msg.entityId}
      data-gulshan-wish-lang={msg.lang}
      data-gulshan-wish-phase={gulshanState.activeButterflyPhase ?? 'idle'}
      className="pointer-events-none fixed inset-0 z-20 select-none"
    >
      <style>{`
        @keyframes gulshanWishFloat {
          0%, 100% { transform: translate(-50%, -50%) translateY(0px); }
          50% { transform: translate(-50%, -50%) translateY(-5px); }
        }
      `}</style>
      <button
        type="button"
        data-gulshan-wish-dismiss="true"
        aria-label="پیغام بند کریں"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        className="pointer-events-auto absolute max-w-[min(86vw,400px)] cursor-pointer rounded-2xl border border-[#e8b49c]/28 bg-[#0b0710]/68 px-5 py-3 text-center outline-none backdrop-blur-md transition-opacity duration-300 focus-visible:outline-none"
        style={{
          left: `${safeX}%`,
          top: `${safeY}%`,
          opacity: msg.opacity01,
          transform: 'translate(-50%, -50%)',
          animation: 'gulshanWishFloat 4.2s ease-in-out infinite',
          boxShadow: `0 12px 32px rgba(4, 2, 10, 0.72), 0 0 22px ${accentHex}24, inset 0 1px 0 rgba(255, 224, 200, 0.14)`,
        }}
      >
        <div
          dir={isUrdu ? 'rtl' : 'ltr'}
          className="flex flex-col items-center gap-1.5 text-center"
        >
          {msg.badge ? (
            <span
              className="inline-block text-[10px] font-semibold tracking-[0.22em] uppercase"
              style={{
                color: accentHex,
                textShadow: `0 0 12px ${accentHex}, 0 1px 6px rgba(0, 0, 0, 0.95)`,
              }}
            >
              {isUrdu ? (
                <NastaleeqText as="span" className="text-xs tracking-normal">
                  {msg.badge}
                </NastaleeqText>
              ) : (
                msg.badge
              )}
            </span>
          ) : null}

          {isUrdu ? (
            <NastaleeqText
              as="p"
              className="text-center font-medium text-[#fffdf8]"
              style={{
                fontSize: isNarrow ? 'clamp(1.08rem, 4.4vw, 1.38rem)' : 'clamp(1.18rem, 2.3vw, 1.56rem)',
                lineHeight: 2.05,
                textShadow: `0 0 22px ${accentHex}bb, 0 2px 12px rgba(3, 5, 10, 0.98), 0 0 4px rgba(0, 0, 0, 0.96)`,
              }}
            >
              {msg.text}
            </NastaleeqText>
          ) : (
            <p
              className="text-center font-serif italic text-[#fffdf8]"
              style={{
                fontSize: isNarrow ? 'clamp(0.98rem, 3.9vw, 1.18rem)' : 'clamp(1.06rem, 1.75vw, 1.32rem)',
                lineHeight: 1.52,
                textShadow: `0 0 22px ${accentHex}aa, 0 2px 12px rgba(3, 5, 10, 0.98), 0 0 4px rgba(0, 0, 0, 0.96)`,
              }}
            >
              {msg.text}
            </p>
          )}
          <span
            aria-hidden="true"
            className="mt-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#f5d6b8]/30 bg-[#180a13]/45 text-xs text-[#f5d6b8]/85"
          >
            &times;
          </span>
        </div>
      </button>
    </div>
  );
}
