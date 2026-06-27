// The Engine owns ALL fast-changing simulation state (the chain, the sample
// buffers, the heatmap, the morph) and knows how to advance it and draw it.
//
// Keeping this outside React is deliberate: the animation loop calls step() and
// render() up to 60×/second, and we never want that to trigger React renders.
// React only ever touches the small `EngineParams` (slider values) and reads
// `stats()` a few times a second for the read-outs.

import type { Distribution, Vec2 } from '../math/types';
import { MathRng } from '../math/rng';
import { metropolisStep, initChain, type ChainState } from '../math/mcmc';
import { buildMorph, easeInOutCubic, type MorphData } from '../math/morph';
import { Viewport } from '../render/viewport';
import { Heatmap } from '../render/heatmap';
import {
  drawBackground,
  drawTrail,
  drawMarkers,
  drawMorphCloud,
  stampSample,
} from '../render/draw';

export type Mode = 'mcmc' | 'morph';
export type ViewMode = 'heatmap' | 'points';

export interface EngineParams {
  sigma: number;
  samplesPerFrame: number;
  viewMode: ViewMode;
  /** Duration in ms of one base→target leg of the morph. */
  morphCycleMs: number;
}

export interface EngineStats {
  totalSamples: number;
  acceptanceRate: number; // 0..1
}

const TRAIL_MAX = 60;
const MORPH_N = 1600;
const MORPH_HOLD_MS = 600;
const ACCEPT_ALPHA = 0.004; // EMA weight per proposal (~250-sample window)

export class Engine {
  readonly vp = new Viewport();
  private heatmap = new Heatmap();

  // Offscreen canvas holding the accumulated point cloud (additive stamps).
  private pointsCanvas = document.createElement('canvas');
  private pointsCtx: CanvasRenderingContext2D;

  private rng: MathRng;
  private seed: number;
  private dist: Distribution;

  private mode: Mode = 'mcmc';

  // --- MCMC state ---
  private chain: ChainState;
  private trail: Vec2[] = [];
  private lastProposal: Vec2 | null = null;
  private lastAccepted = false;
  private totalSamples = 0;
  // Acceptance rate as an exponential moving average over recent proposals
  // (≈ last 1/ACCEPT_ALPHA samples). A *recent* rate, rather than a cumulative
  // one, makes the read-out react immediately when you drag the step-size
  // slider — exactly the cause-and-effect we want students to see.
  private acceptRate = 0;
  private acceptWarmed = false;

  // --- Morph state ---
  private morph: MorphData | null = null;
  private morphScratch: Vec2[] = [];
  private morphT = 0;
  private morphDir = 1;
  private morphHold = 0;

  constructor(dist: Distribution) {
    this.seed = (Math.random() * 2 ** 32) >>> 0;
    this.rng = new MathRng(this.seed);
    this.dist = dist;
    this.pointsCtx = this.pointsCanvas.getContext('2d')!;
    this.pointsCtx.globalCompositeOperation = 'lighter';
    this.chain = this.freshChain();
  }

  // -- lifecycle ------------------------------------------------------------

  private freshChain(): ChainState {
    // Start near the origin (finite density for every target) and let the
    // walker climb toward the mass on its own — that "discovery" is the lesson.
    return initChain(this.dist, this.rng.gaussian() * 0.4, this.rng.gaussian() * 0.4);
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    const w = Math.max(1, Math.round(cssWidth * dpr));
    const h = Math.max(1, Math.round(cssHeight * dpr));
    this.vp.resize(w, h);
    // The point cloud lives in device pixels, so a resize invalidates it.
    // The heatmap is in world space and survives untouched.
    this.pointsCanvas.width = w;
    this.pointsCanvas.height = h;
    this.pointsCtx.globalCompositeOperation = 'lighter';
  }

  setMode(mode: Mode): void {
    this.mode = mode;
    if (mode === 'morph') this.rebuildMorph();
  }

  setDistribution(dist: Distribution): void {
    this.dist = dist;
    // Switching targets mid-run: clear accumulation so we don't blend two
    // distributions together, and restart the walker for the new shape.
    this.clearSamples();
    this.chain = this.freshChain();
    if (this.mode === 'morph') this.rebuildMorph();
  }

  /** Full reset: new random seed, empty everything. */
  reset(): void {
    this.seed = (Math.random() * 2 ** 32) >>> 0;
    this.rng = new MathRng(this.seed);
    this.clearSamples();
    this.chain = this.freshChain();
    if (this.mode === 'morph') this.rebuildMorph();
  }

