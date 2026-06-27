// Flow-morph mode: watch one cloud of points smoothly *become* another.
//
// This is NOT a trained model. It's a cheap, robust trick that reads like an
// optimal-transport flow:
//   1. Sample N points from a base Gaussian and N from the target.
//   2. Pair them up by sorting BOTH sets by angle around their own centroid.
//      Matching them in angular order keeps the paths from crossing, so the
//      motion looks like a coherent flow instead of a jumble.
//   3. Animate each point along a straight, eased line from base to target.

import type { Distribution, Rng, Vec2 } from './types';

export interface MorphData {
  /** Paired start (base) and end (target) positions, aligned by index. */
  base: Vec2[];
  target: Vec2[];
}

function centroid(points: Vec2[]): Vec2 {
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / points.length, y: sy / points.length };
}

/** Sort a copy of `points` by angle around their centroid (counter-clockwise). */
function sortByAngle(points: Vec2[]): Vec2[] {
  const c = centroid(points);
  return [...points].sort(
    (a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x),
  );
}

/**
 * Build a morph between an isotropic base Gaussian and `dist`.
 * Both sets are angle-sorted then paired index-for-index.
 */
export function buildMorph(dist: Distribution, rng: Rng, n: number, baseSigma = 1.0): MorphData {
  const rawBase: Vec2[] = [];
  const rawTarget: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    rawBase.push({ x: baseSigma * rng.gaussian(), y: baseSigma * rng.gaussian() });
    rawTarget.push(dist.sample(rng));
  }
  return { base: sortByAngle(rawBase), target: sortByAngle(rawTarget) };
}

/** Smooth ease-in-out (cubic). Maps [0,1] -> [0,1] with zero slope at the ends. */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
