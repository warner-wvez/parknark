"use client";

/**
 * One officer's file with the rankings file (for the range days), and, when a shift is open, that
 * shift's tickets. Each loads on demand and is kept; a failed load says so and Try again loads again.
 * A number the rankings do not list (a typed or old link) is missing, not failed: no file is asked for.
 */
import { useEffect, useState } from "react";
import { loadOfficer, loadOfficers, loadShift } from "../data/officer-client";
import type { OfficerFile, OfficersFile, ShiftFile, ShiftRow } from "../types";

type Loadable<T> =
  | { status: "ready"; value: T }
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error"; retry: () => void };

/** Thrown for an officer the rankings do not list. */
class Missing extends Error {}

export type OfficerState = Loadable<{ board: OfficersFile; file: OfficerFile }>;
export type ShiftState = Loadable<ShiftFile>;

/** Loads `load()` for `key` (null loads nothing); a new key starts over. */
function useLoad<T>(key: string | null, load: () => Promise<T>): Loadable<T> | null {
  const [loaded, setLoaded] = useState<{ key: string; value: T } | { key: string; failed: "error" | "missing" } | null>(null);
  // Each Try again starts the load over.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let live = true;
    load().then(
      (value) => live && setLoaded({ key, value }),
      (error) => live && setLoaded({ key, failed: error instanceof Missing ? "missing" : "error" }),
    );
    return () => {
      live = false;
    };
    // `load` is rebuilt every render; the key names what it loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  if (key === null) return null;
  if (loaded?.key !== key) return { status: "loading" };
  if ("failed" in loaded) {
    if (loaded.failed === "missing") return { status: "missing" };
    return {
      status: "error",
      retry: () => {
        setLoaded(null);
        setAttempt((n) => n + 1);
      },
    };
  }
  return { status: "ready", value: loaded.value };
}

export function useOfficer(officer: number | null): OfficerState | null {
  return useLoad(officer === null ? null : String(officer), async () => {
    const board = await loadOfficers();
    if (!board.officers.some(([n]) => n === officer)) throw new Missing();
    return { board, file: await loadOfficer(officer!) };
  });
}

export function useShift(officer: number | null, shift: ShiftRow | null): ShiftState | null {
  return useLoad(officer === null || shift === null ? null : `${officer}/${shift[0]}/${shift[1]}`, () => loadShift(officer!, shift!));
}
