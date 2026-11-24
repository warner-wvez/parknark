/** Words and numbers for the line about the whole city. */
import { dayGroup } from "./chance";
import type { CityWindow, Meta } from "../types";

/** "in the last 7 days". The days end on the newest day in the files, which the page dates. */
export function windowLabel(window: CityWindow): string {
  return `in the last ${window.days} days`;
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
