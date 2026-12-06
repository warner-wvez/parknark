"use client";

/**
 * The whole city first: how much Chicago made in parking tickets in the last 7 and 30 days. The
 * line switches between them on its own; the dollars and the count spring to each new value and the
 * days melt. It holds still while the pointer or keyboard focus is on it, stops for good once the
 * days are tapped (a way to stop moving content, WCAG 2.2.2), and never moves with reduced motion.
 * Under it, how many tickets officers usually write in this hour, and how much history is behind
 * every number, with the door to how it all works. Phones keep only the count and the door, so the
 * percent for the visitor's spot still fits on the first screen; the door holds the rest.
 */
import { MorphingText } from "@/features/shared/components/ui/morphing-text";
import { AnimatedNumber } from "@/features/shared/components/ui/animated-number";
import { cn } from "@/lib/cn";
import type { ChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { useParkDataContext } from "../context/park-data";
import type { CityRotation } from "../hooks/use-city-rotation";
import { aboutText, countText, usualPerHour } from "../lib/city";
import { dayText, monthDay } from "../lib/format";


type Props = { now: ChicagoNow | null; onHowItWorks: () => void; rotation: CityRotation };

function HowButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "pn-tap-text -my-2 min-h-9 font-semibold text-blue-deep focus-visible:outline-2 focus-visible:outline-blue max-sm:min-h-11 pointer-coarse:min-h-11",
        className,
      )}
    >
      How does this work?
    </button>
  );
}

export function CityHeadline({ now, onHowItWorks, rotation }: Props) {
  const { meta } = useParkDataContext();
  const { tickets } = meta.city;
  const { windows, index, labels, amounts, counts } = rotation;

  const rate = now ? usualPerHour(meta, now.day, now.minute) : null;
  const about = rate === null ? null : aboutText(rate);
  if (windows.length === 0) return null;

  return (
    <section
      aria-label="Parking tickets across Chicago"
      className="flex flex-col gap-1 sm:flex-row sm:items-end sm:gap-8"
      onPointerEnter={(e) => e.pointerType === "mouse" && rotation.hold(true)}
      onPointerLeave={() => rotation.hold(false)}
      onFocus={() => rotation.hold(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && rotation.hold(false)}
    >
      <h1 className="text-title font-bold text-ink">
        {/* Read aloud in place of the moving parts; select-none keeps it out of a copied line. */}
        <span className="sr-only select-none">
          Chicago made {amounts[index]} in parking tickets {labels[index]}
        </span>
        <span aria-hidden>Chicago made </span>
        <span aria-hidden className="text-green-deep">
          $<AnimatedNumber value={windows[index].fines} />
        </span>
        {/* A fixed break, so the sentence never re-wraps while the numbers change. */}
        <br aria-hidden />
        <span aria-hidden>in parking tickets </span>
        <button
          type="button"
          onClick={rotation.pick}
          aria-label={`Show tickets ${labels[(index + 1) % labels.length].slice(0, -1)}`}
          className="pn-tap-text rounded-sm focus-visible:outline-2 focus-visible:outline-blue"
        >
          <MorphingText texts={labels} index={index} className="text-blue-deep" />
        </button>
      </h1>
      <div className="flex flex-col gap-1 sm:max-w-[420px]">
        <p className="text-meta text-gray">
          <span className="sr-only select-none">That&rsquo;s {counts[index]} tickets.</span>
          <span aria-hidden>That&rsquo;s </span>
          <AnimatedNumber value={windows[index].tickets} />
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
      </div>
    </section>
  );
}
