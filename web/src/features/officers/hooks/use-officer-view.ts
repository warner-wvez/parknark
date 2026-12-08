"use client";

/**
 * The officer open on the map page, kept in the address bar so the leaderboard can link to it and
 * a view can be sent: `?officer=731&range=30`, plus `&shift=2026-12-04-1701` when a shift is open,
 * and `&by=tickets` when the leaderboard was ranked by tickets (the card's rank line follows it).
 * Loads the officer's file (and the open shift's), and works out what the map draws.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { RangeKey } from "@/features/shared/types/published";
import type { RankBy } from "../lib/board";
import { pointsFrom, rangeFirst, shiftId } from "../lib/officer-view";
import type { ShiftRow } from "../types";
import { useOfficer, useShift } from "./use-officer";

export type OfficerView = { officer: number; range: RangeKey; shift: string | null; by: RankBy };

/** Every ticket in the range as a dot, or one shift's route: numbered pins in time order. */
export type OfficerMapData =
  | { kind: "dots"; dots: [lng: number, lat: number][] }
  | { kind: "route"; pins: { n: number; lng: number; lat: number }[] };

const RANGES: RangeKey[] = ["7", "30", "all"];
const KEYS = ["officer", "range", "shift", "by"];
// Sent after this hook changes the address, so every reader of it reads again.
const CHANGED = "parknark:officer-view";

const readSearch = () => window.location.search;
function subscribe(changed: () => void) {
  window.addEventListener("popstate", changed);
  window.addEventListener(CHANGED, changed);
  return () => {
    window.removeEventListener("popstate", changed);
    window.removeEventListener(CHANGED, changed);
  };
}

export function viewFrom(search: string): OfficerView | null {
  const params = new URLSearchParams(search);
  const officer = Number(params.get("officer"));
  if (!Number.isInteger(officer) || officer <= 0) return null;
  const range = RANGES.find((r) => r === params.get("range")) ?? "30";
  const shift = params.get("shift");
  // Fines is the leaderboard's own order, so only "tickets" is written down.
  const by: RankBy = params.get("by") === "tickets" ? "tickets" : "fines";
  return { officer, range, shift: shift && /^\d{4}-\d{2}-\d{2}-\d{4}$/.test(shift) ? shift : null, by };
}

/**
 * Writes the view's keys into the address bar and keeps the rest (the spot's). A new entry when a
 * shift opens from the list, so the phone's Back returns to the list; the same entry otherwise.
 */
function go(view: OfficerView | null, entry: "new" | "same") {
  const params = new URLSearchParams(window.location.search);
  for (const key of KEYS) params.delete(key);
  if (view) {
    params.set("officer", String(view.officer));
    params.set("range", view.range);
    if (view.shift) params.set("shift", view.shift);
    if (view.by === "tickets") params.set("by", view.by);
  }
  const query = params.toString();
  const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
  if (url === `${window.location.pathname}${window.location.search}`) return;
  if (entry === "new") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
  window.dispatchEvent(new Event(CHANGED));
}

export function useOfficerView() {
  // The address bar is the one record of what is open: read once the page is in the browser, and
  // again after Back, Forward, or a change made here.
  const search = useSyncExternalStore(subscribe, readSearch, () => "");
  const view = useMemo(() => viewFrom(search), [search]);
  // The shift whose entry was added here, if the open one is it: "All shifts" then goes Back to the
  // list's entry instead of adding another.
  const added = useRef<string | null>(null);

  const state = useOfficer(view?.officer ?? null);
  const ready = state?.status === "ready" ? state.value : null;
  const shift: ShiftRow | null = (view?.shift && ready?.file.shifts.find((s) => shiftId(s) === view.shift)) || null;
  const shiftState = useShift(view?.officer ?? null, shift);
  // The address is tidied once it has been read: a missing or unknown range becomes "30", and a
  // shift the officer's file does not have (an old link) leaves once the file is in.
  const stale = Boolean(ready && view?.shift && !shift);
  useEffect(() => {
    if (view) go(stale ? { ...view, shift: null } : view, "same");
  }, [view, stale]);
  const [pickedIn, setPickedIn] = useState<{ shift: string; n: number } | null>(null);
  const picked = view?.shift && pickedIn?.shift === view.shift ? pickedIn.n : null;

  const map = useMemo<OfficerMapData | null>(() => {
    if (!view || !ready) return null;
    if (!view.shift) return { kind: "dots", dots: pointsFrom(ready.file, ready.board.first, rangeFirst(ready.board, view.range)) };
    if (shiftState?.status !== "ready") return null;
    return {
      kind: "route",
      pins: shiftState.value.tickets.flatMap(([, , , , lng, lat], i) => (lng === null || lat === null ? [] : [{ n: i + 1, lng, lat }])),
    };
  }, [view, ready, shiftState]);

  const openShift = (row: ShiftRow | null) => {
    if (!view) return;
    if (row === null) {
      const back = view.shift !== null && added.current === view.shift;
      added.current = null;
      if (back) window.history.back();
      else go({ ...view, shift: null }, "same");
      return;
    }
    const id = shiftId(row);
    // From the list: a new entry. From the arrows: the same one, so Back does not step through every shift.
    const fromList = view.shift === null;
    if (fromList || added.current === view.shift) added.current = id;
    go({ ...view, shift: id }, fromList ? "new" : "same");
  };

  return {
    view,
    state,
    shift,
    shiftState,
    picked,
    map,
    close: () => {
      added.current = null;
      go(null, "same");
    },
    openShift,
    pick: (n: number) => view?.shift && setPickedIn({ shift: view.shift, n }),
  };
}
