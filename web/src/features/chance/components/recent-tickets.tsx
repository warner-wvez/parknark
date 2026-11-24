/** The latest tickets on the block. Those with a map point carry the same blue dot as the map. */
import { Disclosure } from "@/features/shared/components/ui/disclosure";
import { addressLabel, clockText, dayText, ticketName } from "../lib/format";
import type { BlockTicket } from "../types";

type Props = {
  tickets: BlockTicket[];
  addresses: string[];
  types: string[];
  dateOf: (offset: number) => string;
};

export function RecentTickets({ tickets, addresses, types, dateOf }: Props) {
  if (tickets.length === 0) {
    return null;
  }
  return (
    <Disclosure summary={`Latest ${tickets.length} tickets on this block`}>
      <p className="text-meta text-gray">A blue dot means the ticket is on the map too.</p>
      <ul className="flex flex-col gap-1.5">
        {tickets.map(([day, minute, kind, address, lat], i) => (
          <li key={i} className="flex gap-2 text-body text-ink">
            <span
              aria-hidden
              className={lat === null ? "size-2.5 shrink-0" : "mt-1.5 size-2.5 shrink-0 rounded-full bg-blue shadow-dot"}
            />
            <span className="flex flex-col">
              <span>
                {dayText(dateOf(day))}, {clockText(minute)}
              </span>
              <span className="text-meta text-gray">
                {addressLabel(addresses[address])}: {ticketName(types[kind])}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}
