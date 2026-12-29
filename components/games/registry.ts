// Juegos reales, por `id`. Los que no están aquí usan la arena simulada.
import { createAsteroids } from "@/lib/asteroids/engine";
import { createBloqueBuster } from "@/lib/bloque-buster/engine";
import { createCaida } from "@/lib/caida/engine";
import type { CreateGame, GameStats } from "@/lib/engine";
import { createGloton } from "@/lib/gloton/engine";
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
// Botón táctil: emite el mismo `e.code` que la tecla a la que sustituye.
export interface TouchButton {
  code: string;
  labelKey: keyof Messages["touch"]["buttons"]; // aria-label
  repeat?: boolean; // repite `keydown` mientras esté pulsado
  area: "up" | "down" | "left" | "right" | "a" | "b" | "c"; // hueco del mando
}
export interface RealGame {
  create: CreateGame;
  // Datos del HUD además de la puntuación, con su valor al empezar.
  hud: Omit<GameStats, "score">;
  extras?: boolean; // temas, skins, sonido, desafíos y menú de pausa
  touch: TouchButton[]; // mando en táctil y ventanas estrechas
}
// Direcciones de la cruz, comunes a varios juegos.
const UP: TouchButton = {
  code: "ArrowUp",
  labelKey: "up",
  area: "up",
};
const DOWN: TouchButton = {
  code: "ArrowDown",
  labelKey: "down",
  area: "down",
};
const LEFT: TouchButton = {
  code: "ArrowLeft",
  labelKey: "left",
  area: "left",
};
const RIGHT: TouchButton = {
  code: "ArrowRight",
  labelKey: "right",
  area: "right",
};
const FIRE: TouchButton = {
  code: "Space",
  labelKey: "fire",
  area: "a",
};
const GAMES: Record<string, RealGame> = {
  asteroides: {
    create: createAsteroids,
    touch: [
      LEFT,
      RIGHT,
      FIRE,
      { code: "ArrowUp", labelKey: "thrust", area: "b" },
    ],
    hud: { lives: 3, level: 1 },
  },
  caida: {
    create: createCaida,
    touch: [
      { ...LEFT, repeat: true },
      { ...RIGHT, repeat: true },
      { ...DOWN, labelKey: "softDrop", repeat: true },
      { code: "ArrowUp", labelKey: "rotate", area: "a" },
      { code: "Space", labelKey: "hardDrop", area: "b" },
      { code: "KeyC", labelKey: "hold", area: "c" },
    ],
    hud: { lines: 0, level: 1 },
    extras: true,
  },
  "bloque-buster": {
    create: createBloqueBuster,
    touch: [LEFT, RIGHT, { ...FIRE, labelKey: "launch" }],
    hud: { lives: 3, level: 1 },
  },
  serpentina: {
    create: createSerpentina,
    touch: [UP, DOWN, LEFT, RIGHT],
    hud: { level: 1 },
  },
  invasores: {
    create: createInvasores,
    touch: [LEFT, RIGHT, FIRE],
    hud: { lives: 3, level: 1 },
  },
  ranaria: {
    create: createRanaria,
    touch: [
      UP,
      DOWN,
      LEFT,
      RIGHT,
      { code: "Space", labelKey: "leap", area: "a" },
    ],
    hud: { lives: 3, level: 1 },
  },
  gloton: {
    create: createGloton,
    touch: [
      UP,
      DOWN,
      LEFT,
      RIGHT,
      { code: "Space", labelKey: "burp", area: "a" },
    ],
    hud: { lives: 3, level: 1 },
  },
};
export const getRealGame = (id: string): RealGame | undefined =>
  Object.hasOwn(GAMES, id) ? GAMES[id] : undefined;
export const getGameText = (
  messages: Messages,
  id: string,
): GameText | undefined =>
  Object.hasOwn(messages.games, id)
    ? messages.games[id as keyof Messages["games"]]
    : undefined;
