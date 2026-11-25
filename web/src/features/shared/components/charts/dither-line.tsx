"use client";

/**
 * A line drawn as a field of dots: small squares in one color fill the area under the line, with a
 * faint grid above it. The dots shimmer slowly and swell near the pointer. Hover or touch a spot,
 * or focus it and use the arrow keys, to read that day: a line and a dot spring to it, and its
 * reading shows in the row above. Adapted from Amicro's DitherGrowthChart (https://amicro.dev, MIT
 * license, Copyright (c) 2026 Syed Subhan Uddin).
 *
 * Changes from the original: it draws the caller's values and readings in place of made-up data;
 * the reading sits in a row of its own above the dots instead of floating on the curve, so it never
 * covers them; it takes its color from the page (Notion's blue) instead of white; the cells are a
 * little coarser (width / 110 in place of / 180) so the dots read at tile size; it can be read with
 * the keyboard and a screen reader; and the range buttons, axes and header are left out, since the
 * tile around it says what it is.
 */
import { motion, useReducedMotion, useSpring } from "framer-motion";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useCanvasLoop } from "@/features/shared/hooks/use-canvas-loop";
import { useElementSize } from "@/features/shared/hooks/use-element-width";
import { glowAt, valueAt, type Point } from "@/features/shared/lib/dither";

type Props = {
  values: number[];
  /** One reading per point, shown when that point is picked. */
  readings: string[];
  /** What the chart is, for a screen reader. */
  label: string;
  caption: string;
};

// Side room, so the scrubber dot on the first and last day is not cut by the edge.
const PAD = 6;
// The reading's own row above the dots.
const READING_ROW = 30;
// About how wide one character of a reading is (13 px semibold), to keep the box inside the chart.
const READING_CHAR_PX = 7.4;
// The scrubber's spring, as in Amicro.
const SCRUB = { stiffness: 650, damping: 42, mass: 0.5 };

export function DitherLine({ values, readings, label, caption }: Props) {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const pointer = useRef<Point | null>(null);
  const reduceMotion = useReducedMotion();
  const max = Math.max(...values, 1);
  const last = Math.max(values.length - 1, 1);

  const { canvasRef, redraw } = useCanvasLoop((ctx, { width: w, height: h }, time, still) => {
    const cell = Math.max(4, Math.round(w / 110));
    const curveAt = (x: number) => h - (h - READING_ROW) * (valueAt(values, (x - PAD) / (w - 2 * PAD)) / max);
    ctx.fillStyle = getComputedStyle(ctx.canvas).color;
    for (let x = 0; x < w; x += cell) {
      const curveY = curveAt(x + cell / 2);
      for (let y = h - cell; y >= 0; y -= cell) {
        if (y + cell / 2 < curveY) {
          ctx.globalAlpha = 0.06;
          ctx.fillRect(x + 1, y + 1, cell - 1, cell - 1);
          continue;
        }
        const glow = glowAt(x, y, pointer.current, h * 0.35);
        const shimmer = still ? 0 : Math.sin(y * 0.1 - time * 2) * 0.07;
        const size = cell * (0.7 + shimmer + glow * 0.3);
        ctx.globalAlpha = 0.6 + glow * 0.4;
        ctx.fillRect(x + (cell - size) / 2, y + (cell - size) / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
  });

  useEffect(() => redraw(), [values, redraw]);

  // The picked day's spot; the scrubber springs there, or jumps on the first pick.
  const target = active === null ? null : { x: PAD + (active / last) * (width - 2 * PAD), y: height - (height - READING_ROW) * (values[active] / max) };
  const scrubX = useSpring(0, SCRUB);
  const scrubY = useSpring(0, SCRUB);
  const wasActive = useRef(false);
  const tx = target?.x ?? null;
  const ty = target?.y ?? null;
  useEffect(() => {
    if (tx === null || ty === null) {
      wasActive.current = false;
      return;
    }
    if (wasActive.current && !reduceMotion) {
      scrubX.set(tx);
      scrubY.set(ty);
    } else {
      scrubX.jump(tx);
      scrubY.jump(ty);
    }
    wasActive.current = true;
  }, [tx, ty, reduceMotion, scrubX, scrubY]);

  const pickAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    pointer.current = { x: e.clientX - box.left, y: e.clientY - box.top };
    const share = (pointer.current.x - PAD) / Math.max(width - 2 * PAD, 1);
    setActive(Math.min(values.length - 1, Math.max(0, Math.round(share * last))));
    redraw();
  };
  const leave = (e: PointerEvent<HTMLDivElement>) => {
    pointer.current = null;
    if (e.pointerType === "mouse") setActive(null);
    redraw();
  };
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(e.key in moves)) return;
    e.preventDefault();
    pointer.current = null;
    setActive(Math.min(values.length - 1, Math.max(0, (active ?? values.length - 1) + moves[e.key])));
  };

  const reading = active === null ? null : readings[active];
  const half = reading ? (reading.length * READING_CHAR_PX) / 2 + 8 : 0;

  return (
    <figure className="m-0 flex min-h-0 flex-1 flex-col gap-1">
      <div
        ref={ref}
        role="group"
        tabIndex={0}
        aria-label={`${label} Use the left and right arrow keys to read each day.`}
        className="relative min-h-24 flex-1 cursor-crosshair touch-pan-y rounded-sm text-blue focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue"
        onPointerMove={pickAt}
        onPointerDown={pickAt}
        onPointerLeave={leave}
        onKeyDown={step}
        onBlur={() => setActive(null)}
      >
        <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
        {target && reading && (
          <>
            <motion.span
              aria-hidden
              className="pointer-events-none absolute bottom-0 w-px bg-ink/30"
              style={{ left: scrubX, top: READING_ROW - 4 }}
            />
            <motion.span
              aria-hidden
              className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue"
              style={{ left: scrubX, top: scrubY }}
            />
            <span
              aria-hidden
              className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-sm bg-ink px-2 py-0.5 text-meta font-semibold whitespace-nowrap text-white tabular-nums shadow-raised"
              style={{ left: Math.min(Math.max(target.x, half), width - half) }}
            >
              {reading}
            </span>
          </>
        )}
        <span className="sr-only" aria-live="polite">
          {reading ?? ""}
        </span>
      </div>
      <figcaption className="text-meta text-gray">{caption}</figcaption>
    </figure>
  );
}
