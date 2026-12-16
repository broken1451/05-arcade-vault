import { connection } from "next/server";
import type { Category, Game, NeonColor } from "@/lib/games";
import { createPublicClient } from "@/lib/supabase/public";
import type { Tables } from "@/lib/supabase/types";
type Stats = Pick<Tables<"game_stats">, "best" | "plays">;
function toGame(row: Tables<"games">, stats?: Stats | null): Game {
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
// `connection()` deja las consultas para el momento de la petición: así "best"
// y "plays" no quedan congelados en el HTML generado al compilar.
export async function getGames(): Promise<Game[]> {
  await connection();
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
export async function getGame(id: string): Promise<Game | null> {
  await connection();
  const supabase = createPublicClient();
  const [game, stats] = await Promise.all([
    supabase.from("games").select("*").eq("id", id).maybeSingle(),
    supabase.from("game_stats").select("*").eq("game_id", id).maybeSingle(),
  ]);
  if (game.error) throw game.error;
  if (stats.error) throw stats.error;
  return game.data ? toGame(game.data, stats.data) : null;
}
