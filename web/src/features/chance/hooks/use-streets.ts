"use client";

/** The street index for the search, fetched the first time someone starts typing. */
import { useCallback, useState } from "react";
import { loadStreets } from "../data/park-client";
import type { StreetIndex } from "../types";

export type StreetsState = { streets: StreetIndex | null; failed: boolean; load: () => void };

export function useStreets(): StreetsState {
  const [streets, setStreets] = useState<StreetIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    loadStreets().then(setStreets, () => setFailed(true));
  }, []);
  return { streets, failed, load };
}
