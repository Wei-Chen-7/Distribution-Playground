// Picks which 2D target distribution the sampler chases.

import { DISTRIBUTIONS } from '../math/distributions';

interface DistributionPickerProps {
  value: string;
  onChange: (id: string) => void;
}

export function DistributionPicker({ value, onChange }: DistributionPickerProps) {
  return (
    <div className="picker">
      {DISTRIBUTIONS.map((d) => (
        <button
          key={d.id}
          className={value === d.id ? 'pick active' : 'pick'}
          onClick={() => onChange(d.id)}
          aria-pressed={value === d.id}
        >
          {d.name}
        </button>
      ))}
    </div>
  );
}
