"use client";

/**
 * The card for one spot. The answer comes first: the percent, with the stay and start time that
 * change it right under it, and the one count it is built on. Everything else is a closed row
 * that names what it holds, so the card stays short and the detail is one tap away.
 */
import { X } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "framer-motion";
import { useParkDataContext } from "../context/park-data";
import { EmptyState } from "@/vendor/uistacks/empty-state";
import type { BlockState } from "../hooks/use-block";
import type { CardAction, When } from "../hooks/use-card-state";
import type { CitywideState } from "../hooks/use-citywide";
import type { ChanceResult } from "../hooks/use-chance";
import { isoOfOffset } from "../lib/chance";
import { addressLabel } from "../lib/format";
import type { Spot } from "../lib/search";
import type { NearbyBlock } from "../types";
import { EvidenceList, ProofLine } from "./evidence-list";
import { PercentBlock } from "./percent-block";
import { NearbyRow } from "./nearby-row";
import { QuietHoursRow } from "./quiet-hours-row";
import { RecentTickets } from "./recent-tickets";
import { RulesList } from "./rules-list";
import { StayPicker } from "./stay-picker";
import { WhenControls } from "./when-controls";

type Props = {
  spot: Spot;
  blockState: BlockState | null;
  /** The citywide table, for a block with no busy block nearby: whether it failed and how to try again. */
  city: CitywideState;
  example: boolean;
  result: ChanceResult | null;
  when: When;
  day: string | null;
  start: number | null;
  stay: number;
  dispatch: (action: CardAction) => void;
  nearby: NearbyBlock[] | null;
  onNearbyToggle: (open: boolean) => void;
};

export function ChanceCard({ spot, blockState, city, example, result, when, day, start, stay, dispatch, nearby, onNearbyToggle }: Props) {
  const { meta } = useParkDataContext();
  const block = blockState?.status === "ready" ? blockState.block : null;
  const reduceMotion = useReducedMotion();
  const dateOf = (offset: number) => isoOfOffset(meta, offset);
  const ready = result !== null && block !== null && day !== null && start !== null;
  const waiting = blockState?.status === "loading" ? "Loading this block's tickets." : "Finding the time in Chicago.";
  const failed =
    blockState?.status === "error"
      ? { what: "This block's tickets", retry: blockState.retry }
      : ready && city.failed && result.chance.estimate === null
        ? { what: "The city's numbers for this block", retry: city.retry }
        : null;

  return (
    <motion.article
      key={`${spot.block}-${spot.label}`}
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="flex flex-col gap-4"
      aria-label={`Ticket chance at ${addressLabel(spot.label)}`}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-title font-bold text-ink">{addressLabel(spot.label)}</h2>
          {example && <p className="text-meta text-gray">Example spot. Search above for yours.</p>}
        </div>
        <button
          type="button"
          aria-label="Close this spot"
          onClick={() => dispatch({ type: "clear" })}
          className="pn-tap -mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-sm text-gray focus-visible:outline-2 focus-visible:outline-blue max-sm:size-11 pointer-coarse:size-11"
        >
          <X size={18} weight="bold" aria-hidden />
        </button>
      </header>

      <div className="flex flex-col gap-2">
        {failed ? (
          <EmptyState
            variant="error"
            align="start"
            title={`${failed.what} did not load`}
            description="Check your connection and try again."
            primaryAction={{ label: "Try again", onClick: failed.retry }}
          />
        ) : ready ? (
          <PercentBlock chance={result.chance} start={start} stay={stay} />
        ) : (
          <p className="text-body text-gray">{waiting}</p>
        )}
        <StayPicker
          quick={meta.quick_minutes}
          min={meta.min_minutes}
          step={meta.step_minutes}
          stay={stay}
          onChange={(value) => dispatch({ type: "stay", stay: value })}
        />
        <WhenControls when={when} day={day} start={start} step={meta.step_minutes} dispatch={dispatch} />
      </div>

      {ready && (
        <div className="flex flex-col">
          <ProofLine chance={result.chance} historyFirst={meta.history.first} calendar={result.calendar} start={start} stay={stay} />
          <QuietHoursRow quiet={result.quiet} group={result.chance.group} stay={stay} hours={result.hours} start={start} />
          {nearby && result.chance.estimate !== null && (
            <NearbyRow
              nearby={nearby}
              here={result.chance.estimate}
              samePoints={meta.same_points}
              onToggle={onNearbyToggle}
              onPick={(b) => dispatch({ type: "pick", spot: { kind: "place", block: b.block, center: b.center, label: b.block } })}
            />
          )}
          <EvidenceList
            spot={spot}
            block={block.block}
            address={result.address}
            chance={result.chance}
            evidence={result.evidence}
            day={day}
            historyFirst={meta.history.first}
            dateOf={dateOf}
            m={meta.m}
            distance={meta.distance_m}
          />
          {!result.chance.holiday && (
            <RulesList rules={result.evidence.rules} group={result.chance.group} start={start} stay={stay} />
          )}
          <RecentTickets tickets={result.recent} addresses={block.addresses} types={meta.types} dateOf={dateOf} />
        </div>
      )}
    </motion.article>
  );
}
