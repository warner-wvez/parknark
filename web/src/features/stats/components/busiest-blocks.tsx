/** The busiest blocks in the range, most tickets first. Each opens its own card on the map. */
import Link from "next/link";
import { addressLabel, countText, dollarsText } from "@/features/shared/lib/format";

type Props = { blocks: [string, number, number, number, number][] };

export function BusiestBlocks({ blocks }: Props) {
  const max = blocks[0]?.[1] ?? 1;
  return (
    <ol className="flex flex-col">
      {blocks.map(([block, tickets, fines], i) => (
        <li key={block} className="border-t border-line first:border-t-0">
          <Link
            href={`/?at=${encodeURIComponent(addressLabel(block))}`}
            className="pn-tap-band flex min-h-11 items-center gap-3 rounded-sm py-2 focus-visible:outline-2 focus-visible:outline-blue"
          >
            <span className="w-5 shrink-0 text-meta text-gray tabular-nums">{i + 1}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-body text-ink">{addressLabel(block)}</span>
              {/* On phones the reading goes under its bar: beside it, "66 tickets, $5,360" broke over two
                  lines (audit, 2026-12-06). The bar keeps its share of the same width either way. */}
              <span className="flex items-center gap-2 max-sm:flex-col max-sm:items-start max-sm:gap-1">
                <span className="h-2 rounded-r-[4px] bg-blue" style={{ width: `${(tickets / max) * 60}%` }} aria-hidden />
                <span className="text-meta text-gray">
                  {countText(tickets)} tickets, {dollarsText(fines)}
                </span>
              </span>
            </span>
            <span className="shrink-0 text-ctl font-semibold text-blue">See its chance</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
