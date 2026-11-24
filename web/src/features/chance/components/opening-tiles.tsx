"use client";

/**
 * The opening screen's tiles around the city line, one per journey:
 *  - about to park: "Check your spot" (closes the screen, into the search), and the busiest
 *    block (closes it onto that block's card);
 *  - curious about the city: the total since the history starts, the most common ticket, and the
 *    busiest and quietest hours, each linking to its section of the Data page.
 * Each tile has an animated background in Notion's accent colors, picked by what it is about:
 * blue for the main action, green for money, red and orange for tickets, yellow and orange for
 * time, purple and pink for a place.
 */
import { Clock, CurrencyDollar, MagnifyingGlass, MapPin, Receipt } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BaseFade, TileBackground, type TileBackdrop } from "@/features/shared/components/backgrounds/tile-background";
import { BentoTile } from "@/features/shared/components/ui/bento-tile";
import type { ChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { cn } from "@/lib/cn";
import { useParkDataContext } from "../context/park-data";
import { countText, dollarsText } from "../lib/city";
import { addressLabel, clockText, monthDay, ticketName } from "../lib/format";

const CHECK_BACKDROP: TileBackdrop = { kind: "molten", base: "#00396b", colors: ["#0075de", "#62aef0"], core: "#f2f9ff" };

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

  // In reading order, which is also the phone's order. On a computer the right column is the
  // parking journey (check your spot, when to park, the busiest block) and the bottom left is the
  // city story's detail under the city line: proximity and a shared column group each set.
  const tiles = [
    {
      key: "check",
      className: "col-span-2 sm:col-span-1 sm:col-start-3 sm:row-start-2",
      cta: true,
    },
    {
      key: "hours",
      className: "sm:col-start-3 sm:row-start-3",
      icon: Clock,
      value: hourRange(busiest),
      label: `busiest hour on weekdays, about ${countText(Math.round(weekday[busiest] / 10) * 10)} tickets. Quietest: ${hourRange(quietest)}.`,
      action: "Opens when officers write tickets, on the Data page.",
      href: "/data#when",
      backdrop: { kind: "bends", base: "#793400", colors: ["#ffb110", "#ff6d00", "#ffd786"] },
    },
    {
      key: "block",
      className: "sm:col-start-3 sm:row-start-4",
      icon: MapPin,
      value: addressLabel(highlights.busiest.block),
      label: `the busiest block: ${countText(highlights.busiest.tickets)} tickets since ${since}. See its chance.`,
      action: "Closes this screen and opens that block's card.",
      onClick: onBusiestBlock,
      backdrop: { kind: "waves", base: "#391c57", horizon: "#7237ae", wave: "#ff83dd", crest: "#eadbfa" },
    },
    {
      key: "since",
      className: "sm:col-start-1 sm:row-start-4",
      icon: CurrencyDollar,
      value: dollarsText(meta.city.fines),
      label: `in fines since ${since}, on ${countText(meta.city.tickets)} tickets`,
      action: "Opens how much was written, on the Data page.",
      href: "/data?range=all#money",
      backdrop: { kind: "waves", base: "#0a4216", horizon: "#14832b", wave: "#68ce7e", crest: "#d0f4d8" },
    },
    {
      key: "type",
      className: "sm:col-start-2 sm:row-start-4",
      icon: Receipt,
      value: ticketName(highlights.mostCommon.type),
      label: `the most common ticket: ${countText(highlights.mostCommon.tickets)}, ${Math.round(100 * highlights.mostCommon.share)}% of all`,
      action: "Opens what people were ticketed for, on the Data page.",
      href: "/data?range=all#what-for",
      backdrop: { kind: "molten", base: "#6f0d00", colors: ["#e32d14", "#ff8a33"], core: "#fff5ed" },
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
            className={cn("pointer-events-auto min-h-[132px]", tile.className)}
          >
            {"cta" in tile ? (
              <button
                type="button"
                onClick={onCheckSpot}
                className="group relative flex h-full w-full flex-col justify-between gap-4 overflow-hidden rounded-md bg-blue-800 p-5 text-left text-white shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
              >
                <TileBackground backdrop={CHECK_BACKDROP} />
                <BaseFade base={CHECK_BACKDROP.base} />
                <span className="relative flex flex-col gap-1">
                  <span className="text-title font-bold">Will you get a ticket?</span>
                  <span className="text-meta text-white/90">
                    The chance for your stay, the quiet hours, and quieter blocks nearby.
                  </span>
                </span>
                {/* Looks like the search it leads to: the one tile you can start typing from. */}
                <span className="relative flex min-h-11 items-center gap-2 rounded-sm bg-white px-3 text-row text-gray shadow-line">
                  <MagnifyingGlass size={18} aria-hidden />
                  Where are you parking?
                </span>
              </button>
            ) : "href" in tile ? (
              <BentoTile icon={tile.icon} value={tile.value} label={tile.label} action={tile.action} href={tile.href} still={still} backdrop={tile.backdrop} />
            ) : (
              <BentoTile icon={tile.icon} value={tile.value} label={tile.label} action={tile.action} onClick={tile.onClick} still={still} backdrop={tile.backdrop} />
            )}
          </motion.div>
        ))}
    </AnimatePresence>
  );
}
