"use client";
import { useMessages } from "@/components/games/preferences";
import { LeaderboardFrame } from "@/components/leaderboard-frame";
import type { ScoreRow } from "@/lib/games";
import { formatDate, formatNumber } from "@/lib/i18n/dictionary";
const PODIUM = [" top1", " top2", " top3"];
// Parte cliente del ranking: el servidor lee las filas y aquí se les da idioma.
export function LeaderboardRows({ scores, ranked }: Readonly<{ scores: ScoreRow[]; ranked: boolean }>) {
  const m = useMessages();
  return (
    <LeaderboardFrame>
      {scores.length === 0 && (
        <div className="lb-state">
          <p>{ranked ? m.leaderboard.empty : m.leaderboard.unranked}</p>
        </div>
      )}
      {scores.map((r, i) => (
        <div key={r.rank} className={"lb-row" + (PODIUM[i] ?? "")}>
          <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
          <div className="pl">
            {r.name}
            <div className="lb-date">{formatDate(r.date, m.dateLocale)}</div>
          </div>
          <div className="sc">{formatNumber(r.score, m.numberLocale)}</div>
        </div>
      ))}
    </LeaderboardFrame>
  );
}
export function LeaderboardLoading() {
  const t = useMessages().leaderboard;
  return (
    <LeaderboardFrame>
      <div className="lb-state" role="status">
        <p>
          {t.loading}<span className="blink">_</span>
        </p>
      </div>
    </LeaderboardFrame>
  );
}
