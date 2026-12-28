// Motor de INVASORES (SPEC 15). Nada toca `window` ni `document` hasta llamar a createInvasores.
import { toggleMute } from "@/lib/caida/audio";
import type { EngineCallbacks, GameEngine, GameStats } from "@/lib/engine";
import { playSound, unlockAudio } from "@/lib/invasores/audio";
import { INVADER_SPRITES, type InvaderKind } from "@/lib/invasores/sprites";
import * as C from "@/lib/invasores/waves";
// Variable CSS de cada color y su respaldo si falta.
const COLOR_VARS = {
  cyan: ["--cyan", "#00f5ff"],
  magenta: ["--magenta", "#ff006e"],
  violet: ["--violet", "#b14dff"],
  green: ["--green", "#00ff88"],
  yellow: ["--yellow", "#f5ff00"],
  red: ["--red", "#ff3b3b"],
  orange: ["--orange", "#ff8a00"],
  ink: ["--ink", "#e6e9ff"],
} as const;
type ColorName = keyof typeof COLOR_VARS;
const ROW_KINDS: InvaderKind[] = [
  "calamar",
  "cangrejo",
  "cangrejo",
  "pulpo",
  "pulpo",
];
const KIND_COLORS: Record<InvaderKind, ColorName> = {
  calamar: "magenta",
  cangrejo: "cyan",
  pulpo: "violet",
};
const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "KeyA",
  "KeyD",
  "Space",
  "KeyM",
]);
const SCROLL_KEYS = new Set(["ArrowLeft", "ArrowRight", "Space"]);
const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, textarea, select"));
// Explosión del cañón: dos formas de 9 cuadrados de 4 × 4, relativas a su centro superior.
const CANNON_EXPLOSION: readonly (readonly [number, number])[][] = [
  [
    [-22, 12],
    [-14, 4],
    [-6, 14],
    [-2, 0],
    [2, 9],
    [8, 16],
    [12, 3],
    [18, 12],
    [-12, 17],
  ],
  [
    [-18, 2],
    [-24, 16],
    [-9, 9],
    [-1, 16],
    [4, -3],
    [7, 8],
    [20, 3],
    [16, 17],
    [-4, 5],
  ],
];
const between = ([min, max]: number[]) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
// Generador con semilla fija (mulberry32), para que las estrellas no cambien entre partidas.
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function createStars() {
  const random = seeded(15);
  return Array.from({ length: C.STAR_COUNT }, () => ({
    x: Math.floor(random() * C.WORLD_W),
    y: Math.floor(random() * C.GROUND_Y),
    size: random() < 0.5 ? 1 : 2,
    alpha: C.STAR_ALPHA_MIN + random() * (C.STAR_ALPHA_MAX - C.STAR_ALPHA_MIN),
  }));
}
interface Invader {
  col: number;
  row: number;
  alive: boolean;
  armored: boolean; // vale el doble
  shielded: boolean; // aún le falta un impacto de más
}
interface Shot {
  x: number; // borde izquierdo
  y: number; // borde superior
  firstAtUfo: boolean; // primer disparo desde que apareció el UFO
}
interface Bomb {
  x: number; // borde izquierdo
  y: number; // borde superior
  vx: number; // px/s
  vy: number;
}
interface Boss {
  config: C.BossWave;
  x: number; // centro
  direction: 1 | -1;
  hp: number;
  fanTimer: number; // ms hasta el siguiente abanico
  beatTimer: number; // ms hasta el siguiente latido
  hitTime: number; // ms que le quedan en blanco
  boomAge: number | null; // ms; null mientras está entero
}
interface Bunker {
  x: number; // borde izquierdo
  cells: boolean[][]; // [fila][columna], true si sigue en pie
}
interface Ufo {
  x: number; // borde izquierdo
  direction: 1 | -1;
}
type PowerUp = (typeof C.CAPSULE_CYCLE)[number];
const POWER_UP_COLORS: Record<PowerUp, ColorName> = {
  rafaga: "cyan",
  escudo: "yellow",
  reparacion: "green",
};
interface Capsule {
  x: number; // borde izquierdo
  y: number; // borde superior
  kind: PowerUp;
}
interface Flash {
  x: number; // centro
  y: number;
  color: ColorName;
  age: number; // ms
  duration: number; // ms
}
// wait: nada avanza salvo el cañón. hit: el cañón explota. boom: el jefe explota.
// between: entre oleadas. final: pantalla congelada. over: terminada.
type State = "wait" | "play" | "hit" | "boom" | "between" | "final" | "over";
function createBunkers(): Bunker[] {
  const { fromRow, fromCol, toCol } = C.BUNKER_NOTCH;
  const exists = (row: number, col: number) =>
    !(row >= fromRow && col >= fromCol && col <= toCol) &&
    !C.BUNKER_CORNERS.some(([r, c]) => r === row && c === col);
  return C.BUNKER_XS.map((x) => ({
    x,
    cells: Array.from({ length: C.BUNKER_ROWS }, (_, row) =>
      Array.from({ length: C.BUNKER_COLS }, (_, col) => exists(row, col)),
    ),
  }));
}
// Recorre las celdas en pie que se solapan con un rectángulo, de arriba abajo.
function cellsUnder(
  bunker: Bunker,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const found: { row: number; col: number }[] = [];
  const firstRow = Math.max(0, Math.floor((y - C.BUNKER_Y) / C.BUNKER_CELL));
  const lastRow = Math.min(
    C.BUNKER_ROWS,
    Math.ceil((y + h - C.BUNKER_Y) / C.BUNKER_CELL),
  );
  const firstCol = Math.max(0, Math.floor((x - bunker.x) / C.BUNKER_CELL));
  const lastCol = Math.min(
    C.BUNKER_COLS,
    Math.ceil((x + w - bunker.x) / C.BUNKER_CELL),
  );
  for (let row = firstRow; row < lastRow; row++) {
    for (let col = firstCol; col < lastCol; col++) {
      if (bunker.cells[row][col]) found.push({ row, col });
    }
  }
  return found;
}
export function createInvasores(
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
  const stars = createStars();
  let state: State = "over";
  let stateTime = 0; // ms que le quedan al estado
  let score = 0;
  let lives = C.START_LIVES;
  let wave = C.START_WAVE;
  let won = false;
  let cannonX = C.WORLD_W / 2; // centro
  let shots: Shot[] = [];
  let bombs: Bomb[] = [];
  let bunkers: Bunker[] = [];
  let bombTimer = 0; // ms hasta la siguiente bomba
  let invulnerable = 0; // ms que le quedan
  let explosionAge: number | null = null; // ms; null si el cañón está entero
  let flashes: Flash[] = [];
  let ufo: Ufo | null = null;
  let ufoTimer = 0; // ms hasta la siguiente aparición
  let ufoCount = 0; // apariciones en la oleada
  let ufoSide: 1 | -1 = 1; // 1: sale por la izquierda
  let ufoBeep = 0; // ms hasta el siguiente pitido del UFO
  let capsules: Capsule[] = [];
  let capsuleCount = 0; // soltadas en la partida, para el ciclo de tipos
  let burst = 0; // ms de Ráfaga que quedan
  let cooldown = 0; // ms hasta poder disparar otra vez con Ráfaga
  let shield = false;
  let ufoShots = 0; // disparos hechos con el UFO en pantalla
  let boss: Boss | null = null;
  let invaders: Invader[] = [];
  let ox = C.FORMATION_X;
  let oy = 0;
  let direction = 1;
  let animation = 0; // fotograma del sprite
  let marchTime = 0; // ms acumulados desde el último paso
  let running = false; // hay una partida empezada
  let paused = false;
  let frame: number | null = null;
  let lastTime: number | null = null;
  let sentStats: GameStats | null = null;
  // Tamaño del canvas en el último dibujo; 0 obliga a repintar.
  let drawnWidth = 0;
  let drawnHeight = 0;
  // ── Partida ─────────────────────────────────────────────────────────────────
  function setState(next: State, time = 0) {
    state = next;
    stateTime = time;
  }
  function addScore(points: number) {
    score = Math.min(C.MAX_SCORE, Math.round(score + points));
  }
  // Solo se usa en las oleadas de formación.
  const formationWave = () => C.WAVES[wave - 1] as C.FormationWave;
  const nextBombTime = () =>
    formationWave().bombInterval *
    (C.BOMB_JITTER_MIN + C.BOMB_JITTER_RANGE * Math.random());
  function loadWave(n: number) {
    wave = n;
    const config = C.WAVES[n - 1];
    invaders = [];
    boss = null;
    if (config.kind === "formacion") {
      for (let row = 0; row < C.ROWS; row++) {
        const armored = row === 0 && config.blindados;
        for (let col = 0; col < C.COLS; col++) {
          invaders.push({ col, row, alive: true, armored, shielded: armored });
        }
      }
      ox = C.FORMATION_X;
      oy = config.oy;
      direction = 1;
      animation = 0;
      marchTime = 0;
      bombTimer = nextBombTime();
    } else {
      // No se ve ni recibe impactos hasta que acaba la espera.
      boss = {
        config,
        x: C.WORLD_W / 2,
        direction: 1,
        hp: config.hp,
        fanTimer: config.fanInterval,
        beatTimer: C.BOSS_BEAT_TIME,
        hitTime: 0,
        boomAge: null,
      };
    }
    shots = [];
    bombs = [];
    bunkers = createBunkers();
    ufo = null;
    capsules = [];
    ufoCount = 0;
    ufoTimer = between(C.UFO_FIRST_DELAY);
    setState("wait", C.WAIT_TIME);
  }
  function initGame() {
    score = 0;
    lives = C.START_LIVES;
    won = false;
    cannonX = C.WORLD_W / 2;
    flashes = [];
    invulnerable = 0;
    explosionAge = null;
    ufoSide = 1;
    capsuleCount = 0;
    burst = 0;
    cooldown = 0;
    shield = false;
    loadWave(C.START_WAVE);
  }
  // Bonus de oleada y, si era la última, victoria.
  function rewardWave() {
    const cells = bunkers.reduce(
      (sum, b) => sum + b.cells.flat().filter(Boolean).length,
      0,
    );
    addScore(C.WAVE_BONUS * wave + cells);
    shots = [];
    bombs = [];
    ufo = null;
    capsules = [];
    if (wave < C.WAVES.length) {
      playSound("oleada");
    } else {
      playSound("victoria");
      won = true;
      addScore(C.LIFE_BONUS * lives);
    }
  }
  function leaveWave() {
    boss = null;
    if (won) setState("final", C.FINAL_TIME);
    else setState("between", C.BETWEEN_TIME);
  }
  function clearWave() {
    rewardWave();
    leaveWave();
  }
  // La vida extra va antes que el bonus de vidas de la victoria.
  function defeatBoss(target: Boss) {
    target.boomAge = 0;
    playSound("jefeMuere");
    addScore(target.config.points);
    lives = Math.min(C.MAX_LIVES, lives + 1);
    rewardWave();
    setState("boom", C.BOSS_BOOM_TIME);
  }
  function defeat() {
    playSound("derrota");
    setState("final", C.FINAL_TIME);
  }
  function loseLife() {
    lives--;
    explosionAge = 0;
    playSound("impacto");
    if (lives > 0) {
      shots = [];
      bombs = [];
      setState("hit", C.IMPACT_TIME);
    } else {
      defeat();
    }
  }
  function respawn() {
    explosionAge = null;
    cannonX = C.WORLD_W / 2;
    invulnerable = C.INVULNERABLE_TIME;
    firePressed = false;
    setState("play");
  }
  // ── Entidades ───────────────────────────────────────────────────────────────
  const invaderX = (i: Invader) => ox + i.col * C.CELL_W + C.INVADER_DX;
  const invaderY = (i: Invader) => oy + i.row * C.CELL_H + C.INVADER_DY;
  function moveCannon(dt: number) {
    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    const move = Number(right) - Number(left);
    cannonX = clamp(
      cannonX + (move * C.CANNON_SPEED * dt) / 1000,
      C.CANNON_MIN_X,
      C.CANNON_MAX_X,
    );
  }
  function fire() {
    const wants = firePressed || fireHeld;
    firePressed = false;
    const maxShots = burst > 0 ? C.BURST_SHOTS : C.MAX_SHOTS;
    if (
      !wants ||
      state === "between" ||
      shots.length >= maxShots ||
      (burst > 0 && cooldown > 0)
    )
      return;
    cooldown = C.BURST_COOLDOWN;
    const onScreen = ufo !== null && ufo.x + C.UFO_W > 0 && ufo.x < C.WORLD_W;
    const firstAtUfo = onScreen && ufoShots === 0;
    if (onScreen) ufoShots++;
    playSound("disparo");
    shots.push({ x: cannonX - C.SHOT_W / 2, y: C.SHOT_Y, firstAtUfo });
  }
  // Devuelve true si el proyectil ha impactado.
  function hitInvader(shot: Shot) {
    const target = invaders.find((i) => {
      const x = invaderX(i);
      const y = invaderY(i);
      return (
        i.alive &&
        shot.x < x + C.INVADER_W &&
        shot.x + C.SHOT_W > x &&
        shot.y < y + C.INVADER_H &&
        shot.y + C.SHOT_H > y
      );
    });
    if (!target) return false;
    if (target.shielded) {
      target.shielded = false;
      playSound("blindaje");
      return true;
    }
    target.alive = false;
    playSound("invasor");
    flashes.push({
      x: invaderX(target) + C.INVADER_W / 2,
      y: invaderY(target) + C.INVADER_H / 2,
      color: KIND_COLORS[ROW_KINDS[target.row]],
      age: 0,
      duration: C.FLASH_TIME,
    });
    addScore(
      (target.armored ? C.ARMORED_POINTS : C.ROW_POINTS[target.row]) * wave,
    );
    return true;
  }
  const overlaps = (shot: Shot, x: number, y: number, w: number, h: number) =>
    shot.x < x + w &&
    shot.x + C.SHOT_W > x &&
    shot.y < y + h &&
    shot.y + C.SHOT_H > y;
  const hullY = C.BOSS_Y + C.BOSS_BRIDGE_H;
  function hitBoss(shot: Shot) {
    if (!boss || state === "wait" || boss.hp <= 0) return false;
    const bridge = overlaps(
      shot,
      boss.x - C.BOSS_BRIDGE_W / 2,
      C.BOSS_Y,
      C.BOSS_BRIDGE_W,
      C.BOSS_BRIDGE_H,
    );
    const hull = overlaps(
      shot,
      boss.x - C.BOSS_W / 2,
      hullY,
      C.BOSS_W,
      C.BOSS_HULL_H,
    );
    if (!bridge && !hull) return false;
    boss.hp--;
    boss.hitTime = C.BOSS_HIT_TIME;
    if (boss.config.capsuleAt.includes(boss.hp))
      dropCapsule(boss.x, hullY + C.BOSS_HULL_H);
    if (boss.hp === 0) defeatBoss(boss);
    else playSound("jefeGolpe");
    return true;
  }
  function fireFan(target: Boss) {
    playSound("jefeAbanico");
    for (const degrees of C.BOSS_FAN_ANGLES) {
      const angle = (degrees * Math.PI) / 180;
      bombs.push({
        x: target.x - C.BOMB_W / 2,
        y: hullY + C.BOSS_HULL_H,
        vx: Math.sin(angle) * target.config.bombSpeed,
        vy: Math.cos(angle) * target.config.bombSpeed,
      });
    }
  }
  function moveBoss(target: Boss, dt: number) {
    target.x += (target.direction * target.config.speed * dt) / 1000;
    if (target.x >= C.BOSS_MAX_X || target.x <= C.BOSS_MIN_X) {
      target.x = clamp(target.x, C.BOSS_MIN_X, C.BOSS_MAX_X);
      target.direction = target.direction === 1 ? -1 : 1;
    }
  }
  // Abanico y latido del jefe.
  function tickBoss(target: Boss, dt: number) {
    target.fanTimer -= dt;
    if (target.fanTimer <= 0) {
      fireFan(target);
      target.fanTimer += target.config.fanInterval;
    }
    target.beatTimer -= dt;
    if (target.beatTimer <= 0) {
      playSound("latido");
      target.beatTimer += C.BOSS_BEAT_TIME;
    }
  }
  // El siguiente plazo empieza cuando desaparece, por impacto o por salir.
  function removeUfo() {
    ufo = null;
    ufoTimer = between(C.UFO_NEXT_DELAY);
  }
  function hitUfo(shot: Shot) {
    if (
      !ufo ||
      shot.x >= ufo.x + C.UFO_W ||
      shot.x + C.SHOT_W <= ufo.x ||
      shot.y >= C.UFO_Y + C.UFO_H ||
      shot.y + C.SHOT_H <= C.UFO_Y
    ) {
      return false;
    }
    flashes.push({
      x: ufo.x + C.UFO_W / 2,
      y: C.UFO_Y + C.UFO_H / 2,
      color: "red",
      age: 0,
      duration: C.UFO_FLASH_TIME,
    });
    addScore((shot.firstAtUfo ? C.UFO_FIRST_SHOT_POINTS : C.UFO_POINTS) * wave);
    playSound("ufoMuere");
    dropCapsule(ufo.x + C.UFO_W / 2, C.UFO_Y + C.UFO_H);
    removeUfo();
    return true;
  }
  // El tipo sigue un ciclo fijo para toda la partida.
  function dropCapsule(centerX: number, y: number) {
    const kind = C.CAPSULE_CYCLE[capsuleCount++ % C.CAPSULE_CYCLE.length];
    capsules.push({ x: centerX - C.CAPSULE_W / 2, y, kind });
  }
  function collect(kind: PowerUp) {
    playSound("capsula");
    if (kind === "rafaga") burst = C.BURST_TIME;
    else if (kind === "escudo") shield = true;
    else bunkers = createBunkers();
  }
  // Se recoge al tocar el cañón, también durante la invulnerabilidad.
  function moveCapsules(dt: number) {
    capsules = capsules.filter((capsule) => {
      capsule.y += (C.CAPSULE_SPEED * dt) / 1000;
      if (touchesCannon(capsule.x, capsule.y, C.CAPSULE_W, C.CAPSULE_H)) {
        collect(capsule.kind);
        return false;
      }
      return capsule.y < C.GROUND_Y;
    });
  }
  function updateUfo(dt: number) {
    if (ufo) {
      ufo.x += (ufo.direction * C.UFO_SPEED * dt) / 1000;
      const gone =
        ufo.direction === 1 ? ufo.x > C.WORLD_W : ufo.x + C.UFO_W < 0;
      if (gone) {
        removeUfo();
        return;
      }
      // Pita mientras se ve alguna parte.
      if (ufo.x + C.UFO_W <= 0 || ufo.x >= C.WORLD_W) return;
      ufoBeep -= dt;
      if (ufoBeep <= 0) {
        playSound("ufo");
        ufoBeep += C.UFO_BEEP_TIME;
      }
      return;
    }
    if (ufoCount >= C.UFO_PER_WAVE) return;
    ufoTimer -= dt;
    if (
      ufoTimer > 0 ||
      invaders.filter((i) => i.alive).length < C.UFO_MIN_ALIVE
    )
      return;
    ufo = { x: ufoSide === 1 ? -C.UFO_W : C.WORLD_W, direction: ufoSide };
    ufoSide = ufoSide === 1 ? -1 : 1;
    ufoShots = 0;
    ufoBeep = 0;
    ufoCount++;
  }
  const shotTouches = (shot: Shot, bomb: Bomb) =>
    shot.x < bomb.x + C.BOMB_W &&
    shot.x + C.SHOT_W > bomb.x &&
    shot.y < bomb.y + C.BOMB_H &&
    shot.y + C.SHOT_H > bomb.y;
  // El proyectil y la bomba se anulan sin sumar puntos.
  function hitBomb(shot: Shot) {
    const target = bombs.find((b) => shotTouches(shot, b));
    if (!target) return false;
    bombs = bombs.filter((b) => b !== target);
    return true;
  }
  // El proyectil que toca una celda la erosiona y desaparece. `direction`: -1 sube, 1 baja.
  function hitBunker(
    x: number,
    y: number,
    w: number,
    h: number,
    direction: 1 | -1,
  ) {
    for (const bunker of bunkers) {
      const touched = cellsUnder(bunker, x, y, w, h);
      // La fila de impacto es la primera que encuentra en su camino.
      const cell = direction === 1 ? touched[0] : touched.at(-1);
      if (!cell) continue;
      const center = Math.floor((x + w / 2 - bunker.x) / C.BUNKER_CELL);
      for (let i = 0; i < C.EROSION_ROWS; i++) {
        const row = bunker.cells[cell.row + i * direction];
        if (!row) continue;
        for (
          let col = center - C.EROSION_SIDE;
          col <= center + C.EROSION_SIDE;
          col++
        ) {
          if (row[col]) row[col] = false;
        }
      }
      return true;
    }
    return false;
  }
  // Los invasores borran las celdas que tocan.
  function crushBunkers(alive: Invader[]) {
    for (const bunker of bunkers) {
      for (const i of alive) {
        for (const { row, col } of cellsUnder(
          bunker,
          invaderX(i),
          invaderY(i),
          C.INVADER_W,
          C.INVADER_H,
        )) {
          bunker.cells[row][col] = false;
        }
      }
    }
  }
  // En subpasos, para no atravesar nada.
  function moveShot(shot: Shot, dt: number) {
    const distance = (C.SHOT_SPEED * dt) / 1000;
    const steps = Math.ceil(distance / C.SUBSTEP);
    for (let i = 0; i < steps; i++) {
      shot.y -= distance / steps;
      if (hitInvader(shot) || hitBoss(shot) || hitUfo(shot) || hitBomb(shot))
        return false;
      if (
        hitBunker(shot.x, shot.y, C.SHOT_W, C.SHOT_H, -1) ||
        shot.y + C.SHOT_H < 0
      )
        return false;
    }
    return true;
  }
  function stepFormation() {
    const alive = invaders.filter((i) => i.alive);
    const next = direction * C.STEP_X;
    const atEdge = alive.some((i) => {
      const x = invaderX(i) + next;
      return x + C.INVADER_W > C.EDGE_RIGHT || x < C.EDGE_LEFT;
    });
    if (atEdge) {
      oy += C.STEP_DOWN;
      direction = -direction;
    } else {
      ox += next;
    }
    animation = 1 - animation;
    crushBunkers(alive);
    if (alive.some((i) => invaderY(i) + C.INVADER_H >= C.INVASION_Y)) defeat();
  }
  // Un paso como mucho por fotograma; cuantos menos quedan, más rápido.
  function march(dt: number) {
    const alive = invaders.filter((i) => i.alive).length;
    const interval = Math.max(
      C.MIN_STEP_INTERVAL,
      (formationWave().base * alive) / (C.COLS * C.ROWS),
    );
    marchTime += dt;
    if (marchTime < interval) return;
    marchTime -= interval;
    playSound("marcha");
    stepFormation();
  }
  // Dispara el invasor vivo más bajo de una columna: a veces la más cercana al cañón.
  function dropBomb() {
    const lowest = new Map<number, Invader>();
    for (const i of invaders) {
      if (i.alive && i.row >= (lowest.get(i.col)?.row ?? 0))
        lowest.set(i.col, i);
    }
    const shooters = [...lowest.values()];
    if (shooters.length === 0) return;
    const gap = (i: Invader) =>
      Math.abs(ox + i.col * C.CELL_W + C.CELL_W / 2 - cannonX);
    const shooter =
      Math.random() < C.AIM_CHANCE
        ? shooters.reduce((best, i) => (gap(i) < gap(best) ? i : best))
        : shooters[Math.floor(Math.random() * shooters.length)];
    bombs.push({
      x: invaderX(shooter) + (C.INVADER_W - C.BOMB_W) / 2,
      y: invaderY(shooter) + C.INVADER_H,
      vx: 0,
      vy: formationWave().bombSpeed,
    });
  }
  // Con el máximo de bombas en el aire, el temporizador espera en 0.
  function reloadBombs(dt: number) {
    bombTimer = Math.max(0, bombTimer - dt);
    if (bombTimer > 0 || bombs.length >= formationWave().maxBombs) return;
    dropBomb();
    bombTimer = nextBombTime();
  }
  const touchesCannon = (x: number, y: number, w: number, h: number) =>
    x < cannonX + C.CANNON_W / 2 &&
    x + w > cannonX - C.CANNON_W / 2 &&
    y < C.CANNON_Y + C.CANNON_H &&
    y + h > C.CANNON_Y;
  // Devuelve false si la bomba desaparece.
  function moveBomb(bomb: Bomb, dt: number) {
    const dx = (bomb.vx * dt) / 1000;
    const dy = (bomb.vy * dt) / 1000;
    const steps = Math.ceil(Math.hypot(dx, dy) / C.SUBSTEP);
    for (let i = 0; i < steps; i++) {
      bomb.x += dx / steps;
      bomb.y += dy / steps;
      const shot = shots.find((s) => shotTouches(s, bomb));
      if (shot) {
        shots = shots.filter((s) => s !== shot);
        return false;
      }
      if (
        invulnerable === 0 &&
        touchesCannon(bomb.x, bomb.y, C.BOMB_W, C.BOMB_H)
      ) {
        // El Escudo absorbe la bomba y se rompe.
        if (shield) shield = false;
        else loseLife();
        return false;
      }
      if (
        hitBunker(bomb.x, bomb.y, C.BOMB_W, C.BOMB_H, 1) ||
        bomb.y >= C.GROUND_Y ||
        bomb.x < -C.BOSS_BOMB_EXIT ||
        bomb.x > C.WORLD_W + C.BOSS_BOMB_EXIT
      )
        return false;
    }
    return true;
  }
  function moveBombs(dt: number) {
    for (const bomb of [...bombs]) {
      if (state !== "play") return;
      if (!moveBomb(bomb, dt)) bombs = bombs.filter((b) => b !== bomb);
    }
  }
  // ── Update ──────────────────────────────────────────────────────────────────
  function update(dt: number) {
    if (state === "over") return;
    // Impacto y final: todo se congela salvo la explosión del cañón.
    if (state === "hit" || state === "final") {
      if (explosionAge !== null) explosionAge += dt;
      stateTime -= dt;
      if (stateTime > 0) return;
      if (state === "hit") respawn();
      else state = "over";
      return;
    }
    // El jefe explota con todo lo demás congelado.
    if (state === "boom") {
      if (boss && boss.boomAge !== null) boss.boomAge += dt;
      stateTime -= dt;
      if (stateTime <= 0) leaveWave();
      return;
    }
    for (const f of flashes) f.age += dt;
    if (boss) boss.hitTime = Math.max(0, boss.hitTime - dt);
    flashes = flashes.filter((f) => f.age < f.duration);
    invulnerable = Math.max(0, invulnerable - dt);
    burst = Math.max(0, burst - dt);
    cooldown = Math.max(0, cooldown - dt);
    moveCannon(dt);
    fire();
    shots = shots.filter((s) => moveShot(s, dt));
    // Un proyectil ha derribado al jefe.
    if (boss && boss.hp === 0) {
      shots = [];
      bombs = [];
      capsules = [];
      return;
    }
    if (!boss && state !== "between" && !invaders.some((i) => i.alive)) {
      shots = [];
      bombs = [];
      ufo = null;
      capsules = [];
      clearWave();
      return;
    }
    if (state === "play") {
      if (boss) moveBoss(boss, dt);
      else march(dt);
      moveBombs(dt);
      if (state !== "play") return;
      if (!boss) updateUfo(dt);
      moveCapsules(dt);
      if (boss) tickBoss(boss, dt);
      else reloadBombs(dt);
      return;
    }
    stateTime -= dt;
    if (stateTime > 0) return;
    if (state === "wait") setState("play");
    else loadWave(wave + 1);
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
  function drawBackground() {
    ctx.fillStyle = colors.ink;
    for (const s of stars) {
      ctx.globalAlpha = s.alpha;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = C.GROUND_ALPHA;
    ctx.fillStyle = colors.green;
    ctx.fillRect(0, C.GROUND_Y, C.WORLD_W, C.GROUND_H);
    ctx.globalAlpha = 1;
  }
  function drawInvader(invader: Invader) {
    const kind = ROW_KINDS[invader.row];
    const x = invaderX(invader);
    const y = invaderY(invader);
    const columns = C.INVADER_W / C.PIXEL;
    ctx.fillStyle = colors[invader.shielded ? "red" : KIND_COLORS[kind]];
    INVADER_SPRITES[kind][animation].forEach((bits, row) => {
      for (let col = 0; col < columns; col++) {
        // La mitad derecha refleja la izquierda; la columna central no se repite.
        if (bits[Math.min(col, columns - 1 - col)] !== "#") continue;
        ctx.fillRect(x + col * C.PIXEL, y + row * C.PIXEL, C.PIXEL, C.PIXEL);
      }
    });
  }
  function drawBunkers() {
    ctx.fillStyle = colors.green;
    for (const bunker of bunkers) {
      bunker.cells.forEach((cells, row) => {
        cells.forEach((alive, col) => {
          if (!alive) return;
          const x = bunker.x + col * C.BUNKER_CELL;
          ctx.fillRect(
            x,
            C.BUNKER_Y + row * C.BUNKER_CELL,
            C.BUNKER_CELL,
            C.BUNKER_CELL,
          );
        });
      });
    }
  }
  function drawUfo() {
    if (!ufo) return;
    ctx.fillStyle = colors.red;
    ctx.fillRect(ufo.x + (C.UFO_W - 24) / 2, C.UFO_Y, 24, 8);
    ctx.fillRect(ufo.x, C.UFO_Y + 8, C.UFO_W, C.UFO_H - 8);
  }
  // 16 cuadrados que se alejan del centro del casco.
  function drawBoom(x: number, age: number) {
    const radius = 8 + (age / C.BOSS_BOOM_TIME) * 90;
    const palette = [colors.magenta, colors.cyan, colors.yellow];
    const y = C.BOSS_Y + C.BOSS_BRIDGE_H + C.BOSS_HULL_H / 2;
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const reach = i % 2 === 0 ? radius : radius * 0.6;
      ctx.fillStyle = palette[i % 3];
      ctx.fillRect(
        x + Math.cos(angle) * reach - 3,
        y + Math.sin(angle) * reach - 3,
        6,
        6,
      );
    }
  }
  function drawBoss() {
    if (!boss || state === "wait") return;
    if (boss.boomAge !== null) {
      drawBoom(boss.x, boss.boomAge);
      return;
    }
    const left = boss.x - C.BOSS_W / 2;
    const top = C.BOSS_Y + C.BOSS_BRIDGE_H;
    const hit = boss.hitTime > 0;
    ctx.fillStyle = hit ? colors.ink : colors.cyan;
    ctx.fillRect(
      boss.x - C.BOSS_BRIDGE_W / 2,
      C.BOSS_Y,
      C.BOSS_BRIDGE_W,
      C.BOSS_BRIDGE_H,
    );
    ctx.fillStyle = hit ? colors.ink : colors.magenta;
    ctx.fillRect(left, top, C.BOSS_W, C.BOSS_HULL_H);
    if (!hit) {
      ctx.fillStyle = colors.yellow;
      for (const i of [-1, 0, 1]) {
        const x =
          boss.x +
          i * (C.BOSS_WINDOW_W + C.BOSS_WINDOW_GAP) -
          C.BOSS_WINDOW_W / 2;
        ctx.fillRect(
          x,
          top + (C.BOSS_HULL_H - C.BOSS_WINDOW_H) / 2,
          C.BOSS_WINDOW_W,
          C.BOSS_WINDOW_H,
        );
      }
    }
    // Barra de vida.
    const remaining = (C.BOSS_W * boss.hp) / boss.config.hp;
    ctx.fillStyle = colors.green;
    ctx.fillRect(left, C.BOSS_BAR_Y, remaining, C.BOSS_BAR_H);
    ctx.globalAlpha = C.BOSS_BAR_ALPHA;
    ctx.fillStyle = colors.red;
    ctx.fillRect(
      left + remaining,
      C.BOSS_BAR_Y,
      C.BOSS_W - remaining,
      C.BOSS_BAR_H,
    );
    ctx.globalAlpha = 1;
  }
  // Borde del color del power-up y su símbolo dentro.
  function drawCapsule({ x, y, kind }: Capsule) {
    const color = colors[POWER_UP_COLORS[kind]];
    const cx = x + C.CAPSULE_W / 2;
    const cy = y + C.CAPSULE_H / 2;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, C.CAPSULE_W - 2, C.CAPSULE_H - 2);
    if (kind === "rafaga") {
      for (const dx of [-5, -1, 3]) ctx.fillRect(cx + dx, cy - 4, 2, 8);
    } else if (kind === "escudo") {
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      for (const [dx, dy] of [
        [-5, -5],
        [1, -5],
        [-5, 1],
        [1, 1],
      ])
        ctx.fillRect(cx + dx, cy + dy, 4, 4);
    }
  }
  function drawShield() {
    if (!shield || explosionAge !== null) return;
    ctx.strokeStyle = colors.yellow;
    ctx.lineWidth = C.SHIELD_WIDTH;
    ctx.beginPath();
    ctx.arc(
      cannonX,
      C.CANNON_Y + C.CANNON_H / 2,
      C.SHIELD_RADIUS,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  function drawCannon() {
    ctx.fillStyle = colors.yellow;
    if (explosionAge !== null) {
      if (explosionAge >= C.EXPLOSION_TIME) return;
      const shape =
        CANNON_EXPLOSION[Math.floor(explosionAge / C.BLINK_TIME) % 2];
      for (const [x, y] of shape)
        ctx.fillRect(cannonX + x - 2, C.CANNON_Y + y - 2, 4, 4);
      return;
    }
    // Invulnerable: parpadea.
    if (Math.floor(invulnerable / C.BLINK_TIME) % 2 === 1) return;
    ctx.fillRect(
      cannonX - C.CANNON_W / 2,
      C.CANNON_Y + 10,
      C.CANNON_W,
      C.CANNON_H - 10,
    );
    ctx.fillRect(cannonX - 14, C.CANNON_Y + 4, 28, 6);
    ctx.fillRect(cannonX - 2, C.CANNON_Y, 4, 4);
    // Cañones extra de Ráfaga; parpadean cuando está a punto de acabar.
    if (
      burst === 0 ||
      (burst <= C.BURST_WARNING && Math.floor(burst / C.BLINK_TIME) % 2 === 1)
    )
      return;
    ctx.fillStyle = colors.cyan;
    for (const side of [-1, 1])
      ctx.fillRect(cannonX + side * C.BURST_CANNON_DX - 2, C.CANNON_Y, 4, 4);
  }
  // Seis cuadrados que se alejan del centro.
  function drawFlash(flash: Flash) {
    const radius = 4 + (flash.age / flash.duration) * 16;
    ctx.fillStyle = colors[flash.color];
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      ctx.fillRect(
        flash.x + Math.cos(angle) * radius - C.PIXEL / 2,
        flash.y + Math.sin(angle) * radius - C.PIXEL / 2,
        C.PIXEL,
        C.PIXEL,
      );
    }
  }
  function draw() {
    drawnWidth = canvas.width;
    drawnHeight = canvas.height;
    const view = viewport();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackground();
    drawBunkers();
    drawUfo();
    drawBoss();
    for (const i of invaders) if (i.alive) drawInvader(i);
    ctx.fillStyle = colors.yellow;
    for (const s of shots) ctx.fillRect(s.x, s.y, C.SHOT_W, C.SHOT_H);
    ctx.fillStyle = colors.orange;
    for (const b of bombs) ctx.fillRect(b.x, b.y, C.BOMB_W, C.BOMB_H);
    drawCannon();
    drawShield();
    for (const c of capsules) drawCapsule(c);
    for (const f of flashes) drawFlash(f);
  }
  // ── Entrada ─────────────────────────────────────────────────────────────────
  const keys = new Set<string>();
  let fireHeld = false; // solo se activa con una pulsación nueva
  let firePressed = false; // para no perder un toque más corto que un fotograma
  function clearKeys() {
    keys.clear();
    fireHeld = false;
    firePressed = false;
  }
  // Solo se capturan teclas con la partida en marcha, para no afectar al resto de la app.
  function captures(e: KeyboardEvent) {
    return (
      running &&
      !paused &&
      state !== "over" &&
      GAME_KEYS.has(e.code) &&
      !(e.ctrlKey || e.metaKey || e.altKey) &&
      !isTextField(e.target)
    );
  }
  function onKeyDown(e: KeyboardEvent) {
    if (!captures(e)) return;
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (e.code === "KeyM") {
      if (!e.repeat) toggleMute();
    } else if (e.code !== "Space") keys.add(e.code);
    else if (!e.repeat) {
      // El Espacio que cierra la pantalla de inicio llega aquí solo como repetición.
      fireHeld = true;
      firePressed = true;
    }
  }
  function onKeyUp(e: KeyboardEvent) {
    // Un botón con el foco se activa al soltar Espacio.
    if (captures(e) && SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (e.code === "Space") fireHeld = false;
    else keys.delete(e.code);
  }
  // ── Loop principal ──────────────────────────────────────────────────────────
  function emitStats() {
    if (
      sentStats &&
      sentStats.score === score &&
      sentStats.lives === lives &&
      sentStats.level === wave
    ) {
      return;
    }
    sentStats = { score, lives, level: wave };
    callbacks.onStats(sentStats);
  }
  // En pausa solo se repinta si cambia el tamaño del canvas, que lo borra.
  function loop(ts: number) {
    frame = requestAnimationFrame(loop);
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, C.MAX_DT);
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
  window.addEventListener("blur", clearKeys);
  return {
    start() {
      unlockAudio();
      stopLoop();
      clearKeys();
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
      window.removeEventListener("blur", clearKeys);
    },
  };
}
