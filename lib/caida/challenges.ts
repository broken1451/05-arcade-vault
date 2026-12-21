// Modo Desafío: catálogo de desafíos y sus estadísticas (lógica pura, sin DOM).
// Los textos (nombre, descripción, niveles, progreso) están en el diccionario, por id.
import type { Messages } from "@/lib/i18n/dictionary";
export const GARBAGE = 14;   // índice de color de las líneas de basura (debe ser ≤ MAX_CELL)
export const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
// Desafíos "limpia N líneas" comparten lógica de conteo.
const lineGoal = (st: ChallengeState, lvl: ChallengeLevel) => st.lines >= lvl.target!;
const countLines = (st: ChallengeState, ev: LockEvent) => { st.lines += ev.cleared; };
export type ChallengeState = Record<string, number>;
export type Tx = Messages["caida"]["challenges"];
export interface ChallengeLevel {
  target?: number;
  timeMs?: number;
  garbageMs?: number;
  surviveMs?: number;
  layout?: string[];
  reverse?: boolean;
}
export interface LockEvent {
  cleared: number;
  lines: number;
  board: number[][];
}
export interface ChallengeApi {
  setBoard: (rows: string[]) => number[][];
  countBoard: (board: number[][]) => number;
  addGarbageRow: () => boolean;
}
export interface ChallengeResult {
  value: number;
  text: string;
}
export interface Challenge {
  id: string;
  icon: string;
  levels: ChallengeLevel[];
  setup?: (lvl: ChallengeLevel, api: ChallengeApi) => ChallengeState;
  onTick?: (st: ChallengeState, dt: number, lvl: ChallengeLevel, api: ChallengeApi) => void;
  onLock?: (st: ChallengeState, ev: LockEvent, lvl: ChallengeLevel, api: ChallengeApi) => void;
  status: (st: ChallengeState, lvl: ChallengeLevel) => "playing" | "win" | "lose";
  progress: (st: ChallengeState, lvl: ChallengeLevel, tx: Tx) => { text: string; ratio: number; timer?: string };
  rotateDir?: (st: ChallengeState, lvl: ChallengeLevel) => 1 | -1;
  hideLocked?: (st: ChallengeState, lvl: ChallengeLevel) => boolean;
  badge?: (st: ChallengeState, lvl: ChallengeLevel, tx: Tx) => string;
  result?: (st: ChallengeState, lvl: ChallengeLevel, tx: Tx) => ChallengeResult;
}
export const CHALLENGES: Challenge[] = [
  {
    id: 'timeattack', icon: '⏱️',
    levels: [
      { target: 40, timeMs: 120000 },
      { target: 40, timeMs: 90000 },
      { target: 50, timeMs: 90000 },
    ],
    setup: lvl => ({ lines: 0, left: lvl.timeMs!, elapsed: 0 }),
    onTick(st, dt) { st.left -= dt; st.elapsed += dt; },
    onLock: countLines,
    status: (st, lvl) => lineGoal(st, lvl) ? 'win' : st.left <= 0 ? 'lose' : 'playing',
    progress: (st, lvl, tx) => ({
      text: tx.timeattack.progress(Math.min(st.lines, lvl.target!), lvl.target!),
      ratio: clamp01(st.lines / lvl.target!), timer: fmtTime(st.left),
    }),
    result: (st, lvl, tx) => ({ value: -st.elapsed, text: tx.timeattack.result(fmtTime(st.elapsed)) }),
  },
  {
    id: 'survival', icon: '🧱',
    levels: [
      { garbageMs: 10000, surviveMs: 120000 },
      { garbageMs: 8000, surviveMs: 150000 },
      { garbageMs: 6000, surviveMs: 180000 },
    ],
    setup: () => ({ t: 0, acc: 0, lost: 0, lines: 0 }),
    onTick(st, dt, lvl, api) {
      st.t += dt;
      st.acc += dt;
      while (st.acc >= lvl.garbageMs!) {
        st.acc -= lvl.garbageMs!;
        if (!api.addGarbageRow()) { st.lost = 1; break; }
      }
    },
    onLock: countLines,
    status: (st, lvl) => st.lost ? 'lose' : st.t >= lvl.surviveMs! ? 'win' : 'playing',
    progress: (st, lvl, tx) => ({
      text: tx.survival.progress(fmtTime(st.t), fmtTime(lvl.surviveMs!), Math.ceil((lvl.garbageMs! - st.acc) / 1000)),
      ratio: clamp01(st.t / lvl.surviveMs!), timer: fmtTime(lvl.surviveMs! - st.t),
    }),
    result: (st, lvl, tx) => ({ value: st.t, text: tx.survival.result(fmtTime(st.t)) }),
    // la derrota normal (tablero lleno) también cuenta; game.js llama a result() en ambos casos
  },
  {
    id: 'preset', icon: '🧩',
    levels: [
      { layout: [
        '..........', '..........', '..........', '..........', '..........', '..........',
        '..........', '..........', '..........', '..........', '..........', '..........',
        '..........', '..........', '....XX....', '...XXXX...', '..XXXXXX..', '.XXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXX.X'] },
      { layout: [
        '..........', '..........', '..........', '..........', '..........', '..........',
        '..........', '..........', '..........', '..........', '..........', '..........',
        'X..X..X..X', 'X..X..X..X', 'XX.XX.XX.X', 'XX.XX.XX.X', 'XXXXX.XXXX', 'XXXXX.XXXX', 'X.XXXXXXXX', 'XXXX.XXXXX'] },
      { layout: [
        '..........', '..........', '..........', '..........', '..........', '..........',
        '..........', '..........', '..........', '..........', '..........', '..........',
        '.X.X.X.X.X', 'X.X.X.X.X.', '.X.X.X.X.X', 'X.X.X.X.X.', 'XXXXX.XXXX', 'XXXX.XXXXX', 'XXXXXX.XXX', 'XXX.XXXXXX'] },
    ],
    setup(lvl, api) {
      const board = api.setBoard(lvl.layout!);
      return { lines: 0, initial: api.countBoard(board), left: api.countBoard(board) };
    },
    // `left` = bloques del escenario (color GARBAGE) que siguen en el tablero; las piezas del jugador usan otros colores
    onLock(st, ev, lvl, api) { st.lines += ev.cleared; st.left = api.countBoard(ev.board); },
    status: st => st.left === 0 ? 'win' : 'playing',
    progress: (st, lvl, tx) => ({
      text: tx.preset.progress(st.left), ratio: clamp01(1 - st.left / st.initial),
    }),
    result: (st, lvl, tx) => ({ value: -st.lines, text: tx.preset.result(st.lines) }),
  },
  {
    id: 'invisible', icon: '👻',
    levels: [
      { target: 10 },
      { target: 15 },
      { target: 20 },
    ],
    setup: () => ({ lines: 0, locks: 0 }),
    onLock(st, ev) { st.lines += ev.cleared; st.locks++; },
    hideLocked: () => true,
    badge: (st, lvl, tx) => tx.invisible.badge,
    status: (st, lvl) => lineGoal(st, lvl) ? 'win' : 'playing',
    progress: (st, lvl, tx) => ({
      text: tx.invisible.progress(Math.min(st.lines, lvl.target!), lvl.target!, st.locks),
      ratio: clamp01(st.lines / lvl.target!),
    }),
    result: (st, lvl, tx) => ({ value: -st.locks, text: tx.invisible.result(st.locks) }),
  },
  {
    id: 'reverse', icon: '🔄',
    levels: [
      { target: 10, reverse: false },
      { target: 10, reverse: true },
      { target: 20, reverse: true },
    ],
    setup: () => ({ lines: 0, locks: 0 }),
    onLock(st, ev) { st.lines += ev.cleared; st.locks++; },
    rotateDir: (st, lvl) => lvl.reverse ? -1 : 1,
    badge: (st, lvl, tx) => lvl.reverse ? tx.reverse.badgeReverse : tx.reverse.badgeNormal,
    status: (st, lvl) => lineGoal(st, lvl) ? 'win' : 'playing',
    progress: (st, lvl, tx) => ({
      text: tx.reverse.progress(Math.min(st.lines, lvl.target!), lvl.target!), ratio: clamp01(st.lines / lvl.target!),
    }),
    result: (st, lvl, tx) => ({ value: -st.locks, text: tx.reverse.result(st.locks) }),
  },
];
// ---- Estadísticas del modo desafío (independientes del ranking) ----
export interface LevelStats {
  attempts: number;
  wins: number;
  bestValue: number | null;
  bestText: string;
}
type AllStats = Record<string, Record<number, LevelStats>>;
const STATS_KEY = "av-caida-challenges";
function loadStats(): AllStats {
  try {
    return JSON.parse(localStorage.getItem(STATS_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
export function getLevelStats(id: string, level: number): LevelStats {
  return loadStats()[id]?.[level] ?? { attempts: 0, wins: 0, bestValue: null, bestText: "" };
}
// El nivel está abierto si es el primero o ya se ganó el anterior.
export const isUnlocked = (id: string, level: number) => level === 0 || getLevelStats(id, level - 1).wins > 0;
export function recordAttempt(id: string, level: number, won: boolean, res?: ChallengeResult) {
  const data = loadStats();
  const s = getLevelStats(id, level);
  s.attempts++;
  if (won) s.wins++;
  // en supervivencia la derrota también cuenta como marca
  if (res && (won || id === "survival") && (s.bestValue === null || res.value > s.bestValue)) {
    s.bestValue = res.value;
    s.bestText = res.text;
  }
  (data[id] ??= {})[level] = s;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(data));
  } catch {
    // sin almacenamiento no se guardan estadísticas
  }
}
