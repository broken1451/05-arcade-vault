"use client";
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type Ref,
  type RefObject,
} from "react";
import type { GameStats } from "@/lib/engine";
import { formatNumber, type Messages } from "@/lib/i18n/dictionary";
export interface GameHudHandle {
  refresh: () => void;
}
interface GameHudProps {
  t: Messages;
  name: string;
  initial: GameStats; // decide qué casillas existen y lo que pinta el servidor
  statsRef: RefObject<GameStats>;
  simulated: boolean; // sin motor, el nivel sale de la puntuación
  ref: Ref<GameHudHandle>;
}
const hearts = (lives: number) => "♥ ".repeat(lives).trim() || "—";
const pad = (level: number) => String(level).padStart(2, "0");
function write(node: HTMLElement | null, text: string) {
  if (node && node.textContent !== text) node.textContent = text;
}
// Los valores de la partida se escriben directamente en sus nodos, sin estado,
// para que un punto o una vida no vuelvan a renderizar el reproductor. React
// solo pinta el valor inicial, que no cambia y por eso no pisa lo escrito.
export function GameHud({
  t,
  name,
  initial,
  statsRef,
  simulated,
  ref,
}: Readonly<GameHudProps>) {
  const scoreRef = useRef<HTMLDivElement>(null);
  const livesRef = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const levelRef = useRef<HTMLDivElement>(null);
  const refresh = () => {
    const { score, lives, lines, level } = statsRef.current;
    write(scoreRef.current, formatNumber(score, t.numberLocale));
    if (lives !== undefined) write(livesRef.current, hearts(lives));
    if (lines !== undefined) write(linesRef.current, String(lines));
    const current = simulated ? 1 + Math.floor(score / 2500) : (level ?? 1);
    write(levelRef.current, pad(current));
  };
  useImperativeHandle(ref, () => ({ refresh }));
  // También corre al volver a una ruta oculta y al cambiar de idioma.
  useLayoutEffect(refresh);
  return (
    <div className="hud-stats">
      <div className="hud-stat hud-name">
        <div className="l">{t.player.hud.player}</div>
        <div className="v" style={{ color: "var(--ink)" }}>
          {name}
        </div>
      </div>
      <div className="hud-stat">
        <div className="l">{t.player.hud.score}</div>
        <div className="v" ref={scoreRef}>
          {formatNumber(initial.score, t.numberLocale)}
        </div>
      </div>
      {initial.lives !== undefined && (
        <div className="hud-stat lives">
          <div className="l">{t.player.hud.lives}</div>
          <div className="v" ref={livesRef}>
            {hearts(initial.lives)}
          </div>
        </div>
      )}
      {initial.lines !== undefined && (
        <div className="hud-stat">
          <div className="l">{t.player.hud.lines}</div>
          <div className="v" ref={linesRef}>
            {initial.lines}
          </div>
        </div>
      )}
      <div className="hud-stat level">
        <div className="l">{t.player.hud.level}</div>
        <div className="v" ref={levelRef}>
          {pad(initial.level ?? 1)}
        </div>
      </div>
    </div>
  );
}
