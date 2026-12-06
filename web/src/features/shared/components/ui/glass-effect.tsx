/**
 * ParkNark's glass card (Warner, 2026-12-05): UI Stacks' Glass look, the card layer (theme.css,
 * .pn-glass-card): white at 68% that frosts the map, with a white top highlight and inner rim, a
 * faint hairline and a soft shadow. Used by the dock and the city line (its own box on the opening
 * grid's glass, then the banner over the map).
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** The dock's springy hover curve (from the dock component Warner picked). */
export const SPRING = "cubic-bezier(0.175, 0.885, 0.32, 2.2)";

type Props = {
  children: ReactNode;
  className?: string;
  /** Classes for the layer that holds the children (h-full to fill a grid cell, say). */
  innerClassName?: string;
  /** The dock's springy hover change. Off for glass that does not move. */
  spring?: boolean;
};

export function GlassEffect({ children, className, innerClassName, spring = false }: Props) {
  return (
    <div
      className={cn(
        "relative flex overflow-hidden font-semibold text-ink",
        "pn-glass-card",
        spring && "transition-all duration-700 motion-reduce:transition-none",
        className,
      )}
      style={{ transitionTimingFunction: spring ? SPRING : undefined }}
    >
      <div className={cn("relative", innerClassName)}>{children}</div>
    </div>
  );
}
