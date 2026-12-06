/**
 * Fetches the published squares, street index, and citywide tables from /park (copied from
 * out/park by scripts/copy-park-data.mjs). Each file is fetched once per page and kept; a failed
 * fetch is dropped, so Try again fetches it again.
 */
import { assembleBlock, cellsAround } from "../lib/cells";
import type { BlockFile, CellFile, CitywideTable, DayGroup, Meta, StreetIndex } from "../types";

const cells = new Map<string, Promise<CellFile | null>>();
const tables = new Map<string, Promise<CitywideTable>>();
let streets: Promise<StreetIndex> | null = null;

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

/** One fetch per file per page; a failed one is dropped, so the next try fetches again. */
function keep<T>(kept: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  let loading = kept.get(key);
  if (!loading) {
    loading = load();
    kept.set(key, loading);
    loading.catch(() => kept.delete(key));
  }
  return loading;
}

/** A square's file, or null for a square with no blocks (no file is published for it). */
function loadCell(name: string): Promise<CellFile | null> {
  return keep(cells, name, () =>
    fetch(`/park/cells/${name}.json`).then((r) => {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`square ${name}: ${r.status}`);
      return r.json() as Promise<CellFile>;
    }),
  );
}

export async function loadCellsAround(point: [number, number], meta: Meta, reach = 1): Promise<CellFile[]> {
  const found = await Promise.all(cellsAround(point, meta, reach).map(loadCell));
  return found.filter((cell): cell is CellFile => cell !== null);
}

export async function loadBlock(name: string, center: [number, number], meta: Meta): Promise<BlockFile> {
  return assembleBlock(name, center, await loadCellsAround(center, meta), meta);
}

export function loadStreets(): Promise<StreetIndex> {
  // A failed load is dropped, so the next try fetches again instead of reusing the failure.
  streets ??= getJson<StreetIndex>("/park/streets.json").catch((error) => {
    streets = null;
    throw error;
  });
  return streets;
}

export function loadCitywide(group: DayGroup, inSeason: boolean): Promise<CitywideTable> {
  const name = `${group}-${inSeason ? "in" : "out"}`;
  return keep(tables, name, () => getJson<CitywideTable>(`/park/citywide/${name}.json`));
}
