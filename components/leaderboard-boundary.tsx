"use client";
import { catchError, type ErrorInfo } from "next/error";
import { LeaderboardFrame } from "@/components/leaderboard-frame";
// Si falla el ranking, el resto de la ficha sigue en pie.
function LeaderboardError(_props: object, { retry }: ErrorInfo) {
  return (
    <LeaderboardFrame>
      <div className="lb-state" role="alert">
        <p>No se pudo cargar el ranking.</p>
        <button type="button" className="btn" onClick={() => retry()}>
          REINTENTAR
        </button>
      </div>
    </LeaderboardFrame>
  );
}
export const LeaderboardBoundary = catchError(LeaderboardError);
