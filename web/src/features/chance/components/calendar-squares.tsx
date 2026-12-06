"use client";

/**
 * Every past day behind the card's count as a square, under the count (Warner's pick,
 * 2026-12-05, from the Unovis picks page): blue for a ticket on the block at the user's time,
 * gray for none, a gap for a city holiday, which the count leaves out. Weekdays sit in five rows,
 * Monday to Friday, one column per week; a Saturday or Sunday shows one row. Hovering or tapping
 * a square names its day. Drawn with Unovis's Heatmap, which loads on first use.
 */
import { useEffect } from "react";
import { useElementWidth } from "@/features/shared/hooks/use-element-width";
import { ChartFailed } from "@/features/shared/components/charts/chart-failed";
import { useUnovis } from "@/features/shared/hooks/use-unovis";
import { dayText } from "@/features/shared/lib/format";
import type { CalendarDay } from "../lib/chance";

const PAD = 3;
const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const monthOf = (iso: string) => MONTH.format(new Date(`${iso}T12:00:00Z`));
const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/** The square size for a width: rows, columns, and the first column's empty slots. */
export function calendarLayout(days: CalendarDay[], width: number) {
  const weekdays = days.length > 0 && weekdayOf(days[0].day) >= 1 && weekdayOf(days[0].day) <= 5;
  const rows = weekdays ? 5 : 1;
  const offset = weekdays ? weekdayOf(days[0].day) - 1 : 0;
  const columns = Math.max(1, Math.ceil((days.length + offset) / rows));
  // Weekdays leave 36 px on the left for the Mon, Wed, Fri labels.
  const room = weekdays ? width - 36 : width;
  const size = weekdays
    ? Math.max(10, Math.min(20, Math.floor(room / columns) - PAD))
    : Math.max(12, Math.min(26, Math.floor(room / columns) - PAD));
  // The month labels take 16 px over the squares.
  return { rows, offset, columns, size, height: rows * (size + PAD) + 16 };
}

export function CalendarSquares({ days, label }: { days: CalendarDay[]; label: string }) {
  const { U, failed, retry } = useUnovis();
  // Unovis takes over the element it draws in (its role, its label), so the name sits on a wrapper.
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const layout = calendarLayout(days, width || 320);

  useEffect(() => {
    const el = ref.current;
    if (!U || !el || !width || days.length === 0) return;
    const { rows, offset, size } = calendarLayout(days, width);
    const at = (column: number) => days[Math.max(0, Math.min(days.length - 1, column * rows + rows - 1 - offset))];
    const heatmap = new U.Heatmap<CalendarDay>({
      value: (d) => (d.state === "hit" ? 2 : d.state === "miss" ? 1 : null),
      color: (d) => (d.state === "hit" ? "var(--color-blue)" : d.state === "miss" ? "var(--color-line)" : null),
      numRows: rows,
      offset,
      cellSize: size,
      cellPadding: PAD,
      cellCornerRadius: 2,
      columnLabel: (c) => (c === 0 || monthOf(at(c).day) !== monthOf(at(c - 1).day) ? monthOf(at(c).day) : null),
      rowLabel: rows === 5 ? (r) => ["Mon", "", "Wed", "", "Fri"][r] : undefined,
    });
    const tooltip = new U.Tooltip({
      triggers: {
        // Each square carries its day wrapped as { datum }; the empty slots before the first day carry none.
        [U.Heatmap.selectors.cell]: (cell: { datum?: CalendarDay }) => {
          const d = cell.datum;
          if (!d) return null;
          if (d.state === "hit") return `<b>Ticket</b> at your time<br>${dayText(d.day)}`;
          if (d.state === "miss") return `<b>No ticket</b> at your time<br>${dayText(d.day)}`;
          return `<b>Holiday</b>, not counted<br>${dayText(d.day)}`;
        },
      },
    });
    const chart = new U.SingleContainer(el, { component: heatmap, sizing: "extend", tooltip }, days);
    return () => chart.destroy();
  }, [U, ref, width, days]);

  return (
    <>
      <div role="img" aria-label={label} className="w-full">
        <div ref={ref} aria-hidden className="relative w-full" style={{ minHeight: failed ? 0 : layout.height }} />
      </div>
      {/* After the chart box: a role="img" box reads only its label. */}
      {failed && <ChartFailed onRetry={retry} />}
    </>
  );
}
