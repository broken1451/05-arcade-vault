"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AsteroidsGame } from "@/components/asteroids-game";
import { AsteroidsStart } from "@/components/asteroids-start";
import type { GameStats } from "@/lib/asteroids/engine";
import { saveScore } from "@/lib/data/scores";
import type { Game } from "@/lib/games";
import { useSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/client";
const fmt = (n: number) => n.toLocaleString("es-ES");
export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  // Único juego real; el resto usa la arena simulada.
  const isAsteroids = game.id === "asteroides";
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [editedName, setEditedName] = useState<string | null>(null);
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  // Identifica el guardado en curso. Evita filas duplicadas y que una
  // respuesta tardía marque como guardada la partida siguiente.
  const pendingSave = useRef<symbol | null>(null);
  const [engineLevel, setEngineLevel] = useState(1);
  const [run, setRun] = useState(0); // cambia para remontar el juego real
  const [started, setStarted] = useState(false); // pantalla de inicio superada
  const waiting = isAsteroids && !started;
  const playing = isAsteroids && started && !over;
  // La sesión se hidrata tras el primer render, así que el nombre se deriva
  // en lugar de copiarse a un estado inicial.
  const name = editedName ?? user?.name.slice(0, 10) ?? "INVITADO";
  const level = isAsteroids ? engineLevel : 1 + Math.floor(score / 2500);
  useEffect(() => {
    if (isAsteroids || over || paused) return;
    const t = setInterval(
      () => setScore((s) => s + Math.floor(10 + Math.random() * 90)),
      220,
    );
    return () => clearInterval(t);
  }, [isAsteroids, over, paused]);
  // Pausa con P/Esc y automática al perder el foco; nunca se reanuda sola.
  useEffect(() => {
    if (!playing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "KeyP" && e.code !== "Escape") return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      setPaused((p) => !p);
    };
    const pause = () => setPaused(true);
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [playing]);
  const restart = () => {
    setScore(0);
    setLives(3);
    setPaused(false);
    setOver(false);
    pendingSave.current = null;
    setSave("idle");
    setEngineLevel(1);
    setRun((r) => r + 1);
  };
  const handleStats = (stats: GameStats) => {
    setScore(stats.score);
    setLives(stats.lives);
    setEngineLevel(stats.level);
  };
  // Al navegar, Next oculta la ruta sin desmontarla y el motor se destruye:
  // la partida se reinicia también en React.
  useLayoutEffect(() => {
    if (!isAsteroids) return;
    return () => {
      setScore(0);
      setLives(3);
      setEngineLevel(1);
      setPaused(false);
      setOver(false);
      pendingSave.current = null;
      setSave("idle");
      setStarted(false);
    };
  }, [isAsteroids]);
  const handleSave = async () => {
    if (pendingSave.current) return;
    const request = Symbol();
    pendingSave.current = request;
    setSave("saving");
    let result: "saved" | "error" = "saved";
    try {
      await saveScore(createClient(), { gameId: game.id, name, score });
    } catch (error) {
      console.warn("No se pudo guardar la puntuación", error);
      result = "error";
    }
    if (pendingSave.current !== request) return;
    // Tras guardar se deja el ref ocupado hasta la siguiente partida.
    if (result === "error") pendingSave.current = null;
    setSave(result);
  };
  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>{name}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{fmt(score)}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            disabled={waiting}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            type="button"
            className="btn magenta"
            disabled={waiting}
            onClick={() => setOver(true)}
          >
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>
      <div className="crt">
        <div className="crt-screen">
          {waiting ? (
            <AsteroidsStart onStart={() => setStarted(true)} />
          ) : isAsteroids ? (
            <AsteroidsGame
              key={run}
              paused={paused || over}
              onStats={handleStats}
              onGameOver={() => setOver(true)}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {paused && (
            <div className="crt-content" style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}>
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>EN PAUSA</div>
                <div
                  className="mono"
                  style={{ fontSize: 11, color: "var(--ink-dim)", marginTop: 10, letterSpacing: "0.16em" }}
                >
                  {isAsteroids ? "PULSA P, ESC O REANUDAR" : "PULSA REANUDAR PARA CONTINUAR"}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>
      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{fmt(score)}</div>
            {!game.hasLeaderboard ? (
              <div className="mono modal-note">
                ESTE JUEGO AÚN NO TIENE RANKING
              </div>
            ) : save === "saved" ? (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            ) : (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    disabled={save === "saving"}
                    onChange={(e) =>
                      setEditedName(e.target.value.toUpperCase().slice(0, 10))
                    }
                    placeholder="TUS INICIALES"
                    aria-label="Tu nombre"
                  />
                  <button
                    type="button"
                    className="btn yellow"
                    disabled={save === "saving" || !name.trim()}
                    onClick={handleSave}
                  >
                    {save === "saving" ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {save === "error" && (
                  <div className="mono modal-note error" role="alert">
                    No se guardó la puntuación. Revisa tu conexión y vuelve a
                    pulsar Guardar.
                  </div>
                )}
              </>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
