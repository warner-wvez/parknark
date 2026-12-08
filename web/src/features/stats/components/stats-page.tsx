"use client";

/**
 * The Data page: one range picker on top scopes every number below it (the last 7 or 30 days in
 * the files, or all of them): how much was written (totals and a daily line), what for (ranked
 * bars), when (a week heatmap), and where (the busiest blocks). The bento tiles
 * on the home screen link to each section by its id, and can pick the range with ?range=.
 */
import { useState, useSyncExternalStore } from "react";
import { OfficerBoard } from "@/features/officers/components/officer-board";
import type { OfficersFile } from "@/features/officers/types";
import { ChoiceGroup } from "@/features/shared/components/ui/choice-group";
import { SectionBoundary } from "@/features/shared/components/ui/section-boundary";
import { countText, dayText, monthDay } from "@/features/shared/lib/format";
import { dayFines, dayTickets, type Meta, type RangeKey, type StatsFile } from "@/features/shared/types/published";
import { rangeDays, rangeLabel, totals, typeTotals, weekHours } from "../lib/range";
import { BusiestBlocks } from "./busiest-blocks";
import { DailyFines } from "./daily-fines";
import { MoneyTiles } from "./money-tiles";
import { TypeBars } from "./type-bars";
import { WeekHeatmap } from "./week-heatmap";
import { SideNav } from "@/features/nav/components/side-nav";

function subscribeNever() {
  return () => undefined;
}

function rangeFromUrl(): RangeKey | null {
  const value = new URLSearchParams(window.location.search).get("range");
  return value === "7" || value === "30" || value === "all" ? value : null;
}

function Heading({ id, children }: { id: string; children: string }) {
  return (
    // Room for the sticky range picker when a link from the home screen jumps here.
    <h2 id={id} className="scroll-mt-24 text-title font-bold text-ink">
      {children}
    </h2>
  );
}

export function StatsPage({ meta, stats, officers }: { meta: Meta; stats: StatsFile; officers: OfficersFile }) {
  const fromUrl = useSyncExternalStore(subscribeNever, rangeFromUrl, () => null);
  const [picked, setPicked] = useState<RangeKey | null>(null);
  const offered = (["7", "30", "all"] as RangeKey[]).filter((r) => r === "all" || stats.days.length >= Number(r));
  const range = picked ?? (fromUrl && offered.includes(fromUrl) ? fromUrl : offered[0]);

  // About a hundred days of numbers: cheap enough to add up on every render.
  const days = rangeDays(stats, range);
  const sum = totals(days);
  const types = typeTotals(days, meta);
  const week = weekHours(days, meta);
  const label = rangeLabel(range, meta);
  // "since Aug 8" or "last 7 days" mid-sentence: only the first letter drops to lowercase.
  const inSentence = label.charAt(0).toLowerCase() + label.slice(1);

  const pick = (next: RangeKey) => {
    setPicked(next);
    window.history.replaceState(null, "", `?range=${next}${window.location.hash}`);
  };

  return (
    // scroll-pt: a link the keyboard reaches scrolls into view below the sticky range picker, not under it.
    // relative: the rows' screen-reader labels (sr-only, absolute) stay inside this scroller. Without
    // it they hung off the page itself, ~2,800 px below the last row, and a swipe past the end
    // scrolled the page into blank white (found 2026-12-07).
    <main className="relative h-dvh scroll-pt-20 overflow-y-auto bg-white">
      <div className="mx-auto flex w-full max-w-[880px] flex-col gap-10 px-4 pt-10 pb-24 sm:pb-10">
        <header className="flex flex-col gap-2">
          {/* Home and Data on tablets and computers, above the title (Warner's pick, 2026-12-07), the
              map panel's component at its size there; phones have the tab bar. */}
          <SideNav className="mb-4 max-sm:hidden sm:w-[348px]" />
          <h1 className="text-time font-bold text-ink">Chicago&rsquo;s parking tickets</h1>
          <p className="text-body text-gray">
            From all {countText(stats.days.reduce((n, d) => n + dayTickets(d), 0))} tickets written from{" "}
            {monthDay(meta.history.first)} to {dayText(meta.history.last)}. Fines are as written on the ticket, not
            money collected.
          </p>
        </header>

        <div className="sticky top-0 z-10 -mx-4 bg-white/95 px-4 py-2 sm:w-fit">
          <ChoiceGroup
            label="Time range"
            options={offered.map((r) => ({ value: r, label: rangeLabel(r, meta) }))}
            value={range}
            onChange={pick}
          />
        </div>

        <section className="flex flex-col gap-4">
          <Heading id="money">How much was written</Heading>
          <MoneyTiles totals={sum} />
          <h3 className="text-row font-semibold text-ink">Fines written each day</h3>
          <SectionBoundary name="this chart">
            <DailyFines
              all={stats.days.map((d) => ({ day: d.day, fines: dayFines(d), tickets: dayTickets(d) }))}
              first={days[0].day}
              last={days[days.length - 1].day}
              holidays={meta.holidays}
              label={`Fines written each day, ${inSentence}`}
            />
          </SectionBoundary>
        </section>

        <section className="flex flex-col gap-4">
          <Heading id="what-for">What people were ticketed for</Heading>
          <SectionBoundary name="this chart">
            <TypeBars types={types} total={sum.known} />
          </SectionBoundary>
        </section>

        <section className="flex flex-col gap-4">
          <Heading id="when">When officers write tickets</Heading>
          <p className="text-meta text-gray">
            Tickets in each hour on an average day, {inSentence}, city holidays left out. Darker means more.
          </p>
          <SectionBoundary name="this chart">
            <WeekHeatmap grid={week.grid} days={week.days} label={`Tickets in each hour of each day of the week, ${inSentence}`} />
          </SectionBoundary>
        </section>

        <section className="flex flex-col gap-4">
          <Heading id="where">The busiest blocks</Heading>
          <p className="text-meta text-gray">Most tickets, {inSentence}. Each opens its own chance on the&nbsp;map.</p>
          <SectionBoundary name="this list">
            <BusiestBlocks blocks={stats.blocks[range] ?? []} />
          </SectionBoundary>
        </section>

        <section className="flex flex-col gap-4">
          <Heading id="officers">{"The officers who wrote the\u00a0most"}</Heading>
          <p className="text-meta text-gray">
            Ranked by fines or tickets, {inSentence}. Each officer goes by a made-up number, never a badge number. Tap
            one to see their tickets on the map.
          </p>
          <SectionBoundary name="this list">
            <OfficerBoard file={officers} range={range} />
          </SectionBoundary>
        </section>
      </div>
    </main>
  );
}
