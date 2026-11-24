"use client";

/**
 * The opening screen's tiles around the city line, one per journey:
 *  - about to park: "Check your spot" (closes the screen, into the search), and the busiest
 *    block (closes it onto that block's card);
 *  - curious about the city: the total since the history starts, the most common ticket, and the
 *    busiest and quietest hours, each linking to its section of the Data page.
 */
import { Clock, CurrencyDollar, MagnifyingGlass, MapPin, Receipt } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BentoTile } from "@/features/shared/components/ui/bento-tile";
import type { ChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { cn } from "@/lib/cn";
import { useParkDataContext } from "../context/park-data";
import { countText, dollarsText } from "../lib/city";
import { addressLabel, clockText, monthDay, ticketName } from "../lib/format";

type Props = {
  /** The tiles fade out before the city line moves into the corner. */
  open: boolean;
  now: ChicagoNow | null;
  still: boolean;
  onCheckSpot: () => void;
  onBusiestBlock: () => void;
};

function hourRange(h: number): string {
  return `${clockText(h * 60).replace(":00", "")} to ${clockText(((h + 1) % 24) * 60).replace(":00", "")}`;
}

export function OpeningTiles({ open, now, still, onCheckSpot, onBusiestBlock }: Props) {
  const { meta, highlights } = useParkDataContext();
  const reduceMotion = useReducedMotion();
  const since = monthDay(meta.history.first);
  const month = now ? Number(now.day.slice(5, 7)) : 11;
  const weekday = meta.city.hourly.weekday[meta.sweeping_months.includes(month) ? "in_season" : "out_of_season"];
  const busiest = weekday.indexOf(Math.max(...weekday));
  const quietest = weekday.indexOf(Math.min(...weekday));

  const tiles = [
    {
      key: "check",
      className: "col-span-2 sm:col-span-1",
      cta: true,
    },
    {
      key: "since",
      icon: CurrencyDollar,
      value: dollarsText(meta.city.fines),
      label: `in fines since ${since}, on ${countText(meta.city.tickets)} tickets`,
      action: "Opens how much was written, on the Data page.",
      href: "/data?range=all#money",
    },
    {
      key: "type",
      icon: Receipt,
      value: ticketName(highlights.mostCommon.type),
      label: `the most common ticket: ${countText(highlights.mostCommon.tickets)}, ${Math.round(100 * highlights.mostCommon.share)}% of all`,
      action: "Opens what people were ticketed for, on the Data page.",
      href: "/data?range=all#what-for",
    },
    {
      key: "hours",
      icon: Clock,
      value: hourRange(busiest),
      label: `busiest hour on weekdays, about ${countText(Math.round(weekday[busiest] / 10) * 10)} tickets. Quietest: ${hourRange(quietest)}.`,
      action: "Opens when officers write tickets, on the Data page.",
      href: "/data#when",
    },
    {
      key: "block",
      icon: MapPin,
      value: addressLabel(highlights.busiest.block),
      label: `the busiest block: ${countText(highlights.busiest.tickets)} tickets since ${since}. See its chance.`,
      action: "Closes this screen and opens that block's card.",
      onClick: onBusiestBlock,
    },
  ] as const;

  return (
    <AnimatePresence>
      {open &&
        tiles.map((tile) => (
          <motion.div
            key={tile.key}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
            transition={{ duration: 0.25 }}
            className={cn("pointer-events-auto min-h-[132px]", "className" in tile ? tile.className : undefined)}
          >
            {"cta" in tile ? (
              <button
                type="button"
                onClick={onCheckSpot}
                className="group flex h-full w-full flex-col justify-between gap-4 rounded-md bg-blue p-5 text-left text-white shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
              >
                <span className="grid size-10 place-items-center rounded-md bg-white/20">
                  <MagnifyingGlass size={20} weight="bold" aria-hidden />
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-title font-bold">Will you get a ticket?</span>
                  <span className="text-meta text-white/90">
                    Check your spot: the chance for your stay, the quiet hours, and quieter blocks nearby.
                  </span>
                </span>
              </button>
            ) : "href" in tile ? (
              <BentoTile icon={tile.icon} value={tile.value} label={tile.label} action={tile.action} href={tile.href} still={still} />
            ) : (
              <BentoTile icon={tile.icon} value={tile.value} label={tile.label} action={tile.action} onClick={tile.onClick} still={still} />
            )}
          </motion.div>
        ))}
    </AnimatePresence>
  );
}
