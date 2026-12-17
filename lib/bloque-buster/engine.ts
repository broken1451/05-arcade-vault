// Porte de references/started-games/04-arkanoid/game.js.
// Nada toca `window` ni `document` hasta llamar a createBloqueBuster.
import {
  BLOCK_COLS,
  LEVELS,
  type BlockColor,
} from "@/lib/bloque-buster/levels";
import { getSound, toggleMute } from "@/lib/caida/audio";
import type { EngineCallbacks, GameEngine, GameStats } from "@/lib/engine";
// Mundo lógico
const W = 800;
const H = 600;
const MAX_DT = 0.05;
const MAX_STEP = 8; // px por paso de simulación, para no atravesar nada
const PADDLE_W = 81;
const PADDLE_H = 14;
const PADDLE_Y = 560;
const PADDLE_SPEED = 400;
const BALL_SIZE = 16;
const BALL_VX = 200;
const BALL_VY = -300;
const MAX_ANGLE = Math.PI / 3; // 60° desde la vertical, en los extremos de la paleta
const BLOCK_W = 64;
const BLOCK_H = 24;
const BLOCKS_X = (W - BLOCK_COLS * BLOCK_W) / 2;
const BLOCKS_Y = 80;
const START_LIVES = 3;
const POINTS_PER_BLOCK = 10; // por el número de nivel
const LIFE_BONUS = 1000;
const ASSETS = "/games/bloque-buster";
const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "Space", "KeyM"]);
// Recortes del spritesheet: [sx, sy, sw, sh], según assets/spritesheet.js.
type Rect = readonly [number, number, number, number];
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
const EXPLOSION_DURATION = 0.15;
interface Block {
  x: number;
  y: number;
  color: BlockColor;
  alive: boolean;
}
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, textarea, select"));
export function createBloqueBuster(
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;
  const sheet = new Image();
  sheet.onerror = () => console.error("No se pudo cargar el spritesheet");
  sheet.src = `${ASSETS}/spritesheet.png`;
  const sheetReady = () => sheet.complete && sheet.naturalWidth > 0;
  const bounceSound = new Audio(`${ASSETS}/ball-bounce.mp3`);
  const breakSound = new Audio(`${ASSETS}/break-sound.mp3`);
  function play(sound: HTMLAudioElement) {
    const { volume, muted } = getSound();
    if (muted || volume <= 0) return;
    const copy = sound.cloneNode() as HTMLAudioElement; // permite solapar sonidos
    copy.volume = volume * volume; // misma curva perceptual que CAÍDA
    copy.play().catch(() => {}); // sin permiso de audio, se sigue en silencio
  }
  // ── Estado del juego ────────────────────────────────────────────────────────
  const paddle = { x: (W - PADDLE_W) / 2 };
  const ball = { x: 0, y: 0, vx: 0, vy: 0 };
  let blocks: Block[] = [];
  let explosions: { x: number; y: number; color: BlockColor; age: number }[] =
    [];
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let state: "ready" | "playing" | "gameover" = "ready"; // ready: pelota en la paleta
  let won = false;
  const keys = { ArrowLeft: false, ArrowRight: false };
  let running = false; // hay una partida empezada
  let paused = false;
  let gameOverSent = false;
  let sentStats: GameStats | null = null;
  let frame: number | null = null;
  let lastTime: number | null = null;
  function clearKeys() {
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
  }
  function stickBall() {
    ball.x = paddle.x + (PADDLE_W - BALL_SIZE) / 2;
    ball.y = PADDLE_Y - BALL_SIZE;
  }
  function loadLevel(n: number) {
    level = n;
    blocks = LEVELS[n - 1].blocks.map(({ col, row, color }) => ({
      x: BLOCKS_X + col * BLOCK_W,
      y: BLOCKS_Y + row * BLOCK_H,
      color,
      alive: true,
    }));
    explosions = [];
    state = "ready";
    stickBall();
  }
  function initGame() {
    score = 0;
    lives = START_LIVES;
    won = false;
    gameOverSent = false;
    sentStats = null;
    paddle.x = (W - PADDLE_W) / 2;
    loadLevel(1);
  }
  function launch() {
    if (state !== "ready" || !sheetReady()) return;
    const { speed } = LEVELS[level - 1];
    ball.vx = BALL_VX * speed;
    ball.vy = BALL_VY * speed;
    state = "playing";
  }
  // ── Física ──────────────────────────────────────────────────────────────────
  function bounceWalls() {
    let hit = false;
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
      hit = true;
    } else if (ball.x + BALL_SIZE >= W) {
      ball.x = W - BALL_SIZE;
      ball.vx = -Math.abs(ball.vx);
      hit = true;
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
      hit = true;
    }
    if (hit) play(bounceSound);
  }
  function bouncePaddle() {
    const bottom = ball.y + BALL_SIZE;
    if (
      ball.vy <= 0 ||
      ball.x + BALL_SIZE <= paddle.x ||
      ball.x >= paddle.x + PADDLE_W ||
      bottom < PADDLE_Y ||
      bottom > PADDLE_Y + PADDLE_H + MAX_STEP
    ) {
      return;
    }
    const offset = ball.x + BALL_SIZE / 2 - (paddle.x + PADDLE_W / 2);
    const angle = clamp(offset / (PADDLE_W / 2), -1, 1) * MAX_ANGLE;
    const speed = Math.hypot(BALL_VX, BALL_VY) * LEVELS[level - 1].speed;
    ball.y = PADDLE_Y - BALL_SIZE;
    ball.vx = speed * Math.sin(angle);
    ball.vy = -speed * Math.cos(angle);
    play(bounceSound);
  }
  // Área de la pelota dentro del bloque; 0 si no se tocan.
  function overlap(b: Block) {
    const x =
      Math.min(ball.x + BALL_SIZE, b.x + BLOCK_W) - Math.max(ball.x, b.x);
    const y =
      Math.min(ball.y + BALL_SIZE, b.y + BLOCK_H) - Math.max(ball.y, b.y);
    return x > 0 && y > 0 ? x * y : 0;
  }
  // `prevX` y `prevY` dicen por qué cara ha entrado la pelota.
  function hitBlock(prevX: number, prevY: number) {
    let block: Block | null = null;
    let area = 0;
    for (const b of blocks) {
      const a = b.alive ? overlap(b) : 0;
      if (a > area) {
        block = b;
        area = a;
      }
    }
    if (!block) return;
    const fromLeft = prevX + BALL_SIZE <= block.x;
    const fromRight = prevX >= block.x + BLOCK_W;
    let side = fromLeft || fromRight;
    if (side && (prevY + BALL_SIZE <= block.y || prevY >= block.y + BLOCK_H)) {
      // Esquina: manda el eje que menos ha penetrado.
      const depthX = fromLeft
        ? ball.x + BALL_SIZE - block.x
        : block.x + BLOCK_W - ball.x;
      const depthY =
        ball.vy > 0 ? ball.y + BALL_SIZE - block.y : block.y + BLOCK_H - ball.y;
      side = depthX < depthY;
    }
    if (side) ball.vx = -ball.vx;
    else ball.vy = -ball.vy;
    // Se deshace el paso para no quedar dentro del bloque vecino.
    ball.x = prevX;
    ball.y = prevY;
    block.alive = false;
    explosions.push({ x: block.x, y: block.y, color: block.color, age: 0 });
    score += POINTS_PER_BLOCK * level;
    play(breakSound);
    if (blocks.some((b) => b.alive)) return;
    if (level < LEVELS.length) {
      loadLevel(level + 1);
    } else {
      score += LIFE_BONUS * lives;
      won = true;
      state = "gameover";
    }
  }
  function loseBall() {
    lives--;
    if (lives <= 0) {
      state = "gameover";
    } else {
      state = "ready";
      stickBall();
    }
  }
  function moveBall(dt: number) {
    const distance = Math.hypot(ball.vx, ball.vy) * dt;
    const steps = Math.ceil(distance / MAX_STEP);
    const h = dt / steps;
    // El estado cambia al pasar de nivel, perder la pelota o terminar.
    for (let i = 0; i < steps && state === "playing"; i++) {
      const prevX = ball.x;
      const prevY = ball.y;
      ball.x += ball.vx * h;
      ball.y += ball.vy * h;
      bounceWalls();
      bouncePaddle();
      hitBlock(prevX, prevY);
      if (state === "playing" && ball.y > H) loseBall();
    }
  }
  // ── Update ──────────────────────────────────────────────────────────────────
  function update(dt: number) {
    for (const e of explosions) e.age += dt;
    explosions = explosions.filter((e) => e.age < EXPLOSION_DURATION);
    if (state === "gameover") return;
    const direction = Number(keys.ArrowRight) - Number(keys.ArrowLeft);
    paddle.x = clamp(paddle.x + direction * PADDLE_SPEED * dt, 0, W - PADDLE_W);
    if (state === "ready") stickBall();
    else moveBall(dt);
  }
  // ── Draw ────────────────────────────────────────────────────────────────────
  // Ajuste del mundo de 800×600 al tamaño real del canvas, centrado.
  function viewport() {
    const scale = Math.min(canvas.width / W, canvas.height / H);
    return {
      scale,
      x: (canvas.width - W * scale) / 2,
      y: (canvas.height - H * scale) / 2,
    };
  }
  function sprite(
    [sx, sy, sw, sh]: Rect,
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    ctx.drawImage(sheet, sx, sy, sw, sh, x, y, w, h);
  }
  function draw() {
    const view = viewport();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!sheetReady()) return;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.imageSmoothingEnabled = false; // se pierde al redimensionar
    for (const b of blocks) {
      if (b.alive)
        sprite(
          [32, BLOCK_SPRITE_Y[b.color], 32, 16],
          b.x,
          b.y,
          BLOCK_W,
          BLOCK_H,
        );
    }
    for (const e of explosions) {
      const i = Math.min(
        Math.floor((e.age / EXPLOSION_DURATION) * EXPLOSION_FRAMES),
        EXPLOSION_FRAMES - 1,
      );
      sprite(
        [EXPLOSION_X + i * 32, EXPLOSION_Y[e.color], 32, 16],
        e.x,
        e.y,
        BLOCK_W,
        BLOCK_H,
      );
    }
    sprite(PADDLE_SPRITE, paddle.x, PADDLE_Y, PADDLE_W, PADDLE_H);
    sprite(BALL_SPRITE, ball.x, ball.y, BALL_SIZE, BALL_SIZE);
  }
  // ── Entrada ─────────────────────────────────────────────────────────────────
  // Solo se atiende con la partida en marcha, para no afectar al resto de la app.
  const active = () => running && !paused && state !== "gameover";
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
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") keys[e.code] = true;
    else if (e.repeat)
      return; // el Espacio que cierra la pantalla de inicio no saca
    else if (e.code === "Space") launch();
    else toggleMute();
  }
  function onKeyUp(e: KeyboardEvent) {
    // Un botón con el foco se activa al soltar Espacio.
    if (captures(e)) e.preventDefault();
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") keys[e.code] = false;
  }
  function onMouseMove(e: MouseEvent) {
    if (!active()) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const view = viewport();
    const pointer = ((e.clientX - rect.left) * canvas.width) / rect.width;
    const worldX = (pointer - view.x) / view.scale;
    paddle.x = clamp(worldX - PADDLE_W / 2, 0, W - PADDLE_W);
    if (state === "ready") stickBall();
  }
  function onClick() {
    if (active()) launch();
  }
  // ── Loop principal ──────────────────────────────────────────────────────────
  function emitStats() {
    if (
      sentStats &&
      sentStats.score === score &&
      sentStats.lives === lives &&
      sentStats.level === level
    ) {
      return;
    }
    sentStats = { score, lives, level };
    callbacks.onStats(sentStats);
  }
  // En pausa se sigue dibujando: redimensionar el canvas lo borra.
  function loop(ts: number) {
    frame = requestAnimationFrame(loop);
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;
    if (!paused && sheetReady()) update(dt);
    draw();
    emitStats();
    if (state === "gameover" && !gameOverSent) {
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
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("click", onClick);
  return {
    start() {
      stopLoop();
      clearKeys();
      initGame();
      running = true;
      paused = false;
      emitStats();
      frame = requestAnimationFrame(loop);
    },
    pause() {
      paused = true;
      clearKeys();
    },
    resume() {
      paused = false;
      clearKeys();
    },
    destroy() {
      stopLoop();
      running = false;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("click", onClick);
    },
  };
}
