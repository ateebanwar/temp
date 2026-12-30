'use client';

import { useCallback, useState } from 'react';
import { LoadingScreen } from '@/components/LoadingScreen';
import { GulshanScene } from '@/components/room/GulshanScene';

export function GulshanExperience() {
  const [progress, setProgress] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleProgress = useCallback((pct: number) => {
    setProgress((prev) => (pct > prev ? pct : prev));
  }, []);

  const handleReady = useCallback(() => {
    setProgress(100);
    setIsReady(true);
    // Begin soft reveal shortly after the LoadingScreen hits 100% and begins fading
    setTimeout(() => {
      setRevealed(true);
    }, 320);
  }, []);

  const handleError = useCallback((msg: string) => {
    setError(msg);
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#090407]">
      <GulshanScene
        onProgress={handleProgress}
        onReady={handleReady}
        onError={handleError}
        revealed={revealed}
      />
      <LoadingScreen progress={progress} isReady={isReady} error={error} />
    </main>
  );
}
