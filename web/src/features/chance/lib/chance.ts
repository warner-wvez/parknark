/**
 * The chance math, the same as parknark/chance.py. The Python side publishes check cards
 * (out/checks.json) and chance.test.ts requires this file to reproduce every one of them.
 *
 * Days are counted as offsets from the first day of the history, in UTC so a clock change
 * never shifts a day.
 */
// The .ts ending lets node --test load this file directly; the app bundler accepts it too.
import { assembleBlock, blocksWithin } from "./cells.ts";
import type {
  AddressEvidence,
  BlockFile,
  CellFile,
  CitywideTable,
  Chance,
  DayGroup,
  Evidence,
  Meta,
  NearbyBlock,
  QuietHours,
} from "../types";

const DAY = 24 * 60;
const MS_PER_DAY = 86_400_000;

export function dayNumber(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / MS_PER_DAY;
}

export function isoOf(dayNum: number): string {
  return new Date(dayNum * MS_PER_DAY).toISOString().slice(0, 10);
}

/** The date of a day offset in the published files (offsets count from the history's first day). */
export function isoOfOffset(meta: Meta, offset: number): string {
  return isoOf(dayNumber(meta.history.first) + offset);
}

export function dayGroup(iso: string): DayGroup {
  const weekday = new Date(dayNumber(iso) * MS_PER_DAY).getUTCDay();
  if (weekday === 6) return "saturday";
  if (weekday === 0) return "sunday";
  return "weekday";
}

type Rows = Map<number, { minutes: number[]; kinds: number[] }>;

/** A ticket row starts with [day offset, minute, type index]; block rows carry more after that. */
type TicketRow = readonly [number, number, number, ...(number | null)[]];

/** The slice of history that matches one day group in one season. */
class Situation {
  readonly days: number[];
  readonly lastOffset: number;
  private readonly matching: Set<number>;
  private readonly dropped: Set<number>;

  constructor(meta: Meta, group: DayGroup, inSeason: boolean) {
    const first = dayNumber(meta.history.first);
    this.lastOffset = dayNumber(meta.history.last) - first;
    const holidays = new Set(meta.holidays.map((h) => dayNumber(h) - first));
    this.days = [];
    for (let d = 0; d <= this.lastOffset; d++) {
      if (dayGroup(isoOf(first + d)) === group && !holidays.has(d)) this.days.push(d);
    }
    this.matching = new Set(this.days);
    const sweeping = new Set(meta.sweeping_types);
    this.dropped = new Set(
      inSeason ? [] : meta.types.flatMap((name, i) => (sweeping.has(name) ? [i] : [])),
    );
  }

  /** One block's kept tickets, by day, in minute order. */
  rows(tickets: readonly TicketRow[]): Rows {
    const byDay: Rows = new Map();
    const sorted = tickets
      .filter((t) => !this.dropped.has(t[2]))
      .toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [day, minute, kind] of sorted) {
      let row = byDay.get(day);
      if (!row) byDay.set(day, (row = { minutes: [], kinds: [] }));
      row.minutes.push(minute);
      row.kinds.push(kind);
    }
    return byDay;
  }

  ticketsOnMatchingDays(rows: Rows): number {
    let count = 0;
    for (const [day, row] of rows) if (this.matching.has(day)) count += row.minutes.length;
    return count;
  }

  windowDays(start: number, stay: number): number[] {
    if (start + stay <= DAY) return this.days;
    return this.days.filter((d) => d + 1 <= this.lastOffset);
  }

  pieces(day: number, start: number, stay: number): [number, number, number][] {
    const end = start + stay;
    if (end <= DAY) return [[day, start, end]];
    return [
      [day, start, DAY],
      [day + 1, 0, end - DAY],
    ];
  }

  hit(rows: Rows, day: number, start: number, stay: number): boolean {
    for (const [d, lo, hi] of this.pieces(day, start, stay)) {
      const minutes = rows.get(d)?.minutes;
      if (minutes?.some((m) => lo <= m && m < hi)) return true;
    }
    return false;
  }

  kindsInWindow(rows: Rows, day: number, start: number, stay: number): number[] {
    const found: number[] = [];
    for (const [d, lo, hi] of this.pieces(day, start, stay)) {
      const row = rows.get(d);
      if (!row) continue;
      row.minutes.forEach((m, i) => {
        if (lo <= m && m < hi) found.push(row.kinds[i]);
      });
    }
    return found;
  }

  daysWithTicket(rows: Rows, start: number, stay: number): number {
    return this.windowDays(start, stay).filter((d) => this.hit(rows, d, start, stay)).length;
  }
}

