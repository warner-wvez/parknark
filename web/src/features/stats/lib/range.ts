/** Adds up the Data page's numbers for one range of days. */
// Relative paths with their extension, so the web test can load this file in plain Node.
import { monthDay, ticketName } from "../../shared/lib/format.ts";
import { dayFines, dayTickets, type Meta, type RangeKey, type StatsDay, type StatsFile } from "../../shared/types/published.ts";

export function rangeDays(stats: StatsFile, range: RangeKey): StatsDay[] {
  return range === "all" ? stats.days : stats.days.slice(-Number(range));
}

export function rangeLabel(range: RangeKey, meta: Meta): string {
  return range === "all" ? `Since ${monthDay(meta.history.first)}` : `Last ${range} days`;
}

/** `known`: the tickets with a readable officer, whose type and hour are known. */
export type Totals = { tickets: number; fines: number; days: number; known: number };

export function totals(days: StatsDay[]): Totals {
  return {
    tickets: days.reduce((sum, d) => sum + dayTickets(d), 0),
    fines: days.reduce((sum, d) => sum + dayFines(d), 0),
    days: days.length,
    known: days.reduce((sum, d) => sum + d.tickets, 0),
  };
}

export type TypeTotal = { name: string; tickets: number; fines: number };

/** Every ticket type in the range, most tickets first, in plain words. */
export function typeTotals(days: StatsDay[], meta: Meta): TypeTotal[] {
  const sums = new Map<number, { tickets: number; fines: number }>();
  for (const d of days) {
    for (const [type, tickets, fines] of d.types) {
      const s = sums.get(type) ?? { tickets: 0, fines: 0 };
      sums.set(type, { tickets: s.tickets + tickets, fines: s.fines + fines });
    }
  }
  return [...sums.entries()]
    .map(([type, s]) => ({ name: ticketName(meta.types[type]), ...s }))
    .sort((a, b) => b.tickets - a.tickets || a.name.localeCompare(b.name));
}

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/**
 * Average tickets in each hour for each day of the week (Monday first), over the range's days,
 * holidays left out. `days[i]` is how many of that weekday the range holds.
 */
export function weekHours(days: StatsDay[], meta: Meta): { grid: number[][]; days: number[] } {
  const sums = WEEKDAYS.map(() => new Array<number>(24).fill(0));
  const counts = WEEKDAYS.map(() => 0);
  for (const d of days) {
    if (meta.holidays.includes(d.day)) continue;
    const [y, m, day] = d.day.split("-").map(Number);
    const row = (new Date(Date.UTC(y, m - 1, day)).getUTCDay() + 6) % 7;
    counts[row] += 1;
    d.hours.forEach((n, h) => (sums[row][h] += n));
  }
  return { grid: sums.map((hours, r) => hours.map((n) => (counts[r] ? n / counts[r] : 0))), days: counts };
}
