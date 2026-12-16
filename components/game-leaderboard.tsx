import { connection } from "next/server";
import { LeaderboardFrame } from "@/components/leaderboard-frame";
import { getTopScores } from "@/lib/data/scores";
import type { Game } from "@/lib/games";
import { createPublicClient } from "@/lib/supabase/public";
const PODIUM = [" top1", " top2", " top3"];
export async function GameLeaderboard({ game }: { game: Game }) {
  await connection(); // el ranking se lee en cada visita
  const scores = game.hasLeaderboard
    ? await getTopScores(createPublicClient(), game.id, 10)
    : [];
  return (
    <LeaderboardFrame>
      {scores.length === 0 && (
        <div className="lb-state">
          <p>
            {game.hasLeaderboard
              ? "Aún no hay puntuaciones. Juega una partida y estrena el ranking."
              : "Este juego aún no tiene ranking."}
          </p>
        </div>
      )}
      {scores.map((r, i) => (
        <div key={r.rank} className={"lb-row" + (PODIUM[i] ?? "")}>
          <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
          <div className="pl">
            {r.name}
            <div className="lb-date">{r.date}</div>
          </div>
          <div className="sc">{r.score.toLocaleString("es-ES")}</div>
        </div>
      ))}
    </LeaderboardFrame>
  );
}
export function GameLeaderboardLoading() {
  return (
    <LeaderboardFrame>
      <div className="lb-state" role="status">
        <p>
          CARGANDO RANKING<span className="blink">_</span>
        </p>
      </div>
    </LeaderboardFrame>
  );
}
