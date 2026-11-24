/** The files the Python pipeline publishes to out/, as the map page reads them. */
import type { DayGroup } from "@/features/shared/types/published";

export type { CityTotals, CityWindow, DayGroup, Meta } from "@/features/shared/types/published";

/** One square of the city: every block whose center falls in it. */
export type CellFile = { blocks: Record<string, CellBlock> };

export type CellBlock = {
  center: [number, number];
  /** [address, lat, lng]: the average map point of the address's tickets, or nulls. */
  addresses: [string, number | null, number | null][];
  /** [day offset from history.first, minute after midnight, type index, address index] */
  tickets: [number, number, number, number][];
};

/** Street name -> hundred -> block center, for the search. */
export type StreetIndex = Record<string, Record<string, [number, number]>>;

/** hits[i][j]: busy (block, day) pairs with a ticket from start i * step for (j + 1) * step minutes. */
export type CitywideTable = { blocks: number; hits: number[][] };

/** [day offset from history.first, minute after midnight, type index, address index, lat, lng] */
export type BlockTicket = [number, number, number, number, number | null, number | null];

/** [day offset from history.first, minute after midnight, type index] */
export type NeighborTicket = [number, number, number];

export type Neighbor = {
  block: string;
  center: [number, number];
  meters: number;
  tickets: NeighborTicket[];
};

export type BlockFile = {
  block: string;
  center: [number, number];
  addresses: string[];
  tickets: BlockTicket[];
  neighbors: Neighbor[];
};


export type Chance = {
  group: DayGroup;
  holiday: boolean;
  k: number;
  n: number;
  nearbyRate: number | null;
  nearbyBlocks: number;
  estimate: number | null;
  blockTickets: number;
  littleHistory: boolean;
};

export type Evidence = {
  lastWeek: boolean | null;
  sameWeekdayK: number;
  sameWeekdayN: number;
  rules: [string, number][];
};

export type AddressEvidence = {
  tickets: number;
  days: number;
  lastDay: number | null;
  lastMinute: number | null;
};

/**
 * The quiet stretch: no ticket on any of `n` past days like the user's from `start` to `end`
 * (minutes; past 1440 runs into the next morning). `reason` says why there is none. The busiest
 * stretch is the 1-hour window with a ticket on the most days.
 */
export type QuietHours = {
  start: number | null;
  end: number | null;
  n: number;
  reason: "little history" | "none" | "holiday" | null;
  busiestStart: number | null;
  busiestK: number;
  busiestN: number;
};

/** A block within the nearby distance and its own stated estimate. */
export type NearbyBlock = { block: string; center: [number, number]; estimate: number | null; meters: number };
