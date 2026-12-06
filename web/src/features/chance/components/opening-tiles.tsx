"use client";

/**
 * The opening screen around the city line (Warner's picks, 2026-12-05): the search bar, then one
 * tile per finding, each said as a sentence with its number, and a tap opens that finding:
 *  - the most common ticket (1 in 4 is for an expired plate or temporary tag), to the Data page;
 *  - the busiest block, closing the screen onto that block's card;
 *  - when officers write tickets (the dither hours chart), to the Data page.
 * The top officer of the last 30 days joins as a fourth finding with the officer build.
 * The search bar is ParkNark's own search box, standing alone with no tile around it; tapping it
 * closes the screen into the search. Each finding keeps its animated background in Notion's accent
 * colors (five colors, his pick): red for tickets, purple for a place, orange for time. On a phone
 * each finding is one row: the number, the sentence, an arrow.
 */
import { Clock, MagnifyingGlass, MapPin, Receipt } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BentoTile } from "@/features/shared/components/ui/bento-tile";
import { BarsVisual, FigureVisual, LinesVisual } from "@/features/shared/components/ui/bento-visuals";
import type { ChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { cn } from "@/lib/cn";
import { useParkDataContext } from "../context/park-data";
import { countText } from "../lib/city";
import { addressLabel, clockText, monthDay, ticketName } from "../lib/format";

type Props = {
  /** The tiles fade out before the city line moves into the corner. */
  open: boolean;
  now: ChicagoNow | null;
  still: boolean;
  onCheckSpot: () => void;
  onBusiestBlock: () => void;
};

/** "0 W Randolph St" on two lines, the number then the street, so the street name never splits. */
function addressLines(address: string): string[] {
  const match = address.match(/^(\d+ [NSEW]) (.+)$/);
  return match ? [match[1], match[2]] : [address];
}

function hourText(h: number): string {
  return clockText((h % 24) * 60).replace(":00", "");
}

/** "8 AM to 9 AM". */
function hourRange(h: number): string {
  return `${hourText(h)} to ${hourText(h + 1)}`;
}

/** "8 to 9 AM", or "11 AM to 12 PM" when the hour crosses noon or midnight. */
function shortHourRange(h: number): string {
  const [a, am] = hourText(h).split(" ");
  const [b, bm] = hourText(h + 1).split(" ");
  return am === bm ? `${a} to ${b} ${bm}` : `${a} ${am} to ${b} ${bm}`;
}

/** "Expired plate or temporary tag" as it reads mid-sentence. No article, so it reads for every ticket name. */
function midSentence(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

export function OpeningTiles({ open, now, still, onCheckSpot, onBusiestBlock }: Props) {
  const { meta, highlights } = useParkDataContext();
  const reduceMotion = useReducedMotion();
  const since = monthDay(meta.history.first);
  const month = now ? Number(now.day.slice(5, 7)) : 11;
  const weekday = meta.city.hourly.weekday[meta.sweeping_months.includes(month) ? "in_season" : "out_of_season"];
  const busiest = weekday.indexOf(Math.max(...weekday));
  const quietest = weekday.indexOf(Math.min(...weekday));
  const common = highlights.mostCommon;
  const oneIn = `1 in ${Math.max(1, Math.round(1 / common.share))}`;
  const commonSentence = `tickets is for ${midSentence(ticketName(common.type))}.`;
  const blockSentence = `${countText(highlights.busiest.tickets)} tickets since ${since}.`;

  // In the phone's reading order: the search, then the findings. On a computer (six columns) the
  // search bar heads the right column over the hours tile, and the other findings share the
  // bottom row in equal parts.
  const tiles = [
    {
      key: "check",
      className: "sm:col-span-2 sm:col-start-5 sm:row-start-2",
      search: true,
    },
    {
      key: "type",
      className: "sm:col-span-3 sm:col-start-1 sm:row-start-4",
      icon: Receipt,
      label: "Most common ticket",
      visual: <FigureVisual value={oneIn} />,
      title: commonSentence,
      detail: `${countText(common.tickets)} since ${since}.`,
      row: { big: oneIn, sentence: commonSentence, detail: `${countText(common.tickets)} since ${since}.` },
      action: "Opens what people were ticketed for, on the Data page.",
      href: "/data?range=all#what-for",
      backdrop: { kind: "molten", base: "#6f0d00", colors: ["#e32d14", "#ff8a33"], core: "#fff5ed" },
    },
    {
      key: "block",
      className: "sm:col-span-3 sm:col-start-4 sm:row-start-4",
      icon: MapPin,
      label: "Busiest block",
      visual: <LinesVisual lines={addressLines(addressLabel(highlights.busiest.block))} />,
      title: blockSentence,
      detail: "See its chance right now.",
      row: { big: addressLabel(highlights.busiest.block), sentence: blockSentence, detail: "See its chance right now." },
      action: "Closes this screen and opens that block's card.",
      onClick: onBusiestBlock,
      backdrop: { kind: "waves", base: "#391c57", horizon: "#7237ae", wave: "#ff83dd", crest: "#eadbfa" },
    },
    {
      key: "hours",
      className: "sm:col-span-2 sm:col-start-5 sm:row-start-3",
      icon: Clock,
      label: "When officers write tickets",
      // The detail fits one line, so the chart keeps most of the tile; the rate sits on the peak.
      visual: (
        <BarsVisual
          values={weekday}
          peak={busiest}
          readings={weekday.map((n, h) => `${hourText(h)}, about ${countText(Math.round(n / 10) * 10)}`)}
          label="Tickets written in each hour of a weekday."
        />
      ),
      interactive: true,
      title: `Busiest: ${hourRange(busiest)}`,
      detail: `Weekdays. Quietest: ${hourRange(quietest)}.`,
      row: { big: shortHourRange(busiest), sentence: "The busiest hour for tickets on weekdays.", detail: `Quietest: ${hourRange(quietest)}.` },
      action: "Opens when officers write tickets, on the Data page.",
      href: "/data#when",
      backdrop: { kind: "bends", base: "#793400", colors: ["#ffb110", "#ff6d00", "#ffd786"] },
    },
  ] as const;

  return (
    <AnimatePresence>
      {open &&
        tiles.map((tile, i) => (
          <motion.div
            key={tile.key}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
            // In sequence after the city line: the search bar, then each finding, 80 ms apart.
            transition={{ duration: 0.25, delay: reduceMotion ? 0 : 0.08 * (i + 1) }}
            className={cn("pointer-events-auto h-full min-h-0", tile.className)}
          >
            {"search" in tile ? (
              // ParkNark's own search box, the one it opens, lifted off the map with a shadow.
              <button
                type="button"
                onClick={onCheckSpot}
                aria-label="Where are you parking? Opens the search for your spot."
                className="relative flex h-11 w-full items-center rounded-sm bg-white pr-3 pl-9 text-left text-row text-gray shadow-[inset_0_0_0_1px_var(--color-line),var(--shadow-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
              >
                <MagnifyingGlass size={18} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" />
                <span className="truncate">Where are you parking?</span>
              </button>
            ) : "href" in tile ? (
              <BentoTile icon={tile.icon} label={tile.label} visual={tile.visual} title={tile.title} detail={tile.detail} row={tile.row} action={tile.action} interactive={"interactive" in tile} href={tile.href} still={still} backdrop={tile.backdrop} />
            ) : (
              <BentoTile icon={tile.icon} label={tile.label} visual={tile.visual} title={tile.title} detail={tile.detail} row={tile.row} action={tile.action} onClick={tile.onClick} still={still} backdrop={tile.backdrop} />
            )}
          </motion.div>
        ))}
    </AnimatePresence>
  );
}
