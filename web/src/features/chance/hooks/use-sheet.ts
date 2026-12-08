"use client";

/**
 * The phone's panel as a sheet you drag up and down (Warner, 2026-12-07: "use the same drag panel
 * seen on https://walzr.com/sf-parking/ as a guide"). Walz's sheet, measured at 390 x 664: its
 * height follows the finger (no easing while dragging) between 20% and 90% of the screen; let go
 * and it settles on the nearest of 20%, 50% and 90% in 0.3 s (cubic-bezier(0, 0, 0.2, 1)). Its
 * lowest stop shows only its handle, its title and the tab bar.
 *
 * ParkNark's stops, as heights above the tab bar:
 *  - low: the handle and the city line (the sheet's title), as Walz's lowest shows its handle and title;
 *  - middle, where it opens: that plus 45% of the screen, the room the panel had before, so the card
 *    keeps it (Walz's 50% would leave an iPhone 13 about 160 px for the search and the card);
 *  - high: 90% of the screen, as Walz.
 * Dragging works on the handle and the city line; the card below scrolls as before. The handle is
 * also a button that steps through the stops, so the sheet moves without dragging (WCAG 2.5.7).
 * Keyboard focus that moves below the city line while the sheet is low raises it to the middle, so
 * the focused control is never out of sight (WCAG 2.4.11).
 * Phones only (under 640 px): elsewhere the panel sits on the left and this does nothing.
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type PointerEvent, type RefObject } from "react";

export type SheetStop = "low" | "middle" | "high";
const ORDER: SheetStop[] = ["low", "middle", "high"];
const PHONE = "(width < 40rem)";
// Moves shorter than this are taps, so the days button in the city line still works.
const SLOP = 4;

function subscribePhone(onChange: () => void) {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const isPhone = () => window.matchMedia(PHONE).matches;

type Sizes = { head: number; screen: number; tabBar: number };

function stopHeights({ head, screen, tabBar }: Sizes): Record<SheetStop, number> {
  const high = Math.round(screen * 0.9 - tabBar);
  const low = Math.min(head, high);
  return { low, middle: Math.min(Math.round(head + screen * 0.45), high), high };
}

/**
 * `on`: the panel is up (the opening screen is closed). `root` holds the --sheet-h variable (the map's
 * credits sit above the sheet), `sheet` is the sheet, `head` the handle and the city line.
 */
export function useSheet(on: boolean, root: RefObject<HTMLElement | null>, sheet: RefObject<HTMLElement | null>, head: RefObject<HTMLElement | null>) {
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  const active = on && phone;
  const [stop, setStop] = useState<SheetStop>("middle");
  const [sizes, setSizes] = useState<Sizes | null>(null);
  const drag = useRef<{ id: number; startY: number; startH: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);

  // The head's height, the screen's and the tab bar's, kept current.
  useLayoutEffect(() => {
    if (!active) return;
    const measure = () => {
      const headEl = head.current;
      const tabBar = document.querySelector<HTMLElement>("[data-tab-bar]");
      if (!headEl) return;
      const next = { head: headEl.offsetHeight, screen: window.innerHeight, tabBar: tabBar?.offsetHeight ?? 0 };
      setSizes((was) => (was && was.head === next.head && was.screen === next.screen && was.tabBar === next.tabBar ? was : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (head.current) observer.observe(head.current);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [active, head]);

  const heights = active && sizes ? stopHeights(sizes) : null;
  const height = heights ? heights[stop] : null;

  // The sheet's height lives in --sheet-h on the page, for the sheet and the map's credits alike.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (height === null) {
      el.style.removeProperty("--sheet-h");
      el.removeAttribute("data-sheet");
    } else {
      el.style.setProperty("--sheet-h", `${height}px`);
      el.setAttribute("data-sheet", stop);
    }
  }, [root, height, stop]);

  // Plain handlers: the React Compiler memoizes them.
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    // A new touch: whatever the last drag left behind no longer counts (a drag on a phone often
    // fires no click, so its flag would eat the next real tap).
    justDragged.current = false;
    if (!heights || !sheet.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    drag.current = { id: event.pointerId, startY: event.clientY, startH: sheet.current.offsetHeight, moved: false };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current;
    const page = root.current;
    if (!now || now.id !== event.pointerId || !heights || !page) return;
    const dy = event.clientY - now.startY;
    if (!now.moved) {
      if (Math.abs(dy) < SLOP) return;
      now.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      page.setAttribute("data-dragging", "");
    }
    const next = Math.min(Math.max(now.startH - dy, heights.low), heights.high);
    page.style.setProperty("--sheet-h", `${next}px`);
  };

  const onPointerEnd = (event: PointerEvent<HTMLElement>) => {
    const now = drag.current;
    const page = root.current;
    drag.current = null;
    if (!now || now.id !== event.pointerId || !now.moved || !heights || !sheet.current || !page) return;
    justDragged.current = true;
    page.removeAttribute("data-dragging");
    // Let go: the nearest stop, as Walz's sheet.
    const at = sheet.current.offsetHeight;
    const nearest = ORDER.reduce((best, s) => (Math.abs(heights[s] - at) < Math.abs(heights[best] - at) ? s : best), ORDER[0]);
    page.style.setProperty("--sheet-h", `${heights[nearest]}px`);
    setStop(nearest);
  };

  // A drag that ends on a button is not a tap on it.
  const onClickCapture = (event: MouseEvent) => {
    if (!justDragged.current) return;
    justDragged.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  // The handle's tap: low to middle to high, then back down to low.
  const step = () => setStop((s) => ORDER[(ORDER.indexOf(s) + 1) % ORDER.length]);

  // Focus inside the hidden part of a low sheet (the keyboard's Tab): show it.
  const onFocusCapture = () => setStop((s) => (s === "low" ? "middle" : s));

  return {
    active,
    stop,
    step,
    dragProps: active ? { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd, onClickCapture } : {},
    bodyProps: active ? { onFocusCapture } : {},
  };
}
