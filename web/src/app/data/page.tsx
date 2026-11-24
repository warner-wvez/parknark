/** Data: the stats page. Built in step 4; until then it says what is coming. */
import Link from "next/link";
import { loadMeta } from "@/features/chance/data/load";

export default async function DataPage() {
  const meta = await loadMeta();
  return (
    <main className="flex h-dvh items-start justify-center overflow-y-auto bg-white px-4 pt-10 pb-32">
      <div className="flex w-full max-w-xl flex-col gap-3">
        <h1 className="text-title font-bold text-ink">Stats</h1>
        <p className="text-body text-ink">
          The stats page comes in the next build. It will cover tickets from {meta.history.first} to {meta.history.last}:
        </p>
        <ul className="list-disc pl-5 text-body text-ink">
          <li>Totals for tickets and fines, for a time range you pick</li>
          <li>The ticketing clock: when the city is quiet</li>
          <li>Where: the busiest and quietest blocks</li>
          <li>What for: ticket types</li>
          <li>How long: the chance by length of stay</li>
          <li>How right we have been: what we said against what happened, misses included</li>
          <li>Officers, with made-up numbers, and their shifts on the map</li>
        </ul>
        <Link href="/" className="self-start text-body font-semibold text-blue">
          Back to the map
        </Link>
      </div>
    </main>
  );
}
