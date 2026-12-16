import { Suspense } from "react";
import { CatalogLoading } from "@/components/catalog-loading";
import { Library } from "@/components/library";
import { getGames } from "@/lib/data/games";
export default function GamesPage() {
  return (
    <Suspense fallback={<CatalogLoading />}>
      <Catalog />
    </Suspense>
  );
}
async function Catalog() {
  return <Library games={await getGames()} />;
}
