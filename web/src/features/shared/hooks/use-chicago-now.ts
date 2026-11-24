"use client";

/** The current day and minute in Chicago, rounded down to the step. Null until the browser runs. */
import { useSyncExternalStore } from "react";

export type ChicagoNow = { day: string; minute: number };

const FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Chicago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function snapshotKey(step: number): string {
  const parts = Object.fromEntries(FORMAT.formatToParts(new Date()).map((p) => [p.type, p.value]));
  const minute = Number(parts.hour) * 60 + Number(parts.minute);
  return `${parts.year}-${parts.month}-${parts.day}|${minute - (minute % step)}`;
}

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}

export function useChicagoNow(step: number): ChicagoNow | null {
  const key = useSyncExternalStore(
    subscribe,
    () => snapshotKey(step),
    () => null,
  );
  if (!key) return null;
  const [day, minute] = key.split("|");
  return { day, minute: Number(minute) };
}
