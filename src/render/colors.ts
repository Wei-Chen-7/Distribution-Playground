// Central palette. Dark canvas, high-contrast samples, ONE restrained accent.

export const COLORS = {
  bg: '#0b0f14',
  axis: 'rgba(148, 163, 184, 0.10)',
  axisStrong: 'rgba(148, 163, 184, 0.22)',

  accent: '#38bdf8', // sky-400 — the single accent, used for samples + heatmap
  accentRgb: [56, 189, 248] as const,

  current: '#ffffff', // the walker's current position
  proposalAccept: '#4ade80', // green-400 — a proposal we moved to
  proposalReject: '#f87171', // red-400  — a proposal we rejected
} as const;

/**
 * Heatmap colormap: maps a normalized intensity t ∈ [0,1] to an RGBA pixel,
 * fading from the dark background up through the accent to a hot white core.
 * Empty cells (t≈0) come out transparent so the background shows through.
 */
export function heatColor(t: number, out: Uint8ClampedArray, offset: number): void {
  // Two-segment ramp: bg -> accent (lower half), accent -> white (upper half).
  const [ar, ag, ab] = COLORS.accentRgb;
  let r: number;
  let g: number;
  let b: number;
  if (t < 0.5) {
    const u = t / 0.5;
    r = 12 + (ar - 12) * u;
    g = 18 + (ag - 18) * u;
    b = 24 + (ab - 24) * u;
  } else {
    const u = (t - 0.5) / 0.5;
    r = ar + (255 - ar) * u;
    g = ag + (255 - ag) * u;
    b = ab + (255 - ab) * u;
  }
  out[offset] = r;
  out[offset + 1] = g;
  out[offset + 2] = b;
  // Ramp alpha up quickly so even sparse cells are visible, but keep empties clear.
  out[offset + 3] = Math.min(255, t * 900);
}
