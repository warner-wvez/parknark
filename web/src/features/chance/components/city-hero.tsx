"use client";

/**
 * The city line as the opening screen's large tile. It reads as one sentence, split so both
 * numbers are figures the eye lands on: "In the last 30 days, Chicago made $7,132,447 in parking
 * tickets. That's 91,841 tickets." The window on top switches on its own (or on a tap), and both
 * figures spring to the new window. Below them, the fines of each day as a field of dots that can
 * be read day by day, how many tickets officers usually write right now, and the door to where
 * the money comes from. How it works opens from the "i" by the close button.
 * The corner banner shows the same rotation in one compact line once the screen closes.
 */
import { ArrowRight } from "@phosphor-icons/react";
import Link from "next/link";
import { useMemo, type CSSProperties, type ReactNode } from "react";
import { DitherLine } from "@/features/shared/components/charts/dither-line";
import { AnimatedNumber } from "@/features/shared/components/ui/animated-number";
import { MorphingText } from "@/features/shared/components/ui/morphing-text";
import type { ChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { cn } from "@/lib/cn";
import { useParkDataContext } from "../context/park-data";
import type { CityRotation } from "../hooks/use-city-rotation";
import { aboutText, countText, dollarsText, usualPerHour, windowLabel } from "../lib/city";
import { monthDay, sentenceCase, shortDayText } from "../lib/format";

// How wide one character of a figure is, as a share of the font size (tabular digits, bold),
// with a little room to spare. Sizes both figures so together they fill the tile's width.
const CHAR_EM = 0.56;

type Props = { now: ChicagoNow | null; rotation: CityRotation };

function Figure({ before, value, after, className }: { before: string; value: ReactNode; after: string; className: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-row font-semibold text-gray">{before}</span>
      <span className={cn("leading-[1.05] font-bold tracking-tight whitespace-nowrap", className)}>{value}</span>
      <span className="text-row font-semibold text-ink">{after}</span>
    </span>
  );
}

export function CityHero({ now, rotation }: Props) {
  const { meta, highlights } = useParkDataContext();
  const { windows, index, amounts, counts } = rotation;
  const heads = useMemo(() => windows.map((w) => `${sentenceCase(windowLabel(w))},`), [windows]);
  const rate = now ? usualPerHour(meta, now.day, now.minute) : null;
  const about = rate === null ? null : aboutText(rate);
  if (windows.length === 0) return null;

  // The figures sit side by side on every screen, sized so together they fill the tile's width.
  // On a phone that keeps the headline short, so the search lands on the first screen (Warner's
  // pick, 2026-12-05).
  const amountChars = Math.max(...amounts.map((a) => a.length));
  const countChars = Math.max(...counts.map((c) => c.length));
  const sizes = {
    "--figure-side": `min(calc((100cqw - 2rem) / ${((amountChars + countChars) * CHAR_EM).toFixed(2)}), 104px)`,
  } as CSSProperties;
  const figure = "text-[length:var(--figure-side)]";
  const daily = highlights.daily;

  return (
    <section
      aria-label="Parking tickets across Chicago"
      className="flex min-h-0 flex-1 flex-col gap-3"
      onPointerEnter={(e) => e.pointerType === "mouse" && rotation.hold(true)}
      onPointerLeave={() => rotation.hold(false)}
      onFocus={() => rotation.hold(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && rotation.hold(false)}
    >
      <h1 className="flex flex-col gap-2">
        <span className="sr-only select-none">
          {heads[index]} Chicago made {amounts[index]} in parking tickets. That&rsquo;s {counts[index]} tickets.
        </span>
        <span className="text-title font-bold">
          <button
            type="button"
            onClick={rotation.pick}
            aria-label={`Show tickets ${windowLabel(windows[(index + 1) % windows.length])}`}
            // 44 px tall, the tap rule on phones; the words keep their size.
            className="pn-tap-text inline-flex min-h-11 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-blue"
          >
            <MorphingText texts={heads} index={index} className="text-blue-deep" />
          </button>
        </span>
        <span aria-hidden className="grid grid-cols-[auto_auto] justify-start gap-x-5 gap-y-2 [container-type:inline-size] sm:gap-x-8" style={sizes}>
          <Figure
            before="Chicago made"
            value={
              <>
                $<AnimatedNumber value={windows[index].fines} />
              </>
            }
            after="in parking tickets."
            className={cn(figure, "text-green-deep")}
          />
          <Figure before="That's" value={<AnimatedNumber value={windows[index].tickets} />} after="tickets." className={cn(figure, "text-ink")} />
        </span>
      </h1>
      <DitherLine
        values={daily.map((d) => d.fines)}
        readings={daily.map((d) => `${shortDayText(d.day)}: ${dollarsText(d.fines)}, ${countText(d.tickets)} tickets`)}
        label="Fines written each day."
        caption={`Fines written each day, ${monthDay(daily[0].day)} to ${monthDay(daily.at(-1)!.day)}.`}
      />
      {/* Left off phones to keep the headline short; the hours tile carries when officers write. */}
      {about && <p className="text-meta text-gray max-sm:hidden">Right now officers usually write {about} tickets an hour.</p>}
      <p className="flex flex-wrap items-center gap-x-4 text-ctl font-semibold">
        <Link href="/data#money" className="pn-tap-text inline-flex min-h-11 items-center gap-1 text-blue-deep focus-visible:outline-2 focus-visible:outline-blue">
          See where the money comes from
          <ArrowRight size={14} weight="bold" aria-hidden />
        </Link>
      </p>
    </section>
  );
}
