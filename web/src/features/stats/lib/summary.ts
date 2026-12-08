/**
 * The Data page's sentences (Warner's picks, 2026-12-06): the short paragraph over the totals, with
 * its comparison against the same number of days just before, and the one-sentence finding under
 * each section's title. All of it is sums over stats.json's day rows, the rows the boxes and charts
 * add up already (Hydrolix: no new file), and the web test ties each figure to them.
 *
 * A comparison names what it is compared with, gives the count beside the percent (Sona), and never
 * says why a number moved (UX Stack Exchange 51183). "Since Aug 8" has nothing before it, so it has
 * no comparison, as the leaderboard's place arrows do.
 */
import { addressLabel, countText, countWords, dollarsText, monthDay, shortDayText } from "../../shared/lib/format.ts";
import { dayFines, dayTickets, type Meta, type RangeKey, type StatsDay, type StatsFile } from "../../shared/types/published.ts";
import { rangeDays, totals, typeTotals, WEEKDAYS } from "./range.ts";

/** A sentence in parts; `{ b }` parts show in bold. */
export type Words = (string | { b: string })[];

export const wordsText = (words: Words) => words.map((w) => (typeof w === "string" ? w : w.b)).join("");

export type Comparison = { first: string; last: string; tickets: number; fines: number; percent: number };

/** The range's tickets against the same number of days just before it; null for "since Aug 8". */
export function comparison(stats: StatsFile, range: RangeKey): Comparison | null {
  if (range === "all") return null;
  const n = Number(range);
  const before = stats.days.slice(Math.max(0, stats.days.length - 2 * n), stats.days.length - n);
  const was = totals(before);
  if (before.length < n || was.tickets === 0) return null;
  const now = totals(rangeDays(stats, range));
  return {
    first: before[0].day,
    last: before[before.length - 1].day,
    tickets: was.tickets,
    fines: was.fines,
    percent: Math.round((100 * (now.tickets - was.tickets)) / was.tickets),
  };
}

/** "Nov 21 to 27", or "Oct 6 to Nov 4" across a month. */
export function spanText(first: string, last: string): string {
  return first.slice(0, 7) === last.slice(0, 7) ? `${monthDay(first)} to ${Number(last.slice(8))}` : `${monthDay(first)} to ${monthDay(last)}`;
}

/**
 * The day of the week with the most tickets on an average day of it, holidays left out (as the
 * week heatmap). In the last 7 days each weekday is one day, so it is that day.
 */
export function busiestWeekday(days: StatsDay[], meta: Meta): { name: string; tickets: number } {
  const sums = WEEKDAYS.map(() => 0);
  const counts = WEEKDAYS.map(() => 0);
  for (const d of days) {
    if (meta.holidays.includes(d.day)) continue;
    const [y, m, day] = d.day.split("-").map(Number);
    const row = (new Date(Date.UTC(y, m - 1, day)).getUTCDay() + 6) % 7;
    sums[row] += dayTickets(d);
    counts[row] += 1;
  }
  const averages = sums.map((s, i) => (counts[i] ? s / counts[i] : 0));
  const at = averages.indexOf(Math.max(...averages));
  return { name: WEEKDAYS[at], tickets: averages[at] };
}

const PARTS = [
  { from: 6, words: "between 6 AM and noon" },
  { from: 12, words: "between noon and 6 PM" },
  { from: 18, words: "between 6 PM and midnight" },
  { from: 0, words: "between midnight and 6 AM" },
];

/** The quarter of the day with the most tickets, and its share, holidays left out (as the heatmap). */
export function busiestPart(days: StatsDay[], meta: Meta): { words: string; tickets: number; share: number } {
  const hours = new Array<number>(24).fill(0);
  for (const d of days) if (!meta.holidays.includes(d.day)) d.hours.forEach((n, h) => (hours[h] += n));
  const all = hours.reduce((s, n) => s + n, 0);
  const parts = PARTS.map((p) => ({ words: p.words, tickets: hours.slice(p.from, p.from + 6).reduce((s, n) => s + n, 0) }));
  const top = parts.reduce((a, b) => (b.tickets > a.tickets ? b : a));
  return { ...top, share: all ? top.tickets / all : 0 };
}

