import type { ReactNode } from "react";
export function LeaderboardFrame({ children }: { children: ReactNode }) {
  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>
      {children}
    </div>
  );
}
