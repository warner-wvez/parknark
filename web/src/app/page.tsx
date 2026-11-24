/** Home: loads the published numbers on the server and hands them to the map. */
import { ChanceMap } from "@/features/chance/components/chance-map";
import { ParkDataProvider } from "@/features/chance/context/park-data";
import { loadBlocks, loadMeta } from "@/features/chance/data/load";

export default async function Home() {
  const meta = await loadMeta();
  const blocks = await loadBlocks(meta);
  const mapKey = process.env.NEXT_PUBLIC_MAPTILER_KEY ?? "";
  return (
    <ParkDataProvider value={{ meta, blocks, mapKey }}>
      <ChanceMap />
    </ParkDataProvider>
  );
}
