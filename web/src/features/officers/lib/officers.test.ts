/**
 * The officer files must add up to the same totals as the rest of the site: every range's officer
 * tickets plus the tickets with no readable officer equal the city's totals in meta.json and the
 * Data page's sums from stats.json, and officer-checks.json (Python's own sums) matches what is
 * added up here from park/officers.json and the officer files.
 *
 * Run: node --test src/features/officers/lib/officers.test.ts   (from web/, after `parknark all`)
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import type { Meta, StatsFile } from "../../shared/types/published.ts";
import { officerRank } from "./board.ts";
import { shiftFileName, type OfficerCheck, type OfficerFile, type OfficersFile, type RangeSums, type ShiftFile } from "../types.ts";

const OUT = new URL("../../../../../out/", import.meta.url);
const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(name, OUT), "utf8")) as T;
const cents = (n: number) => Math.round(n * 100);
const sumsIn = (row: OfficersFile["officers"][number], i: number) => row[i + 1] as RangeSums;

const meta = read<Meta>("meta.json");
const stats = read<StatsFile>("stats.json");
const board = read<OfficersFile>("park/officers.json");
const checks = read<OfficerCheck[]>("officer-checks.json");

test("each range's officers plus the unreadable row equal the city and the Data page", () => {
  assert.equal(board.first, meta.history.first);
  assert.equal(board.last, meta.history.last);
  board.order.forEach((range, i) => {
    const days = stats.days.filter((d) => d.day >= board.ranges[range]!);
    const tickets = days.reduce((n, d) => n + d.tickets + d.unread[0], 0);
    const fines = days.reduce((n, d) => n + cents(d.fines) + cents(d.unread[1]), 0);
    const officerTickets = board.officers.reduce((n, row) => n + sumsIn(row, i)[1], 0);
    const officerFines = board.officers.reduce((n, row) => n + cents(sumsIn(row, i)[0]), 0);
    const [unreadFines, unreadTickets] = board.unreadable[i];
    assert.equal(officerTickets + unreadTickets, tickets, `range ${range}: tickets`);
    assert.equal(officerFines + cents(unreadFines), fines, `range ${range}: fines`);
    const window = meta.city.windows.find((w) => String(w.days) === range);
    const city = range === "all" ? meta.city : window!;
    assert.equal(tickets, city.tickets, `range ${range}: meta.json tickets`);
    assert.equal(fines, cents(city.fines), `range ${range}: meta.json fines`);
  });
});

test("officer-checks.json matches the leaderboard", () => {
  assert.deepEqual(checks.map((c) => c.range), board.order);
  checks.forEach((check, i) => {
    const rows = board.officers.map((row) => sumsIn(row, i));
    assert.equal(check.first, board.ranges[check.range]);
    assert.equal(check.officer_tickets, rows.reduce((n, r) => n + r[1], 0));
    assert.equal(cents(check.officer_fines), rows.reduce((n, r) => n + cents(r[0]), 0));
    assert.equal(check.shifts, rows.reduce((n, r) => n + r[2], 0));
    assert.deepEqual([check.unreadable_fines, check.unreadable_tickets], board.unreadable[i]);
    assert.equal(check.officers, rows.filter((r) => r[1] > 0).length);
    const top = [...board.officers].sort((a, b) => sumsIn(b, i)[0] - sumsIn(a, i)[0] || a[0] - b[0])[0];
    assert.deepEqual(check.top, [top[0], ...sumsIn(top, i)]);
    // The card's rank line: the top officer is 1st of every officer with a ticket in the range.
    assert.deepEqual(officerRank(board, top[0], check.range, "fines"), { rank: 1, of: check.officers });
  });
});

test("every officer file matches its leaderboard row, and the top officer's shifts add up", () => {
  const files = readdirSync(new URL("park/officers/", OUT)).filter((n) => n.endsWith(".json"));
  assert.equal(files.length, board.officers.length);
  for (const [officer, ...sums] of board.officers) {
    const file = read<OfficerFile>(`park/officers/${officer}.json`);
    assert.deepEqual(file.ranges, board.order);
    assert.deepEqual(file.totals.map((t) => t.slice(0, 3)), sums, `officer ${officer}`);
    const all = file.totals.at(-1)!;
    assert.equal(file.points.length, all[1] - all[3], `officer ${officer}: one point per ticket with a map point`);
    assert.equal(file.shifts.length, all[2], `officer ${officer}: shifts`);
  }
  const top = checks.at(-1)!.top[0];
  const file = read<OfficerFile>(`park/officers/${top}.json`);
  for (const row of file.shifts) {
    const shift = read<ShiftFile>(`park/officers/${shiftFileName(top, row)}.json`);
    assert.equal(shift.tickets.length, row[3]);
    assert.equal(shift.tickets.reduce((n, t) => n + cents(t[3]), 0), cents(row[4]));
    assert.equal(shift.tickets[0][0], row[1]);
    assert.equal(shift.tickets.at(-1)![0], row[2]);
    assert.ok(shift.tickets.every((t, k) => k === 0 || t[0] >= shift.tickets[k - 1][0]), "tickets in time order");
  }
});
