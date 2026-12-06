"use client";

/**
 * A closed row that opens to show more. The row itself says what is inside, so the panel can
 * show one line per topic and keep the detail one tap away.
 */
import { CaretDown } from "@phosphor-icons/react";
import type { ReactNode } from "react";

type Props = { summary: ReactNode; children: ReactNode; onToggle?: (open: boolean) => void };

export function Disclosure({ summary, children, onToggle }: Props) {
  return (
    <details className="group border-t border-line" onToggle={(e) => onToggle?.(e.currentTarget.open)}>
      <summary className="pn-tap-band flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-body text-ink focus-visible:outline-2 focus-visible:outline-blue [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <CaretDown size={14} weight="bold" aria-hidden className="shrink-0 text-gray transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-1.5 pb-3">{children}</div>
    </details>
  );
}
