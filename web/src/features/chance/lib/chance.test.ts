/**
 * The browser's math must give the same answers as the Python pipeline. out/checks.json holds
 * cards Python worked out for a handful of blocks across the city (busy, quiet, little history,
 * no busy block nearby). Each block is put together here from the published squares, as the app
 * does, so the squares and the citywide tables are checked too.
 *
 * Run: node --test src/features/chance/lib/chance.test.ts   (from web/, after `parknark all`)
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { addressEvidence, calendarDays, chance, dayGroup, dayNumber, evidence, hourCounts, isoOf, nearbyBlocks, quietHours } from "./chance.ts";
import { assembleBlock, cellsAround } from "./cells.ts";
import type { BlockFile, CellFile, CitywideTable, Meta, StreetIndex } from "../types.ts";

const OUT = new URL("../../../../../out/", import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(name, OUT), "utf8"));

const meta: Meta = read("meta.json");
const streets: StreetIndex = read("park/streets.json");
const readCell = (name: string): CellFile | null => {
  try {
    return read(`park/cells/${name}.json`);
  } catch {
    return null;
  }
};
const centerOf = (name: string): [number, number] => {
  const [hundred, ...street] = name.split(" ");
  return streets[street.join(" ")][hundred];
};
const squares = (name: string, reach: number) =>
  cellsAround(centerOf(name), meta, reach).map(readCell).filter((c): c is CellFile => c !== null);
const blocks = new Map<string, BlockFile>(
  meta.parity_blocks.map((name) => [name, assembleBlock(name, centerOf(name), squares(name, 1), meta)]),
);
const wideSquares = new Map(meta.parity_blocks.map((name) => [name, squares(name, 2)]));
const citywide = (iso: string): CitywideTable => {
  const season = meta.sweeping_months.includes(Number(iso.slice(5, 7))) ? "in" : "out";
  return read(`park/citywide/${dayGroup(iso)}-${season}.json`);
};

type Card = {
  block: string; day: string; start: number; stay: number; group: string; holiday: boolean;
  k: number; n: number; nearby_rate: number | null; nearby_blocks: number; estimate: number | null;
  block_tickets: number; little_history: boolean; last_week: boolean | null;
  same_weekday_k: number; same_weekday_n: number; rules: [string, number][];
  quiet_start: number | null; quiet_end: number | null; quiet_n: number; quiet_reason: string | null;
  busiest_start: number | null; busiest_k: number; busiest_n: number;
  nearby: [string, number, number][];
};
const cards: Card[] = read("checks.json");

test("there are check cards to match", () => {
  assert.ok(cards.length > 0);
});

for (const card of cards) {
  const label = `${card.block}, ${card.day}, start ${card.start}, stay ${card.stay}`;
  test(`same chance and evidence as Python: ${label}`, () => {
    const block = blocks.get(card.block)!;
    const c = chance(meta, block, card.day, card.start, card.stay, citywide(card.day));
    assert.equal(c.group, card.group);
    assert.equal(c.holiday, card.holiday);
    assert.equal(c.k, card.k);
    assert.equal(c.n, card.n);
    assert.equal(c.blockTickets, card.block_tickets);
    assert.equal(c.littleHistory, card.little_history);
    if (!card.holiday) {
      assert.equal(c.nearbyBlocks, card.nearby_blocks);
      assert.ok(Math.abs(c.nearbyRate! - card.nearby_rate!) < 1e-12);
      assert.ok(Math.abs(c.estimate! - card.estimate!) < 1e-12);
    }
    const e = evidence(meta, block, card.day, card.start, card.stay);
    assert.equal(e.lastWeek, card.last_week);
    assert.equal(e.sameWeekdayK, card.same_weekday_k);
    assert.equal(e.sameWeekdayN, card.same_weekday_n);
    assert.deepEqual(e.rules, card.rules);
    const q = quietHours(meta, block, card.day, card.stay);
    assert.deepEqual(
      [q.start, q.end, q.n, q.reason, q.busiestStart, q.busiestK, q.busiestN],
      [card.quiet_start, card.quiet_end, card.quiet_n, card.quiet_reason, card.busiest_start, card.busiest_k, card.busiest_n],
    );
    const near = nearbyBlocks(meta, block, wideSquares.get(card.block)!, card.day, card.start, card.stay, citywide(card.day));
    const top = near.slice(0, meta.nearby_ranked);
    assert.deepEqual(top.map((r) => r.block), card.nearby.map((r) => r[0]));
    top.forEach((r, i) => {
      assert.ok(Math.abs(r.estimate! - card.nearby[i][1]) < 1e-12);
      assert.ok(Math.abs(r.meters - card.nearby[i][2]) < 0.5);
    });
  });
}

type Spot = { address: string; tickets: number; days: number; last_day: string | null; last_minute: number | null };
const spots: Spot[] = read("address-checks.json");

for (const card of cards.filter((c) => !c.holiday)) {
  test(`the calendar squares add up to the count: ${card.block}, ${card.day}, start ${card.start}, stay ${card.stay}`, () => {
    const days = calendarDays(meta, blocks.get(card.block)!, card.day, card.start, card.stay);
    assert.equal(days.filter((d) => d.state === "hit").length, card.k);
    assert.equal(days.filter((d) => d.state !== "holiday").length, card.n);
    assert.ok(days.every((d) => dayGroup(d.day) === card.group));
    assert.deepEqual(days.map((d) => d.day), days.map((d) => d.day).toSorted());
  });
}

test("the hour bars never count more days than there are", () => {
  for (const card of cards.filter((c) => !c.holiday)) {
    const { counts, n } = hourCounts(meta, blocks.get(card.block)!, card.day);
    assert.equal(counts.length, 24);
    assert.ok(counts.every((k) => k >= 0 && k <= n));
    if (card.quiet_start !== null && card.quiet_end !== null && card.stay === 60) {
      for (let h = Math.ceil(card.quiet_start / 60); h + 1 <= Math.floor(card.quiet_end / 60); h++) assert.equal(counts[h], 0);
    }
  }
});

test("same exact-address evidence as Python", () => {
  const first = dayNumber(meta.history.first);
  for (const spot of spots) {
    const block = [...blocks.values()].find((b) => b.addresses.includes(spot.address))!;
    const found = addressEvidence(block, block.addresses.indexOf(spot.address));
    assert.equal(found.tickets, spot.tickets, spot.address);
    assert.equal(found.days, spot.days, spot.address);
    const lastIso = found.lastDay === null ? null : isoOf(first + found.lastDay);
    assert.equal(lastIso, spot.last_day, spot.address);
    assert.equal(found.lastMinute, spot.last_minute, spot.address);
  }
});

// Worked by hand. History Mon Aug 10 to Sun Aug 16: 5 weekdays. The block has tickets in the
// 10:00 to 11:00 window on Aug 10 and Aug 12 (k = 2 of 5). Its one neighbor has a single ticket,
// under the 10-ticket minimum, so no nearby block qualifies. Python would fall back to a citywide
// rate this file does not have, so the browser shows no estimate instead of a made-up one.
test("with no nearby block that qualifies, the count stands and there is no estimate", () => {
  const small: Meta = {
    ...meta,
    history: { first: "2026-08-10", last: "2026-08-16" },
    min_block_tickets: 10,
  };
  const block: BlockFile = {
    block: "200 E OHIO ST",
    center: [41.8925, -87.6232],
    addresses: ["204 E OHIO ST"],
    tickets: [
      [0, 615, 0, 0, 41.8925, -87.6232],
      [2, 615, 0, 0, 41.8925, -87.6232],
    ],
    neighbors: [{ block: "200 E GRAND AVE", center: [41.8925, -87.6220], meters: 100, tickets: [[1, 620, 0]] }],
  };
  const c = chance(small, block, "2026-08-17", 600, 60);
  assert.equal(c.k, 2);
  assert.equal(c.n, 5);
  assert.equal(c.nearbyBlocks, 0);
  assert.equal(c.nearbyRate, null);
  assert.equal(c.estimate, null);
  assert.equal(c.littleHistory, true);
});
