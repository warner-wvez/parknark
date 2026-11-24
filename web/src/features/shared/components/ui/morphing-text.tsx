"use client";

/**
 * Text that melts from one value into the next. Adapted from Magic UI's MorphingText
 * (https://magicui.design/docs/components/morphing-text, MIT license, Copyright (c) Magic UI).
 *
 * Changes from the original: the blur scales with the font size; the caller picks which text
 * shows (`index`) instead of a timer cycling on its own; the text sits inline in a sentence, and
 * its width glides from the old text's width to the new one so the words after it slide instead
 * of jumping. With reduced motion the text swaps at once.
 */
import { useId, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/cn";

const MORPH_MS = 700;
// Magic UI's blur curve was drawn for 40pt (about 53 px) text; smaller text gets a smaller blur,
// or the letters vanish mid-melt.
const ORIGINAL_PX = 53;

function setStyles(from: HTMLElement, to: HTMLElement, fraction: number, scale: number) {
  to.style.filter = `blur(${Math.min(8 / fraction - 8, 100) * scale}px)`;
  to.style.opacity = `${Math.pow(fraction, 0.4) * 100}%`;
  const inverted = 1 - fraction;
  from.style.filter = `blur(${Math.min(8 / inverted - 8, 100) * scale}px)`;
  from.style.opacity = `${Math.pow(inverted, 0.4) * 100}%`;
}

function settle(slot: HTMLElement, from: HTMLElement, to: HTMLElement) {
  // Emptied, not just hidden, so copying the sentence does not pick up the old words.
  from.textContent = "";
  from.style.opacity = "0%";
  from.style.filter = "none";
  to.style.opacity = "100%";
  to.style.filter = "none";
  slot.style.width = "";
  slot.style.transition = "";
  slot.style.filter = "";
}

type Props = { texts: string[]; index: number; className?: string };

export function MorphingText({ texts, index, className }: Props) {
  const filterId = `morph-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const slotRef = useRef<HTMLSpanElement>(null);
  const fromRef = useRef<HTMLSpanElement>(null);
  const toRef = useRef<HTMLSpanElement>(null);
  // What is on screen now. Callers memoize `texts`, so a new array means new words.
  const shownRef = useRef(texts[index]);

  // A layout effect, so the new text never shows sharp for a frame before the melt starts.
  useLayoutEffect(() => {
    const slot = slotRef.current;
    const from = fromRef.current;
    const to = toRef.current;
    if (!slot || !from || !to || shownRef.current === texts[index]) return;

    // React has already put the new text in `to`; the old one goes in `from` to melt away.
    from.textContent = shownRef.current;
    shownRef.current = texts[index];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      settle(slot, from, to);
      return;
    }

    const scale = parseFloat(getComputedStyle(slot).fontSize) / ORIGINAL_PX;
    const oldWidth = from.offsetWidth;
    const newWidth = to.offsetWidth;
    slot.style.width = `${oldWidth}px`;
    void slot.offsetWidth;
    slot.style.transition = `width ${MORPH_MS}ms ease`;
    slot.style.width = `${newWidth}px`;
    // The threshold filter only runs during the melt, so text at rest stays sharp.
    slot.style.filter = `url(#${filterId}) blur(0.6px)`;
    setStyles(from, to, 0.001, scale);

    const started = performance.now();
    let frame = 0;
    const step = (time: number) => {
      const fraction = Math.min((time - started) / MORPH_MS, 1);
      if (fraction < 1) {
        setStyles(from, to, Math.max(fraction, 0.001), scale);
        frame = requestAnimationFrame(step);
      } else {
        settle(slot, from, to);
      }
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      settle(slot, from, to);
    };
  }, [index, texts, filterId]);

  return (
    <span
      ref={slotRef}
      aria-hidden
      className={cn("relative inline-block whitespace-nowrap align-baseline", className)}
    >
      <span ref={fromRef} className="absolute top-0 left-0" style={{ opacity: 0 }} />
      <span ref={toRef} className="inline-block">
        {texts[index]}
      </span>
      <svg className="absolute size-0" aria-hidden>
        <defs>
          <filter id={filterId}>
            <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 255 -140" />
          </filter>
        </defs>
      </svg>
    </span>
  );
}
