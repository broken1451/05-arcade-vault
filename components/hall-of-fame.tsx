"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getPlayerBest, getTopScores } from "@/lib/data/scores";
import type { Game, ScoreRow } from "@/lib/games";
import { useSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
const fmt = (n: number) => n.toLocaleString("es-ES");
const PODIUM = [" top1", " top2", " top3"];
export function HallOfFame({ games }: { games: Game[] }) {
  const { user } = useSession();
  const [tab, setTab] = useState("asteroides");
  const [attempt, setAttempt] = useState(0);
  const game = games.find((g) => g.id === tab) ?? games[0];
  const ranked = game.hasLeaderboard;
  // Mismo recorte que al guardar: ver game-player.
  const playerName = user?.name.slice(0, 10).trim();
  // Cada respuesta se guarda con su clave: así nunca se pinta la de otra
  // pestaña, y "cargando" es simplemente no tener aún la de la clave actual.
  const key = `${game.id}|${attempt}`;
  const bestKey = `${key}|${playerName}`;
  const [top, setTop] = useState<{ key: string; rows: ScoreRow[] | null }>();
  const [mine, setMine] = useState<{ key: string; row: ScoreRow | null }>();
  useEffect(() => {
    if (!ranked) return;
    let stale = false;
    getTopScores(createClient(), game.id, 12)
      .catch((error) => {
        console.warn("No se pudo cargar el ranking", error);
        return null;
      })
      .then((rows) => {
        if (!stale) setTop({ key, rows });
      });
    return () => {
      stale = true;
    };
  }, [key, game.id, ranked]);
  useEffect(() => {
    if (!ranked || !playerName) return;
    let stale = false;
    getPlayerBest(createClient(), game.id, playerName)
      .then((row) => {
        if (!stale) setMine({ key: bestKey, row });
      })
      // La marca propia es un extra: si falla, se omite.
      .catch((error) => console.warn("No se pudo cargar tu marca", error));
    return () => {
      stale = true;
    };
  }, [bestKey, game.id, ranked, playerName]);
  const loading = ranked && top?.key !== key;
  const failed = ranked && !loading && !top?.rows;
  const rows = (ranked && !loading && top?.rows) || [];
  const best = mine?.key === bestKey ? mine.row : null;
  const slot = (i: number, className: string) => {
    const r = rows[i];
    return (
      <div className={"podium-slot " + className}>
        {i === 0 && <div className="pixel podium-champion">CAMPEÓN</div>}
        <div className="rank-num">0{i + 1}</div>
        <div className="name">{r?.name ?? "LIBRE"}</div>
        <div className="score">{r ? fmt(r.score) : "—"}</div>
        <div className="date">{r?.date ?? "—"}</div>
      </div>
    );
  };
  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>
      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            type="button"
            className={"chip" + (game.id === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="av-state" role="status">
          <div className="pixel neon-cyan av-state-title">
            CARGANDO RANKING<span className="blink">_</span>
          </div>
        </div>
      ) : failed ? (
        <div className="av-state" role="alert">
          <p>No se pudo cargar el ranking de {game.title}.</p>
          <button
            type="button"
            className="btn"
            onClick={() => setAttempt((n) => n + 1)}
          >
            REINTENTAR
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="av-state">
          <p>
            {ranked
              ? "Aún no hay puntuaciones. Juega una partida y estrena el ranking."
              : "Este juego aún no tiene ranking."}
          </p>
        </div>
      ) : (
        <>
          <div className="podium">
            {slot(1, "silver")}
            {slot(0, "gold")}
            {slot(2, "bronze")}
          </div>
          <div className="hall-table">
            <div className="th">
              <div>RANGO</div>
              <div>JUGADOR</div>
              <div>PUNTUACIÓN</div>
              <div>FECHA</div>
            </div>
            {rows.map((r, i) => (
              <div
                key={r.rank}
                className={"tr" + (PODIUM[i] ?? "")}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
                <div className="pl">{r.name}</div>
                <div className="sc">{fmt(r.score)}</div>
                <div className="dt">{r.date}</div>
              </div>
            ))}
            {best && (
              <>
                <div className="tr you-label">
                  ▸ TU MEJOR MARCA EN {game.title}
                </div>
                <div
                  className="tr you"
                  style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
                >
                  <div className="rk" style={{ color: "var(--yellow)" }}>
                    #{String(best.rank).padStart(2, "0")}
                  </div>
                  <div className="pl" style={{ color: "var(--yellow)" }}>
                    {best.name}
                  </div>
                  <div
                    className="sc"
                    style={{
                      color: "var(--yellow)",
                      textShadow: "0 0 6px rgba(245,255,0,0.5)",
                    }}
                  >
                    {fmt(best.score)}
                  </div>
                  <div className="dt">{best.date}</div>
                </div>
              </>
            )}
          </div>
        </>
      )}
      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
