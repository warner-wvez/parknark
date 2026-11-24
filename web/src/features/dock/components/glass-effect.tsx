/**
 * The liquid glass wrapper from the dock component Warner picked: a blurred, bent backdrop,
 * a light wash, and an inner highlight. The springy timing curve is the original's.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export const SPRING = "cubic-bezier(0.175, 0.885, 0.32, 2.2)";

export function GlassEffect({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative flex overflow-hidden font-semibold text-ink transition-all duration-700 motion-reduce:transition-none",
        className,
      )}
      style={{
        boxShadow: "0 6px 6px rgba(0, 0, 0, 0.2), 0 0 20px rgba(0, 0, 0, 0.1)",
        transitionTimingFunction: SPRING,
      }}
    >
      <div
        className="absolute inset-0 z-0 overflow-hidden [border-radius:inherit]"
        style={{ backdropFilter: "blur(3px)", filter: "url(#glass-distortion)", isolation: "isolate" }}
      />
      <div className="absolute inset-0 z-10 [border-radius:inherit]" style={{ background: "rgba(255, 255, 255, 0.25)" }} />
      <div
        className="absolute inset-0 z-20 overflow-hidden [border-radius:inherit]"
        style={{
          boxShadow: "inset 2px 2px 1px 0 rgba(255, 255, 255, 0.5), inset -1px -1px 1px 1px rgba(255, 255, 255, 0.5)",
        }}
      />
      <div className="relative z-30">{children}</div>
    </div>
  );
}
