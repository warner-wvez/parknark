"use client";

/**
 * The home screen: the Illinois map with the search and card panel over it. Holds the card's
 * state, works out the numbers once, and hands each part only what it shows.
 */
import { useMemo, useRef, useState } from "react";
import { useChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { GlassEffect } from "@/features/shared/components/ui/glass-effect";
import { useParkDataContext } from "../context/park-data";
import { useCardState } from "../hooks/use-card-state";
import { useBlock } from "../hooks/use-block";
import { useCitywide } from "../hooks/use-citywide";
import { useExampleSpot } from "../hooks/use-example-spot";
import { useNearby } from "../hooks/use-nearby";
import { useUrlState } from "../hooks/use-url-state";
import { useChance } from "../hooks/use-chance";
import { hasBusyNeighbor, isoOfOffset } from "../lib/chance";
import { addressLabel, clockText, dayText, ticketName } from "../lib/format";
import { ChanceCard } from "./chance-card";
import { shadeOf } from "./nearby-row";
import { CityHeadline } from "./city-headline";
import { HowItWorks } from "./how-it-works";
import { SearchBox } from "./search-box";
import { StartHint } from "./start-hint";
import { TicketMap, type MapPoint, type ShadedPoint } from "./ticket-map";

const DEFAULT_STAY = 60;

export function ChanceMap() {
  const { meta, example, mapKey } = useParkDataContext();
  const exampleSpot = useExampleSpot(example);
  const [state, dispatch] = useCardState(DEFAULT_STAY, exampleSpot);
  const limits = useMemo(() => ({ min: meta.min_minutes, step: meta.step_minutes }), [meta]);
  useUrlState(state, dispatch, DEFAULT_STAY, limits);
  const [howOpen, setHowOpen] = useState(false);
  const now = useChicagoNow(meta.step_minutes);
  const panelRef = useRef<HTMLElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);

  const day = state.when.mode === "now" ? (now?.day ?? null) : state.when.day;
  const start = state.when.mode === "now" ? (now?.minute ?? null) : state.when.start;
  const blockState = useBlock(state.spot, meta, example);
  const block = blockState?.status === "ready" ? blockState.block : null;
  const addressIndex = block && state.spot?.kind === "address" ? block.addresses.indexOf(state.spot.label) : -1;
  const lonely = block !== null && day !== null && !hasBusyNeighbor(meta, block, day);
  const citywide = useCitywide(meta, day, lonely);
  const result = useChance(meta, block, addressIndex >= 0 ? addressIndex : null, day, start, state.stay, citywide);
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

  const pick = (spot: NonNullable<typeof state.spot>) => dispatch({ type: "pick", spot });

  return (
    <main className="relative h-dvh w-full overflow-hidden">
      {/*
        The banner and the panel stack down the screen with the map showing around them. On a
        phone the banner sits at the top and the panel at the bottom; on a computer the panel
        hangs under the banner on the left, and the banner stops short of the zoom buttons.
      */}
      <div className="pointer-events-none absolute inset-x-2 top-2 bottom-[112px] z-10 flex flex-col gap-2 sm:top-3 sm:right-14 sm:left-3 sm:gap-3">
        <div ref={bannerRef} className="pointer-events-auto shrink-0 sm:self-start">
          <GlassEffect frost="text" className="flex-col rounded-md px-4 py-3 font-normal">
            <CityHeadline now={now} onHowItWorks={() => setHowOpen(true)} />
          </GlassEffect>
        </div>
        <aside
          ref={panelRef}
          aria-label="Ticket chance"
          className="pointer-events-auto flex min-h-0 flex-col overflow-hidden rounded-md bg-white shadow-raised max-sm:mt-auto max-sm:max-h-[45dvh] sm:w-[380px]"
        >
          <div className="shrink-0 p-4 pb-2">
            <SearchBox onPick={pick} />
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-2 pb-4">
            {state.spot ? (
              <ChanceCard
                spot={state.spot}
                blockState={blockState}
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
            ) : (
              <StartHint onPick={pick} />
            )}
          </div>
        </aside>
      </div>
      {/* After the panel, so the keyboard reaches the search and the card before the map. */}
      <TicketMap mapKey={mapKey} focus={block?.center ?? state.spot?.center ?? null} points={points} nearby={nearbyPoints} panelRef={panelRef} bannerRef={bannerRef} />
      <HowItWorks open={howOpen} onClose={() => setHowOpen(false)} />
    </main>
  );
}
