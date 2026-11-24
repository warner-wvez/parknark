"use client";

/**
 * The whole city first: how much Chicago made in parking tickets in the last 7 and 30 days. The
 * line switches between them on its own; the dollars and the count tick to each new value and the
 * days melt. It holds still while the pointer or keyboard focus is on it, stops for good once the
 * days are tapped (a way to stop moving content, WCAG 2.2.2), and never moves with reduced motion.
 * Under it, how many tickets officers usually write in this hour, and how much history is behind
 * every number, with the door to how it all works. Phones keep only the count and the door, so the
 * percent for the visitor's spot still fits on the first screen; the door holds the rest.
 */
import { useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { MorphingText } from "@/features/shared/components/ui/morphing-text";
import { NumberTicker } from "@/features/shared/components/ui/number-ticker";
import { cn } from "@/lib/cn";
import type { ChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { useParkDataContext } from "../context/park-data";
import { aboutText, countText, dollarsText, usualPerHour, windowLabel } from "../lib/city";
import { dayText, monthDay } from "../lib/format";

// The ticker lands on the new number 2.5 s after the switch, so each value then holds for 4.5 s.
const ROTATE_MS = 7000;

/** `full`: the opening screen, stacked, every line shown even on a phone. */
type Props = { now: ChicagoNow | null; onHowItWorks: () => void; full?: boolean };

function HowButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-my-2 min-h-9 font-semibold text-blue-deep focus-visible:outline-2 focus-visible:outline-blue max-sm:min-h-11",
        className,
      )}
    >
      How does this work?
    </button>
  );
}

export function CityHeadline({ now, onHowItWorks, full = false }: Props) {
  const { meta } = useParkDataContext();
  const { windows, tickets } = meta.city;
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const reduceMotion = useReducedMotion();

  const labels = useMemo(() => windows.map((w) => `${windowLabel(w)}.`), [windows]);
  const amounts = useMemo(() => windows.map((w) => dollarsText(w.fines)), [windows]);
  const counts = useMemo(() => windows.map((w) => countText(w.tickets)), [windows]);
  const next = () => setIndex((i) => (i + 1) % windows.length);

  useEffect(() => {
    if (reduceMotion || held || stopped || windows.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % windows.length), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion, held, stopped, windows.length]);

  const rate = now ? usualPerHour(meta, now.day, now.minute) : null;
  const about = rate === null ? null : aboutText(rate);
  if (windows.length === 0) return null;

  return (
    <section
      aria-label="Parking tickets across Chicago"
      className={cn("flex flex-col gap-1", full ? "gap-3" : "sm:flex-row sm:items-end sm:gap-8")}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
    >
      <h1 className="text-title font-bold text-ink">
        {/* Read aloud in place of the moving parts; select-none keeps it out of a copied line. */}
        <span className="sr-only select-none">
          Chicago made {amounts[index]} in parking tickets {labels[index]}
        </span>
        <span aria-hidden>Chicago made </span>
        <span aria-hidden className="text-green-deep">
          $<NumberTicker value={windows[index].fines} />
        </span>
        {/* A fixed break, so the sentence never re-wraps while the numbers change. */}
        <br aria-hidden />
        <span aria-hidden>in parking tickets </span>
        <button
          type="button"
          onClick={() => {
            setStopped(true);
            next();
          }}
          aria-label={`Show tickets ${labels[(index + 1) % labels.length].slice(0, -1)}`}
          className="rounded-sm focus-visible:outline-2 focus-visible:outline-blue"
        >
          <MorphingText texts={labels} index={index} className="text-blue-deep" />
        </button>
      </h1>
      <div className="flex flex-col gap-1 sm:max-w-[420px]">
        <p className="text-meta text-gray">
          <span className="sr-only select-none">That&rsquo;s {counts[index]} tickets.</span>
          <span aria-hidden>That&rsquo;s </span>
          <NumberTicker value={windows[index].tickets} />
          <span aria-hidden> tickets.</span>
          {rate !== null && (
            <span className={cn(!full && "max-sm:hidden")}>
              {about ? ` Right now officers usually write ${about} an hour.` : " Right now officers usually write almost none."}
            </span>
          )}{" "}
          {!full && <HowButton onClick={onHowItWorks} className="sm:hidden" />}
        </p>
        <p className={cn("text-meta text-gray", !full && "max-sm:hidden")}>
          I read all {countText(tickets)} tickets from {monthDay(meta.history.first)} to {dayText(meta.history.last)}.{" "}
          <HowButton onClick={onHowItWorks} />
        </p>
      </div>
    </section>
  );
}
