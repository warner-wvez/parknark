/** The rules people were ticketed for on this block, only from days and hours like the user's. */
import { Section } from "@/features/shared/components/ui/section";
import { clockText, groupWord, ticketName } from "../lib/format";
import type { DayGroup } from "../types";

type Props = { rules: [string, number][]; group: DayGroup; start: number; stay: number };

const SHOWN = 5;

export function RulesList({ rules, group, start, stay }: Props) {
  const shown = rules.slice(0, SHOWN);
  const more = rules.slice(SHOWN).reduce((sum, [, count]) => sum + count, 0);
  return (
    <Section title="What people were ticketed for here">
      <p className="text-meta text-gray">
        Tickets on this block on {groupWord(group)}, {clockText(start)} to {clockText(start + stay)}
      </p>
      {shown.length === 0 ? (
        <p className="text-body text-ink">No tickets on this block at your time.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {shown.map(([name, count]) => (
            <li key={name} className="flex items-baseline justify-between gap-3 text-body text-ink">
              <span>{ticketName(name)}</span>
              <span className="tabular-nums text-gray">{count}</span>
            </li>
          ))}
          {more > 0 && <li className="text-meta text-gray">{more} more tickets for other rules</li>}
        </ul>
      )}
    </Section>
  );
}
