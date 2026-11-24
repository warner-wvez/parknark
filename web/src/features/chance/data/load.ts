/**
 * Reads the numbers the Python pipeline published to out/ (one folder up from web/).
 * Runs on the server only; the page passes the result down.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import { blockSlug } from "../lib/address";
import type { BlockFile, Meta } from "../types";

const OUT = path.join(process.cwd(), "..", "out");

async function readJson<T>(name: string): Promise<T> {
  return JSON.parse(await readFile(path.join(OUT, name), "utf8")) as T;
}

export async function loadMeta(): Promise<Meta> {
  "use cache";
  cacheLife("hours");
  return readJson<Meta>("meta.json");
}

export async function loadBlocks(meta: Meta): Promise<BlockFile[]> {
  "use cache";
  cacheLife("hours");
  return Promise.all(meta.blocks.map((block) => readJson<BlockFile>(`blocks/${blockSlug(block)}.json`)));
}
