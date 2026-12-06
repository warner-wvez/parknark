"use client";

/**
 * One bar per shift on a 12 AM to past-midnight line, newest on top (Warner's pick, 2026-12-05,
 * from the Unovis picks page: "A shift timeline on top"). The pattern shows at once: when this
 * officer usually starts and how long they work. Tapping a bar opens that shift; the list under it
 * does the same for the keyboard and screen readers. Rows are 44 px on touch screens. Drawn with
 * Unovis, which loads on first use.
 */
import { useEffect, useEffectEvent } from "react";
import { ChartFailed } from "@/features/shared/components/charts/chart-failed";
import { useElementWidth } from "@/features/shared/hooks/use-element-width";
import { useUnovis } from "@/features/shared/hooks/use-unovis";
import { clockText, countWords, dollarsText, shortDayText } from "@/features/shared/lib/format";
import type { ShiftRow } from "../types";

type Bar = { shift: ShiftRow; row: string; x: number; length: number };

// The time axis under the rows; a little over its own height, so the rows never need a scroll bar.
const AXIS = 32;
// The picks page's line: 12 AM to 2:30 AM the next day, wider when a shift runs later.
const LINE_END = 1590;

type Props = {
  /** Oldest first. */
  shifts: ShiftRow[];
  onOpen: (shift: ShiftRow) => void;
  label: string;
};

export function ShiftTimeline({ shifts, onOpen, label }: Props) {
  const { U, failed, retry } = useUnovis();
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const rows = new Set(shifts.map(([day]) => day)).size;
  // A bar tap reads the latest onOpen without drawing the chart again.
  const open = useEffectEvent((shift: ShiftRow) => onOpen(shift));

  useEffect(() => {
    const el = ref.current;
    if (!U || !el || !width || shifts.length === 0) return;
    const touch = matchMedia("(pointer: coarse)").matches;
    const phone = matchMedia("(max-width: 640px)").matches;
    const rowHeight = touch ? 44 : 28;
    const bars: Bar[] = [...shifts].reverse().map((shift) => ({
      shift,
      row: shortDayText(shift[0]),
      x: shift[1],
      length: Math.max(shift[2] - shift[1], 8),
    }));
    const end = Math.max(LINE_END, ...shifts.map(([, , e]) => e + 30));
    const timeline = new U.Timeline<Bar>({
      x: (d) => d.x,
      length: (d) => d.length,
      lineRow: (d) => d.row,
      color: () => "var(--color-blue)",
      lineWidth: 12,
      rowHeight,
      showRowLabels: true,
      alternatingRowColors: false,
      rowLabelWidth: phone ? 92 : 84,
      lineCursor: "pointer",
      events: { [U.Timeline.selectors.line]: { click: (d: Bar) => open(d.shift) } },
    });
    const chart = new U.XYContainer<Bar>(
      el,
      {
        height: rows * rowHeight + AXIS,
        xDomain: [0, end],
        margin: { right: 8 },
        components: [timeline],
        xAxis: new U.Axis<Bar>({
          tickValues: width < 420 ? [0, 720, 1440] : [0, 360, 720, 1080, 1440],
          tickFormat: (v) => clockText(Number(v)).replace(":00", ""),
          gridLine: true,
          tickLine: false,
        }),
        tooltip: new U.Tooltip({
          triggers: {
            [U.Timeline.selectors.line]: (d: Bar) =>
              `<b>${countWords(d.shift[3], "ticket")}, ${dollarsText(d.shift[4])}</b><br>${shortDayText(d.shift[0])}, ${clockText(d.shift[1])} to ${clockText(d.shift[2])}`,
          },
        }),
      },
      bars,
    );
    return () => chart.destroy();
  }, [U, ref, width, shifts, rows]);

  return (
    <>
      <div role="img" aria-label={label}>
        <div ref={ref} aria-hidden className="relative w-full" style={{ minHeight: failed ? 0 : rows * 28 + AXIS }} />
      </div>
      {failed && <ChartFailed onRetry={retry} />}
    </>
  );
}
