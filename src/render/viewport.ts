// Maps between world coordinates (where distributions live, in [-EXTENT, EXTENT])
// and screen pixels. The world square is centered and scaled to fit the shorter
// side of the canvas, so x and y always share the same scale (no distortion).

import { WORLD_EXTENT } from '../math/distributions';

export class Viewport {
  /** Canvas size in device pixels. */
  width = 0;
  height = 0;
  /** Pixels per world unit. */
  scale = 1;
  /** Screen pixel of world origin (0,0). */
  cx = 0;
  cy = 0;

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    const side = Math.min(width, height);
    this.scale = side / (2 * WORLD_EXTENT);
    this.cx = width / 2;
    this.cy = height / 2;
  }

  /** World x -> screen x. */
  sx(x: number): number {
    return this.cx + x * this.scale;
  }
  /** World y -> screen y (note the flip: world y points up, screen y points down). */
  sy(y: number): number {
    return this.cy - y * this.scale;
  }

  /** The square screen rect covered by the world, used to place the heatmap. */
  worldRect(): { x: number; y: number; size: number } {
    const size = 2 * WORLD_EXTENT * this.scale;
    return { x: this.cx - size / 2, y: this.cy - size / 2, size };
  }
}
