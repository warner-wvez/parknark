"use client";

/** The start time: now by default, or a day and time the user picks. */
import { useState } from "react";
import { clockText, dayText } from "../lib/format";
import type { CardAction, When } from "../hooks/use-card-state";

type Props = {
  when: When;
  day: string | null;
  start: number | null;
  step: number;
  dispatch: (action: CardAction) => void;
};

function timeValue(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

export function WhenControls({ when, day, start, step, dispatch }: Props) {
  const [open, setOpen] = useState(false);
  // Now is always today, so the day is left out of it.
  const label =
    day && start !== null
      ? when.mode === "now"
        ? clockText(start)
        : `${dayText(day)}, ${clockText(start)}`
      : "Finding the time in Chicago";

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-body text-ink">
          <span className="text-gray">{when.mode === "now" ? "Starting now: " : "Starting: "}</span>
          {label}
        </p>
        {when.mode === "picked" ? (
          <button
            type="button"
            className="pn-tap-text -my-2 min-h-11 shrink-0 px-1 text-ctl font-semibold whitespace-nowrap text-blue"
            onClick={() => {
              setOpen(false);
              dispatch({ type: "now" });
            }}
          >
            Use now
          </button>
        ) : (
          <button type="button" className="pn-tap-text -my-2 min-h-11 shrink-0 px-1 text-ctl font-semibold whitespace-nowrap text-blue" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            Pick a time
          </button>
        )}
      </div>
      {(open || when.mode === "picked") && day && start !== null && (
        <div className="flex gap-2">
          <label className="flex flex-col gap-0.5 text-meta text-gray">
            Day
            <input
              type="date"
              defaultValue={day}
              className="min-h-9 rounded-sm px-2 text-body text-ink shadow-line max-sm:min-h-11 pointer-coarse:min-h-11"
              onChange={(e) => e.target.value && dispatch({ type: "when", day: e.target.value, start })}
            />
          </label>
          <label className="flex flex-col gap-0.5 text-meta text-gray">
            Time
            <input
              type="time"
              step={step * 60}
              defaultValue={timeValue(start)}
              className="min-h-9 rounded-sm px-2 text-body text-ink shadow-line max-sm:min-h-11 pointer-coarse:min-h-11"
              onChange={(e) => {
                const [h, m] = e.target.value.split(":").map(Number);
                if (Number.isFinite(h) && Number.isFinite(m)) {
                  const minute = h * 60 + m;
                  dispatch({ type: "when", day, start: minute - (minute % step) });
                }
              }}
            />
          </label>
        </div>
      )}
    </div>
  );
}
