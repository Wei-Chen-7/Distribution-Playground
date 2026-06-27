// The always-visible teaching caption: one sentence describing exactly what the
// viewer is watching right now. Updates with the mode and the chosen target.

import type { Distribution } from '../math/types';
import type { Mode } from '../engine/Engine';

interface CaptionProps {
  mode: Mode;
  dist: Distribution;
}

export function Caption({ mode, dist }: CaptionProps) {
  const text =
    mode === 'mcmc' ? (
      <>
        <strong>Metropolis–Hastings</strong> is exploring {dist.name.toLowerCase()} —{' '}
        {dist.blurb}. It proposes a random hop from the white point; green hops are
        accepted, red are rejected, and the samples pile up into the distribution's shape.
      </>
    ) : (
      <>
        A base Gaussian cloud <strong>flows into {dist.name.toLowerCase()}</strong>: every
        dot follows a fixed, non-crossing path from start to target — one distribution
        literally becoming another, no training required.
      </>
    );
  return <p className="caption">{text}</p>;
}
