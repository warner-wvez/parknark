"use client";

/** The published settings, the example block, the opening tiles' numbers, and the map key. */
import { createContext, useContext, type ReactNode } from "react";
import type { Highlights } from "../data/load";
import type { BlockFile, Meta } from "../types";

type ParkData = { meta: Meta; example: BlockFile; highlights: Highlights; mapKey: string };

const ParkDataContext = createContext<ParkData | null>(null);

export function ParkDataProvider({ value, children }: { value: ParkData; children: ReactNode }) {
  return <ParkDataContext.Provider value={value}>{children}</ParkDataContext.Provider>;
}

export function useParkDataContext(): ParkData {
  const value = useContext(ParkDataContext);
  if (!value) throw new Error("useParkDataContext must be used inside ParkDataProvider");
  return value;
}
