// Contrato común de los motores de juego.
export interface GameStats {
  score: number;
  lives?: number; // solo Asteroides
  level?: number;
  lines?: number; // solo CAÍDA
}
export interface GameOptions {
  startLevel?: number;
  challenge?: { id: string; level: number } | null;
}
export interface ChallengeOutcome {
  won: boolean;
  text: string;
}
export interface EngineCallbacks {
  onStats: (stats: GameStats) => void; // solo cuando cambia algún valor
  onGameOver: (finalScore: number, challenge?: ChallengeOutcome) => void; // una vez por partida
}
export interface GameEngine {
  start: () => void; // partida nueva desde cero
  pause: () => void;
  resume: () => void;
  refreshTheme?: () => void; // vuelve a leer tema y skin
  destroy: () => void; // cancela el bucle y quita los listeners
}
export type CreateGame = (
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
  options?: GameOptions,
) => GameEngine;
