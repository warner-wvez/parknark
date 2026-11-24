"use client";

/**
 * Keeps the spot, start time, and stay in the address bar so a result can be sent to someone:
 * `?at=205+E+Ohio+St&stay=240&when=2026-11-24T13:00`. A place name carries its block too
 * (`&block=200-e-ohio-st`). Read once when the page opens, then written on every change. The
 * example spot and the defaults stay out of the address.
 */
import { useEffect, useRef } from "react";
import { blockSlug } from "../lib/address";
import { addressLabel } from "../lib/format";
import { findAddress, type Spot } from "../lib/search";
import type { BlockFile } from "../types";
import type { CardAction, CardState } from "./use-card-state";

function spotFrom(params: URLSearchParams, blocks: BlockFile[]): Spot | null {
  const at = params.get("at");
  if (!at) return null;
  const block = params.get("block");
  if (block) {
    const blockIndex = blocks.findIndex((b) => blockSlug(b.block) === block);
    return blockIndex >= 0 ? { kind: "place", blockIndex, addressIndex: null, label: at } : null;
  }
  return findAddress(at, blocks)[0] ?? null;
}

function paramsFrom(state: CardState, blocks: BlockFile[], defaultStay: number): URLSearchParams {
  const params = new URLSearchParams();
  if (state.spot && !state.example) {
    params.set("at", addressLabel(state.spot.label));
    if (state.spot.kind === "place") params.set("block", blockSlug(blocks[state.spot.blockIndex].block));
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
  blocks: BlockFile[],
  defaultStay: number,
  limits: { min: number; step: number },
) {
  const read = useRef(false);

  useEffect(() => {
    if (read.current) return;
    read.current = true;
    const params = new URLSearchParams(window.location.search);
    const spot = spotFrom(params, blocks);
    if (spot) dispatch({ type: "pick", spot });
    const stay = Number(params.get("stay"));
    if (Number.isInteger(stay) && stay >= limits.min && stay <= 1440 && stay % limits.step === 0) {
      dispatch({ type: "stay", stay });
    }
    const when = params.get("when")?.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/);
    if (when) {
      const start = Number(when[2]) * 60 + Number(when[3]);
      if (start < 1440) dispatch({ type: "when", day: when[1], start: start - (start % limits.step) });
    }
  }, [blocks, dispatch, limits.min, limits.step]);

  useEffect(() => {
    if (!read.current) return;
    const query = paramsFrom(state, blocks, defaultStay).toString();
    const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", url);
  }, [state, blocks, defaultStay]);
}
