// Shared math types for the Distribution Playground.

/** A point in 2D *world* space (the coordinate system the distributions live in). */
export interface Vec2 {
  x: number;
  y: number;
}

/**
 * A 2D target distribution.
 *
 * We never need the normalizing constant: Metropolis–Hastings only ever looks
 * at *ratios* of the density, so each target just exposes an UNNORMALIZED
 * log-density. Working in log-space keeps things numerically stable (densities
 * like exp(-50) would otherwise underflow to 0).
 */
export interface Distribution {
  id: string;
  /** Human-readable name shown in the picker. */
  name: string;
  /** One-sentence description of the shape, used in teaching captions. */
  blurb: string;
  /** Unnormalized log p(x, y). May return -Infinity for impossible points. */
  logDensity(x: number, y: number): number;
  /**
   * Draw one exact sample from the distribution. Used by the "flow morph"
   * mode (which needs real target points to morph toward). MCMC mode does
   * NOT use this — the whole point of MCMC is to sample from logDensity alone.
   */
  sample(rng: Rng): Vec2;
}

/** Minimal random-number source: uniform draws plus standard-normal draws. */
export interface Rng {
  /** Uniform double in [0, 1). */
  next(): number;
  /** Standard normal sample, mean 0, variance 1. */
  gaussian(): number;
}
