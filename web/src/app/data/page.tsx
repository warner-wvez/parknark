/** Data: the stats page. Loads its numbers on the server and hands them to the page's composition. */
import { loadStatsPage } from "@/features/stats/data/load";
import { DataPage } from "./data-page";

export default async function Data() {
  const { meta, stats, officers } = await loadStatsPage();
  return <DataPage meta={meta} stats={stats} officers={officers} />;
}
