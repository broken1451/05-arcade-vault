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
// Botón táctil: emite el mismo `e.code` que la tecla a la que sustituye.
export interface TouchButton {
  code: string;
  labelKey: keyof Messages["touch"]["buttons"]; // aria-label
  glyph: string;
  repeat?: boolean; // repite `keydown` mientras esté pulsado
  area: "up" | "down" | "left" | "right" | "a" | "b" | "c"; // posición en el mando
}
export interface RealGame {
  create: CreateGame;
  // Datos del HUD además de la puntuación, con su valor al empezar.
  hud: Omit<GameStats, "score">;
  extras?: boolean; // temas, skins, sonido, desafíos y menú de pausa
  touch: TouchButton[]; // mando en pantallas táctiles
}
// Direcciones de la cruz, comunes a varios juegos.
const UP: TouchButton = {
  code: "ArrowUp",
  labelKey: "up",
  glyph: "▲",
  area: "up",
};
const DOWN: TouchButton = {
  code: "ArrowDown",
  labelKey: "down",
  glyph: "▼",
  area: "down",
};
const LEFT: TouchButton = {
  code: "ArrowLeft",
  labelKey: "left",
  glyph: "◀",
  area: "left",
};
const RIGHT: TouchButton = {
  code: "ArrowRight",
  labelKey: "right",
  glyph: "▶",
  area: "right",
};
const FIRE: TouchButton = {
  code: "Space",
  labelKey: "fire",
  glyph: "●",
  area: "a",
};
const GAMES: Record<string, RealGame> = {
  asteroides: {
    create: createAsteroids,
    touch: [
      LEFT,
      RIGHT,
      FIRE,
      { code: "ArrowUp", labelKey: "thrust", glyph: "▲", area: "b" },
    ],
    hud: { lives: 3, level: 1 },
  },
  caida: {
    create: createCaida,
    touch: [
      { ...LEFT, repeat: true },
      { ...RIGHT, repeat: true },
      { ...DOWN, labelKey: "softDrop", repeat: true },
      { code: "ArrowUp", labelKey: "rotate", glyph: "⟳", area: "a" },
      { code: "Space", labelKey: "hardDrop", glyph: "⤓", area: "b" },
      { code: "KeyC", labelKey: "hold", glyph: "⇄", area: "c" },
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
      { code: "Space", labelKey: "leap", glyph: "⤒", area: "a" },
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
