/**
 * Why the percent is what it is. `ProofLine` keeps one count in view: the block's own count at
 * the user's time, which the percent is built on. `EvidenceList` opens on a tap, most like the
 * user's situation first, ending with the sum itself.
 */
import { Disclosure } from "@/features/shared/components/ui/disclosure";
import { addressLabel, clockText, dayText, groupDayWord, groupWord, inHundred, monthDay, percentText, weekdayName } from "../lib/format";
import type { Spot } from "../lib/search";
import type { CalendarDay } from "../lib/chance";
import type { AddressEvidence, Chance, Evidence } from "../types";
import { CalendarSquares } from "./calendar-squares";

type Props = {
  spot: Spot;
  block: string;
  address: AddressEvidence | null;
  chance: Chance;
  evidence: Evidence;
  day: string;
  historyFirst: string;
  dateOf: (offset: number) => string;
  m: number;
  distance: number;
};

export function EvidenceList({ spot, block, address, chance, evidence, day, historyFirst, dateOf, m, distance }: Props) {
  const since = monthDay(historyFirst);
  const weekday = weekdayName(day);
  const days = groupWord(chance.group);
  const lines: string[] = [];

  if (spot.kind === "address") {
    if (address && address.tickets > 0 && address.lastDay !== null && address.lastMinute !== null) {
      lines.push(
        `At ${addressLabel(spot.label)}: ${address.tickets} tickets on ${address.days} days since ${since}. ` +
          `Last one: ${dayText(dateOf(address.lastDay))} at ${clockText(address.lastMinute)}.`,
      );
    } else {
      lines.push(`At ${addressLabel(spot.label)}: no tickets since ${since}.`);
    }
  }
  if (!chance.holiday) {
    if (evidence.lastWeek !== null) {
      lines.push(
        evidence.lastWeek
          ? `Last ${weekday}, same time: an officer wrote a ticket on this block.`
          : `Last ${weekday}, same time: no ticket on this block.`,
      );
    }
    if (chance.group === "weekday") {
      lines.push(`On this block, at your time: tickets on ${evidence.sameWeekdayK} of ${evidence.sameWeekdayN} ${weekday}s.`);
    }
    if (chance.nearbyRate !== null && chance.nearbyBlocks > 0) {
      lines.push(`Blocks nearby, at your time: tickets on ${inHundred(chance.nearbyRate)} in 100 ${days}.`);
    } else if (chance.nearbyRate !== null) {
      lines.push(
        `No busy block within ${distance} m. Busy blocks across the city, at your time: tickets on ${inHundred(chance.nearbyRate)} in 100 ${days}.`,
      );
    }
  }

  return (
    <>
      <Disclosure summary={chance.estimate !== null ? `How we got ${percentText(chance.estimate)}` : "What happened here"}>
        <p className="text-meta text-gray">
          We count the whole block, {addressLabel(block)}: both sides, cross street to cross street.
        </p>
        <ul className="flex flex-col gap-1 text-body text-ink">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {chance.nearbyRate !== null && chance.estimate !== null && (
          <div className="flex flex-col gap-1 text-meta text-gray">
            <p>
              {chance.nearbyBlocks > 0
                ? `One block alone can be lucky or unlucky, so we mix in the ${chance.nearbyBlocks} blocks within ${distance} m.`
                : `One block alone can be lucky or unlucky. No block within ${distance} m has enough history, so we mix in the city's busy blocks instead.`}{" "}
              They count like {m} extra {groupDayWord(chance.group)}s at the {chance.nearbyBlocks > 0 ? "nearby" : "citywide"} rate:
            </p>
            <p className="tabular-nums">
              ({chance.k} + {m} &times; {chance.nearbyRate.toFixed(3)}) &divide; ({chance.n} + {m}) ={" "}
              {percentText(chance.estimate)}
            </p>
            <p>We picked {m} by testing on past days, then locked it before the real test.</p>
          </div>
        )}
      </Disclosure>
    </>
  );
}

/** The one count the percent is built on, kept in view; and "little history" when it applies. */
type ProofProps = { chance: Chance; historyFirst: string; calendar: CalendarDay[]; start: number; stay: number };

export function ProofLine({ chance, historyFirst, calendar, start, stay }: ProofProps) {
  const since = monthDay(historyFirst);
  const days = groupWord(chance.group);
  if (chance.holiday && !chance.littleHistory) return null;
  const holidays = calendar.filter((d) => d.state === "holiday").length;
  return (
    <div className="flex flex-col gap-1 pb-3 text-body text-pretty text-ink">
      {!chance.holiday && (
        <p>
          On this block, at your time: tickets on {chance.k} of {chance.n} {days}.
        </p>
      )}
      {/* The count, one square per day under it (Warner's pick, 2026-12-05). */}
      {!chance.holiday && calendar.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1">
          <CalendarSquares
            days={calendar}
            label={`Each past ${groupDayWord(chance.group)} as a square: ${chance.k} with a ticket on this block at your time, ${chance.n - chance.k} without${holidays ? `, and ${holidays} city ${holidays === 1 ? "holiday" : "holidays"} left out` : ""}.`}
          />
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-meta text-gray">
            <span>
              <i aria-hidden className="mr-1.5 inline-block size-2.5 rounded-[2px] bg-blue align-[-1px]" />
              Ticket, {clockText(start)} to {clockText(start + stay)}
            </span>
            <span>
              <i aria-hidden className="mr-1.5 inline-block size-2.5 rounded-[2px] bg-line align-[-1px]" />
              No ticket
            </span>
            {holidays > 0 && <span>Gap: holiday</span>}
          </p>
        </div>
      )}
      {chance.littleHistory && (
        <p>
          Little history here: {chance.blockTickets} tickets on {days} since {since}.
        </p>
      )}
    </div>
  );
}
