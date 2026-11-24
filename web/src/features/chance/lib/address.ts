/**
 * Typed addresses to the form the ticket files use ("204 East Ohio Street, Chicago" becomes
 * "204 E OHIO ST"), and to their block (house number rounded down to the hundred, plus street).
 */

const DIRECTIONS: Record<string, string> = {
  N: "N", NORTH: "N", S: "S", SOUTH: "S", E: "E", EAST: "E", W: "W", WEST: "W",
};

const SUFFIXES: Record<string, string> = {
  ST: "ST", STREET: "ST", AVE: "AVE", AV: "AVE", AVENUE: "AVE", BLVD: "BLVD", BOULEVARD: "BLVD",
  DR: "DR", DRIVE: "DR", PL: "PL", PLACE: "PL", RD: "RD", ROAD: "RD", CT: "CT", COURT: "CT",
  PKWY: "PKWY", PARKWAY: "PKWY", TER: "TER", TERRACE: "TER", LN: "LN", LANE: "LN", HWY: "HWY",
  HIGHWAY: "HWY", SQ: "SQ", SQUARE: "SQ", PLZ: "PLZ", PLAZA: "PLZ", CIR: "CIR", CIRCLE: "CIR",
  EXPY: "EXPY", EXPRESSWAY: "EXPY",
};

const SUFFIX_FORMS = new Set(Object.values(SUFFIXES));

/** True when the street ends in ST, AVE, BLVD, and so on ("OHIO ST" does; "OHIO" does not). */
export function hasSuffix(street: string): boolean {
  return SUFFIX_FORMS.has(street.split(" ").at(-1) ?? "");
}

export function tidy(text: string): string {
  return text.toUpperCase().replace(/[.#]/g, " ").split(/\s+/).filter(Boolean).join(" ");
}

export type Address = { number: number; direction: string | null; street: string };

/** The address as the ticket files write it, or null when it has no house number. */
export function parseAddress(text: string): Address | null {
  const words = tidy(text.split(",")[0]).split(" ");
  if (words.length < 2 || !/^\d+$/.test(words[0])) return null;
  const number = Number(words[0]);
  let rest = words.slice(1);
  let direction: string | null = null;
  if (rest.length > 1 && DIRECTIONS[rest[0]]) {
    direction = DIRECTIONS[rest[0]];
    rest = rest.slice(1);
  }
  const last = rest.length - 1;
  if (last > 0 && SUFFIXES[rest[last]]) rest = [...rest.slice(0, last), SUFFIXES[rest[last]]];
  return { number, direction, street: rest.join(" ") };
}

export function addressText(a: Address): string {
  return [a.number, a.direction, a.street].filter(Boolean).join(" ");
}

export function blockText(a: Address): string {
  return [Math.floor(a.number / 100) * 100, a.direction, a.street].filter(Boolean).join(" ");
}

export function blockSlug(block: string): string {
  return block.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
