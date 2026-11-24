/** Finds blocks for a typed address, from the street index every block is listed in. */
import { hasSuffix, parseAddress, tidy } from "./address";
import { blockCenter } from "./cells";
import type { StreetIndex } from "../types";

/** A spot the user picked: a street address, or a place name near a block. */
export type Spot = {
  kind: "address" | "place";
  block: string;
  center: [number, number];
  label: string;
};

/** Streets that fit what was typed: the direction and the ending may be left off. */
function matchingStreets(direction: string | null, street: string, streets: StreetIndex): string[] {
  return Object.keys(streets).filter((key) => {
    const parsed = parseAddress(`0 ${key}`);
    if (!parsed) return false;
    if (direction && parsed.direction !== direction) return false;
    return parsed.street === street || (!hasSuffix(street) && parsed.street.startsWith(`${street} `));
  });
}

/**
 * A typed address, on every street that fits it. Forgiving on purpose: a missing direction
 * ("204 Ohio St") or a missing ending ("204 E Ohio") matches any street that fits the rest.
 */
export function findAddress(query: string, streets: StreetIndex): Spot[] {
  const typed = parseAddress(query);
  if (!typed) return [];
  const hundred = Math.floor(typed.number / 100) * 100;
  return matchingStreets(typed.direction, typed.street, streets).flatMap((key) => {
    const center = blockCenter(key, hundred, streets);
    return center ? [{ kind: "address" as const, block: `${hundred} ${key}`, center, label: `${typed.number} ${key}` }] : [];
  });
}

/** Addresses to offer while the street is still being typed ("204 E Oh" offers 204 E Ohio St). */
export function suggestAddresses(query: string, streets: StreetIndex, limit = 5): Spot[] {
  const match = tidy(query).match(/^(\d+) (.{2,})$/);
  if (!match) return [];
  const number = Number(match[1]);
  const hundred = Math.floor(number / 100) * 100;
  const typed = match[2];
  const spots: Spot[] = [];
  for (const key of Object.keys(streets)) {
    if (spots.length >= limit) break;
    const name = key.replace(/^[NSEW] /, "");
    if (!key.startsWith(typed) && !name.startsWith(typed)) continue;
    const center = blockCenter(key, hundred, streets);
    if (center) spots.push({ kind: "address", block: `${hundred} ${key}`, center, label: `${number} ${key}` });
  }
  return spots;
}
