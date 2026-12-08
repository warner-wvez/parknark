/**
 * The officer leaderboard's rows for one range, ranked by fines or tickets: pure math on
 * park/officers.json, so the web test can check it against Python's own sums.
 */
import type { RangeKey } from "@/features/shared/types/published";
import type { OfficersFile, RangeSums } from "../types";

export type RankBy = "fines" | "tickets";

export type BoardRow = {
  id: string;
  /** Ora's made-up number; null for the tickets with no readable officer. */
  officer: number | null;
  fines: number;
  tickets: number;
  shifts: number;
  ranked: boolean;
  /** Places moved since the same length of time just before the range (see `previous`). */
  delta?: number;
};

const order = (by: RankBy) => (a: { fines: number; tickets: number; officer: number | null }, b: typeof a) =>
  by === "fines"
    ? b.fines - a.fines || b.tickets - a.tickets || (a.officer ?? 0) - (b.officer ?? 0)
    : b.tickets - a.tickets || b.fines - a.fines || (a.officer ?? 0) - (b.officer ?? 0);

/** Officers with a ticket in the range, best first; the no-officer row is returned apart. */
export function boardRows(file: OfficersFile, range: RangeKey, by: RankBy) {
  const at = file.order.indexOf(range);
  const officers: BoardRow[] = file.officers
    .map(([officer, ...sums]) => {
      const [fines, tickets, shifts] = sums[at] as RangeSums;
      return { id: String(officer), officer, fines, tickets, shifts, ranked: true };
    })
    .filter((row) => row.tickets > 0)
    .sort(order(by));

  const before = range === "all" ? undefined : file.previous[range];
  if (before) {
    const earlier = before.officers
      .map(([officer, fines, tickets]) => ({ officer, fines, tickets }))
      .sort(order(by));
    const placeBefore = new Map(earlier.map((row, i) => [row.officer, i + 1]));
    officers.forEach((row, i) => {
      const was = placeBefore.get(row.officer!);
      if (was !== undefined) row.delta = was - (i + 1);
    });
  }

  const [fines, tickets] = file.unreadable[at];
  const unread: BoardRow = { id: "unread", officer: null, fines, tickets, shifts: 0, ranked: false };
  return { officers, unread };
}

/**
 * One officer's place on the leaderboard and how many officers it ranks (Warner's pick, 2026-12-07:
 * "1st of 193 officers by fines" on the card). Null when they wrote no ticket in the range, so are
 * not on the board. The unknown-officer row has no rank, so it never counts.
 */
export function officerRank(file: OfficersFile, officer: number, range: RangeKey, by: RankBy): { rank: number; of: number } | null {
  const { officers } = boardRows(file, range, by);
  const at = officers.findIndex((row) => row.officer === officer);
  return at < 0 ? null : { rank: at + 1, of: officers.length };
}

/** The no-officer row in its place by the ranking, among the officers, without a rank of its own. */
export function withUnreadInPlace(officers: BoardRow[], unread: BoardRow, by: RankBy): BoardRow[] {
  const sorter = order(by);
  const at = officers.findIndex((row) => sorter(unread, row) < 0);
  return at < 0 ? [...officers, unread] : [...officers.slice(0, at), unread, ...officers.slice(at)];
}
