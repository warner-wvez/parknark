/** A titled part of a panel. Spacing groups it; no box around it. */
import type { ReactNode } from "react";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-row font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}
