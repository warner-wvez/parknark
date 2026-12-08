"use client";

/**
 * Fines written each day (Warner's pick, 2026-12-05, from the Unovis picks page): a line with
 * each city holiday labeled on it, and under it a small chart of every day in the files to drag
 * across to pick the days the line shows. The picked days start as the page's range; dragging
 * changes this chart and the totals under it only. Hovering or tapping the line reads a day, and
 * the table holds every picked day without hovering. Drawn with Unovis, which loads on first use.
 *
 * Over the last 7 or 30 days the line also draws the days the page compares them with, in light
 * blue before the range's blue (Warner's pick, 2026-12-08), so a holiday among those days (Nov 26)
 * shows on the line that the paragraph's comparison rests on.
 */
import { useEffect, useRef, useState } from "react";
import { useElementWidth } from "@/features/shared/hooks/use-element-width";
import { ChartFailed } from "@/features/shared/components/charts/chart-failed";
import { useUnovis } from "@/features/shared/hooks/use-unovis";
import { countText, dayText, dollarsText, monthDay, shortDayText } from "@/features/shared/lib/format";

export type DailyPoint = { day: string; fines: number; tickets: number };
type Point = DailyPoint & { i: number; holiday: boolean };

const MAIN_H = 190;
const OVERVIEW_H = 78;
const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const monthOf = (iso: string) => MONTH.format(new Date(`${iso}T12:00:00Z`));

type Props = {
  /** Every day in the files, oldest first. */
  all: DailyPoint[];
  /** The page's range: the first and last day it covers. */
  first: string;
  last: string;
  /** The first of the days the range is compared with, just before it; none "since Aug 8". */
  before?: string;
  holidays: string[];
  label: string;
};

