// Motor de RANARIA (SPEC 16). Nada toca `window` ni `document` hasta llamar a createRanaria.
import type { EngineCallbacks, GameEngine, GameStats } from "@/lib/engine";
import * as L from "@/lib/ranaria/levels";
// Variable CSS de cada color y su respaldo si falta.
const COLOR_VARS = {
  cyan: ["--cyan", "#00f5ff"],
  magenta: ["--magenta", "#ff006e"],
  violet: ["--violet", "#b14dff"],
  green: ["--green", "#00ff88"],
  yellow: ["--yellow", "#f5ff00"],
  red: ["--red", "#ff3b3b"],
  blue: ["--blue", "#3d6bff"],
  orange: ["--orange", "#ff8a00"],
  ink: ["--ink", "#e6e9ff"],
  inkFaint: ["--ink-faint", "#4a4f70"],
} as const;
type ColorName = keyof typeof COLOR_VARS;
const STEP = 1 / 120; // s, paso fijo de la simulación
const MAX_DT = 0.05; // s
const HOP_TIME = 0.12;
const DEATH_TIME = 0.8;
const ARRIVE_TIME = 0.6;
const CLEAR_TIME = 1.5;
const START_LIVES = 3;
const MAX_LIVES = 5;
const EXTRA_LIFE_LEVELS = [4, 8];
const FROG_BOX = 24;
const VEHICLE_H = 32;
const LOG_H = 30;
const LOG_TOLERANCE = 6;
const PAD_TOLERANCE = 24;
const EDGE_MIN = 20; // límites laterales del centro en tierra firme
const EDGE_MAX = 780;
const TIME_WARNING = 5; // s
const BAR_X = 120;
const BAR_W = 660;
const BAR_H = 12;
type Jump = { dx: -1 | 0 | 1; dy: -1 | 0 | 1 };
const UP: Jump = { dx: 0, dy: -1 };
const DOWN: Jump = { dx: 0, dy: 1 };
const LEFT: Jump = { dx: -1, dy: 0 };
const RIGHT: Jump = { dx: 1, dy: 0 };
const KEY_JUMPS: Record<string, Jump> = {
  ArrowUp: UP,
  KeyW: UP,
  ArrowDown: DOWN,
  KeyS: DOWN,
  ArrowLeft: LEFT,
  KeyA: LEFT,
  ArrowRight: RIGHT,
  KeyD: RIGHT,
};
const SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
]);
const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, textarea, select"));
const isRiver = (row: number) =>
  row >= L.ROW_RIVER_TOP && row <= L.ROW_RIVER_BOTTOM;
