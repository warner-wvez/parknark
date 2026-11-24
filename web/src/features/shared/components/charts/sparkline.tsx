"use client";

/**
 * A small trend line with no axes, for a stat tile: a 2 px line, a light wash under it, and a dot
 * on the newest value. Decorative next to its number; the caption says what it shows in words.
 */
import { useElementWidth } from "@/features/shared/hooks/use-element-width";

type Props = { values: number[]; caption: string; height?: number };

export function Sparkline({ values, caption, height = 56 }: Props) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const max = Math.max(...values, 1);
  const pad = 6;
  const points = values.map((v, i) => [
    pad + (i / Math.max(values.length - 1, 1)) * (width - 2 * pad),
    pad + (1 - v / max) * (height - 2 * pad),
  ]);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = points.at(-1);
  return (
    <figure className="m-0 flex flex-col gap-1">
      <div ref={ref} style={{ height }} aria-hidden>
        {width > 0 && last && (
          <svg width={width} height={height} className="block overflow-visible">
            <path d={`${line} L${last[0]},${height - pad} L${points[0][0]},${height - pad} Z`} className="fill-blue/10" />
            <path d={line} className="fill-none stroke-blue" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={last[0]} cy={last[1]} r={4} className="fill-blue stroke-white" strokeWidth={2} />
          </svg>
        )}
      </div>
      <figcaption className="text-meta text-gray">{caption}</figcaption>
    </figure>
  );
}
