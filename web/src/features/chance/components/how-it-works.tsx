"use client";

/**
 * The door behind "How does this work?": where the tickets come from, how the chance is worked
 * out, how it was tested, and what it cannot see. A native dialog, so Escape and focus work.
 */
import { X } from "@phosphor-icons/react";
import { useEffect, useRef, type ReactNode } from "react";
import { useParkDataContext } from "../context/park-data";
import { countText } from "../lib/city";
import { dayText, monthDay } from "../lib/format";

type Props = { open: boolean; onClose: () => void };

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-row font-semibold text-ink">{title}</h3>
      <p className="text-body text-ink">{children}</p>
    </section>
  );
}

export function HowItWorks({ open, onClose }: Props) {
  const { meta } = useParkDataContext();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
      aria-labelledby="how-it-works-title"
      className="m-auto max-h-[calc(100dvh-32px)] w-[min(460px,calc(100vw-32px))] overflow-y-auto rounded-md bg-white p-5 shadow-raised backdrop:bg-ink/20"
    >
      <div className="flex flex-col gap-4">
        <header className="flex items-start justify-between gap-2">
          <h2 id="how-it-works-title" className="text-title font-bold text-ink">
            How does this work?
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="pn-tap -mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-sm text-gray focus-visible:outline-2 focus-visible:outline-blue max-sm:size-11 pointer-coarse:size-11"
          >
            <X size={18} weight="bold" aria-hidden />
          </button>
        </header>
        <Part title="The tickets">
          Every parking ticket written by Chicago&rsquo;s parking officers, from Ora&rsquo;s nightly ticket files:{" "}
          {countText(meta.city.tickets)} tickets from {monthDay(meta.history.first)} to {dayText(meta.history.last)}.
          Some have no readable officer number: they count in every total, and the officer rankings list them as
          one row, Unknown officer.
        </Part>
        <Part title="Your chance">
          We look at past days like yours: weekdays, Saturdays, or Sundays, with city holidays left out. Your chance
          starts as the share of those days when an officer wrote at least one ticket on your block during your stay.
          Then we blend in the blocks within {meta.distance_m} m, counted as {meta.m} extra days, so one lucky or
          unlucky block can&rsquo;t swing the number.
        </Part>
        <Part title="How it was tested">
          {/* The sealed test, recorded in docs/decisions.md under "How the blend was tested". */}
          The blend was tuned on past days, then locked and checked on 5 weekdays it had never seen (Nov 16 to 20). Its
          worst miss was 1.9 points for a 1-hour stay and 4.6 points for 2 hours, against a bar of 5. Chances of 50%
          and up are not tested yet.
        </Part>
        <Part title="What it can’t see">
          Tickets written by police aren&rsquo;t in the files. It counts days an officer ticketed your block, not
          whether your car would get one. Dollar amounts are fines as written, not money the city collected.
        </Part>
        <p className="text-meta text-gray">Not affiliated with the City of Chicago.</p>
      </div>
    </dialog>
  );
}
