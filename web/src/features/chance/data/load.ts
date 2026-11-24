/**
 * Reads the numbers the Python pipeline published to out/ (one folder up from web/), on the
 * server. The page gets the settings and the example block ready-made, so the first screen
 * shows a percent without waiting on the browser.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import { assembleBlock, cellsAround } from "../lib/cells";
import type { BlockFile, CellFile, Meta, StreetIndex } from "../types";

const OUT = path.join(process.cwd(), "..", "out");

async function readJson<T>(name: string): Promise<T> {
  return JSON.parse(await readFile(path.join(OUT, name), "utf8")) as T;
}

async function readCell(name: string): Promise<CellFile | null> {
  try {
    return await readJson<CellFile>(`park/cells/${name}.json`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function loadMeta(): Promise<Meta> {
  "use cache";
  cacheLife("hours");
  return readJson<Meta>("meta.json");
}

export async function loadExample(meta: Meta): Promise<BlockFile> {
  "use cache";
  cacheLife("hours");
  const [hundred, ...street] = meta.example.split(" ");
  const streets = await readJson<StreetIndex>("park/streets.json");
  const center = streets[street.join(" ")]?.[hundred];
  if (!center) throw new Error(`example block ${meta.example} is not in the street index`);
  const cells = (await Promise.all(cellsAround(center, meta).map(readCell))).filter((c): c is CellFile => c !== null);
  return assembleBlock(meta.example, center, cells, meta);
}
