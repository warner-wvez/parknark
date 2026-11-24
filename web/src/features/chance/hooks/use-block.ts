"use client";

/** The picked spot's block and its possible neighbors, put together from the squares around it. */
import { useEffect, useState } from "react";
import { loadBlock } from "../data/park-client";
import type { Spot } from "../lib/search";
import type { BlockFile, Meta } from "../types";

export type BlockState = { status: "ready"; block: BlockFile } | { status: "loading" } | { status: "error" };

type Loaded = { name: string; block: BlockFile } | { name: string; failed: true };

export function useBlock(spot: Spot | null, meta: Meta, example: BlockFile): BlockState | null {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const needsLoad = spot !== null && spot.block !== example.block;

  useEffect(() => {
    if (!spot || !needsLoad) return;
    let live = true;
    loadBlock(spot.block, spot.center, meta).then(
      (block) => live && setLoaded({ name: spot.block, block }),
      () => live && setLoaded({ name: spot.block, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [spot, needsLoad, meta]);

  if (!spot) return null;
  if (!needsLoad) return { status: "ready", block: example };
  if (loaded?.name !== spot.block) return { status: "loading" };
  return "failed" in loaded ? { status: "error" } : { status: "ready", block: loaded.block };
}
