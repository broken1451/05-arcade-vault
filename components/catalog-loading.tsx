"use client";
import { useMessages } from "@/components/games/preferences";
export function CatalogLoading() {
  const t = useMessages().states;
  return (
    <div className="av-state" role="status">
      <div className="pixel neon-cyan av-state-title">
        {t.loadingGames}<span className="blink">_</span>
      </div>
    </div>
  );
}
