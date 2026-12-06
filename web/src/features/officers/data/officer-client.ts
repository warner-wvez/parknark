/**
 * Fetches the officer files from /park (copied from out/park by scripts/copy-park-data.mjs). Each
 * file is fetched once per page and kept; a failed fetch is dropped so the next try fetches again.
 */
import { shiftFileName, type OfficerFile, type OfficersFile, type ShiftFile, type ShiftRow } from "../types";

const kept = new Map<string, Promise<unknown>>();

function once<T>(url: string): Promise<T> {
  if (!kept.has(url)) {
    const loading = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response.json() as Promise<T>;
    });
    loading.catch(() => kept.delete(url));
    kept.set(url, loading);
  }
  return kept.get(url) as Promise<T>;
}

/** The leaderboard for every range (about 13 KB). */
export const loadOfficers = () => once<OfficersFile>("/park/officers.json");

/** One officer's totals, shifts and ticket points. */
export const loadOfficer = (officer: number) => once<OfficerFile>(`/park/officers/${officer}.json`);

/** One shift's tickets. */
export const loadShift = (officer: number, shift: ShiftRow) =>
  once<ShiftFile>(`/park/officers/${shiftFileName(officer, shift)}.json`);
