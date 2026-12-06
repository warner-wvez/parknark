"use client";

/**
 * Place names ("Navy Pier") through MapTiler's search, inside Illinois. Waits for a pause in
 * typing, and cancels a search the user has typed past.
 */
import { useEffect, useReducer } from "react";
import { ILLINOIS_BBOX, CHICAGO_CENTER } from "../constants";

export type Place = { name: string; detail: string; point: [number, number] };

type SearchState =
  | { status: "idle" }
  | { status: "loading"; query: string }
  | { status: "ready"; query: string; places: Place[] }
  | { status: "error"; query: string };

type SearchAction =
  | { type: "reset" }
  | { type: "start"; query: string }
  | { type: "done"; query: string; places: Place[] }
  | { type: "fail"; query: string };

function reducer(state: SearchState, action: SearchAction): SearchState {
  switch (action.type) {
    case "reset":
      return { status: "idle" };
    case "start":
      return { status: "loading", query: action.query };
    case "done":
      return { status: "ready", query: action.query, places: action.places };
    case "fail":
      return { status: "error", query: action.query };
  }
}

type Feature = { text?: string; place_name?: string; center?: [number, number] };

/** `attempt` asks again for the same text (a Try again after a failure). */
export function usePlaceSearch(query: string, enabled: boolean, mapKey: string, attempt = 0): SearchState {
  const [state, dispatch] = useReducer(reducer, { status: "idle" });

  useEffect(() => {
    const q = query.trim();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (!enabled || q.length < 3) {
        dispatch({ type: "reset" });
        return;
      }
      dispatch({ type: "start", query: q });
      const url =
        `https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json` +
        // Landmarks and neighborhoods only: typed street addresses go to the street index, and
        // without this "Wrigley Field" finds Wrigley Field Drive downstate first.
        `?key=${mapKey}&country=us&limit=5&language=en&types=poi,neighbourhood` +
        `&bbox=${ILLINOIS_BBOX.join(",")}&proximity=${CHICAGO_CENTER[1]},${CHICAGO_CENTER[0]}`;
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const body: { features?: Feature[] } = await response.json();
        const places = (body.features ?? [])
          .filter((f) => f.center)
          .map((f) => ({
            name: f.text ?? f.place_name ?? q,
            detail: f.place_name ?? "",
            point: [f.center![1], f.center![0]] as [number, number],
          }));
        dispatch({ type: "done", query: q, places });
      } catch (error) {
        if (!controller.signal.aborted) dispatch({ type: "fail", query: q });
        void error;
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, enabled, mapKey, attempt]);

  return state;
}
