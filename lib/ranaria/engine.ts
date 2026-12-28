// Motor de RANARIA (SPEC 16). Nada toca `window` ni `document` hasta llamar a createRanaria.
import { toggleMute } from "@/lib/caida/audio";
import type { EngineCallbacks, GameEngine, GameStats } from "@/lib/engine";
import { playSound, unlockAudio } from "@/lib/ranaria/audio";
import * as L from "@/lib/ranaria/levels";
import {
  createSprites,
  resolveSkin,
  type Art,
  type ColorName,
} from "@/lib/ranaria/skins";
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
} as const satisfies Record<ColorName, readonly [string, string]>;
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
const PAD_BOX = 40; // lado que ocupa un nenúfar con su rana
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
  // El skin activo viene del `data-skin` de la pantalla que contiene el canvas.
  const readSkin = () =>
    resolveSkin(canvas.closest<HTMLElement>("[data-skin]")?.dataset.skin);
  let skin = readSkin();
  const art: Art = { ctx, colors, font, glow: 1, time: 0 };
  const sprites = createSprites();
  const backdrop = document.createElement("canvas");
  let backdropKey = ""; // skin y tamaño con los que se pintaron los auxiliares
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
  let deathWater = false;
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
  // Lo último pintado; 0 obliga a repintar.
  let drawnWidth = 0;
  let drawnHeight = 0;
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
  function die(color: "red" | "cyan") {
    lives--;
    deathWater = color === "cyan";
    playSound(deathWater ? "chapuzon" : "atropello");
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
  function drawLogs() {
    for (const lane of L.RIVER_LANES) {
      const length = logLength(lane);
      const y = rowCenter(lane.row) - LOG_H / 2;
      laneObjects(lane).forEach((x, i) => {
        const blinking =
          isSinker(lane.row, i) &&
          sinkTime(lane.row) >= SINK_BLINK_AT &&
          Math.floor(sinkTime(lane.row) / SINK_BLINK_STEP) % 2 === 1;
        let look: "float" | "blink" | "under" = blinking ? "blink" : "float";
        if (isUnder(lane.row, i)) look = "under";
        // Retro se mueve a saltos de píxel lógico.
        const left = skin.id === "retro" ? Math.round(x) : x;
        const key = `log:${length}:${look}`;
        sprites.stamp(art, key, left, y, length, LOG_H, (a) =>
          skin.drawLog(a, 0, 0, length, LOG_H, look),
        );
      });
    }
  }
  function drawVehicle(
    x: number,
    lane: L.RoadLane,
    length: number,
    color: ColorName | null,
  ) {
    const y = rowCenter(lane.row) - VEHICLE_H / 2;
    skin.drawVehicle(art, x, y, length, VEHICLE_H, lane.dir, color);
  }
  function drawVehicles() {
    for (const lane of L.ROAD_LANES) {
      const color = lane.color.slice(2) as ColorName;
      const key = `vehicle:${lane.length}:${lane.dir}:${color}`;
      const y = rowCenter(lane.row) - VEHICLE_H / 2;
      for (const x of laneObjects(lane)) {
        const left = skin.id === "retro" ? Math.round(x) : x;
        sprites.stamp(art, key, left, y, lane.length, VEHICLE_H, (a) =>
          skin.drawVehicle(a, 0, 0, lane.length, VEHICLE_H, lane.dir, color),
        );
      }
    }
  }
  // Flecha parpadeante en el borde de entrada y, después, el vehículo de emergencia.
  function drawSiren() {
    if (!siren) return;
    const { lane, warning, x } = siren;
    if (warning === 0) {
      drawVehicle(x, lane, SIREN_LENGTH, null);
      return;
    }
    if (Math.floor(warning / SIREN_BLINK_STEP) % 2 === 0) return;
    const edge = lane.dir === 1 ? 4 : L.WORLD_W - 4;
    skin.drawWarning(art, edge, rowCenter(lane.row), lane.dir);
  }
  function drawPads() {
    // Con el nivel completado, parpadean.
    if (state === "cleared" && Math.floor(stateTime / 0.15) % 2 === 1) return;
    const y = rowCenter(L.ROW_PADS);
    L.PADS.forEach((x, i) => {
      const taken = pads[i];
      const half = PAD_BOX / 2;
      sprites.stamp(
        art,
        `pad:${taken}`,
        x - half,
        y - half,
        PAD_BOX,
        PAD_BOX,
        (a) => {
          skin.drawPad(a, half, half, taken);
          if (taken) skin.drawFrog(a, half, half, DOWN, 0.85, false);
        },
      );
    });
  }
  // Valor del bote, que sube sobre la rana tras un roce.
  function drawBonus() {
    if (popupTime === 0) return;
    const rise = (1 - popupTime / POPUP_TIME) * 14;
    skin.drawBonus(art, bonus, frog.x, frogY() - 20 - rise);
  }
  // Punto que late sobre su nenúfar.
  function drawFirefly() {
    if (!firefly) return;
    const radius = 7 + 3 * Math.sin(laneTime * Math.PI * 4);
    skin.drawFirefly(art, L.PADS[firefly.pad], rowCenter(L.ROW_PADS), radius);
  }
  function drawDeath() {
    const progress = 1 - Math.max(0, stateTime) / DEATH_TIME;
    skin.drawDeath(art, frog.x, deathY, progress, deathWater);
  }
  // Un rombo por carga, relleno si está disponible.
  function drawCharges() {
    const y = rowCenter(L.ROW_HUD);
    for (let i = 0; i < MAX_CHARGES; i++)
      skin.drawCharge(art, 30 + i * 30, y, i < charges);
  }
  function drawTimeBar() {
    const y = L.ROW_HUD * L.TILE + (L.TILE - BAR_H) / 2;
    const fraction = timeLeft / config().time;
    const low = timeLeft < TIME_WARNING;
    skin.drawTimeBar(art, BAR_X, y, BAR_W, BAR_H, fraction, low);
  }
  function drawLiveFrog() {
    if (state !== "play") return;
    const scale =
      frog.hop?.jump.dy === -2
        ? 1 + LEAP_SCALE * Math.sin(Math.PI * hopProgress())
        : 1;
    skin.drawFrog(art, frog.x, frogY(), frog.facing, scale, flashTime > 0);
  }
  // El fondo entero, con sus bordes luminosos, a la medida del canvas.
  function paintBackdrop(view: ReturnType<typeof viewport>) {
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    const target = backdrop.getContext("2d");
    if (!target) return;
    target.fillStyle = skin.background;
    target.fillRect(0, 0, backdrop.width, backdrop.height);
    target.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    target.beginPath();
    target.rect(0, 0, L.WORLD_W, L.WORLD_H);
    target.clip();
    skin.drawBackground({ ...art, ctx: target });
  }
  function draw() {
    drawnWidth = canvas.width;
    drawnHeight = canvas.height;
    if (!canvas.width || !canvas.height) return;
    const view = viewport();
    art.glow = view.scale;
    art.time = laneTime;
    const key = `${skin.id}:${canvas.width}x${canvas.height}`;
    if (key !== backdropKey) {
      backdropKey = key;
      sprites.clear();
      paintBackdrop(view);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backdrop, 0, 0);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Los objetos entran y salen fuera de la vista.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, L.WORLD_W, L.WORLD_H);
    ctx.clip();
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
  // En pausa solo se repinta si cambia el tamaño, que borra el canvas, o la skin.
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
    const resized =
      canvas.width !== drawnWidth || canvas.height !== drawnHeight;
    if (!paused || resized) draw();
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
      drawnWidth = 0;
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
    refreshTheme() {
      skin = readSkin();
      drawnWidth = 0;
    },
    destroy() {
      stopLoop();
      running = false;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
