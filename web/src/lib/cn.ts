import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's own text sizes, so it read theme.css's sizes (text-meta,
 * text-ctl...) as colors and dropped one whenever a color class came after it (Warner's pick,
 * 2026-12-07: "use theme.css's sizes"). Naming them as sizes keeps a size and a color together.
 */
const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: ["badge", "meta", "ctl", "chip", "body", "row", "title", "time"] }] } },
});

/** Joins class names and lets a later Tailwind class win over an earlier one. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

