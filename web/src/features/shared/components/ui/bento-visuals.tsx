"use client";

/**
 * What fills the middle of a bento tile: the one thing a person should see first, sized to take
 * most of the box. Laid out the way React Bits' Magic Bento does it: a small label on top, this in
 * the middle, a short title and line below. Each fills the tile's middle (absolute, inset 0).
 */
import { useState, type KeyboardEvent, type PointerEvent } from "react";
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
 * Bars across the box, one per hour. The picked bar is drawn solid with its reading above it; the
 * busiest is picked until someone points at, touches, or arrows to another one.
 */
export function BarsVisual({ values, peak, readings, label }: { values: number[]; peak: number; readings: string[]; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const shown = active ?? peak;
  const max = Math.max(...values, 1);
  const pickAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const index = Math.floor(((e.clientX - box.left) / box.width) * values.length);
    setActive(Math.min(values.length - 1, Math.max(0, index)));
  };
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(e.key in moves)) return;
    e.preventDefault();
    setActive(Math.min(values.length - 1, Math.max(0, shown + moves[e.key])));
  };
  return (
    // The top 20 px stay free for the reading.
    <div
      role="group"
      tabIndex={0}
      aria-label={`${label} Use the left and right arrow keys to read each hour.`}
      className="absolute inset-0 flex cursor-crosshair touch-pan-y items-end gap-[3px] rounded-sm pt-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      onPointerMove={pickAt}
      onPointerDown={pickAt}
      onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
      onKeyDown={step}
      onBlur={() => setActive(null)}
    >
      {values.map((v, i) => (
        <span
          key={i}
          aria-hidden
          className={cn("min-h-[3px] flex-1 rounded-t-[3px] transition-colors", i === shown ? "bg-white" : "bg-white/35")}
          style={{ height: `${(v / max) * 100}%` }}
        />
      ))}
      {/* The reading rides along the top row, over its bar, so taller bars never cover it. */}
      <span
        aria-hidden
        className={cn(
          "absolute top-0 text-meta font-bold whitespace-nowrap",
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
