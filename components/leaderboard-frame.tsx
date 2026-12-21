"use client";
import type { ReactNode } from "react";
import { useMessages } from "@/components/games/preferences";
export function LeaderboardFrame({ children }: { children: ReactNode }) {
  const t = useMessages().leaderboard;
  return (
    <div className="leaderboard">
      <h3>{t.title}</h3>
      {children}
    </div>
  );
}
