# Distribution Playground

An interactive, browser-based teaching tool for **generative modeling**. Pick a
2D target probability distribution, hit play, and watch a sampler reveal and
morph into it in real time — you literally see samples fill in the shape.

Built for intro-CS students (Code in Place). Everything runs client-side; the
math is written by hand (no ML or numerical libraries) and the math modules are
commented to double as teaching material.

## Quick start

```bash
npm install
npm run dev      # open the printed localhost URL
```

```bash
npm run build    # type-check + production build into dist/
npm run lint     # oxlint
```

## What you're looking at

### Metropolis–Hastings (the core mode)

A random walker explores a target distribution it can only *evaluate*, never
sample directly:

1. From the current point, **propose** a nearby point: `x' = x + σ·N(0, I)`.
2. **Accept** it with probability `min(1, p(x') / p(x))`; otherwise stay put.
3. Either way, the current point is the next sample.

Because only the *ratio* `p(x')/p(x)` matters, the distribution's normalizing
constant cancels — which is the whole trick. We work in log-space for numerical
stability. Over time the visited points pile up into the shape of `p`.

- **Targets:** Gaussian mixture, ring, banana (warped Gaussian).
- **Visuals:** accumulating density heatmap *or* a glowing point cloud, a fading
  trail of the recent walk, the current point (white), and the last proposal
  colored green (accepted) or red (rejected).
- **Live read-outs:** total samples, recent acceptance rate, current step size.

Try cranking **σ**: acceptance plummets (big jumps usually land in thin regions
and get rejected). Shrink it: acceptance soars but the walker explores slowly.
That tension is the lesson.

### Flow morph (second mode)

A cloud of points starts as a base Gaussian and smoothly **flows into** the
selected target — one distribution literally becoming another. It's not a
trained model: we sample N points from each, pair them by sorting both sets by
angle around their centroid (so paths don't cross), and animate an eased
interpolation. Reads as a transport/flow with zero training.

## Architecture

The hot path never touches React. Control values (mode, distribution, slider
positions) live in React state; all fast-changing simulation state lives in a
mutable `Engine` and is drawn straight to canvas inside a single
`requestAnimationFrame` loop. React only re-renders for control changes and a
throttled read-out refresh (~6×/s), so the animation stays smooth.

```
src/
  math/
    rng.ts            uniform RNG (mulberry32) + Box–Muller Gaussian
    distributions.ts  targets: each exposes an unnormalized logDensity + sample()
    mcmc.ts           the Metropolis–Hastings step
    morph.ts          angle-sort pairing + eased interpolation
    types.ts          shared types
  render/
    colors.ts         palette + heatmap colormap
    viewport.ts       world ↔ screen coordinate mapping
    heatmap.ts        binning grid + upscaled density render
    draw.ts           background/axes, point stamps, trail, markers, morph cloud
  engine/
    Engine.ts         owns all simulation state; step() + render() per frame
  components/
    CanvasView, Controls, ModeSelector, DistributionPicker, Readouts,
    Caption, Slider
  App.tsx             wires controls → engine and runs the rAF loop
```

## Stack

React + TypeScript + Vite, HTML5 Canvas for all rendering, plain CSS for styling.
No backend, no dependencies beyond React.
