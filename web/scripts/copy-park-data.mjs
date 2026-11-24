// The pipeline publishes every block's squares, the street index, and the citywide tables to
// ../out/park. The app fetches them from /park/, so copy them into public/ before dev and build.
import { cpSync, existsSync, rmSync } from "node:fs";

const from = "../out/park";
if (!existsSync(from)) {
  console.error("No ../out/park yet. Run `uv run python -m parknark all` from the repo root first.");
  process.exit(1);
}
rmSync("public/park", { recursive: true, force: true });
cpSync(from, "public/park", { recursive: true });
