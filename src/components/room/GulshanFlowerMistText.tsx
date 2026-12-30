'use client';

import type { GulshanActiveMistMessage, GulshanConservatoryHudSnapshot } from '@core/contracts/gulshan-conservatory';
import { NastaleeqText } from '@shared/typography/NastaleeqText';

export interface GulshanFlowerMistTextProps {
  readonly gulshanState: GulshanConservatoryHudSnapshot | null;
  readonly onRetractText: () => void;
}

/**
 * Boxless luminous Urdu calligraphy emerging continuously out of single-origin
 * cone mist plumes above tapped hero flowers inside Gulshan-e-Gulab:
 * Supports concurrent rendering during brisk `Flower A -> Flower B` handoffs
 * so A visibly sweeps smoothly back inside Flower A while B blooms out of Flower B.
 */
export function GulshanFlowerMistText({
  gulshanState,
  onRetractText,
}: GulshanFlowerMistTextProps) {
  if (!gulshanState?.active) return null;
  if ((gulshanState.climaxPhase ?? 'IDLE') !== 'IDLE') return null;
  // Strict mutual readability guard: never stack hero flower mist text over an active wildlife wish
  if (gulshanState.activeWishMessage && gulshanState.activeWishMessage.opacity01 > 0.02) {
    return null;
  }

  const fallbackSingle: GulshanActiveMistMessage[] =
    gulshanState.activeEntry &&
    gulshanState.flowerPhase !== 'idle' &&
    gulshanState.coneProgress01 > 0.015
      ? [
          {
            flowerId: gulshanState.activeFlowerId ?? gulshanState.activeEntry.id,
            entry: gulshanState.activeEntry,
            flowerPhase: gulshanState.flowerPhase,
            coneProgress01: gulshanState.coneProgress01,
            projectedX: gulshanState.projectedX,
            projectedY: gulshanState.projectedY,
            flowerOriginX: gulshanState.flowerOriginX,
            flowerOriginY: gulshanState.flowerOriginY,
          },
        ]
      : [];

  const items = (
    gulshanState.activeMessages && gulshanState.activeMessages.length > 0
      ? gulshanState.activeMessages
      : fallbackSingle
  ).filter((m) => m.coneProgress01 > 0.015 && m.flowerPhase !== 'idle' && m.entry.urduText.trim().length > 0);

  if (items.length === 0) return null;

  const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 560;

  return (
    <div
      data-gulshan-mist-overlay="true"
      data-gulshan-flower-id={gulshanState.activeFlowerId ?? 'none'}
      data-gulshan-flower-phase={gulshanState.flowerPhase}
      data-gulshan-cone-progress={gulshanState.coneProgress01}
      data-gulshan-active-count={items.length}
      className="pointer-events-none fixed inset-0 z-20 select-none"
    >
      <style>{`
        @keyframes gulshanMistFloat {
          0%, 100% { transform: translate(-50%, -50%) translateY(0px) rotate(-0.55deg); }
          50% { transform: translate(-50%, -50%) translateY(-6px) rotate(0.55deg); }
        }
      `}</style>
      {items.map((msg) => {
        const p = Math.max(0, Math.min(1, msg.coneProgress01));
        const eased = 1 - Math.pow(1 - p, 2.6);
        const safeTargetX = isNarrow
          ? Math.max(46, Math.min(54, msg.projectedX))
          : Math.max(22, Math.min(78, msg.projectedX));

        const curX = msg.flowerOriginX + (safeTargetX - msg.flowerOriginX) * eased;
        const curY = msg.flowerOriginY + (msg.projectedY - msg.flowerOriginY) * eased;

        const scale = 0.14 + eased * 0.86;
        const blurPx = (1 - eased) * 3.6;
        const opacity = Math.min(1, 0.18 + eased * 1.15);
        const glowHex = msg.entry.glowHex;
        const isPrimary = msg.flowerId === gulshanState.activeFlowerId;

        return (
          <button
            key={msg.flowerId}
            type="button"
            data-gulshan-mist-text-btn={isPrimary ? 'true' : undefined}
            data-gulshan-mist-item={msg.flowerId}
            data-gulshan-mist-phase={msg.flowerPhase}
            data-gulshan-mist-progress={msg.coneProgress01}
            aria-label="پیغام بند کریں"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => {
              e.stopPropagation();
              if (isPrimary) onRetractText();
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (isPrimary) onRetractText();
            }}
            className={`${
              isPrimary ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
            } absolute rounded-2xl border border-[#e8b49c]/28 bg-[#0b0710]/68 px-5 py-3.5 outline-none backdrop-blur-md transition-opacity duration-300 focus-visible:outline-none`}
            style={{
              left: `${curX}%`,
              top: `${curY}%`,
              width: 'min(86vw, 420px)',
              opacity,
              transform:
                msg.flowerPhase === 'floating'
                  ? undefined
                  : `translate(-50%, -50%) scale(${scale.toFixed(3)})`,
              animation:
                msg.flowerPhase === 'floating'
                  ? 'gulshanMistFloat 4.6s ease-in-out infinite'
                  : undefined,
              filter: blurPx > 0.25 ? `blur(${blurPx.toFixed(2)}px)` : 'none',
              boxShadow: `0 12px 34px rgba(4, 2, 10, 0.72), 0 0 24px ${glowHex}22, inset 0 1px 0 rgba(255, 224, 200, 0.14)`,
            }}
          >
            <div className="flex flex-col items-center gap-1.5 text-center">
              <NastaleeqText
                as="p"
                className="text-center font-medium text-[#fffdf8]"
                style={{
                  fontSize: 'clamp(1.08rem, 3.8vmin, 1.52rem)',
                  lineHeight: 2.1,
                  textShadow: `0 0 18px ${glowHex}, 0 2px 10px rgba(4, 6, 12, 0.96), 0 0 5px rgba(0, 0, 0, 0.95)`,
                }}
              >
                {msg.entry.urduText}
              </NastaleeqText>
              {msg.entry.subtitle ? (
                <NastaleeqText
                  as="span"
                  className="text-xs text-[#fde7b4]/90"
                  style={{
                    opacity: eased * 0.92,
                    textShadow: '0 1px 6px rgba(0, 0, 0, 0.92)',
                  }}
                >
                  {msg.entry.subtitle}
                </NastaleeqText>
              ) : null}
              {isPrimary ? (
                <span
                  aria-hidden="true"
                  className="mt-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#f5d6b8]/30 bg-[#180a13]/45 text-xs text-[#f5d6b8]/85"
                >
                  &times;
                </span>
              ) : null}
            </div>
          </button>
        );
      })}
    </div>
  );
}
