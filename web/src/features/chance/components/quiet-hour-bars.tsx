"use client";

/**
 * One bar per hour of the day: how many past days like the user's had a ticket on this block in
 * that hour (Warner's pick, 2026-12-05, from the Unovis picks page). The quiet stretch is shaded
 * and a line marks the user's start time, so the quiet hours read against the whole day. Hovering
 * or tapping a bar reads it. Drawn with Unovis, which loads on first use.
 */
import { useEffect } from "react";
import { useElementWidth } from "@/features/shared/hooks/use-element-width";
import { ChartFailed } from "@/features/shared/components/charts/chart-failed";
import { useUnovis } from "@/features/shared/hooks/use-unovis";
import { clockText } from "../lib/format";

const HEIGHT = 170;
type Bar = { x: number; y: number; h: number };

/** "6 AM": short enough that five hour labels fit a phone on one line each. */
const hourLabel = (h: number) => clockText((h % 24) * 60).replace(":00", "");

type Props = {
  counts: number[];
  n: number;
  /** The quiet stretch in minutes, or nulls when there is none. */
  quietStart: number | null;
  quietEnd: number | null;
  start: number;
  /** "weekdays", "Saturdays" or "Sundays". */
  days: string;
  label: string;
};

export function QuietHourBars({ counts, n, quietStart, quietEnd, start, days, label }: Props) {
  const { U, failed, retry } = useUnovis();
  const { ref, width } = useElementWidth<HTMLDivElement>();

  useEffect(() => {
    const el = ref.current;
    if (!U || !el || !width) return;
    const labelSize = matchMedia("(max-width: 640px)").matches ? 14 : 12;
    const data: Bar[] = counts.map((y, h) => ({ x: h + 0.5, y, h }));
    const bars = new U.StackedBar<Bar>({ x: (d) => d.x, y: (d) => d.y, color: () => "var(--color-blue)", barPadding: 0.2, roundedCorners: 2 });
    const now = new U.Plotline<Bar>({
      axis: U.AxisType.X,
      value: start / 60,
      color: "var(--color-ink)",
      lineWidth: 1.5,
      labelText: "Your time",
      labelPosition: U.PlotlineLabelPosition.TopLeft,
      labelColor: "var(--color-ink)",
      labelSize,
    });
    // When the user's time falls inside the quiet stretch, its label moves to the foot of the
    // stretch (no bars stand there), so the two labels never cover each other.
    const inside = quietStart !== null && quietEnd !== null && start >= quietStart && start < quietEnd;
    const band =
      quietStart !== null && quietEnd !== null
      ? new U.Plotband<Bar>({
          axis: U.AxisType.X,
          from: quietStart / 60,
          to: quietEnd / 60,
          color: "var(--color-surface)",
          labelText: "Quiet",
          labelPosition: inside ? U.PlotbandLabelPosition.BottomLeftInside : U.PlotbandLabelPosition.TopLeftInside,
          labelColor: "var(--color-blue-deep)",
          labelSize,
        })
      : null;
    const tooltip = new U.Tooltip({
      triggers: {
        [U.StackedBar.selectors.bar]: (bar: Bar | { datum?: Bar }) => {
          const d = "datum" in bar ? bar.datum : (bar as Bar);
          if (!d) return null;
          return `<b>${d.y} of ${n}</b> ${days} had a ticket<br>${clockText(d.h * 60)} to ${clockText(((d.h + 1) % 24) * 60)}`;
        },
      },
    });
    const chart = new U.XYContainer<Bar>(
      el,
      {
        height: HEIGHT,
        xDomain: [0, 24],
        yDomain: [0, Math.max(n, 1)],
        margin: { top: 20, right: 8 },
        components: band ? [band, bars, now] : [bars, now],
        xAxis: new U.Axis<Bar>({ tickValues: [0, 6, 12, 18, 24], tickFormat: (v) => hourLabel(Number(v)), gridLine: false, tickLine: false }),
        tooltip,
      },
      data,
    );
    return () => chart.destroy();
  }, [U, ref, width, counts, n, quietStart, quietEnd, start, days]);

  return (
    <>
      <div role="img" aria-label={label} className="w-full">
        <div ref={ref} aria-hidden className="relative w-full" style={{ minHeight: failed ? 0 : HEIGHT }} />
      </div>
      {/* After the chart box: a role="img" box reads only its label. */}
      {failed && <ChartFailed onRetry={retry} />}
    </>
  );
}
