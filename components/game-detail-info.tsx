"use client";
import Link from "next/link";
import { useMessages } from "@/components/games/preferences";
import type { Game } from "@/lib/games";
import { formatNumber, localizeGame } from "@/lib/i18n/dictionary";
// Textos fijos de la ficha. Título y descripciones vienen de Supabase y se traducen con `catalog` del diccionario.
export function GameDetailInfo({ game: raw }: Readonly<{ game: Game }>) {
  const m = useMessages();
  const game = localizeGame(raw, m);
  const t = m.gameDetail;
  return (
    <div style={{ marginTop: 20 }} className="detail-info">
      <div className="detail-tags">
        <span>{game.cat}</span>
        <span>{t.players}</span>
        <span>{t.input}</span>
        <span>{t.era}</span>
      </div>
      <h2 className="neon-cyan">{game.title}</h2>
      <p>{game.long}</p>
      <div className="stat-strip">
        <div>
          <div className="l">{t.plays}</div>
          <div className="v">{formatNumber(game.plays, m.numberLocale)}</div>
        </div>
        <div>
          <div className="l">{t.bestGlobal}</div>
          <div
            className="v"
            style={{
              color: "var(--magenta)",
              textShadow: "0 0 6px rgba(255,0,110,0.5)",
            }}
          >
            {game.best === null ? "—" : formatNumber(game.best, m.numberLocale)}
          </div>
        </div>
        <div>
          <div className="l">{t.difficulty}</div>
          <div
            className="v"
            style={{
              color: "var(--yellow)",
              textShadow: "0 0 6px rgba(245,255,0,0.5)",
            }}
          >
            ★ ★ ★ ☆ ☆
          </div>
        </div>
      </div>
      <div className="detail-actions">
        {/* Sin precarga: Next guardaría la redirección del invitado y la repetiría tras entrar. */}
        <Link
          href={`/games/${game.id}/jugar`}
          prefetch={false}
          className="btn xl pulse"
        >
          {t.playNow}
        </Link>
        <Link href="/games" className="btn ghost lg">
          {m.player.backToVault}
        </Link>
      </div>
    </div>
  );
}
