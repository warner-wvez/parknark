"use client";

/**
 * When officers write tickets: one row per day of the week, one cell per hour, darker blue for
 * more tickets on an average day (one hue, light to dark, from Notion's blue scale). Hovering a
 * cell, or the arrow keys once the grid has focus, reads it; the table below holds every number.
 */
import { useState } from "react";
import { clockText, countText } from "@/features/shared/lib/format";
import { cn } from "@/lib/cn";
import { WEEKDAYS } from "../lib/range";

/** Light to dark. The first step is for hours with almost no tickets. */
const STEPS = ["bg-blue-100", "bg-surface", "bg-blue-300", "bg-blue-400", "bg-blue", "bg-blue-800"];
const CUTS = [0.02, 0.1, 0.25, 0.45, 0.7];

function step(value: number, max: number): string {
  const share = max ? value / max : 0;
  const i = CUTS.findIndex((cut) => share < cut);
  return STEPS[i === -1 ? STEPS.length - 1 : i];
}

function hourText(h: number): string {
  return `${clockText(h * 60).replace(":00", "")} to ${clockText(((h + 1) % 24) * 60).replace(":00", "")}`;
}

function aboutText(value: number): string {
  return value < 1 ? "fewer than 1 ticket" : `about ${countText(Math.round(value))} tickets`;
}

type Props = { grid: number[][]; days: number[]; label: string };

export function WeekHeatmap({ grid, days, label }: Props) {
  const [active, setActive] = useState<[number, number] | null>(null);
  const max = Math.max(...grid.flat(), 1);
  const move = (dr: number, dc: number) =>
    setActive((a) => {
      const [r, c] = a ?? [0, 0];
      return a ? [(r + dr + 7) % 7, (c + dc + 24) % 24] : [0, 0];
    });

  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        tabIndex={0}
        aria-label={`${label}. Use the arrow keys to read each hour of each day.`}
        className="relative flex flex-col gap-0.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue"
        onKeyDown={(e) => {
          const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
          if (moves[e.key]) {
            e.preventDefault();
            move(...moves[e.key]);
          }
        }}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
      >
        {grid.map((hours, r) => (
          <div key={WEEKDAYS[r]} className="flex items-center gap-2">
            <span className="w-9 shrink-0 text-meta text-gray">{WEEKDAYS[r].slice(0, 3)}</span>
            <div className="grid flex-1 grid-cols-24 gap-0.5">
              {hours.map((value, h) => (
                <div
                  key={h}
                  onPointerEnter={() => setActive([r, h])}
                  className={cn(
                    "h-5 rounded-[2px] sm:h-6",
                    step(value, max),
                    active && active[0] === r && active[1] === h && "outline-2 outline-offset-1 outline-ink",
                  )}
                />
              ))}
            </div>
          </div>
        ))}
        <div className="flex items-center gap-2" aria-hidden>
          <span className="w-9 shrink-0" />
          <div className="flex flex-1 justify-between text-meta text-gray">
            {["12 AM", "6 AM", "12 PM", "6 PM", "12 AM"].map((t, i) => (
              <span key={i}>{t}</span>
            ))}
          </div>
        </div>
        {active && (
          <div
            role="status"
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-sm bg-white px-2 py-1 whitespace-nowrap shadow-raised"
            style={{ left: `calc(2.75rem + ${((active[1] + 0.5) / 24) * 100}% - ${((active[1] + 0.5) / 24) * 2.75}rem)`, top: active[0] * 26 }}
          >
            <span className="block text-body font-semibold text-ink">{aboutText(grid[active[0]][active[1]])}</span>
            <span className="block text-meta text-gray">
              {WEEKDAYS[active[0]]}s, {hourText(active[1])}
            </span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 text-meta text-gray">
        <span>Fewer</span>
        {STEPS.map((s) => (
          <span key={s} className={cn("size-3 rounded-[2px]", s)} aria-hidden />
        ))}
        <span>More (up to about {countText(Math.round(max))} an hour)</span>
      </div>
      <details className="text-meta text-gray">
        {/* 36 px with a mouse, 44 px on any touch screen (Warner's pick, 2026-12-06). */}
        <summary className="pn-tap-text w-fit min-h-9 cursor-pointer text-blue max-sm:min-h-11 pointer-coarse:min-h-11">Show as a table</summary>
        <div className="overflow-x-auto">
          <table className="mt-1 text-body text-ink">
            <thead>
              <tr className="text-meta text-gray">
                <th className="py-1 pr-3 text-left font-normal">Hour</th>
                {WEEKDAYS.map((d, i) => (
                  <th key={d} className="px-2 py-1 text-right font-normal">
                    {d.slice(0, 3)} ({days[i]})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 24 }, (_, h) => (
                <tr key={h} className="border-t border-line">
                  <td className="py-1 pr-3 whitespace-nowrap">{hourText(h)}</td>
                  {grid.map((hours, r) => (
                    <td key={r} className="px-2 py-1 text-right tabular-nums">
                      {hours[h] > 0 && hours[h] < 1 ? "<1" : countText(Math.round(hours[h]))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