  private clearSamples(): void {
    this.heatmap.reset();
    this.pointsCtx.clearRect(0, 0, this.pointsCanvas.width, this.pointsCanvas.height);
    this.trail = [];
    this.lastProposal = null;
    this.lastAccepted = false;
    this.totalSamples = 0;
    this.acceptRate = 0;
    this.acceptWarmed = false;
  }

  private rebuildMorph(): void {
    this.morph = buildMorph(this.dist, this.rng, MORPH_N);
    this.morphScratch = this.morph.base.map((p) => ({ x: p.x, y: p.y }));
    this.morphT = 0;
    this.morphDir = 1;
    this.morphHold = MORPH_HOLD_MS;
  }

  // -- per-frame advance ----------------------------------------------------

  step(params: EngineParams, dtMs: number): void {
    if (this.mode === 'mcmc') this.stepMcmc(params);
    else this.stepMorph(params, dtMs);
  }

  private stepMcmc(params: EngineParams): void {
    const n = params.samplesPerFrame;
    for (let i = 0; i < n; i++) {
      const result = metropolisStep(this.chain, this.dist, params.sigma, this.rng);
      this.totalSamples++;
      const hit = result.accepted ? 1 : 0;
      if (!this.acceptWarmed) {
        this.acceptRate = hit;
        this.acceptWarmed = true;
      } else {
        this.acceptRate += ACCEPT_ALPHA * (hit - this.acceptRate);
      }
      // Record the chain's CURRENT state every iteration (a rejection re-counts
      // the same point — that's what makes the histogram an unbiased estimate
      // of the target). Stamp it for the point cloud and bin it for the heatmap.
      stampSample(this.pointsCtx, this.vp, this.chain.x, this.chain.y);
      this.heatmap.add(this.chain.x, this.chain.y);
      this.trail.push({ x: this.chain.x, y: this.chain.y });
      this.lastProposal = { x: result.proposalX, y: result.proposalY };
      this.lastAccepted = result.accepted;
    }
    if (this.trail.length > TRAIL_MAX) this.trail.splice(0, this.trail.length - TRAIL_MAX);
  }

  private stepMorph(params: EngineParams, dtMs: number): void {
    if (this.morphHold > 0) {
      this.morphHold -= dtMs;
      return;
    }
    this.morphT += (this.morphDir * dtMs) / params.morphCycleMs;
    if (this.morphT >= 1) {
      this.morphT = 1;
      this.morphDir = -1;
      this.morphHold = MORPH_HOLD_MS;
    } else if (this.morphT <= 0) {
      this.morphT = 0;
      this.morphDir = 1;
      this.morphHold = MORPH_HOLD_MS;
    }
  }

  // -- rendering ------------------------------------------------------------

  render(ctx: CanvasRenderingContext2D, params: EngineParams): void {
    drawBackground(ctx, this.vp);
    if (this.mode === 'mcmc') this.renderMcmc(ctx, params);
    else this.renderMorph(ctx);
  }

  private renderMcmc(ctx: CanvasRenderingContext2D, params: EngineParams): void {
    if (params.viewMode === 'heatmap') this.heatmap.draw(ctx, this.vp);
    else ctx.drawImage(this.pointsCanvas, 0, 0);

    drawTrail(ctx, this.vp, this.trail);
    drawMarkers(ctx, this.vp, this.chain, this.lastProposal, this.lastAccepted);
  }

  private renderMorph(ctx: CanvasRenderingContext2D): void {
    if (!this.morph) return;
    const e = easeInOutCubic(this.morphT);
    const { base, target } = this.morph;
    for (let i = 0; i < base.length; i++) {
      this.morphScratch[i].x = base[i].x + (target[i].x - base[i].x) * e;
      this.morphScratch[i].y = base[i].y + (target[i].y - base[i].y) * e;
    }
    drawMorphCloud(ctx, this.vp, this.morphScratch, e);
  }

  // -- read-outs ------------------------------------------------------------

  stats(): EngineStats {
    return {
      totalSamples: this.totalSamples,
      acceptanceRate: this.acceptRate,
    };
  }

  /** Eased morph progress in [0,1], for the morph-mode read-out. */
  morphProgress(): number {
    return easeInOutCubic(this.morphT);
  }
}
