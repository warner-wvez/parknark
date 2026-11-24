/** Words and numbers for the line about the whole city. */
import { dayGroup, dayNumber } from "./chance";
import { monthDay, weekdayName } from "./format";
import type { CityWindow, Meta } from "../types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Nov 16 to 22", or "Oct 30 to Nov 5" across a month. */
export function rangeText(first: string, last: string): string {
  const [, m1] = first.split("-").map(Number);
  const [, m2, d2] = last.split("-").map(Number);
  return m1 === m2 ? `${monthDay(first)} to ${d2}` : `${monthDay(first)} to ${MONTHS[m2 - 1]} ${d2}`;
}

/**
 * When a window's tickets were written. "yesterday" and "in the last 3 days" only when the newest
 * day in the files really is yesterday in Chicago; otherwise the dates, so a late file never reads
 * as fresh.
 */
export function windowLabel(window: CityWindow, today: string | null): string {
  const fresh = today !== null && dayNumber(window.last) === dayNumber(today) - 1;
  if (fresh) return window.days === 1 ? "yesterday" : `in the last ${window.days} days`;
  if (window.days === 1) return `on ${weekdayName(window.last)}, ${monthDay(window.last)}`;
  return `from ${rangeText(window.first, window.last)}`;
}

export function dollarsText(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function countText(count: number): string {
  return count.toLocaleString("en-US");
}

/** "about 960", "about 45", or null when officers usually write fewer than one an hour. */
export function aboutText(rate: number): string | null {
  if (rate < 1) return null;
  const rounded = rate >= 100 ? Math.round(rate / 10) * 10 : Math.round(rate);
  return `about ${countText(rounded)}`;
}

/**
 * Tickets officers usually write citywide in this hour, from past days like today: same day
 * group, holidays left out, street cleaning left out outside its season. Null on a holiday.
 */
export function usualPerHour(meta: Meta, today: string, minute: number): number | null {
  if (meta.holidays.includes(today)) return null;
  const month = Number(today.split("-")[1]);
  const season = meta.sweeping_months.includes(month) ? "in_season" : "out_of_season";
  return meta.city.hourly[dayGroup(today)][season][Math.floor(minute / 60)];
}
