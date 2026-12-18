// Motor de SERPENTINA (Snake), escrito desde cero según specs/10-juego-serpentina.md.
// Nada toca `window` ni `document` hasta llamar a createSerpentina.
import type { EngineCallbacks, GameEngine, GameStats } from "@/lib/engine";
import { FRUIT_SPRITES } from "@/lib/serpentina/sprites";
// Mundo lógico: tablero de 20 × 15 casillas de 32 px
const COLS = 20;
const ROWS = 15;
const CELL = 32;
const W = COLS * CELL;
const H = ROWS * CELL;
const MAX_DT = 0.05;
const START_LENGTH = 3;
const START_HEAD = { x: 6, y: 7 };
const FRUITS_PER_LEVEL = 5;
const MAX_SPEED = 16; // casillas/s
const POINTS_PER_FRUIT = 10; // por el número de nivel
const WIN_BONUS = 1000;
const MAX_QUEUE = 2;
const FRUIT_BOX = 28;
const ASSET = "/games/serpentina/fruits.png";
type Cell = { x: number; y: number };
type Dir = { x: number; y: number };
const RIGHT: Dir = { x: 1, y: 0 };
const KEY_DIRS: Record<string, Dir> = {
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: RIGHT,
  KeyD: RIGHT,
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
};
const GAME_KEYS = new Set([...Object.keys(KEY_DIRS), "Space"]);
const isOpposite = (a: Dir, b: Dir) => a.x === -b.x && a.y === -b.y;
const isSame = (a: Dir, b: Dir) => a.x === b.x && a.y === b.y;
const levelFor = (eaten: number) => 1 + Math.floor(eaten / FRUITS_PER_LEVEL);
const speedFor = (level: number) => Math.min(MAX_SPEED, 7 + level); // casillas/s
const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, textarea, select"));
export function createSerpentina(
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;
  const css = getComputedStyle(document.documentElement);
  const color = (name: string, fallback: string) =>
    css.getPropertyValue(name).trim() || fallback;
  const GREEN = color("--green", "#00ff88");
  const CYAN = color("--cyan", "#00f5ff");
  const MAGENTA = color("--magenta", "#ff006e");
  const sheet = new Image();
  let sheetFailed = false;
  sheet.onerror = () => {
    sheetFailed = true; // la fruta se dibuja como círculo y el juego sigue
    console.error("No se pudo cargar el spritesheet de frutas");
  };
  sheet.src = ASSET;
  const sheetOk = () => sheet.complete && sheet.naturalWidth > 0;
  const sheetSettled = () => sheetOk() || sheetFailed;
  // ── Estado del juego ────────────────────────────────────────────────────────
  let snake: Cell[] = []; // snake[0] es la cabeza
  let dir: Dir = RIGHT;
  let queue: Dir[] = [];
  let moving = false; // quieta hasta la primera pulsación de dirección
  let fruit: (Cell & { type: number }) | null = null;
  let eaten = 0;
  let score = 0;
  let acc = 0; // ms acumulados desde el último paso
  let over = false;
  let won = false;
  let running = false; // hay una partida empezada
  let paused = false;
  let gameOverSent = false;
  let sentStats: GameStats | null = null;
  let frame: number | null = null;
  let lastTime: number | null = null;
  const level = () => levelFor(eaten);
  function spawnFruit() {
    const taken = new Set(snake.map((c) => c.y * COLS + c.x));
    const free: Cell[] = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!taken.has(y * COLS + x)) free.push({ x, y });
      }
    }
    if (free.length === 0) {
      fruit = null;
      return;
    }
    const cell = free[Math.floor(Math.random() * free.length)];
    const prev = fruit?.type ?? -1;
    let type = Math.floor(Math.random() * (FRUIT_SPRITES.length - 1));
    if (type >= prev && prev >= 0) type++; // distinto al anterior
    fruit = { ...cell, type };
  }
  function initGame() {
    snake = [];
    for (let i = 0; i < START_LENGTH; i++) {
      snake.push({ x: START_HEAD.x - i, y: START_HEAD.y });
    }
    dir = RIGHT;
    queue = [];
    moving = false;
    fruit = null;
    eaten = 0;
    score = 0;
    acc = 0;
    over = false;
    won = false;
    gameOverSent = false;
    sentStats = null;
    spawnFruit();
  }
  // ── Lógica ──────────────────────────────────────────────────────────────────
  function turn(next: Dir) {
    if (!moving) {
      // La primera pulsación válida fija la dirección y arranca el movimiento.
      if (isOpposite(next, dir)) return;
      dir = next;
      moving = true;
      return;
    }
    const last = queue.at(-1) ?? dir;
    if (isOpposite(next, last) || isSame(next, last)) return;
    if (queue.length < MAX_QUEUE) queue.push(next);
  }
  function step() {
    const next = queue.shift();
    if (next) dir = next;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    const eats = fruit !== null && head.x === fruit.x && head.y === fruit.y;
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      over = true;
      return;
    }
    // La cola queda libre en este paso, salvo que crezca.
    const body = eats ? snake : snake.slice(0, -1);
    if (body.some((c) => c.x === head.x && c.y === head.y)) {
      over = true;
      return;
    }
    snake.unshift(head);
    if (!eats) {
      snake.pop();
      return;
    }
    score += POINTS_PER_FRUIT * level(); // el nivel de antes de comer
    eaten++;
    if (snake.length >= COLS * ROWS) {
      score += WIN_BONUS;
      won = true;
      over = true;
      fruit = null;
      return;
    }
    spawnFruit();
  }
  function update(dt: number) {
    if (over || !moving) return;
    acc += dt * 1000;
    const interval = 1000 / speedFor(level());
    while (acc >= interval && !over) {
      acc -= interval;
      step();
    }
  }
  // ── Draw ────────────────────────────────────────────────────────────────────
  function viewport() {
    const scale = Math.min(canvas.width / W, canvas.height / H);
    return {
      scale,
      x: (canvas.width - W * scale) / 2,
      y: (canvas.height - H * scale) / 2,
    };
  }
  function drawGrid() {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= COLS; x++) {
      ctx.moveTo(x * CELL, 0);
      ctx.lineTo(x * CELL, H);
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.moveTo(0, y * CELL);
      ctx.lineTo(W, y * CELL);
    }
    ctx.stroke();
    ctx.restore();
  }
  function drawFruit() {
    if (!fruit) return;
    const cx = fruit.x * CELL + CELL / 2;
    const cy = fruit.y * CELL + CELL / 2;
    if (sheetOk()) {
      const s = FRUIT_SPRITES[fruit.type];
      const k = Math.min(FRUIT_BOX / s.w, FRUIT_BOX / s.h);
      const w = s.w * k;
      const h = s.h * k;
      ctx.drawImage(sheet, s.x, s.y, s.w, s.h, cx - w / 2, cy - h / 2, w, h);
    } else if (sheetFailed) {
      ctx.fillStyle = MAGENTA;
      ctx.beginPath();
      ctx.arc(cx, cy, FRUIT_BOX / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function drawSnake() {
    const pad = 2;
    ctx.save();
    ctx.shadowColor = GREEN;
    ctx.shadowBlur = 8;
    ctx.fillStyle = GREEN;
    for (let i = snake.length - 1; i >= 1; i--) {
      const c = snake[i];
      ctx.fillRect(
        c.x * CELL + pad,
        c.y * CELL + pad,
        CELL - pad * 2,
        CELL - pad * 2,
      );
    }
    const head = snake[0];
    ctx.shadowColor = CYAN;
    ctx.fillStyle = CYAN;
    ctx.fillRect(head.x * CELL + 1, head.y * CELL + 1, CELL - 2, CELL - 2);
    ctx.restore();
    // Dos ojos negros, orientados según la dirección.
    const cx = head.x * CELL + CELL / 2;
    const cy = head.y * CELL + CELL / 2;
    const fwd = 6;
    const side = 7;
    ctx.fillStyle = "#000";
    for (const s of [-1, 1]) {
      const ex = cx + dir.x * fwd + -dir.y * side * s;
      const ey = cy + dir.y * fwd + dir.x * side * s;
      ctx.beginPath();
      ctx.arc(ex, ey, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function draw() {
    const view = viewport();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (snake.length === 0) return;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.imageSmoothingEnabled = false; // se pierde al redimensionar
    drawGrid();
    drawFruit();
    drawSnake();
  }
  // ── Entrada ─────────────────────────────────────────────────────────────────
  // Solo se atiende con la partida en marcha, para no afectar al resto de la app.
  const active = () => running && !paused && !over;
  function captures(e: KeyboardEvent) {
    return (
      active() &&
      GAME_KEYS.has(e.code) &&
      !(e.ctrlKey || e.metaKey || e.altKey) &&
      !isTextField(e.target)
    );
  }
  function onKeyDown(e: KeyboardEvent) {
    if (!captures(e)) return;
    e.preventDefault();
    const d = KEY_DIRS[e.code];
    if (d && sheetSettled()) turn(d);
  }
  function onKeyUp(e: KeyboardEvent) {
    // Un botón con el foco se activa al soltar Espacio.
    if (captures(e)) e.preventDefault();
  }
  // ── Loop principal ──────────────────────────────────────────────────────────
  function emitStats() {
    const stats = { score, level: level() };
    if (sentStats?.score === stats.score && sentStats.level === stats.level) {
      return;
    }
    sentStats = stats;
    callbacks.onStats(stats);
  }
  // En pausa se sigue dibujando: redimensionar el canvas lo borra.
  function loop(ts: number) {
    frame = requestAnimationFrame(loop);
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;
    if (!paused && sheetSettled()) update(dt);
    draw();
    emitStats();
    if (over && !gameOverSent) {
      gameOverSent = true;
      callbacks.onGameOver(score, won ? { won: true, text: "" } : undefined);
    }
  }
  function stopLoop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  return {
    start() {
      stopLoop();
      initGame();
      running = true;
      paused = false;
      emitStats();
      frame = requestAnimationFrame(loop);
    },
    pause() {
      paused = true;
      queue = [];
    },
    resume() {
      paused = false;
      queue = [];
    },
    destroy() {
      stopLoop();
      running = false;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
