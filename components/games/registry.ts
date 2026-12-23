// Juegos reales, por `id`. Los que no están aquí usan la arena simulada.
import { createAsteroids } from "@/lib/asteroids/engine";
import { createBloqueBuster } from "@/lib/bloque-buster/engine";
import { createCaida } from "@/lib/caida/engine";
import type { CreateGame, GameStats } from "@/lib/engine";
import type { Messages } from "@/lib/i18n/dictionary";
import { createInvasores } from "@/lib/invasores/engine";
import { createRanaria } from "@/lib/ranaria/engine";
import { createSerpentina } from "@/lib/serpentina/engine";
export interface GameControl {
  keys: string[];
  action: string;
}
// Textos visibles del juego, del diccionario: título, controles, aviso de inicio y crédito de los assets.
export interface GameText {
  title: string;
  startPrompt: string;
  credit?: string;
  controls: GameControl[];
}
export interface RealGame {
  create: CreateGame;
  // Datos del HUD además de la puntuación, con su valor al empezar.
  hud: Omit<GameStats, "score">;
  extras?: boolean; // temas, skins, sonido, desafíos y menú de pausa
}
const GAMES: Record<string, RealGame> = {
  asteroides: {
    create: createAsteroids,
    hud: { lives: 3, level: 1 },
  },
  caida: {
    create: createCaida,
    hud: { lines: 0, level: 1 },
    extras: true,
  },
  "bloque-buster": {
    create: createBloqueBuster,
    hud: { lives: 3, level: 1 },
  },
  serpentina: {
    create: createSerpentina,
    hud: { level: 1 },
  },
  invasores: {
    create: createInvasores,
    hud: { lives: 3, level: 1 },
  },
  ranaria: {
    create: createRanaria,
    hud: { lives: 3, level: 1 },
  },
};
export const getRealGame = (id: string): RealGame | undefined =>
  Object.hasOwn(GAMES, id) ? GAMES[id] : undefined;
export const getGameText = (messages: Messages, id: string): GameText | undefined =>
  Object.hasOwn(messages.games, id) ? messages.games[id as keyof Messages["games"]] : undefined;
