import { COLS, ROWS, TILE, type Cell } from "@/lib/gloton/config";
// Los dos laberintos de GLOTÓN: 17 filas de 25 caracteres.
// "#" pared, "." bocado, "o" píldora, "G" grieta, "M" madriguera y " " plaza sin bocados.
export interface Maze {
  name: string;
  rows: readonly string[];
  // Compuertas: grupos A y B. Mientras uno está cerrado, el otro está abierto.
  gates: readonly [readonly [Cell, Cell], readonly [Cell, Cell]];
}
export const MAZES: readonly [Maze, Maze] = [
  {
    name: "La Despensa", // niveles impares
    gates: [
      [
        [9, 4],
        [15, 12],
      ],
      [
        [14, 5],
        [10, 11],
      ],
    ],
    rows: [
      "#########################",
      "#G...............o.....G#",
      "#.#####.###.#.#.#####.#.#",
      "#.#.........#...#.....#.#",
      "#.#.###.#.###.#.#.###.#.#",
      "#o......#...........#...#",
      "#.###.#.#.#.###.#.#.###.#",
      "#...#......   ..#.......#",
      "#.#.#####.# M #.#####.#.#",
      "#.......#..   ......#...#",
      "#.###.#.#.###.#.#.#.###.#",
      "#...#...........#......o#",
      "#.#.###.#.#.###.#.###.#.#",
      "#.#.....#...#.........#.#",
      "#.#.#####.#.#.###.#####.#",
      "#G.....o...............G#",
      "#########################",
    ],
  },
  {
    name: "La Bodega", // niveles pares
    gates: [
      [
        [9, 4],
        [15, 12],
      ],
      [
        [8, 3],
        [16, 13],
      ],
    ],
    rows: [
      "#########################",
      "#G...............o.....G#",
      "#.#.#.###.#####.###.#.#.#",
      "#.#.#...............#...#",
      "#.#.###.#.#.###.#.#.#.#.#",
      "#o#...#...#.......#...#.#",
      "#.#.#.###.#.#.#.###.#.#.#",
      "#..........   #.......#.#",
      "#.###.###.# M #.###.###.#",
      "#.#.......#   ..........#",
      "#.#.#.###.#.#.#.###.#.#.#",
      "#.#...#.......#...#...#o#",
      "#.#.#.#.#.###.#.#.###.#.#",
      "#...#...............#.#.#",
      "#.#.#.###.#####.###.#.#.#",
      "#G.....o...............G#",
      "#########################",
    ],
  },
];
export interface Dir {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
}
export const UP: Dir = { x: 0, y: -1 };
export const LEFT: Dir = { x: -1, y: 0 };
export const DOWN: Dir = { x: 0, y: 1 };
export const RIGHT: Dir = { x: 1, y: 0 };
// En el orden en que se resuelven los empates de los espectros.
export const DIRS: readonly Dir[] = [UP, LEFT, DOWN, RIGHT];
export function isOpen(maze: Maze, col: number, row: number) {
  const ch = maze.rows[row]?.[col];
  return ch !== undefined && ch !== "#";
}
export type IsOpen = (col: number, row: number) => boolean;
// Posición en la rejilla: `t` px recorridos desde (col, row) hacia `dir`.
export interface Mover {
  col: number;
  row: number;
  dir: Dir;
  t: number;
}
export const centerX = (m: Mover) => m.col * TILE + TILE / 2 + m.dir.x * m.t;
export const centerY = (m: Mover) => m.row * TILE + TILE / 2 + m.dir.y * m.t;
// Casilla en la que está su centro.
export function tileOf(m: Mover): [number, number] {
  const next = m.t >= TILE / 2 ? 1 : 0;
  return [m.col + m.dir.x * next, m.row + m.dir.y * next];
}
export const isReverse = (a: Dir, b: Dir) => a.x === -b.x && a.y === -b.y;
// Media vuelta en el acto, también entre casillas.
export function reverse(m: Mover) {
  if (m.t > 0) {
    m.col += m.dir.x;
    m.row += m.dir.y;
    m.t = TILE - m.t;
  }
  m.dir = DIRS.find((d) => isReverse(d, m.dir)) ?? m.dir;
}
export const cellIndex = (col: number, row: number) => row * COLS + col;
// Distancia por pasillos desde una casilla a todas las demás, por anchura; -1 si no se llega.
export function distances(
  open: IsOpen,
  col: number,
  row: number,
  blocked = -1,
) {
  const result = new Int16Array(COLS * ROWS).fill(-1);
  const queue = [cellIndex(col, row)];
  result[queue[0]] = 0;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i] % COLS;
    const r = Math.floor(queue[i] / COLS);
    for (const d of DIRS) {
      const next = cellIndex(c + d.x, r + d.y);
      if (next === blocked || !open(c + d.x, r + d.y) || result[next] !== -1)
        continue;
      result[next] = result[queue[i]] + 1;
      queue.push(next);
    }
  }
  return result;
}
