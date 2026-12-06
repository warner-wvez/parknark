/** Data: the stats page. Loads its numbers on the server and hands them to the page. */
import { StatsPage } from "@/features/stats/components/stats-page";
import { loadStatsPage } from "@/features/stats/data/load";

export default async function DataPage() {
  const { meta, stats, officers } = await loadStatsPage();
  return <StatsPage meta={meta} stats={stats} officers={officers} />;
}
