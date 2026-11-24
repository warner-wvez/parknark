"use client";

/**
 * What the card is showing: which spot, which start time (now, or one the user picked), and how
 * long the stay is. One reducer so a picked time can never exist without its day.
 *
 * The card opens on an example spot so the first screen already shows a percent. `example`
 * stays true until the user picks a spot of their own.
 */
import { useReducer } from "react";
import type { Spot } from "../lib/search";

export type When = { mode: "now" } | { mode: "picked"; day: string; start: number };

export type CardState = { spot: Spot | null; example: boolean; when: When; stay: number };

export type CardAction =
  | { type: "pick"; spot: Spot }
  | { type: "clear" }
  | { type: "stay"; stay: number }
  | { type: "when"; day: string; start: number }
  | { type: "now" };

function reducer(state: CardState, action: CardAction): CardState {
  switch (action.type) {
    case "pick":
      return { ...state, spot: action.spot, example: false };
    case "clear":
      return { ...state, spot: null, example: false };
    case "stay":
      return { ...state, stay: action.stay };
    case "when":
      return { ...state, when: { mode: "picked", day: action.day, start: action.start } };
    case "now":
      return { ...state, when: { mode: "now" } };
  }
}

export function useCardState(defaultStay: number, exampleSpot: Spot | null) {
  return useReducer(reducer, {
    spot: exampleSpot,
    example: exampleSpot !== null,
    when: { mode: "now" },
    stay: defaultStay,
  });
}
