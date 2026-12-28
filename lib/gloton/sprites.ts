// Siluetas de los espectros, centradas en (c, c). Se pintan una vez y se copian en cada fotograma.
import type { TreatKind } from "@/lib/gloton/config";
import type { SpecterKind } from "@/lib/gloton/specters";
export const SPECTER_SIZE = 32;
const EYE_DARK = "#000";
function disc(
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
// Contorno del cuerpo de cada espectro. El SABUESO mira a la derecha.
export function bodyPath(
  ctx: CanvasRenderingContext2D,
  kind: SpecterKind,
  c: number,
) {
  ctx.beginPath();
  switch (kind) {
    case "sabueso": // gota con el hocico en punta
      ctx.moveTo(c + 15, c + 2);
      ctx.quadraticCurveTo(c + 4, c - 12, c - 4, c - 11);
      ctx.arc(c - 3, c, 11, -Math.PI / 2, Math.PI / 2, true);
      ctx.quadraticCurveTo(c + 6, c + 10, c + 15, c + 2);
      break;
    case "trampero": // triángulo con dos pinzas
      ctx.moveTo(c, c - 10);
      ctx.lineTo(c + 12, c + 13);
      ctx.lineTo(c - 12, c + 13);
      ctx.closePath();
      for (const side of [-1, 1]) {
        ctx.moveTo(c + side * 3, c - 5);
        ctx.lineTo(c + side * 14, c - 14);
        ctx.lineTo(c + side * 9, c - 7);
        ctx.lineTo(c + side * 14, c - 3);
        ctx.lineTo(c + side * 6, c + 1);
      }
      break;
    case "portero": // farol cuadrado con asa
      ctx.rect(c - 11, c - 8, 22, 22);
      ctx.moveTo(c - 6, c - 8);
      ctx.lineTo(c - 6, c - 14);
      ctx.lineTo(c + 6, c - 14);
      ctx.lineTo(c + 6, c - 8);
      ctx.lineTo(c + 3, c - 8);
      ctx.lineTo(c + 3, c - 11);
      ctx.lineTo(c - 3, c - 11);
      ctx.lineTo(c - 3, c - 8);
      break;
    case "vigia": // anillo
      ctx.arc(c, c, 13, 0, Math.PI * 2);
      break;
  }
}
export function paintSpecter(
  ctx: CanvasRenderingContext2D,
  kind: SpecterKind,
  color: string,
  ink: string,
  c: number,
) {
  bodyPath(ctx, kind, c);
  ctx.fillStyle = color;
  ctx.fill();
  if (kind === "sabueso") {
    disc(ctx, c - 1, c - 3, 5, ink);
    disc(ctx, c + 1, c - 3, 2.5, EYE_DARK);
  } else if (kind === "vigia") {
    disc(ctx, c, c, 9, EYE_DARK);
    disc(ctx, c, c, 7, ink);
    disc(ctx, c, c, 3.5, EYE_DARK);
  } else {
    const y = kind === "trampero" ? c + 6 : c + 1;
    for (const side of [-1, 1]) {
      disc(ctx, c + side * 4.5, y, 3.5, ink);
      disc(ctx, c + side * 4.5, y, 1.8, EYE_DARK);
    }
  }
}
// Espantado: solo el contorno y los ojos en espiral.
export function paintScared(
  ctx: CanvasRenderingContext2D,
  kind: SpecterKind,
  color: string,
  c: number,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  bodyPath(ctx, kind, c);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 4; a += Math.PI / 6) {
      const r = a / 3.2;
      const x = c + side * 5 + Math.cos(a) * r;
      const y = c + 2 + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}
// Golosinas, de unos 20 px, centradas en (c, c).
export function paintTreat(
  ctx: CanvasRenderingContext2D,
  kind: TreatKind,
  colors: { yellow: string; red: string; green: string; cyan: string },
  c: number,
) {
  ctx.lineCap = "round";
  ctx.beginPath();
  if (kind === "queso") {
    // Cuña con dos agujeros.
    ctx.moveTo(c - 11, c + 8);
    ctx.lineTo(c - 11, c);
    ctx.lineTo(c + 11, c - 9);
    ctx.lineTo(c + 11, c + 8);
    ctx.closePath();
    ctx.fillStyle = colors.yellow;
    ctx.fill();
    disc(ctx, c - 4, c + 3, 2.5, EYE_DARK);
    disc(ctx, c + 5, c, 3, EYE_DARK);
  } else if (kind === "guindilla") {
    // Vaina curva con rabo.
    ctx.moveTo(c + 3, c - 6);
    ctx.quadraticCurveTo(c + 14, c + 6, c - 11, c + 11);
    ctx.quadraticCurveTo(c + 2, c + 3, c - 4, c - 4);
    ctx.closePath();
    ctx.fillStyle = colors.red;
    ctx.fill();
    ctx.strokeStyle = colors.green;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c, c - 5);
    ctx.quadraticCurveTo(c, c - 10, c + 6, c - 11);
    ctx.stroke();
  } else {
    // Hoja con su nervio.
    ctx.moveTo(c - 9, c + 9);
    ctx.quadraticCurveTo(c - 11, c - 8, c + 10, c - 10);
    ctx.quadraticCurveTo(c + 9, c + 11, c - 9, c + 9);
    ctx.fillStyle = colors.cyan;
    ctx.fill();
    ctx.strokeStyle = EYE_DARK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(c - 9, c + 9);
    ctx.lineTo(c + 5, c - 5);
    ctx.stroke();
  }
}
