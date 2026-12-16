import { Home } from "@/components/home";
import { getGames } from "@/lib/data/games";
export default function HomePage() {
  // Sin await: la portada se pinta ya y solo la tira de juegos espera.
  return <Home games={getGames()} />;
}
