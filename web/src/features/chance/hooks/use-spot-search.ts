"use client";

/**
 * Where the user is parking, from what they type. A typed street address is matched against every
 * street in the ticket files; a place name goes to MapTiler's search and then to the nearest block.
 * Shared by the map's search box and the opening grid's search, so both answer the same way.
 */
import { useState } from "react";
import { useParkDataContext } from "../context/park-data";
import { loadCellsAround } from "../data/park-client";
import { usePlaceSearch, type Place } from "./use-place-search";
import { addRecentSpot } from "./use-recent-spots";
import { useStreets } from "./use-streets";
import { parseAddress } from "../lib/address";
import { nearestBlock } from "../lib/cells";
import { findAddress, suggestAddresses, type Spot } from "../lib/search";

export function useSpotSearch(onPick: (spot: Spot) => void) {
  const { meta, mapKey } = useParkDataContext();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { streets, failed, load } = useStreets();

  const typedAddress = parseAddress(query) !== null;
  const found = streets && typedAddress ? findAddress(query, streets) : [];
  const suggestions = found.length > 0 ? found : streets ? suggestAddresses(query, streets) : [];
  const places = usePlaceSearch(query, !typedAddress, mapKey, attempt);
  const showPlaces = !typedAddress && query.trim().length >= 3;
  const placeList = showPlaces && places.status === "ready" ? places.places : [];

  /** Every keystroke: the street list starts loading with the first one. */
  const type = (next: string) => {
    setQuery(next);
    setNotice(null);
    load();
  };

  // A spot found by searching joins the Recent list.
  const choose = (spot: Spot) => {
    setNotice(null);
    setQuery("");
    addRecentSpot(spot);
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

  /** Enter: the first address that fits, else the first place, else a line saying why not. */
  const submit = () => {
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

  const loading = (showPlaces && places.status === "loading") || (typedAddress && !streets && !failed);
  const count = suggestions.length + placeList.length;
  /**
   * Where the search stands, for a list that shows its own loading and empty states: nothing to
   * look up yet, looking, results, nothing found, or a source that did not answer.
   */
  const phase: "idle" | "loading" | "results" | "empty" | "error" =
    query.trim() === ""
      ? "idle"
      : count > 0
        ? "results"
        : (typedAddress && failed) || (showPlaces && places.status === "error")
          ? "error"
          : loading
            ? "loading"
            : (typedAddress && streets) || (showPlaces && places.status === "ready")
              ? "empty"
              : "idle";

  /** Try again after a source did not answer: the street list, then the place search. */
  const retry = () => {
    setNotice(null);
    load();
    setAttempt((n) => n + 1);
  };

  return {
    query,
    phase,
    notice,
    retry,
    type,
    load,
    suggestions,
    placeList,
    /** A typed address waits on the street list; a place name waits on MapTiler. */
    loading,
    typedAddress,
    status: notice ?? placeStatus,
    choose,
    choosePlace,
    submit,
  };
}