export function DailyFines({ all, first, last, before, holidays, label }: Props) {
  const { U, failed, retry } = useUnovis();
  const { ref: mainRef, width } = useElementWidth<HTMLDivElement>();
  const overview = useRef<HTMLDivElement>(null);
  const pageRange = `${before ?? first}/${first}/${last}`;
  // Days picked with the brush, kept only while the page's range stays the same.
  const [brushed, setBrushed] = useState<{ range: string; a: number; b: number } | null>(null);

  const rangeAt = Math.max(0, all.findIndex((p) => p.day === first));
  // The line opens on the compared days and the range together, and the brush starts on both.
  const startAt = before ? Math.max(0, Math.min(rangeAt, all.findIndex((p) => p.day === before))) : rangeAt;
  const endAt = Math.max(rangeAt, all.findLastIndex((p) => p.day === last));
  const [a, b] = brushed?.range === pageRange ? [brushed.a, brushed.b] : [startAt, endAt];
  const shown = all.slice(a, b + 1);
  const fines = shown.reduce((s, p) => s + p.fines, 0);
  const tickets = shown.reduce((s, p) => s + p.tickets, 0);
  // The page's totals sit at the top of the page, so this line names only the days until a drag
  // picks other days (audit, 2026-12-06: say the totals once).
  const dragged = a !== startAt || b !== endAt;

  useEffect(() => {
    const mainEl = mainRef.current;
    const overviewEl = overview.current;
    if (!U || !mainEl || !overviewEl || !width || all.length === 0) return;
    const holidaySet = new Set(holidays);
    const points: Point[] = all.map((p, i) => ({ ...p, i, holiday: holidaySet.has(p.day) }));
    const n = points.length;
    const top = Math.max(...points.map((p) => p.fines), 1) * 1.05;
    const dayAt = (i: number) => points[Math.max(0, Math.min(n - 1, Math.round(i)))].day;

    // Two lines that meet on the range's first day: light blue before it, blue from it on.
    const earlier = new U.Line<Point>({ x: (d) => d.i, y: (d) => (d.i <= rangeAt ? d.fines : undefined), color: "var(--color-blue-300)", lineWidth: 2, curveType: U.CurveType.Linear });
    const line = new U.Line<Point>({ x: (d) => d.i, y: (d) => (d.i >= rangeAt ? d.fines : undefined), color: "var(--color-blue)", lineWidth: 2, curveType: U.CurveType.Linear });
    const notes = new U.Annotations({ items: [] });
    const chart = new U.XYContainer<Point>(
      mainEl,
      {
        height: MAIN_H,
        yDomain: [0, top],
        margin: { top: 40, right: 8 },
        components: [earlier, line],
        annotations: notes,
        xAxis: new U.Axis<Point>({ numTicks: 4, tickFormat: (i) => monthDay(dayAt(Number(i))), gridLine: false, tickLine: false }),
        yAxis: new U.Axis<Point>({
          numTicks: 3,
          tickFormat: (v) => (Number(v) ? `$${Math.round(Number(v) / 1000)}K` : "$0"),
          domainLine: false,
          tickLine: false,
        }),
        crosshair: new U.Crosshair<Point>({
          template: (d) => `<b>${dollarsText(d.fines)}</b><br>${countText(d.tickets)} tickets, ${dayText(d.day)}${d.holiday ? ", a holiday" : ""}`,
        }),
        tooltip: new U.Tooltip({}),
      },
      points.slice(startAt, endAt + 1),
    );

    // Each holiday gets a note over its day. A note too close to the last one on its row moves to
    // the second row, so two holidays a few days apart never cover each other.
    let current = points.slice(startAt, endAt + 1);
    const placeNotes = () => {
      if (!line.xScale) return;
      const lastX = [-Infinity, -Infinity];
      notes.setConfig({
        items: current
          .filter((d) => d.holiday)
          .map((d) => {
            const x = line.xScale(d.i);
            const row = x - lastX[0] >= 60 ? 0 : 1;
            lastX[row] = x;
            return {
              content: "Holiday",
              x,
              y: row ? -28 : -12,
              textAlign: "center" as const,
              subject: { x: () => line.xScale(d.i), y: () => line.yScale(d.fines), radius: 3.5, padding: 1 },
            };
          }),
      });
      notes.render();
    };
    const frame = requestAnimationFrame(placeNotes);

    const brush = new U.Brush<Point>({
      selection: [startAt, endAt],
      draggable: true,
      selectionMinLength: Math.min(3, n - 1),
      onBrush: (s) => {
        if (!s) return;
        const from = Math.max(0, Math.round(s[0]));
        const to = Math.min(n - 1, Math.round(s[1]));
        current = points.slice(from, to + 1);
        chart.setData(current);
        requestAnimationFrame(placeNotes);
        setBrushed({ range: pageRange, a: from, b: to });
      },
    });
    const small = new U.XYContainer<Point>(
      overviewEl,
      {
        height: OVERVIEW_H,
        yDomain: [0, top],
        margin: { right: 8 },
        components: [new U.Line<Point>({ x: (d) => d.i, y: (d) => d.fines, color: "var(--color-blue-300)", lineWidth: 1.5, curveType: U.CurveType.Linear }), brush],
        xAxis: new U.Axis<Point>({
          tickValues: points.filter((d, i) => i === 0 || d.day.endsWith("-01")).map((d) => d.i),
          tickFormat: (i) => monthOf(dayAt(Number(i))),
          gridLine: false,
          tickLine: false,
        }),
      },
      points,
    );
    return () => {
      cancelAnimationFrame(frame);
      chart.destroy();
      small.destroy();
    };
    // The brush owns the picked days while the chart lives; a new page range starts it over.
  }, [U, mainRef, width, all, holidays, startAt, rangeAt, endAt, pageRange]);

  return (
    <div className="flex flex-col gap-2">
      {/* The days the line shows, and once dragged, their totals. */}
      <p className="text-body text-ink" aria-live="polite">
        {dragged && (
          <>
            <b>{dollarsText(fines)}</b> in fines, <b>{countText(tickets)} tickets</b>,{" "}
          </>
        )}
        {/* The days stay on one line, so a narrow screen never leaves "4" of "Dec 4" alone. */}
        <span className="whitespace-nowrap">
          {monthDay(shown[0]?.day ?? first)} to {monthDay(shown.at(-1)?.day ?? last)}
        </span>
      </p>
      <div role="img" aria-label={`${label}. Holidays are labeled on the line.`}>
        <div ref={mainRef} aria-hidden className="relative w-full" style={{ minHeight: failed ? 0 : MAIN_H }} />
      </div>
      {/* After the chart box: a role="img" box reads only its label. The table still has every day. */}
      {failed && <ChartFailed onRetry={retry} />}
      {/* Every day in the files; drag across it, or drag either end, to pick the days above. */}
      <div className={failed ? "hidden" : "pn-brush"}>
        <p className="text-meta text-gray">Drag across this small chart to pick days</p>
        <div ref={overview} aria-hidden className="relative w-full touch-pan-y" style={{ minHeight: OVERVIEW_H }} />
      </div>
      <details className="text-meta text-gray">
        <summary className="pn-tap-text flex min-h-11 w-fit cursor-pointer items-center text-blue">Show as a table</summary>
        <table className="mt-1 w-full max-w-md text-body text-ink">
          <thead>
            <tr className="text-meta text-gray">
              <th className="py-1 text-left font-normal">Day</th>
              <th className="py-1 text-right font-normal">Tickets</th>
              <th className="py-1 text-right font-normal">Fines written</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.day} className="border-t border-line">
                {/* "Sat, Nov 21": the short day keeps the table inside a 320 px phone. */}
                <td className="py-1 whitespace-nowrap">{shortDayText(p.day)}</td>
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
