// Low-level canvas drawing primitives shared by both modes.

import type { Vec2 } from '../math/types';
import { COLORS } from './colors';
import type { Viewport } from './viewport';
import { WORLD_EXTENT } from '../math/distributions';

/** Fill the background and draw subtle axes + unit gridlines. */
export function drawBackground(ctx: CanvasRenderingContext2D, vp: Viewport): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, vp.width, vp.height);

  ctx.lineWidth = 1;
  // Faint gridlines at each integer world unit.
  ctx.strokeStyle = COLORS.axis;
  ctx.beginPath();
  for (let i = -Math.floor(WORLD_EXTENT); i <= WORLD_EXTENT; i++) {
    if (i === 0) continue;
    const x = Math.round(vp.sx(i)) + 0.5;
    const y = Math.round(vp.sy(i)) + 0.5;
    ctx.moveTo(x, vp.sy(WORLD_EXTENT));
    ctx.lineTo(x, vp.sy(-WORLD_EXTENT));
    ctx.moveTo(vp.sx(-WORLD_EXTENT), y);
    ctx.lineTo(vp.sx(WORLD_EXTENT), y);
  }
  ctx.stroke();

  // Stronger x = 0 and y = 0 axes.
  ctx.strokeStyle = COLORS.axisStrong;
  ctx.beginPath();
  const ax = Math.round(vp.sx(0)) + 0.5;
  const ay = Math.round(vp.sy(0)) + 0.5;
  ctx.moveTo(ax, vp.sy(WORLD_EXTENT));
  ctx.lineTo(ax, vp.sy(-WORLD_EXTENT));
  ctx.moveTo(vp.sx(-WORLD_EXTENT), ay);
  ctx.lineTo(vp.sx(WORLD_EXTENT), ay);
  ctx.stroke();
}

/**
 * Stamp one sample onto the persistent offscreen point-cloud canvas.
 * We use the 'lighter' (additive) blend so overlapping dots brighten — dense
 * regions glow, giving a free density read-out even in plain "points" mode.
 */
export function stampSample(ctx: CanvasRenderingContext2D, vp: Viewport, x: number, y: number): void {
  const px = vp.sx(x);
  const py = vp.sy(y);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.33)';
  ctx.fillRect(px - 1, py - 1, 2.2, 2.2);
}

/** Draw the recent walk as a line that fades from faint (old) to accent (new). */
export function drawTrail(ctx: CanvasRenderingContext2D, vp: Viewport, trail: Vec2[]): void {
  if (trail.length < 2) return;
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const alpha = (i / trail.length) * 0.6;
    ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(vp.sx(a.x), vp.sy(a.y));
    ctx.lineTo(vp.sx(b.x), vp.sy(b.y));
    ctx.stroke();
  }
}

function dot(ctx: CanvasRenderingContext2D, px: number, py: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

/**
 * Draw the walker's current position (white) and the most recent proposal
 * (green if we accepted it, red if we rejected it), with a connecting line.
 */
export function drawMarkers(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  current: Vec2,
  proposal: Vec2 | null,
  proposalAccepted: boolean,
): void {
  if (proposal) {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(vp.sx(current.x), vp.sy(current.y));
    ctx.lineTo(vp.sx(proposal.x), vp.sy(proposal.y));
    ctx.stroke();

    const pcolor = proposalAccepted ? COLORS.proposalAccept : COLORS.proposalReject;
    dot(ctx, vp.sx(proposal.x), vp.sy(proposal.y), 4, pcolor);
    // Hollow ring around it for extra pop.
    ctx.strokeStyle = pcolor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(vp.sx(proposal.x), vp.sy(proposal.y), 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Current point on top, with a dark halo so it stays visible over bright cells.
  dot(ctx, vp.sx(current.x), vp.sy(current.y), 6, 'rgba(11,15,20,0.8)');
  dot(ctx, vp.sx(current.x), vp.sy(current.y), 4, COLORS.current);
}

/** Draw the flow-morph point cloud. `colorMix` ∈ [0,1] tints base->accent. */
export function drawMorphCloud(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  points: Vec2[],
  colorMix: number,
): void {
  const [ar, ag, ab] = COLORS.accentRgb;
  // Base color (cool slate) lerped toward the accent as the morph completes.
  const r = Math.round(120 + (ar - 120) * colorMix);
  const g = Math.round(140 + (ag - 140) * colorMix);
  const b = Math.round(170 + (ab - 170) * colorMix);
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.7)`;
  for (const p of points) {
    ctx.fillRect(vp.sx(p.x) - 1, vp.sy(p.y) - 1, 2.4, 2.4);
  }
}
