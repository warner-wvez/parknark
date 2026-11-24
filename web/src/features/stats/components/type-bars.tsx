/**
 * What people were ticketed for: one bar per ticket type, most first, one color (a single
 * series needs no legend). The count rides the bar's tip; the fines are in the row's own line.
 */
import { countText, dollarsText } from "@/features/shared/lib/format";
import type { TypeTotal } from "../lib/range";

const SHOWN = 10;

export function TypeBars({ types, total }: { types: TypeTotal[]; total: number }) {
  const shown = types.slice(0, SHOWN);
  const rest = types.slice(SHOWN);
  const max = shown[0]?.tickets ?? 1;
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3">
        {shown.map((t) => (
          <li key={t.name} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 text-body text-ink">
              <span>{t.name}</span>
              <span className="shrink-0 text-meta text-gray">{dollarsText(t.fines)} in fines</span>
            </div>
            <div className="flex items-center gap-2">
              <div
                className="h-3 rounded-r-[4px] bg-blue"
                style={{ width: `${Math.max((t.tickets / max) * 80, 0.5)}%` }}
                aria-hidden
              />
              <span className="text-meta text-ink">
                {countText(t.tickets)} ({Math.round((100 * t.tickets) / total)}%)
              </span>
            </div>
          </li>
        ))}
      </ol>
      {rest.length > 0 && (
        <p className="text-meta text-gray">
          {countText(rest.reduce((sum, t) => sum + t.tickets, 0))} more tickets across {rest.length} other types.
        </p>
      )}
    </div>
  );
}
