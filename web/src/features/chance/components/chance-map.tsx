"use client";

/**
 * The home screen: the Illinois map with the search and card panel over it. Holds the card's
 * state, works out the numbers once, and hands each part only what it shows. An officer opened
 * from the Data page's leaderboard (`?officer=`) takes the card's place until it is closed.
 */
import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { Info, X } from "@phosphor-icons/react";
import { glyphFor } from "@/vendor/uistacks/expanding-search";
import { motion, useReducedMotion } from "framer-motion";
import { GlassEffect } from "@/features/shared/components/ui/glass-effect";
import { cn } from "@/lib/cn";
import { useParkDataContext } from "../context/park-data";
import { useCardState } from "../hooks/use-card-state";
import { useBlock } from "../hooks/use-block";
import { useCitywide } from "../hooks/use-citywide";
import { useCityRotation } from "../hooks/use-city-rotation";
import { useExampleSpot } from "../hooks/use-example-spot";
import { useNearby } from "../hooks/use-nearby";
import { useUrlState } from "../hooks/use-url-state";
import { useChance } from "../hooks/use-chance";
import { hasBusyNeighbor, isoOfOffset } from "../lib/chance";
import { addressLabel, clockText, dayText, ticketName } from "../lib/format";
import { ChanceCard } from "./chance-card";
import { shadeOf } from "./nearby-row";
import { CityHeadline } from "./city-headline";
import { CityHero } from "./city-hero";
import { HowItWorks } from "./how-it-works";
import { OpeningSearch } from "./opening-search";
import { OpeningTiles } from "./opening-tiles";
import { SearchBox } from "./search-box";
import { StartHint } from "./start-hint";
import { TicketMap, type MapPoint, type ShadedPoint } from "./ticket-map";
import { SectionBoundary } from "@/features/shared/components/ui/section-boundary";
import { OfficerCard } from "@/features/officers/components/officer-card";
import { useOfficerView } from "@/features/officers/hooks/use-officer-view";

const DEFAULT_STAY = 60;
const NO_POINTS: MapPoint[] = [];
const NO_SHADED: ShadedPoint[] = [];
const MOVE_MS = 550;
const MOVE_EASE = [0.22, 1, 0.36, 1] as const;
const FADE_MS = 150;

function subscribeNever() {
  return () => undefined;
}

function hasSpotInUrl(): boolean {
  const params = new URLSearchParams(window.location.search);
  return params.has("at") || params.has("officer");
}

// The opening grid's round buttons (the search, "i", close): 44 px on every device, the search box's height
// (Warner's pick, 2026-12-05), with the icon size the search's magnifier uses.
const ROUND = 44;
const GLYPH = glyphFor(ROUND);

