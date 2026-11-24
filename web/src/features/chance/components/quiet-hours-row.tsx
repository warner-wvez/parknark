/**
 * "These are quiet ticketing hours": the stretch of the day when no officer wrote a ticket on this
 * block on any past day like the user's, and the busiest hour. A block with little history, or a
 * holiday, gets no row: there is nothing true to say.
 */
import { Disclosure } from "@/features/shared/components/ui/disclosure";
import { clockText, groupWord, stayText } from "../lib/format";
import type { DayGroup, QuietHours } from "../types";

type Props = { quiet: QuietHours; group: DayGroup; stay: number };

export function QuietHoursRow({ quiet, group, stay }: Props) {
  if (quiet.reason === "little history" || quiet.reason === "holiday") return null;
  const days = groupWord(group);
  const busiest =
    quiet.busiestStart !== null ? (
      <p className="text-body text-ink">
        Busiest hour: {clockText(quiet.busiestStart)} to {clockText(quiet.busiestStart + 60)}, with tickets on{" "}
        {quiet.busiestK} of {quiet.busiestN} {days}.
      </p>
    ) : null;

  if (quiet.start === null || quiet.end === null) {
    return (
      <Disclosure summary={`No quiet ticketing hours for a stay of ${stayText(stay)}`}>
        <p className="text-body text-ink">
          Between 7:00 AM and 9:30 PM, no 2-hour run of start times went without a ticket here on past {days}.
        </p>
        {busiest}
      </Disclosure>
    );
  }

  return (
    <Disclosure summary={`These are quiet ticketing hours: ${clockText(quiet.start)} to ${clockText(quiet.end)}`}>
      <p className="text-body text-ink">
        On all {quiet.n} past {days}, no officer wrote a ticket on this block between {clockText(quiet.start)} and{" "}
        {clockText(quiet.end)}. To fit {stayText(stay)} inside it, start by {clockText(quiet.end - stay)}.
      </p>
      {busiest}
      <p className="text-meta text-gray">
        In a test on past weekdays, stretches like this got a ticket 7 to 10 times less often than the rest of the
        day.
      </p>
    </Disclosure>
  );
}
