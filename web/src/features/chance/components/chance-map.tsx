"use client";

/**
 * The home screen: the Illinois map with the search and card panel over it. Holds the card's
 * state, works out the numbers once, and hands each part only what it shows.
 */
import { useMemo, useRef, useState } from "react";
import { useChicagoNow } from "@/features/shared/hooks/use-chicago-now";
import { useParkDataContext } from "../context/park-data";
import { useCardState } from "../hooks/use-card-state";
import { useBlock } from "../hooks/use-block";
import { useCitywide } from "../hooks/use-citywide";
import { useExampleSpot } from "../hooks/use-example-spot";
import { useUrlState } from "../hooks/use-url-state";
import { useChance } from "../hooks/use-chance";
import { hasBusyNeighbor, isoOfOffset } from "../lib/chance";
import { clockText, dayText, ticketName } from "../lib/format";
import { ChanceCard } from "./chance-card";
import { CityHeadline } from "./city-headline";
import { HowItWorks } from "./how-it-works";
import { SearchBox } from "./search-box";
import { StartHint } from "./start-hint";
import { TicketMap, type MapPoint } from "./ticket-map";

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

  const day = state.when.mode === "now" ? (now?.day ?? null) : state.when.day;
  const start = state.when.mode === "now" ? (now?.minute ?? null) : state.when.start;
  const blockState = useBlock(state.spot, meta, example);
  const block = blockState?.status === "ready" ? blockState.block : null;
  const addressIndex = block && state.spot?.kind === "address" ? block.addresses.indexOf(state.spot.label) : -1;
  const lonely = block !== null && day !== null && !hasBusyNeighbor(meta, block, day);
  const citywide = useCitywide(meta, day, lonely);
  const result = useChance(meta, block, addressIndex >= 0 ? addressIndex : null, day, start, state.stay, citywide);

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
      <aside
        ref={panelRef}
        aria-label="Ticket chance"
        className="absolute z-10 flex flex-col overflow-hidden rounded-md bg-white shadow-raised max-sm:right-2 max-sm:bottom-[112px] max-sm:left-2 max-sm:max-h-[55dvh] sm:top-3 sm:left-3 sm:max-h-[calc(100dvh-24px-112px)] sm:w-[380px]"
      >
        <div className="flex shrink-0 flex-col gap-3 p-4 pb-2">
          <CityHeadline now={now} onHowItWorks={() => setHowOpen(true)} />
          <SearchBox onPick={pick} />
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-2 pb-4">
          {state.spot ? (
            <ChanceCard
              spot={state.spot}
              blockState={blockState}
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
      {/* After the panel, so the keyboard reaches the search and the card before the map. */}
      <TicketMap mapKey={mapKey} focus={block?.center ?? state.spot?.center ?? null} points={points} panelRef={panelRef} />
      <HowItWorks open={howOpen} onClose={() => setHowOpen(false)} />
    </main>
  );
}
