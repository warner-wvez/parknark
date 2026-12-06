/** Reads the settings and the Data page's numbers from out/, on the server. */
import { cacheLife } from "next/cache";
import type { OfficersFile } from "@/features/officers/types";
import type { Meta, StatsFile } from "@/features/shared/types/published";
import { readOut } from "@/lib/out";

export async function loadStatsPage(): Promise<{ meta: Meta; stats: StatsFile; officers: OfficersFile }> {
  "use cache";
  cacheLife("hours");
  // The officer rankings (about 5 KB gzipped) come with the page, so the leaderboard never waits.
  const [meta, stats, officers] = await Promise.all([
    readOut<Meta>("meta.json"),
    readOut<StatsFile>("stats.json"),
    readOut<OfficersFile>("park/officers.json"),
  ]);
  return { meta, stats, officers };
}
