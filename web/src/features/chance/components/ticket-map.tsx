"use client";

/**
 * The MapLibre map, locked to Illinois. Shows the picked block and its latest tickets, or an
 * officer: every ticket in the range as a dot, or one shift's route with pins numbered in time
 * order. The map instance lives in a ref: it changes without re-rendering the page.
 */
import { LngLatBounds, Map as MapLibre, Marker, NavigationControl, Popup, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import { useEffect, useEffectEvent, useRef, useSyncExternalStore, type RefObject } from "react";
import { EmptyState } from "@/vendor/uistacks/empty-state";
import { CHICAGO_CENTER, ILLINOIS_BBOX, MAP_STYLE } from "../constants";

// Copied there by scripts/copy-map-worker.mjs before dev and build.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

export type MapPoint = { lat: number; lng: number; label: string };

/** A nearby block's dot: green, yellow, or red against the user's block. */
export type ShadedPoint = MapPoint & { shade: "green" | "yellow" | "red" };

/** An officer on the map: every ticket in the range as a dot, or one shift's route. */
export type OfficerMap =
  | { kind: "dots"; dots: [lng: number, lat: number][] }
  | { kind: "route"; pins: { n: number; lng: number; lat: number }[] };

type Props = {
  mapKey: string;
  focus: [number, number] | null;
  points: MapPoint[];
  /** Nearby blocks, shown while their row on the card is open. */
  nearby: ShadedPoint[];
  /** The panel and the banner over the map; the picked block is centered in the part they leave. */
  panelRef: RefObject<HTMLElement | null>;
  bannerRef: RefObject<HTMLElement | null>;
  officer?: OfficerMap | null;
  /** The route's picked ticket, by its number. */
  picked?: number | null;
  onPin?: (n: number) => void;
};

let webgl2: boolean | null = null;
/** MapLibre draws only with WebGL2 and throws without it; checked once per page. */
function canDraw(): boolean {
  if (webgl2 === null) {
    const gl = document.createElement("canvas").getContext("webgl2");
    webgl2 = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return webgl2;
}
const noSubscribe = () => () => {};

function themeColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const EDGE = 16;
// Room for the dock along the bottom of the screen.
const DOCK_ROOM = 120;

// The least map the padding leaves in each direction. On a small phone the banner and a tall card
// can cover all but a strip, and padding wider than the map makes MapLibre's fit fail
// ("Invalid LngLat object: (NaN, -90)" at 320 by 568).
const MIN_ROOM = 64;

/** Shrinks two paddings evenly so at least MIN_ROOM is left between them. */
function leaveRoom(a: number, b: number, size: number): [number, number] {
  const over = a + b - (size - MIN_ROOM);
  if (over <= 0) return [a, b];
  const keep = Math.max(0, size - MIN_ROOM) / (a + b);
  return [Math.floor(a * keep), Math.floor(b * keep)];
}

/** Map padding that keeps the picked block out from under the banner, the panel, and the dock. */
function visibleArea(panel: HTMLElement | null, banner: HTMLElement | null) {
  const top = banner ? Math.round(banner.getBoundingClientRect().bottom) + EDGE : EDGE;
  let area = { top, bottom: DOCK_ROOM, left: EDGE, right: EDGE };
  if (panel) {
    const box = panel.getBoundingClientRect();
    const besideIt = box.right < window.innerWidth / 2;
    area = besideIt
      ? { ...area, left: Math.round(box.right) + EDGE }
      : { ...area, bottom: Math.round(window.innerHeight - box.top) + EDGE };
  }
  const [t, b] = leaveRoom(area.top, area.bottom, window.innerHeight);
  const [l, r] = leaveRoom(area.left, area.right, window.innerWidth);
  return { top: t, bottom: b, left: l, right: r };
}

// A route's pins: the tickets' numbers in time order, the picked one larger and dark (the picks page's look).
const PIN = "grid h-5 min-w-5 cursor-pointer place-items-center rounded-full bg-blue px-1 text-badge font-bold text-white tabular-nums shadow-dot";
const PIN_PICKED = "grid h-[26px] min-w-[26px] cursor-pointer place-items-center rounded-full bg-ink px-1 text-badge font-bold text-white tabular-nums shadow-dot";

const noPoints = (): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features: [] });

