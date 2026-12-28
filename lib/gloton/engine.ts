// Motor de GLOTÓN (spec 19). Nada toca `window` ni `document` hasta llamar a createGloton.
import { toggleMute } from "@/lib/caida/audio";
import { createSprites } from "@/lib/canvas-sprites";
import type { EngineCallbacks, GameEngine, GameStats } from "@/lib/engine";
import { playSound, unlockAudio } from "@/lib/gloton/audio";
import * as C from "@/lib/gloton/config";
import * as M from "@/lib/gloton/mazes";
import { createPack, type Specter } from "@/lib/gloton/specters";
import { resolveSkin, type Art, type ColorName } from "@/lib/gloton/skins";
import { SPECTER_SIZE } from "@/lib/gloton/sprites";
// Variable CSS de cada color y su respaldo si falta.
const COLOR_VARS = {
  blue: ["--blue", "#3d6bff"],
  cyan: ["--cyan", "#00f5ff"],
  magenta: ["--magenta", "#ff006e"],
  violet: ["--violet", "#b14dff"],
  green: ["--green", "#00ff88"],
  yellow: ["--yellow", "#f5ff00"],
  red: ["--red", "#ff3b3b"],
  orange: ["--orange", "#ff8a00"],
  ink: ["--ink", "#e6e9ff"],
  inkDim: ["--ink-dim", "#8a8fb5"],
} as const satisfies Record<ColorName, readonly [string, string]>;
const DIR_KEYS: Record<string, M.Dir> = {
  ArrowUp: M.UP,
  KeyW: M.UP,
  ArrowLeft: M.LEFT,
  KeyA: M.LEFT,
  ArrowDown: M.DOWN,
  KeyS: M.DOWN,
  ArrowRight: M.RIGHT,
  KeyD: M.RIGHT,
};
const SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowLeft",
  "ArrowDown",
  "ArrowRight",
  "Space",
]);
const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, textarea, select"));
const MAZE_W = C.COLS * C.TILE;
const MAZE_H = C.ROWS * C.TILE;
const HALF = C.TILE / 2;
const CHEW_TIME = 0.18; // s que mueve la mandíbula tras cada bocado
const PILL_BEAT = 0.6; // s
const CLEAR_BLINK = 0.25; // s
const SPRITE_MARGIN = 16; // sitio para el brillo alrededor de cada copia
interface Burst {
  age: number; // s
  sparks: number;
}
// wait: espera la primera dirección. dying: perdiendo una vida. clear: laberinto limpio.
type State = "wait" | "play" | "dying" | "clear" | "over";
const { centerX, centerY } = M;
export function createGloton(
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
  const sprites = createSprites();
  // El skin activo viene del `data-skin` de la pantalla que contiene el canvas.
  const readSkin = () =>
    resolveSkin(canvas.closest<HTMLElement>("[data-skin]")?.dataset.skin);
  let skin = readSkin();
  let state: State = "over";
  let stateTime = 0; // s que le quedan al estado
  let score = 0;
  let lives = C.START_LIVES;
  let level = 1;
  let won = false;
  let belly = 0;
  let maze = M.MAZES[0];
  // Bocados (".") y píldoras ("o") que quedan, por índice de casilla.
  const food = new Map<number, "." | "o">();
  let pellets = 0; // bocados que quedan; las píldoras no cuentan
  let totalPellets = 0; // los que tenía el laberinto
  let treat: {
    col: number;
    row: number;
    kind: C.TreatKind;
    left: number;
  } | null = null;
  let treatCount = 0; // aparecidas en la partida, para el ciclo de tipos
  let chili = 0; // s de guindilla que quedan
  const creature: M.Mover = { col: C.DEN[0], row: C.DEN[1], dir: M.LEFT, t: 0 };
  const pack = createPack();
  // Compuertas: grupo que toca cerrar y casillas que ya están cerradas.
  let gateGroup = 0;
  let gateTimer = 0; // s hasta el siguiente cambio; 0 en niveles sin compuertas
  const closed = new Set<number>();
  // Para la criatura y los espectros, una compuerta cerrada es pared.
  const open: M.IsOpen = (col, row) =>
    M.isOpen(maze, col, row) && !closed.has(M.cellIndex(col, row));
  const view = () => ({ open, creature, belly });
  let moving = false;
  let wanted: M.Dir | null = null; // dirección pendiente de aplicar
  let inDen = true;
  let chew = 0; // s
  let burpWait = 0; // s hasta poder volver a eructar
  // Anillo del eructo, donde se lanzó.
  let ring: { x: number; y: number; age: number } | null = null;
  let bursts: Burst[] = [];
  let clock = 0; // s, para los latidos y parpadeos
  let running = false; // hay una partida empezada
  let paused = false;
  let frame: number | null = null;
  let lastTime: number | null = null;
  let sentStats: GameStats | null = null;
  // Tamaño del canvas en el último dibujo; 0 obliga a repintar.
  let drawnWidth = 0;
  let drawnHeight = 0;
  // ── Partida ─────────────────────────────────────────────────────────────────
  function addScore(points: number) {
    score = Math.min(C.MAX_SCORE, Math.round(score + points));
  }
  function resetCreature() {
    creature.col = C.DEN[0];
    creature.row = C.DEN[1];
    creature.dir = M.LEFT;
    creature.t = 0;
    moving = false;
    wanted = null;
    inDen = true;
    chew = 0;
    burpWait = 0;
    ring = null;
    treat = null;
    chili = 0;
  }
  // Criatura a la madriguera y espectros a sus grietas.
  function resetActors() {
    resetCreature();
    pack.reset(C.LEVELS[level - 1]);
    resetGates();
  }
  // Cada nivel y cada renacimiento empiezan con el grupo A cerrado.
  function resetGates() {
    gateGroup = 0;
    gateTimer = C.LEVELS[level - 1].gates;
    closed.clear();
    closeGates();
  }
  // La casilla que ocupa y, desde que empieza a entrar, la siguiente.
  function occupies(m: M.Mover, index: number) {
    return (
      M.cellIndex(m.col, m.row) === index ||
      (m.t > 0 && M.cellIndex(m.col + m.dir.x, m.row + m.dir.y) === index)
    );
  }
  // Una compuerta no se cierra sobre una casilla ocupada: espera a que quede libre.
  function closeGates() {
    if (!C.LEVELS[level - 1].gates) return;
    for (const cell of maze.gates[gateGroup]) {
      const index = M.cellIndex(...cell);
      if (closed.has(index) || occupies(creature, index)) continue;
      if (pack.list.some((s) => s.mode === "out" && occupies(s, index)))
        continue;
      closed.add(index);
    }
  }
  function tickGates(dt: number) {
    const interval = C.LEVELS[level - 1].gates;
    if (!interval) return;
    gateTimer -= dt;
    if (gateTimer > 0) return;
    gateTimer += interval;
    gateGroup = 1 - gateGroup;
    closed.clear();
    playSound("compuerta");
    closeGates();
  }
  function loadLevel(n: number) {
    level = n;
    maze = M.MAZES[C.LEVELS[n - 1].maze];
    food.clear();
    pellets = 0;
    maze.rows.forEach((cells, row) => {
      [...cells].forEach((ch, col) => {
        if (ch !== "." && ch !== "o") return;
        food.set(row * C.COLS + col, ch);
        if (ch === ".") pellets++;
      });
    });
    totalPellets = pellets;
    bursts = [];
    resetActors();
    state = "wait";
  }
  function initGame() {
    score = 0;
    lives = C.START_LIVES;
    belly = 0;
    won = false;
    treatCount = 0;
    clock = 0;
    loadLevel(1);
  }
  // La barriga se convierte en puntos y queda vacía.
  function digest() {
    if (belly === 0) return;
    const tier = C.bellyTier(belly);
    addScore(C.DIGEST_POINTS * belly * tier.multiplier);
    bursts.push({ age: 0, sparks: tier.sparks });
    playSound("digestion");
    belly = 0;
  }
  function clearLevel() {
    digest();
    treat = null;
    chili = 0;
    addScore(C.LEVEL_POINTS * level);
    if (level === C.EXTRA_LIFE_LEVEL) lives++;
    if (level === C.MAX_LEVEL) {
      won = true;
      addScore(C.LIFE_POINTS * lives);
    }
    playSound(won ? "victoria" : "nivel");
    state = "clear";
    stateTime = C.LEVEL_TIME;
  }
  // ── Golosinas ───────────────────────────────────────────────────────────────
  // En una casilla limpia, lejos de la criatura, sin grietas ni compuertas.
  function spawnTreat() {
    const far = M.distances(open, ...M.tileOf(creature));
    const reserved = new Set(
      maze.gates.flat().map((cell) => M.cellIndex(...cell)),
    );
    const cells: { col: number; row: number; distance: number }[] = [];
    maze.rows.forEach((line, row) => {
      [...line].forEach((ch, col) => {
        const index = M.cellIndex(col, row);
        if (ch === "G" || food.has(index) || reserved.has(index)) return;
        const distance = far[index];
        if (distance >= 0) cells.push({ col, row, distance });
      });
    });
    if (!cells.length) return;
    const distant = cells.filter((c) => c.distance >= C.TREAT_MIN_DIST);
    const { col, row } = distant.length
      ? distant[Math.floor(Math.random() * distant.length)]
      : cells.reduce((a, b) => (b.distance > a.distance ? b : a));
    const { kind } = C.TREATS[treatCount++ % C.TREATS.length];
    treat = { col, row, kind, left: C.TREAT_TIME };
  }
  function eatTreat(kind: C.TreatKind) {
    treat = null;
    chew = CHEW_TIME;
    addScore(C.TREATS.find((t) => t.kind === kind)?.points ?? 0);
    playSound("golosina");
    if (kind === "queso") belly = Math.min(C.BELLY_MAX, belly + C.CHEESE_BELLY);
    else if (kind === "guindilla") chili = C.CHILI_TIME;
    else digest();
  }
  // Lo que pasa al entrar el centro de la criatura en una casilla.
  function enterCell(col: number, row: number) {
    const den = col === C.DEN[0] && row === C.DEN[1];
    if (den && !inDen) digest();
    inDen = den;
    if (treat && treat.col === col && treat.row === row) eatTreat(treat.kind);
    const index = row * C.COLS + col;
    const item = food.get(index);
    if (!item) return;
    food.delete(index);
    chew = CHEW_TIME;
    if (item === "o") {
      addScore(C.PILL_POINTS);
      pack.frighten();
      playSound("pildora");
      return;
    }
    addScore(C.PELLET_POINTS);
    playSound("bocado");
    belly = Math.min(C.BELLY_MAX, belly + C.BELLY_PER_PELLET);
    pellets--;
    if (pellets === 0) clearLevel();
    else if (C.TREAT_AT.some((n) => n === totalPellets - pellets)) spawnTreat();
  }
  // ── Movimiento ──────────────────────────────────────────────────────────────
  const canGo = (col: number, row: number, dir: M.Dir) =>
    open(col + dir.x, row + dir.y);
  // Avanza `distance` px como mucho (nunca más de una casilla por llamada).
  function moveCreature(distance: number) {
    if (wanted && creature.t > 0 && M.isReverse(wanted, creature.dir)) {
      M.reverse(creature);
      wanted = null;
    }
    let left = distance;
    while (left > 0 && state === "play") {
      if (creature.t === 0) {
        if (wanted && canGo(creature.col, creature.row, wanted)) {
          creature.dir = wanted;
          wanted = null;
        }
        moving = canGo(creature.col, creature.row, creature.dir);
        if (!moving) return;
      }
      const before = creature.t;
      const advance = Math.min(left, C.TILE - creature.t);
      creature.t += advance;
      left -= advance;
      const crossed = before < HALF && creature.t >= HALF;
      if (creature.t >= C.TILE) {
        creature.col += creature.dir.x;
        creature.row += creature.dir.y;
        creature.t = 0;
      }
      if (crossed) {
        const next = creature.t === 0 ? 0 : 1;
        enterCell(
          creature.col + creature.dir.x * next,
          creature.row + creature.dir.y * next,
        );
      }
    }
  }
  function creatureSpeed() {
    const boost = chili > 0 ? C.CHILI_SPEED_FACTOR : 1;
    return C.bellyTier(belly).speed * boost;
  }
  // ── Eructo ──────────────────────────────────────────────────────────────────
  // Gasta barriga, haya o no alguien cerca.
  function burp() {
    if (state !== "play" || burpWait > 0 || belly < C.BURP_COST) return;
    belly -= C.BURP_COST;
    burpWait = C.BURP_COOLDOWN;
    ring = { x: centerX(creature), y: centerY(creature), age: 0 };
    pack.stun(view());
    playSound("eructo");
  }
  // ── Colisiones ──────────────────────────────────────────────────────────────
  function loseLife() {
    lives--;
    playSound("muerte");
    belly = 0;
    bursts = [];
    state = "dying";
    stateTime = C.DEATH_TIME;
  }
  // Primero los espantados: se devoran aunque a la vez toque uno normal.
  function collide() {
    const hits = pack.touching(creature);
    for (const s of hits) {
      if (!s.frightened) continue;
      addScore(pack.devour(s));
      belly = Math.min(C.BELLY_MAX, belly + C.BELLY_PER_SPECTER);
      chew = CHEW_TIME;
      playSound("devorar");
    }
    // Los aturdidos se atraviesan sin daño.
    if (hits.some((s) => s.mode === "out" && s.stun === 0)) loseLife();
  }
  // ── Update ──────────────────────────────────────────────────────────────────
  function update(dt: number) {
    if (state === "over") return;
    clock += dt;
    chew = Math.max(0, chew - dt);
    for (const b of bursts) b.age += dt;
    if (ring && (ring.age += dt) >= C.BURP_FX_TIME) ring = null;
    bursts = bursts.filter((b) => b.age < C.DIGEST_FX_TIME);
    if (state === "clear") {
      stateTime -= dt;
      if (stateTime > 0) return;
      if (won) state = "over";
      else loadLevel(level + 1);
      return;
    }
    if (state === "dying") {
      stateTime -= dt;
      if (stateTime > 0) return;
      if (lives <= 0) state = "over";
      else {
        resetActors();
        state = "wait";
      }
      return;
    }
    if (state !== "play") return;
    burpWait = Math.max(0, burpWait - dt);
    chili = Math.max(0, chili - dt);
    if (treat && (treat.left -= dt) <= 0) treat = null;
    tickGates(dt);
    if (pack.tick(dt, view())) playSound("carga");
    // En pasos cortos, para no atravesar nada.
    const fastest = Math.max(creatureSpeed(), pack.maxSpeed);
    const steps = Math.max(1, Math.ceil((fastest * dt) / C.MAX_STEP));
    for (let i = 0; i < steps; i++) {
      moveCreature((creatureSpeed() * dt) / steps);
      if (state !== "play") return;
      pack.move(dt / steps, view());
      collide();
      if (state !== "play") return;
      closeGates();
    }
  }
  // ── Draw ────────────────────────────────────────────────────────────────────
  // Ajuste del mundo de 800×600 al tamaño real del canvas, centrado.
  function viewport() {
    const scale = Math.min(canvas.width / C.WORLD_W, canvas.height / C.WORLD_H);
    return {
      scale,
      x: (canvas.width - C.WORLD_W * scale) / 2,
      y: (canvas.height - C.WORLD_H * scale) / 2,
    };
  }
  // Lo que necesita un skin para dibujar en `target`.
  const art = (
    target: CanvasRenderingContext2D = ctx,
    scale = ctx.getTransform().a,
  ): Art => ({ ctx: target, colors, scale, clock });
  // Copia de lo que no cambia, pintada una vez; la clave lleva el skin.
  function stamp(
    key: string,
    x: number,
    y: number,
    width: number,
    height: number,
    paint: (a: Art) => void,
  ) {
    sprites.stamp(
      ctx,
      `${skin.id}-${key}`,
      x,
      y,
      width,
      height,
      SPRITE_MARGIN,
      (target, scale) => paint(art(target, scale)),
    );
  }
  function drawMaze() {
    const blink =
      state === "clear" && Math.floor(stateTime / CLEAR_BLINK) % 2 === 1;
    stamp(`maze-${maze.name}-${blink}`, 0, 0, MAZE_W, MAZE_H, (a) =>
      skin.paintMaze(a, maze, blink),
    );
  }
  function drawDen() {
    const x = C.DEN[0] * C.TILE + HALF;
    const y = C.DEN[1] * C.TILE + HALF;
    skin.drawDen(art(), x, y, C.BELLY_TIERS.indexOf(C.bellyTier(belly)));
  }
  // Tres barrotes si está cerrada; dos marcas tenues en los extremos si está abierta.
  function drawGates() {
    if (!C.LEVELS[level - 1].gates) return;
    const blink = Math.floor(clock * 8) % 2 === 0;
    maze.gates.forEach((group, g) => {
      // Parpadean las que van a cerrarse y las que esperan a quedar libres.
      const warning = g === gateGroup || gateTimer <= C.GATE_WARNING_TIME;
      for (const [col, row] of group) {
        // Los barrotes cruzan el pasillo.
        const horizontal =
          M.isOpen(maze, col - 1, row) && M.isOpen(maze, col + 1, row);
        skin.drawGate(
          art(),
          col * C.TILE,
          row * C.TILE,
          horizontal,
          closed.has(M.cellIndex(col, row)),
          warning && blink,
        );
      }
    });
  }
  function drawFood() {
    const a = art();
    skin.drawPellets(a, food);
    const beat = (clock % PILL_BEAT) / PILL_BEAT < 0.5 ? 1 : 0.8;
    for (const [index, item] of food) {
      if (item !== "o") continue;
      const x = (index % C.COLS) * C.TILE + HALF;
      const y = Math.floor(index / C.COLS) * C.TILE + HALF;
      skin.drawPill(a, x, y, beat);
    }
  }
  function drawCreature() {
    // Al perder la vida se encoge girando.
    const life = state === "dying" ? Math.max(0, stateTime / C.DEATH_TIME) : 1;
    if (life === 0) return;
    const r = C.bellyTier(belly).radius;
    const x = centerX(creature);
    const y = centerY(creature);
    const size = r * 3;
    const open =
      chew > 0 ? Math.abs(Math.sin((chew / CHEW_TIME) * Math.PI * 2)) * 4 : 0;
    const before = ctx.getTransform();
    if (life < 1) {
      ctx.translate(x, y);
      ctx.rotate((1 - life) * Math.PI * 4);
      ctx.scale(life, life);
      ctx.translate(-x, -y);
      // Sin copias: cambian de escala en cada fotograma.
      paintHalfAt(x, y, r);
      ctx.setTransform(before);
      return;
    }
    for (const jaw of [false, true]) {
      stamp(
        `${jaw ? "jaw" : "head"}-${r}`,
        x - size / 2,
        y - size / 2 + (jaw ? open : 0),
        size,
        size,
        (a) => skin.paintHalf(a, size / 2, r, jaw),
      );
    }
    // Los ojos miran hacia donde avanza.
    skin.drawEyes(art(), x, y, r, creature.dir);
  }
  function paintHalfAt(x: number, y: number, r: number) {
    ctx.save();
    ctx.translate(x - r, y - r);
    const a = art();
    skin.paintHalf(a, r, r, false);
    skin.paintHalf(a, r, r, true);
    ctx.restore();
  }
  function drawTreat() {
    if (!treat || state === "clear") return;
    // Parpadea al final.
    if (treat.left < C.TREAT_BLINK_TIME && Math.floor(clock * 6) % 2 === 1)
      return;
    const { col, row, kind } = treat;
    stamp(`treat-${kind}`, col * C.TILE, row * C.TILE, C.TILE, C.TILE, (a) =>
      skin.paintTreat(a, kind, HALF),
    );
  }
  // Anillo que crece hasta el alcance del eructo.
  function drawRing() {
    if (!ring) return;
    skin.drawRing(art(), ring.x, ring.y, ring.age / C.BURP_FX_TIME);
  }
  function drawSpecter(s: Specter) {
    const half = SPECTER_SIZE / 2;
    // El espanto parpadea al final.
    const fading =
      pack.fright < C.FRIGHT_BLINK_TIME && Math.floor(clock * 6) % 2 === 1;
    // El SABUESO apunta el hocico hacia donde va.
    const flip = s.kind === "sabueso" && s.dir.x < 0;
    const key = s.frightened
      ? `scared-${s.kind}-${fading}-${flip}`
      : `specter-${s.kind}-${flip}`;
    stamp(
      key,
      centerX(s) - half,
      centerY(s) - half,
      SPECTER_SIZE,
      SPECTER_SIZE,
      (a) => {
        if (flip) {
          a.ctx.translate(SPECTER_SIZE, 0);
          a.ctx.scale(-1, 1);
        }
        if (s.frightened) skin.paintScared(a, s.kind, fading);
        else skin.paintSpecter(a, s.kind);
      },
    );
  }
  function drawSpecters() {
    if (state === "clear") return;
    for (const s of pack.list) {
      if (s.mode === "out") {
        // Aturdido: atenuado y con estrellas.
        if (s.stun > 0) ctx.globalAlpha = 0.4;
        drawSpecter(s);
        ctx.globalAlpha = 1;
        if (s.stun > 0) skin.drawStars(art(), centerX(s), centerY(s));
      }
      // La grieta parpadea durante el último segundo antes de reaparecer.
      else if (
        s.mode === "eaten" &&
        s.respawn <= C.SPECTER_RESPAWN_BLINK_TIME &&
        Math.floor(clock * 8) % 2 === 0
      ) {
        skin.drawRespawn(
          art(),
          s.crack[0] * C.TILE,
          s.crack[1] * C.TILE,
          s.kind,
        );
      }
    }
  }
  // Chispas de la digestión, que se alejan de la madriguera o de donde esté.
  function drawBursts() {
    for (const b of bursts) {
      const reach = 16 + (b.age / C.DIGEST_FX_TIME) * 30;
      skin.drawBurst(
        art(),
        centerX(creature),
        centerY(creature),
        b.sparks,
        reach,
      );
    }
  }
  function draw() {
    drawnWidth = canvas.width;
    drawnHeight = canvas.height;
    const view = viewport();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(
      view.scale,
      0,
      0,
      view.scale,
      view.x,
      view.y + C.MAZE_TOP * view.scale,
    );
    drawMaze();
    drawDen();
    drawFood();
    drawGates();
    drawTreat();
    drawSpecters();
    drawCreature();
    drawRing();
    drawBursts();
  }
  // ── Entrada ─────────────────────────────────────────────────────────────────
  // Solo se capturan teclas con la partida en marcha, para no afectar al resto de la app.
  function captures(e: KeyboardEvent) {
    return (
      running &&
      !paused &&
      state !== "over" &&
      (e.code in DIR_KEYS || SCROLL_KEYS.has(e.code) || e.code === "KeyM") &&
      !(e.ctrlKey || e.metaKey || e.altKey) &&
      !isTextField(e.target)
    );
  }
  function onKeyDown(e: KeyboardEvent) {
    if (!captures(e)) return;
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (e.code === "KeyM" && !e.repeat) toggleMute();
    // El Espacio que cierra la pantalla de inicio llega aquí solo como repetición.
    if (e.code === "Space" && !e.repeat) burp();
    const dir = DIR_KEYS[e.code];
    if (!dir || e.repeat) return;
    if (state === "wait") {
      // Solo arranca una dirección abierta.
      if (!canGo(creature.col, creature.row, dir)) return;
      state = "play";
    }
    wanted = dir;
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
  // En pausa solo se repinta si cambia el tamaño del canvas, que lo borra.
  function loop(ts: number) {
    frame = requestAnimationFrame(loop);
    const dt =
      lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, C.MAX_DT);
    lastTime = ts;
    const wasOver = state === "over";
    if (!paused) update(dt);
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
      wanted = null;
    },
    resume() {
      paused = false;
      wanted = null;
    },
    refreshTheme() {
      skin = readSkin();
      sprites.clear();
      drawnWidth = 0;
    },
    destroy() {
      stopLoop();
      running = false;
      sprites.clear();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
