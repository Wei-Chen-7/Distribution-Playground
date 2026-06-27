// Live numeric read-outs. In MCMC mode: total samples, acceptance rate, and the
// current step size. In morph mode: how far through the morph we are.

import type { EngineStats, Mode } from '../engine/Engine';

interface ReadoutsProps {
  mode: Mode;
  stats: EngineStats;
  sigma: number;
  morphProgress: number;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

export function Readouts({ mode, stats, sigma, morphProgress }: ReadoutsProps) {
  if (mode === 'morph') {
    return (
      <div className="readouts">
        <Stat label="morph progress" value={Math.round(morphProgress * 100) + '%'} />
      </div>
    );
  }
  return (
    <div className="readouts">
      <Stat label="samples" value={stats.totalSamples.toLocaleString()} />
      <Stat label="acceptance" value={(stats.acceptanceRate * 100).toFixed(1) + '%'} />
      <Stat label="step size σ" value={sigma.toFixed(2)} />
    </div>
  );
}
