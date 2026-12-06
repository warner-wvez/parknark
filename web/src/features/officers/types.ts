/**
 * The officer files the Python pipeline publishes to out/park (parknark/officers.py). Officers go
 * by Ora's made-up number only, never a badge number. A range's tickets count by the day they were
 * written; its shifts count by the day they started, and a shift past midnight stays whole.
 */
import type { RangeKey } from "@/features/shared/types/published";

/** [fines, tickets, shifts] in one range. */
export type RangeSums = [fines: number, tickets: number, shifts: number];

/** park/officers.json: the leaderboard, for every range at once. */
export type OfficersFile = {
  first: string;
  last: string;
  /** Each range's first day. */
  ranges: Partial<Record<RangeKey, string>>;
  /** The ranges the files hold, in the order each officer's sums are listed. */
  order: RangeKey[];
  officers: [officer: number, ...sums: RangeSums[]][];
  /** Tickets with no readable officer: [fines, tickets] in each range of `order`. */
  unreadable: [fines: number, tickets: number][];
  /** The same length of time just before each range but "all", for the place-change arrow. */
  previous: Partial<Record<RangeKey, { first: string; last: string; officers: [officer: number, fines: number, tickets: number][] }>>;
};

/** [start day, start minute, end minute from the start day's midnight (past 1440 after midnight), tickets, fines] */
export type ShiftRow = [day: string, start: number, end: number, tickets: number, fines: number];

/** park/officers/<n>.json: one officer, loaded when tapped. */
export type OfficerFile = {
  officer: number;
  ranges: RangeKey[];
  /** [fines, tickets, shifts, tickets with no map point] in each range of `ranges`. */
  totals: [fines: number, tickets: number, shifts: number, noPoint: number][];
  shifts: ShiftRow[];
  /** [day number from the history's first day, lng, lat]: one per ticket with a map point, in time order. */
  points: [day: number, lng: number, lat: number][];
};

/** park/officers/<n>/<YYYY-MM-DD>-<HHMM>.json: one shift's tickets, loaded when the shift is opened. */
export type ShiftFile = {
  officer: number;
  day: string;
  /** [minute from the start day's midnight, address, type index, fine, lng, lat], in time order. */
  tickets: [minute: number, address: string, type: number, fine: number, lng: number | null, lat: number | null][];
};

/** officer-checks.json: each range's sums worked out in Python, for the web test to tie out. */
export type OfficerCheck = {
  range: RangeKey;
  first: string;
  last: string;
  officer_fines: number;
  officer_tickets: number;
  shifts: number;
  unreadable_fines: number;
  unreadable_tickets: number;
  officers: number;
  top: [officer: number, fines: number, tickets: number, shifts: number];
};

/** The shift file's name: its start day and start time. */
export function shiftFileName(officer: number, [day, start]: ShiftRow): string {
  const hhmm = `${String(Math.floor(start / 60)).padStart(2, "0")}${String(start % 60).padStart(2, "0")}`;
  return `${officer}/${day}-${hhmm}`;
}
