// App wires the control state to the Engine and runs the single rAF loop that
// drives everything. The golden rule: the loop reads settings from a ref (so it
// always sees the latest slider values without re-subscribing) and writes to the
// canvas directly — React only re-renders for control changes and throttled
// read-outs, never per frame.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine, type EngineParams, type EngineStats, type Mode, type ViewMode } from './engine/Engine';
import { getDistribution } from './math/distributions';
import { CanvasView } from './components/CanvasView';
import { Controls } from './components/Controls';
import { ModeSelector } from './components/ModeSelector';
import { DistributionPicker } from './components/DistributionPicker';
import { Readouts } from './components/Readouts';
import { Caption } from './components/Caption';

const ZERO_STATS: EngineStats = { totalSamples: 0, acceptanceRate: 0 };

export default function App() {
  // --- control state (the only things that trigger React renders) ---
  const [mode, setMode] = useState<Mode>('mcmc');
  const [distId, setDistId] = useState('mixture');
  const [sigma, setSigma] = useState(0.5);
  const [samplesPerFrame, setSamplesPerFrame] = useState(40);
  const [playing, setPlaying] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('heatmap');
  const [morphCycleMs, setMorphCycleMs] = useState(2200);

  // --- throttled read-outs ---
  const [stats, setStats] = useState<EngineStats>(ZERO_STATS);
  const [morphProgress, setMorphProgress] = useState(0);

  // --- non-reactive refs used by the animation loop ---
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const engineRef = useRef<Engine | null>(null);
  if (!engineRef.current) engineRef.current = new Engine(getDistribution(distId));

  // Mirror the latest settings into a ref the loop can read each frame.
  const latest = useRef<EngineParams & { mode: Mode; playing: boolean }>({
    sigma,
    samplesPerFrame,
    viewMode,
    morphCycleMs,
    mode,
    playing,
  });
  latest.current = { sigma, samplesPerFrame, viewMode, morphCycleMs, mode, playing };

  // Propagate distribution / mode changes to the engine.
  useEffect(() => {
    engineRef.current!.setDistribution(getDistribution(distId));
    setStats(ZERO_STATS);
  }, [distId]);

  useEffect(() => {
    engineRef.current!.setMode(mode);
  }, [mode]);

  const handleResize = useCallback((cssW: number, cssH: number, dpr: number) => {
    engineRef.current!.resize(cssW, cssH, dpr);
    const canvas = canvasRef.current;
    if (canvas) ctxRef.current = canvas.getContext('2d');
  }, []);

  const handleReset = useCallback(() => {
    engineRef.current!.reset();
    setStats(ZERO_STATS);
    setMorphProgress(0);
  }, []);

  // The animation loop. Set up once; reads everything it needs from refs.
  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    let sinceReadout = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(now - prev, 50); // clamp after tab was backgrounded
      prev = now;

      const engine = engineRef.current!;
      const params = latest.current;
      if (params.playing) engine.step(params, dt);

      const ctx = ctxRef.current;
      if (ctx) engine.render(ctx, params);

      // Refresh the numeric read-outs a few times a second, not every frame.
      sinceReadout += dt;
      if (sinceReadout >= 150) {
        sinceReadout = 0;
        if (params.mode === 'mcmc') setStats(engine.stats());
        else setMorphProgress(engine.morphProgress());
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const dist = getDistribution(distId);

  return (
    <div className="app">
      <aside className="sidebar">
        <header className="brand">
          <h1>Distribution Playground</h1>
          <p className="subtitle">Watch a sampler reveal a 2D distribution in real time.</p>
        </header>

        <section className="panel">
          <h2>Mode</h2>
          <ModeSelector mode={mode} onChange={setMode} />
        </section>

        <section className="panel">
          <h2>Target distribution</h2>
          <DistributionPicker value={distId} onChange={setDistId} />
        </section>

        <section className="panel">
          <h2>Controls</h2>
          <Controls
            mode={mode}
            playing={playing}
            onTogglePlay={() => setPlaying((p) => !p)}
            onReset={handleReset}
            sigma={sigma}
            onSigma={setSigma}
            samplesPerFrame={samplesPerFrame}
            onSamplesPerFrame={setSamplesPerFrame}
            viewMode={viewMode}
            onViewMode={setViewMode}
            morphCycleMs={morphCycleMs}
            onMorphCycleMs={setMorphCycleMs}
          />
        </section>

        <section className="panel">
          <h2>Read-outs</h2>
          <Readouts mode={mode} stats={stats} sigma={sigma} morphProgress={morphProgress} />
        </section>
      </aside>

      <main className="stage">
        <CanvasView canvasRef={canvasRef} onResize={handleResize} />
        <Caption mode={mode} dist={dist} />
      </main>
    </div>
  );
}
