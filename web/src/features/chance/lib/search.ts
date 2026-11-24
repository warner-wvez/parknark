/** Finds published blocks for a typed address or a place's map point. */
import { hasSuffix, parseAddress, tidy } from "./address";
import type { BlockFile } from "../types";

/** A spot the user picked: a street address, or a place name near a block. */
export type Spot = {
  kind: "address" | "place";
  blockIndex: number;
  addressIndex: number | null;
  label: string;
};

/**
 * A typed address: its exact address when the ticket files hold it, otherwise its block.
 * Forgiving on purpose: a missing direction ("204 Ohio St") or a missing ending ("204 E Ohio")
 * matches any block that fits the rest.
 */
export function findAddress(query: string, blocks: BlockFile[]): Spot[] {
  const typed = parseAddress(query);
  if (!typed) return [];
  const hundred = Math.floor(typed.number / 100) * 100;
  const spots: Spot[] = [];
  blocks.forEach((b, blockIndex) => {
    const block = parseAddress(b.block);
    if (!block || block.number !== hundred) return;
    if (typed.direction && typed.direction !== block.direction) return;
    const sameStreet =
      block.street === typed.street ||
      (!hasSuffix(typed.street) && block.street.startsWith(`${typed.street} `));
    if (!sameStreet) return;
    const exact = [typed.number, block.direction, block.street].filter(Boolean).join(" ");
    const addressIndex = b.addresses.indexOf(exact);
    spots.push({ kind: "address", blockIndex, addressIndex: addressIndex >= 0 ? addressIndex : null, label: exact });
  });
  return spots;
}

/** Published addresses that start with what has been typed so far, for suggestions. */
export function suggestAddresses(query: string, blocks: BlockFile[], limit = 5): Spot[] {
  const typed = tidy(query);
  if (typed.length < 2) return [];
  const spots: Spot[] = [];
  blocks.forEach((b, blockIndex) => {
    b.addresses.forEach((address, addressIndex) => {
      if (address.startsWith(typed) && spots.length < limit) {
        spots.push({ kind: "address", blockIndex, addressIndex, label: address });
      }
    });
  });
  return spots;
}

const METERS_PER_DEGREE = 111_320;

export function metersBetween(a: [number, number], b: [number, number]): number {
  const dlat = a[0] - b[0];
  const dlng = (a[1] - b[1]) * Math.cos((a[0] * Math.PI) / 180);
  return METERS_PER_DEGREE * Math.sqrt(dlat * dlat + dlng * dlng);
}

/** The nearest published block to a place, if one is within reach. */
export function nearestBlock(point: [number, number], blocks: BlockFile[], maxMeters: number): number | null {
  let best: number | null = null;
  let bestMeters = Infinity;
  blocks.forEach((b, i) => {
    const meters = metersBetween(point, b.center);
    if (meters <= maxMeters && meters < bestMeters) {
      best = i;
      bestMeters = meters;
    }
  });
  return best;
}
