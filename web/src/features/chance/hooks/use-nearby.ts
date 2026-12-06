"use client";

/**
 * The blocks within the nearby distance of the picked block, quietest first, for the user's day,
 * start, and stay. Needs the 5 x 5 squares around the block (each nearby block's own neighbors)
 * and the citywide table (for nearby blocks with no busy block of their own).
 */
import { useEffect, useMemo, useState } from "react";
import { loadCellsAround } from "../data/park-client";
import { nearbyBlocks } from "../lib/chance";
import type { BlockFile, CellFile, Meta, NearbyBlock } from "../types";
import { useCitywide } from "./use-citywide";

export function useNearby(
  meta: Meta,
  block: BlockFile | null,
  day: string | null,
  start: number | null,
  stay: number,
): NearbyBlock[] | null {
  const [squares, setSquares] = useState<{ name: string; cells: CellFile[] } | null>(null);
  const { table: citywide } = useCitywide(meta, day, squares !== null);

  useEffect(() => {
    if (!block) return;
    let live = true;
    loadCellsAround(block.center, meta, 2).then(
      (cells) => live && setSquares({ name: block.block, cells }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [block, meta]);

  return useMemo(() => {
    if (!block || !squares || squares.name !== block.block || day === null || start === null || !citywide) return null;
    return nearbyBlocks(meta, block, squares.cells, day, start, stay, citywide);
  }, [meta, block, squares, day, start, stay, citywide]);
}
