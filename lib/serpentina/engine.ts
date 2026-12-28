// Motor de SERPENTINA (Snake), escrito desde cero según specs/10-juego-serpentina.md.
// Nada toca `window` ni `document` hasta llamar a createSerpentina.
import type { EngineCallbacks, GameEngine, GameStats } from "@/lib/engine";
import { resolveSkin, type Art } from "@/lib/serpentina/skins";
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
const GOLD_EVERY = 4; // frutas normales entre cada fruta dorada
const GOLD_SECONDS = 6;
const STREAK_SECONDS = 4; // tiempo máximo entre frutas para mantener la racha
const STREAK_MAX = 5; // multiplicador máximo (x5), no afecta a la dorada
const SCORE_CAP = 999999;
const GOLD_MULT = 5; // 50 × nivel
const GOLD = "#ffd60a";
const POWER_EVERY = 6; // frutas normales entre cada fruta especial
const POWER_SECONDS = 8; // tiempo que dura en el tablero
const POWER_POINTS = 2; // 20 × nivel al comerla
const SLOW_SECONDS = 5;
const SLOW_FACTOR = 0.6; // velocidad durante la cámara lenta
const TRIM_MIN = 5; // la recortada nunca baja de esta longitud
const POWER_COLORS = ["#4da3ff", "#b388ff", "#ff9f1c"]; // escudo, lenta, recorte
const POWER_LABELS = ["S", "L", "R"];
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
  // En pausa solo se repinta si algo cambia el dibujo: imagen, skin o tamaño.
  let dirty = true;
  let drawnWidth = 0;
  let drawnHeight = 0;
  sheet.onload = () => {
    dirty = true;
  };
  sheet.onerror = () => {
    dirty = true;
    sheetFailed = true; // la fruta se dibuja como círculo y el juego sigue
    console.error("No se pudo cargar el spritesheet de frutas");
  };
  sheet.src = ASSET;
  const sheetOk = () => sheet.complete && sheet.naturalWidth > 0;
  const sheetSettled = () => sheetOk() || sheetFailed;
  // El skin activo viene del `data-skin` de la pantalla que contiene el canvas.
  const readSkin = () =>
    resolveSkin(canvas.closest<HTMLElement>("[data-skin]")?.dataset.skin);
  let skin = readSkin();
  const drawSprite = (type: number, cx: number, cy: number) => {
    if (!sheetOk()) return;
    const s = FRUIT_SPRITES[type];
    const k = Math.min(FRUIT_BOX / s.w, FRUIT_BOX / s.h);
    const w = s.w * k;
    const h = s.h * k;
    ctx.drawImage(sheet, s.x, s.y, s.w, s.h, cx - w / 2, cy - h / 2, w, h);
  };
  const art: Art = {
    ctx,
    cell: CELL,
    cols: COLS,
    rows: ROWS,
    palette: { green: GREEN, cyan: CYAN, magenta: MAGENTA },
    glow: 1,
    sprite: drawSprite,
  };
  // ── Estado del juego ────────────────────────────────────────────────────────
  let snake: Cell[] = []; // snake[0] es la cabeza
  let dir: Dir = RIGHT;
  let queue: Dir[] = [];
  let moving = false; // quieta hasta la primera pulsación de dirección
  let fruit: (Cell & { type: number }) | null = null;
  let golden: (Cell & { left: number }) | null = null; // fruta dorada temporal
  let power: (Cell & { kind: number; left: number }) | null = null; // fruta especial
  let shield = false; // absorbe un choque
  let slowLeft = 0; // segundos de cámara lenta restantes
  let streak = 1; // multiplicador de racha de frutas
  let streakLeft = 0; // segundos que quedan para comer y mantener la racha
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
    if (golden) taken.add(golden.y * COLS + golden.x);
    if (power) taken.add(power.y * COLS + power.x);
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
  function spawnGolden() {
    const taken = new Set(snake.map((c) => c.y * COLS + c.x));
    if (fruit) taken.add(fruit.y * COLS + fruit.x);
    if (power) taken.add(power.y * COLS + power.x);
    const free: Cell[] = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!taken.has(y * COLS + x)) free.push({ x, y });
      }
    }
    if (free.length === 0) return; // tablero casi lleno: no aparece
    golden = {
      ...free[Math.floor(Math.random() * free.length)],
      left: GOLD_SECONDS,
    };
  }
  function spawnPower() {
    const taken = new Set(snake.map((c) => c.y * COLS + c.x));
    if (fruit) taken.add(fruit.y * COLS + fruit.x);
    if (golden) taken.add(golden.y * COLS + golden.x);
    const free: Cell[] = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!taken.has(y * COLS + x)) free.push({ x, y });
      }
    }
    if (free.length === 0) return;
    power = {
      ...free[Math.floor(Math.random() * free.length)],
      kind: Math.floor(Math.random() * POWER_COLORS.length),
      left: POWER_SECONDS,
    };
  }
  // Absorbe un choque con el escudo: la serpiente se queda quieta este paso.
  function absorbHit() {
    if (!shield) return false;
    shield = false;
    return true;
  }
  function takePower() {
    if (!power) return;
    const kind = power.kind;
    power = null;
    score = Math.min(
      score + POINTS_PER_FRUIT * POWER_POINTS * level(),
      SCORE_CAP,
    );
    if (kind === 0) shield = true;
    else if (kind === 1) slowLeft = SLOW_SECONDS;
    else if (snake.length > TRIM_MIN) {
      snake.length = Math.max(TRIM_MIN, Math.ceil(snake.length / 2));
    }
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
    golden = null;
    power = null;
    shield = false;
    slowLeft = 0;
    streak = 1;
    streakLeft = 0;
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
    const eatsNormal =
      fruit !== null && head.x === fruit.x && head.y === fruit.y;
    const eatsGold =
      golden !== null && head.x === golden.x && head.y === golden.y;
    const eats = eatsNormal || eatsGold;
    const eatsPower =
      power !== null && head.x === power.x && head.y === power.y;
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      if (absorbHit()) return;
      over = true;
      return;
    }
    // La cola queda libre en este paso, salvo que crezca.
    const body = eats ? snake : snake.slice(0, -1);
    if (body.some((c) => c.x === head.x && c.y === head.y)) {
      if (absorbHit()) return;
      over = true;
      return;
    }
    snake.unshift(head);
    if (!eats) {
      snake.pop();
      if (eatsPower) takePower();
      return;
    }
    if (eatsGold) {
      // La dorada no cuenta para el nivel
      score += POINTS_PER_FRUIT * GOLD_MULT * level();
      golden = null;
    } else {
      // Racha: comer antes de que se agote el tiempo sube el multiplicador
      streak = streakLeft > 0 ? Math.min(STREAK_MAX, streak + 1) : 1;
      streakLeft = STREAK_SECONDS;
      score += POINTS_PER_FRUIT * level() * streak; // el nivel de antes de comer
      eaten++;
    }
    score = Math.min(score, SCORE_CAP);
    if (snake.length >= COLS * ROWS) {
      score += WIN_BONUS;
      won = true;
      over = true;
      fruit = null;
      golden = null;
      return;
    }
    if (eatsNormal) {
      spawnFruit();
      if (!golden && eaten % GOLD_EVERY === 0) spawnGolden();
      if (!power && eaten % POWER_EVERY === 0) spawnPower();
    }
  }
  function update(dt: number) {
    if (over || !moving) return;
    if (golden) {
      golden.left -= dt;
      if (golden.left <= 0) golden = null;
    }
    if (streakLeft > 0) {
      streakLeft -= dt;
      if (streakLeft <= 0) {
        streakLeft = 0;
        streak = 1;
      }
    }
    if (power) {
      power.left -= dt;
      if (power.left <= 0) power = null;
    }
    if (slowLeft > 0) slowLeft = Math.max(0, slowLeft - dt);
    acc += dt * 1000;
    const interval =
      1000 / (speedFor(level()) * (slowLeft > 0 ? SLOW_FACTOR : 1));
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
  function drawFruit() {
    if (!fruit) return;
    const cx = fruit.x * CELL + CELL / 2;
    const cy = fruit.y * CELL + CELL / 2;
    if (sheetFailed) {
      ctx.fillStyle = MAGENTA;
      ctx.beginPath();
      ctx.arc(cx, cy, FRUIT_BOX / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      skin.drawFruit(art, cx, cy, fruit.type);
    }
  }
  function drawGolden() {
    if (!golden) return;
    const cx = golden.x * CELL + CELL / 2;
    const cy = golden.y * CELL + CELL / 2;
    const frac = Math.max(0, golden.left / GOLD_SECONDS);
    const blink = golden.left < 2 && Math.floor(golden.left * 6) % 2 === 0;
    ctx.save();
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 14 * art.glow;
    ctx.strokeStyle = GOLD;
    ctx.fillStyle = blink ? "rgba(255,214,10,0.25)" : GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? 11 : 5;
      ctx[i === 0 ? "moveTo" : "lineTo"](
        cx + Math.cos(a) * rad,
        cy + Math.sin(a) * rad,
      );
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 14.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
    ctx.restore();
  }
  // Multiplicador de racha sobre la cabeza, con el tiempo restante como arco
  function drawStreak() {
    if (streak < 2 || snake.length === 0) return;
    const cx = snake[0].x * CELL + CELL / 2;
    const cy = snake[0].y * CELL - 8;
    ctx.save();
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 10 * art.glow;
    ctx.fillStyle = CYAN;
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2;
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`x${streak}`, cx, Math.max(10, cy));
    ctx.beginPath();
    const frac = Math.max(0, streakLeft / STREAK_SECONDS);
    ctx.arc(
      cx,
      Math.max(10, cy),
      13,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * frac,
    );
    ctx.stroke();
    ctx.restore();
  }
  // Fruta especial: rombo de color con la inicial del efecto y arco de tiempo
  function drawPower() {
    if (!power) return;
    const cx = power.x * CELL + CELL / 2;
    const cy = power.y * CELL + CELL / 2;
    const col = POWER_COLORS[power.kind];
    const frac = Math.max(0, power.left / POWER_SECONDS);
    const blink = power.left < 2 && Math.floor(power.left * 6) % 2 === 0;
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 14 * art.glow;
    ctx.strokeStyle = col;
    ctx.fillStyle = blink ? "rgba(255,255,255,0.15)" : col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx + 11, cy);
    ctx.lineTo(cx, cy + 11);
    ctx.lineTo(cx - 11, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#0a0a14";
    ctx.font = "bold 12px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(POWER_LABELS[power.kind], cx, cy + 1);
    ctx.beginPath();
    ctx.arc(cx, cy, 14.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
    ctx.restore();
  }
  // Escudo activo (anillo en la cabeza) y barra inferior de cámara lenta
  function drawEffects() {
    if (snake.length === 0) return;
    ctx.save();
    if (shield) {
      ctx.shadowColor = POWER_COLORS[0];
      ctx.shadowBlur = 12 * art.glow;
      ctx.strokeStyle = POWER_COLORS[0];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        snake[0].x * CELL + CELL / 2,
        snake[0].y * CELL + CELL / 2,
        CELL / 2 + 2,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    if (slowLeft > 0) {
      ctx.shadowColor = POWER_COLORS[1];
      ctx.shadowBlur = 8 * art.glow;
      ctx.fillStyle = POWER_COLORS[1];
      ctx.fillRect(0, H - 4, W * (slowLeft / SLOW_SECONDS), 4);
    }
    ctx.restore();
  }
  function draw() {
    dirty = false;
    drawnWidth = canvas.width;
    drawnHeight = canvas.height;
    const view = viewport();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (snake.length === 0) return;
    art.glow = view.scale;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.imageSmoothingEnabled = false; // se pierde al redimensionar
    skin.drawGrid(art);
    drawFruit();
    drawGolden();
    drawPower();
    skin.drawSnake(art, snake, dir);
    drawEffects();
    drawStreak();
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
  // En pausa no se redibuja, salvo que cambie el dibujo o el tamaño (que borra el canvas).
  function loop(ts: number) {
    frame = requestAnimationFrame(loop);
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;
    if (!paused && sheetSettled()) update(dt);
    const resized =
      canvas.width !== drawnWidth || canvas.height !== drawnHeight;
    if (!paused || dirty || resized) draw();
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
    refreshTheme() {
      skin = readSkin();
      dirty = true;
    },
    destroy() {
      stopLoop();
      running = false;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
