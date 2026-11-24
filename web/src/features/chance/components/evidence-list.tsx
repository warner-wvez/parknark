/** Why the percent is what it is, most like the user's situation first. */
import { Section } from "@/features/shared/components/ui/section";
import { addressLabel, clockText, dayText, groupDayWord, groupWord, inHundred, monthDay, percentText, weekdayName } from "../lib/format";
import type { Spot } from "../lib/search";
import type { AddressEvidence, Chance, Evidence } from "../types";

type Props = {
  spot: Spot;
  address: AddressEvidence | null;
  chance: Chance;
  evidence: Evidence;
  day: string;
  historyFirst: string;
  dateOf: (offset: number) => string;
  m: number;
  distance: number;
};

export function EvidenceList({ spot, address, chance, evidence, day, historyFirst, dateOf, m, distance }: Props) {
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
    lines.push(`On this block, at your time: tickets on ${chance.k} of ${chance.n} ${days}.`);
    if (chance.nearbyRate !== null && chance.estimate !== null) {
      lines.push(
        `Blocks nearby, at your time: tickets on ${inHundred(chance.nearbyRate)} in 100 ${days}. Our estimate: ${percentText(chance.estimate)}.`,
      );
    }
  }
  if (chance.littleHistory) {
    lines.push(`Little history here: ${chance.blockTickets} tickets on ${days} since ${since}.`);
  }

  return (
    <Section title="What happened here">
      <ul className="flex flex-col gap-1 text-body text-ink">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {chance.nearbyRate !== null && chance.estimate !== null && (
        <details className="text-meta text-gray">
          <summary className="cursor-pointer text-blue">How we got {percentText(chance.estimate)}</summary>
          <p className="pt-1">
            One block alone can be lucky or unlucky, so we mix in the {chance.nearbyBlocks} blocks within {distance} m.
            They count like {m} extra {groupDayWord(chance.group)}s at the nearby rate:
          </p>
          <p className="pt-1 tabular-nums">
            ({chance.k} + {m} &times; {chance.nearbyRate.toFixed(3)}) &divide; ({chance.n} + {m}) ={" "}
            {percentText(chance.estimate)}
          </p>
          <p className="pt-1">We picked {m} by testing on past days, then locked it before the real test.</p>
        </details>
      )}
    </Section>
  );
}
