/** The pipeline's published files that more than one feature reads: out/meta.json and out/stats.json. */

export type DayGroup = "weekday" | "saturday" | "sunday";

/** Tickets and fines written across the city over the last `days` days in the files. */
export type CityWindow = { days: number; first: string; last: string; tickets: number; fines: number };

/** Every ticket and fine in the files, the last 7 and 30 days, and the usual tickets per hour of day. */
export type CityTotals = {
  tickets: number;
  fines: number;
  windows: CityWindow[];
  hourly: Record<DayGroup, { in_season: number[]; out_of_season: number[] }>;
};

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

/** One day for the Data page: its tickets and fines, split by ticket type and by hour. */
export type StatsDay = {
  day: string;
  tickets: number;
  fines: number;
  types: [type: number, tickets: number, fines: number][];
  hours: number[];
};

/** The Data page's ranges: the last 7 or 30 days in the files, or all of them. */
export type RangeKey = "7" | "30" | "all";

export type StatsFile = {
  days: StatsDay[];
  /** The busiest blocks in each range: [block, tickets, fines, lat, lng]. */
  blocks: Partial<Record<RangeKey, [string, number, number, number, number][]>>;
};
