"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GameHud, type GameHudHandle } from "@/components/game-hud";
import { GameCanvas } from "@/components/games/game-canvas";
import { GameStart } from "@/components/games/game-start";
import { getGameText, getRealGame } from "@/components/games/registry";
import { TouchControls } from "@/components/games/touch-controls";
import { CaidaOptions } from "@/components/games/caida-options";
import { SkinPicker } from "@/components/games/skin-picker";
import { SKIN_LIST as AST_SKINS } from "@/lib/asteroids/skins";
import { SKIN_LIST as BB_SKINS } from "@/lib/bloque-buster/skins";
import { SKIN_LIST as GLOT_SKINS } from "@/lib/gloton/skins";
import { SKIN_LIST as RAN_SKINS } from "@/lib/ranaria/skins";
import { SKIN_LIST as SERP_SKINS } from "@/lib/serpentina/skins";
import {
  START_LEVELS,
  useAsteroidesSkin,
  useBloqueBusterSkin,
  useGlotonSkin,
  useRanariaSkin,
  useSerpentinaSkin,
  useLang,
  useScreenTheme,
  useSkin,
  useStartLevel,
} from "@/components/games/preferences";
import { CHALLENGES } from "@/lib/caida/challenges";
import type { ChallengeOutcome, GameOptions, GameStats } from "@/lib/engine";
import { saveScore } from "@/lib/data/scores";
import type { Game } from "@/lib/games";
import { useSession } from "@/lib/session";
import { formatNumber, MESSAGES } from "@/lib/i18n/dictionary";
import { createClient } from "@/lib/supabase/client";
export function GamePlayer({ game }: { game: Game }) {
  const { status, user } = useSession();
  const router = useRouter();
  // `proxy.ts` no ve el cierre de sesión con la partida abierta ni la vuelta
  // atrás a una ruta que Next conserva: se comprueba también aquí.
  useEffect(() => {
    if (status !== "guest") return;
    router.replace(
      `/auth?next=${encodeURIComponent(`/games/${game.id}/jugar`)}`,
    );
  }, [status, game.id, router]);
  const [lang] = useLang();
  const t = MESSAGES[lang];
  const fmt = (n: number) => formatNumber(n, t.numberLocale);
  const real = getRealGame(game.id); // sin entrada, la arena es simulada
  const texts = getGameText(t, game.id);
  const initialStats: GameStats = { score: 0, ...(real?.hud ?? { lives: 3 }) };
  // Puntos, vidas, líneas y nivel no son estado: los escribe GameHud en sus nodos.
  const statsRef = useRef(initialStats);
  const hudRef = useRef<GameHudHandle>(null);
  const showStats = (next: GameStats) => {
    statsRef.current = next;
    hudRef.current?.refresh();
  };
  const [paused, setPaused] = useState(false);
  const [savedTheme] = useScreenTheme();
  const [caidaSkin] = useSkin();
  const [astSkin, setAstSkin] = useAsteroidesSkin();
  const hasAstSkins = game.id === "asteroides";
  const [bbSkin, setBbSkin] = useBloqueBusterSkin();
  const hasBbSkins = game.id === "bloque-buster";
  const [serpSkin, setSerpSkin] = useSerpentinaSkin();
  const hasSerpSkins = game.id === "serpentina";
  const [ranSkin, setRanSkin] = useRanariaSkin();
  const hasRanSkins = game.id === "ranaria";
  const [glotSkin, setGlotSkin] = useGlotonSkin();
  const hasGlotSkins = game.id === "gloton";
  let skin: string = caidaSkin;
  if (hasAstSkins) skin = astSkin;
  else if (hasBbSkins) skin = bbSkin;
  else if (hasSerpSkins) skin = serpSkin;
  else if (hasRanSkins) skin = ranSkin;
  else if (hasGlotSkins) skin = glotSkin;
  const [startLevel, setStartLevel] = useStartLevel();
  const theme = real?.extras ? savedTheme : "neon";
  const [challenge, setChallenge] = useState<GameOptions["challenge"]>(null);
  const [outcome, setOutcome] = useState<ChallengeOutcome>();
  const [showControls, setShowControls] = useState(false);
  const nextLevel =
    challenge && outcome?.won
      ? CHALLENGES.find((c) => c.id === challenge.id)?.levels[
          challenge.level + 1
        ] && challenge.level + 1
      : undefined;
  // Puntuación final; null mientras se juega.
  const [over, setOver] = useState<number | null>(null);
  const isOver = over !== null;
  // Se fija una sola vez, la acabe el motor o el botón de fin.
  const finish = (score: number) => setOver((previous) => previous ?? score);
  const [editedName, setEditedName] = useState<string | null>(null);
  // "taken": la base de datos rechaza el nombre porque es de una cuenta.
  const [save, setSave] = useState<
    "idle" | "saving" | "saved" | "taken" | "error"
  >("idle");
  // Identifica el guardado en curso. Evita filas duplicadas y que una
  // respuesta tardía marque como guardada la partida siguiente.
  const pendingSave = useRef<symbol | null>(null);
  const [run, setRun] = useState(0); // cambia para remontar el juego real
  const [started, setStarted] = useState(false); // pantalla de inicio superada
  const waiting = real !== undefined && !started;
  const playing = real !== undefined && started && !isOver;
  // La sesión se hidrata tras el primer render, así que el nombre se deriva
  // en lugar de copiarse a un estado inicial. Con cuenta, es siempre el suyo.
  const name = user?.name ?? editedName ?? t.player.guest;
  useEffect(() => {
    if (real || isOver || paused) return;
    const t = setInterval(() => {
      const s = statsRef.current;
      const score = s.score + Math.floor(10 + Math.random() * 90);
      statsRef.current = { ...s, score };
      hudRef.current?.refresh();
    }, 220);
    return () => clearInterval(t);
  }, [real, isOver, paused]);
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
    showStats(initialStats);
    setPaused(false);
    setOver(null);
    pendingSave.current = null;
    setSave("idle");
    setOutcome(undefined);
    setShowControls(false);
    setRun((r) => r + 1);
  };
  // Cambiar de modo o de nivel vuelve a la pantalla de inicio.
  const selectChallenge = (next: GameOptions["challenge"]) => {
    restart();
    setChallenge(next);
    setStarted(false);
  };
  // Al navegar, Next oculta la ruta sin desmontarla y el motor se destruye:
  // la partida se reinicia también en React.
  useLayoutEffect(() => {
    if (!real) return;
    return () => {
      statsRef.current = { score: 0, ...real.hud };
      setPaused(false);
      setOver(null);
      pendingSave.current = null;
      setSave("idle");
      setOutcome(undefined);
      setStarted(false);
    };
  }, [real]);
  const handleSave = async () => {
    if (pendingSave.current || over === null) return;
    const request = Symbol();
    pendingSave.current = request;
    setSave("saving");
    let result: "saved" | "taken" | "error" = "saved";
    try {
      await saveScore(createClient(), { gameId: game.id, name, score: over });
    } catch (error) {
      console.warn("No se pudo guardar la puntuación", error);
      // 42501: la política de la base de datos no admite la fila.
      const code = (error as { code?: string }).code;
      result = code === "42501" ? "taken" : "error";
    }
    if (pendingSave.current !== request) return;
    // Tras guardar se deja el ref ocupado hasta la siguiente partida.
    if (result !== "saved") pendingSave.current = null;
    setSave(result);
  };
  return (
    <div className="av-player fade-in" data-playing={playing || undefined}>
      <div className="player-hud">
        <GameHud
          ref={hudRef}
          t={t}
          name={name}
          initial={initialStats}
          statsRef={statsRef}
          simulated={!real}
        />
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            disabled={waiting}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? t.player.resume : t.player.pause}
          </button>
          <button
            type="button"
            className="btn magenta"
            disabled={waiting}
            onClick={() => finish(statsRef.current.score)}
          >
            {t.player.end}
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost">
            {t.player.exit}
          </Link>
        </div>
      </div>
      {real?.extras && (
        <CaidaOptions
          challenge={challenge}
          onChallenge={selectChallenge}
          locked={playing}
        />
      )}
      {hasAstSkins && (
        <SkinPicker
          value={astSkin}
          options={AST_SKINS}
          onChange={(id) => setAstSkin(id as typeof astSkin)}
        />
      )}
      {hasBbSkins && (
        <SkinPicker
          value={bbSkin}
          options={BB_SKINS}
          onChange={(id) => setBbSkin(id as typeof bbSkin)}
        />
      )}
      {hasSerpSkins && (
        <SkinPicker
          value={serpSkin}
          options={SERP_SKINS}
          onChange={(id) => setSerpSkin(id as typeof serpSkin)}
        />
      )}
      {hasRanSkins && (
        <SkinPicker
          value={ranSkin}
          options={RAN_SKINS}
          onChange={(id) => setRanSkin(id as typeof ranSkin)}
        />
      )}
      {hasGlotSkins && (
        <SkinPicker
          value={glotSkin}
          options={GLOT_SKINS}
          onChange={(id) => setGlotSkin(id as typeof glotSkin)}
        />
      )}
      <div className="crt">
        <div
          className="crt-screen"
          data-theme={theme}
          data-skin={
            real?.extras ||
            hasAstSkins ||
            hasBbSkins ||
            hasSerpSkins ||
            hasRanSkins ||
            hasGlotSkins
              ? skin
              : undefined
          }
        >
          {real && texts && !started ? (
            <GameStart
              title={texts.title}
              controls={texts.controls}
              prompt={texts.startPrompt}
              credit={texts.credit}
              onStart={() => setStarted(true)}
            />
          ) : real ? (
            <GameCanvas
              key={run}
              create={real.create}
              paused={paused || isOver}
              theme={theme}
              skin={skin}
              options={{ startLevel: Number(startLevel), challenge, lang }}
              onStats={showStats}
              onGameOver={(finalScore, result) => {
                setOutcome(result);
                finish(finalScore);
              }}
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
          {paused && !isOver && (
            <div
              className="crt-content"
              style={{ background: "var(--scrim)", zIndex: 5 }}
            >
              <div className="pause-menu">
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  {t.player.paused}
                </div>
                {!real?.extras ? (
                  <div
                    className="mono"
                    style={{
                      fontSize: 11,
                      color: "var(--ink-dim)",
                      marginTop: 10,
                      letterSpacing: "0.16em",
                    }}
                  >
                    {real ? (
                      <>
                        <span className="prompt-keys">
                          {t.player.pauseHintReal}
                        </span>
                        <span className="prompt-touch">
                          {t.touch.pauseHint}
                        </span>
                      </>
                    ) : (
                      t.player.pauseHintSim
                    )}
                  </div>
                ) : showControls && texts ? (
                  <>
                    <ul>
                      {texts.controls.map(({ keys, action }) => (
                        <li key={action}>
                          <b>{keys.join(" ")}</b> {action}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setShowControls(false)}
                    >
                      {t.player.back}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setPaused(false)}
                    >
                      {t.player.resume}
                    </button>
                    <button type="button" className="btn" onClick={restart}>
                      {t.player.restart}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setShowControls(true)}
                    >
                      {t.player.viewControls}
                    </button>
                    {!challenge && (
                      <label>
                        {t.player.startLevel}
                        <select
                          value={startLevel}
                          onChange={(e) => {
                            setStartLevel(e.target.value as typeof startLevel);
                            e.target.blur();
                          }}
                        >
                          {START_LEVELS.map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">{t.player.signalOk}</span>
          <span>{texts?.title ?? game.title} · CRT-83 · 60 HZ</span>
          <span>{t.player.load}</span>
        </div>
      </div>
      {real && playing && (
        <TouchControls
          buttons={real.touch}
          paused={paused}
          onTogglePause={() => setPaused((p) => !p)}
        />
      )}
      {isOver && (
        <div className="modal-bd">
          <div className="modal">
            <h2>
              {outcome
                ? outcome.won
                  ? t.player.victory
                  : t.player.defeat
                : t.player.gameOver}
            </h2>
            <div className="final-label">{t.player.finalScore}</div>
            <div className="final">{fmt(over)}</div>
            {challenge ? (
              <div className="mono modal-note">
                {outcome?.text ?? t.player.challengeAbandoned}
              </div>
            ) : !game.hasLeaderboard ? (
              <div className="mono modal-note">{t.player.noLeaderboard}</div>
            ) : save === "saved" ? (
              <div className="toast-saved">{t.player.saved}</div>
            ) : (
              <>
                <div className="input-row">
                  {user ? (
                    <div className="account-score-name">{user.name}</div>
                  ) : (
                    <input
                      value={name}
                      disabled={save === "saving"}
                      onChange={(e) => {
                        setEditedName(
                          e.target.value.toUpperCase().slice(0, 10),
                        );
                        if (save === "taken") setSave("idle");
                      }}
                      placeholder={t.player.namePlaceholder}
                      aria-label={t.player.nameLabel}
                    />
                  )}
                  <button
                    type="button"
                    className="btn yellow"
                    disabled={save === "saving" || !name.trim()}
                    onClick={handleSave}
                  >
                    {save === "saving" ? t.player.saving : t.player.save}
                  </button>
                </div>
                {save === "taken" && (
                  <div className="mono modal-note error" role="alert">
                    {t.player.nameBelongsToAccount}
                  </div>
                )}
                {save === "error" && (
                  <div className="mono modal-note error" role="alert">
                    {t.player.saveError}
                  </div>
                )}
              </>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                {t.player.playAgain}
              </button>
              {challenge && nextLevel !== undefined && (
                <button
                  type="button"
                  className="btn yellow"
                  onClick={() => {
                    restart();
                    setChallenge({ id: challenge.id, level: nextLevel });
                  }}
                >
                  {t.player.nextLevel}
                </button>
              )}
              <Link href={`/games/${game.id}`} className="btn ghost">
                {t.player.viewGame}
              </Link>
              <Link href="/games" className="btn magenta">
                {t.player.backToVault}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
