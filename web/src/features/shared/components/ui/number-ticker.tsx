"use client";

/**
 * A number that counts up to its value when it comes into view, and counts to each new value
 * after that. Adapted from Magic UI's NumberTicker
 * (https://magicui.design/docs/components/number-ticker, MIT license, Copyright (c) Magic UI).
 *
 * Changes from the original: it counts for a fixed 2.5 seconds and ends exactly on the value
 * (the original's spring kept creeping toward it for 5 seconds and more); it imports from
 * framer-motion (already in the app) instead of motion, keeps only the props the app uses, takes
 * its color from the caller, and with reduced motion shows the value at once.
 */
import { animate, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

const FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const COUNT_SECONDS = 2.5;

export function NumberTicker({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const reduceMotion = useReducedMotion();
  const isInView = useInView(ref, { once: true, margin: "0px" });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = (latest: number) => {
      shown.current = latest;
      el.textContent = FORMAT.format(Math.round(latest));
    };
    if (reduceMotion) {
      show(value);
      return;
    }
    if (!isInView) return;
    // From wherever the number is now, so a change mid-count carries on smoothly.
    const controls = animate(shown.current, value, {
      duration: COUNT_SECONDS,
      ease: "easeOut",
      onUpdate: show,
      onComplete: () => show(value),
    });
    return () => controls.stop();
  }, [value, isInView, reduceMotion]);

  return (
    <span ref={ref} aria-hidden className={cn("inline-block tabular-nums", className)}>
      0
    </span>
  );
}
