"use client";

/**
 * The whole city first: how much Chicago made in parking tickets over the last day, 3 days, or
 * 7 days. Hovering the line steps through the three; a tap or Enter on the dates does the same.
 * Under it, how many tickets officers usually write in this hour, and how much history is behind
 * every number, with the door to how it all works. Phones keep only the count and the door, so the
 * percent for the visitor's spot still fits on the first screen; the door holds the rest.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { MorphingText } from "@/features/shared/components/ui/morphing-text";
import { cn } from "@/lib/cn";
import type { ChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { useParkDataContext } from "../context/park-data";
import { aboutText, countText, dollarsText, usualPerHour, windowLabel } from "../lib/city";
import { dayText, monthDay } from "../lib/format";

const STEP_MS = 2200;

type Props = { now: ChicagoNow | null; onHowItWorks: () => void };

function HowButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-my-2 min-h-9 font-semibold text-blue focus-visible:outline-2 focus-visible:outline-blue max-sm:min-h-11",
        className,
      )}
    >
      How does this work?
    </button>
  );
}

export function CityHeadline({ now, onHowItWorks }: Props) {
  const { meta } = useParkDataContext();
  const { windows, tickets } = meta.city;
  const [index, setIndex] = useState(0);
  const timer = useRef<number | null>(null);

  const today = now?.day ?? null;
  const labels = useMemo(() => windows.map((w) => `${windowLabel(w, today)}.`), [windows, today]);
  const amounts = useMemo(() => windows.map((w) => dollarsText(w.fines)), [windows]);
  const counts = useMemo(() => windows.map((w) => countText(w.tickets)), [windows]);

  const next = () => setIndex((i) => (i + 1) % windows.length);
  const stop = () => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
  };
  const start = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || timer.current !== null) return;
    next();
    timer.current = window.setInterval(next, STEP_MS);
  };
  useEffect(() => stop, []);

  const rate = now ? usualPerHour(meta, now.day, now.minute) : null;
  const about = rate === null ? null : aboutText(rate);

  return (
    <section aria-label="Parking tickets across Chicago" className="flex flex-col gap-1">
      <h1 className="text-title font-bold text-ink" onPointerEnter={start} onPointerLeave={stop}>
        <span className="sr-only">
          Chicago made {amounts[index]} in parking tickets {labels[index]}
        </span>
        <span aria-hidden>Chicago made </span>
        <MorphingText texts={amounts} index={index} className="text-blue" />
        {/* A fixed break, so the sentence never re-wraps while the numbers change. */}
        <br aria-hidden />
        <span aria-hidden>in parking tickets </span>
        <button
          type="button"
          onClick={next}
          aria-label={`Show tickets ${labels[(index + 1) % labels.length].slice(0, -1)}`}
          className="rounded-sm focus-visible:outline-2 focus-visible:outline-blue"
        >
          <MorphingText texts={labels} index={index} className="text-blue" />
        </button>
      </h1>
      <p className="text-meta text-gray">
        <span className="sr-only">That&rsquo;s {counts[index]} tickets.</span>
        <span aria-hidden>That&rsquo;s </span>
        <MorphingText texts={counts} index={index} />
        <span aria-hidden> tickets.</span>
        {rate !== null && (
          <span className="max-sm:hidden">
            {about ? ` Right now officers usually write ${about} an hour.` : " Right now officers usually write almost none."}
          </span>
        )}{" "}
        <HowButton onClick={onHowItWorks} className="sm:hidden" />
      </p>
      <p className="text-meta text-gray max-sm:hidden">
        I read all {countText(tickets)} tickets from {monthDay(meta.history.first)} to {dayText(meta.history.last)}.{" "}
        <HowButton onClick={onHowItWorks} />
      </p>
    </section>
  );
}
