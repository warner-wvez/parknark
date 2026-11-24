"use client";

/**
 * The MapLibre map, locked to Illinois. Shows the picked block and its latest tickets.
 * The map instance lives in a ref: it changes without re-rendering the page.
 */
import { Map as MapLibre, NavigationControl, Popup, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import { useEffect, useRef, type RefObject } from "react";
import { CHICAGO_CENTER, ILLINOIS_BBOX, MAP_STYLE } from "../constants";

// Copied there by scripts/copy-map-worker.mjs before dev and build.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

export type MapPoint = { lat: number; lng: number; label: string };

type Props = {
  mapKey: string;
  focus: [number, number] | null;
  points: MapPoint[];
  /** The panel over the map; the picked block is centered in the part it does not cover. */
  panelRef: RefObject<HTMLElement | null>;
};

function themeColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const EDGE = 16;
// Room for the dock along the bottom of the screen.
const DOCK_ROOM = 120;

/** Map padding that keeps the picked block out from under the panel and the dock. */
function visibleArea(panel: HTMLElement | null) {
  const area = { top: EDGE, bottom: DOCK_ROOM, left: EDGE, right: EDGE };
  if (!panel) return area;
  const box = panel.getBoundingClientRect();
  const besideIt = box.right < window.innerWidth / 2;
  return besideIt
    ? { ...area, left: Math.round(box.right) + EDGE }
    : { ...area, bottom: Math.round(window.innerHeight - box.top) + EDGE };
}

function asFeatures(points: MapPoint[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: points.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      properties: { label: p.label },
    })),
  };
}

export function TicketMap({ mapKey, focus, points, panelRef }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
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
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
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
      map.on("click", "tickets", (event) => {
        const feature = event.features?.[0];
        if (!feature || feature.geometry.type !== "Point") return;
        new Popup({ closeButton: false })
          .setLngLat(feature.geometry.coordinates as [number, number])
          .setText(String(feature.properties?.label ?? ""))
          .addTo(map);
      });
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [mapKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      (map.getSource("tickets") as GeoJSONSource | undefined)?.setData(asFeatures(points));
      if (focus) map.flyTo({ center: [focus[1], focus[0]], zoom: 17, duration: 800, padding: visibleArea(panelRef.current) });
    };
    if (map.getSource("tickets")) apply();
    else map.once("load", apply);
  }, [focus, points, panelRef]);

  // MapLibre's stylesheet makes its container position: relative, so the full-screen placement
  // sits on a wrapper around it.
  return (
    <div className="absolute inset-0" role="region" aria-label="Map of Illinois">
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
