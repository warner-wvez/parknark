/** The percent: the answer the user came for, or the plain reason there is none. */
import { clockText, percentText, stayText } from "../lib/format";
import type { Chance } from "../types";

type Props = { chance: Chance; start: number; stay: number };

export function PercentBlock({ chance, start, stay }: Props) {
  if (chance.holiday) {
    return (
      <div className="flex flex-col gap-0.5">
        <p className="text-time font-bold text-ink">Holiday: no estimate</p>
        <p className="text-body text-gray">City holidays are left out of the history, so there are no days like today to count.</p>
      </div>
    );
  }
  if (chance.estimate === null) {
    // Only while the citywide numbers load, for a block with no busy block nearby.
    return (
      <div className="flex flex-col gap-0.5">
        <p className="text-meta text-gray">Chance of a ticket</p>
        <p className="text-body text-gray" aria-live="polite">
          Loading the city&rsquo;s numbers for this block.
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-meta text-gray">Chance of a ticket</p>
      <p className="text-time font-bold text-ink" aria-live="polite">
        {percentText(chance.estimate)}
      </p>
      <p className="text-body text-pretty text-gray">
        if you park here illegally for {stayText(stay)} from {clockText(start)}
      </p>
    </div>
  );
}
