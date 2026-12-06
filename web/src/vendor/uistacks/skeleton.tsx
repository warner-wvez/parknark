"use client";

/**
 * UI Stacks' Skeleton (https://uistacks.dev/components/skeleton, a free component, MIT license,
 * Copyright (c) 2026 Meya Lab Studio; see LICENSE next to this file), for ParkNark's loading lists
 * (Warner's pick, 2026-12-05): placeholder lines with a soft light sweep that stops for reduced motion.
 *
 * Changes from the original: framer-motion in place of motion/react (the same library under its
 * older name); the shapes fill with ParkNark's line color and the sweep is white, so they read on
 * the glass; the ready-made list, card and table layouts are left out until a page needs one.
 */
import { useSyncExternalStore, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

const noSubscribe = () => () => {};
/** Reduced motion, read only after hydration so the server and the first client render match. */
function useReduce() {
  const prefers = useReducedMotion();
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  return hydrated && Boolean(prefers);
}

export type SkeletonShape = "line" | "circle" | "block";

export interface SkeletonProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Line: a 12 px bar for text. Circle: an avatar. Block: an image, chart or button. */
  shape?: SkeletonShape;
  /** Number (px) or any CSS length. Lines and blocks fill their parent by default. */
  width?: number | string;
  /** Number (px) or any CSS length. Defaults: line 12, circle 40, block 96. */
  height?: number | string;
  /** The soft light sweep. Off, the shape stays still; reduced motion always stops it. */
  shimmer?: boolean;
  /** Seconds before the sweep starts, so rows can follow each other. */
  delay?: number;
  /** Corner radius (px or CSS length). */
  radius?: number | string;
}

const DEFAULTS: Record<SkeletonShape, { w: number | string; h: number | string; round: string }> = {
  line: { w: "100%", h: 12, round: "rounded-full" },
  circle: { w: 40, h: 40, round: "rounded-full" },
  block: { w: "100%", h: 96, round: "rounded-md" },
};

/** One placeholder shape. It is decorative (aria-hidden); wrap a group in SkeletonGroup for the loading label. */
export function Skeleton({ shape = "line", width, height, shimmer = true, delay = 0, radius, className = "", style, ...rest }: SkeletonProps) {
  const reduce = useReduce();
  const d = DEFAULTS[shape];
  const w = width ?? (shape === "circle" ? (height ?? d.w) : d.w);
  const h = height ?? (shape === "circle" ? (width ?? d.h) : d.h);
  const sweep = shimmer && !reduce;
  return (
    <span
      aria-hidden
      {...rest}
      style={{ width: w, height: h, ...(radius !== undefined ? { borderRadius: radius } : null), ...style } as CSSProperties}
      className={`relative block shrink-0 overflow-hidden bg-line ${d.round} ${className}`}
    >
      {sweep && (
        <motion.span
          className="absolute inset-y-0 left-0 w-full bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.65),transparent)]"
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ duration: 1.5, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.3, delay }}
        />
      )}
    </span>
  );
}

export interface SkeletonGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Read by screen readers while the content loads. */
  label?: string;
  children: ReactNode;
}

/** A live region around placeholder shapes: screen readers hear the label once, not every shape. */
export function SkeletonGroup({ label = "Loading", children, className = "", ...rest }: SkeletonGroupProps) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" {...rest} className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
