/**
 * The city in squares. A spot needs the 3 x 3 squares around its block: they hold the block and
 * every block within the nearby distance (the squares are at least that wide). The square math
 * matches parknark/export.py `cell_of`, down to the order of the float operations.
 */
import type { BlockFile, BlockTicket, CellBlock, CellFile, Meta, Neighbor, StreetIndex } from "../types";

const METERS_PER_DEGREE = 111_320;

/** Flat-earth meters between two map points, fine at city scale (the Python side uses the same). */
export function metersBetween(a: [number, number], b: [number, number]): number {
  const dlat = a[0] - b[0];
  const dlng = (a[1] - b[1]) * Math.cos((a[0] * Math.PI) / 180);
  return METERS_PER_DEGREE * Math.sqrt(dlat * dlat + dlng * dlng);
}

export function cellOf(point: [number, number], meta: Meta): [number, number] {
  const east = METERS_PER_DEGREE * Math.cos(meta.cells.reference_lat * (Math.PI / 180));
  return [
    Math.floor((point[0] * METERS_PER_DEGREE) / meta.cells.size_m),
    Math.floor((point[1] * east) / meta.cells.size_m),
  ];
}

/**
 * File names of the squares around a point: 3 x 3 (reach 1) holds a block and its neighbors;
 * 5 x 5 (reach 2) also holds the neighbors' own neighbors, for ranking the blocks nearby.
 */
export function cellsAround(point: [number, number], meta: Meta, reach = 1): string[] {
  const [row, col] = cellOf(point, meta);
  const names: string[] = [];
  for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach; dc <= reach; dc++) names.push(`${row + dr}_${col + dc}`);
  return names;
}

/** Every block within `maxMeters` of a point, with its center and distance. */
export function blocksWithin(point: [number, number], cells: CellFile[], maxMeters: number): { block: string; center: [number, number]; meters: number }[] {
  return blocksIn(cells)
    .map(([block, data]) => ({ block, center: data.center, meters: metersBetween(point, data.center) }))
    .filter((b) => b.meters <= maxMeters);
}

function blocksIn(cells: CellFile[]): [string, CellBlock][] {
  return cells.flatMap((cell) => Object.entries(cell.blocks));
}

/**
 * A block with its own tickets and its possible neighbors, from the squares around it: the
 * shape the chance math reads. A block with no tickets yet gets an empty history at `center`.
 */
export function assembleBlock(name: string, center: [number, number], cells: CellFile[], meta: Meta): BlockFile {
  const all = blocksIn(cells);
  const own = all.find(([block]) => block === name)?.[1];
  const at = own?.center ?? center;
  const tickets: BlockTicket[] = (own?.tickets ?? []).map(([d, m, t, a]) => [d, m, t, a, own!.addresses[a][1], own!.addresses[a][2]]);
  const neighbors: Neighbor[] = [];
  for (const [block, other] of all) {
    if (block === name || other.tickets.length < meta.min_block_tickets) continue;
    const meters = metersBetween(at, other.center);
    if (meters <= meta.distance_m) {
      neighbors.push({ block, center: other.center, meters, tickets: other.tickets.map(([d, m, t]) => [d, m, t]) });
    }
  }
  neighbors.sort((a, b) => a.meters - b.meters || a.block.localeCompare(b.block));
  return { block: name, center: at, addresses: (own?.addresses ?? []).map(([a]) => a), tickets, neighbors };
}

/** The block nearest a map point within `maxMeters`, from the squares around the point. */
export function nearestBlock(point: [number, number], cells: CellFile[], maxMeters: number): { block: string; center: [number, number] } | null {
  let best: { block: string; center: [number, number] } | null = null;
  let bestMeters = Infinity;
  for (const [block, data] of blocksIn(cells)) {
    const meters = metersBetween(point, data.center);
    if (meters <= maxMeters && meters < bestMeters) {
      best = { block, center: data.center };
      bestMeters = meters;
    }
  }
  return best;
}

/**
 * Where a block sits. From the street index when the block has tickets; otherwise placed
 * between the nearest hundreds on the same street that do, so a block with no tickets yet still
 * gets the blocks around it.
 */
export function blockCenter(street: string, hundred: number, streets: StreetIndex): [number, number] | null {
  const known = streets[street];
  if (!known) return null;
  if (known[String(hundred)]) return known[String(hundred)];
  const numbers = Object.keys(known).map(Number).sort((a, b) => a - b);
  const below = numbers.filter((n) => n < hundred).at(-1);
  const above = numbers.find((n) => n > hundred);
  if (below === undefined || above === undefined) return null;
  const share = (hundred - below) / (above - below);
  const [a, b] = [known[String(below)], known[String(above)]];
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
}
