// Skins de RANARIA: solo cambian el dibujo; reglas, cajas de choque, velocidad y puntos son del motor.
import * as L from "@/lib/ranaria/levels";
export type SkinId = "classic" | "neon" | "retro";
export type ColorName =
  | "cyan"
  | "magenta"
  | "violet"
  | "green"
  | "yellow"
  | "red"
  | "blue"
  | "orange"
  | "ink"
  | "inkFaint";
export interface Art {
  ctx: CanvasRenderingContext2D;
  colors: Record<ColorName, string>; // variables de app/globals.css
  font: string;
  glow: number; // píxeles reales por unidad lógica: shadowBlur no sigue la transformación
  time: number; // s de juego, para las animaciones
}
export interface Facing {
  dx: number;
  dy: number;
}
// Las medidas van en píxeles lógicos. (x, y) es el centro salvo en troncos y vehículos.
export interface Skin {
  id: SkinId;
  background: string;
  drawBackground: (art: Art) => void;
  drawPad: (art: Art, x: number, y: number, taken: boolean) => void;
  drawFirefly: (art: Art, x: number, y: number, radius: number) => void;
  // (x, y): esquina superior izquierda
  drawLog: (
    art: Art,
    x: number,
    y: number,
    length: number,
    height: number,
    state: "float" | "blink" | "under",
  ) => void;
  // (x, y): esquina superior izquierda; `color` null es el vehículo de emergencia
  drawVehicle: (
    art: Art,
    x: number,
    y: number,
    length: number,
    height: number,
    dir: L.Direction,
    color: ColorName | null,
  ) => void;
  // Flecha de aviso apoyada en el borde `edge`, apuntando hacia `dir`
  drawWarning: (art: Art, edge: number, y: number, dir: L.Direction) => void;
  drawFrog: (
    art: Art,
    x: number,
    y: number,
    facing: Facing,
    scale: number,
    flash: boolean,
  ) => void;
  drawBonus: (art: Art, value: number, x: number, y: number) => void;
  // progress va de 0 a 1
  drawDeath: (
    art: Art,
    x: number,
    y: number,
    progress: number,
    water: boolean,
  ) => void;
  drawCharge: (art: Art, x: number, y: number, full: boolean) => void;
  // fraction: tiempo que queda, de 0 a 1
  drawTimeBar: (
    art: Art,
    x: number,
    y: number,
    width: number,
    height: number,
    fraction: number,
    low: boolean,
  ) => void;
}
const RIVER_ROWS = L.ROW_RIVER_BOTTOM - L.ROW_RIVER_TOP + 1;
const BANK_ROWS = [L.ROW_PADS, L.ROW_MEDIAN, L.ROW_START];
function band({ ctx }: Art, color: string, row: number, rows: number) {
  ctx.fillStyle = color;
  ctx.fillRect(0, row * L.TILE, L.WORLD_W, rows * L.TILE);
}
function line(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
// Separadores discontinuos entre los carriles de la carretera
function roadDashes(
  { ctx }: Art,
  color: string,
  width: number,
  dash: number[],
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  for (let row = L.ROW_ROAD_TOP + 1; row <= L.ROW_ROAD_BOTTOM; row++)
    line(ctx, 0, row * L.TILE, L.WORLD_W, row * L.TILE);
  ctx.setLineDash([]);
}
// Nenúfar: círculo con un corte en cuña
function padPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, radius, -Math.PI / 3, -Math.PI / 3 + Math.PI * 1.75);
  ctx.closePath();
}
function diamondPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x + radius, y);
  ctx.lineTo(x, y + radius);
  ctx.lineTo(x - radius, y);
  ctx.closePath();
}
function arrowPath(
  ctx: CanvasRenderingContext2D,
  edge: number,
  y: number,
  dir: L.Direction,
) {
  ctx.beginPath();
  ctx.moveTo(edge + dir * 24, y);
  ctx.lineTo(edge, y - 14);
  ctx.lineTo(edge, y + 14);
  ctx.closePath();
}
// Cuerpo de la rana (rombo redondeado) y ojos, ya trasladados a su centro
function frogShape(
  ctx: CanvasRenderingContext2D,
  facing: Facing,
  fill: string,
  stroke: string,
  eyes: string,
  fillAlpha = 1,
) {
  ctx.rotate(Math.PI / 4);
  ctx.beginPath();
  ctx.roundRect(-11, -11, 22, 22, 5);
  ctx.fillStyle = fill;
  ctx.globalAlpha = fillAlpha;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.rotate(-Math.PI / 4);
  ctx.shadowBlur = 0;
  ctx.fillStyle = eyes;
  for (const side of [-5, 5]) {
    // `side` separa los ojos en perpendicular a la mirada.
    const ex = facing.dx * 6 - facing.dy * side;
    const ey = facing.dy * 6 + facing.dx * side;
    ctx.beginPath();
    ctx.arc(ex, ey, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
// ── Clásico: formas planas con la paleta del sitio ─────────────────────────────
const classic: Skin = {
  id: "classic",
  background: "#000",
  drawBackground(art) {
    const { ctx, colors } = art;
    ctx.globalAlpha = 0.25;
    band(art, colors.violet, L.ROW_PADS, 1);
    band(art, colors.blue, L.ROW_RIVER_TOP, RIVER_ROWS);
    band(art, colors.violet, L.ROW_MEDIAN, 1);
    band(art, colors.violet, L.ROW_START, 1);
    ctx.globalAlpha = 1;
    roadDashes(art, colors.inkFaint, 2, [20, 20]);
  },
  drawPad({ ctx, colors }, x, y, taken) {
    ctx.fillStyle = colors.green;
    ctx.globalAlpha = taken ? 0.4 : 1;
    padPath(ctx, x, y, 18);
    ctx.fill();
    ctx.globalAlpha = 1;
  },
  drawFirefly({ ctx, colors }, x, y, radius) {
    ctx.fillStyle = colors.yellow;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  },
  drawLog({ ctx, colors }, x, y, length, height, state) {
    ctx.beginPath();
    ctx.roundRect(x, y, length, height, height / 2);
    if (state === "under") {
      // Sumergido: solo el contorno.
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = colors.orange;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    ctx.globalAlpha = state === "blink" ? 0.3 : 0.7;
    ctx.fillStyle = colors.orange;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(x + length * 0.2, y + 8, length * 0.3, 2);
    ctx.fillRect(x + length * 0.5, y + 19, length * 0.3, 2);
  },
  drawVehicle({ ctx, colors }, x, y, length, height, dir, color) {
    ctx.fillStyle = colors[color ?? "ink"];
    ctx.beginPath();
    ctx.roundRect(x, y, length, height, 8);
    ctx.fill();
    // Faros en el lado de avance.
    const front = dir === 1 ? x + length - 7 : x + 3;
    ctx.fillStyle = colors[color === null ? "red" : "ink"];
    ctx.fillRect(front, y + 5, 4, 6);
    ctx.fillRect(front, y + height - 11, 4, 6);
  },
  drawWarning({ ctx, colors }, edge, y, dir) {
    ctx.fillStyle = colors.ink;
    arrowPath(ctx, edge, y, dir);
    ctx.fill();
  },
  drawFrog({ ctx, colors }, x, y, facing, scale, flash) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    frogShape(
      ctx,
      facing,
      colors[flash ? "yellow" : "green"],
      "#000",
      colors.ink,
    );
    ctx.restore();
  },
  drawBonus({ ctx, colors, font }, value, x, y) {
    ctx.fillStyle = colors.yellow;
    ctx.font = `12px ${font}`;
    ctx.textAlign = "center";
    ctx.fillText(String(value), x, y);
  },
  drawDeath({ ctx, colors }, x, y, progress, water) {
    ctx.globalAlpha = 1 - progress * 0.7;
    ctx.strokeStyle = colors[water ? "cyan" : "red"];
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 6 + progress * 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  },
  drawCharge({ ctx, colors }, x, y, full) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = colors.green;
    ctx.fillStyle = colors.green;
    diamondPath(ctx, x, y, 10);
    if (full) ctx.fill();
    ctx.stroke();
  },
  drawTimeBar({ ctx, colors }, x, y, width, height, fraction, low) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = colors.inkFaint;
    ctx.fillRect(x, y, width, height);
    ctx.globalAlpha = 1;
    ctx.fillStyle = low ? colors.red : colors.green;
    ctx.fillRect(x, y, width * fraction, height);
  },
};
// ── Neón: trazos finos con brillo sobre fondo oscuro ───────────────────────────
function glowing({ ctx, glow }: Art, color: string, blur = 12) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * glow;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
}
// Relleno translúcido y contorno del color activo
function glowShape(ctx: CanvasRenderingContext2D, alpha = 0.2) {
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
}
const neon: Skin = {
  id: "neon",
  background: "#05060f",
  drawBackground(art) {
    const { ctx, colors } = art;
    ctx.save();
    ctx.globalAlpha = 0.1;
    for (const row of BANK_ROWS) band(art, colors.magenta, row, 1);
    band(art, colors.blue, L.ROW_RIVER_TOP, RIVER_ROWS);
    // Ondas del río
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = colors.cyan;
    ctx.lineWidth = 1;
    for (let row = L.ROW_RIVER_TOP; row <= L.ROW_RIVER_BOTTOM; row++) {
      for (let x = (row % 2) * 40; x < L.WORLD_W; x += 80) {
        const y = row * L.TILE + 33;
        line(ctx, x, y, x + 10, y + 3);
        line(ctx, x + 10, y + 3, x + 20, y);
      }
    }
    ctx.globalAlpha = 0.45;
    roadDashes(art, colors.violet, 1, [12, 28]);
    ctx.globalAlpha = 1;
    // Bordes luminosos de las orillas
    glowing(art, colors.magenta, 8);
    for (const y of [
      L.ROW_RIVER_TOP,
      L.ROW_MEDIAN,
      L.ROW_ROAD_TOP,
      L.ROW_START,
    ])
      line(ctx, 0, y * L.TILE, L.WORLD_W, y * L.TILE);
    ctx.restore();
  },
  drawPad(art, x, y, taken) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors.cyan, taken ? 4 : 12);
    padPath(ctx, x, y, 18);
    glowShape(ctx, taken ? 0.08 : 0.22);
    ctx.restore();
  },
  drawFirefly(art, x, y, radius) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors.yellow, 20);
    diamondPath(ctx, x, y, radius + 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.stroke();
    ctx.restore();
  },
  drawLog(art, x, y, length, height, state) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors.orange);
    ctx.beginPath();
    ctx.roundRect(x, y, length, height, 6);
    if (state === "under") {
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.25;
      ctx.setLineDash([4, 8]);
      ctx.stroke();
    } else {
      // Al parpadear se apaga el tubo
      if (state === "blink") {
        ctx.globalAlpha = 0.3;
        ctx.stroke();
      } else {
        glowShape(ctx, 0.28);
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = state === "blink" ? 0.2 : 0.7;
      ctx.lineWidth = 1;
      line(ctx, x + 10, y + height / 2, x + length - 10, y + height / 2);
    }
    ctx.restore();
  },
  drawVehicle(art, x, y, length, height, dir, color) {
    const { ctx, colors } = art;
    const front = dir === 1 ? x + length - 6 : x + 3;
    ctx.save();
    glowing(art, color === null ? "#fff" : colors[color], 14);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 2, length - 2, height - 4, 10);
    glowShape(ctx, color === null ? 0.55 : 0.22);
    // Parabrisas
    const glass = dir === 1 ? x + length - 15 : x + 15;
    ctx.lineWidth = 1;
    line(ctx, glass, y + 7, glass, y + height - 7);
    glowing(art, color === null ? colors.red : "#fff", 8);
    ctx.fillRect(front, y + 7, 3, 5);
    ctx.fillRect(front, y + height - 12, 3, 5);
    ctx.restore();
  },
  drawWarning(art, edge, y, dir) {
    const { ctx } = art;
    ctx.save();
    glowing(art, "#fff", 16);
    ctx.lineWidth = 2;
    arrowPath(ctx, edge, y, dir);
    glowShape(ctx, 0.35);
    ctx.restore();
  },
  drawFrog(art, x, y, facing, scale, flash) {
    const { ctx, colors } = art;
    const color = colors[flash ? "yellow" : "green"];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // Base opaca para que la rana no se confunda con el tronco
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#05060f";
    ctx.beginPath();
    ctx.roundRect(-11, -11, 22, 22, 5);
    ctx.fill();
    ctx.rotate(-Math.PI / 4);
    glowing(art, color, 14);
    frogShape(ctx, facing, color, color, "#fff", 0.4);
    ctx.restore();
  },
  drawBonus(art, value, x, y) {
    const { ctx, colors, font } = art;
    ctx.save();
    glowing(art, colors.yellow, 10);
    ctx.font = `12px ${font}`;
    ctx.textAlign = "center";
    ctx.fillText(String(value), x, y);
    ctx.restore();
  },
  drawDeath(art, x, y, progress, water) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors[water ? "cyan" : "red"], 18);
    ctx.globalAlpha = 1 - progress * 0.7;
    ctx.lineWidth = 2;
    for (const radius of [6 + progress * 30, 2 + progress * 16]) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  },
  drawCharge(art, x, y, full) {
    const { ctx, colors } = art;
    ctx.save();
    glowing(art, colors.green, full ? 12 : 0);
    diamondPath(ctx, x, y, 10);
    if (full) glowShape(ctx, 0.6);
    else {
      ctx.globalAlpha = 0.4;
      ctx.stroke();
    }
    ctx.restore();
  },
  drawTimeBar(art, x, y, width, height, fraction, low) {
    const { ctx, colors } = art;
    const color = low ? colors.red : colors.cyan;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.4;
    ctx.strokeRect(x, y, width, height);
    ctx.globalAlpha = 1;
    glowing(art, color);
    ctx.fillRect(x, y + 3, width * fraction, height - 6);
    ctx.restore();
  },
};
// ── Retro: paleta limitada de 8 bits, bloques planos sin brillo ────────────────
const P = 4; // lado del píxel retro
const RETRO = {
  black: "#1a1c2c",
  white: "#f4f4f4",
  gray: "#94b0c2",
  water: "#29366f",
  wave: "#3b5dc9",
  bank: "#5d275d",
  bankLight: "#7d3b73",
  green: "#38b764",
  lime: "#a7f070",
  darkGreen: "#257179",
  yellow: "#ffcd75",
  red: "#e43b44",
  wood: "#a8633c",
  woodDark: "#663931",
} as const;
// Color de cada vehículo en la paleta retro
const RETRO_CARS: Partial<Record<ColorName, string>> = {
  yellow: RETRO.yellow,
  cyan: "#73eff7",
  violet: "#8b6fd6",
  red: RETRO.red,
  magenta: "#f77fb0",
};
// Rana mirando hacia arriba: G cuerpo, W ojos
const FROG_SPRITE = [
  ".W.G.W.",
  "GWGGGWG",
  "GGGGGGG",
  ".GGGGG.",
  ".GGGGG.",
  "GGGGGGG",
  "G.....G",
];
// Nenúfar: círculo de 9×9 píxeles con un corte en la parte superior derecha
const PAD_SPRITE = [
  "..GGGG...",
  ".GGGGG...",
  "GGGGGG..G",
  "GGGGGG.GG",
  "GGGGGGGGG",
  "GGGGGGGGG",
  "GGGGGGGGG",
  ".GGGGGGG.",
  "..GGGGG..",
];
// Pinta un sprite de píxeles centrado en (x, y)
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
// Flecha escalonada de bloques
function retroArrow(
  ctx: CanvasRenderingContext2D,
  edge: number,
  y: number,
  dir: L.Direction,
) {
  for (let i = 0; i < 6; i++) {
    const half = (6 - i) * P - 2;
    const x = dir === 1 ? edge + i * P : edge - (i + 1) * P;
    ctx.fillRect(x, y - half, P, half * 2);
  }
}
const retro: Skin = {
  id: "retro",
  background: "#000",
  drawBackground(art) {
    const { ctx } = art;
    band(art, RETRO.water, L.ROW_RIVER_TOP, RIVER_ROWS);
    ctx.fillStyle = RETRO.wave;
    for (let row = L.ROW_RIVER_TOP; row <= L.ROW_RIVER_BOTTOM; row++) {
      for (let x = (row % 2) * 32; x < L.WORLD_W; x += 64) {
        ctx.fillRect(x, row * L.TILE + 4, P * 3, P);
        ctx.fillRect(x + P * 3, row * L.TILE + 32, P * 3, P);
      }
    }
    band(
      art,
      RETRO.black,
      L.ROW_ROAD_TOP,
      L.ROW_ROAD_BOTTOM - L.ROW_ROAD_TOP + 1,
    );
    // Orillas con ladrillos en damero
    for (const row of BANK_ROWS) {
      band(art, RETRO.bank, row, 1);
      ctx.fillStyle = RETRO.bankLight;
      for (let x = 0; x < L.WORLD_W; x += 40) {
        ctx.fillRect(x, row * L.TILE, 20, 20);
        ctx.fillRect(x + 20, row * L.TILE + 20, 20, 20);
      }
    }
    ctx.fillStyle = RETRO.gray;
    for (let row = L.ROW_ROAD_TOP + 1; row <= L.ROW_ROAD_BOTTOM; row++) {
      for (let x = 0; x < L.WORLD_W; x += 48)
        ctx.fillRect(x, row * L.TILE - P / 2, P * 5, P);
    }
  },
  drawPad({ ctx }, x, y, taken) {
    sprite(ctx, PAD_SPRITE, x, y, {
      G: taken ? RETRO.darkGreen : RETRO.green,
    });
  },
  drawFirefly({ ctx }, x, y, radius) {
    // Dos tamaños en lugar de un latido suave
    const half = radius > 7 ? P * 2 : P;
    ctx.fillStyle = RETRO.yellow;
    ctx.fillRect(x - half, y - half, half * 2, half * 2);
    ctx.fillStyle = RETRO.white;
    ctx.fillRect(x - P / 2, y - half - P * 2, P, P);
    ctx.fillRect(x - P / 2, y + half + P, P, P);
    ctx.fillRect(x - half - P * 2, y - P / 2, P, P);
    ctx.fillRect(x + half + P, y - P / 2, P, P);
  },
  drawLog({ ctx }, x, y, length, height, state) {
    const left = Math.round(x);
    const top = y + 1;
    const h = height - 2;
    if (state === "under") {
      // Sumergido: solo marcas sueltas en el agua
      ctx.fillStyle = RETRO.wave;
      for (let i = 0; i < length; i += P * 4) {
        ctx.fillRect(left + i, top, P * 2, P);
        ctx.fillRect(left + i, top + h - P, P * 2, P);
      }
      return;
    }
    ctx.globalAlpha = state === "blink" ? 0.4 : 1;
    ctx.fillStyle = RETRO.wood;
    ctx.fillRect(left, top + P, length, h - P * 2);
    ctx.fillRect(left + P, top, length - P * 2, h);
    ctx.fillStyle = RETRO.woodDark;
    for (let i = P * 4; i < length - P * 6; i += P * 10) {
      ctx.fillRect(left + i, top + P * 2, P * 4, P);
      ctx.fillRect(left + i + P * 4, top + P * 4, P * 3, P);
    }
    // Corte del tronco
    ctx.fillStyle = RETRO.yellow;
    ctx.fillRect(left + length - P * 3, top + P, P * 2, h - P * 2);
    ctx.globalAlpha = 1;
  },
  drawVehicle({ ctx, time }, x, y, length, height, dir, color) {
    const left = Math.round(x);
    const body =
      color === null ? RETRO.white : (RETRO_CARS[color] ?? RETRO.white);
    // Ruedas
    ctx.fillStyle = RETRO.gray;
    for (const wheel of [P, length - P * 4]) {
      ctx.fillRect(left + wheel, y, P * 3, P);
      ctx.fillRect(left + wheel, y + height - P, P * 3, P);
    }
    ctx.fillStyle = body;
    ctx.fillRect(left, y + P, length, height - P * 2);
    // Parabrisas y faros en el lado de avance
    ctx.fillStyle = RETRO.black;
    ctx.fillRect(
      dir === 1 ? left + length - P * 4 : left + P * 2,
      y + P * 2,
      P * 2,
      height - P * 4,
    );
    ctx.fillStyle = RETRO.yellow;
    const front = dir === 1 ? left + length - P : left;
    ctx.fillRect(front, y + P * 2, P, P);
    ctx.fillRect(front, y + height - P * 3, P, P);
    if (color !== null) return;
    // Sirena: dos luces que se alternan
    const swap = Math.floor(time * 8) % 2 === 0;
    ctx.fillStyle = swap ? RETRO.red : RETRO.wave;
    ctx.fillRect(left + length / 2 - P * 2, y + P * 2, P * 4, P * 2);
    ctx.fillStyle = swap ? RETRO.wave : RETRO.red;
    ctx.fillRect(left + length / 2 - P * 2, y + P * 4, P * 4, P * 2);
  },
  drawWarning({ ctx }, edge, y, dir) {
    ctx.fillStyle = RETRO.white;
    retroArrow(ctx, edge, y, dir);
  },
  drawFrog({ ctx }, x, y, facing, scale, flash) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scale, scale);
    // El sprite mira hacia arriba
    ctx.rotate(Math.atan2(facing.dx, -facing.dy));
    sprite(ctx, FROG_SPRITE, 0, 0, {
      G: flash ? RETRO.yellow : RETRO.lime,
      W: RETRO.white,
    });
    // Manchas del lomo
    ctx.fillStyle = RETRO.darkGreen;
    ctx.fillRect(-P * 1.5, 0, P, P);
    ctx.fillRect(P * 0.5, 0, P, P);
    ctx.restore();
  },
  drawBonus({ ctx, font }, value, x, y) {
    ctx.font = `12px ${font}`;
    ctx.textAlign = "center";
    ctx.fillStyle = RETRO.black;
    ctx.fillText(String(value), Math.round(x) + 2, Math.round(y) + 2);
    ctx.fillStyle = RETRO.yellow;
    ctx.fillText(String(value), Math.round(x), Math.round(y));
  },
  drawDeath({ ctx }, x, y, progress, water) {
    // Ocho bloques que salen disparados
    const reach = 6 + Math.floor(progress * 6) * 5;
    ctx.fillStyle = water ? "#73eff7" : RETRO.red;
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        if (dx === 0 && dy === 0) continue;
        ctx.fillRect(
          Math.round(x) + dx * reach - P,
          Math.round(y) + dy * reach - P,
          P * 2,
          P * 2,
        );
      }
    }
  },
  drawCharge({ ctx }, x, y, full) {
    ctx.fillStyle = full ? RETRO.lime : RETRO.darkGreen;
    ctx.fillRect(x - P * 2.5, y - P * 2.5, P * 5, P * 5);
    if (full) return;
    ctx.fillStyle = "#000";
    ctx.fillRect(x - P * 1.5, y - P * 1.5, P * 3, P * 3);
  },
  drawTimeBar({ ctx }, x, y, width, height, fraction, low) {
    // Barra por segmentos
    const step = 22;
    const total = width / step;
    const lit = Math.ceil(total * fraction);
    for (let i = 0; i < total; i++) {
      ctx.fillStyle = i < lit ? (low ? RETRO.red : RETRO.lime) : RETRO.woodDark;
      ctx.fillRect(x + i * step, y, step - P, height);
    }
  },
};
// Margen lógico alrededor de cada dibujo para que el brillo no se recorte.
const GLOW_MARGIN = 32;
// Dibujos que no cambian: se pintan una vez en un canvas auxiliar, con su brillo,
// y se copian en cada fotograma. Hay que vaciarlos al cambiar de tamaño o de skin.
export function createSprites() {
  const sprites = new Map<string, HTMLCanvasElement>();
  return {
    clear: () => sprites.clear(),
    // Copia en (x, y), esquina superior izquierda, el dibujo `key` de width×height.
    stamp(
      art: Art,
      key: string,
      x: number,
      y: number,
      width: number,
      height: number,
      paint: (art: Art) => void,
    ) {
      const { ctx, glow } = art;
      const margin = Math.ceil(GLOW_MARGIN * glow);
      let sprite = sprites.get(key);
      if (!sprite) {
        sprite = document.createElement("canvas");
        sprite.width = Math.ceil(width * glow) + margin * 2;
        sprite.height = Math.ceil(height * glow) + margin * 2;
        const target = sprite.getContext("2d");
        if (!target) return;
        target.setTransform(glow, 0, 0, glow, margin, margin);
        paint({ ...art, ctx: target });
        sprites.set(key, sprite);
      }
      // En píxeles reales enteros, para que la copia no salga borrosa.
      const view = ctx.getTransform();
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(
        sprite,
        Math.round(view.e + x * glow) - margin,
        Math.round(view.f + y * glow) - margin,
      );
      ctx.restore();
    },
  };
}
export const SKINS: Record<SkinId, Skin> = { classic, neon, retro };
export const SKIN_LIST = Object.values(SKINS);
export const resolveSkin = (id: string | undefined): Skin =>
  SKINS[id as SkinId] ?? SKINS.classic;
