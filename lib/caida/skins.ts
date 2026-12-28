// Skins: forma del bloque y paleta propia. Los colores de los temas viven en app/globals.css.
function roundedPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
// Textura 6×6 del interior del bloque: 'l' = píxel claro, 'd' = píxel oscuro.
const PIXEL_TEXTURE = [
  '......',
  '.ll...',
  '.l..d.',
  '...d..',
  '..d.d.',
  '......',
];
export interface Cell {
  x: number;
  y: number;
  size: number;
  color: string;
  fill: string | CanvasGradient;
  special: boolean;
  glow: number; // píxeles reales por unidad lógica: shadowBlur no sigue la transformación
}
export interface Skin {
  id: SkinId;
  ghostAlpha: number;
  cached?: boolean; // el bloque se pinta una vez y se copia (shadowBlur es caro)
  colors: (string | null)[];
  drawCell: (ctx: CanvasRenderingContext2D, cell: Cell) => void;
}
export type SkinId = "neon" | "retro" | "pastel" | "pixel";
export const SKINS: Record<SkinId, Skin> = {
  retro: {
    id: 'retro',
    ghostAlpha: 0.2,
    colors: [
      null,
      '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#90caf9', '#ffb74d', // I O T S Z J L
      '#ffffff',                                             // 8 comodín
      '#ff4081', '#c6ff00', '#7c4dff', '#00e676', '#18ffff', // 9–13 especiales
      '#78909c',                                             // 14 basura
    ],
    drawCell(ctx, { x, y, size, fill, special }) {
      ctx.fillStyle = fill;
      ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
      // highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 1, y + 1, size - 2, 4);
      if (special) {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 5, size - 10, size - 10);
      }
    },
  },
  neon: {
    id: 'neon',
    ghostAlpha: 0.3,
    cached: true,
    colors: [
      null,
      '#00f6ff', '#fff200', '#d400ff', '#00ff66', '#ff1744', '#2979ff', '#ff9100',
      '#ffffff',
      '#ff00a8', '#aeff00', '#8c52ff', '#00ffb3', '#7dffff',
      '#8899bb',
    ],
    drawCell(ctx, { x, y, size, color, fill, special, glow }) {
      const alpha = ctx.globalAlpha;
      const line = Math.max(1, size / 15);
      ctx.save();
      // interior translúcido
      ctx.fillStyle = fill;
      ctx.globalAlpha = alpha * 0.25;
      ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
      // tubo luminoso
      ctx.globalAlpha = alpha;
      ctx.shadowColor = color;
      ctx.shadowBlur = size * 0.3 * glow;
      ctx.strokeStyle = fill;
      ctx.lineWidth = line;
      ctx.strokeRect(x + 3, y + 3, size - 6, size - 6);
      if (special) {
        const m = size * 0.34;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + m, y + m, size - 2 * m, size - 2 * m);
      }
      ctx.restore();
    },
  },
  pastel: {
    id: 'pastel',
    ghostAlpha: 0.3,
    colors: [
      null,
      '#a8e6ef', '#fff0b3', '#d9bbf0', '#bfe8c4', '#f6b8bc', '#bcd3f7', '#ffd3ad',
      '#ffffff',
      '#f7aed0', '#e2f2a6', '#bfb2f5', '#a6ecd0', '#b5f3f0',
      '#c3c3d1',
    ],
    drawCell(ctx, { x, y, size, fill, special }) {
      const r = size * 0.28;
      roundedPath(ctx, x + 1, y + 1, size - 2, size - 2, r);
      ctx.fillStyle = fill;
      ctx.fill();
      // contorno tenue para que los tonos claros contrasten sobre fondo claro
      ctx.strokeStyle = 'rgba(70,50,90,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // brillo suave en forma de píldora
      roundedPath(ctx, x + size * 0.18, y + size * 0.13, size * 0.64, size * 0.2, size * 0.1);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fill();
      if (special) {
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size * 0.6, size * 0.17, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = Math.max(1.5, size / 12);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(70,50,90,0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    },
  },
  pixel: {
    id: 'pixel',
    ghostAlpha: 0.25,
    colors: [
      null,
      '#29adff', '#ffcc27', '#a45ac4', '#00b543', '#e8384f', '#4a6bd6', '#f58220',
      '#fff1e8',
      '#ff5c9d', '#a8d830', '#7e57e0', '#1fd08a', '#3fe0d0',
      '#83769c',
    ],
    drawCell(ctx, { x, y, size, fill, special }) {
      const n = PIXEL_TEXTURE.length;
      const p = size / n;                 // entero con 30, 18 y 12 px
      const px = (c: number, r: number, w = 1, h = 1) => ctx.fillRect(x + c * p, y + r * p, w * p, h * p);
      ctx.fillStyle = fill;
      px(0, 0, n, n);
      // bisel: luz arriba/izquierda, sombra abajo/derecha
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      px(0, 0, n - 1, 1);
      px(0, 1, 1, n - 2);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      px(1, n - 1, n - 1, 1);
      px(n - 1, 1, 1, n - 2);
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++) {
          const t = PIXEL_TEXTURE[r][c];
          if (t === '.') continue;
          ctx.fillStyle = t === 'l' ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.22)';
          px(c, r);
        }
      if (special) {
        // rombo de píxeles blancos
        ctx.fillStyle = '#ffffff';
        px(2, 1, 2, 1);
        px(1, 2, 1, 2);
        px(4, 2, 1, 2);
        px(2, 4, 2, 1);
      }
    },
  },
};
