// Skins de BLOQUE BUSTER: solo cambian el dibujo; reglas, velocidad y puntos son del motor.
import type { BlockColor } from "@/lib/bloque-buster/levels";
// Recortes del spritesheet: [sx, sy, sw, sh], según assets/spritesheet.js.
export type Rect = readonly [number, number, number, number];
const PADDLE_SPRITE: Rect = [32, 112, 162, 14];
const BALL_SPRITE: Rect = [32, 32, 16, 16];
const BLOCK_SPRITE_Y: Record<BlockColor, number> = {
  gray: 288,
  red: 176,
  yellow: 240,
  cyan: 192,
  magenta: 224,
  hotpink: 256,
  green: 208,
};
// Fila de los 4 fotogramas de explosión; los grises usan los rojos.
const EXPLOSION_Y: Record<BlockColor, number> = {
  ...BLOCK_SPRITE_Y,
  gray: 176,
};
const EXPLOSION_X = 256;
const EXPLOSION_FRAMES = 4;
export interface Art {
  ctx: CanvasRenderingContext2D;
  sprite: (rect: Rect, x: number, y: number, w: number, h: number) => void;
  glow: number; // píxeles reales por unidad lógica: shadowBlur no sigue la transformación
}
export type SkinId = "classic" | "neon" | "retro";
export interface Skin {
  id: SkinId;
  name: string;
  background: string;
  drawBlock: (
    art: Art,
    x: number,
    y: number,
    w: number,
    h: number,
    color: BlockColor,
  ) => void;
  drawExplosion: (
    art: Art,
    x: number,
    y: number,
    w: number,
    h: number,
    color: BlockColor,
    t: number,
  ) => void;
  drawPaddle: (art: Art, x: number, y: number, w: number, h: number) => void;
  drawBall: (art: Art, x: number, y: number, size: number) => void;
}
const NEON_COLORS: Record<BlockColor, string> = {
  red: "#ff1744",
  yellow: "#fff200",
  cyan: "#00f6ff",
  magenta: "#d400ff",
  hotpink: "#ff00a8",
  green: "#00ff66",
  gray: "#a8b4d0",
};
// Paleta limitada de 8 bits
const RETRO_COLORS: Record<BlockColor, string> = {
  red: "#b13e53",
  yellow: "#ffcd75",
  cyan: "#41a6f6",
  magenta: "#b45ac4",
  hotpink: "#ef7d57",
  green: "#38b764",
  gray: "#94b0c2",
};
const RETRO_LIGHT = "#f4f4f4";
export const SKINS: Record<SkinId, Skin> = {
  classic: {
    id: "classic",
    name: "Clásico",
    background: "#000",
    drawBlock({ sprite }, x, y, w, h, color) {
      sprite([32, BLOCK_SPRITE_Y[color], 32, 16], x, y, w, h);
    },
    drawExplosion({ sprite }, x, y, w, h, color, t) {
      const i = Math.min(
        Math.floor(t * EXPLOSION_FRAMES),
        EXPLOSION_FRAMES - 1,
      );
      sprite([EXPLOSION_X + i * 32, EXPLOSION_Y[color], 32, 16], x, y, w, h);
    },
    drawPaddle({ sprite }, x, y, w, h) {
      sprite(PADDLE_SPRITE, x, y, w, h);
    },
    drawBall({ sprite }, x, y, size) {
      sprite(BALL_SPRITE, x, y, size, size);
    },
  },
  neon: {
    id: "neon",
    name: "Neón",
    background: "#05060f",
    drawBlock({ ctx, glow }, x, y, w, h, color) {
      const c = NEON_COLORS[color];
      ctx.save();
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.18;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.globalAlpha = 1;
      ctx.shadowColor = c;
      ctx.shadowBlur = 8 * glow;
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
      ctx.restore();
    },
    drawExplosion({ ctx, glow }, x, y, w, h, color, t) {
      const c = NEON_COLORS[color];
      const grow = 2 + t * 10;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.shadowColor = c;
      ctx.shadowBlur = 12 * glow;
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        x + 2.5 - grow,
        y + 2.5 - grow / 2,
        w - 5 + grow * 2,
        h - 5 + grow,
      );
      ctx.restore();
    },
    drawPaddle({ ctx, glow }, x, y, w, h) {
      ctx.save();
      ctx.shadowColor = "#00f6ff";
      ctx.shadowBlur = 12 * glow;
      ctx.fillStyle = "rgba(0,246,255,0.25)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#00f6ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.restore();
    },
    drawBall({ ctx, glow }, x, y, size) {
      ctx.save();
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 14 * glow;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },
  },
  retro: {
    id: "retro",
    name: "Retro",
    background: "#1a1c2c",
    drawBlock({ ctx }, x, y, w, h, color) {
      ctx.fillStyle = RETRO_COLORS[color];
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    },
    drawExplosion({ ctx }, x, y, w, h, color, t) {
      // Parpadeo plano: el bloque se encoge en pasos, sin degradados
      const step = Math.min(Math.floor(t * 4), 3);
      const inset = step * 4;
      ctx.fillStyle = step % 2 === 0 ? RETRO_LIGHT : RETRO_COLORS[color];
      ctx.fillRect(
        x + 1 + inset,
        y + 1 + inset / 2,
        w - 2 - inset * 2,
        h - 2 - inset,
      );
    },
    drawPaddle({ ctx }, x, y, w, h) {
      ctx.fillStyle = RETRO_LIGHT;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#41a6f6";
      ctx.fillRect(x, y, 6, h);
      ctx.fillRect(x + w - 6, y, 6, h);
    },
    drawBall({ ctx }, x, y, size) {
      ctx.fillStyle = RETRO_LIGHT;
      ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
    },
  },
};
export const SKIN_LIST = Object.values(SKINS);
export const resolveSkin = (id: string | undefined): Skin =>
  SKINS[id as SkinId] ?? SKINS.classic;
