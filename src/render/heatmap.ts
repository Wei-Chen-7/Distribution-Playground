// Accumulating density heatmap: we bin every sample the chain visits into a
// fixed grid over world space and color each cell by how many samples landed
// in it. Over time the grid converges to the shape of the target distribution.

import { WORLD_EXTENT } from '../math/distributions';
import type { Viewport } from './viewport';
import { heatColor } from './colors';

const G = 140; // grid resolution (G x G cells)
const MIN = -WORLD_EXTENT;
const SPAN = 2 * WORLD_EXTENT;

export class Heatmap {
  /** Per-cell visit counts, row-major with row 0 = world bottom. */
  private counts = new Float32Array(G * G);
  /** Largest count seen, used to normalize colors. */
  private max = 0;

  /** Offscreen G x G canvas we paint cell colors into, then upscale. */
  private buf: HTMLCanvasElement;
  private bufCtx: CanvasRenderingContext2D;
  private image: ImageData;

  constructor() {
    this.buf = document.createElement('canvas');
    this.buf.width = G;
    this.buf.height = G;
    this.bufCtx = this.buf.getContext('2d')!;
    this.image = this.bufCtx.createImageData(G, G);
  }

  reset(): void {
    this.counts.fill(0);
    this.max = 0;
  }

  /** Record one sample at world position (x, y). */
  add(x: number, y: number): void {
    const col = ((x - MIN) / SPAN) * G;
    const row = ((y - MIN) / SPAN) * G;
    if (col < 0 || col >= G || row < 0 || row >= G) return;
    const idx = (row | 0) * G + (col | 0);
    const c = this.counts[idx] + 1;
    this.counts[idx] = c;
    if (c > this.max) this.max = c;
  }

  /** Paint the current grid onto the main canvas, scaled to the world rect. */
  draw(ctx: CanvasRenderingContext2D, vp: Viewport): void {
    if (this.max <= 0) return;
    const data = this.image.data;
    // gamma < 1 boosts low counts so sparse regions are visible early on.
    const invMax = 1 / this.max;
    for (let r = 0; r < G; r++) {
      // Image row 0 is the top of the screen = world ymax = grid's last row.
      const gridRow = G - 1 - r;
      for (let col = 0; col < G; col++) {
        const count = this.counts[gridRow * G + col];
        const t = count > 0 ? Math.pow(count * invMax, 0.45) : 0;
        heatColor(t, data, (r * G + col) * 4);
      }
    }
    this.bufCtx.putImageData(this.image, 0, 0);

    const rect = vp.worldRect();
    const prevSmoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true; // smooth gradient instead of blocky cells
    ctx.drawImage(this.buf, rect.x, rect.y, rect.size, rect.size);
    ctx.imageSmoothingEnabled = prevSmoothing;
  }
}
