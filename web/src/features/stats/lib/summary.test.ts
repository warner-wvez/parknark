/**
 * The Data page's paragraph and section findings must say what the day rows say: every figure in
 * them is added up again here, straight from stats.json, and tied to meta.json's city totals,
 * officers.json's earlier ranges and officer-checks.json (Python's own sums), as officers.test.ts
 * does for the leaderboard. A comparison that misleads is the worst error this page can make.
 *
 * Run: node --test src/features/stats/lib/summary.test.ts   (from web/, after `parknark all`)
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { countText, dollarsText } from "../../shared/lib/format.ts";
import type { Meta, RangeKey, StatsDay, StatsFile } from "../../shared/types/published.ts";
import type { OfficerCheck, OfficersFile } from "../../officers/types.ts";
import { comparison, findings, summaryWords, wordsText } from "./summary.ts";

const OUT = new URL("../../../../../out/", import.meta.url);
const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(name, OUT), "utf8")) as T;

const meta = read<Meta>("meta.json");
const stats = read<StatsFile>("stats.json");
const board = read<OfficersFile>("park/officers.json");
const checks = read<OfficerCheck[]>("officer-checks.json");
const RANGES: RangeKey[] = ["7", "30", "all"];

// Added up by hand here, not with the page's own helpers.
const cents = (n: number) => Math.round(n * 100);
const ticketsOf = (days: StatsDay[]) => days.reduce((n, d) => n + d.tickets + d.unread[0], 0);
const finesOf = (days: StatsDay[]) => days.reduce((n, d) => n + cents(d.fines) + cents(d.unread[1]), 0) / 100;
const daysOf = (range: RangeKey) => (range === "all" ? stats.days : stats.days.slice(-Number(range)));
const bold = (range: RangeKey) => summaryWords(stats, meta, range).flatMap((w) => (typeof w === "string" ? [] : [w.b]));
const nextDay = (iso: string) => new Date(Date.parse(`${iso}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

test("the day rows run one a day, with no gaps", () => {
  stats.days.slice(1).forEach((d, i) => assert.equal(d.day, nextDay(stats.days[i].day), `after ${stats.days[i].day}`));
});

test("the paragraph's tickets and fines are the range's day rows and the city's totals", () => {
  for (const range of RANGES) {
    const days = daysOf(range);
    const [tickets, fines] = bold(range);
    assert.equal(tickets, `${countText(ticketsOf(days))} tickets`, `range ${range}`);
    assert.equal(fines, dollarsText(finesOf(days)), `range ${range}`);
    const city = range === "all" ? meta.city : meta.city.windows.find((w) => String(w.days) === range)!;
    assert.equal(ticketsOf(days), city.tickets, `range ${range}: meta.json`);
    assert.equal(cents(finesOf(days)), cents(city.fines), `range ${range}: meta.json`);
  }
});

test("each comparison is the same number of days just before, and names them", () => {
  for (const range of ["7", "30"] as const) {
    const n = Number(range);
    const before = stats.days.slice(-2 * n, -n);
    const now = daysOf(range);
    const c = comparison(stats, range)!;
    assert.equal(before.length, n);
    assert.equal(nextDay(before.at(-1)!.day), now[0].day, `range ${range}: ends the day before the range starts`);
    // The leaderboard's place arrows compare with the same days.
    assert.deepEqual([c.first, c.last], [board.previous[range]!.first, board.previous[range]!.last]);
    assert.equal(c.tickets, ticketsOf(before));
    const percent = Math.round((100 * (ticketsOf(now) - ticketsOf(before))) / ticketsOf(before));
    assert.equal(c.percent, percent);
    const text = wordsText(summaryWords(stats, meta, range));
    const change = percent === 0 ? "about as many as" : `${Math.abs(percent)}% ${percent > 0 ? "more" : "fewer"} than`;
    assert.match(text, new RegExp(`, ${change} the ${countText(ticketsOf(before))} tickets from `), `range ${range}: ${text}`);
  }
  assert.equal(comparison(stats, "all"), null);
  assert.doesNotMatch(wordsText(summaryWords(stats, meta, "all")), /than the|as many as/);
});

test("the top type, its share and the busiest weekday match the rows", () => {
  for (const range of RANGES) {
    const days = daysOf(range);
    const byType = new Map<number, number>();
    for (const d of days) for (const [type, tickets] of d.types) byType.set(type, (byType.get(type) ?? 0) + tickets);
    const known = days.reduce((n, d) => n + d.tickets, 0);
    const topTickets = Math.max(...byType.values());
    const share = `${Math.round((100 * topTickets) / known)}%`;
    const weekday = new Map<number, number[]>();
    for (const d of days) {
      if (meta.holidays.includes(d.day)) continue;
      const w = new Date(`${d.day}T12:00:00Z`).getUTCDay();
      weekday.set(w, [...(weekday.get(w) ?? []), d.tickets + d.unread[0]]);
    }
    const avg = [...weekday].map(([w, list]) => [w, list.reduce((s, n) => s + n, 0) / list.length] as const);
    const busiest = avg.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    const name = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][busiest];
    const [, , percent, day] = bold(range);
    assert.equal(percent, share, `range ${range}`);
    assert.equal(day, range === "7" ? name : `${name}s`, `range ${range}`);
    assert.match(findings(stats, meta, range).whatFor!, new RegExp(`^${share} of tickets were for `));
    assert.match(findings(stats, meta, range).when, new RegExp(`^${range === "7" ? `${name} was` : `${name}s were`} the busiest`));
  }
});

test("the section findings match the rows, the blocks and Python's own officer sums", () => {
  RANGES.forEach((range) => {
    const days = daysOf(range);
    const at = board.order.indexOf(range);
    const top = checks[at].top;
    const f = findings(stats, meta, range, { officer: top[0], fines: top[1], tickets: top[2] });
    assert.equal(f.officers, `Officer ${top[0]} wrote the most in fines: ${dollarsText(top[1])} from ${countText(top[2])} tickets.`);
    assert.match(f.where!, new RegExp(`had the most tickets: ${countText(stats.blocks[range]![0][1])}\\.$`));
    const max = Math.max(...days.map((d) => cents(d.fines) + cents(d.unread[1]))) / 100;
    assert.match(f.eachDay, new RegExp(`^Fines ran about \\${dollarsText(finesOf(days) / days.length)} a day; the most was \\${dollarsText(max)} on `));
    // The busiest quarter of the day, from the hours of non-holiday days.
    const hours = new Array<number>(24).fill(0);
    for (const d of days) if (!meta.holidays.includes(d.day)) d.hours.forEach((n, h) => (hours[h] += n));
    const quarters = [6, 12, 18, 0].map((from) => hours.slice(from, from + 6).reduce((s, n) => s + n, 0));
    const share = Math.round((100 * Math.max(...quarters)) / hours.reduce((s, n) => s + n, 0));
    assert.match(f.when, new RegExp(`, and ${share}% of tickets came between `));
  });
});

// The picks page (2026-12-06) drew the page with these numbers; while the files still end on Dec 4,
// the page must say exactly what Warner picked from.
test("the last 7 days read as on the picks page", { skip: meta.history.last !== "2026-12-04" && "the files have moved past Dec 4" }, () => {
  assert.equal(
    wordsText(summaryWords(stats, meta, "7")),
    "In the last 7 days, officers wrote 19,660 tickets with $1,528,170 in fines, 17% more than the 16,848 tickets from Nov 21 to 27. 41% were for an expired plate or temporary tag, and Thursday was the busiest day.",
  );
  const f = findings(stats, meta, "7", { officer: 731, fines: 67745, tickets: 680 });
  assert.equal(f.whatFor, "41% of tickets were for an expired plate or temporary tag.");
  assert.equal(f.where, "0 W Randolph St had the most tickets: 75.");
  assert.equal(f.when, "Thursday was the busiest day, and 52% of tickets came between 6 AM and noon.");
  assert.equal(f.eachDay, "Fines ran about $218,310 a day; the most was $334,765 on Thu, Dec 3.");
});