/** The day in the range with the most fines written. */
export function topDay(days: StatsDay[]): { day: string; fines: number } {
  const top = days.reduce((a, b) => (dayFines(b) > dayFines(a) ? b : a), days[0]);
  return { day: top.day, fines: dayFines(top) };
}

// The ticket names read as a thing ("for an expired plate"); the rest read as they are.
const FOR_WORDS: Record<string, string> = {
  "Expired plate or temporary tag": "an expired plate or temporary tag",
  "Missing front or back plate": "a missing front or back plate",
};
const forWords = (name: string) => FOR_WORDS[name] ?? name.charAt(0).toLowerCase() + name.slice(1);

const percent = (part: number, whole: number) => Math.round((100 * part) / Math.max(whole, 1));

/** "Thursday was the busiest day", or over more than a week "Thursdays were the busiest days". */
function weekdayWords(range: RangeKey, name: string): [string, string] {
  return range === "7" ? [name, " was the busiest day"] : [`${name}s`, " were the busiest days"];
}

/**
 * The paragraph over the totals (pick 2, B): how much, the comparison, the top type and the busiest
 * day, the numbers in bold. Two sentences.
 */
export function summaryWords(stats: StatsFile, meta: Meta, range: RangeKey): Words {
  const days = rangeDays(stats, range);
  const sum = totals(days);
  const opening = range === "all" ? `Since ${monthDay(meta.history.first)}` : `In the last ${range} days`;
  const words: Words = [`${opening}, officers wrote `, { b: countWords(sum.tickets, "ticket") }, " with ", { b: dollarsText(sum.fines) }, " in fines"];
  const before = comparison(stats, range);
  if (before) {
    const span = spanText(before.first, before.last);
    const was = `the ${countWords(before.tickets, "ticket")} from ${span}`;
    words.push(
      before.percent === 0
        ? `, about as many as ${was}`
        : `, ${Math.abs(before.percent)}% ${before.percent > 0 ? "more" : "fewer"} than ${was}`,
    );
  }
  words.push(".");
  const top = typeTotals(days, meta)[0];
  if (top) {
    const [day, rest] = weekdayWords(range, busiestWeekday(days, meta).name);
    words.push(" ", { b: `${percent(top.tickets, sum.known)}%` }, ` were for ${forWords(top.name)}, and `, { b: day }, `${rest}.`);
  }
  return words;
}

/** Each section's finding (pick 6, A), the sentence under its topic title. */
export function findings(stats: StatsFile, meta: Meta, range: RangeKey, topOfficer?: { officer: number | null; fines: number; tickets: number }) {
  const days = rangeDays(stats, range);
  const sum = totals(days);
  const top = typeTotals(days, meta)[0];
  const block = stats.blocks[range]?.[0];
  const [day, rest] = weekdayWords(range, busiestWeekday(days, meta).name);
  const part = busiestPart(days, meta);
  const most = topDay(days);
  return {
    whatFor: top ? `${percent(top.tickets, sum.known)}% of tickets were for ${forWords(top.name)}.` : null,
    where: block ? `${addressLabel(block[0])} had the most tickets: ${countText(block[1])}.` : null,
    officers:
      topOfficer && topOfficer.officer !== null
        ? `Officer ${topOfficer.officer} wrote the most in fines: ${dollarsText(topOfficer.fines)} from ${countWords(topOfficer.tickets, "ticket")}.`
        : null,
    when: `${day}${rest}, and ${Math.round(100 * part.share)}% of tickets came ${part.words}.`,
    eachDay: `Fines ran about ${dollarsText(sum.fines / Math.max(sum.days, 1))} a day; the most was ${dollarsText(most.fines)} on ${shortDayText(most.day)}.`,
  };
}
