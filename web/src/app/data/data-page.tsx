"use client";

/**
 * The Data page's composition (the route composes; features/stats and features/officers hold the
 * parts). One range picker on top scopes every number below it: the last 7 or 30 days in the
 * files, or all of them. The home screen links to each section by its id and can pick the range
 * with ?range=.
 *
 * Warner's picks (2026-12-06): totals first, under a two-sentence paragraph with the comparison
 * (pick 2 B, pick 3 A); then the opening grid's order: what for, where, officers, when, each day
 * (pick 1 C); each section a bold topic title, then its finding in one sentence, then the gray line
 * that says what is counted (pick 6 A); the week heatmap stays (pick 5 A). Second City's margins and
 * grid (pick 4 A, and his "follow the same margin style"): a column up to 1,280 px with 32 px sides
 * (16 px under 768 px), sections 24 px apart, totals 1, 2 or 4 across, and what for beside where
 * from 1,280 px.
 */
import { useState, useSyncExternalStore } from "react";
import { OfficerBoard } from "@/features/officers/components/officer-board";
import { boardRows } from "@/features/officers/lib/board";
import type { OfficersFile } from "@/features/officers/types";
import { SideNav } from "@/features/nav/components/side-nav";
import { ChoiceGroup } from "@/features/shared/components/ui/choice-group";
import { SectionBoundary } from "@/features/shared/components/ui/section-boundary";
import { countText, dayText, monthDay } from "@/features/shared/lib/format";
import { dayFines, dayTickets, type Meta, type RangeKey, type StatsFile } from "@/features/shared/types/published";
import { BusiestBlocks } from "@/features/stats/components/busiest-blocks";
import { DailyFines } from "@/features/stats/components/daily-fines";
import { MoneyTiles } from "@/features/stats/components/money-tiles";
import { TypeBars } from "@/features/stats/components/type-bars";
import { WeekHeatmap } from "@/features/stats/components/week-heatmap";
import { rangeDays, rangeLabel, totals, typeTotals, weekHours } from "@/features/stats/lib/range";
import { comparison, findings, summaryWords } from "@/features/stats/lib/summary";

function subscribeNever() {
  return () => undefined;
}

function rangeFromUrl(): RangeKey | null {
  const value = new URLSearchParams(window.location.search).get("range");
  return value === "7" || value === "30" || value === "all" ? value : null;
}

/** A section's title, its finding in one sentence, and the gray line that says what is counted. */
function SectionHead({ id, title, finding, counted }: { id: string; title: string; finding: string | null; counted?: string }) {
  return (
    <>
      {/* scroll-mt: room for the sticky range picker when a link from the home screen jumps here. */}
      <h2 id={id} className="scroll-mt-24 text-title font-bold text-ink">
        {title}
      </h2>
      {finding && <p className="text-row text-ink">{finding}</p>}
      {counted && <p className="text-meta text-gray">{counted}</p>}
    </>
  );
}

export function DataPage({ meta, stats, officers }: { meta: Meta; stats: StatsFile; officers: OfficersFile }) {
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
  const summary = summaryWords(stats, meta, range);
  const found = findings(stats, meta, range, boardRows(officers, range, "fines").officers[0]);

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
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 pt-10 pb-24 sm:pb-10 md:px-8">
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

        {/* The band spans the column, so nothing scrolls past half hidden beside it; the buttons keep
            their own width from tablets up, as the leaderboard's switch does. */}
        <div className="sticky top-0 z-10 -mx-4 bg-white/95 px-4 py-2 md:-mx-8 md:px-8">
          <div className="sm:w-fit">
            <ChoiceGroup
              label="Time range"
              options={offered.map((r) => ({ value: r, label: rangeLabel(r, meta) }))}
              value={range}
              onChange={pick}
            />
          </div>
        </div>

        <section id="money" aria-label="How much was written" className="flex scroll-mt-24 flex-col gap-3">
          {/* 75 characters a line at most (his pick): 1ch is the width of a "0", wider than the average
              letter, so 75ch held 95 to 100 characters. 56ch holds 75 at most in every range (measured). */}
          {/* Polite: a screen reader hears the new paragraph when the range changes. */}
          <p className="max-w-[56ch] text-row text-ink" aria-live="polite">
            {summary.map((w, i) => (typeof w === "string" ? w : <b key={i}>{w.b}</b>))}
          </p>
          <MoneyTiles totals={sum} />
        </section>

        <div className="grid grid-cols-1 gap-x-4 gap-y-6 xl:grid-cols-2">
          <section className="flex min-w-0 flex-col gap-3">
            <SectionHead id="what-for" title="What people were ticketed for" finding={found.whatFor} />
            <SectionBoundary name="this chart">
              <TypeBars types={types} total={sum.known} />
            </SectionBoundary>
          </section>

          <section className="flex min-w-0 flex-col gap-3">
            <SectionHead
              id="where"
              title="The busiest blocks"
              finding={found.where}
              counted={`Most tickets, ${inSentence}. Each opens its own chance on the map.`}
            />
            <SectionBoundary name="this list">
              <BusiestBlocks blocks={stats.blocks[range] ?? []} />
            </SectionBoundary>
          </section>
        </div>

        <section className="flex flex-col gap-3">
          <SectionHead
            id="officers"
            title={"The officers who wrote the most"}
            finding={found.officers}
            counted={`Ranked by fines or tickets, ${inSentence}. Each officer goes by a made-up number, never a badge number. Tap one to see their tickets on the map.`}
          />
          <SectionBoundary name="this list">
            <OfficerBoard file={officers} range={range} />
          </SectionBoundary>
        </section>

        <section className="flex flex-col gap-3">
          <SectionHead
            id="when"
            title="When officers write tickets"
            finding={found.when}
            counted={`Tickets in each hour on an average day, ${inSentence}, city holidays left out. Darker means more.`}
          />
          <SectionBoundary name="this chart">
            <WeekHeatmap grid={week.grid} days={week.days} label={`Tickets in each hour of each day of the week, ${inSentence}`} />
          </SectionBoundary>
        </section>

        <section className="flex flex-col gap-3">
          <SectionHead id="each-day" title="Fines written each day" finding={found.eachDay} />
          <SectionBoundary name="this chart">
            <DailyFines
              all={stats.days.map((d) => ({ day: d.day, fines: dayFines(d), tickets: dayTickets(d) }))}
              first={days[0].day}
              last={days[days.length - 1].day}
              before={comparison(stats, range)?.first}
              holidays={meta.holidays}
              label={`Fines written each day, ${inSentence}`}
            />
          </SectionBoundary>
        </section>
      </div>
    </main>
  );
}
