"use client";

/** The card's numbers for the picked spot, start time, and stay, worked out in the browser. */
import { useMemo } from "react";
import { RECENT_TICKETS } from "../constants";
import { addressEvidence, calendarDays, chance, evidence, hourCounts, quietHours, type CalendarDay } from "../lib/chance";
import type { AddressEvidence, BlockFile, BlockTicket, Chance, CitywideTable, Evidence, Meta, QuietHours } from "../types";

export type ChanceResult = {
  chance: Chance;
  evidence: Evidence;
  address: AddressEvidence | null;
  quiet: QuietHours;
  recent: BlockTicket[];
  /** Every past day behind the count, for the calendar squares. */
  calendar: CalendarDay[];
  /** Days with a ticket in each hour, for the quiet hours bars. */
  hours: { counts: number[]; n: number };
};

export function useChance(
  meta: Meta,
  block: BlockFile | null,
  addressIndex: number | null,
  day: string | null,
  start: number | null,
  stay: number,
  citywide: CitywideTable | null,
): ChanceResult | null {
  return useMemo(() => {
    if (!block || day === null || start === null) return null;
    return {
      chance: chance(meta, block, day, start, stay, citywide),
      evidence: evidence(meta, block, day, start, stay),
      address: addressIndex === null ? null : addressEvidence(block, addressIndex),
      quiet: quietHours(meta, block, day, stay),
      recent: block.tickets.toSorted((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, RECENT_TICKETS),
      calendar: calendarDays(meta, block, day, start, stay),
      hours: hourCounts(meta, block, day),
    };
  }, [meta, block, addressIndex, day, start, stay, citywide]);
}