const rowCenter = (row: number) => row * L.TILE + L.TILE / 2;
interface Frog {
  x: number; // centro
  row: number; // fila de destino mientras salta
  facing: Jump;
  hop: { jump: Jump; fromRow: number; elapsed: number } | null;
}
// play: se juega. dying: animación de muerte. arrived: espera tras un nenúfar.
// cleared: nivel completado. over: terminada.
type State = "play" | "dying" | "arrived" | "cleared" | "over";
export function createRanaria(
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;
  const styles = getComputedStyle(canvas);
  const colors = Object.fromEntries(
    Object.entries(COLOR_VARS).map(([name, [variable, fallback]]) => [
      name,
      styles.getPropertyValue(variable).trim() || fallback,
    ]),
  ) as Record<ColorName, string>;
  let state: State = "over";
  let stateTime = 0; // s que le quedan al estado
  let score = 0;
  let lives = START_LIVES;
  let level = L.START_LEVEL;
  let won = false;
  let laneTime = 0; // s desde que empezó el nivel
  let timeLeft = 0; // s de reloj de la rana
  let pads: boolean[] = []; // true si está ocupado
  let frog: Frog = spawnFrog();
  let pending: Jump | null = null;
  let deathColor: ColorName = "red";
  let running = false; // hay una partida empezada
  let paused = false;
  let frame: number | null = null;
  let lastTime: number | null = null;
  let accumulator = 0;
  let sentStats: GameStats | null = null;
  // ── Partida ─────────────────────────────────────────────────────────────────
  const config = () => L.LEVELS[level - 1];
  function spawnFrog(): Frog {
    return { x: L.START_X, row: L.ROW_START, facing: UP, hop: null };
  }
  function setState(next: State, time = 0) {
    state = next;
    stateTime = time;
  }
  function newFrog() {
    frog = spawnFrog();
    pending = null;
    timeLeft = config().time;
    setState("play");
  }
  function loadLevel(n: number) {
    level = n;
    laneTime = 0;
    pads = L.PADS.map(() => false);
    newFrog();
  }
  function initGame() {
    score = 0;
    lives = START_LIVES;
    won = false;
    loadLevel(L.START_LEVEL);
  }
  function die(color: ColorName) {
    lives--;
    deathColor = color;
    pending = null;
    frog.hop = null;
    setState("dying", DEATH_TIME);
  }
  function clearLevel() {
    if (EXTRA_LIFE_LEVELS.includes(level))
      lives = Math.min(MAX_LIVES, lives + 1);
    if (level < L.LEVELS.length) {
      setState("cleared", CLEAR_TIME);
    } else {
      won = true;
      setState("over");
    }
  }
  // La rana llega a la fila de arriba: nenúfar libre o muerte.
  function arrive() {
    const index = L.PADS.findIndex(
      (x, i) => !pads[i] && Math.abs(frog.x - x) <= PAD_TOLERANCE,
    );
    if (index < 0) {
      die("cyan");
      return;
    }
    pads[index] = true;
    pending = null;
    if (pads.every(Boolean)) clearLevel();
    else setState("arrived", ARRIVE_TIME);
  }
  // ── Carriles ────────────────────────────────────────────────────────────────
  const laneVelocity = (lane: L.Lane) => lane.dir * lane.speed * config().speed;
  // Borde izquierdo de cada objeto del carril.
  function laneObjects(lane: L.Lane) {
    const shift = lane.offset + laneVelocity(lane) * laneTime;
    return Array.from({ length: L.LOOP_LENGTH / lane.period }, (_, i) => {
      const position = (shift + i * lane.period) % L.LOOP_LENGTH;
      return (
        L.LOOP_MIN_X + (position < 0 ? position + L.LOOP_LENGTH : position)
      );
    });
  }
  const logLength = (lane: L.Lane) => lane.length - config().logTrim;
  const riverLane = (row: number) =>
    L.RIVER_LANES.find((lane) => lane.row === row);
  function onLog() {
    const lane = riverLane(frog.row);
    if (!lane) return false;
    const length = logLength(lane);
    return laneObjects(lane).some(
      (x) =>
        frog.x >= x - LOG_TOLERANCE && frog.x <= x + length + LOG_TOLERANCE,
    );
  }
  // Centro vertical de la rana, interpolado durante el salto.
  function frogY() {
    if (!frog.hop) return rowCenter(frog.row);
    const p = Math.min(1, frog.hop.elapsed / HOP_TIME);
    const from = rowCenter(frog.hop.fromRow);
    return from + (rowCenter(frog.row) - from) * p;
  }
  function hitsVehicle() {
    const y = frogY();
    return L.ROAD_LANES.some(
      (lane) =>
        Math.abs(y - rowCenter(lane.row)) < (FROG_BOX + VEHICLE_H) / 2 &&
        laneObjects(lane).some(
          (x) =>
            Math.abs(frog.x - (x + lane.length / 2)) <
            (FROG_BOX + lane.length) / 2,
        ),
    );
  }
  // ── Saltos ──────────────────────────────────────────────────────────────────
  function startHop(jump: Jump) {
    frog.facing = jump;
    const row = frog.row + jump.dy;
    if (row > L.ROW_START || row < L.ROW_PADS) return;
    if (jump.dx !== 0) {
      const target = frog.x + jump.dx * L.TILE;
      const min = isRiver(frog.row) ? 0 : EDGE_MIN;
      const max = isRiver(frog.row) ? L.WORLD_W : EDGE_MAX;
      // Solo se ignora si se aleja: desde fuera del margen se puede volver.
      if (jump.dx < 0 ? target < min : target > max) return;
    }
    frog.hop = { jump, fromRow: frog.row, elapsed: 0 };
    frog.row = row;
  }
  function requestJump(jump: Jump) {
    if (state !== "play") return;
    if (frog.hop) pending = jump;
    else startHop(jump);
  }
  // ── Update ──────────────────────────────────────────────────────────────────
  function updateFrog() {
    const hop = frog.hop;
    // El tronco arrastra en reposo y en los saltos laterales.
    const lane = !hop || hop.jump.dx !== 0 ? riverLane(frog.row) : undefined;
    if (lane) frog.x += laneVelocity(lane) * STEP;
    if (hop) {
      hop.elapsed += STEP;
      // El último paso no se pasa de la casilla de destino.
      const moved = Math.min(STEP, HOP_TIME - hop.elapsed + STEP);
      frog.x += (hop.jump.dx * L.TILE * moved) / HOP_TIME;
    }
    if (frog.x < 0 || frog.x > L.WORLD_W) {
      die(isRiver(frog.row) ? "cyan" : "red");
      return;
    }
    if (hitsVehicle()) {
      die("red");
      return;
    }
    // Margen para el error de coma flotante al completar el salto.
    if (hop && hop.elapsed >= HOP_TIME - 1e-9) {
      frog.hop = null;
      if (frog.row === L.ROW_PADS) {
        arrive();
        return;
      }
    }
    // Durante el salto no se comprueba el agua.
    if (!frog.hop && isRiver(frog.row) && !onLog()) {
      die("cyan");
      return;
    }
    if (!frog.hop && pending) {
      const next = pending;
      pending = null;
      startHop(next);
    }
  }
  function update() {
    if (state === "over") return;
    laneTime += STEP;
    if (state === "play") {
      updateFrog();
      // updateFrog puede haber cambiado el estado.
      if ((state as State) !== "play") return;
      timeLeft = Math.max(0, timeLeft - STEP);
      if (timeLeft === 0) die("red");
      return;
    }
    stateTime -= STEP;
    if (stateTime > 0) return;
    if (state === "arrived") newFrog();
    else if (state === "cleared") loadLevel(level + 1);
    else if (lives > 0) newFrog();
    else setState("over");
  }
  // ── Draw ────────────────────────────────────────────────────────────────────
  // Ajuste del mundo de 800×560 al tamaño real del canvas, centrado.
  function viewport() {
    const scale = Math.min(canvas.width / L.WORLD_W, canvas.height / L.WORLD_H);
    return {
      scale,
      x: (canvas.width - L.WORLD_W * scale) / 2,
      y: (canvas.height - L.WORLD_H * scale) / 2,
    };
  }
  function fillBand(
    color: ColorName,
    alpha: number,
    row: number,
    rows: number,
  ) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colors[color];
    ctx.fillRect(0, row * L.TILE, L.WORLD_W, rows * L.TILE);
    ctx.globalAlpha = 1;
  }
  function roundRect(x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function drawBackground() {
    fillBand("violet", 0.25, L.ROW_PADS, 1);
    fillBand(
      "blue",
      0.25,
      L.ROW_RIVER_TOP,
      L.ROW_RIVER_BOTTOM - L.ROW_RIVER_TOP + 1,
    );
    fillBand("violet", 0.25, L.ROW_MEDIAN, 1);
    fillBand("violet", 0.25, L.ROW_START, 1);
    ctx.strokeStyle = colors.inkFaint;
    ctx.lineWidth = 2;
    ctx.setLineDash([20, 20]);
    for (let row = L.ROW_ROAD_TOP + 1; row <= L.ROW_ROAD_BOTTOM; row++) {
      ctx.beginPath();
      ctx.moveTo(0, row * L.TILE);
      ctx.lineTo(L.WORLD_W, row * L.TILE);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  function drawLogs() {
    for (const lane of L.RIVER_LANES) {
      const length = logLength(lane);
      const y = rowCenter(lane.row) - LOG_H / 2;
      for (const x of laneObjects(lane)) {
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = colors.orange;
        roundRect(x, y, length, LOG_H, LOG_H / 2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#000";
        ctx.fillRect(x + length * 0.2, y + 8, length * 0.3, 2);
        ctx.fillRect(x + length * 0.5, y + 19, length * 0.3, 2);
      }
    }
  }
  function drawVehicles() {
    for (const lane of L.ROAD_LANES) {
      const y = rowCenter(lane.row) - VEHICLE_H / 2;
      const color = colors[lane.color.slice(2) as ColorName];
      for (const x of laneObjects(lane)) {
        ctx.fillStyle = color;
        roundRect(x, y, lane.length, VEHICLE_H, 8);
        // Faros en el lado de avance.
        const front = lane.dir === 1 ? x + lane.length - 7 : x + 3;
        ctx.fillStyle = colors.ink;
        ctx.fillRect(front, y + 5, 4, 6);
        ctx.fillRect(front, y + VEHICLE_H - 11, 4, 6);
      }
    }
  }
  // Rombo redondeado de 28 px con los ojos hacia donde mira.
  function drawFrog(x: number, y: number, facing: Jump, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.roundRect(-11, -11, 22, 22, 5);
    ctx.fillStyle = colors.green;
    ctx.fill();
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = colors.ink;
    for (const side of [-5, 5]) {
      // `side` separa los ojos en perpendicular a la mirada.
      const ex = facing.dx * 6 - facing.dy * side;
      const ey = facing.dy * 6 + facing.dx * side;
      ctx.beginPath();
      ctx.arc(ex, ey, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  function drawPads() {
    // Con el nivel completado, parpadean.
    if (state === "cleared" && Math.floor(stateTime / 0.15) % 2 === 1) return;
    const y = rowCenter(L.ROW_PADS);
    L.PADS.forEach((x, i) => {
      ctx.fillStyle = colors.green;
      ctx.globalAlpha = pads[i] ? 0.4 : 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, 18, -Math.PI / 3, -Math.PI / 3 + Math.PI * 1.75);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      if (pads[i]) drawFrog(x, y, DOWN, 0.85);
    });
  }
  function drawDeath() {
    const progress = 1 - Math.max(0, stateTime) / DEATH_TIME;
    ctx.globalAlpha = 1 - progress * 0.7;
    ctx.strokeStyle = colors[deathColor];
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(frog.x, rowCenter(frog.row), 6 + progress * 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function drawTimeBar() {
    const y = L.ROW_HUD * L.TILE + (L.TILE - BAR_H) / 2;
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = colors.inkFaint;
    ctx.fillRect(BAR_X, y, BAR_W, BAR_H);
    ctx.globalAlpha = 1;
    ctx.fillStyle = timeLeft < TIME_WARNING ? colors.red : colors.green;
    ctx.fillRect(BAR_X, y, (BAR_W * timeLeft) / config().time, BAR_H);
  }
  function draw() {
    const view = viewport();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Los objetos entran y salen fuera de la vista.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, L.WORLD_W, L.WORLD_H);
    ctx.clip();
    drawBackground();
    drawPads();
    drawLogs();
    if (state === "play") drawFrog(frog.x, frogY(), frog.facing);
    drawVehicles();
    if (state === "dying") drawDeath();
    drawTimeBar();
    ctx.restore();
  }
  // ── Entrada ─────────────────────────────────────────────────────────────────
  // Solo se capturan teclas con la partida en marcha, para no afectar al resto de la app.
  function captures(e: KeyboardEvent) {
    return (
      running &&
      !paused &&
      state !== "over" &&
      !(e.ctrlKey || e.metaKey || e.altKey) &&
      !isTextField(e.target)
    );
  }
  function onKeyDown(e: KeyboardEvent) {
    if (!captures(e)) return;
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat && Object.hasOwn(KEY_JUMPS, e.code))
      requestJump(KEY_JUMPS[e.code]);
  }
  function onKeyUp(e: KeyboardEvent) {
    // Un botón con el foco se activa al soltar Espacio.
    if (captures(e) && SCROLL_KEYS.has(e.code)) e.preventDefault();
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
    const wasOver = state === "over";
    if (!paused) {
      accumulator += dt;
      while (accumulator >= STEP) {
        update();
        accumulator -= STEP;
      }
    }
    draw();
    emitStats();
    if (!wasOver && state === "over") {
      callbacks.onGameOver(score, won ? { won: true, text: "" } : undefined);
    }
  }
  function stopLoop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
    accumulator = 0;
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  return {
    start() {
      stopLoop();
      initGame();
      running = true;
      paused = false;
      sentStats = null;
      emitStats();
      frame = requestAnimationFrame(loop);
    },
    pause() {
      paused = true;
      pending = null;
    },
    resume() {
      paused = false;
      pending = null;
    },
    destroy() {
      stopLoop();
      running = false;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
