// Modo Desafío: catálogo de desafíos y sus estadísticas (lógica pura, sin DOM).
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
export interface ChallengeLevel {
  label: string;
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
  name: string;
  icon: string;
  desc: string;
  levels: ChallengeLevel[];
  setup?: (lvl: ChallengeLevel, api: ChallengeApi) => ChallengeState;
  onTick?: (st: ChallengeState, dt: number, lvl: ChallengeLevel, api: ChallengeApi) => void;
  onLock?: (st: ChallengeState, ev: LockEvent, lvl: ChallengeLevel, api: ChallengeApi) => void;
  status: (st: ChallengeState, lvl: ChallengeLevel) => "playing" | "win" | "lose";
  progress: (st: ChallengeState, lvl: ChallengeLevel) => { text: string; ratio: number; timer?: string };
  rotateDir?: (st: ChallengeState, lvl: ChallengeLevel) => 1 | -1;
  hideLocked?: (st: ChallengeState, lvl: ChallengeLevel) => boolean;
  badge?: (st: ChallengeState, lvl: ChallengeLevel) => string;
  result?: (st: ChallengeState, lvl: ChallengeLevel) => ChallengeResult;
}
export const CHALLENGES: Challenge[] = [
  {
    id: 'timeattack', name: 'Contrarreloj', icon: '⏱️',
    desc: 'Elimina las líneas antes de que se acabe el tiempo.',
    levels: [
      { label: '40 líneas · 2:00', target: 40, timeMs: 120000 },
      { label: '40 líneas · 1:30', target: 40, timeMs: 90000 },
      { label: '50 líneas · 1:30', target: 50, timeMs: 90000 },
    ],
    setup: lvl => ({ lines: 0, left: lvl.timeMs!, elapsed: 0 }),
    onTick(st, dt) { st.left -= dt; st.elapsed += dt; },
    onLock: countLines,
    status: (st, lvl) => lineGoal(st, lvl) ? 'win' : st.left <= 0 ? 'lose' : 'playing',
    progress: (st, lvl) => ({
      text: `${Math.min(st.lines, lvl.target!)} / ${lvl.target!} líneas`,
      ratio: clamp01(st.lines / lvl.target!), timer: fmtTime(st.left),
    }),
    result: st => ({ value: -st.elapsed, text: `Tiempo: ${fmtTime(st.elapsed)}` }),
  },
  {
    id: 'survival', name: 'Supervivencia', icon: '🧱',
    desc: 'Cada pocos segundos sube una línea de basura. Aguanta el mayor tiempo posible.',
    levels: [
      { label: 'Basura cada 10 s · aguanta 2:00', garbageMs: 10000, surviveMs: 120000 },
      { label: 'Basura cada 8 s · aguanta 2:30', garbageMs: 8000, surviveMs: 150000 },
      { label: 'Basura cada 6 s · aguanta 3:00', garbageMs: 6000, surviveMs: 180000 },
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
    progress: (st, lvl) => ({
      text: `Sobrevives ${fmtTime(st.t)} / ${fmtTime(lvl.surviveMs!)} · próxima basura ${Math.ceil((lvl.garbageMs! - st.acc) / 1000)} s`,
      ratio: clamp01(st.t / lvl.surviveMs!), timer: fmtTime(lvl.surviveMs! - st.t),
    }),
    result: st => ({ value: st.t, text: `Sobreviviste: ${fmtTime(st.t)}` }),
    // la derrota normal (tablero lleno) también cuenta; game.js llama a result() en ambos casos
  },
  {
    id: 'preset', name: 'Tablero preconfigurado', icon: '🧩',
    desc: 'Empiezas con bloques fijos. Elimina todos para superar el escenario.',
    levels: [
      { label: 'Escenario 1 · Pirámide', layout: [
        '..........', '..........', '..........', '..........', '..........', '..........',
        '..........', '..........', '..........', '..........', '..........', '..........',
        '..........', '..........', '....XX....', '...XXXX...', '..XXXXXX..', '.XXXXXXXX.', 'XXXXXXXXX.', 'XXXXXXXX.X'] },
      { label: 'Escenario 2 · Columnas', layout: [
        '..........', '..........', '..........', '..........', '..........', '..........',
        '..........', '..........', '..........', '..........', '..........', '..........',
        'X..X..X..X', 'X..X..X..X', 'XX.XX.XX.X', 'XX.XX.XX.X', 'XXXXX.XXXX', 'XXXXX.XXXX', 'X.XXXXXXXX', 'XXXX.XXXXX'] },
      { label: 'Escenario 3 · Tablero de ajedrez', layout: [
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
    progress: st => ({
      text: `${st.left} bloques restantes`, ratio: clamp01(1 - st.left / st.initial),
    }),
    result: st => ({ value: -st.lines, text: `Líneas: ${st.lines}` }),
  },
  {
    id: 'invisible', name: 'Piezas invisibles', icon: '👻',
    desc: 'Las piezas desaparecen al tocar el suelo. Memoriza el tablero.',
    levels: [
      { label: 'Elimina 10 líneas', target: 10 },
      { label: 'Elimina 15 líneas', target: 15 },
      { label: 'Elimina 20 líneas', target: 20 },
    ],
    setup: () => ({ lines: 0, locks: 0 }),
    onLock(st, ev) { st.lines += ev.cleared; st.locks++; },
    hideLocked: () => true,
    badge: () => '👻 PIEZAS INVISIBLES · guíate por la sombra y las líneas',
    status: (st, lvl) => lineGoal(st, lvl) ? 'win' : 'playing',
    progress: (st, lvl) => ({
      text: `${Math.min(st.lines, lvl.target!)} / ${lvl.target!} líneas · ${st.locks} piezas`,
      ratio: clamp01(st.lines / lvl.target!),
    }),
    result: st => ({ value: -st.locks, text: `Piezas usadas: ${st.locks}` }),
  },
  {
    id: 'reverse', name: 'Rotación inversa', icon: '🔄',
    desc: 'En niveles avanzados el sentido de giro se invierte.',
    levels: [
      { label: 'Nivel 1 · giro normal · 10 líneas', target: 10, reverse: false },
      { label: 'Nivel 2 · giro invertido · 10 líneas', target: 10, reverse: true },
      { label: 'Nivel 3 · giro invertido · 20 líneas', target: 20, reverse: true },
    ],
    setup: () => ({ lines: 0, locks: 0 }),
    onLock(st, ev) { st.lines += ev.cleared; st.locks++; },
    rotateDir: (st, lvl) => lvl.reverse ? -1 : 1,
    badge: (st, lvl) => lvl.reverse ? '↺ ROTACIÓN INVERSA · ↑ gira en sentido antihorario' : '↻ Giro normal (↑ horario)',
    status: (st, lvl) => lineGoal(st, lvl) ? 'win' : 'playing',
    progress: (st, lvl) => ({
      text: `${Math.min(st.lines, lvl.target!)} / ${lvl.target!} líneas`, ratio: clamp01(st.lines / lvl.target!),
    }),
    result: st => ({ value: -st.locks, text: `Piezas usadas: ${st.locks}` }),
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
