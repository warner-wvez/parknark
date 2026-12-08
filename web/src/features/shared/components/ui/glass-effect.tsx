/**
 * ParkNark's glass card (Warner, 2026-12-05): UI Stacks' Glass look, the card layer (theme.css,
 * .pn-glass-card): white at 68% that frosts the map, with a white top highlight and inner rim, a
 * faint hairline and a soft shadow. Used by the city line: its own box on the opening grid's glass,
 * then the top of the map's panel. (The dock's springy hover went with the dock, 2026-12-07.)
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = {
  children: ReactNode;
  className?: string;
  /** Classes for the layer that holds the children (h-full to fill a grid cell, say). */
  innerClassName?: string;
};

export function GlassEffect({ children, className, innerClassName }: Props) {
  return (
    <div className={cn("relative flex overflow-hidden font-semibold text-ink", "pn-glass-card", className)}>
      <div className={cn("relative", innerClassName)}>{children}</div>
    </div>
  );
}
