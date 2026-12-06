"use client";

/**
 * Where the user is parking, on the map's panel: UI Stacks' Search input (Warner's pick,
 * 2026-12-05) in ParkNark's search box look. ⌘K (Ctrl K) focuses it; on focus, the spots this
 * device picked before come back as Recent. A typed street address is matched against every street
 * in the ticket files, and a place name goes to MapTiler and then to the nearest block (useSpotSearch,
 * shared with the opening grid's search); the results, loading rows and empty states are SpotResults.
 */
import { useId } from "react";
import { SearchInput } from "@/vendor/uistacks/search-input";
import { useRecentSpots } from "../hooks/use-recent-spots";
import { useSpotSearch } from "../hooks/use-spot-search";
import type { Spot } from "../lib/search";
import { SpotResults } from "./spot-results";

type Props = { onPick: (spot: Spot) => void };

export function SearchBox({ onPick }: Props) {
  const listId = useId();
  const search = useSpotSearch(onPick);
  const recent = useRecentSpots();

  return (
    <div className="flex flex-col gap-2">
      <SearchInput
        value={search.query}
        onValueChange={search.type}
        onSearch={search.submit}
        recent={recent.labels}
        onPickRecent={(label) => {
          const spot = recent.find(label);
          if (spot) search.choose(spot);
        }}
        onRemoveRecent={recent.remove}
        loading={search.loading}
        placeholder="Where are you parking?"
        aria-label="Where are you parking? Address or place"
        resultsId={listId}
      />
      <SpotResults search={search} id={listId} />
    </div>
  );
}
