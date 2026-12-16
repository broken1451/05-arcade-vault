import type { AbilityId } from "@/lib/caida/abilities";
import type { PowerUp } from "@/lib/caida/powerups";
export const COLS = 10;
export const ROWS = 20;
export const FIRST_SPECIAL = 9;
export interface Piece {
  type: number;
  shape: number[][];
  x: number;
  y: number;
}
type CellRef = { r: number; c: number };
interface Timed {
  t: number;
  dur: number;
  color: string;
}
export type Effect = Timed &
  (
    | { kind: "particle"; x: number; y: number; vx: number; vy: number; size: number }
    | { kind: "ring"; x: number; y: number; size: number }
    | { kind: "text"; x: number; y: number; size: number; text: string }
    | { kind: "cells"; cells: CellRef[] }
    | { kind: "flash" }
    | { kind: "frame" }
  );
// Todo lo que el dibujo necesita saber de la partida.
export interface View {
  board: number[][];
  current: Piece;
  next: Piece;
  ghostY: number;
  gameOver: boolean;
  hideLocked: boolean;
  lockFlash: number;
  shake: number;
  freeze: number;
  effects: Effect[];
  toasts: { text: string }[];
  aim: { r: number; c: number; color: string; hint: string; cells: CellRef[] } | null;
  aimSlot: number | null;
  abilityMenu: boolean;
  energy: number;
  timers: Record<AbilityId, number>;
  lookahead: Piece[] | null;
  hold: Piece | null;
  holdUsed: boolean;
  inventory: PowerUp[];
  combo: number;
  b2b: boolean;
  challenge: { name: string; level: string; timer?: string; ratio: number; text: string; badge?: string } | null;
}
