"use client";

/**
 * A number that counts up to its value when it comes into view, and springs to each new value
 * after that. Adapted from Magic UI's NumberTicker
 * (https://magicui.design/docs/components/number-ticker, MIT license, Copyright (c) Magic UI).
 *
 * Changes from the original: it imports from framer-motion (already in the app) instead of
 * motion, keeps only the props the app uses, takes its color from the caller, and with reduced
 * motion shows the value at once instead of counting.
 */
import { useInView, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

const FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function NumberTicker({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduceMotion = useReducedMotion();
  const motionValue = useMotionValue(0);
  const springValue = useSpring(motionValue, { damping: 60, stiffness: 100 });
  const isInView = useInView(ref, { once: true, margin: "0px" });

  useEffect(() => {
    if (reduceMotion) {
      if (ref.current) ref.current.textContent = FORMAT.format(value);
      return;
    }
    if (isInView) motionValue.set(value);
  }, [motionValue, isInView, value, reduceMotion]);

  useEffect(
    () =>
      springValue.on("change", (latest) => {
        if (ref.current) ref.current.textContent = FORMAT.format(Math.round(latest));
      }),
    [springValue],
  );

  return (
    <span ref={ref} aria-hidden className={cn("inline-block tabular-nums", className)}>
      0
    </span>
  );
}
