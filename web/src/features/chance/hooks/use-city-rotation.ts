"use client";

/**
 * Which window the city line shows (the last 7 or 30 days), switching every 7 seconds. Shared
 * by the opening screen's hero and the corner banner, so the move between them never restarts it.
 * It holds while the pointer or keyboard focus is on the line, stops for good once someone picks
 * a window (moving content needs a way to stop it, WCAG 2.2.2), and never moves with reduced motion.
 */
import { useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { countText, dollarsText, windowLabel } from "../lib/city";
import type { CityWindow } from "../types";

// The ticker lands on the new number 2.5 s after the switch, so each value then holds for 4.5 s.
const ROTATE_MS = 7000;

export type CityRotation = {
  windows: CityWindow[];
  index: number;
  labels: string[];
  amounts: string[];
  counts: string[];
  /** Show the next window and stop switching (someone chose). */
  pick: () => void;
  hold: (held: boolean) => void;
};

export function useCityRotation(windows: CityWindow[]): CityRotation {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const reduceMotion = useReducedMotion();

  const labels = useMemo(() => windows.map((w) => `${windowLabel(w)}.`), [windows]);
  const amounts = useMemo(() => windows.map((w) => dollarsText(w.fines)), [windows]);
  const counts = useMemo(() => windows.map((w) => countText(w.tickets)), [windows]);

  useEffect(() => {
    if (reduceMotion || held || stopped || windows.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % windows.length), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion, held, stopped, windows.length]);

  return {
    windows,
    index,
    labels,
    amounts,
    counts,
    pick: () => {
      setStopped(true);
      setIndex((i) => (i + 1) % Math.max(windows.length, 1));
    },
    hold: setHeld,
  };
}
