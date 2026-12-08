/**
 * The leaderboard's order (Warner's picks, 2026-12-06): officers ranked by fines or tickets, the
 * unknown-officer row in its place by the same ranking without a rank, and each officer's arrow
 * as places moved since the same length of time just before.
 *
 * Run: node --test src/features/officers/lib/board.test.ts   (from web/)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { OfficersFile } from "../types.ts";
import { ordinal } from "../../shared/lib/format.ts";
import { boardRows, officerRank, withUnreadInPlace } from "./board.ts";

// Three officers in the last 7 days; the week before, 103 led and 101 was third; 104 is new.
const file: OfficersFile = {
  first: "2026-11-01",
  last: "2026-11-28",
  ranges: { "7": "2026-11-22", all: "2026-11-01" },
  order: ["7", "all"],
  officers: [
    [101, [900, 10, 2], [1500, 20, 4]],
    [103, [500, 30, 2], [2500, 40, 5]],
    [104, [700, 5, 1], [700, 5, 1]],
    [105, [0, 0, 0], [100, 2, 1]],
  ],
  unreadable: [
    [600, 20],
    [800, 25],
  ],
  previous: {
    "7": {
      first: "2026-11-15",
      last: "2026-11-21",
      officers: [
        [103, 1000, 12],
        [105, 400, 9],
        [101, 300, 3],
      ],
    },
  },
};

test("officers rank by fines or by tickets; officers with no ticket in the range are left out", () => {
  assert.deepEqual(boardRows(file, "7", "fines").officers.map((r) => r.officer), [101, 104, 103]);
  assert.deepEqual(boardRows(file, "7", "tickets").officers.map((r) => r.officer), [103, 101, 104]);
  assert.deepEqual(boardRows(file, "all", "fines").officers.map((r) => r.officer), [103, 101, 104, 105]);
});

test("the unknown-officer row sits in its place by the same ranking, unranked", () => {
  const byFines = boardRows(file, "7", "fines");
  const placed = withUnreadInPlace(byFines.officers, byFines.unread, "fines");
  assert.deepEqual(placed.map((r) => r.officer), [101, 104, null, 103]);
  assert.equal(placed[2].ranked, false);
  assert.deepEqual([placed[2].fines, placed[2].tickets], [600, 20]);
  const byTickets = boardRows(file, "7", "tickets");
  assert.deepEqual(withUnreadInPlace(byTickets.officers, byTickets.unread, "tickets").map((r) => r.officer), [103, null, 101, 104]);
});

test("the arrow counts places moved among officers; a new officer has none", () => {
  const rows = boardRows(file, "7", "fines").officers;
  const delta = Object.fromEntries(rows.map((r) => [r.officer, r.delta]));
  // Before, by fines: 103 first, 105 second, 101 third. Now: 101 first (+2), 104 new, 103 third (-2).
  assert.deepEqual(delta, { 101: 2, 104: undefined, 103: -2 });
  // "Since Aug 8" has no stretch before it: no arrows.
  assert.ok(boardRows(file, "all", "fines").officers.every((r) => r.delta === undefined));
});

test("the card's rank is the officer's place on the same board, out of the officers ranked", () => {
  assert.deepEqual(officerRank(file, 104, "7", "fines"), { rank: 2, of: 3 });
  assert.deepEqual(officerRank(file, 104, "7", "tickets"), { rank: 3, of: 3 });
  // The unknown-officer row sits above 103 by fines but has no rank, so 103 is still 3rd.
  assert.deepEqual(officerRank(file, 103, "7", "fines"), { rank: 3, of: 3 });
  // No ticket in the range: not on the board, no rank.
  assert.equal(officerRank(file, 105, "7", "fines"), null);
  assert.deepEqual(officerRank(file, 105, "all", "fines"), { rank: 4, of: 4 });
});

test("places read as 1st, 2nd, 3rd, and the teens as th", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111, 112, 193, 1001].map(ordinal), [
    "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "101st", "111th", "112th", "193rd", "1,001st",
  ]);
});
