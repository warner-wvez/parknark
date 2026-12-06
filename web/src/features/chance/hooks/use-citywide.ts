"use client";

/** The citywide table for the day's group and season, loaded only for a block with no busy block nearby. */
import { useEffect, useState } from "react";
import { loadCitywide } from "../data/park-client";
import { dayGroup } from "../lib/chance";
import type { CitywideTable, Meta } from "../types";

export type CitywideState = { table: CitywideTable | null; failed: boolean; retry: () => void };

export function useCitywide(meta: Meta, day: string | null, needed: boolean): CitywideState {
  const [tables, setTables] = useState<Record<string, CitywideTable>>({});
  const [failedKey, setFailedKey] = useState<string | null>(null);
  // Each Try again starts the load over.
  const [attempt, setAttempt] = useState(0);
  const inSeason = day !== null && meta.sweeping_months.includes(Number(day.slice(5, 7)));
  const key = day === null ? null : `${dayGroup(day)}-${inSeason ? "in" : "out"}`;

  useEffect(() => {
    if (!needed || day === null || key === null || tables[key]) return;
    let live = true;
    loadCitywide(dayGroup(day), inSeason).then(
      (table) => live && setTables((prev) => ({ ...prev, [key]: table })),
      () => live && setFailedKey(key),
    );
    return () => {
      live = false;
    };
  }, [needed, day, key, inSeason, tables, attempt]);

  const table = key === null ? null : (tables[key] ?? null);
  const retry = () => {
    setFailedKey(null);
    setAttempt((n) => n + 1);
  };
  return { table, failed: table === null && key !== null && failedKey === key, retry };
}
