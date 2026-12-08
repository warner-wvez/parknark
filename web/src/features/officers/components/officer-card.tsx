"use client";

/**
 * One officer's card on the map page (Warner's picks, 2026-12-05: "Their totals, then a list of
 * shifts", Ora's range card, with the Unovis shift timeline on top of the shifts). It opens on the
 * officer's totals for the range, with every ticket as a dot on the map; a tap on a shift (its bar
 * or its row) opens that shift: its figures and its tickets, numbered in time order as the pins of
 * its route are. Walz's timing: the frame shows at once with the officer's number, and the numbers
 * fill in when the file arrives.
 *
 * His picks of 2026-12-07: a trail on the card's first line ("Officers > Officer 731 > Fri, Dec 4",
 * UI Stacks' Breadcrumbs); the rank under the name ("1st of 193 officers by fines"); on one shift,
 * the card's header and then the sort stay in view while the tickets scroll, and on phones one slim
 * bar (the officer and the day, then the sort), since the header and sort covered 73 to 90% of a
 * phone's ticket list; the tickets sort newest, oldest or by type; the shift list shows the 10
 * newest, then "Show all".
 */
import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { ChoiceGroup } from "@/features/shared/components/ui/choice-group";
import { clockText, countText, countWords, dayText, dollarsText, monthDay, ordinal, shortDayText, ticketName, addressLabel } from "@/features/shared/lib/format";
import type { RangeKey } from "@/features/shared/types/published";
import { cn } from "@/lib/cn";
import { Breadcrumbs, type BreadcrumbItem } from "@/vendor/uistacks/breadcrumbs";
import { EmptyState } from "@/vendor/uistacks/empty-state";
import { Skeleton } from "@/vendor/uistacks/skeleton";
import type { OfficerState, ShiftState } from "../hooks/use-officer";
import { officerRank, type RankBy } from "../lib/board";
import { officerTotals, rangeFirst, shiftsFrom, usualHours } from "../lib/officer-view";
import type { ShiftFile, ShiftRow } from "../types";
import { ShiftTimeline } from "./shift-timeline";

/** "6 PM", or "6:30 PM" off the hour. */
const hour = (minute: number) => clockText(minute).replace(":00", "");
const nextDay = (minute: number) => (minute >= 1440 ? " the next day" : "");

/** The shift list's length before "Show all" (Warner's pick, 2026-12-07; the leaderboard shows ten too). */
const SHOWN_SHIFTS = 10;

export type TicketOrder = "new" | "old" | "type";

// The bands that stay in view on one shift: white, edge to edge across the panel (its 16 px sides),
// with a thin line under the lowest one once something has scrolled under it. On phones (under
// 640 px) only the sort band stays, as a slim bar that names the officer and the day (Warner's pick,
// 2026-12-07).
// On a phone the panel is white, and so is the band. On a tablet or computer the panel is glass
// (Warner, 2026-12-07): the band is clear until rows pass under it (data-stuck), then white, so
// they never show through. Frosting them is not possible: Chromium's backdrop-filter on a sticky
// band does not see the rows of its own scroller (tested 2026-12-07), so glass let them through.
// Until Warner picks the look for this (picks page 2026-12-07).
const BAND =
  "sticky z-[2] -mx-4 bg-white px-4 data-edge:shadow-[0_1px_0_var(--color-line)] sm:bg-transparent sm:data-stuck:bg-white";
const HEADER_BAND = "max-sm:static max-sm:mx-0 max-sm:px-0 max-sm:py-0";

type Props = {
  officer: number;
  range: RangeKey;
  /** The leaderboard's order when the card was opened from it: the rank line follows it. */
  by: RankBy;
  state: OfficerState;
  /** The open shift, or null for the officer's totals. */
  shift: ShiftRow | null;
  shiftState: ShiftState | null;
  onShift: (shift: ShiftRow | null) => void;
  /** The ticket picked on the card or on the map, numbered in time order. */
  picked: number | null;
  onPick: (n: number) => void;
  onClose: () => void;
  /** Ticket type names, by the index the shift files use. */
  types: string[];
};

