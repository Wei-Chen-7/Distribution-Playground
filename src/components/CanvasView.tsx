// Hosts the <canvas> and keeps its backing-store size in sync with its on-screen
// size (accounting for device pixel ratio, so the render stays crisp on retina).
// The actual drawing is driven by App's animation loop via the shared ref.

import { useEffect, useRef } from 'react';

interface CanvasViewProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  /** Called with CSS size + dpr whenever the canvas is (re)sized. */
  onResize: (cssWidth: number, cssHeight: number, dpr: number) => void;
}

export function CanvasView({ canvasRef, onResize }: CanvasViewProps) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const apply = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      onResize(rect.width, rect.height, dpr);
    };

    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [canvasRef, onResize]);

  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  );
}
