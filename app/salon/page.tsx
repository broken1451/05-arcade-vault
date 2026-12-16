import { Suspense } from "react";
import { CatalogLoading } from "@/components/catalog-loading";
import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/data/games";
export default function SalonPage() {
  return (
    <Suspense fallback={<CatalogLoading />}>
      <Hall />
    </Suspense>
  );
}
async function Hall() {
  return <HallOfFame games={await getGames()} />;
}
