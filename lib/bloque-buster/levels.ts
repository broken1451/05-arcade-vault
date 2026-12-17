// Niveles de BLOQUE BUSTER, portados de references/started-games/04-arkanoid/levels.js.
export type BlockColor =
  | "red"
  | "yellow"
  | "cyan"
  | "magenta"
  | "hotpink"
  | "green"
  | "gray";
export interface LevelBlock {
  col: number;
  row: number;
  color: BlockColor;
}
export interface Level {
  speed: number; // multiplicador de la velocidad de la pelota
  blocks: LevelBlock[];
}
export const BLOCK_COLS = 10;
export const BLOCK_ROWS = 6;
// Recorre la rejilla por filas; `pick` devuelve el color o null si la celda queda vacía.
function grid(pick: (col: number, row: number) => BlockColor | null): LevelBlock[] {
  const blocks: LevelBlock[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++) {
    for (let col = 0; col < BLOCK_COLS; col++) {
      const color = pick(col, row);
      if (color) blocks.push({ col, row, color });
    }
  }
  return blocks;
}
const FULL_COLORS: BlockColor[] = ["red", "yellow", "cyan", "magenta", "hotpink", "green"];
const PYRAMID_COLORS: BlockColor[] = ["gray", "cyan", "hotpink", "yellow", "magenta", "green"];
const PYRAMID_START = [4, 3, 2, 1, 0, 0];
const PYRAMID_END = [5, 6, 7, 8, 9, 9];
const GAPS_COLORS: BlockColor[] = ["cyan", "magenta", "green", "yellow", "hotpink", "red"];
const GAPS = [
  [2, 5, 8],
  [0, 4, 7, 9],
  [1, 3, 6],
  [2, 5, 8, 9],
  [0, 4, 7],
  [1, 3, 6, 9],
];
export const LEVELS: Level[] = [
  // Rejilla completa
  { speed: 1.0, blocks: grid((_, row) => FULL_COLORS[row]) },
  // Pirámide
  {
    speed: 1.1,
    blocks: grid((col, row) =>
      col >= PYRAMID_START[row] && col <= PYRAMID_END[row] ? PYRAMID_COLORS[row] : null,
    ),
  },
  // Ajedrez
  {
    speed: 1.21,
    blocks: grid((col, row) => ((col + row) % 2 === 0 ? (row < 3 ? "yellow" : "magenta") : null)),
  },
  // Filas con huecos
  {
    speed: 1.33,
    blocks: grid((col, row) => (GAPS[row].includes(col) ? null : GAPS_COLORS[row])),
  },
  // Marco y cruz
  {
    speed: 1.46,
    blocks: grid((col, row) => {
      const isFrame = col === 0 || col === 9 || row === 0 || row === 5;
      const isCross = col === 4 || row === 2;
      if (!isFrame && !isCross) return null;
      return isFrame ? "cyan" : "hotpink";
    }),
  },
];
