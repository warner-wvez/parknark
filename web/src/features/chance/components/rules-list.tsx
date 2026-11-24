/**
 * The rules people were ticketed for on this block, only from days and hours like the user's.
 * The row names the most common one, which is the rule to watch; the full list opens on a tap.
 */
import { Disclosure } from "@/features/shared/components/ui/disclosure";
import { clockText, groupWord, ticketName } from "../lib/format";
import type { DayGroup } from "../types";

type Props = { rules: [string, number][]; group: DayGroup; start: number; stay: number };

const SHOWN = 5;

export function RulesList({ rules, group, start, stay }: Props) {
  if (rules.length === 0) {
    return null;
  }
  const shown = rules.slice(0, SHOWN);
  const more = rules.slice(SHOWN).reduce((sum, [, count]) => sum + count, 0);
  return (
    <Disclosure summary={`Most common ticket: ${ticketName(rules[0][0])}`}>
      <p className="text-meta text-gray">
        Tickets on this block on {groupWord(group)}, {clockText(start)} to {clockText(start + stay)}
      </p>
      <ul className="flex flex-col gap-1">
        {shown.map(([name, count]) => (
          <li key={name} className="flex items-baseline justify-between gap-3 text-body text-ink">
            <span>{ticketName(name)}</span>
            <span className="tabular-nums text-gray">{count}</span>
          </li>
        ))}
        {more > 0 && <li className="text-meta text-gray">{more} more tickets for other rules</li>}
      </ul>
    </Disclosure>
  );
}
