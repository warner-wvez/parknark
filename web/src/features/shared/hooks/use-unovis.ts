"use client";

/**
 * Loads the Unovis parts once, in the browser, and hands them over when they arrive (null until
 * then). A failed load (a dropped connection, or a tab left open across a new deploy) says so,
 * and `retry` loads again.
 */
import { useEffect, useState } from "react";

type Unovis = typeof import("@/features/shared/components/charts/unovis");

let loaded: Promise<Unovis> | null = null;

export function useUnovis(): { U: Unovis | null; failed: boolean; retry: () => void } {
  const [mod, setMod] = useState<Unovis | null>(null);
  const [failed, setFailed] = useState(false);
  // Each Try again starts the load over.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loaded ??= import("@/features/shared/components/charts/unovis");
    loaded.then(
      (m) => live && setMod(m),
      () => {
        loaded = null;
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };
  return { U: mod, failed, retry };
}
