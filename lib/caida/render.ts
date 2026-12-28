// Dibujo de CAÍDA sobre un mundo lógico de 800 × 600: tablero al centro y paneles a los lados.
import { ABILITIES, ABILITY_CONFIG } from "@/lib/caida/abilities";
import { POWERUP_CONFIG, WILD } from "@/lib/caida/powerups";
import { createSprites } from "@/lib/canvas-sprites";
import { SKINS, type Skin } from "@/lib/caida/skins";
import type { Messages } from "@/lib/i18n/dictionary";
import { COLS, FIRST_SPECIAL, ROWS, type Piece, type View } from "@/lib/caida/types";
export const W = 800;
export const H = 600;
export const BLOCK = 30;
export const BOARD_X = (W - COLS * BLOCK) / 2;
const RIGHT = BOARD_X + COLS * BLOCK;
const LEFT_CX = BOARD_X / 2;
const RIGHT_CX = (RIGHT + W) / 2;
const SLOT = 54;
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const slotRect = (i: number): Rect => ({ x: LEFT_CX - 93 + i * 66, y: 300, w: SLOT, h: SLOT });
export const ENERGY_RECT: Rect = { x: LEFT_CX - 90, y: 204, w: 180, h: 24 };
export const abilityRect = (i: number): Rect => ({ x: BOARD_X + 10, y: 130 + i * 78, w: COLS * BLOCK - 20, h: 68 });
export const inside = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
// Variables CSS de cada índice de color (0 = vacío). Las especiales repiten tonos: se ven por su marca.
const VARS = [
  "", "--cyan", "--yellow", "--violet", "--green", "--red", "--blue", "--orange", "--silver",
  "--red", "--green", "--violet", "--yellow", "--cyan", "--ink-dim",
];
export interface Palette {
  skin: Skin;
  colors: string[];
  screen: string;
  grid: string;
  frame: string;
  label: string;
  ink: string;
  accent: string;
  pixel: string;
  mono: string;
  sprites: ReturnType<typeof createSprites>; // copias de bloques: se descartan al cambiar de tema o skin
}
export function readPalette(canvas: HTMLCanvasElement): Palette {
  const styles = getComputedStyle(canvas);
  const css = (name: string) => styles.getPropertyValue(name).trim();
  const host = canvas.closest<HTMLElement>("[data-theme]");
  const skin = SKINS[host?.dataset.skin as keyof typeof SKINS] ?? SKINS.neon;
  // En el tema de la app, cada skin usa su paleta; en los demás mandan los colores del tema.
  const own = (host?.dataset.theme ?? "neon") === "neon" && skin.id !== "neon";
  const colors = VARS.map((v, i) => (own || (i >= FIRST_SPECIAL && skin.id === "neon") ? (skin.colors[i] ?? "") : v && css(v)));
  if (!own) colors.splice(FIRST_SPECIAL, 6, ...VARS.slice(FIRST_SPECIAL).map(css));
  return {
    skin,
    colors,
    screen: css("--screen") || "#000",
    grid: css("--line-2"),
    frame: css("--line"),
    label: css("--ink-dim"),
    ink: css("--ink"),
    accent: css("--cyan"),
    pixel: css("--pixel"),
    mono: css("--mono"),
    sprites: createSprites(),
  };
}
// `m` son los textos del idioma con el que se creó el motor.
export function render(ctx: CanvasRenderingContext2D, p: Palette, v: View, scale: number, m: Messages["caida"]) {
  const { canvas } = ctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = p.screen;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  const cell = (target: CanvasRenderingContext2D, x: number, y: number, index: number, size: number, alpha: number, glow: number) => {
    const color = p.colors[index];
    let fill: string | CanvasGradient = color;
    if (index === WILD) {
      fill = target.createLinearGradient(x, y, x + size, y + size);
      [5, 2, 4, 1, 3].forEach((n, i, all) => (fill as CanvasGradient).addColorStop(i / (all.length - 1), p.colors[n]));
    }
    target.save();
    target.globalAlpha = alpha;
    p.skin.drawCell(target, { x, y, size, color, fill, special: index >= FIRST_SPECIAL, glow });
    target.restore();
  };
  // `fading`: opacidad que cambia en cada fotograma; se aplica al copiar para no guardar una copia por valor.
  const block = (x: number, y: number, index: number, size: number, alpha = 1, fading = false) => {
    if (!index) return;
    if (!p.skin.cached) return cell(ctx, x, y, index, size, alpha, scale);
    ctx.globalAlpha = fading ? alpha : 1;
    p.sprites.stamp(ctx, `${index}:${size}:${fading ? 1 : alpha}`, x, y, size, size, size / 2, (target, glow) =>
      cell(target, 0, 0, index, size, fading ? 1 : alpha, glow),
    );
    ctx.globalAlpha = 1;
  };
  const shape = (s: number[][], x: number, y: number, size: number, alpha?: number, fading?: boolean) =>
    s.forEach((row, r) => row.forEach((index, c) => block(x + c * size, y + r * size, index, size, alpha, fading)));
  // Pieza centrada en (cx, cy)
  const centered = (piece: Piece, cx: number, cy: number, size: number, alpha?: number) =>
    shape(piece.shape, cx - (piece.shape[0].length * size) / 2, cy - (piece.shape.length * size) / 2, size, alpha);
  const text = (value: string, x: number, y: number, size = 12, color = p.label, align: CanvasTextAlign = "center") => {
    ctx.font = `${size}px ${p.pixel}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  };
  // Parte el texto en líneas que caben en `width`
  const wrap = (value: string, x: number, y: number, width: number, size: number, color = p.ink) => {
    ctx.font = `${size}px ${p.mono}`;
    let line = "";
    for (const word of value.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        ctx.fillStyle = color;
        ctx.textAlign = "center";
        ctx.fillText(line, x, y);
        line = word;
        y += size * 1.5;
      } else line = next;
    }
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(line, x, y);
    return y + size * 1.5;
  };
  const box = (r: Rect, stroke = p.frame) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  };
  const bar = (x: number, y: number, w: number, ratio: number, color: string, h = 8) => {
    ctx.fillStyle = p.grid;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
  };
  // ── Tablero ────────────────────────────────────────────────────────────────
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOARD_X, 0, COLS * BLOCK, H);
  ctx.clip();
  if (v.shake > 0) ctx.translate((Math.random() - 0.5) * 6 * (v.shake / 300), (Math.random() - 0.5) * 6 * (v.shake / 300));
  ctx.strokeStyle = p.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) {
    ctx.moveTo(BOARD_X + c * BLOCK, 0);
    ctx.lineTo(BOARD_X + c * BLOCK, H);
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.moveTo(BOARD_X, r * BLOCK);
    ctx.lineTo(RIGHT, r * BLOCK);
  }
  ctx.stroke();
  if (!v.hideLocked) shape(v.board, BOARD_X, 0, BLOCK);
  else if (v.lockFlash > 0) shape(v.board, BOARD_X, 0, BLOCK, (0.6 * v.lockFlash) / 250, true);
  if (!v.gameOver) {
    const x = BOARD_X + v.current.x * BLOCK;
    shape(v.current.shape, x, v.ghostY * BLOCK, BLOCK, p.skin.ghostAlpha);
    shape(v.current.shape, x, v.current.y * BLOCK, BLOCK);
  }
  if (v.aim) {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = v.aim.color;
    for (const { r, c } of v.aim.cells) ctx.fillRect(BOARD_X + c * BLOCK, r * BLOCK, BLOCK, BLOCK);
    ctx.globalAlpha = 1;
    box({ x: BOARD_X + v.aim.c * BLOCK + 1, y: v.aim.r * BLOCK + 1, w: BLOCK - 2, h: BLOCK - 2 }, v.aim.color);
  }
  for (const e of v.effects) {
    if (e.t < 0) continue;
    const q = e.t / e.dur;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - q);
    ctx.fillStyle = ctx.strokeStyle = e.color;
    if (e.kind === "particle") ctx.fillRect(BOARD_X + e.x, e.y, e.size, e.size);
    else if (e.kind === "ring") {
      ctx.lineWidth = 5 * (1 - q) + 1;
      ctx.beginPath();
      ctx.arc(BOARD_X + e.x, e.y, e.size * q, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === "cells") {
      for (const { r, c } of e.cells) ctx.fillRect(BOARD_X + c * BLOCK + 1, r * BLOCK + 1, BLOCK - 2, BLOCK - 2);
    } else if (e.kind === "flash") {
      ctx.globalAlpha = 0.45 * (1 - q);
      ctx.fillRect(BOARD_X, 0, COLS * BLOCK, H);
    } else if (e.kind === "frame") {
      ctx.lineWidth = 6;
      ctx.strokeRect(BOARD_X + 3, 3, COLS * BLOCK - 6, H - 6);
    } else {
      ctx.globalAlpha = q < 0.6 ? 1 : (1 - q) / 0.4;
      ctx.lineWidth = 4;
      ctx.strokeStyle = p.screen;
      ctx.font = `${e.size}px ${p.pixel}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeText(e.text, BOARD_X + e.x, e.y - q * 30);
      ctx.fillText(e.text, BOARD_X + e.x, e.y - q * 30);
    }
    ctx.restore();
  }
  if (v.freeze > 0) {
    box({ x: BOARD_X + 2, y: 2, w: COLS * BLOCK - 4, h: H - 4 }, p.accent);
    bar(BOARD_X + 10, 10, COLS * BLOCK - 20, v.freeze / POWERUP_CONFIG.freezeMs, p.accent);
  }
  v.toasts.forEach((t, i) => text(t.text, W / 2, 40 + i * 22, 9, p.ink));
  if (v.aim) wrap(v.aim.hint, W / 2, H - 40, COLS * BLOCK - 20, 12);
  if (v.abilityMenu) {
    ctx.globalAlpha = 0.93;
    ctx.fillStyle = p.screen;
    ctx.fillRect(BOARD_X, 0, COLS * BLOCK, H);
    ctx.globalAlpha = 1;
    text(m.canvas.abilitiesTitle, W / 2, 60, 16, p.ink);
    text(m.canvas.energyOf(v.energy, ABILITY_CONFIG.maxEnergy), W / 2, 96, 9);
    ABILITIES.forEach((a, i) => {
      const r = abilityRect(i);
      ctx.globalAlpha = v.energy >= a.cost ? 1 : 0.4;
      box(r, a.color);
      text(`${a.key}. ${m.abilities[a.id].name}`, r.x + 12, r.y + 22, 10, p.ink, "left");
      text(String(a.cost), r.x + r.w - 12, r.y + 22, 10, p.ink, "right");
      ctx.font = `12px ${p.mono}`;
      ctx.fillStyle = p.label;
      ctx.textAlign = "left";
      ctx.fillText(m.abilities[a.id].desc, r.x + 12, r.y + 48);
      ctx.globalAlpha = 1;
    });
    text(m.canvas.closeMenu, W / 2, 470, 9);
  }
  ctx.restore();
  box({ x: BOARD_X - 1, y: 1, w: COLS * BLOCK + 2, h: H - 2 });
  // ── Columna derecha: siguiente y visión anticipada ─────────────────────────
  text(m.canvas.next, RIGHT_CX, 34);
  centered(v.next, RIGHT_CX, 112, BLOCK);
  if (v.lookahead) v.lookahead.forEach((piece, i) => centered(piece, RIGHT_CX, 220 + i * 70, 14));
  // ── Columna izquierda ──────────────────────────────────────────────────────
  const ch = v.challenge;
  if (ch) {
    let y = wrap(ch.name, LEFT_CX, 40, BOARD_X - 30, 16);
    y = wrap(ch.level, LEFT_CX, y + 6, BOARD_X - 30, 12, p.label);
    if (ch.timer) text(ch.timer, LEFT_CX, y + 30, 22, p.ink);
    bar(30, y + 60, BOARD_X - 60, ch.ratio, p.accent);
    y = wrap(ch.text, LEFT_CX, y + 92, BOARD_X - 30, 13);
    if (ch.badge) wrap(ch.badge, LEFT_CX, y + 24, BOARD_X - 30, 12, p.accent);
    return;
  }
  text(m.canvas.hold, LEFT_CX, 34);
  if (v.hold) centered(v.hold, LEFT_CX, 100, 24, v.holdUsed ? 0.35 : 1);
  else box({ x: LEFT_CX - 48, y: 64, w: 96, h: 72 }, p.grid);
  text(m.canvas.energy, LEFT_CX, 186);
  box(ENERGY_RECT);
  bar(ENERGY_RECT.x + 4, ENERGY_RECT.y + 4, ENERGY_RECT.w - 8, v.energy / ABILITY_CONFIG.maxEnergy, p.colors[2], ENERGY_RECT.h - 8);
  text(m.canvas.powerups, LEFT_CX, 278);
  for (let i = 0; i < POWERUP_CONFIG.maxInventory; i++) {
    const def = v.inventory[i];
    const r = slotRect(i);
    box(r, def ? def.color : p.grid);
    if (def) text(def.icon, r.x + r.w / 2, r.y + r.h / 2 + 2, 24, p.ink);
    text(String(i + 1), r.x + r.w / 2, r.y + r.h + 12, 8);
    if (def && v.aimSlot === i) box({ x: r.x - 4, y: r.y - 4, w: r.w + 8, h: r.h + 8 }, p.ink);
  }
  if (v.inventory.length) text(v.inventory.map((d) => m.powerups[d.id as keyof typeof m.powerups].name).join(" · "), LEFT_CX, 388, 7);
  text(m.canvas.combo(v.combo), LEFT_CX, 430, 12, v.combo > 1 ? p.accent : p.label);
  if (v.b2b) text(m.canvas.backToBack, LEFT_CX, 456, 9, p.colors[2]);
  let row = 496;
  for (const a of ABILITIES) {
    if (!a.durationMs || v.timers[a.id] <= 0) continue;
    text(m.abilities[a.id].name, LEFT_CX, row, 8);
    bar(LEFT_CX - 80, row + 10, 160, v.timers[a.id] / a.durationMs, a.color, 6);
    row += 38;
  }
}
