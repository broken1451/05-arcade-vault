"use client";
import { useEffect, useEffectEvent, useRef } from "react";
import {
  createAsteroids,
  type AsteroidsEngine,
  type GameStats,
} from "@/lib/asteroids/engine";
interface AsteroidsGameProps {
  paused: boolean;
  onStats: (stats: GameStats) => void;
  onGameOver: (finalScore: number) => void;
}
// Al montarse empieza una partida; para reiniciar, se remonta con otra `key`.
export function AsteroidsGame({
  paused,
  onStats,
  onGameOver,
}: Readonly<AsteroidsGameProps>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsteroidsEngine>(null);
  const handleStats = useEffectEvent(onStats);
  const handleGameOver = useEffectEvent(onGameOver);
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
    const engine = createAsteroids(canvas, {
      onStats: (stats) => handleStats(stats),
      onGameOver: (finalScore) => handleGameOver(finalScore),
    });
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.destroy();
      engineRef.current = null;
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);
  useEffect(() => {
    if (paused) engineRef.current?.pause();
    else engineRef.current?.resume();
  }, [paused]);
  return (
    <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
  );
}
