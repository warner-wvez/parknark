"use client";

/**
 * The officer leaderboard on the Data page (Warner's picks, 2026-12-05 and 12-06): UI Stacks'
 * Leaderboard with Ora's officer row (a plain blue circle with the officer's made-up number, the
 * officer and their shift count, fines over tickets on the right). It follows the page's range,
 * ranks by fines with one switch to rank by tickets, shows ten officers and opens the rest in
 * place, and the rows glide to their new places when the order changes.
 *
 * His picks: gold, silver and bronze medals from theme colors; the tickets with no readable officer
 * sit in their place by the ranking as one unranked row, "Unknown officer" (as Second City does),
 * and a tap on it opens a one-line note; an arrow with the places moved since the same length of
 * time just before; the list runs across the page. A tap on an officer opens their card on the map
 * (step 3 of the officer work).
 */
import { useId, useState } from "react";
import { ChoiceGroup } from "@/features/shared/components/ui/choice-group";
import { countText, dollarsText } from "@/features/shared/lib/format";
import type { RangeKey } from "@/features/shared/types/published";
import { Leaderboard } from "@/vendor/uistacks/leaderboard";
import { boardRows, withUnreadInPlace, type BoardRow, type RankBy } from "../lib/board";
import type { OfficersFile } from "../types";

const SHOWN = 10;

// Gold, silver and bronze from theme tokens only; each passes 4.5:1 for its ink rank number.
const MEDALS: [string, string, string] = [
  "bg-yellow text-ink",
  "bg-[color-mix(in_srgb,var(--color-gray)_40%,var(--color-white))] text-ink",
  "bg-[color-mix(in_srgb,var(--color-red)_60%,var(--color-yellow))] text-ink",
];

const UNREAD_NOTE =
  "The officer number on these tickets could not be read. They come from many officers, so they have no shifts or route.";

function Figures({ row }: { row: BoardRow }) {
  return (
    <span className="flex shrink-0 flex-col items-end">
      <b className="text-body font-bold text-ink tabular-nums">{dollarsText(row.fines)}</b>
      <span className="text-meta text-gray tabular-nums">{countText(row.tickets)} tickets</span>
    </span>
  );
}

function OfficerRow({ row, range, by }: { row: BoardRow; range: RangeKey; by: RankBy }) {
  return (
    // A plain link, not Next's Link: the map page reads its address as the document loads, and an
    // in-app move renders it before the address changes, so it would open with no officer.
    <a
      // The card's rank line follows the switch, so "by tickets" goes with it.
      href={`/?officer=${row.officer}&range=${range}${by === "tickets" ? "&by=tickets" : ""}`}
      className="pn-tap-band flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-sm focus-visible:outline-2 focus-visible:outline-blue"
    >
      <span
        aria-hidden
        className="grid size-[34px] shrink-0 place-items-center rounded-full bg-blue text-meta font-semibold text-white tabular-nums max-sm:size-10"
      >
        {row.officer}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-row text-ink">Officer {row.officer}</span>
        <span className="text-meta text-gray">
          {countText(row.shifts)} {row.shifts === 1 ? "shift" : "shifts"}
        </span>
      </span>
      <Figures row={row} />
    </a>
  );
}

function UnreadRow({ row, open, noteId, onToggle }: { row: BoardRow; open: boolean; noteId: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={noteId}
      onClick={onToggle}
      className="pn-tap-band flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-sm text-left focus-visible:outline-2 focus-visible:outline-blue"
    >
      <span aria-hidden className="size-[34px] shrink-0 rounded-full shadow-line max-sm:size-10" />
      {/* Wraps rather than cuts off: on a 320 px phone the figures leave the words about 100 px. */}
      <span className="flex min-w-0 flex-1 flex-col max-[359px]:py-1">
        <span className="text-row text-ink">Unknown officer</span>
        <span className="text-meta text-gray">From many officers</span>
      </span>
      <Figures row={row} />
    </button>
  );
}

type Props = { file: OfficersFile; range: RangeKey };

export function OfficerBoard({ file, range }: Props) {
  const [by, setBy] = useState<RankBy>("fines");
  const [all, setAll] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const noteId = useId();
  const { officers, unread } = boardRows(file, range, by);
  const ordered = withUnreadInPlace(officers, unread, by);
  // Ten officers, plus the unknown-officer row when it ranks among them.
  let count = 0;
  const shown = all ? ordered : ordered.filter((row) => (row.ranked ? ++count <= SHOWN : count < SHOWN));
  const toggleNote = () => setNoteOpen((open) => !open);

  return (
    <div className="flex flex-col gap-3">
      <div className="sm:w-fit">
        <ChoiceGroup
          label="Rank officers by"
          options={[
            { value: "fines", label: "Most fines" },
            { value: "tickets", label: "Most tickets" },
          ]}
          value={by}
          onChange={setBy}
        />
      </div>
      <Leaderboard
        rows={shown}
        medals={MEDALS}
        // "Since Aug 8" has no stretch of time before it to compare with.
        deltas={range !== "all"}
        renderRow={(row) =>
          row.officer === null ? <UnreadRow row={row} open={noteOpen} noteId={noteId} onToggle={toggleNote} /> : <OfficerRow row={row} range={range} by={by} />
        }
        renderBelow={(row) =>
          row.officer === null && (
            // Lined up with the names: rank 24 + gap 12 + circle (34, or 40 on a phone) + gap 12.
            <p id={noteId} hidden={!noteOpen} className="pb-2 pl-[82px] text-meta text-gray max-sm:pl-[88px]">
              {UNREAD_NOTE}
            </p>
          )
        }
      />
      {officers.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          aria-expanded={all}
          className="pn-tap-text min-h-11 self-start rounded-sm text-ctl font-semibold text-blue focus-visible:outline-2 focus-visible:outline-blue"
        >
          {all ? `Show the top ${SHOWN}` : `Show all ${countText(officers.length)} officers`}
        </button>
      )}
    </div>
  );
}
