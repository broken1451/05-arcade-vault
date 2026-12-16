import type { Category, Game, NeonColor } from "@/lib/games";
import { createPublicClient } from "@/lib/supabase/public";
import type { Tables } from "@/lib/supabase/types";
// Forma del catálogo leído de Supabase. Sustituirá a `Game` cuando la app
// deje de usar la lista fija.
export type CatalogGame = Omit<Game, "best" | "plays"> & {
  hasLeaderboard: boolean;
  best: number | null; // null: sin puntuaciones
  plays: number;
};
type Stats = Pick<Tables<"game_stats">, "best" | "plays">;
function toGame(row: Tables<"games">, stats?: Stats | null): CatalogGame {
  return {
    id: row.id,
    title: row.title,
    short: row.short,
    long: row.long,
    cat: row.cat as Category, // la base lo restringe con un check
    cover: row.cover,
    color: row.color as NeonColor, // ídem
    hasLeaderboard: row.has_leaderboard,
    best: stats?.best ?? null,
    plays: stats?.plays ?? 0,
  };
}
export async function getGames(): Promise<CatalogGame[]> {
  const supabase = createPublicClient();
  const [games, stats] = await Promise.all([
    supabase.from("games").select("*").order("sort_order"),
    supabase.from("game_stats").select("*"),
  ]);
  if (games.error) throw games.error;
  if (stats.error) throw stats.error;
  const byId = new Map(stats.data.map((s) => [s.game_id, s]));
  return games.data.map((row) => toGame(row, byId.get(row.id)));
}
export async function getGame(id: string): Promise<CatalogGame | null> {
  const supabase = createPublicClient();
  const [game, stats] = await Promise.all([
    supabase.from("games").select("*").eq("id", id).maybeSingle(),
    supabase.from("game_stats").select("*").eq("game_id", id).maybeSingle(),
  ]);
  if (game.error) throw game.error;
  if (stats.error) throw stats.error;
  return game.data ? toGame(game.data, stats.data) : null;
}