export function ChanceMap() {
  const { meta, example, highlights, mapKey } = useParkDataContext();
  const rotation = useCityRotation(meta.city.windows);
  const exampleSpot = useExampleSpot(example);
  const [state, dispatch] = useCardState(DEFAULT_STAY, exampleSpot);
  const limits = useMemo(() => ({ min: meta.min_minutes, step: meta.step_minutes }), [meta]);
  const officer = useOfficerView();
  useUrlState(state, dispatch, DEFAULT_STAY, limits);
  const [howOpen, setHowOpen] = useState(false);
  const now = useChicagoNow(meta.step_minutes);
  const panelRef = useRef<HTMLElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  // The app opens on its own screen (the city line and the tiles); nothing else shows until it is
  // closed. A link to a spot (?at=, from a shared link or the Data page) goes straight to its card,
  // and a link to an officer (?officer=, from the leaderboard) straight to theirs.
  const deepLink = useSyncExternalStore(subscribeNever, hasSpotInUrl, () => false);
  const [closedByUser, setClosedByUser] = useState(false);
  const introOpen = !closedByUser && !deepLink;
  const reduceMotion = useReducedMotion();
  // The map moves to the block once the box has moved into the corner.
  const [settled, setSettled] = useState(false);
  // Closing runs in two steps: the tiles fade out in place, then the city line moves into the
  // corner. Fading them while the grid turns into the banner would throw them around mid-fade.
  const [closing, setClosing] = useState(false);
  const close = () => {
    if (closing || closedByUser) return;
    const fade = reduceMotion ? 0 : FADE_MS;
    setClosing(true);
    window.setTimeout(() => {
      setClosedByUser(true);
      window.setTimeout(() => setSettled(true), MOVE_MS + 50);
    }, fade);
  };
  const closeOnEscape = useEffectEvent(() => close());
  useEffect(() => {
    if (!introOpen) return;
    introRef.current?.focus();
    // Escape closes the top box only: with "How does this work?" open, it closes that first.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) closeOnEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [introOpen]);

  const day = state.when.mode === "now" ? (now?.day ?? null) : state.when.day;
  const start = state.when.mode === "now" ? (now?.minute ?? null) : state.when.start;
  const blockState = useBlock(state.spot, meta, example);
  const block = blockState?.status === "ready" ? blockState.block : null;
  const addressIndex = block && state.spot?.kind === "address" ? block.addresses.indexOf(state.spot.label) : -1;
  const lonely = block !== null && day !== null && !hasBusyNeighbor(meta, block, day);
  const city = useCitywide(meta, day, lonely);
  const result = useChance(meta, block, addressIndex >= 0 ? addressIndex : null, day, start, state.stay, city.table);
  const nearby = useNearby(meta, block, day, start, state.stay);
  const listed = useMemo(() => nearby?.slice(0, meta.nearby_ranked) ?? null, [nearby, meta]);
  // The nearby row belongs to one block's card: picking another block closes it.
  const [nearbyOpenFor, setNearbyOpenFor] = useState<string | null>(null);
  const nearbyOpen = state.spot !== null && nearbyOpenFor === state.spot.block;
  const setNearbyOpen = (open: boolean) => setNearbyOpenFor(open && state.spot ? state.spot.block : null);
  const here = result?.chance.estimate ?? null;
  const nearbyPoints = useMemo<ShadedPoint[]>(
    () =>
      nearbyOpen && listed && here !== null
        ? listed.flatMap((b) =>
            b.estimate === null
              ? []
              : [{ lat: b.center[0], lng: b.center[1], label: addressLabel(b.block), shade: shadeOf(b.estimate, here, meta.same_points) }],
          )
        : [],
    [nearbyOpen, listed, here, meta],
  );

  const points = useMemo<MapPoint[]>(
    () =>
      (result?.recent ?? []).flatMap(([d, minute, kind, , lat, lng]) =>
        lat === null || lng === null
          ? []
          : [{ lat, lng, label: `${dayText(isoOfOffset(meta, d))}, ${clockText(minute)}: ${ticketName(meta.types[kind])}` }],
      ),
    [result, meta],
  );

  // Picking a spot closes an open officer: the card shows one thing at a time.
  const pick = (spot: NonNullable<typeof state.spot>) => {
    officer.close();
    dispatch({ type: "pick", spot });
  };
  // A spot picked on the opening screen (a search result, an example, the busiest block) closes it
  // onto that spot's card.
  const pickFromOpening = (spot: NonNullable<typeof state.spot>) => {
    close();
    pick(spot);
  };
  const openBusiestBlock = () => {
    const { block, center } = highlights.busiest;
    pickFromOpening({ kind: "place", block, center, label: block });
  };
  const round = "pn-tap grid shrink-0 place-items-center rounded-full bg-white/80 text-ink shadow-raised backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue";

  return (
    <main className="relative h-dvh w-full overflow-hidden" data-intro={introOpen ? "open" : undefined}>
      {/*
        The banner and the panel stack down the screen with the map showing around them. On a
        phone the banner sits at the top and the panel at the bottom; on a computer the panel
        hangs under the banner on the left, and the banner stops short of the zoom buttons.
      */}
      <div
        ref={introRef}
        role={introOpen ? "dialog" : undefined}
        aria-modal={introOpen ? true : undefined}
        aria-label={introOpen ? "ParkNark" : undefined}
        tabIndex={introOpen ? -1 : undefined}
        className={cn(
          // z-1: above the map, below MapLibre's corner controls (z-2), so the map's credits stay in sight.
          "pointer-events-none absolute z-[1] outline-none",
          introOpen
            ? // One box holds the whole grid (Warner, 2026-12-05), a glass card (UI Stacks' Glass look,
              // theme.css) with the findings plain on it; it clears to nothing while the tiles fade
              // out, so the move to the corner is unchanged. On a computer, fixed row heights: each tile sizes its focus to
              // the tile, so a row must not shrink to fit. Six columns, so the bottom row can hold two
              // or three equal tiles. Every device starts with the same top row (the search, "i", close);
              // below it on a phone the rows fit their content: the headline, then one row per finding.
              cn(
                "inset-2 m-auto grid h-fit max-h-[calc(100%-1rem)] w-auto max-w-[960px] grid-cols-1 gap-3 overflow-y-auto rounded-md p-3 transition-[background-color,box-shadow] duration-150 sm:inset-4 sm:max-h-[calc(100%-2rem)] sm:grid-cols-6 sm:grid-rows-[auto_410px_190px] sm:p-4 sm:pt-3",
                closing ? "bg-transparent shadow-none" : "pn-glass-card",
              )
            : "inset-x-2 top-2 bottom-[112px] flex flex-col gap-2 sm:top-3 sm:right-14 sm:left-3 sm:gap-3",
        )}
      >
        {introOpen && (
          // The top row of the glass (Warner, 2026-12-05): the search at the left edge, then "i" and
          // close at the right, three round buttons of one size and look, 44 px on every device (his
          // picks). Open, the search runs right up to the "i", 12 px short of it. Above the tiles, so
          // the search's list opens over them.
          <div className={cn("pointer-events-auto relative z-10 col-span-full flex items-center gap-3 transition-opacity", closing && "opacity-0")} style={{ height: ROUND }}>
            <motion.div
              className="flex min-w-0 flex-1"
              // Second in the opening's sequence, after the city line.
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: reduceMotion ? 0 : 0.08 }}
            >
              <OpeningSearch size={ROUND} onPick={pickFromOpening} />
            </motion.div>
            <button type="button" aria-label="How does this work?" onClick={() => setHowOpen(true)} className={round} style={{ width: ROUND, height: ROUND }}>
              <Info size={GLYPH} weight="bold" aria-hidden />
            </button>
            <button type="button" aria-label="Close and see the map" onClick={close} className={round} style={{ width: ROUND, height: ROUND }}>
              <X size={GLYPH - 2} weight="bold" aria-hidden />
            </button>
          </div>
        )}
        {/*
          One element for both places: centered as the opening screen, then, once closed, it
          moves and reshapes into the banner over the search. Staying the same element keeps
          the rotating numbers going through the move.
        */}
        <motion.div
          ref={bannerRef}
          layout
          // First in the opening's sequence; the search bar and the findings follow it in.
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ layout: { duration: reduceMotion ? 0 : MOVE_MS / 1000, ease: MOVE_EASE }, default: { duration: 0.25 } }}
          className={cn("pointer-events-auto relative shrink-0 overflow-hidden rounded-md", introOpen ? "sm:col-span-4 sm:col-start-1 sm:row-start-2" : "sm:self-start")}
        >
          <GlassEffect
            className={cn("flex-col rounded-md font-normal", introOpen ? "h-full px-6 py-5" : "px-4 py-3")}
            innerClassName={introOpen ? "flex h-full flex-col justify-between gap-4" : undefined}
          >
            <motion.div
              layout="position"
              transition={{ duration: reduceMotion ? 0 : MOVE_MS / 1000, ease: MOVE_EASE }}
              className={cn(introOpen && "flex min-h-0 flex-1 flex-col")}
            >
              {introOpen ? (
                <CityHero now={now} rotation={rotation} />
              ) : (
                <CityHeadline now={now} onHowItWorks={() => setHowOpen(true)} rotation={rotation} />
              )}
            </motion.div>
          </GlassEffect>
        </motion.div>
        <OpeningTiles open={introOpen && !closing} now={now} onBusiestBlock={openBusiestBlock} />
        {!introOpen && (
          <motion.aside
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: reduceMotion ? 0 : 0.35 }}
            ref={panelRef}
            aria-label={officer.view ? `Officer ${officer.view.officer}` : "Ticket chance"}
            className="pointer-events-auto flex min-h-0 flex-col overflow-hidden rounded-md bg-white shadow-raised max-sm:mt-auto max-sm:max-h-[45dvh] sm:w-[380px]"
          >
            <div className="shrink-0 p-4 pb-2">
              <SearchBox onPick={pick} />
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-2 pb-4">
              {officer.view && officer.state ? (
                <SectionBoundary key={officer.view.officer} name="this officer's card">
                  <OfficerCard
                    officer={officer.view.officer}
                    range={officer.view.range}
                    by={officer.view.by}
                    state={officer.state}
                    shift={officer.shift}
                    shiftState={officer.shiftState}
                    onShift={officer.openShift}
                    picked={officer.picked}
                    onPick={officer.pick}
                    onClose={officer.close}
                    types={meta.types}
                  />
                </SectionBoundary>
              ) : state.spot ? (
                // Keyed by block: picking another spot draws a fresh card.
                <SectionBoundary key={state.spot.block} name="this spot's card">
                  <ChanceCard
                    spot={state.spot}
                    blockState={blockState}
                    city={city}
                    nearby={listed}
                    onNearbyToggle={setNearbyOpen}
                    example={state.example}
                    result={result}
                    when={state.when}
                    day={day}
                    start={start}
                    stay={state.stay}
                    dispatch={dispatch}
                  />
                </SectionBoundary>
              ) : (
                <StartHint onPick={pick} />
              )}
            </div>
          </motion.aside>
        )}
      </div>
      {/* After the panel, so the keyboard reaches the search and the card before the map. */}
      <SectionBoundary name="the map" align="center">
        {/* An open officer has the map to themselves: the spot's block and tickets wait until it closes. */}
        <TicketMap
          mapKey={mapKey}
          focus={officer.view ? null : (block?.center ?? state.spot?.center ?? null)}
          points={officer.view || !(settled || deepLink) ? NO_POINTS : points}
          nearby={officer.view ? NO_SHADED : nearbyPoints}
          panelRef={panelRef}
          bannerRef={bannerRef}
          officer={officer.map}
          picked={officer.picked}
          onPin={officer.pick}
        />
      </SectionBoundary>
      <HowItWorks open={howOpen} onClose={() => setHowOpen(false)} />
    </main>
  );
}
