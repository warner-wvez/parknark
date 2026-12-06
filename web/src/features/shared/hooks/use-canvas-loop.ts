"use client";

/**
 * A canvas that draws itself: sized to its box at the screen's pixel density, redrawn every frame
 * while it is on screen, and paused when it is scrolled away or the tab is hidden. Adapted from
 * Amicro's useCanvasSetup (https://amicro.dev, MIT license, Copyright (c) 2026 Syed Subhan Uddin).
 *
 * Changes from the original: it also runs the frame loop and hands the draw function the size and
 * the time, so a chart only says what to draw. As in the original, the drawing holds still with
 * reduced motion and on phones (under 768 px), to save the battery; there it is drawn once, and
 * again whenever `redraw` is called, such as when a finger moves over it. With `animate: false`
 * it holds still everywhere (the opening screen's hours chart, Warner 2026-12-05: no flicker).
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

export type CanvasSize = { width: number; height: number };
type Draw = (ctx: CanvasRenderingContext2D, size: CanvasSize, time: number, still: boolean) => void;

// How far the time moves each frame, as in Amicro.
const STEP = 0.03;

export function useCanvasLoop(draw: Draw, { animate = true }: { animate?: boolean } = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  const paintRef = useRef(() => {});
  useLayoutEffect(() => {
    drawRef.current = draw;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = !animate || matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(max-width: 767px)").matches;
    let size: CanvasSize = { width: 0, height: 0 };
    let onScreen = true;
    let tabShown = document.visibilityState === "visible";
    let time = 0;
    let frame = 0;

    const render = () => {
      if (!size.width || !size.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size.width, size.height);
      drawRef.current(ctx, size, time, still);
    };
    const tick = () => {
      frame = 0;
      if (!onScreen || !tabShown) return;
      time += STEP;
      render();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!still && onScreen && tabShown && !frame) frame = requestAnimationFrame(tick);
    };
    // While the loop runs, the next frame picks up any change; otherwise draw now.
    paintRef.current = () => {
      if (!frame) render();
    };

    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      size = { width, height };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      render();
    });
    resize.observe(canvas);
    const view = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        start();
      },
      { rootMargin: "100px" },
    );
    view.observe(canvas);
    const onVisibility = () => {
      tabShown = document.visibilityState === "visible";
      start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      paintRef.current = () => {};
      resize.disconnect();
      view.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [animate]);

  const redraw = useCallback(() => paintRef.current(), []);
  return { canvasRef, redraw };
}
