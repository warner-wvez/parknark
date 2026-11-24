"use client";

/**
 * Text sized to fill the box it sits in: the largest font size (between `min` and `max`) at
 * which it still fits, worked out again whenever the box changes size. Used where a tile's one
 * focus is words or a number, so the focus takes most of the tile whatever its length.
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = { children: ReactNode; min?: number; max?: number; className?: string; boxClassName?: string };

export function FitText({ children, min = 16, max = 160, className, boxClassName }: Props) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;
    const fits = () => text.scrollWidth <= box.clientWidth && text.offsetHeight <= box.clientHeight;
    const fit = () => {
      if (box.clientHeight === 0) return;
      let low = min;
      let high = max;
      while (high - low > 0.5) {
        const size = (low + high) / 2;
        text.style.fontSize = `${size}px`;
        if (fits()) low = size;
        else high = size;
      }
      text.style.fontSize = `${Math.floor(low)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [children, min, max]);

  return (
    <span ref={boxRef} className={cn("absolute inset-0 flex items-end overflow-hidden", boxClassName)}>
      <span ref={textRef} className={cn("block w-full text-title", className)}>
        {children}
      </span>
    </span>
  );
}
