/**
 * One officer's numbers for one range, worked out from their file (park/officers/<n>.json) and the
 * rankings file's range days: pure math, so the web test can check it against the files.
 */
import type { RangeKey } from "@/features/shared/types/published";
import type { OfficerFile, OfficersFile, ShiftRow } from "../types";

export type OfficerTotals = { fines: number; tickets: number; shifts: number; noPoint: number };

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS;

/** The range's first day, or the history's first day when the range covers it all. */
export function rangeFirst(board: OfficersFile, range: RangeKey): string {
  return board.ranges[range] ?? board.first;
}

/** The officer's totals in the range, as Python summed them. */
export function officerTotals(file: OfficerFile, range: RangeKey): OfficerTotals {
  const at = file.ranges.indexOf(range);
  const [fines, tickets, shifts, noPoint] = at >= 0 ? file.totals[at] : [0, 0, 0, 0];
  return { fines, tickets, shifts, noPoint };
}

/** The shifts that started in the range, oldest first (a shift counts on the day it started). */
export function shiftsFrom(file: OfficerFile, first: string): ShiftRow[] {
  return file.shifts.filter(([day]) => day >= first);
}

/** Every ticket with a map point in the range, as [lng, lat]. */
export function pointsFrom(file: OfficerFile, historyFirst: string, first: string): [number, number][] {
  const from = dayNumber(first) - dayNumber(historyFirst);
  return file.points.filter(([day]) => day >= from).map(([, lng, lat]) => [lng, lat]);
}

/** The middle shift's start and end, to the nearest half hour: "usually starts around 6 PM". */
export function usualHours(shifts: ShiftRow[]): { start: number; end: number } | null {
  if (shifts.length === 0) return null;
  const middle = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return Math.round(sorted[sorted.length >> 1] / 30) * 30;
  };
  return { start: middle(shifts.map(([, start]) => start)), end: middle(shifts.map(([, , end]) => end)) };
}

/** A shift's id in the address bar and in its file name: its start day and time, "2026-12-04-1701". */
export function shiftId([day, start]: ShiftRow): string {
  return `${day}-${String(Math.floor(start / 60)).padStart(2, "0")}${String(start % 60).padStart(2, "0")}`;
}