function asFeatures(points: (MapPoint & { shade?: string })[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: points.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      properties: { label: p.label, shade: p.shade ?? "" },
    })),
  };
}

export function TicketMap({ mapKey, focus, points, nearby, panelRef, bannerRef, officer = null, picked = null, onPin }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const pinsRef = useRef<Map<number, Marker>>(new Map());
  const pinTap = useEffectEvent((n: number) => onPin?.(n));
  // Without it the map is left out and the rest of the screen works as before.
  const drawable = useSyncExternalStore(noSubscribe, canDraw, () => true);

  useEffect(() => {
    // Asked here too: the first render after the page loads uses the server's answer (true).
    if (!canDraw() || !containerRef.current) return;
    const map = new MapLibre({
      container: containerRef.current,
      style: MAP_STYLE(mapKey),
      center: [CHICAGO_CENTER[1], CHICAGO_CENTER[0]],
      zoom: 12,
      maxBounds: [
        [ILLINOIS_BBOX[0], ILLINOIS_BBOX[1]],
        [ILLINOIS_BBOX[2], ILLINOIS_BBOX[3]],
      ],
      attributionControl: { compact: true },
    });
    // Zoom buttons for mouse users; on a phone, pinching zooms and the banner takes the top edge.
    if (window.matchMedia("(pointer: fine)").matches) {
      map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    }
    map.on("load", () => {
      map.addSource("tickets", { type: "geojson", data: asFeatures([]) });
      map.addLayer({
        id: "tickets",
        type: "circle",
        source: "tickets",
        paint: {
          "circle-radius": 6,
          "circle-color": themeColor("--color-blue"),
          "circle-stroke-width": 2,
          "circle-stroke-color": themeColor("--color-white"),
        },
      });
      map.addSource("nearby", { type: "geojson", data: asFeatures([]) });
      map.addLayer({
        id: "nearby",
        type: "circle",
        source: "nearby",
        paint: {
          "circle-radius": 8,
          "circle-color": [
            "match",
            ["get", "shade"],
            "green",
            themeColor("--color-green"),
            "yellow",
            themeColor("--color-yellow"),
            themeColor("--color-red"),
          ],
          "circle-stroke-width": 2,
          "circle-stroke-color": themeColor("--color-white"),
        },
      });
      // An officer's tickets in the range: small see-through dots, so dense blocks read darker.
      map.addSource("officer-dots", { type: "geojson", data: noPoints() });
      map.addLayer({
        id: "officer-dots",
        type: "circle",
        source: "officer-dots",
        paint: { "circle-radius": 3.5, "circle-color": themeColor("--color-blue"), "circle-opacity": 0.55 },
      });
      // One shift's route: a line through its tickets in time order, under the numbered pins.
      map.addSource("route", { type: "geojson", data: noPoints() });
      map.addLayer({
        id: "route",
        type: "line",
        source: "route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": themeColor("--color-blue"), "line-opacity": 0.45, "line-width": 2 },
      });
      for (const layer of ["tickets", "nearby"]) {
        map.on("click", layer, (event) => {
          const feature = event.features?.[0];
          if (!feature || feature.geometry.type !== "Point") return;
          new Popup({ closeButton: false })
            .setLngLat(feature.geometry.coordinates as [number, number])
            .setText(String(feature.properties?.label ?? ""))
            .addTo(map);
        });
      }
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [mapKey, drawable]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      (map.getSource("tickets") as GeoJSONSource | undefined)?.setData(asFeatures(points));
      if (focus) map.flyTo({ center: [focus[1], focus[0]], zoom: 17, duration: 800, padding: visibleArea(panelRef.current, bannerRef.current) });
    };
    if (map.getSource("tickets")) apply();
    else map.once("load", apply);
  }, [focus, points, panelRef, bannerRef]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      (map.getSource("nearby") as GeoJSONSource | undefined)?.setData(asFeatures(nearby));
      if (nearby.length === 0 || !focus) return;
      // Widen the view so every listed block and the user's block are in sight.
      const bounds = new LngLatBounds([focus[1], focus[0]], [focus[1], focus[0]]);
      for (const p of nearby) bounds.extend([p.lng, p.lat]);
      map.fitBounds(bounds, { padding: visibleArea(panelRef.current, bannerRef.current), maxZoom: 17, duration: 600 });
    };
    if (map.getSource("nearby")) apply();
    else map.once("load", apply);
  }, [nearby, focus, panelRef, bannerRef]);

  // An officer: the dots fill and the map fits them, or a shift's route comes in three steps as on
  // Walz's map: the numbered pins, then the line joining them, then the map fits the whole route.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pins = pinsRef.current;
    const timers: number[] = [];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const later = (ms: number, run: () => void) => (reduce ? run() : timers.push(window.setTimeout(run, ms)));
    const fit = (coords: [number, number][], maxZoom: number) => {
      if (coords.length === 0) return;
      const bounds = new LngLatBounds(coords[0], coords[0]);
      for (const c of coords) bounds.extend(c);
      map.fitBounds(bounds, { padding: visibleArea(panelRef.current, bannerRef.current), maxZoom, duration: reduce ? 0 : 1000 });
    };
    const apply = () => {
      const dots = map.getSource("officer-dots") as GeoJSONSource | undefined;
      const route = map.getSource("route") as GeoJSONSource | undefined;
      dots?.setData(
        officer?.kind === "dots"
          ? { type: "FeatureCollection", features: officer.dots.map((c) => ({ type: "Feature", geometry: { type: "Point", coordinates: c }, properties: {} })) }
          : noPoints(),
      );
      route?.setData(noPoints());
      if (officer?.kind === "dots") fit(officer.dots, 15);
      if (officer?.kind !== "route") return;
      const coords = officer.pins.map((p) => [p.lng, p.lat] as [number, number]);
      for (const p of officer.pins) {
        const el = document.createElement("button");
        el.type = "button";
        el.tabIndex = -1;
        el.setAttribute("aria-hidden", "true");
        // The look sits on an inner span: MapLibre keeps its own classes on the marker element.
        const face = document.createElement("span");
        face.className = PIN;
        face.textContent = String(p.n);
        el.append(face);
        el.addEventListener("click", (event) => {
          event.stopPropagation();
          pinTap(p.n);
        });
        pins.set(p.n, new Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map));
      }
      later(250, () => route?.setData({ type: "Feature", geometry: { type: "LineString", coordinates: coords }, properties: {} }));
      later(400, () => fit(coords, 17));
    };
    if (map.getSource("officer-dots")) apply();
    else map.once("load", apply);
    return () => {
      for (const t of timers) window.clearTimeout(t);
      for (const marker of pins.values()) marker.remove();
      pins.clear();
    };
  }, [officer, panelRef, bannerRef]);

  // The picked ticket's pin grows and turns dark, over the others.
  useEffect(() => {
    for (const [n, marker] of pinsRef.current) {
      const el = marker.getElement();
      const face = el.firstElementChild;
      if (face) face.className = n === picked ? PIN_PICKED : PIN;
      el.style.zIndex = n === picked ? "1" : "";
    }
  }, [picked, officer]);

  // MapLibre's stylesheet makes its container position: relative, so the full-screen placement
  // sits on a wrapper around it.
  return (
    <div className="absolute inset-0" role="region" aria-label="Map of Illinois">
      {drawable ? (
        <div ref={containerRef} className="h-full w-full" />
      ) : (
        <div className="grid h-full w-full place-items-center p-4">
          <EmptyState
            variant="error"
            title="The map can't draw in this browser"
            description="It needs WebGL, which is turned off here. The chance and the numbers still work."
          />
        </div>
      )}
    </div>
  );
}
