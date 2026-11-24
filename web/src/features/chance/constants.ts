/** Map limits and starting view. The map stays inside Illinois. */

// [west, south, east, north]: Illinois's own outer corners. A rectangle still shows slivers of the
// states next door at its edges; the map carries Illinois tickets only.
export const ILLINOIS_BBOX: [number, number, number, number] = [-91.52, 36.97, -87.02, 42.51];

// [lat, lng], the Loop.
export const CHICAGO_CENTER: [number, number] = [41.8819, -87.6278];

export const MAP_STYLE = (key: string) => `https://api.maptiler.com/maps/streets-v2/style.json?key=${key}`;

// How many recent tickets at the spot the card lists and the map shows.
export const RECENT_TICKETS = 5;
