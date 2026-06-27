// Hand-written pseudo-random number generation.
//
// We deliberately avoid Math.random() so the playground is *reproducible*:
// each Reset re-seeds the chain, and two runs with the same seed look the same.
// This file is also teaching material, so the math is spelled out.

import type { Rng } from './types';

/**
 * mulberry32 — a tiny, fast 32-bit PRNG.
 *
 * It keeps a single 32-bit integer of state and scrambles it with a few
 * multiplies and xor-shifts each call. Not cryptographic, but its output is
 * statistically uniform enough for visualization and Monte-Carlo demos.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0; // force unsigned 32-bit
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // divide by 2^32 -> [0,1)
  };
}

/**
 * Concrete RNG: uniform draws from mulberry32, Gaussian draws via Box–Muller.
 *
 * Box–Muller turns two independent uniforms u1, u2 in (0,1] into two
 * independent standard normals:
 *
 *     z0 = sqrt(-2 ln u1) * cos(2π u2)
 *     z1 = sqrt(-2 ln u1) * sin(2π u2)
 *
 * We return z0 now and cache z1 for the next call, so two normals cost one
 * pair of uniforms.
 */
export class MathRng implements Rng {
  private uniform: () => number;
  private spare: number | null = null;

  constructor(seed: number = (Math.random() * 2 ** 32) >>> 0) {
    this.uniform = mulberry32(seed);
  }

  next(): number {
    return this.uniform();
  }

  gaussian(): number {
    if (this.spare !== null) {
      const s = this.spare;
      this.spare = null;
      return s;
    }
    // Avoid u1 === 0, which would make ln(u1) = -Infinity.
    let u1 = this.uniform();
    while (u1 <= 1e-12) u1 = this.uniform();
    const u2 = this.uniform();
    const radius = Math.sqrt(-2 * Math.log(u1));
    const theta = 2 * Math.PI * u2;
    this.spare = radius * Math.sin(theta);
    return radius * Math.cos(theta);
  }
}
