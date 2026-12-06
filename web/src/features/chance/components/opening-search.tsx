"use client";

/**
 * The opening grid's search (Warner's pick, 2026-12-05): UI Stacks' Expanding search in ParkNark's
 * look. It waits as a round button at the glass's left edge, the size and look of the "i" and close
 * buttons, and opens to the right into the search box across the top of the glass (his picks: left,
 * where map apps and ParkNark's own map keep their search; 44 px, the search box's height). Open and empty, it offers the most
 * ticketed blocks of the last 30 days to tap; typing searches every ticketed street and, for a
 * place name, MapTiler, the same way the map's search does. While it looks, the list shows loading
 * rows (UI Stacks' Skeleton); with nothing found or a source down, UI Stacks' Empty state says what
 * to do next. The list is the glass overlay layer (theme.css), so it reads in front of the grid.
 */
import { useElementWidth } from "@/features/shared/hooks/use-element-width";
import { ExpandingSearch } from "@/vendor/uistacks/expanding-search";
import { useParkDataContext } from "../context/park-data";
import { useSpotSearch } from "../hooks/use-spot-search";
import { countText } from "../lib/city";
import { addressLabel, dollarsText } from "../lib/format";
import type { Spot } from "../lib/search";
import { RESULT_ROW, SpotResults } from "./spot-results";

type Props = {
  /** The round button's size in px, and the open field's height. */
  size: number;
  onPick: (spot: Spot) => void;
};

export function OpeningSearch({ size, onPick }: Props) {
  const { highlights } = useParkDataContext();
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const search = useSpotSearch(onPick);
  const typing = search.query.trim().length > 0;
  const count = search.suggestions.length + search.placeList.length;

  const examples = (
    <>
      <p className="px-2 pt-1 pb-0.5 text-meta font-semibold text-gray">Most ticketed blocks, last 30 days</p>
      <ul className="flex flex-col">
        {highlights.examples.map((spot) => (
          <li key={spot.block}>
            <button type="button" onClick={() => onPick({ kind: "place", block: spot.block, center: spot.center, label: spot.block })} className={RESULT_ROW}>
              <span className="text-body text-ink">{addressLabel(spot.block)}</span>
              <span className="text-meta text-gray">
                {countText(spot.tickets)} tickets, {dollarsText(spot.fines)} in fines
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );

  // An empty field offers the examples; typing shows what the search found, once there is anything to show.
  const body = !typing ? examples : search.phase === "idle" ? null : <SpotResults search={search} />;
  const panel = body && <div className="pn-glass-overlay rounded-md p-2">{body}</div>;

  return (
    <div ref={ref} className="min-w-0 flex-1">
      <ExpandingSearch
        size={size}
        width={width || undefined}
        value={search.query}
        onValueChange={search.type}
        onOpenChange={(open) => open && search.load()}
        onSearch={search.submit}
        placeholder="Where are you parking?"
        aria-label="Where are you parking? Address or place"
        // The count shows only once the search has answered: not while it looks, not when it failed.
        results={search.phase === "results" || search.phase === "empty" ? count : undefined}
        loading={search.loading}
        shortcut="/"
        panel={panel}
      />
    </div>
  );
}
