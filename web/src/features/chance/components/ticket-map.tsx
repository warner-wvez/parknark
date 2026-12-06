"use client";

/**
 * The MapLibre map, locked to Illinois. Shows the picked block and its latest tickets.
 * The map instance lives in a ref: it changes without re-rendering the page.
 */
import { LngLatBounds, Map as MapLibre, NavigationControl, Popup, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { EmptyState } from "@/vendor/uistacks/empty-state";
import { CHICAGO_CENTER, ILLINOIS_BBOX, MAP_STYLE } from "../constants";

// Copied there by scripts/copy-map-worker.mjs before dev and build.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

export type MapPoint = { lat: number; lng: number; label: string };

/** A nearby block's dot: green, yellow, or red against the user's block. */
export type ShadedPoint = MapPoint & { shade: "green" | "yellow" | "red" };

type Props = {
  mapKey: string;
  focus: [number, number] | null;
  points: MapPoint[];
  /** Nearby blocks, shown while their row on the card is open. */
  nearby: ShadedPoint[];
  /** The panel and the banner over the map; the picked block is centered in the part they leave. */
  panelRef: RefObject<HTMLElement | null>;
  bannerRef: RefObject<HTMLElement | null>;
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

/** Map padding that keeps the picked block out from under the banner, the panel, and the dock. */
function visibleArea(panel: HTMLElement | null, banner: HTMLElement | null) {
  const top = banner ? Math.round(banner.getBoundingClientRect().bottom) + EDGE : EDGE;
  const area = { top, bottom: DOCK_ROOM, left: EDGE, right: EDGE };
  if (!panel) return area;
  const box = panel.getBoundingClientRect();
  const besideIt = box.right < window.innerWidth / 2;
  return besideIt
    ? { ...area, left: Math.round(box.right) + EDGE }
    : { ...area, bottom: Math.round(window.innerHeight - box.top) + EDGE };
}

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

export function TicketMap({ mapKey, focus, points, nearby, panelRef, bannerRef }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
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
