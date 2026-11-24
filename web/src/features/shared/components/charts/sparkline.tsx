"use client";

/**
 * A small trend line with no axes: a 2 px line, a light wash under it, and a dot on the newest
 * value. With `readings` (one line of text per point) it can be read point by point: hover or
 * touch a spot to see that day's reading above it, or focus it and use the arrow keys.
 */
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { useElementSize } from "@/features/shared/hooks/use-element-width";
import { cn } from "@/lib/cn";

/** `fill`: take the height of the space it is given (a bento tile's middle) instead of 56 px. */
type Props = {
  values: number[];
  caption: string;
  fill?: boolean;
  className?: string;
  /** One reading per point, shown when that point is picked. */
  readings?: string[];
  /** What the chart is, for a screen reader, when it can be read point by point. */
  label?: string;
};

const PAD = 6;
// A readable line starts this far down, so the reading has a row of its own above the line.
const READING_ROW = 30;
// About how wide one character of a reading is (13 px semibold), to keep the box inside the chart.
const READING_CHAR_PX = 7.4;

export function Sparkline({ values, caption, fill = false, className, readings, label }: Props) {
  const { ref, width, height: measured } = useElementSize<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const height = fill ? Math.max(measured, 40) : 56;
  const max = Math.max(...values, 1);
  const readable = Boolean(readings && readings.length === values.length);
  const top = readable ? READING_ROW : PAD;
  const points = values.map((v, i) => [
    PAD + (i / Math.max(values.length - 1, 1)) * (width - 2 * PAD),
    top + (1 - v / max) * (height - top - PAD),
  ]);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = points.at(-1);

  const pickAt = (e: PointerEvent<HTMLDivElement>) => {
    const left = e.currentTarget.getBoundingClientRect().left;
    const share = (e.clientX - left - PAD) / Math.max(width - 2 * PAD, 1);
    setActive(Math.min(values.length - 1, Math.max(0, Math.round(share * (values.length - 1)))));
  };
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(e.key in moves)) return;
    e.preventDefault();
    const from = active ?? values.length - 1;
    setActive(Math.min(values.length - 1, Math.max(0, from + moves[e.key])));
  };
  const point = active === null ? null : points[active];

  return (
    <figure className={cn("m-0 flex flex-col gap-1", fill && "min-h-0 flex-1", className)}>
      <div
        ref={ref}
        className={cn(
          fill && "relative min-h-12 flex-1",
          readable && "relative cursor-crosshair touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue",
        )}
        style={fill ? undefined : { height }}
        aria-hidden={readable ? undefined : true}
        tabIndex={readable ? 0 : undefined}
        role={readable ? "group" : undefined}
        aria-label={readable ? `${label ?? caption} Use the left and right arrow keys to read each day.` : undefined}
        onPointerMove={readable ? pickAt : undefined}
        onPointerDown={readable ? pickAt : undefined}
        onPointerLeave={readable ? (e) => e.pointerType === "mouse" && setActive(null) : undefined}
        onKeyDown={readable ? step : undefined}
        onBlur={readable ? () => setActive(null) : undefined}
      >
        {width > 0 && last && (
          // Placed absolutely when filling, so the drawing never pushes its own box taller.
          <svg width={width} height={height} aria-hidden className={cn("block overflow-visible", fill && "absolute top-0 left-0")}>
            <path d={`${line} L${last[0]},${height - PAD} L${points[0][0]},${height - PAD} Z`} className="fill-blue/10" />
            <path d={line} className="fill-none stroke-blue" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {point ? (
              <>
                <line x1={point[0]} x2={point[0]} y1={READING_ROW - 4} y2={height - PAD} className="stroke-ink/30" strokeWidth={1} />
                <circle cx={point[0]} cy={point[1]} r={5} className="fill-blue stroke-white" strokeWidth={2} />
              </>
            ) : (
              <circle cx={last[0]} cy={last[1]} r={4} className="fill-blue stroke-white" strokeWidth={2} />
            )}
          </svg>
        )}
        {readable && point && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-sm bg-ink px-2 py-0.5 text-meta font-semibold whitespace-nowrap text-white tabular-nums shadow-raised"
            style={{
              left: (() => {
                const half = (readings![active!].length * READING_CHAR_PX) / 2 + 8;
                return Math.min(Math.max(point[0], half), width - half);
              })(),
            }}
          >
            {readings![active!]}
          </span>
        )}
        {readable && (
          <span className="sr-only" aria-live="polite">
            {active === null ? "" : readings![active]}
          </span>
        )}
      </div>
      <figcaption className="text-meta text-gray">{caption}</figcaption>
    </figure>
  );
}
