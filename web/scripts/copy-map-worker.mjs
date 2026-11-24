// MapLibre 6 loads its background worker from a file next to its own script, which the bundler
// does not follow. Copy the worker into public/ so the map can load it from /maplibre/.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/maplibre", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre/maplibre-gl-worker.mjs");
