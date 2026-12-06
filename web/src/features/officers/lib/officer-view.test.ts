/**
 * The officer card's numbers: every officer's shifts and map points in each range must agree with
 * the totals Python wrote (shifts by the day they started, map points plus tickets with no point
 * equal the tickets), and the "usually starts around" line takes the middle shift.
 *
 * Run: node --test src/features/officers/lib/officer-view.test.ts   (from web/, after `parknark all`)
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { OfficerFile, OfficersFile, ShiftRow } from "../types.ts";
import { officerTotals, pointsFrom, rangeFirst, shiftId, shiftsFrom, usualHours } from "./officer-view.ts";

const OUT = new URL("../../../../../out/park/", import.meta.url);
const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(name, OUT), "utf8")) as T;
const board = read<OfficersFile>("officers.json");

test("every officer's shifts and map points agree with their totals in every range", () => {
  for (const [officer] of board.officers) {
    const file = read<OfficerFile>(`officers/${officer}.json`);
    for (const range of file.ranges) {
      const totals = officerTotals(file, range);
      const first = rangeFirst(board, range);
      assert.equal(shiftsFrom(file, first).length, totals.shifts, `officer ${officer}, ${range}: shifts`);
      assert.equal(pointsFrom(file, board.first, first).length + totals.noPoint, totals.tickets, `officer ${officer}, ${range}: points`);
    }
  }
});

test("the usual hours are the middle shift's, to the half hour, and a night shift ends past midnight", () => {
  const shifts: ShiftRow[] = [
    ["2026-11-01", 1085, 1430, 90, 7000],
    ["2026-11-02", 1070, 1500, 100, 8000],
    ["2026-11-03", 905, 1380, 80, 6000],
  ];
  assert.deepEqual(usualHours(shifts), { start: 1080, end: 1440 });
  assert.equal(usualHours([]), null);
});

test("a shift's id is its start day and time, as its file is named", () => {
  assert.equal(shiftId(["2026-12-04", 1021, 1400, 120, 9000]), "2026-12-04-1701");
  assert.equal(shiftId(["2026-08-08", 598, 1084, 164, 13190]), "2026-08-08-0958");
});
