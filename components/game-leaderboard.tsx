import { connection } from "next/server";
import { LeaderboardLoading, LeaderboardRows } from "@/components/leaderboard-rows";
import { getTopScores } from "@/lib/data/scores";
import type { Game } from "@/lib/games";
import { createPublicClient } from "@/lib/supabase/public";
export async function GameLeaderboard({ game }: { game: Game }) {
  await connection(); // el ranking se lee en cada visita
  const scores = game.hasLeaderboard
    ? await getTopScores(createPublicClient(), game.id, 10)
    : [];
  return <LeaderboardRows scores={scores} ranked={game.hasLeaderboard} />;
}
export const GameLeaderboardLoading = LeaderboardLoading;
