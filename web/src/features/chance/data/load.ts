/**
 * Reads the numbers the Python pipeline published to out/ (one folder up from web/), on the
 * server. The page gets the settings and the example block ready-made, so the first screen
 * shows a percent without waiting on the browser.
 */
import { cacheLife } from "next/cache";
import { readOut, readOutIfAny } from "@/lib/out";
import { assembleBlock, cellsAround } from "../lib/cells";
import { dayFines, dayTickets, type StatsFile } from "@/features/shared/types/published";
import type { BlockFile, CellFile, Meta, StreetIndex } from "../types";

const readCell = (name: string) => readOutIfAny<CellFile>(`park/cells/${name}.json`);

export async function loadMeta(): Promise<Meta> {
  "use cache";
  cacheLife("hours");
  return readOut<Meta>("meta.json");
}

export async function loadExample(meta: Meta): Promise<BlockFile> {
  "use cache";
  cacheLife("hours");
  const [hundred, ...street] = meta.example.split(" ");
  const streets = await readOut<StreetIndex>("park/streets.json");
  const center = streets[street.join(" ")]?.[hundred];
  if (!center) throw new Error(`example block ${meta.example} is not in the street index`);
  const cells = (await Promise.all(cellsAround(center, meta).map(readCell))).filter((c): c is CellFile => c !== null);
  return assembleBlock(meta.example, center, cells, meta);
}

/**
 * The opening screen's numbers: the most common ticket and the busiest block since the history
 * starts, the last 30 days of fines, and the blocks the search offers before anything is typed.
 */
export type Highlights = {
  mostCommon: { type: string; tickets: number; share: number };
  busiest: { block: string; tickets: number; center: [number, number] };
  /** Fines and tickets written on each of the last 30 days in the files, oldest first, for the hero's line. */
  daily: { day: string; fines: number; tickets: number }[];
  /** The most ticketed blocks of the last 30 days, most first: the opening search's examples to tap. */
  examples: { block: string; tickets: number; fines: number; center: [number, number] }[];
};

export async function loadHighlights(meta: Meta): Promise<Highlights> {
  "use cache";
  cacheLife("hours");
  const stats = await readOut<StatsFile>("stats.json");
  const byType = new Map<number, number>();
  for (const day of stats.days) for (const [type, tickets] of day.types) byType.set(type, (byType.get(type) ?? 0) + tickets);
  const [type, tickets] = [...byType.entries()].sort((a, b) => b[1] - a[1])[0];
  const [block, blockTickets, , lat, lng] = stats.blocks.all![0];
  return {
    mostCommon: { type: meta.types[type], tickets, share: tickets / stats.days.reduce((n, d) => n + d.tickets, 0) },
    busiest: { block, tickets: blockTickets, center: [lat, lng] },
    daily: stats.days.slice(-30).map((d) => ({ day: d.day, fines: dayFines(d), tickets: dayTickets(d) })),
    examples: (stats.blocks["30"] ?? []).slice(0, 5).map(([b, t, fines, la, ln]) => ({ block: b, tickets: t, fines, center: [la, ln] })),
  };
}
