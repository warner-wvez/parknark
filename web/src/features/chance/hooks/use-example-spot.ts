"use client";

/** The spot the home screen opens on: the example block's most-ticketed address. */
import { useMemo } from "react";
import type { Spot } from "../lib/search";
import type { BlockFile } from "../types";

export function useExampleSpot(example: BlockFile): Spot {
  return useMemo(() => {
    const counts = new Map<number, number>();
    for (const t of example.tickets) counts.set(t[3], (counts.get(t[3]) ?? 0) + 1);
    const busiest = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const label = busiest ? example.addresses[busiest[0]] : example.block;
    return { kind: "address", block: example.block, center: example.center, label };
  }, [example]);
}
