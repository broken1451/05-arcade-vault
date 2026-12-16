"use client";
import { useEffect, useEffectEvent, useRef } from "react";
import type { ChallengeOutcome, CreateGame, GameEngine, GameOptions, GameStats } from "@/lib/engine";
interface GameCanvasProps {
  create: CreateGame;
  paused: boolean;
  theme: string;
  skin: string;
  options: GameOptions;
  onStats: (stats: GameStats) => void;
  onGameOver: (finalScore: number, challenge?: ChallengeOutcome) => void;
}
// Al montarse empieza una partida; para reiniciar, se remonta con otra `key`.
export function GameCanvas({
  create,
  paused,
  theme,
  skin,
  options,
  onStats,
  onGameOver,
}: Readonly<GameCanvasProps>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine>(null);
  const handleStats = useEffectEvent(onStats);
  const handleGameOver = useEffectEvent(onGameOver);
  const initialOptions = useEffectEvent(() => options); // solo cuentan al empezar
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // El buffer sigue a los píxeles reales de la pantalla para verse nítido.
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = Math.round(canvas.clientWidth * dpr);
      const height = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("resize", resize); // cambios de devicePixelRatio (zoom)
    const engine = create(
      canvas,
      {
        onStats: (stats) => handleStats(stats),
        onGameOver: (finalScore, challenge) => handleGameOver(finalScore, challenge),
      },
      initialOptions(),
    );
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.destroy();
      engineRef.current = null;
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [create]);
  useEffect(() => {
    if (paused) engineRef.current?.pause();
    else engineRef.current?.resume();
  }, [paused]);
  // Corre tras el commit, con el `data-theme` de la pantalla ya actualizado.
  useEffect(() => {
    engineRef.current?.refreshTheme?.();
  }, [theme, skin]);
  return (
    <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
  );
}
