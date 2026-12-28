// Skins de GLOTÓN: solo cambian el dibujo; reglas, colisiones, velocidad y puntos son del motor.
import * as C from "@/lib/gloton/config";
import * as M from "@/lib/gloton/mazes";
import type { SpecterKind } from "@/lib/gloton/specters";
import {
  bodyPath,
  paintScared,
  paintSpecter,
  paintTreat,
  SPECTER_SIZE,
} from "@/lib/gloton/sprites";
export type SkinId = "classic" | "neon" | "retro";
export type ColorName =
  | "blue"
  | "cyan"
  | "magenta"
  | "violet"
  | "green"
  | "yellow"
  | "red"
  | "orange"
  | "ink"
  | "inkDim";
export interface Art {
  ctx: CanvasRenderingContext2D;
  colors: Record<ColorName, string>; // variables de app/globals.css
  scale: number; // píxeles reales por unidad lógica: shadowBlur no sigue la transformación
  clock: number; // s de juego, para las animaciones
}
// Las medidas van en píxeles del laberinto. (x, y) es el centro salvo en las compuertas.
export interface Skin {
  id: SkinId;
  background: string;
  // Paredes y grietas; `blink` es el parpadeo del laberinto limpio.
  paintMaze: (art: Art, maze: M.Maze, blink: boolean) => void;
  drawDen: (art: Art, x: number, y: number, tier: number) => void;
  drawPellets: (art: Art, food: ReadonlyMap<number, "." | "o">) => void;
  drawPill: (art: Art, x: number, y: number, beat: number) => void;
  // (x, y): esquina de la casilla. `horizontal`: el pasillo que cruzan los barrotes.
  drawGate: (
    art: Art,
    x: number,
    y: number,
    horizontal: boolean,
    closed: boolean,
    warning: boolean,
  ) => void;
  // Media criatura (cabeza o mandíbula) de radio `r`, centrada en (c, c).
  paintHalf: (art: Art, c: number, r: number, jaw: boolean) => void;
  drawEyes: (art: Art, x: number, y: number, r: number, dir: M.Dir) => void;
  // Los espectros se pintan en un cuadro de SPECTER_SIZE, mirando a la derecha.
  paintSpecter: (art: Art, kind: SpecterKind) => void;
  // `blink`: fin del espanto.
  paintScared: (art: Art, kind: SpecterKind, blink: boolean) => void;
  // Grieta de un espectro a punto de reaparecer; (x, y): esquina de la casilla.
  drawRespawn: (art: Art, x: number, y: number, kind: SpecterKind) => void;
  drawStars: (art: Art, x: number, y: number) => void;
  // Pintada en una casilla, con el centro en (c, c).
  paintTreat: (art: Art, kind: C.TreatKind, c: number) => void;
  // Anillo del eructo; `grown` va de 0 a 1.
  drawRing: (art: Art, x: number, y: number, grown: number) => void;
  drawBurst: (
    art: Art,
    x: number,
    y: number,
    sparks: number,
    reach: number,
  ) => void;
}
const HALF = C.TILE / 2;
const JAW_LINE = 0.35; // altura del corte de la mandíbula, en radios
const SPECTER_COLORS: Record<SpecterKind, ColorName> = {
  sabueso: "magenta",
  trampero: "violet",
  portero: "cyan",
  vigia: "green",
};
const cellX = (index: number) => (index % C.COLS) * C.TILE + HALF;
const cellY = (index: number) => Math.floor(index / C.COLS) * C.TILE + HALF;
// Un tramo por cada lado de pared que da a un pasillo.
function wallEdges(
  maze: M.Maze,
  edge: (x0: number, y0: number, x1: number, y1: number) => void,
) {
  for (let row = 0; row < C.ROWS; row++) {
    for (let col = 0; col < C.COLS; col++) {
      if (M.isOpen(maze, col, row)) continue;
      for (const d of M.DIRS) {
        if (!M.isOpen(maze, col + d.x, row + d.y)) continue;
        const x0 = col * C.TILE + (d.x === 1 ? C.TILE : 0);
        const y0 = row * C.TILE + (d.y === 1 ? C.TILE : 0);
        edge(x0, y0, x0 + (d.x ? 0 : C.TILE), y0 + (d.y ? 0 : C.TILE));
      }
    }
  }
}
function eachCrack(maze: M.Maze, crack: (x: number, y: number) => void) {
  maze.rows.forEach((cells, row) => {
    [...cells].forEach((ch, col) => {
      if (ch === "G") crack(col * C.TILE, row * C.TILE);
    });
  });
}
function crackPath(ctx: CanvasRenderingContext2D, maze: M.Maze) {
  ctx.beginPath();
  eachCrack(maze, (left, top) => {
    const x = left + 4;
    const y = top + HALF;
    ctx.moveTo(x, y);
    for (let i = 1; i <= 6; i++) ctx.lineTo(x + i * 4, y + (i % 2 ? -5 : 5));
  });
}
// Las dos mitades de la criatura y sus cuernos, como trazados.
function halfPath(
  ctx: CanvasRenderingContext2D,
  c: number,
  r: number,
  jaw: boolean,
) {
  const a = Math.asin(JAW_LINE);
  ctx.beginPath();
  if (jaw) ctx.arc(c, c, r, a, Math.PI - a);
  else ctx.arc(c, c, r, Math.PI - a, Math.PI * 2 + a);
  ctx.closePath();
}
function hornPath(
  ctx: CanvasRenderingContext2D,
  c: number,
  r: number,
  side: number,
) {
  ctx.beginPath();
  ctx.moveTo(c + side * r * 0.8, c - r * 0.5);
  ctx.quadraticCurveTo(
    c + side * r * 1.1,
    c - r * 0.9,
    c + side * r * 0.85,
    c - r * 1.4,
  );
  ctx.quadraticCurveTo(
    c + side * r * 0.45,
    c - r * 1.1,
    c + side * r * 0.25,
    c - r * 0.9,
  );
}
function dot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function roundEyes(
  ctx: CanvasRenderingContext2D,
  white: string,
  x: number,
  y: number,
  r: number,
  dir: M.Dir,
) {
  for (const side of [-1, 1]) {
    const ex = x + side * r * 0.38;
    const ey = y - r * 0.25;
    dot(ctx, ex, ey, r * 0.28, white);
    dot(ctx, ex + dir.x * r * 0.12, ey + dir.y * r * 0.12, r * 0.14, "#000");
  }
}
// Tres barrotes que cruzan el pasillo, o marcas en los extremos si está abierta.
function gateBars(
  horizontal: boolean,
  closed: boolean,
  warning: boolean,
  x: number,
  y: number,
  bar: (x: number, y: number, w: number, h: number, faint: boolean) => void,
) {
  const place = (
    across: number,
    along: number,
    length: number,
    faint: boolean,
  ) => {
    if (horizontal) bar(x + across, y + along, 4, length, faint);
    else bar(x + along, y + across, length, 4, faint);
  };
  if (!closed) {
    place(14, 0, 4, true);
    place(14, C.TILE - 4, 4, true);
  }
  if (closed || warning)
    for (const across of [6, 14, 22]) place(across, 0, C.TILE, !closed);
}
// ── Clásico: formas planas con la paleta del sitio ─────────────────────────────
const classic: Skin = {
  id: "classic",
  background: "#000",
  paintMaze({ ctx, colors, scale }, maze, blink) {
    const color = blink ? colors.ink : colors.blue;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8 * scale;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    wallEdges(maze, (x0, y0, x1, y1) => {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    });
    ctx.stroke();
    ctx.strokeStyle = colors.inkDim;
    ctx.shadowBlur = 0;
    ctx.lineJoin = "round";
    crackPath(ctx, maze);
    ctx.stroke();
  },
  drawDen({ ctx, colors }, x, y, tier) {
    ctx.strokeStyle = colors.orange;
    // Brilla más cuanto mayor es el tramo de la barriga.
    ctx.globalAlpha = 0.12 + tier * 0.1;
    ctx.lineWidth = 5 + tier * 3;
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.55 + tier * 0.15;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  },
  drawPellets({ ctx, colors }, food) {
    ctx.fillStyle = colors.yellow;
    ctx.beginPath();
    for (const [index, item] of food) {
      if (item !== ".") continue;
      const x = cellX(index);
      const y = cellY(index);
      ctx.moveTo(x, y - 3);
      ctx.lineTo(x + 3, y);
      ctx.lineTo(x, y + 3);
      ctx.lineTo(x - 3, y);
      ctx.closePath();
    }
    ctx.fill();
  },
  drawPill({ ctx, colors }, x, y, beat) {
    const w = 16 * beat;
    const h = 10 * beat;
    ctx.fillStyle = colors.ink;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = colors.red;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w / 2, h, [h / 2, 0, 0, h / 2]);
    ctx.fill();
  },
  drawGate({ ctx, colors }, x, y, horizontal, closed, warning) {
    ctx.fillStyle = colors.violet;
    gateBars(horizontal, closed, warning, x, y, (bx, by, w, h, faint) => {
      ctx.globalAlpha = faint ? 0.45 : 1;
      ctx.fillRect(bx, by, w, h);
    });
    ctx.globalAlpha = 1;
  },
  paintHalf({ ctx, colors }, c, r, jaw) {
    ctx.fillStyle = colors.orange;
    halfPath(ctx, c, r, jaw);
    ctx.fill();
    if (jaw) return;
    for (const side of [-1, 1]) {
      hornPath(ctx, c, r, side);
      ctx.fill();
    }
  },
  drawEyes({ ctx, colors }, x, y, r, dir) {
    roundEyes(ctx, colors.ink, x, y, r, dir);
  },
  paintSpecter({ ctx, colors }, kind) {
    const color = colors[SPECTER_COLORS[kind]];
    paintSpecter(ctx, kind, color, colors.ink, SPECTER_SIZE / 2);
  },
  paintScared({ ctx, colors }, kind, blink) {
    const color = blink ? colors[SPECTER_COLORS[kind]] : colors.ink;
    paintScared(ctx, kind, color, SPECTER_SIZE / 2);
  },
  drawRespawn({ ctx, colors }, x, y, kind) {
    ctx.strokeStyle = colors[SPECTER_COLORS[kind]];
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 3, y + 3, C.TILE - 6, C.TILE - 6);
  },
  drawStars({ ctx, colors, clock }, x, y) {
    ctx.fillStyle = colors.yellow;
    for (let i = 0; i < 3; i++) {
      const a = clock * 5 + (i * Math.PI * 2) / 3;
      const sx = x + Math.cos(a) * 12;
      const sy = y - 14 + Math.sin(a) * 4;
      ctx.fillRect(sx - 3, sy - 1, 6, 2);
      ctx.fillRect(sx - 1, sy - 3, 2, 6);
    }
  },
  paintTreat({ ctx, colors }, kind, c) {
    paintTreat(ctx, kind, colors, c);
  },
  drawRing({ ctx, colors }, x, y, grown) {
    ctx.strokeStyle = colors.green;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 1 - grown * 0.6;
    ctx.beginPath();
    ctx.arc(x, y, C.BURP_RANGE * C.TILE * grown, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  },
  drawBurst({ ctx, colors }, x, y, sparks, reach) {
    ctx.fillStyle = colors.yellow;
    for (let i = 0; i < sparks; i++) {
      const angle = (i * Math.PI * 2) / sparks;
      ctx.fillRect(
        x + Math.cos(angle) * reach - 2,
        y + Math.sin(angle) * reach - 2,
        4,
        4,
      );
    }
  },
};
// ── Neón: tubos finos con brillo sobre fondo oscuro ────────────────────────────
const NEON_DARK = "#05060f";
const NEON_WALL = "#6c4dff"; // índigo: ningún espectro usa este color
// Solo dentro de save/restore.
function glowing({ ctx, scale }: Art, color: string, blur = 10) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * scale;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
}
// Relleno translúcido y contorno del color activo.
function glowShape(ctx: CanvasRenderingContext2D, alpha = 0.22) {
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  ctx.fill();
  ctx.globalAlpha = before;
  ctx.stroke();
}
const TREAT_GLOW: Record<C.TreatKind, ColorName> = {
  queso: "yellow",
  guindilla: "red",
  menta: "cyan",
};
const neon: Skin = {
  id: "neon",
  background: NEON_DARK,
  paintMaze(art, maze, blink) {
    const { ctx, colors } = art;
    const color = blink ? "#fff" : NEON_WALL;
    ctx.save();
    // Bloques de pared apenas teñidos.
    ctx.fillStyle = NEON_WALL;
    ctx.globalAlpha = 0.14;
    for (let row = 0; row < C.ROWS; row++)
      for (let col = 0; col < C.COLS; col++)
        if (!M.isOpen(maze, col, row))
          ctx.fillRect(col * C.TILE, row * C.TILE, C.TILE, C.TILE);
    ctx.globalAlpha = 1;
    // Tubo: color con brillo y alma blanca.
    glowing(art, color, 12);
    ctx.lineWidth = 3;
    ctx.beginPath();
    wallEdges(maze, (x0, y0, x1, y1) => {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#fff";
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.globalAlpha = 1;
    glowing(art, colors.cyan, 8);
    crackPath(ctx, maze);
    ctx.stroke();
    ctx.restore();
  },
  drawDen(art, x, y, tier) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors.orange, 6 + tier * 6);
    ctx.globalAlpha = 0.6 + tier * 0.13;
    for (const radius of [18, 13]) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  },
  // Sin shadowBlur: con cientos de bocados el halo es un segundo trazo translúcido.
  drawPellets({ ctx, colors }, food) {
    ctx.beginPath();
    for (const [index, item] of food) {
      if (item !== ".") continue;
      const x = cellX(index);
      const y = cellY(index);
      ctx.moveTo(x + 2.2, y);
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    }
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = colors.yellow;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.strokeStyle = colors.yellow;
    ctx.lineWidth = 1;
    ctx.stroke();
  },
  drawPill(art, x, y, beat) {
    const { ctx, colors } = art;
    const w = 17 * beat;
    const h = 11 * beat;
    ctx.save();
    glowing(art, colors.red, 14);
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    glowShape(ctx, 0.45);
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(x, y - h / 2);
    ctx.lineTo(x, y + h / 2);
    ctx.stroke();
    ctx.restore();
  },
  drawGate(art, x, y, horizontal, closed, warning) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors.cyan, closed ? 10 : 4);
    gateBars(horizontal, closed, warning, x, y, (bx, by, w, h, faint) => {
      ctx.globalAlpha = faint ? 0.45 : 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 2);
      glowShape(ctx, 0.5);
    });
    ctx.restore();
  },
  paintHalf(art, c, r, jaw) {
    const { ctx, colors } = art;
    ctx.save();
    const paint = () => {
      ctx.fillStyle = NEON_DARK;
      ctx.fill();
      glowShape(ctx, 0.35);
    };
    glowing(art, colors.orange, 10);
    ctx.lineWidth = 2;
    if (!jaw) {
      for (const side of [-1, 1]) {
        hornPath(ctx, c, r, side);
        ctx.stroke();
      }
    }
    halfPath(ctx, c, r, jaw);
    ctx.fillStyle = NEON_DARK;
    ctx.fill();
    ctx.fillStyle = colors.orange;
    paint();
    ctx.restore();
  },
  drawEyes({ ctx }, x, y, r, dir) {
    roundEyes(ctx, "#fff", x, y, r, dir);
  },
  paintSpecter(art, kind) {
    const { ctx, colors } = art;
    const c = SPECTER_SIZE / 2;
    const color = colors[SPECTER_COLORS[kind]];
    ctx.save();
    glowing(art, color, 10);
    ctx.lineWidth = 2;
    bodyPath(ctx, kind, c);
    glowShape(ctx, 0.55);
    if (kind === "vigia") {
      ctx.beginPath();
      ctx.arc(c, c, 7, 0, Math.PI * 2);
      ctx.stroke();
      dot(ctx, c, c, 3.5, "#fff");
    } else {
      const eyes =
        kind === "sabueso"
          ? [[c, c - 3]]
          : [-4.5, 4.5].map((dx) => [
              c + dx,
              kind === "trampero" ? c + 6 : c + 1,
            ]);
      for (const [x, y] of eyes) {
        dot(ctx, x, y, 3, "#fff");
        ctx.shadowBlur = 0;
        dot(ctx, x + 0.5, y, 1.4, NEON_DARK);
      }
    }
    ctx.restore();
  },
  paintScared(art, kind, blink) {
    const { ctx, colors } = art;
    const color = blink ? colors[SPECTER_COLORS[kind]] : "#fff";
    ctx.save();
    glowing(art, blink ? color : colors.blue, 10);
    ctx.setLineDash([4, 3]);
    paintScared(ctx, kind, color, SPECTER_SIZE / 2);
    ctx.restore();
  },
  drawRespawn(art, x, y, kind) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors[SPECTER_COLORS[kind]], 12);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + HALF, y + HALF, 13, 0, Math.PI * 2);
    glowShape(ctx, 0.2);
    ctx.restore();
  },
  drawStars(art, x, y) {
    const { ctx, colors, clock } = art;
    ctx.save();
    glowing(art, colors.yellow, 6);
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = clock * 5 + (i * Math.PI * 2) / 3;
      const sx = x + Math.cos(a) * 12;
      const sy = y - 14 + Math.sin(a) * 4;
      ctx.moveTo(sx - 3, sy);
      ctx.lineTo(sx + 3, sy);
      ctx.moveTo(sx, sy - 3);
      ctx.lineTo(sx, sy + 3);
    }
    ctx.stroke();
    ctx.restore();
  },
  paintTreat(art, kind, c) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors[TREAT_GLOW[kind]], 12);
    paintTreat(ctx, kind, colors, c);
    ctx.restore();
  },
  drawRing(art, x, y, grown) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors.green, 14);
    ctx.globalAlpha = 1 - grown * 0.6;
    for (const part of [1, 0.7]) {
      ctx.beginPath();
      ctx.arc(x, y, C.BURP_RANGE * C.TILE * grown * part, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  },
  drawBurst(art, x, y, sparks, reach) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors.yellow, 8);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < sparks; i++) {
      const angle = (i * Math.PI * 2) / sparks;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      ctx.moveTo(x + dx * (reach - 6), y + dy * (reach - 6));
      ctx.lineTo(x + dx * (reach + 2), y + dy * (reach + 2));
    }
    ctx.stroke();
    ctx.restore();
  },
};
// ── Retro: paleta limitada de 8 bits, bloques planos sin brillo ────────────────
const P = 3; // lado del píxel retro
const RETRO = {
  black: "#1a1c2c",
  white: "#f4f4f4",
  gray: "#94b0c2",
  navy: "#29366f",
  blue: "#3b5dc9",
  sky: "#73eff7",
  purple: "#8b6fd6",
  pink: "#f77fb0",
  green: "#38b764",
  lime: "#a7f070",
  yellow: "#ffcd75",
  orange: "#ef7d57",
  red: "#e43b44",
} as const;
const RETRO_SPECTERS: Record<SpecterKind, string> = {
  sabueso: RETRO.pink,
  trampero: RETRO.purple,
  portero: RETRO.sky,
  vigia: RETRO.lime,
};
// Siluetas de 11×11: B cuerpo, W ojos, K pupilas.
const SPECTER_SPRITES: Record<SpecterKind, readonly string[]> = {
  sabueso: [
    "...........",
    "..BBBB.....",
    ".BBBBBB....",
    "BBBBWWBB...",
    "BBBBWKBBB..",
    "BBBBBBBBBB.",
    "BBBBBBBBBBB",
    "BBBBBBBBB..",
    ".BBBBBBB...",
    "..BBBB.....",
    "...........",
  ],
  trampero: [
    "B.........B",
    "BB.......BB",
    ".BB..B..BB.",
    "B.B.BBB.B.B",
    ".BB.BBB.BB.",
    "...BBBBB...",
    "..BWBBBWB..",
    "..BKBBBKB..",
    ".BBBBBBBBB.",
    ".BBBBBBBBB.",
    "BBBBBBBBBBB",
  ],
  portero: [
    "...BBBBB...",
    "...B...B...",
    "...B...B...",
    ".BBBBBBBBB.",
    ".BBBBBBBBB.",
    ".BWWBBBWWB.",
    ".BWKBBBWKB.",
    ".BBBBBBBBB.",
    ".BBBBBBBBB.",
    ".BBBBBBBBB.",
    ".BBBBBBBBB.",
  ],
  vigia: [
    "...BBBBB...",
    ".BBBBBBBBB.",
    ".BB.....BB.",
    "BB..WWW..BB",
    "BB.WWKWW.BB",
    "BB.WKKKW.BB",
    "BB.WWKWW.BB",
    "BB..WWW..BB",
    ".BB.....BB.",
    ".BBBBBBBBB.",
    "...BBBBB...",
  ],
};
// Golosinas de 7×7: A color principal, G rabo o nervio, K hueco.
const TREAT_SPRITES: Record<C.TreatKind, readonly string[]> = {
  queso: [
    ".....AA",
    "...AAAA",
    ".AAAAAA",
    "AAAAKAA",
    "AKAAAAA",
    "AAAAAAA",
    ".......",
  ],
  guindilla: [
    ".....GG",
    "....G..",
    "...AA..",
    "...AAA.",
    "..AAAA.",
    ".AAAA..",
    "AAA....",
  ],
  menta: [
    "...AAAA",
    ".AAAAGA",
    ".AAAGAA",
    "AAAGAAA",
    "AAGAAA.",
    "AGAAA..",
    "G......",
  ],
};
const TREAT_COLORS: Record<C.TreatKind, Record<string, string>> = {
  queso: { A: RETRO.yellow, K: RETRO.black },
  guindilla: { A: RETRO.red, G: RETRO.green },
  menta: { A: RETRO.sky, G: RETRO.navy },
};
// Pinta un sprite de píxeles centrado en (x, y).
function sprite(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  x: number,
  y: number,
  palette: Record<string, string>,
) {
  const left = x - (rows[0].length * P) / 2;
  const top = y - (rows.length * P) / 2;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = palette[row[i]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(left + i * P, top + j * P, P, P);
    }
  });
}
// Contorno de un sprite: los píxeles con algún vecino vacío.
const outline = (rows: readonly string[]) =>
  rows.map((row, j) =>
    [...row]
      .map((ch, i) => {
        if (ch === ".") return ".";
        const inner = [
          rows[j - 1]?.[i],
          rows[j + 1]?.[i],
          row[i - 1],
          row[i + 1],
        ].every((n) => n !== undefined && n !== ".");
        return inner ? "." : "B";
      })
      .join(""),
  );
