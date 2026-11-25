"use client";

/**
 * A number that springs to its value: it counts up once it comes into view, then springs to each
 * new value, running a hair past it before it settles. Adapted from the AnimatedNumber in Amicro's
 * dither charts (https://amicro.dev, MIT license, Copyright (c) 2026 Syed Subhan Uddin).
 *
 * Changes from the original: it starts at 0 and springs up when it comes into view (the original
 * starts on its value); it imports from framer-motion (already in the app) instead of motion,
 * drops the "+" sign, and takes its color from the caller. The spring is the original's
 * (stiffness 190, damping 20, mass 0.7), and with reduced motion it jumps straight to the value.
 */
import { motion, useInView, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

const FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduceMotion = useReducedMotion();
  const isInView = useInView(ref, { once: true });
  const spring = useSpring(0, { stiffness: 190, damping: 20, mass: 0.7 });
  const display = useTransform(spring, (current) => FORMAT.format(Math.max(0, Math.round(current))));

  useEffect(() => {
    if (reduceMotion) spring.jump(value);
    else if (isInView) spring.set(value);
  }, [value, isInView, reduceMotion, spring]);

  return (
    <motion.span ref={ref} aria-hidden className={cn("inline-block tabular-nums", className)}>
      {display}
    </motion.span>
  );
}
