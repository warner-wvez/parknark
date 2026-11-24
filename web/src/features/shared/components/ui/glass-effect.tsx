/**
 * The liquid glass from the dock component Warner picked, used by the dock and the top banner: a
 * blurred, bent backdrop, a light wash, and an inner highlight. The springy timing curve is the
 * original's.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export const SPRING = "cubic-bezier(0.175, 0.885, 0.32, 2.2)";

/**
 * `frost` is how much the glass hides what is behind it. The dock's tiles are solid, so it uses
 * the original light frost; text sitting on the glass needs more, or map labels read through it.
 */
const FROST = {
  light: { blur: "blur(3px)", wash: "rgba(255, 255, 255, 0.25)" },
  text: { blur: "blur(10px)", wash: "rgba(255, 255, 255, 0.78)" },
  // Over a tile's own colored background: lets the color through and keeps the text readable.
  tint: { blur: "blur(8px)", wash: "rgba(255, 255, 255, 0.42)" },
  // Over a tile's own full-strength color: no wash, just the bend and the highlights.
  clear: { blur: "blur(1px)", wash: "rgba(255, 255, 255, 0)" },
} as const;

/**
 * `still` drops the bending filter while the glass moves or resizes: it is an SVG filter, which
 * the browser redraws on the main thread every frame, and the move stutters with it on.
 */
type Props = {
  children: ReactNode;
  className?: string;
  /** Classes for the layer that holds the children (h-full to fill a grid cell, say). */
  innerClassName?: string;
  frost?: keyof typeof FROST;
  still?: boolean;
  /** The dock's springy hover change (the original component's). Off for glass that does not move. */
  spring?: boolean;
};

export function GlassEffect({ children, className, innerClassName, frost = "light", still = false, spring = false }: Props) {
  return (
    <div
      className={cn(
        "relative flex overflow-hidden font-semibold text-ink",
        spring && "transition-all duration-700 motion-reduce:transition-none",
        className,
      )}
      style={{
        boxShadow: "0 6px 6px rgba(0, 0, 0, 0.2), 0 0 20px rgba(0, 0, 0, 0.1)",
        transitionTimingFunction: spring ? SPRING : undefined,
      }}
    >
      <div
        className="absolute inset-0 z-0 overflow-hidden [border-radius:inherit]"
        style={{ backdropFilter: FROST[frost].blur, filter: still ? "none" : "url(#glass-distortion)", isolation: "isolate" }}
      />
      <div className="absolute inset-0 z-10 [border-radius:inherit]" style={{ background: FROST[frost].wash }} />
      <div
        className="absolute inset-0 z-20 overflow-hidden [border-radius:inherit]"
        style={{
          boxShadow: "inset 2px 2px 1px 0 rgba(255, 255, 255, 0.5), inset -1px -1px 1px 1px rgba(255, 255, 255, 0.5)",
        }}
      />
      <div className={cn("relative z-30", innerClassName)}>{children}</div>
    </div>
  );
}