function situationFor(meta: Meta, iso: string): Situation {
  const month = Number(iso.slice(5, 7));
  return new Situation(meta, dayGroup(iso), meta.sweeping_months.includes(month));
}

/**
 * The chance for the block on `iso` (YYYY-MM-DD), window [start, start + stay) in minutes.
 * With no busy block nearby, the citywide rate stands in (as on the Python side); until its
 * table has loaded, nearbyRate and estimate are null.
 */
export function chance(
  meta: Meta,
  block: BlockFile,
  iso: string,
  start: number,
  stay: number,
  citywide: CitywideTable | null = null,
): Chance {
  const group = dayGroup(iso);
  const situation = situationFor(meta, iso);
  const rows = situation.rows(block.tickets);
  const blockTickets = situation.ticketsOnMatchingDays(rows);
  const littleHistory = blockTickets < meta.min_block_tickets;
  if (meta.holidays.includes(iso)) {
    return { group, holiday: true, k: 0, n: 0, nearbyRate: null, nearbyBlocks: 0, estimate: null, blockTickets, littleHistory };
  }

  const n = situation.windowDays(start, stay).length;
  const k = situation.daysWithTicket(rows, start, stay);

  const qualified = block.neighbors
    .map((neighbor) => situation.rows(neighbor.tickets))
    .filter((r) => situation.ticketsOnMatchingDays(r) >= meta.min_block_tickets);
  if (n === 0 || (qualified.length === 0 && !citywide)) {
    return { group, holiday: false, k, n, nearbyRate: null, nearbyBlocks: 0, estimate: null, blockTickets, littleHistory };
  }
  if (qualified.length === 0 && citywide) {
    const hits = citywide.hits[start / meta.step_minutes][stay / meta.step_minutes - 1];
    const nearbyRate = citywide.blocks === 0 ? 0 : hits / (citywide.blocks * n);
    const estimate = (k + meta.m * nearbyRate) / (n + meta.m);
    return { group, holiday: false, k, n, nearbyRate, nearbyBlocks: 0, estimate, blockTickets, littleHistory };
  }
  const nearbyRate =
    qualified.reduce((sum, r) => sum + situation.daysWithTicket(r, start, stay), 0) / (qualified.length * n);
  const estimate = (k + meta.m * nearbyRate) / (n + meta.m);
  return { group, holiday: false, k, n, nearbyRate, nearbyBlocks: qualified.length, estimate, blockTickets, littleHistory };
}

export type CalendarDay = { day: string; state: "hit" | "miss" | "holiday" };

/**
 * Every past day behind the card's count, in date order (the calendar squares, Warner's pick
 * 2026-12-05): a ticket on the block at the user's time, none, or a city holiday, left out of the
 * count. Its hits are the card's k and its hits and misses together are its n.
 */
export function calendarDays(meta: Meta, block: BlockFile, iso: string, start: number, stay: number): CalendarDay[] {
  const group = dayGroup(iso);
  const situation = situationFor(meta, iso);
  const rows = situation.rows(block.tickets);
  const first = dayNumber(meta.history.first);
  const counted = new Set(situation.windowDays(start, stay));
  const holidays = new Set(meta.holidays.map((h) => dayNumber(h) - first));
  const days: CalendarDay[] = [];
  for (let d = 0; d <= situation.lastOffset; d++) {
    const day = isoOf(first + d);
    if (dayGroup(day) !== group) continue;
    if (holidays.has(d)) days.push({ day, state: "holiday" });
    else if (counted.has(d)) days.push({ day, state: situation.hit(rows, d, start, stay) ? "hit" : "miss" });
  }
  return days;
}

/**
 * For each hour of the day, how many past days like this one had a ticket on the block in that
 * hour, out of `n` days (the quiet hours bars, Warner's pick 2026-12-05).
 */
export function hourCounts(meta: Meta, block: BlockFile, iso: string): { counts: number[]; n: number } {
  const situation = situationFor(meta, iso);
  const rows = situation.rows(block.tickets);
  const counts = Array.from({ length: 24 }, (_, h) => situation.daysWithTicket(rows, h * 60, 60));
  return { counts, n: situation.days.length };
}

/**
 * These are quiet ticketing hours: the longest run of start times on the tested grid whose window
 * had no ticket on the block on any past day like this one. Matches parknark/chance.py.
 */
