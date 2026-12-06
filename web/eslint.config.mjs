import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The map worker copied in from maplibre-gl before dev and build.
    "public/maplibre/**",
    // Third-party code kept close to as published (UI Stacks, MIT; each file lists its changes).
    "src/vendor/**",
  ]),
]);

export default eslintConfig;
