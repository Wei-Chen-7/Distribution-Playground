// The 2D target distributions the sampler chases.
//
// Each one exposes:
//   - logDensity(x, y): the UNNORMALIZED log-density. This is all MCMC needs.
//   - sample(rng):      one exact draw, used only by the flow-morph mode.
//
// All shapes are tuned to sit comfortably inside the world square defined by
// WORLD_EXTENT below, so they render nicely without per-distribution zoom.

import type { Distribution, Vec2 } from './types';

/** Half-width of the (square) world. World spans [-EXTENT, EXTENT] on both axes. */
export const WORLD_EXTENT = 4.5;

// ----------------------------------------------------------------------------
// (a) Mixture of Gaussians
// ----------------------------------------------------------------------------
// p(x,y) = Σ_i w_i * exp(-||(x,y) - μ_i||² / (2 σ_i²))
//
// A handful of round bumps. Great first target: students immediately see the
// point cloud pool into separate blobs, and that the sampler must "hop" between
// them across low-density gaps.

interface GaussComponent {
  mu: Vec2;
  sigma: number;
  weight: number;
}

function makeMixture(components: GaussComponent[]): Distribution {
  // Precompute log(weight) and the -1/(2σ²) factor for each bump.
  const parts = components.map((c) => ({
    mux: c.mu.x,
    muy: c.mu.y,
    inv2s2: 1 / (2 * c.sigma * c.sigma),
    sigma: c.sigma,
    logW: Math.log(c.weight),
  }));
  const totalWeight = components.reduce((s, c) => s + c.weight, 0);

  return {
    id: 'mixture',
    name: 'Gaussian mixture',
    blurb: 'three Gaussian bumps the sampler must hop between',
    logDensity(x, y) {
      // log Σ_i exp(logW_i - r²_i * inv2s2_i), computed with the
      // log-sum-exp trick so we never overflow/underflow.
      let max = -Infinity;
      const terms = new Array(parts.length);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const dx = x - p.mux;
        const dy = y - p.muy;
        const t = p.logW - (dx * dx + dy * dy) * p.inv2s2;
        terms[i] = t;
        if (t > max) max = t;
      }
      let sum = 0;
      for (let i = 0; i < terms.length; i++) sum += Math.exp(terms[i] - max);
      return max + Math.log(sum);
    },
    sample(rng) {
      // Pick a component proportional to its weight, then draw from it.
      let u = rng.next() * totalWeight;
      let chosen = parts[parts.length - 1];
      for (const p of parts) {
        u -= Math.exp(p.logW);
        if (u <= 0) {
          chosen = p;
          break;
        }
      }
      return {
        x: chosen.mux + chosen.sigma * rng.gaussian(),
        y: chosen.muy + chosen.sigma * rng.gaussian(),
      };
    },
  };
}

// ----------------------------------------------------------------------------
// (b) Ring
// ----------------------------------------------------------------------------
// p(x,y) = exp(-(sqrt(x²+y²) - r0)² / (2 w²))
//
// A thin annulus. Density depends only on the radius, so the sampler is happy
// anywhere on the circle — a satisfying "halo" fills in.

function makeRing(r0: number, w: number): Distribution {
  const inv2w2 = 1 / (2 * w * w);
  return {
    id: 'ring',
    name: 'Ring',
    blurb: 'a thin circular halo of radius ' + r0,
    logDensity(x, y) {
      const r = Math.sqrt(x * x + y * y);
      const d = r - r0;
      return -(d * d) * inv2w2;
    },
    sample(rng) {
      const theta = rng.next() * 2 * Math.PI;
      const r = r0 + w * rng.gaussian();
      return { x: r * Math.cos(theta), y: r * Math.sin(theta) };
    },
  };
}

// ----------------------------------------------------------------------------
// (c) Banana (warped Gaussian, Rosenbrock-style)
// ----------------------------------------------------------------------------
// Take a Gaussian in x, then bend the y-coordinate along a parabola in x:
//
//   E(x,y) = x²/(2 σx²) + (y - c·(x² - k))² / (2 σy²)
//   p(x,y) ∝ exp(-E)
//
// The result is a curved "banana" valley. It's the classic stress-test for
// samplers: the curvature means a single step size is too big in the thin
// direction and too small along the bend.

function makeBanana(sx: number, sy: number, c: number, k: number): Distribution {
  const inv2sx2 = 1 / (2 * sx * sx);
  const inv2sy2 = 1 / (2 * sy * sy);
  return {
    id: 'banana',
    name: 'Banana',
    blurb: 'a curved valley that trips up naive samplers',
    logDensity(x, y) {
      const curve = c * (x * x - k);
      const dy = y - curve;
      return -(x * x) * inv2sx2 - dy * dy * inv2sy2;
    },
    sample(rng) {
      const x = sx * rng.gaussian();
      const y = c * (x * x - k) + sy * rng.gaussian();
      return { x, y };
    },
  };
}

// ----------------------------------------------------------------------------
// Registry
// ----------------------------------------------------------------------------

export const DISTRIBUTIONS: Distribution[] = [
  makeMixture([
    { mu: { x: -1.9, y: -1.3 }, sigma: 0.6, weight: 1.0 },
    { mu: { x: 2.0, y: 1.7 }, sigma: 0.7, weight: 1.0 },
    { mu: { x: 1.6, y: -1.9 }, sigma: 0.5, weight: 0.8 },
  ]),
  makeRing(2.6, 0.32),
  makeBanana(1.5, 0.5, 0.45, 2.0),
];

export function getDistribution(id: string): Distribution {
  return DISTRIBUTIONS.find((d) => d.id === id) ?? DISTRIBUTIONS[0];
}
