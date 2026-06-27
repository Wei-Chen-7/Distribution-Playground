// Metropolis–Hastings: the core sampler.
//
// The whole algorithm in one breath:
//   1. From the current point, PROPOSE a nearby point by adding Gaussian noise.
//   2. Compare densities. If the proposal is in a denser region, always go.
//      If it's in a thinner region, go only *sometimes* — with probability
//      equal to the density ratio.
//   3. Whether you moved or not, the current point is your next sample.
//
// Because we only ever use the RATIO p(x')/p(x), the normalizing constant of
// the target cancels out — which is why we can sample a distribution we can
// only evaluate up to a constant. We do the comparison in log-space:
//
//     accept  ⇔  log(U) < log p(x') - log p(x),   U ~ Uniform(0,1)

import type { Distribution, Rng } from './types';

/** The walker's current location and its cached log-density (so we don't recompute it). */
export interface ChainState {
  x: number;
  y: number;
  logp: number;
}

/** What happened on one proposal — handed to the renderer to draw the proposal marker. */
export interface StepResult {
  /** Proposed coordinates (drawn as the "last proposal" dot). */
  proposalX: number;
  proposalY: number;
  /** Did we move to the proposal? */
  accepted: boolean;
}

/** Start a fresh chain at the given point. */
export function initChain(dist: Distribution, x: number, y: number): ChainState {
  return { x, y, logp: dist.logDensity(x, y) };
}

/**
 * Run a single Metropolis–Hastings step, mutating `state` in place.
 *
 * The proposal is symmetric (x' = x + σ·N(0, I)), so the Hastings correction
 * term is 1 and the accept rule is just the density ratio.
 */
export function metropolisStep(
  state: ChainState,
  dist: Distribution,
  sigma: number,
  rng: Rng,
): StepResult {
  const proposalX = state.x + sigma * rng.gaussian();
  const proposalY = state.y + sigma * rng.gaussian();
  const proposalLogp = dist.logDensity(proposalX, proposalY);

  const logRatio = proposalLogp - state.logp;
  // Accept if uphill (logRatio >= 0) or by luck. The isFinite guard lets a
  // chain that started in a zero-density spot (logp = -Inf) escape on its
  // first finite proposal.
  const accepted =
    (logRatio >= 0 && Number.isFinite(proposalLogp)) ||
    Math.log(rng.next()) < logRatio;

  if (accepted) {
    state.x = proposalX;
    state.y = proposalY;
    state.logp = proposalLogp;
  }

  return { proposalX, proposalY, accepted };
}
