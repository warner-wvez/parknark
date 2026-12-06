"use client";

/**
 * Keeps the spot, start time, and stay in the address bar so a result can be sent to someone:
 * `?at=204+E+Ohio+St&stay=240&when=2026-11-24T13:00`. A place name carries its block too
 * (`&block=200+E+OHIO+ST`). Read once when the page opens (the spot needs the street list), then
 * written on every change. The example spot and the defaults stay out of the address. Only its own
 * keys are written: the rest of the address (an open officer's) is kept as it is.
 */
import { useEffect, useRef } from "react";
import { loadStreets } from "../data/park-client";
import { blockCenter } from "../lib/cells";
import { addressLabel } from "../lib/format";
import { findAddress, type Spot } from "../lib/search";
import type { StreetIndex } from "../types";
import type { CardAction, CardState } from "./use-card-state";

function spotFrom(params: URLSearchParams, streets: StreetIndex): Spot | null {
  const at = params.get("at");
  if (!at) return null;
  const block = params.get("block");
  if (block) {
    const [hundred, ...street] = block.split(" ");
    const center = blockCenter(street.join(" "), Number(hundred), streets);
    return center ? { kind: "place", block, center, label: at } : null;
  }
  return findAddress(at, streets)[0] ?? null;
}

const OWN = new Set(["at", "block", "stay", "when"]);

function paramsFrom(state: CardState, defaultStay: number): URLSearchParams {
  const params = new URLSearchParams();
  if (state.spot && !state.example) {
    params.set("at", addressLabel(state.spot.label));
    if (state.spot.kind === "place") params.set("block", state.spot.block);
  }
  if (state.stay !== defaultStay) params.set("stay", String(state.stay));
  if (state.when.mode === "picked") {
    const h = String(Math.floor(state.when.start / 60)).padStart(2, "0");
    const m = String(state.when.start % 60).padStart(2, "0");
    params.set("when", `${state.when.day}T${h}:${m}`);
  }
  return params;
}

export function useUrlState(
  state: CardState,
  dispatch: (action: CardAction) => void,
  defaultStay: number,
  limits: { min: number; step: number },
) {
  const started = useRef(false);
  // Nothing is written to the address bar until what it held has been read back in.
  const restored = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const stay = Number(params.get("stay"));
    if (Number.isInteger(stay) && stay >= limits.min && stay <= 1440 && stay % limits.step === 0) {
      dispatch({ type: "stay", stay });
    }
    const when = params.get("when")?.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/);
    if (when) {
      const start = Number(when[2]) * 60 + Number(when[3]);
      if (start < 1440) dispatch({ type: "when", day: when[1], start: start - (start % limits.step) });
    }
    if (!params.get("at")) {
      restored.current = true;
      return;
    }
    loadStreets().then(
      (streets) => {
        const spot = spotFrom(params, streets);
        restored.current = true;
        if (spot) dispatch({ type: "pick", spot });
      },
      () => {
        restored.current = true;
      },
    );
  }, [dispatch, limits.min, limits.step]);

  useEffect(() => {
    if (!restored.current) return;
    const params = paramsFrom(state, defaultStay);
    for (const [key, value] of new URLSearchParams(window.location.search)) if (!OWN.has(key)) params.set(key, value);
    const query = params.toString();
    const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", url);
  }, [state, defaultStay]);
}
