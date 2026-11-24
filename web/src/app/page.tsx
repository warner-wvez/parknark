/** Home: loads the settings and the example block on the server and hands them to the map. */
import { ChanceMap } from "@/features/chance/components/chance-map";
import { ParkDataProvider } from "@/features/chance/context/park-data";
import { loadExample, loadMeta } from "@/features/chance/data/load";

export default async function Home() {
  const meta = await loadMeta();
  const example = await loadExample(meta);
  const mapKey = process.env.NEXT_PUBLIC_MAPTILER_KEY ?? "";
  return (
    <ParkDataProvider value={{ meta, example, mapKey }}>
      <ChanceMap />
    </ParkDataProvider>
  );
}
