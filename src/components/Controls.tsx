// The interactive control panel: sliders + transport buttons. Every control is
// live — changing it takes effect on the very next animation frame, no restart.

import type { Mode, ViewMode } from '../engine/Engine';
import { Slider } from './Slider';

interface ControlsProps {
  mode: Mode;
  playing: boolean;
  onTogglePlay: () => void;
  onReset: () => void;

  // MCMC controls
  sigma: number;
  onSigma: (v: number) => void;
  samplesPerFrame: number;
  onSamplesPerFrame: (v: number) => void;
  viewMode: ViewMode;
  onViewMode: (v: ViewMode) => void;

  // Morph controls
  morphCycleMs: number;
  onMorphCycleMs: (v: number) => void;
}

export function Controls(props: ControlsProps) {
  const { mode, playing } = props;
  return (
    <div className="controls">
      <div className="transport">
        <button className="btn primary" onClick={props.onTogglePlay}>
          {playing ? '❚❚ Pause' : '▶ Play'}
        </button>
        <button className="btn" onClick={props.onReset}>
          ↺ Reset
        </button>
      </div>

      {mode === 'mcmc' ? (
        <>
          <Slider
            label="Proposal step size σ"
            value={props.sigma}
            min={0.05}
            max={2}
            step={0.01}
            onChange={props.onSigma}
            format={(v) => v.toFixed(2)}
          />
          <Slider
            label="Samples per frame"
            value={props.samplesPerFrame}
            min={1}
            max={600}
            step={1}
            onChange={props.onSamplesPerFrame}
          />
          <div className="control">
            <span className="control-label">View</span>
            <div className="segmented small">
              <button
                className={props.viewMode === 'heatmap' ? 'seg active' : 'seg'}
                onClick={() => props.onViewMode('heatmap')}
              >
                Heatmap
              </button>
              <button
                className={props.viewMode === 'points' ? 'seg active' : 'seg'}
                onClick={() => props.onViewMode('points')}
              >
                Points
              </button>
            </div>
          </div>
        </>
      ) : (
        <Slider
          label="Morph duration"
          value={props.morphCycleMs}
          min={600}
          max={5000}
          step={100}
          onChange={props.onMorphCycleMs}
          format={(v) => (v / 1000).toFixed(1) + ' s'}
        />
      )}
    </div>
  );
}
