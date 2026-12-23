// Sprites de INVASORES: matrices de bits propias (SPEC 15).
// Cada fila es la mitad izquierda, de 6 columnas. La sexta es el centro y no se repite
// al reflejar, así que el sprite completo tiene 11 columnas. "#" es un cuadrado encendido.
export type InvaderKind = "calamar" | "cangrejo" | "pulpo";
export type Bitmap = readonly string[];
// Los dos fotogramas de cada tipo solo cambian en las patas (las dos últimas filas).
export const INVADER_SPRITES: Record<InvaderKind, readonly [Bitmap, Bitmap]> = {
  // Estrecho y con punta
  calamar: [
    [
      ".....#",
      "....##",
      "...###",
      "..##.#",
      "..####",
      "....#.",
      "...#.#",
      "..#...",
    ],
    [
      ".....#",
      "....##",
      "...###",
      "..##.#",
      "..####",
      "....#.",
      "...#..",
      "....#.",
    ],
  ],
  // Con antenas y pinzas
  cangrejo: [
    [
      "..#...",
      "...#..",
      "..####",
      ".##.##",
      "######",
      "#.####",
      "#.#...",
      "...##.",
    ],
    [
      "..#...",
      "...#..",
      "..####",
      ".##.##",
      "######",
      "#.####",
      "..#...",
      ".#....",
    ],
  ],
  // Ancho y de cabeza redonda
  pulpo: [
    [
      "....##",
      ".#####",
      "######",
      "##..##",
      "######",
      "..##..",
      ".##.##",
      "##....",
    ],
    [
      "....##",
      ".#####",
      "######",
      "##..##",
      "######",
      "...##.",
      "..##.#",
      "..##..",
    ],
  ],
};
