/** Reads the settings and the Data page's numbers from out/, on the server. */
import { cacheLife } from "next/cache";
import type { Meta, StatsFile } from "@/features/shared/types/published";
import { readOut } from "@/lib/out";

export async function loadStatsPage(): Promise<{ meta: Meta; stats: StatsFile }> {
  "use cache";
  cacheLife("hours");
  const [meta, stats] = await Promise.all([readOut<Meta>("meta.json"), readOut<StatsFile>("stats.json")]);
  return { meta, stats };
}
