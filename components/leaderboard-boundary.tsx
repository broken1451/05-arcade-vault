"use client";
import { catchError, type ErrorInfo } from "next/error";
import { useMessages } from "@/components/games/preferences";
import { LeaderboardFrame } from "@/components/leaderboard-frame";
// Si falla el ranking, el resto de la ficha sigue en pie.
function LeaderboardError(_props: object, { retry }: ErrorInfo) {
  const m = useMessages();
  return (
    <LeaderboardFrame>
      <div className="lb-state" role="alert">
        <p>{m.leaderboard.loadError}</p>
        <button type="button" className="btn" onClick={() => retry()}>
          {m.states.retry}
        </button>
      </div>
    </LeaderboardFrame>
  );
}
export const LeaderboardBoundary = catchError(LeaderboardError);
