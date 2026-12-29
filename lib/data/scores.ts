import type { SupabaseClient } from "@supabase/supabase-js";
import type { ScoreRow } from "@/lib/games";
import type { Database } from "@/lib/supabase/types";
// Reciben el cliente para servir tanto en el servidor como en el navegador.
type Client = SupabaseClient<Database>;
function toScoreRow(
  row: { name: string; score: number; created_at: string },
  rank: number,
): ScoreRow {
  return {
    rank,
    name: row.name,
    score: row.score,
    date: row.created_at,
  };
}
export async function getTopScores(
  client: Client,
  gameId: string,
  limit: number,
): Promise<ScoreRow[]> {
  const { data, error } = await client
    .from("scores")
    .select("name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return data.map((row, i) => toScoreRow(row, i + 1));
}
// Mejor marca de una cuenta, con su posición real en el ranking del juego.
export async function getPlayerBest(
  client: Client,
  gameId: string,
  userId: string,
): Promise<ScoreRow | null> {
  const best = await client
    .from("scores")
    .select("name, score, created_at")
    .eq("game_id", gameId)
    .eq("user_id", userId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (best.error) throw best.error;
  if (!best.data) return null;
  const { score, created_at } = best.data;
  const ahead = await client
    .from("scores")
    .select("*", { count: "exact", head: true })
    .eq("game_id", gameId)
    .or(
      `score.gt.${score},and(score.eq.${score},created_at.lt."${created_at}")`,
    );
  if (ahead.error) throw ahead.error;
  return toScoreRow(best.data, (ahead.count ?? 0) + 1);
}
export async function saveScore(
  client: Client,
  entry: { gameId: string; name: string; score: number },
): Promise<void> {
  const { error } = await client.from("scores").insert({
    game_id: entry.gameId,
    name: entry.name.trim(),
    score: entry.score,
  });
  if (error) throw error;
}
