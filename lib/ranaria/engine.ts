// Motor de RANARIA (SPEC 16). Nada toca `window` ni `document` hasta llamar a createRanaria.
import { toggleMute } from "@/lib/caida/audio";
import type { EngineCallbacks, GameEngine, GameStats } from "@/lib/engine";
import { playSound, unlockAudio } from "@/lib/ranaria/audio";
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
const LEAP_TIME = 0.22;
const LEAP_SCALE = 0.4; // cuánto crece la rana en lo alto del salto largo
const START_CHARGES = 1;
const MAX_CHARGES = 3;
const GRAZES_PER_CHARGE = 2;
const DEATH_TIME = 0.8;
const ARRIVE_TIME = 0.6;
const CLEAR_TIME = 1.5;
const SIREN_MIN_WAIT = 12; // s entre sirenas
const SIREN_MAX_WAIT = 18;
const SIREN_WARNING = 1; // s de aviso antes de entrar
const SIREN_SPEED = 360; // px/s, sin multiplicador de nivel
const SIREN_LENGTH = 80;
const SIREN_BLINK_STEP = 0.125; // s
const FIREFLY_EVERY = 10; // s entre apariciones
const FIREFLY_TIME = 5; // s que dura en el nenúfar
const FIREFLY_POINTS = 500;
const START_LIVES = 3;
const MAX_LIVES = 5;
const EXTRA_LIFE_LEVELS = [4, 8];
const FROG_BOX = 24;
const VEHICLE_H = 32;
const LOG_H = 30;
const LOG_TOLERANCE = 6;
const SINK_CYCLE = 5.5; // s: a flote, parpadeo y sumergido
const SINK_BLINK_AT = 3;
const SINK_UNDER_AT = 4;
const SINK_BLINK_STEP = 0.125; // s
const SINK_PHASE: Record<number, number> = { 4: 2.75, 2: 0 }; // desfase por fila
const PAD_TOLERANCE = 24;
const EDGE_MIN = 20; // límites laterales del centro en tierra firme
const EDGE_MAX = 780;
const TIME_WARNING = 5; // s
const ROW_POINTS = 10;
const PAD_POINTS = 200;
const SECOND_POINTS = 10;
const LEVEL_POINTS = 1000;
const LIFE_BONUS = 2000;
const MAX_SCORE = 1_000_000;
const GRAZE_WINDOW = 0.25; // s que le faltan al vehículo para tocar la rana
const GRAZE_POINTS = 25;
const FLASH_TIME = 0.2; // s
const POPUP_TIME = 0.8; // s
const BAR_X = 120;
const BAR_W = 660;
const BAR_H = 12;
type Jump = { dx: -1 | 0 | 1; dy: -2 | -1 | 0 | 1 }; // dy -2: salto largo
const UP: Jump = { dx: 0, dy: -1 };
const LEAP: Jump = { dx: 0, dy: -2 };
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
  Space: LEAP,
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
const hopTime = (jump: Jump) => (jump.dy === -2 ? LEAP_TIME : HOP_TIME);
interface Frog {
  x: number; // centro
  row: number; // fila de destino mientras salta
  facing: Jump;
  hop: {
    jump: Jump;
    fromRow: number;
    elapsed: number;
    graze: boolean; // roce pendiente de confirmar al aterrizar
  } | null;
}
// Vehículo de emergencia.
interface Siren {
  lane: L.RoadLane;
  warning: number; // s de aviso que quedan; a 0 ya está cruzando
  x: number; // borde izquierdo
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
  const font = styles.getPropertyValue("--pixel").trim() || "monospace";
  let state: State = "over";
  let stateTime = 0; // s que le quedan al estado
  let score = 0;
  let lives = START_LIVES;
  let level = L.START_LEVEL;
  let won = false;
  let laneTime = 0; // s desde que empezó el nivel
  let timeLeft = 0; // s de reloj de la rana
  let pads: boolean[] = []; // true si está ocupado
  let siren: Siren | null = null;
  let sirenWait = 0; // s hasta la siguiente sirena
  let firefly: { pad: number; time: number } | null = null;
  let fireflyWait = FIREFLY_EVERY; // s hasta la siguiente luciérnaga
  let frog: Frog = spawnFrog();
  let pending: Jump | null = null;
  let deathColor: ColorName = "red";
  let deathY = 0; // dónde murió, también a mitad de un salto
  let bestRow = L.ROW_START; // fila más alta puntuada; sobrevive a la muerte
  let bonus = 0; // bote de la rana
  const grazed = new Set<number>(); // filas con roce de esta rana
  let charges = START_CHARGES; // saltos largos disponibles
  let chargeGrazes = 0; // roces acumulados para la siguiente carga
  let flashTime = 0; // s de destello que quedan
  let popupTime = 0; // s que le quedan al bote flotante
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
    resetBonus();
    timeLeft = config().time;
    setState("play");
  }
  function resetBonus() {
    bonus = 0;
    grazed.clear();
    flashTime = 0;
    popupTime = 0;
  }
  function addScore(points: number) {
    score = Math.min(MAX_SCORE, Math.round(score + points));
  }
  // Quita la sirena en curso, si la hay, y programa la siguiente.
  function resetSiren() {
    siren = null;
    sirenWait =
      SIREN_MIN_WAIT + Math.random() * (SIREN_MAX_WAIT - SIREN_MIN_WAIT);
  }
  function resetFirefly() {
    firefly = null;
    fireflyWait = FIREFLY_EVERY;
  }
  function loadLevel(n: number) {
    level = n;
    laneTime = 0;
    pads = L.PADS.map(() => false);
    resetSiren();
    resetFirefly();
    newFrog();
  }
  function initGame() {
    score = 0;
    lives = START_LIVES;
    won = false;
    bestRow = L.ROW_START;
    charges = START_CHARGES;
    chargeGrazes = 0;
    loadLevel(L.START_LEVEL);
  }
  function die(color: ColorName) {
    lives--;
    deathColor = color;
    playSound(color === "cyan" ? "chapuzon" : "atropello");
    pending = null;
    deathY = frogY(); // antes de cortar el salto
    frog.hop = null;
    resetBonus();
    if (siren) resetSiren();
    resetFirefly();
    setState("dying", DEATH_TIME);
  }
  function clearLevel() {
    addScore(LEVEL_POINTS * level);
    siren = null;
    firefly = null;
    playSound("nivel");
    if (EXTRA_LIFE_LEVELS.includes(level))
      lives = Math.min(MAX_LIVES, lives + 1);
    if (level < L.LEVELS.length) {
      setState("cleared", CLEAR_TIME);
    } else {
      won = true;
      addScore(LIFE_BONUS * lives);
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
    playSound("nenufar");
    pending = null;
    addScore(
      PAD_POINTS * level + bonus + SECOND_POINTS * level * Math.floor(timeLeft),
    );
    bestRow = L.ROW_START;
    resetBonus();
    // La luciérnaga se cobra en el acto, fuera del bote.
    if (firefly?.pad === index) {
      addScore(FIREFLY_POINTS * level);
      playSound("luciernaga");
      firefly = null;
    }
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
  // El primer tronco de las filas 4 y 2 se hunde; con 3, también el tercero de la fila 2.
  function isSinker(row: number, index: number) {
    const { sinking } = config();
    if (sinking === 0 || !(row in SINK_PHASE)) return false;
    return index === 0 || (sinking === 3 && row === 2 && index === 2);
  }
  // Momento del ciclo en que están los troncos que se hunden de una fila.
  const sinkTime = (row: number) => (laneTime + SINK_PHASE[row]) % SINK_CYCLE;
  const isUnder = (row: number, index: number) =>
    isSinker(row, index) && sinkTime(row) >= SINK_UNDER_AT;
  const riverLane = (row: number) =>
    L.RIVER_LANES.find((lane) => lane.row === row);
  function onLog() {
    const lane = riverLane(frog.row);
    if (!lane) return false;
    const length = logLength(lane);
    return laneObjects(lane).some(
      (x, i) =>
        !isUnder(lane.row, i) &&
        frog.x >= x - LOG_TOLERANCE &&
        frog.x <= x + length + LOG_TOLERANCE,
    );
  }
  const hopProgress = () =>
    frog.hop ? Math.min(1, frog.hop.elapsed / hopTime(frog.hop.jump)) : 0;
  // Centro vertical de la rana, interpolado durante el salto.
  function frogY() {
    if (!frog.hop) return rowCenter(frog.row);
    const p = hopProgress();
    const from = rowCenter(frog.hop.fromRow);
    return from + (rowCenter(frog.row) - from) * p;
  }
  // Vehículos de un carril, incluida la sirena si ya está cruzando.
  function vehicles(lane: L.RoadLane) {
    const speed = Math.abs(laneVelocity(lane));
    const list = laneObjects(lane).map((x) => ({
      x,
      length: lane.length,
      speed,
    }));
    if (siren && siren.warning === 0 && siren.lane === lane)
      list.push({ x: siren.x, length: SIREN_LENGTH, speed: SIREN_SPEED });
    return list;
  }
  function hitsVehicle() {
    const y = frogY();
    return L.ROAD_LANES.some(
      (lane) =>
        Math.abs(y - rowCenter(lane.row)) < (FROG_BOX + VEHICLE_H) / 2 &&
        vehicles(lane).some(
          ({ x, length }) =>
            Math.abs(frog.x - (x + length / 2)) < (FROG_BOX + length) / 2,
        ),
    );
  }
  // Hay un vehículo del carril a punto de tocar la caja de la rana.
  function isGraze(row: number) {
    const lane = L.ROAD_LANES.find((l) => l.row === row);
    if (!lane || grazed.has(row)) return false;
    return vehicles(lane).some(({ x, length, speed }) => {
      const gap =
        lane.dir === 1
          ? frog.x - FROG_BOX / 2 - (x + length)
          : x - (frog.x + FROG_BOX / 2);
      return gap >= 0 && gap / speed <= GRAZE_WINDOW;
    });
  }
  function confirmGraze(row: number) {
    grazed.add(row);
    bonus += GRAZE_POINTS * grazed.size * level;
    flashTime = FLASH_TIME;
    popupTime = POPUP_TIME;
    playSound("roce");
    if (charges === MAX_CHARGES) return;
    chargeGrazes++;
    if (chargeGrazes < GRAZES_PER_CHARGE) return;
    chargeGrazes = 0;
    charges++;
    playSound("carga");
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
    if (jump.dy === -2) {
      // Desde la fila 1 no hay dos filas por delante.
      if (row < L.ROW_PADS || charges === 0) return;
      charges--;
    }
    const graze = jump.dy !== 0 && isGraze(frog.row);
    frog.hop = { jump, fromRow: frog.row, elapsed: 0, graze };
    frog.row = row;
    playSound(jump.dy === -2 ? "saltoLargo" : "salto");
  }
  function requestJump(jump: Jump) {
    if (state !== "play") return;
    if (frog.hop) pending = jump;
    else startHop(jump);
  }
  // ── Sirena ──────────────────────────────────────────────────────────────────
  function updateSiren() {
    if (!config().siren) return;
    if (!siren) {
      sirenWait -= STEP;
      if (sirenWait > 0) return;
      const lane =
        L.ROAD_LANES[Math.floor(Math.random() * L.ROAD_LANES.length)];
      const x = lane.dir === 1 ? -SIREN_LENGTH : L.WORLD_W;
      siren = { lane, warning: SIREN_WARNING, x };
      playSound("sirena");
    } else if (siren.warning > 0) {
      siren.warning = Math.max(0, siren.warning - STEP);
    } else {
      siren.x += siren.lane.dir * SIREN_SPEED * STEP;
      if (siren.x > L.WORLD_W || siren.x < -SIREN_LENGTH) resetSiren();
    }
  }
  // ── Luciérnaga ──────────────────────────────────────────────────────────────
  function updateFirefly() {
    if (firefly) {
      firefly.time -= STEP;
      if (firefly.time <= 0) firefly = null;
    }
    fireflyWait -= STEP;
    if (fireflyWait > 0) return;
    fireflyWait = FIREFLY_EVERY;
    const free = L.PADS.map((_, i) => i).filter((i) => !pads[i]);
    const pad = free[Math.floor(Math.random() * free.length)];
    firefly = { pad, time: FIREFLY_TIME };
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
      const moved = Math.min(STEP, hopTime(hop.jump) - hop.elapsed + STEP);
      frog.x += (hop.jump.dx * L.TILE * moved) / hopTime(hop.jump);
    }
    if (frog.x < 0 || frog.x > L.WORLD_W) {
      die(isRiver(frog.row) ? "cyan" : "red");
      return;
    }
    // Margen para el error de coma flotante al completar el salto.
    const landed = hop !== null && hop.elapsed >= hopTime(hop.jump) - 1e-9;
    // En el aire, el salto largo no choca con los vehículos.
    const airborne = hop?.jump.dy === -2 && !landed;
    if (!airborne && hitsVehicle()) {
      die("red");
      return;
    }
    if (landed) {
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
    if (landed) {
      if (hop.graze) confirmGraze(hop.fromRow);
      if (frog.row < bestRow) {
        addScore(ROW_POINTS * level * (bestRow - frog.row));
        bestRow = frog.row;
      }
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
    flashTime = Math.max(0, flashTime - STEP);
    popupTime = Math.max(0, popupTime - STEP);
    // La sirena y la luciérnaga no avanzan durante la muerte ni el cambio de nivel.
    if (state === "play" || state === "arrived") {
      updateSiren();
      updateFirefly();
    }
    if (state === "play") {
      updateFrog();
      // updateFrog puede haber cambiado el estado.
      if ((state as State) !== "play") return;
      const before = Math.ceil(timeLeft);
      timeLeft = Math.max(0, timeLeft - STEP);
      if (timeLeft === 0) die("red");
      // Un pitido por cada segundo de los últimos cinco.
      else if (timeLeft <= TIME_WARNING && Math.ceil(timeLeft) < before)
        playSound("tiempo");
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
      laneObjects(lane).forEach((x, i) => {
        if (isUnder(lane.row, i)) {
          // Sumergido: solo el contorno.
          ctx.globalAlpha = 0.2;
          ctx.strokeStyle = colors.orange;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(x, y, length, LOG_H, LOG_H / 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
          return;
        }
        const blinking =
          isSinker(lane.row, i) &&
          sinkTime(lane.row) >= SINK_BLINK_AT &&
          Math.floor(sinkTime(lane.row) / SINK_BLINK_STEP) % 2 === 1;
        ctx.globalAlpha = blinking ? 0.3 : 0.7;
        ctx.fillStyle = colors.orange;
        roundRect(x, y, length, LOG_H, LOG_H / 2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#000";
        ctx.fillRect(x + length * 0.2, y + 8, length * 0.3, 2);
        ctx.fillRect(x + length * 0.5, y + 19, length * 0.3, 2);
      });
    }
  }
  function drawVehicle(
    x: number,
    lane: L.RoadLane,
    length: number,
    color: ColorName,
    lights: ColorName,
  ) {
    const y = rowCenter(lane.row) - VEHICLE_H / 2;
    ctx.fillStyle = colors[color];
    roundRect(x, y, length, VEHICLE_H, 8);
    // Faros en el lado de avance.
    const front = lane.dir === 1 ? x + length - 7 : x + 3;
    ctx.fillStyle = colors[lights];
    ctx.fillRect(front, y + 5, 4, 6);
    ctx.fillRect(front, y + VEHICLE_H - 11, 4, 6);
  }
  function drawVehicles() {
    for (const lane of L.ROAD_LANES) {
      const color = lane.color.slice(2) as ColorName;
      for (const x of laneObjects(lane))
        drawVehicle(x, lane, lane.length, color, "ink");
    }
  }
  // Flecha parpadeante en el borde de entrada y, después, el vehículo blanco.
  function drawSiren() {
    if (!siren) return;
    const { lane, warning, x } = siren;
    if (warning === 0) {
      drawVehicle(x, lane, SIREN_LENGTH, "ink", "red");
      return;
    }
    if (Math.floor(warning / SIREN_BLINK_STEP) % 2 === 0) return;
    const edge = lane.dir === 1 ? 4 : L.WORLD_W - 4;
    const y = rowCenter(lane.row);
    ctx.fillStyle = colors.ink;
    ctx.beginPath();
    ctx.moveTo(edge + lane.dir * 24, y);
    ctx.lineTo(edge, y - 14);
    ctx.lineTo(edge, y + 14);
    ctx.closePath();
    ctx.fill();
  }
  // Rombo redondeado de 28 px con los ojos hacia donde mira.
  function drawFrog(
    x: number,
    y: number,
    facing: Jump,
    scale = 1,
    color: ColorName = "green",
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.roundRect(-11, -11, 22, 22, 5);
    ctx.fillStyle = colors[color];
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
  // Valor del bote, que sube sobre la rana tras un roce.
  function drawBonus() {
    if (popupTime === 0) return;
    const rise = (1 - popupTime / POPUP_TIME) * 14;
    ctx.fillStyle = colors.yellow;
    ctx.font = `12px ${font}`;
    ctx.textAlign = "center";
    ctx.fillText(String(bonus), frog.x, frogY() - 20 - rise);
  }
  // Punto que late sobre su nenúfar.
  function drawFirefly() {
    if (!firefly) return;
    ctx.fillStyle = colors.yellow;
    ctx.beginPath();
    const radius = 7 + 3 * Math.sin(laneTime * Math.PI * 4);
    ctx.arc(L.PADS[firefly.pad], rowCenter(L.ROW_PADS), radius, 0, Math.PI * 2);
    ctx.fill();
  }
  function drawDeath() {
    const progress = 1 - Math.max(0, stateTime) / DEATH_TIME;
    ctx.globalAlpha = 1 - progress * 0.7;
    ctx.strokeStyle = colors[deathColor];
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(frog.x, deathY, 6 + progress * 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Un rombo por carga, relleno si está disponible.
  function drawCharges() {
    const y = rowCenter(L.ROW_HUD);
    ctx.lineWidth = 2;
    ctx.strokeStyle = colors.green;
    ctx.fillStyle = colors.green;
    for (let i = 0; i < MAX_CHARGES; i++) {
      const x = 30 + i * 30;
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x + 10, y);
      ctx.lineTo(x, y + 10);
      ctx.lineTo(x - 10, y);
      ctx.closePath();
      if (i < charges) ctx.fill();
      ctx.stroke();
    }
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
  function drawLiveFrog() {
    if (state !== "play") return;
    const color = flashTime > 0 ? "yellow" : "green";
    const scale =
      frog.hop?.jump.dy === -2
        ? 1 + LEAP_SCALE * Math.sin(Math.PI * hopProgress())
        : 1;
    drawFrog(frog.x, frogY(), frog.facing, scale, color);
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
    drawFirefly();
    drawLogs();
    // En el salto largo pasa por encima de los vehículos.
    const leaping = frog.hop?.jump.dy === -2;
    if (!leaping) drawLiveFrog();
    drawVehicles();
    drawSiren();
    if (leaping) drawLiveFrog();
    if (state === "play") drawBonus();
    if (state === "dying") drawDeath();
    drawCharges();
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
    if (e.code === "KeyM" && !e.repeat) toggleMute();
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
      unlockAudio();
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
