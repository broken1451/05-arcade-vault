// Skins de SERPENTINA: solo cambian el dibujo; reglas, velocidad y puntos son del motor.
import { createSprites } from "@/lib/canvas-sprites";
// Copias del segmento del cuerpo con brillo: `shadowBlur` en cada uno hunde los FPS.
const sprites = createSprites();
export type SkinId = "classic" | "neon" | "retro";
export interface Cell {
  x: number;
  y: number;
}
export interface Palette {
  green: string;
  cyan: string;
  magenta: string;
}
export interface Art {
  ctx: CanvasRenderingContext2D;
  cell: number;
  cols: number;
  rows: number;
  palette: Palette;
  glow: number; // píxeles reales por unidad lógica: shadowBlur no sigue la transformación
  sprite: (type: number, cx: number, cy: number) => void; // fruta del spritesheet
}
export interface Skin {
  id: SkinId;
  background: string;
  drawGrid: (art: Art) => void;
  drawFruit: (art: Art, cx: number, cy: number, type: number) => void;
  // snake[0] es la cabeza; dir, su orientación
  drawSnake: (art: Art, snake: readonly Cell[], dir: Cell) => void;
}
// Rejilla de líneas finas con un color y opacidad
function lineGrid(
  { ctx, cell, cols, rows }: Art,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= cols; x++) {
    ctx.moveTo(x * cell, 0);
    ctx.lineTo(x * cell, rows * cell);
  }
  for (let y = 0; y <= rows; y++) {
    ctx.moveTo(0, y * cell);
    ctx.lineTo(cols * cell, y * cell);
  }
  ctx.stroke();
  ctx.restore();
}
// Dos ojos orientados según la dirección
function drawEyes(
  ctx: CanvasRenderingContext2D,
  head: Cell,
  dir: Cell,
  cell: number,
  color: string,
  radius: number,
  square = false,
) {
  const cx = head.x * cell + cell / 2;
  const cy = head.y * cell + cell / 2;
  ctx.fillStyle = color;
  for (const s of [-1, 1]) {
    const ex = cx + dir.x * 6 + -dir.y * 7 * s;
    const ey = cy + dir.y * 6 + dir.x * 7 * s;
    if (square) {
      ctx.fillRect(ex - radius, ey - radius, radius * 2, radius * 2);
    } else {
      ctx.beginPath();
      ctx.arc(ex, ey, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
// Paleta limitada de 8 bits
const RETRO = {
  bg: "#1a1c2c",
  grid: "#333c57",
  body: "#38b764",
  bodyDark: "#257179",
  head: "#a7f070",
  fruit: "#b13e53",
  fruitLight: "#ef7d57",
  leaf: "#38b764",
  eye: "#1a1c2c",
};
export const SKINS: Record<SkinId, Skin> = {
  classic: {
    id: "classic",
    background: "#000",
    drawGrid(art) {
      lineGrid(art, art.palette.green, 0.12);
    },
    drawFruit({ sprite }, cx, cy, type) {
      sprite(type, cx, cy);
    },
    drawSnake({ ctx, cell, palette }, snake, dir) {
      const pad = 2;
      ctx.save();
      ctx.shadowColor = palette.green;
      ctx.shadowBlur = 8;
      ctx.fillStyle = palette.green;
      for (let i = snake.length - 1; i >= 1; i--) {
        const c = snake[i];
        ctx.fillRect(
          c.x * cell + pad,
          c.y * cell + pad,
          cell - pad * 2,
          cell - pad * 2,
        );
      }
      const head = snake[0];
      ctx.shadowColor = palette.cyan;
      ctx.fillStyle = palette.cyan;
      ctx.fillRect(head.x * cell + 1, head.y * cell + 1, cell - 2, cell - 2);
      ctx.restore();
      drawEyes(ctx, head, dir, cell, "#000", 3);
    },
  },
  neon: {
    id: "neon",
    background: "#05060f",
    drawGrid(art) {
      lineGrid(art, "#7c3aed", 0.18);
    },
    drawFruit({ ctx, glow }, cx, cy) {
      // Rombo con trazo fino y brillo
      const r = 10;
      ctx.save();
      ctx.shadowColor = "#ff2bd6";
      ctx.shadowBlur = 14 * glow;
      ctx.strokeStyle = "#ff2bd6";
      ctx.fillStyle = "rgba(255,43,214,0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
    drawSnake({ ctx, cell, glow }, snake, dir) {
      const pad = 3;
      const s = cell - pad * 2;
      const paintSegment = (
        target: CanvasRenderingContext2D,
        scale: number,
      ) => {
        target.lineWidth = 1.5;
        target.shadowColor = "#39ff14";
        target.shadowBlur = 10 * scale;
        target.strokeStyle = "#39ff14";
        target.fillStyle = "rgba(57,255,20,0.18)";
        target.fillRect(0, 0, s, s);
        target.strokeRect(0, 0, s, s);
      };
      for (let i = snake.length - 1; i >= 1; i--) {
        const x = snake[i].x * cell + pad;
        const y = snake[i].y * cell + pad;
        sprites.stamp(ctx, "neon-cuerpo", x, y, s, s, 16, paintSegment);
      }
      const head = snake[0];
      ctx.save();
      ctx.shadowColor = "#00f6ff";
      ctx.shadowBlur = 10 * glow;
      ctx.strokeStyle = "#00f6ff";
      ctx.fillStyle = "rgba(0,246,255,0.35)";
      ctx.lineWidth = 2;
      const hx = head.x * cell + 2;
      const hy = head.y * cell + 2;
      ctx.fillRect(hx, hy, cell - 4, cell - 4);
      ctx.strokeRect(hx, hy, cell - 4, cell - 4);
      ctx.restore();
      drawEyes(ctx, head, dir, cell, "#ffffff", 2.5);
    },
  },
  retro: {
    id: "retro",
    background: RETRO.bg,
    drawGrid({ ctx, cell, cols, rows }) {
      // Tablero de ajedrez plano en dos tonos, sin líneas
      ctx.fillStyle = RETRO.grid;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if ((x + y) % 2 === 0) ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
    },
    drawFruit({ ctx, cell }, cx, cy) {
      // Manzana de píxeles: cuerpo, brillo y hoja, en bloques de 4 px
      const p = 4;
      const x = Math.round(cx - cell / 2 + 6);
      const y = Math.round(cy - cell / 2 + 8);
      ctx.fillStyle = RETRO.fruit;
      ctx.fillRect(x, y, p * 5, p * 4);
      ctx.fillRect(x + p, y + p * 4, p * 3, p);
      ctx.fillStyle = RETRO.fruitLight;
      ctx.fillRect(x + p, y + p, p, p);
      ctx.fillStyle = RETRO.leaf;
      ctx.fillRect(x + p * 3, y - p * 2, p * 2, p);
      ctx.fillRect(x + p * 2, y - p, p, p);
    },
    drawSnake({ ctx, cell }, snake, dir) {
      // Bloques planos que ocupan toda la casilla, alternando dos verdes
      for (let i = snake.length - 1; i >= 1; i--) {
        const c = snake[i];
        ctx.fillStyle = i % 2 === 0 ? RETRO.body : RETRO.bodyDark;
        ctx.fillRect(c.x * cell + 1, c.y * cell + 1, cell - 2, cell - 2);
      }
      const head = snake[0];
      ctx.fillStyle = RETRO.head;
      ctx.fillRect(head.x * cell, head.y * cell, cell, cell);
      drawEyes(ctx, head, dir, cell, RETRO.eye, 2.5, true);
    },
  },
};
export const SKIN_LIST = Object.values(SKINS);
export const resolveSkin = (id: string | undefined): Skin =>
  SKINS[id as SkinId] ?? SKINS.classic;
