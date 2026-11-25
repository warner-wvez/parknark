/**
 * The shared pieces of the dither charts: dots on a grid that fill the area under a line or the
 * height of a bar. After Amicro's dither charts (https://amicro.dev, MIT license, Copyright (c)
 * 2026 Syed Subhan Uddin).
 */

export type Point = { x: number; y: number };

export const smoothstep = (min: number, max: number, value: number) => {
  const x = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return x * x * (3 - 2 * x);
};

/** How much a dot swells near the pointer: 1 under it, easing to 0 at `radius` (Amicro's glow). */
export function glowAt(x: number, y: number, pointer: Point | null, radius: number) {
  return pointer ? 1 - smoothstep(0, radius, Math.hypot(x - pointer.x, y - pointer.y)) : 0;
}

/**
 * A fixed value from 0 to 1 for each grid cell. Amicro rolls Math.random for every dot on every
 * frame, which flickers; a fixed value per cell lets the bars shimmer with the wave instead, and
 * hold still with reduced motion.
 */
export function cellNoise(x: number, y: number) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** The value of a line at a share of the way across (0 to 1), between its two nearest points. */
export function valueAt(values: number[], share: number) {
  const exact = Math.max(0, Math.min(1, share)) * (values.length - 1);
  const i0 = Math.floor(exact);
  const i1 = Math.min(i0 + 1, values.length - 1);
  return values[i0] + (values[i1] - values[i0]) * (exact - i0);
}
