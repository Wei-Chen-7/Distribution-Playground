// Toggles between the two sampler modes: MCMC and the flow morph.

import type { Mode } from '../engine/Engine';

interface ModeSelectorProps {
  mode: Mode;
  onChange: (mode: Mode) => void;
}

const MODES: { id: Mode; label: string }[] = [
  { id: 'mcmc', label: 'Metropolis–Hastings' },
  { id: 'morph', label: 'Flow morph' },
];

export function ModeSelector({ mode, onChange }: ModeSelectorProps) {
  return (
    <div className="segmented" role="tablist" aria-label="Sampler mode">
      {MODES.map((m) => (
        <button
          key={m.id}
          role="tab"
          aria-selected={mode === m.id}
          className={mode === m.id ? 'seg active' : 'seg'}
          onClick={() => onChange(m.id)}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