function Figures({ items }: { items: [string, string][] }) {
  return (
    // Three across on a computer, each as wide as its figure needs and the room left shared out; on
    // a phone the figures are 24 px, so three would cut "$233,505" short, and they go two across.
    <dl className={cn("grid grid-cols-2 gap-2", items.length > 2 && "sm:grid-cols-[repeat(3,auto)]")}>
      {items.map(([label, value]) => (
        // Two across on a phone leaves the third alone; it takes the whole row there, so no cell sits empty.
        <div key={label} className="flex flex-col rounded-md bg-surface px-2.5 py-2 last:odd:col-span-2 sm:last:odd:col-span-1">
          {/* The label comes first for screen readers and shows under the figure, as on the picks page. */}
          <dt className="order-last text-meta text-gray">{label}</dt>
          {/* At 320 px two boxes leave about 104 px for a figure; "$233,505" needs about 116 at 24 px. */}
          <dd className="text-time leading-tight font-bold text-ink tabular-nums max-[359px]:text-title">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Waiting({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <Skeleton shape="block" height={64} />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} shape="line" width={i % 2 ? "60%" : "85%"} />
      ))}
    </div>
  );
}

/** The nearest box that scrolls the card: the panel's body. */
function scroller(el: HTMLElement | null): HTMLElement | null {
  for (let at = el?.parentElement; at; at = at.parentElement) if (/(auto|scroll)/.test(getComputedStyle(at).overflowY)) return at;
  return null;
}

/** Keeps an element's height in a CSS variable on `on`, so the band under it knows where to stick. */
function useHeightVar(name: string, el: { current: HTMLElement | null }, on: { current: HTMLElement | null }, key: unknown) {
  useLayoutEffect(() => {
    const box = el.current;
    const target = on.current;
    if (!box || !target) return;
    const set = () => target.style.setProperty(name, `${box.getBoundingClientRect().height}px`);
    set();
    const observer = new ResizeObserver(set);
    observer.observe(box);
    return () => observer.disconnect();
  }, [name, el, on, key]);
}

export function OfficerCard({ officer, range, by, state, shift, shiftState, onShift, picked, onPick, onClose, types }: Props) {
  const reduceMotion = useReducedMotion();
  const card = useRef<HTMLElement>(null);
  const head = useRef<HTMLElement>(null);
  const [order, setOrder] = useState<TicketOrder>("new");
  const [allShifts, setAllShifts] = useState(false);
  // Opening a shift, or going back to all shifts, starts at the top of the card.
  const shiftKey = shift ? `${shift[0]}-${shift[1]}` : null;
  useEffect(() => {
    scroller(card.current)?.scrollTo({ top: 0 });
  }, [shiftKey]);
  useHeightVar("--card-head", head, card, shiftKey);

  // On one shift, the thin line sits under the lowest band that has something scrolled under it.
  const ticketsReady = shiftState?.status === "ready";
  useEffect(() => {
    const box = scroller(card.current);
    if (!shiftKey || !box) return;
    const mark = () => {
      const top = box.getBoundingClientRect().top;
      const header = head.current;
      const list = card.current?.querySelector<HTMLElement>("[data-list-head]");
      // The header stays only on tablets and computers; the sort band is stuck once it has left its section's top.
      const sticky = Boolean(header && getComputedStyle(header).position === "sticky");
      const headerStuck = Boolean(sticky && header!.getBoundingClientRect().top <= top + 0.5 && box.scrollTop > 0);
      const listStuck = Boolean(list?.parentElement && list.parentElement.getBoundingClientRect().top < list.getBoundingClientRect().top - 0.5);
      header?.toggleAttribute("data-edge", headerStuck && !listStuck);
      list?.toggleAttribute("data-edge", listStuck);
      header?.toggleAttribute("data-stuck", headerStuck);
      list?.toggleAttribute("data-stuck", listStuck);
    };
    mark();
    box.addEventListener("scroll", mark, { passive: true });
    return () => box.removeEventListener("scroll", mark);
  }, [shiftKey, ticketsReady]);

  // Escape steps back once: from a shift to all shifts, then closes the card. A key another part
  // already used (the search closing its list) or one typed in a field is left alone, and so is
  // any key while "How does this work?" is open.
  const stepBack = useEffectEvent(() => (shift ? onShift(null) : onClose()));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable=true]")) return;
      stepBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const ready = state.status === "ready" ? state.value : null;
  const label = ready ? (range === "all" ? `Since ${monthDay(ready.board.first)}` : `Last ${range} days`) : null;
  // "1st of 193 officers by fines": their place on the leaderboard they came from (none when they
  // wrote no ticket in the range, so are not on it).
  const rank = ready ? officerRank(ready.board, officer, range, by) : null;

  // The trail (Warner's pick: "Officers > Officer 731 > Fri, Dec 4"). "Officers" is a plain link to
  // the leaderboard in this range: the Data page reads its address as the document loads.
  const trail: BreadcrumbItem[] = [
    { id: "officers", label: "Officers", href: `/data?range=${range}#officers` },
    { id: "officer", label: `Officer ${officer}` },
    ...(shift ? [{ id: "shift", label: shortDayText(shift[0]) }] : []),
  ];
  const onTrail = (item: BreadcrumbItem, _index: number, event: MouseEvent<HTMLElement>) => {
    if (item.id !== "officer") return;
    event.preventDefault();
    onShift(null);
  };

  return (
    <motion.article
      ref={card}
      key={officer}
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="flex flex-col gap-4"
      aria-label={`Officer ${officer}`}
      aria-busy={state.status === "loading" || shiftState?.status === "loading" || undefined}
    >
      {/* The first crumb's words line up with the name under it (each crumb has 6 px inside). */}
      <Breadcrumbs items={trail} size="sm" onNavigate={onTrail} className="-ml-1.5" />
      <header
        ref={head}
        // On one shift it stays in view while the tickets scroll (Warner's pick); the trail does not.
        className={cn("flex items-start justify-between gap-2", shift && cn(BAND, "-top-2 py-1", HEADER_BAND))}
      >
        <div className="flex min-w-0 items-center gap-3">
          {/* Real numbers have three digits (101 to 987); a number no officer has gets no circle. */}
          {state.status !== "missing" && (
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-blue text-meta font-semibold text-white tabular-nums">
              {officer}
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="text-title font-bold text-ink">Officer {officer}</h2>
            {/* Held at one line's height while the file loads, so the card does not jump. */}
            <p className="min-h-[1lh] text-meta text-gray">
              {label}
              {/* "by fines" stays together when the line wraps on a phone. */}
              {rank && ` · ${ordinal(rank.rank)} of ${countWords(rank.of, "officer")} by ${by}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Close this officer"
          onClick={onClose}
          className="pn-tap -mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-sm text-gray focus-visible:outline-2 focus-visible:outline-blue max-sm:size-11 pointer-coarse:size-11"
        >
          <X size={18} weight="bold" aria-hidden />
        </button>
      </header>

      {state.status === "missing" ? (
        <EmptyState
          variant="no-results"
          align="start"
          title={`No officer goes by ${officer}`}
          description="The numbers are on the Data page, with each officer's tickets and fines."
          primaryAction={{ label: "See the officers", href: "/data" }}
        />
      ) : state.status === "error" ? (
        <EmptyState
          variant="error"
          align="start"
          title="This officer's tickets did not load"
          description="Check your connection and try again."
          primaryAction={{ label: "Try again", onClick: state.retry }}
        />
      ) : !ready ? (
        <Waiting rows={4} />
      ) : shift ? (
        <ShiftView
          officer={officer}
          shift={shift}
          shifts={shiftsFrom(ready.file, rangeFirst(ready.board, range))}
          state={shiftState}
          onShift={onShift}
          picked={picked}
          onPick={onPick}
          types={types}
          order={order}
          onOrder={setOrder}
        />
      ) : (
        <RangeView
          officer={officer}
          label={label ?? ""}
          shifts={shiftsFrom(ready.file, rangeFirst(ready.board, range))}
          totals={officerTotals(ready.file, range)}
          lastDay={ready.file.shifts.at(-1)?.[0] ?? null}
          onShift={onShift}
          all={allShifts}
          onAll={setAllShifts}
        />
      )}
    </motion.article>
  );
}

function RangeView({
  officer,
  label,
  shifts,
  totals,
  lastDay,
  onShift,
  all,
  onAll,
}: {
  officer: number;
  label: string;
  shifts: ShiftRow[];
  totals: ReturnType<typeof officerTotals>;
  /** The day the officer's latest shift started, in any range. */
  lastDay: string | null;
  onShift: (shift: ShiftRow) => void;
  /** Every shift in the list, or the 10 newest. */
  all: boolean;
  onAll: (all: boolean) => void;
}) {
  const more = useRef<HTMLButtonElement>(null);
  const usual = usualHours(shifts);
  const inSentence = label.charAt(0).toLowerCase() + label.slice(1);
  // The leaderboard lists only officers with tickets in its range, but an old or edited link can
  // open one with none: say so and offer every shift they have.
  if (totals.tickets === 0) {
    return (
      <EmptyState
        variant="no-results"
        align="start"
        title={`No tickets in the ${inSentence}`}
        description={lastDay ? `Officer ${officer}'s latest shift was ${dayText(lastDay)}.` : undefined}
        primaryAction={{ label: "See all their shifts", href: `/?officer=${officer}&range=all` }}
      />
    );
  }
  const newest = [...shifts].reverse();
  const listed = all ? newest : newest.slice(0, SHOWN_SHIFTS);
  const toggle = () => {
    onAll(!all);
    // Folding the list back up keeps the button in view, not the empty space under it.
    if (all) requestAnimationFrame(() => more.current?.scrollIntoView({ block: "nearest" }));
  };
  return (
    <>
      <div className="flex flex-col gap-2">
        <Figures
          items={[
            [totals.tickets === 1 ? "Ticket" : "Tickets", countText(totals.tickets)],
            ["In fines", dollarsText(totals.fines)],
            [totals.shifts === 1 ? "Shift" : "Shifts", countText(totals.shifts)],
          ]}
        />
        {usual && (
          <p className="text-body text-gray">
            Usually starts around {hour(usual.start)} and ends around {hour(usual.end)}
            {nextDay(usual.end)}.
          </p>
        )}
        {totals.noPoint > 0 && (
          <p className="text-meta text-gray">
            {/* "the map" stays together, so "map." never sits alone on a 320 px phone. */}
            {countText(totals.noPoint)} of the tickets {totals.noPoint === 1 ? "has" : "have"} no spot on the{" "}map.
          </p>
        )}
      </div>
      {shifts.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Shifts">
          <h3 className="text-row font-bold text-ink">Shifts</h3>
          <ShiftTimeline shifts={shifts} onOpen={onShift} label={`Officer ${officer}'s ${countWords(shifts.length, "shift")}, ${inSentence}, newest first.`} />
          <ol className="flex flex-col">
            {listed.map((s) => (
              <li key={`${s[0]}-${s[1]}`} className="border-t border-line">
                <button
                  type="button"
                  onClick={() => onShift(s)}
                  className="pn-tap-band flex min-h-11 w-full items-center gap-3 rounded-sm py-1.5 text-left focus-visible:outline-2 focus-visible:outline-blue"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-body font-semibold text-ink">{dayText(s[0])}</span>
                    <span className="text-meta text-gray">
                      {clockText(s[1])} to {clockText(s[2])}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end">
                    <b className="text-body font-bold text-ink tabular-nums">{dollarsText(s[4])}</b>
                    <span className="text-meta text-gray tabular-nums">{countWords(s[3], "ticket")}</span>
                  </span>
                  <CaretRight size={14} weight="bold" aria-hidden className="shrink-0 text-gray" />
                </button>
              </li>
            ))}
          </ol>
          {shifts.length > SHOWN_SHIFTS && (
            // The leaderboard's own button: ten, then "Show all" says how many there are.
            <button
              ref={more}
              type="button"
              onClick={toggle}
              aria-expanded={all}
              className="pn-tap-text min-h-11 self-start rounded-sm text-ctl font-semibold text-blue focus-visible:outline-2 focus-visible:outline-blue"
            >
              {all ? `Show the ${SHOWN_SHIFTS} newest` : `Show all ${countWords(shifts.length, "shift")}`}
            </button>
          )}
        </section>
      )}
    </>
  );
}

function ShiftView({
  officer,
  shift,
  shifts,
  state,
  onShift,
  picked,
  onPick,
  types,
  order,
  onOrder,
}: {
  officer: number;
  shift: ShiftRow;
  shifts: ShiftRow[];
  state: ShiftState | null;
  onShift: (shift: ShiftRow | null) => void;
  picked: number | null;
  onPick: (n: number) => void;
  types: string[];
  order: TicketOrder;
  onOrder: (order: TicketOrder) => void;
}) {
  const at = shifts.findIndex((s) => s[0] === shift[0] && s[1] === shift[1]);
  const step = (by: number) => onShift(shifts[at + by]);
  const nav = "pn-tap grid size-9 shrink-0 place-items-center rounded-sm text-ink shadow-line focus-visible:outline-2 focus-visible:outline-blue disabled:opacity-35 max-sm:size-11 pointer-coarse:size-11";
  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Earlier shift" disabled={at <= 0} onClick={() => step(-1)} className={nav}>
            <CaretLeft size={16} weight="bold" aria-hidden />
          </button>
          <h3 className="flex-1 text-center text-body font-bold text-ink">{dayText(shift[0])}</h3>
          <button type="button" aria-label="Later shift" disabled={at < 0 || at >= shifts.length - 1} onClick={() => step(1)} className={nav}>
            <CaretRight size={16} weight="bold" aria-hidden />
          </button>
        </div>
        <Figures
          items={[
            [shift[3] === 1 ? "Ticket" : "Tickets", countText(shift[3])],
            ["In fines", dollarsText(shift[4])],
          ]}
        />
        <p className="text-body text-gray">
          Shift ran about {clockText(shift[1])} to {clockText(shift[2])}
          {nextDay(shift[2])}.
        </p>
      </div>
      {state?.status === "error" ? (
        <EmptyState
          variant="error"
          align="start"
          title="This shift's tickets did not load"
          description="Check your connection and try again."
          primaryAction={{ label: "Try again", onClick: state.retry }}
        />
      ) : state?.status === "ready" ? (
        <ShiftTickets officer={officer} day={shift[0]} file={state.value} picked={picked} onPick={onPick} types={types} order={order} onOrder={onOrder} />
      ) : (
        <Waiting rows={6} />
      )}
    </>
  );
}

