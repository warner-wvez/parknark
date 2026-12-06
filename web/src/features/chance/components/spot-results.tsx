"use client";

/**
 * What a search shows under its field, shared by the opening grid's search and the map's: the
 * addresses and places that fit, loading rows while the street list or the place search answers
 * (UI Stacks' Skeleton), and UI Stacks' Empty state when nothing fits or a source does not answer
 * (Warner's picks, 2026-12-05). Null when there is nothing to show yet.
 */
import { EmptyState } from "@/vendor/uistacks/empty-state";
import { Skeleton, SkeletonGroup } from "@/vendor/uistacks/skeleton";
import { useParkDataContext } from "../context/park-data";
import type { useSpotSearch } from "../hooks/use-spot-search";
import { addressLabel } from "../lib/format";

type Props = {
  search: ReturnType<typeof useSpotSearch>;
  id?: string;
};

export const RESULT_ROW =
  "pn-tap flex min-h-11 w-full flex-col justify-center rounded-sm px-2 py-1 text-left focus-visible:outline-2 focus-visible:outline-blue";

export function SpotResults({ search, id }: Props) {
  const { highlights } = useParkDataContext();
  switch (search.phase) {
    case "idle":
      return null;
    case "results":
      return (
        <div id={id}>
          <ul className="flex flex-col">
            {search.suggestions.map((spot) => (
              <li key={`a-${spot.block}-${spot.label}`}>
                <button type="button" onClick={() => search.choose(spot)} className={RESULT_ROW}>
                  <span className="text-body text-ink">{addressLabel(spot.label)}</span>
                </button>
              </li>
            ))}
            {search.placeList.map((place) => (
              <li key={`p-${place.detail}`}>
                <button type="button" onClick={() => search.choosePlace(place)} className={RESULT_ROW}>
                  <span className="text-body text-ink">{place.name}</span>
                  <span className="text-meta text-gray">{place.detail}</span>
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className="px-2 py-1 text-meta text-gray empty:hidden">
            {search.notice}
          </p>
        </div>
      );
    case "loading":
      // Three rows shaped like the results.
      return (
        <SkeletonGroup id={id} label={search.typedAddress ? "Loading the street list" : "Looking up places"} className="flex flex-col">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex min-h-11 flex-col justify-center gap-2 px-2 py-1.5">
              <Skeleton width={["58%", "46%", "64%"][i]} delay={i * 0.12} />
              <Skeleton height={10} width={["34%", "40%", "28%"][i]} delay={i * 0.12} />
            </div>
          ))}
        </SkeletonGroup>
      );
    case "empty":
      return (
        <div id={id} className="flex justify-center">
          <EmptyState
            variant="no-results"
            title="No street or place by that name"
            description={`Try a street address, like ${addressLabel(highlights.examples[0]?.block ?? "1200 N MILWAUKEE AVE")}, or a place, like Wrigley Field.`}
            primaryAction={{ label: "Clear search", onClick: () => search.type("") }}
            className="py-3"
          />
        </div>
      );
    case "error":
      return (
        <div id={id} className="flex justify-center">
          <EmptyState
            variant="error"
            title="Search is not answering"
            description={`${search.typedAddress ? "The street list" : "Place search"} did not load. Check your connection and try again.`}
            primaryAction={{ label: "Try again", onClick: search.retry, loading: search.loading }}
            className="py-3"
          />
        </div>
      );
  }
}
