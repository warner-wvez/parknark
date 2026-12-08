/** Words and numbers as the app shows them: plain enough for a 5th grader. Used by every feature. */
import { PLAIN_TICKET_NAMES } from "./ticket-names.ts";
import type { DayGroup } from "../types/published.ts";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function weekdayName(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function dayText(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${weekdayName(iso)}, ${MONTHS[m - 1]}\u00a0${d}`;
}

/** "Sat, Nov 21": a day in a chart's reading, where space is short. */
export function shortDayText(iso: string): string {
  return `${weekdayName(iso).slice(0, 3)}, ${monthDay(iso)}`;
}

/** "Aug 8", with a no-break space, so a line never ends on "Aug" with the "8" on the next. */
export function monthDay(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]}\u00a0${d}`;
}

export function clockText(minute: number): string {
  const m = ((minute % 1440) + 1440) % 1440;
  const hours = Math.floor(m / 60);
  const mins = m % 60;
  const suffix = hours < 12 ? "AM" : "PM";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function stayText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const parts = [];
  if (hours) parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`);
  if (mins) parts.push(`${mins} minutes`);
  return parts.join(" ");
}

/** One day of the group: "weekday", "Saturday", "Sunday". */
export function groupDayWord(group: DayGroup): string {
  return { weekday: "weekday", saturday: "Saturday", sunday: "Sunday" }[group];
}

export function groupWord(group: DayGroup): string {
  return { weekday: "weekdays", saturday: "Saturdays", sunday: "Sundays" }[group];
}

/** A rounded percent. Under 1 shows as "under 1%" so a small chance never reads as zero. */
export function percentText(share: number): string {
  const percent = share * 100;
  if (percent > 0 && percent < 1) return "under 1%";
  return `${Math.round(percent)}%`;
}

/** "in 100" wording for a rate, one decimal under 10. */
export function inHundred(share: number): string {
  const value = share * 100;
  return value < 10 ? value.toFixed(1).replace(/\.0$/, "") : String(Math.round(value));
}

/** A ticket type in plain words ("Meter ran out (downtown)"), or the city's words if unlisted. */
export function ticketName(cityName: string): string {
  return PLAIN_TICKET_NAMES[cityName] ?? sentenceCase(cityName);
}

/** "EXPIRED METER CENTRAL BUSINESS DISTRICT" reads as "Expired meter central business district". */
export function sentenceCase(text: string): string {
  const lower = text.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function addressLabel(text: string): string {
  return text
    .toLowerCase()
    .split(" ")
    .map((w) => (/^[nsew]$/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

export function dollarsText(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function countText(count: number): string {
  return count.toLocaleString("en-US");
}

/** A place in a ranking: "1st", "2nd", "3rd", "11th", "22nd", "193rd". */
export function ordinal(place: number): string {
  const lastTwo = place % 100;
  const last = place % 10;
  const end = lastTwo >= 11 && lastTwo <= 13 ? "th" : last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th";
  return `${countText(place)}${end}`;
}

/** A count with its noun, right for 1 and for many: "1 ticket", "188 tickets". */
export function countWords(count: number, one: string, many = `${one}s`): string {
  return `${countText(count)} ${count === 1 ? one : many}`;
}
