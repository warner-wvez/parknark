"use client";

/**
 * The phone sheet's handle (Walz's: a 40 x 4 px pill, 8 px from the top, in gray). It is also a
 * button: a tap steps the sheet up a stop, and from the top back down to the lowest, so the sheet
 * moves without dragging. The pill is small; the button around it is 44 px tall.
 */
import { cn } from "@/lib/cn";
import type { SheetStop } from "../hooks/use-sheet";

const LABELS: Record<SheetStop, string> = {
  low: "Show the panel",
  middle: "Show more of the panel",
  high: "Show less of the panel",
};

export function SheetHandle({ stop, onStep, className }: { stop: SheetStop; onStep: () => void; className?: string }) {
  return (
    <div className={cn("relative h-5", className)}>
      <button
        type="button"
        onClick={onStep}
        aria-label={LABELS[stop]}
        className="absolute top-0 left-1/2 z-[1] flex h-11 w-24 -translate-x-1/2 justify-center rounded-sm pt-2 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue"
      >
        <span aria-hidden className="h-1 w-10 rounded-full bg-gray/50" />
      </button>
    </div>
  );
}
