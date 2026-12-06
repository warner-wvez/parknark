"use client";

/**
 * What fills the middle of a bento tile: the one thing a person should see first, sized to take
 * most of the box. Laid out the way React Bits' Magic Bento does it: a small label on top, this in
 * the middle, a short title and line below. Each fills the tile's middle (absolute, inset 0).
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useCanvasLoop } from "@/features/shared/hooks/use-canvas-loop";
import { cellNoise, glowAt, type Point } from "@/features/shared/lib/dither";
import { cn } from "@/lib/cn";
import { FitText } from "./fit-text";

/** A number as the focus, as large as the box allows on one line. */
export function FigureVisual({ value }: { value: string }) {
  return (
    <FitText min={28} max={150} className="leading-[0.9] font-bold tracking-tight whitespace-nowrap">
      {value}
    </FitText>
  );
}

/** Words as the focus, as large as the box allows over a few lines. */
export function TextVisual({ text }: { text: string }) {
  return (
    <FitText min={20} max={72} className="leading-[1.02] font-bold tracking-tight text-balance">
      {text}
    </FitText>
  );
}

/** Words set on fixed lines (an address: the number, then the street), as large as the box allows. */
export function LinesVisual({ lines }: { lines: string[] }) {
  return (
    <FitText min={20} max={72} className="leading-[1.02] font-bold tracking-tight whitespace-nowrap">
      {lines.map((line, i) => (
        <span key={line} className="block">
          {line}
          {i < lines.length - 1 && <span className="sr-only"> </span>}
        </span>
      ))}
    </FitText>
  );
}

/**
 * Bars across the box, one per hour, drawn as dots. The picked bar is solid with its reading above
 * it; the others thin out toward their base and shimmer, and dots swell near the pointer as on the
 * city line. The busiest is picked until someone points at, touches, or arrows to another one.
 * Adapted from Amicro's DitherBarChart (https://amicro.dev, MIT license, Copyright (c) 2026 Syed
 * Subhan Uddin).
 *
 * The dots are Notion blue, as on the city line, and the reading is ink: the tile sits plain on the
 * glass (Warner, 2026-12-05).
 *
 * Changes from the original: the caller's hours in place of made-up data; a fixed pattern per dot
 * in place of a new random roll every frame, so the bars shimmer instead of flicker; the swell near
 * the pointer, from Amicro's growth chart; the reading in a row of its own above the bars.
 */
export function BarsVisual({ values, peak, readings, label }: { values: number[]; peak: number; readings: string[]; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const shown = active ?? peak;
  const pointer = useRef<Point | null>(null);
  const max = Math.max(...values, 1);

  // Drawn once and held still: no dot turns on and off over time. It redraws only to read an hour.
  const { canvasRef, redraw } = useCanvasLoop((ctx, { width: w, height: h }) => {
    const colW = w / values.length;
    const barW = Math.min(colW * 0.55, 36);
    const cell = Math.max(3, Math.round(w / 160));
    ctx.fillStyle = getComputedStyle(ctx.canvas).color;
    values.forEach((v, i) => {
      const x0 = i * colW + (colW - barW) / 2;
      const barH = Math.max(cell, (v / max) * h);
      const top = h - barH;
      const picked = i === shown;
      ctx.globalAlpha = picked ? 1 : 0.75;
      for (let x = Math.floor(x0); x < x0 + barW; x += cell) {
        for (let y = h - cell; y > top - cell / 2; y -= cell) {
          if (!picked && cellNoise(x, y) >= 0.4 + 0.6 * (1 - (y - top) / barH)) continue;
          const size = Math.min(cell * 1.1, cell * ((picked ? 0.95 : 0.75) + glowAt(x, y, pointer.current, Math.max(40, h * 0.5)) * 0.25));
          ctx.fillRect(x + (cell - size) / 2, y + (cell - size) / 2, size, size);
        }
      }
    });
    ctx.globalAlpha = 1;
  }, { animate: false });

  useEffect(() => redraw(), [shown, values, redraw]);

  const pickAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const plot = canvasRef.current?.getBoundingClientRect() ?? box;
    pointer.current = { x: e.clientX - plot.left, y: e.clientY - plot.top };
    const index = Math.floor(((e.clientX - box.left) / box.width) * values.length);
    setActive(Math.min(values.length - 1, Math.max(0, index)));
    redraw();
  };
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(e.key in moves)) return;
    e.preventDefault();
    pointer.current = null;
    setActive(Math.min(values.length - 1, Math.max(0, shown + moves[e.key])));
  };
  return (
    // The top 20 px stay free for the reading.
    <div
      role="group"
      tabIndex={0}
      aria-label={`${label} Use the left and right arrow keys to read each hour.`}
      className="absolute inset-0 cursor-crosshair touch-pan-y rounded-sm text-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      onPointerMove={pickAt}
      onPointerDown={pickAt}
      onPointerLeave={(e) => {
        pointer.current = null;
        if (e.pointerType === "mouse") setActive(null);
        redraw();
      }}
      onKeyDown={step}
      onBlur={() => setActive(null)}
    >
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-x-0 top-5 bottom-0 h-[calc(100%-1.25rem)] w-full" />
      {/* The reading rides along the top row, over its bar, so taller bars never cover it. */}
      <span
        aria-hidden
        className={cn(
          "absolute top-0 text-meta font-bold whitespace-nowrap text-ink",
          shown < values.length / 4 ? "" : shown > (values.length * 3) / 4 ? "-translate-x-full" : "-translate-x-1/2",
        )}
        style={{
          left: `${((shown + (shown < values.length / 4 ? 0 : shown > (values.length * 3) / 4 ? 1 : 0.5)) / values.length) * 100}%`,
        }}
      >
        {readings[shown]}
      </span>
      <span className="sr-only" aria-live="polite">
        {active === null ? "" : readings[active]}
      </span>
    </div>
  );
}