export function quietHours(meta: Meta, block: BlockFile, iso: string, stay: number): QuietHours {
  const q = meta.quiet;
  const none: QuietHours = { start: null, end: null, n: 0, reason: null, busiestStart: null, busiestK: 0, busiestN: 0 };
  if (meta.holidays.includes(iso)) return { ...none, reason: "holiday" };
  const situation = situationFor(meta, iso);
  const rows = situation.rows(block.tickets);

  let busiestStart: number | null = null;
  let busiestK = 0;
  let busiestN = 0;
  for (let start = 0; start < 1440; start += q.grid_minutes) {
    const k = situation.daysWithTicket(rows, start, q.busiest_minutes);
    if (k > busiestK) {
      busiestStart = start;
      busiestK = k;
      busiestN = situation.windowDays(start, q.busiest_minutes).length;
    }
  }
  const busiest = { busiestStart, busiestK, busiestN };

  if (situation.ticketsOnMatchingDays(rows) < meta.min_block_tickets) return { ...none, ...busiest, reason: "little history" };

  let best: number[] = [];
  let run: number[] = [];
  for (let start = q.first_start; start <= q.last_start; start += q.grid_minutes) {
    if (situation.daysWithTicket(rows, start, stay) === 0) {
      run = [...run, start];
      if (run.length > best.length) best = run;
    } else {
      run = [];
    }
  }
  if (best.length < q.min_starts) return { ...none, ...busiest, reason: "none" };
  const last = best[best.length - 1];
  return { start: best[0], end: last + stay, n: situation.windowDays(last, stay).length, reason: null, ...busiest };
}

/**
 * Every other block within the nearby distance of the spot with enough history of its own,
 * quietest first by its own stated estimate (ties: nearer, then by name), as parknark/chance.py
 * ranks them. A block with only a few tickets ever would look quiet for no reason. `cells` must reach two
 * squares around the spot so each block's own neighbors are there. Empty on a holiday.
 */
export function nearbyBlocks(
  meta: Meta,
  spot: { block: string; center: [number, number] },
  cells: CellFile[],
  iso: string,
  start: number,
  stay: number,
  citywide: CitywideTable | null,
): NearbyBlock[] {
  if (meta.holidays.includes(iso)) return [];
  return blocksWithin(spot.center, cells, meta.distance_m)
    .filter((b) => b.block !== spot.block)
    .map((b) => ({ ...b, result: chance(meta, assembleBlock(b.block, b.center, cells, meta), iso, start, stay, citywide) }))
    .filter((b) => !b.result.littleHistory)
    .map(({ result, ...b }) => ({ ...b, estimate: result.estimate }))
    .sort((a, b) => (a.estimate ?? Infinity) - (b.estimate ?? Infinity) || a.meters - b.meters || (a.block < b.block ? -1 : a.block > b.block ? 1 : 0));
}

/** True when a block within the nearby distance has enough history for the day's situation. */
export function hasBusyNeighbor(meta: Meta, block: BlockFile, iso: string): boolean {
  const situation = situationFor(meta, iso);
  return block.neighbors.some((n) => situation.ticketsOnMatchingDays(situation.rows(n.tickets)) >= meta.min_block_tickets);
}

/** The lines under the percent, most like the user's situation first. */
export function evidence(meta: Meta, block: BlockFile, iso: string, start: number, stay: number): Evidence {
  const situation = situationFor(meta, iso);
  const rows = situation.rows(block.tickets);
  const target = dayNumber(iso) - dayNumber(meta.history.first);
  const lastWeekDay = target - 7;
  const needsNextDay = start + stay > DAY ? 1 : 0;
  const lastWeek =
    lastWeekDay >= 0 && lastWeekDay + needsNextDay <= situation.lastOffset
      ? situation.hit(rows, lastWeekDay, start, stay)
      : null;

  const days = situation.windowDays(start, stay);
  const weekday = new Date(dayNumber(iso) * MS_PER_DAY).getUTCDay();
  const first = dayNumber(meta.history.first);
  const sameWeekday = days.filter((d) => new Date((first + d) * MS_PER_DAY).getUTCDay() === weekday);
  const sameWeekdayK = sameWeekday.filter((d) => situation.hit(rows, d, start, stay)).length;

  const counts = new Map<string, number>();
  for (const d of days) {
    for (const kind of situation.kindsInWindow(rows, d, start, stay)) {
      const name = meta.types[kind];
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  const rules = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { lastWeek, sameWeekdayK, sameWeekdayN: sameWeekday.length, rules };
}

/** Every ticket at one exact address, on any day, and the last one written. */
export function addressEvidence(block: BlockFile, addressIndex: number): AddressEvidence {
  const seen = block.tickets.filter((t) => t[3] === addressIndex);
  if (seen.length === 0) return { tickets: 0, days: 0, lastDay: null, lastMinute: null };
  const last = seen.reduce((a, b) => (b[0] > a[0] || (b[0] === a[0] && b[1] > a[1]) ? b : a));
  return {
    tickets: seen.length,
    days: new Set(seen.map((t) => t[0])).size,
    lastDay: last[0],
    lastMinute: last[1],
  };
}
