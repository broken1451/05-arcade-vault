import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GameDetailInfo } from "@/components/game-detail-info";
import {
  GameLeaderboard,
  GameLeaderboardLoading,
} from "@/components/game-leaderboard";
import { LeaderboardBoundary } from "@/components/leaderboard-boundary";
import { getGame } from "@/lib/data/games";
export default function GameDetailPage({ params }: PageProps<"/games/[id]">) {
  return (
    <Suspense fallback={<div className="av-detail" aria-busy="true" />}>
      <GameDetail params={params} />
    </Suspense>
  );
}
async function GameDetail({ params }: Pick<PageProps<"/games/[id]">, "params">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();
  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover}></div>
        </div>
        <GameDetailInfo game={game} />
      </div>
      <aside>
        <LeaderboardBoundary>
          <Suspense fallback={<GameLeaderboardLoading />}>
            <GameLeaderboard game={game} />
          </Suspense>
        </LeaderboardBoundary>
      </aside>
    </div>
  );
}
