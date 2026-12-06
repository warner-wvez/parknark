"use client";

/** What the panel says when no spot is picked, with the example address one tap away. */
import { useParkDataContext } from "../context/park-data";
import { useExampleSpot } from "../hooks/use-example-spot";
import { addressLabel } from "../lib/format";
import type { Spot } from "../lib/search";

export function StartHint({ onPick }: { onPick: (spot: Spot) => void }) {
  const { example } = useParkDataContext();
  const examples = [useExampleSpot(example)];

  return (
    <div className="flex flex-col gap-2 text-body text-ink">
      <p>
        Type where you plan to park. You&rsquo;ll see how often officers wrote tickets there, and the chance of one during
        your stay.
      </p>
      <p className="text-meta text-gray">Or try:</p>
      <div className="flex flex-wrap gap-1">
        {examples.map((spot) => (
          <button
            key={spot.label}
            type="button"
            onClick={() => onPick(spot)}
            className="pn-tap min-h-9 rounded-md bg-blue px-[15px] text-ctl font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue max-sm:min-h-11 pointer-coarse:min-h-11"
          >
            {addressLabel(spot.label)}
          </button>
        ))}
      </div>
    </div>
  );
}
