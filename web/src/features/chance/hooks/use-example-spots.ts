"use client";

/** One ready address per published block (its most-ticketed address), for the start panel. */
import { useMemo } from "react";
import type { Spot } from "../lib/search";
import type { BlockFile } from "../types";

export function useExampleSpots(blocks: BlockFile[]): Spot[] {
  return useMemo(
    () =>
      blocks.flatMap((b, blockIndex) => {
        const counts = new Map<number, number>();
        for (const t of b.tickets) counts.set(t[3], (counts.get(t[3]) ?? 0) + 1);
        const busiest = [...counts.entries()].sort((a, c) => c[1] - a[1])[0];
        if (!busiest) return [];
        const addressIndex = busiest[0];
        return [{ kind: "address" as const, blockIndex, addressIndex, label: b.addresses[addressIndex] }];
      }),
    [blocks],
  );
}
