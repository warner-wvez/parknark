"use client";

/**
 * The last five spots someone picked from a search, newest first, kept on their own device
 * (localStorage) for the map search's Recent list. Nothing leaves the browser.
 */
import { useSyncExternalStore } from "react";
import { addressLabel } from "../lib/format";
import type { Spot } from "../lib/search";

const KEY = "parknark-recent-spots";
const MAX = 5;
const NONE: Spot[] = [];
const listeners = new Set<() => void>();
let cache: Spot[] | null = null;

function isSpot(value: unknown): value is Spot {
  const v = value as Spot;
  return (
    typeof v === "object" && v !== null && (v.kind === "address" || v.kind === "place") && typeof v.block === "string" && typeof v.label === "string" &&
    Array.isArray(v.center) && v.center.length === 2 && v.center.every((n) => typeof n === "number")
  );
}

function read(): Spot[] {
  if (cache === null) {
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
      cache = Array.isArray(parsed) ? parsed.filter(isSpot).slice(0, MAX) : [];
    } catch {
      cache = [];
    }
  }
  return cache;
}

function write(next: Spot[]) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private browsing or a full store: the list still works until the page closes.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What the Recent list shows for a spot: an address as the search offered it ("1200 N Milwaukee Ave"), a place by its name. */
export function recentLabel(spot: Spot): string {
  return spot.label === spot.label.toUpperCase() ? addressLabel(spot.label) : spot.label;
}

export function addRecentSpot(spot: Spot) {
  const label = recentLabel(spot);
  write([spot, ...read().filter((s) => recentLabel(s) !== label)].slice(0, MAX));
}

export function useRecentSpots() {
  const spots = useSyncExternalStore(subscribe, read, () => NONE);
  return {
    spots,
    labels: spots.map(recentLabel),
    find: (label: string) => spots.find((s) => recentLabel(s) === label) ?? null,
    remove: (label: string) => write(read().filter((s) => recentLabel(s) !== label)),
  };
}
