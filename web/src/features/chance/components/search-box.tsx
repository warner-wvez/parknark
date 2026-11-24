"use client";

/**
 * Where the user is parking. A typed street address is matched against every street in the
 * ticket files; a place name goes to MapTiler's search and then to the nearest block.
 */
import { MagnifyingGlass } from "@phosphor-icons/react";
import { useId, useState, type FormEvent } from "react";
import { useParkDataContext } from "../context/park-data";
import { loadCellsAround } from "../data/park-client";
import { usePlaceSearch, type Place } from "../hooks/use-place-search";
import { useStreets } from "../hooks/use-streets";
import { parseAddress } from "../lib/address";
import { nearestBlock } from "../lib/cells";
import { addressLabel } from "../lib/format";
import { findAddress, suggestAddresses, type Spot } from "../lib/search";

type Props = { onPick: (spot: Spot) => void };

export function SearchBox({ onPick }: Props) {
  const { meta, mapKey } = useParkDataContext();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const listId = useId();
  const { streets, failed, load } = useStreets();

  const typedAddress = parseAddress(query) !== null;
  const found = streets && typedAddress ? findAddress(query, streets) : [];
  const suggestions = found.length > 0 ? found : streets ? suggestAddresses(query, streets) : [];
  const places = usePlaceSearch(query, !typedAddress, mapKey);

  const choose = (spot: Spot) => {
    setNotice(null);
    setQuery("");
    onPick(spot);
  };

  const choosePlace = async (place: Place) => {
    setNotice("Finding the nearest block.");
    try {
      const near = nearestBlock(place.point, await loadCellsAround(place.point, meta), meta.distance_m);
      if (!near) {
        setNotice(`No block with tickets within ${meta.distance_m} m of ${place.name}.`);
        return;
      }
      choose({ kind: "place", block: near.block, center: near.center, label: place.name });
    } catch {
      setNotice("The block files are not answering. Try again in a moment.");
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (suggestions[0]) choose(suggestions[0]);
    else if (!typedAddress && places.status === "ready" && places.places[0]) choosePlace(places.places[0]);
    else if (typedAddress) {
      setNotice(
        failed
          ? "The street list is not answering. Try again in a moment."
          : streets
            ? "No street by that name in Chicago's parking tickets."
            : "Loading the street list. Press Enter again in a moment.",
      );
    }
  };

  const showPlaces = !typedAddress && query.trim().length >= 3;
  const placeStatus =
    !showPlaces
      ? ""
      : places.status === "loading"
        ? "Looking up places."
        : places.status === "error"
          ? "Place search is not answering. Type a street address instead."
          : places.status === "ready" && places.places.length === 0 && suggestions.length === 0
            ? "No place by that name in Illinois."
            : "";

  return (
    <div className="flex flex-col gap-2">
      <form role="search" onSubmit={submit} className="relative">
        <MagnifyingGlass size={18} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setNotice(null);
            load();
          }}
          onFocus={load}
          placeholder="Where are you parking?"
          aria-label="Where are you parking? Address or place"
          aria-controls={listId}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          className="min-h-11 w-full rounded-sm bg-white pr-3 pl-9 text-row text-ink shadow-line placeholder:text-gray focus-visible:outline-2 focus-visible:outline-blue"
        />
      </form>

      <ul id={listId} className="flex flex-col">
        {suggestions.map((spot) => (
          <li key={`a-${spot.block}-${spot.label}`}>
            <button type="button" onClick={() => choose(spot)} className="flex min-h-11 w-full items-center rounded-sm px-2 text-left text-body text-ink focus-visible:outline-2 focus-visible:outline-blue">
              {addressLabel(spot.label)}
            </button>
          </li>
        ))}
        {showPlaces &&
          places.status === "ready" &&
          places.places.map((place) => (
            <li key={`p-${place.detail}`}>
              <button type="button" onClick={() => choosePlace(place)} className="flex min-h-11 w-full flex-col justify-center rounded-sm px-2 text-left focus-visible:outline-2 focus-visible:outline-blue">
                <span className="text-body text-ink">{place.name}</span>
                <span className="text-meta text-gray">{place.detail}</span>
              </button>
            </li>
          ))}
      </ul>

      <p role="status" className="text-meta text-gray empty:hidden">
        {notice ?? placeStatus}
      </p>
    </div>
  );
}