type Ticket = { n: number; minute: number; address: string; type: number; fine: number; onMap: boolean };

/** The shift's tickets in the order picked; "By type" groups them under each type, the most common first. */
function ordered(file: ShiftFile, order: TicketOrder): { type: number | null; tickets: Ticket[] }[] {
  // Numbered in time order, as the route's pins are: the numbers never change with the order.
  const oldest = file.tickets.map(([minute, address, type, fine, lng], i) => ({ n: i + 1, minute, address, type, fine, onMap: lng !== null }));
  const newest = [...oldest].reverse();
  if (order === "old") return [{ type: null, tickets: oldest }];
  if (order === "new") return [{ type: null, tickets: newest }];
  const groups = new Map<number, Ticket[]>();
  for (const ticket of newest) groups.set(ticket.type, [...(groups.get(ticket.type) ?? []), ticket]);
  // Ties keep the type seen first, newest first.
  return [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([type, tickets]) => ({ type, tickets }));
}

function ShiftTickets({
  officer,
  day,
  file,
  picked,
  onPick,
  types,
  order,
  onOrder,
}: {
  officer: number;
  /** The shift's start day, for the slim bar on phones. */
  day: string;
  file: ShiftFile;
  picked: number | null;
  onPick: (n: number) => void;
  types: string[];
  order: TicketOrder;
  onOrder: (order: TicketOrder) => void;
}) {
  const section = useRef<HTMLElement>(null);
  const listHead = useRef<HTMLDivElement>(null);
  useHeightVar("--list-head", listHead, section, null);
  // A pin picked on the map brings its row into view, below the bands that stay on top.
  useEffect(() => {
    if (picked !== null) section.current?.querySelector(`[data-n="${picked}"]`)?.scrollIntoView({ block: "nearest" });
  }, [picked]);
  // A new order while the list is scrolled starts the list again from its top, under the bands.
  const choose = (next: TicketOrder) => {
    const box = scroller(section.current);
    const head = listHead.current;
    if (box && head && section.current) {
      const gap = section.current.getBoundingClientRect().top - head.getBoundingClientRect().top;
      if (gap < -1) box.scrollBy({ top: gap });
    }
    onOrder(next);
  };

  const row = ({ n, minute, address, type, fine, onMap }: Ticket) => (
    <li key={n} data-n={n} className="scroll-mt-[calc(var(--card-head,0px)+var(--list-head,0px))] border-t border-line max-sm:scroll-mt-[var(--list-head,0px)]">
      <button
        type="button"
        onClick={() => onPick(n)}
        aria-pressed={picked === n}
        className={cn(
          "pn-tap-band flex min-h-11 w-full items-center gap-3 rounded-sm py-1.5 text-left focus-visible:outline-2 focus-visible:outline-blue",
          picked === n && "bg-surface",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1 text-badge font-bold text-white tabular-nums",
            picked === n ? "bg-ink" : onMap ? "bg-blue" : "bg-gray",
          )}
        >
          {n}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body font-semibold text-ink">{addressLabel(address)}</span>
          <span className="text-meta text-balance text-gray">
            {clockText(minute)} · {ticketName(types[type] ?? "")}
            {!onMap && " · not on the map"}
          </span>
        </span>
        <span className="shrink-0 text-body font-semibold text-ink tabular-nums">{dollarsText(fine)}</span>
      </button>
    </li>
  );

  return (
    <section ref={section} className="flex flex-col" aria-label="Tickets this shift">
      {/* Stays in view under the card's header while the tickets scroll, and at the top on phones (Warner's picks). */}
      <div ref={listHead} data-list-head className={cn(BAND, "top-[calc(var(--card-head,0px)-8px)] flex flex-col gap-1.5 pt-2 pb-3 max-sm:-top-2")}>
        <h3 className="text-row font-bold text-ink">
          <span className="max-sm:hidden">Tickets</span>
          {/* On phones the header scrolls away, so this bar names the officer and the day. */}
          <span className="flex items-center gap-2 sm:hidden">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-blue text-badge font-semibold text-white tabular-nums">
              {officer}
            </span>
            Officer {officer} · {shortDayText(day)}
          </span>
        </h3>
        <ChoiceGroup<TicketOrder>
          label="Sort the tickets"
          options={[
            { value: "new", label: "Newest" },
            { value: "old", label: "Oldest" },
            { value: "type", label: "By type" },
          ]}
          value={order}
          onChange={choose}
        />
      </div>
      {ordered(file, order).map((group) =>
        group.type === null ? (
          <ol key="all" className="flex flex-col">
            {group.tickets.map(row)}
          </ol>
        ) : (
          <div key={group.type} className="flex flex-col">
            <h4 className="pt-3 pb-1 text-meta font-semibold text-gray">
              {ticketName(types[group.type] ?? "")} ({countText(group.tickets.length)})
            </h4>
            <ol className="flex flex-col">{group.tickets.map(row)}</ol>
          </div>
        ),
      )}
    </section>
  );
}

