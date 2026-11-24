"use client";

/** The published settings, the example block, and the map key, for every part of the map page. */
import { createContext, useContext, type ReactNode } from "react";
import type { BlockFile, Meta } from "../types";

type ParkData = { meta: Meta; example: BlockFile; mapKey: string };

const ParkDataContext = createContext<ParkData | null>(null);

export function ParkDataProvider({ value, children }: { value: ParkData; children: ReactNode }) {
  return <ParkDataContext.Provider value={value}>{children}</ParkDataContext.Provider>;
}

export function useParkDataContext(): ParkData {
  const value = useContext(ParkDataContext);
  if (!value) throw new Error("useParkDataContext must be used inside ParkDataProvider");
  return value;
}
