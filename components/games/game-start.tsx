"use client";
import { useEffect, useEffectEvent } from "react";
import { useMessages } from "@/components/games/preferences";
import type { GameControl } from "@/components/games/registry";
interface GameStartProps {
  title: string;
  controls: GameControl[];
  prompt: string;
  credit?: string;
  onStart: () => void;
}
export function GameStart({
  title,
  controls,
  prompt,
  credit,
  onStart,
}: Readonly<GameStartProps>) {
  const t = useMessages();
  const handleStart = useEffectEvent(onStart);
  // En escritorio ancho no se arranca al hacer clic: sigue siendo Espacio.
  const onTap = () => {
    if (window.matchMedia("(pointer: coarse), (max-width: 620px)").matches)
      onStart();
  };
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.matches("input, textarea, select")
      )
        return;
      e.preventDefault(); // ni desplaza la página ni pulsa el botón con el foco
      if (!e.repeat) handleStart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return (
    <div className="game-start" onClick={onTap}>
      <h2 className="neon-cyan">{title}</h2>
      <dl className={controls.length > 6 ? "two" : undefined}>
        {controls.map(({ keys, action }) => (
          <div key={action}>
            <dt>
              {keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
      {credit && <small>{credit}</small>}
      <p className="neon-yellow">
        <span className="prompt-keys">{prompt}</span>
        <span className="prompt-touch">{t.touch.startPrompt}</span>
      </p>
    </div>
  );
}
