"use client";

/**
 * One officer's card on the map page (Warner's picks, 2026-12-05: "Their totals, then a list of
 * shifts", Ora's range card, with the Unovis shift timeline on top of the shifts). It opens on the
 * officer's totals for the range, with every ticket as a dot on the map; a tap on a shift (its bar
 * or its row) opens that shift: its figures and its tickets, newest first, numbered in time order
 * as the pins of its route are. Walz's timing: the frame shows at once with the officer's number,
 * and the numbers fill in when the file arrives.
 */
import { CaretLeft, CaretRight, X } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useEffectEvent, useRef } from "react";
import { clockText, countText, countWords, dayText, dollarsText, monthDay, ticketName, addressLabel } from "@/features/shared/lib/format";
import type { RangeKey } from "@/features/shared/types/published";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/vendor/uistacks/empty-state";
import { Skeleton } from "@/vendor/uistacks/skeleton";
import type { OfficerState, ShiftState } from "../hooks/use-officer";
import { officerTotals, rangeFirst, shiftsFrom, usualHours } from "../lib/officer-view";
import type { ShiftFile, ShiftRow } from "../types";
import { ShiftTimeline } from "./shift-timeline";

/** "6 PM", or "6:30 PM" off the hour. */
const hour = (minute: number) => clockText(minute).replace(":00", "");
const nextDay = (minute: number) => (minute >= 1440 ? " the next day" : "");

type Props = {
  officer: number;
  range: RangeKey;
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

export function OfficerCard({ officer, range, state, shift, shiftState, onShift, picked, onPick, onClose, types }: Props) {
  const reduceMotion = useReducedMotion();
  const card = useRef<HTMLElement>(null);
  // Opening a shift, or going back to all shifts, starts at the top of the card.
  const shiftKey = shift ? `${shift[0]}-${shift[1]}` : null;
  useEffect(() => {
    scroller(card.current)?.scrollTo({ top: 0 });
  }, [shiftKey]);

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
      <header className="flex items-start justify-between gap-2">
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
            <p className="min-h-[1lh] text-meta text-gray">{label}</p>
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
          shift={shift}
          shifts={shiftsFrom(ready.file, rangeFirst(ready.board, range))}
          state={shiftState}
          onShift={onShift}
          picked={picked}
          onPick={onPick}
          types={types}
        />
      ) : (
        <RangeView
          officer={officer}
          label={label ?? ""}
          shifts={shiftsFrom(ready.file, rangeFirst(ready.board, range))}
          totals={officerTotals(ready.file, range)}
          lastDay={ready.file.shifts.at(-1)?.[0] ?? null}
          onShift={onShift}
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
}: {
  officer: number;
  label: string;
  shifts: ShiftRow[];
  totals: ReturnType<typeof officerTotals>;
  /** The day the officer's latest shift started, in any range. */
  lastDay: string | null;
  onShift: (shift: ShiftRow) => void;
}) {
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
            {countText(totals.noPoint)} of the tickets {totals.noPoint === 1 ? "has" : "have"} no spot on the map.
          </p>
        )}
      </div>
      {shifts.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Shifts">
          <h3 className="text-row font-bold text-ink">Shifts</h3>
          <ShiftTimeline shifts={shifts} onOpen={onShift} label={`Officer ${officer}'s ${countWords(shifts.length, "shift")}, ${inSentence}, newest first.`} />
          <ol className="flex flex-col">
            {[...shifts].reverse().map((s) => (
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
        </section>
      )}
    </>
  );
}

function ShiftView({
  shift,
  shifts,
  state,
  onShift,
  picked,
  onPick,
  types,
}: {
  shift: ShiftRow;
  shifts: ShiftRow[];
  state: ShiftState | null;
  onShift: (shift: ShiftRow | null) => void;
  picked: number | null;
  onPick: (n: number) => void;
  types: string[];
}) {
  const at = shifts.findIndex((s) => s[0] === shift[0] && s[1] === shift[1]);
  const step = (by: number) => onShift(shifts[at + by]);
  const nav = "pn-tap grid size-9 shrink-0 place-items-center rounded-sm text-ink shadow-line focus-visible:outline-2 focus-visible:outline-blue disabled:opacity-35 max-sm:size-11 pointer-coarse:size-11";
  return (
    <>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onShift(null)}
          className="pn-tap-text -my-1 inline-flex min-h-9 items-center gap-1 self-start text-ctl font-semibold text-blue-deep focus-visible:outline-2 focus-visible:outline-blue max-sm:min-h-11 pointer-coarse:min-h-11"
        >
          <CaretLeft size={14} weight="bold" aria-hidden />
          All shifts
        </button>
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
        <ShiftTickets file={state.value} picked={picked} onPick={onPick} types={types} />
      ) : (
        <Waiting rows={6} />
      )}
    </>
  );
}

function ShiftTickets({ file, picked, onPick, types }: { file: ShiftFile; picked: number | null; onPick: (n: number) => void; types: string[] }) {
  const list = useRef<HTMLOListElement>(null);
  // A pin picked on the map brings its row into view.
  useEffect(() => {
    if (picked !== null) list.current?.querySelector(`[data-n="${picked}"]`)?.scrollIntoView({ block: "nearest" });
  }, [picked]);
  return (
    <section className="flex flex-col gap-2" aria-label="Tickets this shift">
      <h3 className="text-row font-bold text-ink">Tickets, newest first</h3>
      <ol ref={list} className="flex flex-col">
        {file.tickets
          .map((t, i) => [t, i + 1] as const)
          .reverse()
          .map(([[minute, address, type, fine, lng], n]) => (
            <li key={n} data-n={n} className="border-t border-line">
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
                    picked === n ? "bg-ink" : lng === null ? "bg-gray" : "bg-blue",
                  )}
                >
                  {n}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body font-semibold text-ink">{addressLabel(address)}</span>
                  <span className="text-meta text-balance text-gray">
                    {clockText(minute)} · {ticketName(types[type] ?? "")}
                    {lng === null && " · not on the map"}
                  </span>
                </span>
                <span className="shrink-0 text-body font-semibold text-ink tabular-nums">{dollarsText(fine)}</span>
              </button>
            </li>
          ))}
      </ol>
    </section>
  );
}
