import type { SupabaseClient } from "@supabase/supabase-js";
import type { ScoreRow } from "@/lib/games";
import type { Database } from "@/lib/supabase/types";
// Reciben el cliente para servir tanto en el servidor como en el navegador.
type Client = SupabaseClient<Database>;
// Zona fija: servidor y navegador deben mostrar la misma fecha.
const dateFormat = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});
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
  return data.map((row, i) => ({
    rank: i + 1,
    name: row.name,
    score: row.score,
    date: dateFormat.format(new Date(row.created_at)),
  }));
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
