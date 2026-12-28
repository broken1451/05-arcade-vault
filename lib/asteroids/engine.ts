// Porte de references/started-games/02-asteroids/game.js.
// Nada toca `window` ni `document` hasta llamar a createAsteroids.
import { resolveSkin, type Palette } from "@/lib/asteroids/skins";
import type { EngineCallbacks, GameEngine, GameStats } from "@/lib/engine";
// Mundo lógico
const W = 800;
const H = 600;
const MAX_DT = 0.05;
const POWERUP_DROP_CHANCE = 0.15;
const POWERUP_DURATION = 5;
const POWERUP_TTL = 12;
const TRIPLE_SPREAD = 0.18;
const RADII = [0, 16, 30, 50]; // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32]; // velocidad base por tamaño
const POINTS = [0, 100, 50, 20]; // puntos por tamaño
const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);
const wrap = (v: number, max: number) => ((v % max) + max) % max;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));
const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches("input, textarea, select"));
export function createAsteroids(
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;
  const styles = getComputedStyle(canvas);
  const cssVar = (name: string) => styles.getPropertyValue(name).trim();
  // El skin activo viene del `data-skin` de la pantalla que contiene el canvas.
  const readSkin = () =>
    resolveSkin(canvas.closest<HTMLElement>("[data-skin]")?.dataset.skin);
  const resolveColor = (c: string) => (c.startsWith("--") ? cssVar(c) : c);
  const resolvePalette = (colors: Palette): Palette => ({
    ship: resolveColor(colors.ship),
    flame: resolveColor(colors.flame),
    asteroid: resolveColor(colors.asteroid),
    spark: resolveColor(colors.spark),
    powerUp: resolveColor(colors.powerUp),
    powerUpText: resolveColor(colors.powerUpText),
  });
  let skin = readSkin();
  let COLORS = resolvePalette(skin.colors);
  // Píxeles reales por unidad lógica; shadowBlur no sigue la transformación.
  let scale = 1;
  function glow(color: string, blur: number) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * skin.glow * scale;
  }
  // ── Input ───────────────────────────────────────────────────────────────────
  const keys: Record<string, boolean> = {};
  const justPressed: Record<string, boolean> = {};
  function clearKeys() {
    for (const code in keys) keys[code] = false;
    for (const code in justPressed) justPressed[code] = false;
  }
  function pressed(code: string) {
    const val = justPressed[code];
    justPressed[code] = false;
    return val;
  }
  // Solo se capturan teclas con la partida en marcha, para no afectar al resto de la app.
  function captures(e: KeyboardEvent) {
    return (
      running &&
      !paused &&
      state !== "gameover" &&
      GAME_KEYS.has(e.code) &&
      !(e.ctrlKey || e.metaKey || e.altKey) &&
      !isTextField(e.target)
    );
  }
  function onKeyDown(e: KeyboardEvent) {
    if (!captures(e)) return;
    e.preventDefault();
    if (!keys[e.code] && !e.repeat) justPressed[e.code] = true;
    keys[e.code] = true;
  }
  function onKeyUp(e: KeyboardEvent) {
    // Un botón con el foco se activa al soltar Espacio.
    if (captures(e)) e.preventDefault();
    keys[e.code] = false;
  }
  // ── Entidades ───────────────────────────────────────────────────────────────
  class Bullet {
    vx: number;
    vy: number;
    ttl = 1.1;
    radius = 2;
    dead = false;
    constructor(
      public x: number,
      public y: number,
      angle: number,
    ) {
      const SPEED = 520;
      this.vx = Math.cos(angle) * SPEED;
      this.vy = Math.sin(angle) * SPEED;
    }
    update(dt: number) {
      this.x = wrap(this.x + this.vx * dt, W);
      this.y = wrap(this.y + this.vy * dt, H);
      this.ttl -= dt;
      if (this.ttl <= 0) this.dead = true;
    }
    draw() {
      ctx.save();
      glow(COLORS.spark, 8);
      ctx.fillStyle = COLORS.spark;
      if (skin.flat) {
        ctx.fillRect(this.x - 2.5, this.y - 2.5, 5, 5);
      } else {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  class Asteroid {
    radius: number;
    vx: number;
    vy: number;
    rotSpeed = rand(-1.2, 1.2);
    rot = rand(0, Math.PI * 2);
    verts: [number, number][] = [];
    dead = false;
    constructor(
      public x: number,
      public y: number,
      public size = 3,
    ) {
      this.radius = RADII[size];
      const angle = rand(0, Math.PI * 2);
      const speed = SPEEDS[size] + rand(-15, 15);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      // Polígono irregular
      const n = randInt(8, 13);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = this.radius * rand(0.6, 1.0);
        this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
    }
    update(dt: number) {
      this.x = wrap(this.x + this.vx * dt, W);
      this.y = wrap(this.y + this.vy * dt, H);
      this.rot += this.rotSpeed * dt;
    }
    split(): Asteroid[] {
      if (this.size <= 1) return [];
      return [
        new Asteroid(this.x, this.y, this.size - 1),
        new Asteroid(this.x, this.y, this.size - 1),
      ];
    }
    draw() {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rot);
      glow(COLORS.asteroid, 10);
      ctx.strokeStyle = COLORS.asteroid;
      ctx.fillStyle = COLORS.asteroid;
      ctx.lineWidth = skin.lineWidth;
      ctx.lineJoin = skin.flat ? "miter" : "round";
      ctx.beginPath();
      ctx.moveTo(this.verts[0][0], this.verts[0][1]);
      for (let i = 1; i < this.verts.length; i++)
        ctx.lineTo(this.verts[i][0], this.verts[i][1]);
      ctx.closePath();
      if (skin.flat) ctx.fill();
      else ctx.stroke();
      ctx.restore();
    }
  }
  class PowerUp {
    vx: number;
    vy: number;
    radius = 12;
    ttl = POWERUP_TTL;
    dead = false;
    constructor(
      public x: number,
      public y: number,
    ) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(20, 40);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
    }
    update(dt: number) {
      this.x = wrap(this.x + this.vx * dt, W);
      this.y = wrap(this.y + this.vy * dt, H);
      this.ttl -= dt;
      if (this.ttl <= 0) this.dead = true;
    }
    draw() {
      if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
      // Pulso ligado al ttl para que se congele al pausar.
      const pulse = 0.85 + Math.sin((this.ttl * 1000) / 150) * 0.15;
      const r = this.radius * pulse;
      ctx.save();
      ctx.translate(this.x, this.y);
      glow(COLORS.powerUp, 10);
      ctx.save();
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = COLORS.powerUp;
      ctx.fillStyle = COLORS.powerUp;
      ctx.lineWidth = 2;
      if (skin.flat) ctx.fillRect(-r, -r, r * 2, r * 2);
      else ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();
      ctx.fillStyle = skin.flat ? COLORS.powerUpText : COLORS.powerUp;
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("3x", 0, 0);
      ctx.restore();
    }
  }
  class Ship {
    x = W / 2;
    y = H / 2;
    angle = -Math.PI / 2;
    vx = 0;
    vy = 0;
    radius = 12;
    flame = 0; // largo de la llama; 0 = sin llama
    invincible = 3;
    shootCooldown = 0;
    tripleShot = 0;
    dead = false;
    reset() {
      this.x = W / 2;
      this.y = H / 2;
      this.angle = -Math.PI / 2;
      this.vx = 0;
      this.vy = 0;
      this.flame = 0;
      this.invincible = 3;
      this.shootCooldown = 0;
      this.dead = false;
    }
    update(dt: number) {
      if (this.dead) return;
      if (this.invincible > 0) this.invincible -= dt;
      if (this.shootCooldown > 0) this.shootCooldown -= dt;
      if (this.tripleShot > 0) this.tripleShot -= dt;
      const ROT = 3.5; // rad/s
      const THRUST = 260; // px/s²
      const DRAG = 0.987;
      if (keys.ArrowLeft) this.angle -= ROT * dt;
      if (keys.ArrowRight) this.angle += ROT * dt;
      if (keys.ArrowUp) {
        this.vx += Math.cos(this.angle) * THRUST * dt;
        this.vy += Math.sin(this.angle) * THRUST * dt;
      }
      this.flame = keys.ArrowUp && Math.random() > 0.35 ? rand(6, 14) : 0;
      this.vx *= DRAG;
      this.vy *= DRAG;
      this.x = wrap(this.x + this.vx * dt, W);
      this.y = wrap(this.y + this.vy * dt, H);
    }
    tryShoot(): Bullet[] {
      if (this.shootCooldown > 0 || this.dead) return [];
      this.shootCooldown = 0.2;
      const NOSE = 21;
      const ox = this.x + Math.cos(this.angle) * NOSE;
      const oy = this.y + Math.sin(this.angle) * NOSE;
      const spreads =
        this.tripleShot > 0 ? [-TRIPLE_SPREAD, 0, TRIPLE_SPREAD] : [0];
      return spreads.map((s) => new Bullet(ox, oy, this.angle + s));
    }
    draw() {
      if (this.dead) return;
      // Parpadeo durante invencibilidad de reaparición
      if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0)
        return;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);
      glow(COLORS.ship, 10);
      ctx.strokeStyle = COLORS.ship;
      ctx.fillStyle = COLORS.ship;
      ctx.lineWidth = skin.lineWidth;
      ctx.lineJoin = skin.flat ? "miter" : "round";
      // Silueta clásica: triángulo con muesca trasera
      ctx.beginPath();
      ctx.moveTo(20, 0); // nariz
      ctx.lineTo(-12, -9); // ala izquierda
      ctx.lineTo(-7, 0); // muesca trasera
      ctx.lineTo(-12, 9); // ala derecha
      ctx.closePath();
      if (skin.flat) ctx.fill();
      else ctx.stroke();
      if (this.flame > 0) {
        glow(COLORS.flame, 10);
        ctx.strokeStyle = COLORS.flame;
        ctx.fillStyle = COLORS.flame;
        ctx.beginPath();
        ctx.moveTo(-8, -4);
        ctx.lineTo(-8 - this.flame, 0);
        ctx.lineTo(-8, 4);
        if (skin.flat) ctx.fill();
        else ctx.stroke();
      }
      ctx.restore();
    }
  }
  class Particle {
    vx: number;
    vy: number;
    life = rand(0.4, 1.1);
    ttl = this.life;
    dead = false;
    constructor(
      public x: number,
      public y: number,
    ) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(30, 130);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
    }
    update(dt: number) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.ttl -= dt;
      if (this.ttl <= 0) this.dead = true;
    }
    draw() {
      ctx.save();
      ctx.globalAlpha = Math.max(0, this.ttl / this.life);
      ctx.strokeStyle = COLORS.spark;
      ctx.lineWidth = 1;
      if (skin.flat) {
        ctx.fillStyle = COLORS.spark;
        ctx.fillRect(Math.round(this.x), Math.round(this.y), 3, 3);
      } else {
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // ── Estado del juego ────────────────────────────────────────────────────────
  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let state: "playing" | "dead" | "gameover" = "playing";
  let deadTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;
  let running = false; // hay una partida empezada
  let paused = false;
  let gameOverSent = false;
  let sentStats: GameStats | null = null;
  let frame: number | null = null;
  let lastTime: number | null = null;
  // Tamaño del canvas en el último dibujo; 0 obliga a repintar.
  let drawnWidth = 0;
  let drawnHeight = 0;
  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number;
      let y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }
  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    score = 0;
    lives = 3;
    level = 1;
    state = "playing";
    gameOverSent = false;
    sentStats = null;
    spawnAsteroids(4);
  }
  function nextLevel() {
    level++;
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
    ship.reset();
    spawnAsteroids(3 + level);
  }
  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }
  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    lives--;
    if (lives <= 0) {
      state = "gameover";
    } else {
      state = "dead";
      deadTimer = 2;
    }
  }
  function updateParticles(dt: number) {
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => !p.dead);
  }
  // ── Update ──────────────────────────────────────────────────────────────────
  function update(dt: number) {
    if (state === "gameover") {
      updateParticles(dt);
      return;
    }
    if (state === "dead") {
      deadTimer -= dt;
      updateParticles(dt);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }
    // Disparar
    if (pressed("Space")) bullets.push(...ship.tryShoot());
    ship.update(dt);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    updateParticles(dt);
    powerUps.forEach((p) => p.update(dt));
    bullets = bullets.filter((b) => !b.dead);
    powerUps = powerUps.filter((p) => !p.dead);
    for (const p of powerUps) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }
    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!powerUpSpawned) {
            killsSinceSpawn++;
            const guaranteed = killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              powerUps.push(new PowerUp(a.x, a.y));
              powerUpSpawned = true;
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);
    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }
    // Nivel completado
    if (asteroids.length === 0) nextLevel();
  }
  // ── Draw ────────────────────────────────────────────────────────────────────
  function draw() {
    drawnWidth = canvas.width;
    drawnHeight = canvas.height;
    // Ajusta el mundo de 800×600 al tamaño real del canvas, centrado.
    scale = Math.min(canvas.width / W, canvas.height / H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(
      scale,
      0,
      0,
      scale,
      (canvas.width - W * scale) / 2,
      (canvas.height - H * scale) / 2,
    );
    particles.forEach((p) => p.draw());
    asteroids.forEach((a) => a.draw());
    powerUps.forEach((p) => p.draw());
    bullets.forEach((b) => b.draw());
    if (running) ship.draw();
    if (ship.tripleShot > 0) {
      ctx.save();
      glow(COLORS.powerUp, 8);
      ctx.fillStyle = COLORS.powerUp;
      ctx.font = "15px monospace";
      ctx.textAlign = "left";
      ctx.fillText(`3x  ${ship.tripleShot.toFixed(1)}s`, 14, 26);
      ctx.restore();
    }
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
    if (!paused) update(dt);
    const resized =
      canvas.width !== drawnWidth || canvas.height !== drawnHeight;
    if (!paused || resized) draw();
    emitStats();
    if (state === "gameover" && !gameOverSent) {
      gameOverSent = true;
      callbacks.onGameOver(score);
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
    refreshTheme() {
      skin = readSkin();
      COLORS = resolvePalette(skin.colors);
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
