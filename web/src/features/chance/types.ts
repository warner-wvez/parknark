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
  blocks: string[];
  city: CityTotals;
};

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
