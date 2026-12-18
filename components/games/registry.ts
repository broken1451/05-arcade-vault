// Juegos reales, por `id`. Los que no están aquí usan la arena simulada.
import { createAsteroids } from "@/lib/asteroids/engine";
import { createBloqueBuster } from "@/lib/bloque-buster/engine";
import { createCaida } from "@/lib/caida/engine";
import type { CreateGame, GameStats } from "@/lib/engine";
import { createSerpentina } from "@/lib/serpentina/engine";
export interface GameControl {
  keys: string[];
  action: string;
}
export interface RealGame {
  create: CreateGame;
  title: string;
  controls: GameControl[];
  startPrompt: string;
  credit?: string; // autoría de los assets, en la pantalla de inicio
  // Datos del HUD además de la puntuación, con su valor al empezar.
  hud: Omit<GameStats, "score">;
  extras?: boolean; // temas, skins, sonido, desafíos y menú de pausa
}
const GAMES: Record<string, RealGame> = {
  asteroides: {
    create: createAsteroids,
    title: "ASTEROIDES",
    controls: [
      { keys: ["←", "→"], action: "Rotar" },
      { keys: ["↑"], action: "Propulsar" },
      { keys: ["Espacio"], action: "Disparar" },
      { keys: ["P", "Esc"], action: "Pausa" },
    ],
    startPrompt: "PULSA ESPACIO PARA EMPEZAR",
    hud: { lives: 3, level: 1 },
  },
  caida: {
    create: createCaida,
    title: "CAÍDA",
    controls: [
      { keys: ["←", "→"], action: "Mover" },
      { keys: ["↑", "X"], action: "Rotar" },
      { keys: ["↓"], action: "Bajar" },
      { keys: ["Espacio"], action: "Soltar" },
      { keys: ["C", "Shift"], action: "Reserva" },
      { keys: ["1", "2", "3"], action: "Power-up" },
      { keys: ["R"], action: "Rayo fila/col" },
      { keys: ["Q"], action: "Habilidades" },
      { keys: ["M"], action: "Silenciar" },
      { keys: ["P", "Esc"], action: "Pausa" },
    ],
    startPrompt: "PULSA ESPACIO PARA EMPEZAR",
    hud: { lines: 0, level: 1 },
    extras: true,
  },
  "bloque-buster": {
    create: createBloqueBuster,
    title: "BLOQUE BUSTER",
    controls: [
      { keys: ["←", "→", "Ratón"], action: "Mover" },
      { keys: ["Espacio", "Clic"], action: "Sacar" },
      { keys: ["M"], action: "Silenciar" },
      { keys: ["P", "Esc"], action: "Pausa" },
    ],
    startPrompt: "PULSA ESPACIO PARA EMPEZAR",
    hud: { lives: 3, level: 1 },
    credit: "Sprites: Petraheim",
  },
  serpentina: {
    create: createSerpentina,
    title: "SERPENTINA",
    controls: [
      { keys: ["←", "↑", "↓", "→", "WASD"], action: "Mover" },
      { keys: ["P", "Esc"], action: "Pausa" },
    ],
    startPrompt: "PULSA ESPACIO PARA EMPEZAR",
    hud: { level: 1 },
    credit: "Sprites: Google Snake (The Spriters Resource)",
  },
};
export const getRealGame = (id: string): RealGame | undefined =>
  Object.hasOwn(GAMES, id) ? GAMES[id] : undefined;
