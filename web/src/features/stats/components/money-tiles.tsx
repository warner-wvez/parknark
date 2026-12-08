/**
 * The four totals for the range: tickets, fines, and each per day. Figures, not a chart. Second
 * City's grid (Warner's pick, 2026-12-06): 1 across on phones, 2 from 768 px, 4 from 1,280.
 */
import { countText, dollarsText } from "@/features/shared/lib/format";
import type { Totals } from "../lib/range";

export function MoneyTiles({ totals }: { totals: Totals }) {
  const tiles = [
    { label: "Tickets", value: countText(totals.tickets) },
    { label: "Fines written", value: dollarsText(totals.fines) },
    { label: "Tickets a day", value: countText(Math.round(totals.tickets / Math.max(totals.days, 1))) },
    { label: "Fines a day", value: dollarsText(totals.fines / Math.max(totals.days, 1)) },
  ];
  return (
    <dl className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="flex flex-col gap-1 rounded-md bg-white p-4 shadow-card">
          <dt className="text-meta text-gray">{tile.label}</dt>
          <dd className="text-time font-semibold text-ink">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}