// Ojos mareados en diagonal, como [columna, fila].
const DIZZY = [
  [3, 5],
  [4, 6],
  [7, 5],
  [6, 6],
] as const;
// Recorre una circunferencia con bloques de dos píxeles de lado.
function blockCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  count: number,
) {
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count;
    ctx.fillRect(
      Math.round(x + Math.cos(a) * radius) - P,
      Math.round(y + Math.sin(a) * radius) - P,
      P * 2,
      P * 2,
    );
  }
}
const retro: Skin = {
  id: "retro",
  background: "#000",
  paintMaze({ ctx }, maze, blink) {
    const edge = 5;
    // Ladrillos macizos con el canto claro hacia los pasillos.
    for (let row = 0; row < C.ROWS; row++) {
      for (let col = 0; col < C.COLS; col++) {
        if (M.isOpen(maze, col, row)) continue;
        const x = col * C.TILE;
        const y = row * C.TILE;
        ctx.fillStyle = blink ? RETRO.gray : RETRO.navy;
        ctx.fillRect(x, y, C.TILE, C.TILE);
        ctx.fillStyle = RETRO.black;
        ctx.fillRect(x + 8, y + 8, 6, 6);
        ctx.fillRect(x + 18, y + 18, 6, 6);
      }
    }
    ctx.fillStyle = blink ? RETRO.white : RETRO.blue;
    wallEdges(maze, (x0, y0, x1, y1) => {
      // El canto queda dentro de la pared.
      const vertical = x0 === x1;
      const col = Math.floor((vertical ? x0 : x0 + HALF) / C.TILE);
      const row = Math.floor((vertical ? y0 + HALF : y0) / C.TILE);
      // `col`, `row`: casilla a la derecha o debajo del canto.
      const inside = !M.isOpen(maze, col, row);
      const shift = inside ? 0 : -edge;
      if (vertical) ctx.fillRect(x0 + shift, y0, edge, y1 - y0);
      else ctx.fillRect(x0, y0 + shift, x1 - x0, edge);
    });
    ctx.fillStyle = RETRO.gray;
    eachCrack(maze, (x, y) => {
      for (let i = 0; i < 6; i++)
        ctx.fillRect(x + 4 + i * 4, y + HALF + (i % 2 ? 0 : -4), 4, 4);
    });
  },
  drawDen({ ctx }, x, y, tier) {
    const size = 36;
    const thick = P + tier;
    ctx.fillStyle = tier > 1 ? RETRO.yellow : RETRO.orange;
    const left = x - size / 2;
    const top = y - size / 2;
    // Marco sin esquinas.
    ctx.fillRect(left + thick, top, size - thick * 2, thick);
    ctx.fillRect(left + thick, top + size - thick, size - thick * 2, thick);
    ctx.fillRect(left, top + thick, thick, size - thick * 2);
    ctx.fillRect(left + size - thick, top + thick, thick, size - thick * 2);
  },
  drawPellets({ ctx }, food) {
    ctx.fillStyle = RETRO.yellow;
    for (const [index, item] of food)
      if (item === ".")
        ctx.fillRect(cellX(index) - P, cellY(index) - P, P * 2, P * 2);
  },
  drawPill({ ctx }, x, y, beat) {
    // Dos tamaños en lugar de un latido suave.
    const half = beat === 1 ? P * 3 : P * 2;
    ctx.fillStyle = RETRO.white;
    ctx.fillRect(x, y - P * 2, half, P * 4);
    ctx.fillStyle = RETRO.red;
    ctx.fillRect(x - half, y - P * 2, half, P * 4);
  },
  drawGate({ ctx }, x, y, horizontal, closed, warning) {
    gateBars(horizontal, closed, warning, x, y, (bx, by, w, h, faint) => {
      ctx.fillStyle = faint ? RETRO.gray : RETRO.purple;
      ctx.fillRect(bx, by, w, h);
    });
  },
  paintHalf({ ctx }, c, r, jaw) {
    ctx.fillStyle = RETRO.orange;
    const n = Math.ceil(r / P);
    for (let j = -n; j < n; j++) {
      const dy = (j + 0.5) * P;
      if (dy > r * JAW_LINE !== jaw) continue;
      for (let i = -n; i < n; i++) {
        const dx = (i + 0.5) * P;
        if (Math.hypot(dx, dy) <= r) ctx.fillRect(c + i * P, c + j * P, P, P);
      }
    }
    if (jaw) return;
    // Cuernos escalonados.
    ctx.fillStyle = RETRO.white;
    const top = c - n * P;
    for (const side of [-1, 1]) {
      const x = c + side * (n - 1) * P - (side === 1 ? P : 0);
      ctx.fillRect(x, top - P, P, P * 3);
      ctx.fillRect(x - side * P, top, P, P);
    }
  },
  drawEyes({ ctx }, x, y, r, dir) {
    const size = P * 2;
    for (const side of [-1, 1]) {
      const left = Math.round(x + side * r * 0.4) - P;
      const top = Math.round(y - r * 0.25) - P;
      ctx.fillStyle = RETRO.white;
      ctx.fillRect(left, top, size, size);
      ctx.fillStyle = RETRO.black;
      ctx.fillRect(
        left + (dir.x > 0 ? P : dir.x < 0 ? 0 : P / 2),
        top + (dir.y > 0 ? P : dir.y < 0 ? 0 : P / 2),
        P,
        P,
      );
    }
  },
  paintSpecter({ ctx }, kind) {
    const c = SPECTER_SIZE / 2;
    sprite(ctx, SPECTER_SPRITES[kind], c, c, {
      B: RETRO_SPECTERS[kind],
      W: RETRO.white,
      K: RETRO.black,
    });
  },
  paintScared({ ctx }, kind, blink) {
    const c = SPECTER_SIZE / 2;
    const rows = SPECTER_SPRITES[kind];
    const color = blink ? RETRO_SPECTERS[kind] : RETRO.white;
    sprite(ctx, outline(rows), c, c, { B: color });
    ctx.fillStyle = color;
    const left = c - (rows[0].length * P) / 2;
    for (const [i, j] of DIZZY) ctx.fillRect(left + i * P, left + j * P, P, P);
  },
  drawRespawn({ ctx }, x, y, kind) {
    // Cuatro esquinas de bloques.
    ctx.fillStyle = RETRO_SPECTERS[kind];
    for (const cx of [x + 3, x + C.TILE - 9])
      for (const cy of [y + 3, y + C.TILE - 9]) ctx.fillRect(cx, cy, 6, 6);
  },
  drawStars({ ctx, clock }, x, y) {
    ctx.fillStyle = RETRO.yellow;
    // A saltos, como en una animación de pocos fotogramas.
    const turn = (Math.floor(clock * 8) * Math.PI) / 6;
    for (let i = 0; i < 3; i++) {
      const a = turn + (i * Math.PI * 2) / 3;
      ctx.fillRect(
        Math.round(x + Math.cos(a) * 12) - P,
        Math.round(y - 14 + Math.sin(a) * 4) - P,
        P * 2,
        P * 2,
      );
    }
  },
  paintTreat({ ctx }, kind, c) {
    sprite(ctx, TREAT_SPRITES[kind], c, c, TREAT_COLORS[kind]);
  },
  drawRing({ ctx }, x, y, grown) {
    ctx.fillStyle = grown < 0.6 ? RETRO.lime : RETRO.green;
    blockCircle(ctx, x, y, C.BURP_RANGE * C.TILE * grown, 32);
  },
  drawBurst({ ctx }, x, y, sparks, reach) {
    ctx.fillStyle = RETRO.yellow;
    blockCircle(ctx, x, y, reach, sparks);
  },
};
export const SKINS: Record<SkinId, Skin> = { classic, neon, retro };
export const SKIN_LIST = Object.values(SKINS);
export const resolveSkin = (id: string | undefined): Skin =>
  SKINS[id as SkinId] ?? SKINS.classic;
