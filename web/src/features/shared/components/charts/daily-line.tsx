"use client";

/**
 * Fines written per day across a range: one 2 px line with a light wash, a recessive axis, and
 * a crosshair. Hovering, or the arrow keys once the chart has focus, reads any day; the table
 * under it holds every day without hovering.
 */
import { useState } from "react";
import { useElementWidth } from "@/features/shared/hooks/use-element-width";
import { countText, dayText, dollarsText, monthDay } from "@/features/shared/lib/format";
import { axisTop, shortNumber } from "./axis";

export type DailyPoint = { day: string; fines: number; tickets: number };

const HEIGHT = 180;
const AXIS_W = 48;
const PAD_TOP = 8;

export function DailyLine({ points, label }: { points: DailyPoint[]; label: string }) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const top = axisTop(Math.max(...points.map((p) => p.fines), 1));
  const plotW = Math.max(width - AXIS_W, 1);
  const x = (i: number) => AXIS_W + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (v: number) => PAD_TOP + (1 - v / top) * (HEIGHT - PAD_TOP);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.fines).toFixed(1)}`).join(" ");
  const nearest = (clientX: number, left: number) =>
    Math.min(points.length - 1, Math.max(0, Math.round(((clientX - left - AXIS_W) / plotW) * (points.length - 1))));
  const shown = active === null ? null : points[active];

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={ref}
        role="group"
        tabIndex={0}
        aria-label={`${label}. Use the left and right arrow keys to read each day.`}
        className="relative rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue"
        style={{ height: HEIGHT + 24 }}
        onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget.getBoundingClientRect().left))}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setActive((i) => Math.min((i ?? -1) + 1, points.length - 1));
          if (e.key === "ArrowLeft") setActive((i) => Math.max((i ?? points.length) - 1, 0));
        }}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT + 24} className="block overflow-visible" aria-hidden>
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={AXIS_W} x2={width} y1={y(top * f)} y2={y(top * f)} className="stroke-line" strokeWidth={1} />
                <text x={AXIS_W - 8} y={y(top * f) + 4} textAnchor="end" className="fill-gray text-meta">
                  {shortNumber(top * f, true)}
                </text>
              </g>
            ))}
            <path d={`${line} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} className="fill-blue/10" />
            <path d={line} className="fill-none stroke-blue" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <text x={AXIS_W} y={HEIGHT + 20} className="fill-gray text-meta">
              {monthDay(points[0].day)}
            </text>
            <text x={width} y={HEIGHT + 20} textAnchor="end" className="fill-gray text-meta">
              {monthDay(points[points.length - 1].day)}
            </text>
            {active !== null && (
              <g>
                <line x1={x(active)} x2={x(active)} y1={PAD_TOP} y2={y(0)} className="stroke-gray" strokeWidth={1} />
                <circle cx={x(active)} cy={y(points[active].fines)} r={4} className="fill-blue stroke-white" strokeWidth={2} />
              </g>
            )}
          </svg>
        )}
        {shown && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 rounded-sm bg-white px-2 py-1 whitespace-nowrap shadow-raised"
            style={{ left: Math.min(Math.max(x(active) - 80, 0), Math.max(width - 170, 0)) }}
          >
            <span className="block text-body font-semibold text-ink">{dollarsText(shown.fines)}</span>
            <span className="block text-meta text-gray">
              {dayText(shown.day)}: {countText(shown.tickets)} tickets
            </span>
          </div>
        )}
      </div>
      <details className="text-meta text-gray">
        <summary className="min-h-9 cursor-pointer text-blue">Show as a table</summary>
        <table className="mt-1 w-full max-w-md text-body text-ink">
          <thead>
            <tr className="text-meta text-gray">
              <th className="py-1 text-left font-normal">Day</th>
              <th className="py-1 text-right font-normal">Tickets</th>
              <th className="py-1 text-right font-normal">Fines written</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.day} className="border-t border-line">
                <td className="py-1">{dayText(p.day)}</td>
                <td className="py-1 text-right tabular-nums">{countText(p.tickets)}</td>
                <td className="py-1 text-right tabular-nums">{dollarsText(p.fines)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
