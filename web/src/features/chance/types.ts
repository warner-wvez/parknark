/** The files the Python pipeline publishes to out/. */

export type Meta = {
  history: { first: string; last: string };
  holidays: string[];
  sweeping_months: number[];
  sweeping_types: string[];
  m: number;
  distance_m: number;
  min_block_tickets: number;
  step_minutes: number;
  min_minutes: number;
  quick_minutes: number[];
  types: string[];
  /** The block the home screen opens on. */
  example: string;
  /** Blocks Python publishes check cards for, to compare the app's math against. */
  parity_blocks: string[];
  cells: { size_m: number; reference_lat: number };
  /** How many nearby blocks the card lists. */
  nearby_ranked: number;
  /** A nearby block within this many points of the user's block counts as about the same. */
  same_points: number;
  quiet: { grid_minutes: number; first_start: number; last_start: number; min_starts: number; busiest_minutes: number };
  city: CityTotals;
};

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

/** Tickets and fines written across the city over the last `days` days in the files. */
export type CityWindow = { days: number; first: string; last: string; tickets: number; fines: number };

/** Every ticket in the files, the last 1, 3, and 7 days, and the usual tickets per hour of day. */
export type CityTotals = {
  tickets: number;
  windows: CityWindow[];
  hourly: Record<DayGroup, { in_season: number[]; out_of_season: number[] }>;
};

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

export type DayGroup = "weekday" | "saturday" | "sunday";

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
