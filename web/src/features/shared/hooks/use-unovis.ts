"use client";

/** Loads the Unovis parts once, in the browser, and hands them over when they arrive (null until then). */
import { useEffect, useState } from "react";

type Unovis = typeof import("@/features/shared/components/charts/unovis");

let loaded: Promise<Unovis> | null = null;

export function useUnovis(): Unovis | null {
  const [mod, setMod] = useState<Unovis | null>(null);
  useEffect(() => {
    let live = true;
    loaded ??= import("@/features/shared/components/charts/unovis");
    loaded.then((m) => live && setMod(m)).catch(() => {
      loaded = null;
    });
    return () => {
      live = false;
    };
  }, []);
  return mod;
}
