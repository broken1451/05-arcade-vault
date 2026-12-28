// CAÍDA completa, portada de 03-claude-tetris (game.js). Nada toca `window` hasta llamar a createCaida.
import {
  ABILITIES, ABILITY_BY_ID, ABILITY_CONFIG, addEnergy, canActivate, createAbilityState, spendAbility, tickAbilities,
  type AbilityId, type AbilityState,
} from "@/lib/caida/abilities";
import { playSound, toggleMute, unlockAudio } from "@/lib/caida/audio";
import { CHALLENGES, GARBAGE, recordAttempt, type ChallengeApi, type ChallengeState } from "@/lib/caida/challenges";
import { applySafely, POWERUP_CONFIG, rollPowerUp, type PowerUp, type Target } from "@/lib/caida/powerups";
import { abilityRect, BLOCK, BOARD_X, ENERGY_RECT, H, inside, readPalette, render, slotRect, W } from "@/lib/caida/render";
import { createScoreState, detectTSpin, SCORING_CONFIG, scoreClearOnly, scoreDrop, scoreLock, type ScoreEvent, type ScoreState } from "@/lib/caida/scoring";
import { COLS, ROWS, type Effect, type Piece, type View } from "@/lib/caida/types";
import type { EngineCallbacks, GameEngine, GameOptions, GameStats } from "@/lib/engine";
import { DEFAULT_LANG, formatNumber, MESSAGES } from "@/lib/i18n/dictionary";
const MAX_DT = 50; // ms
const MAX_SCORE = 1_000_000;
const KICKS = [0, -1, 1, -2, 2];
const PIECES: number[][][] = [
  [],
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  [[2, 2], [2, 2]], // O
  [[0, 3, 0], [3, 3, 3], [0, 0, 0]], // T
  [[0, 4, 4], [4, 4, 0], [0, 0, 0]], // S
  [[5, 5, 0], [0, 5, 5], [0, 0, 0]], // Z
  [[6, 0, 0], [6, 6, 6], [0, 0, 0]], // J
  [[0, 0, 7], [7, 7, 7], [0, 0, 0]], // L
  [], // 8: comodín, no es una pieza
  [[0, 9, 0], [9, 9, 9], [0, 9, 0]], // pentominó +
  [[10, 0, 10], [10, 10, 10], [0, 0, 0]], // pentominó U
  [[0, 11, 0, 0], [11, 11, 11, 11], [0, 0, 0, 0], [0, 0, 0, 0]], // pentominó Y
  [[12]], // 1×1, premio por Tetris
  [[13, 13, 13], [13, 0, 13], [13, 13, 13]], // tuerca
];
const SPECIAL_CHANCE = 0.1;
const SPECIALS = [9, 10, 11, 13];
const HOLD_KEYS = ["KeyC", "ShiftLeft", "ShiftRight"];
const GAME_KEYS = new Set([
  "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyX", "Space", "Enter", "KeyQ", "KeyR", "KeyM", ...HOLD_KEYS,
  "Digit1", "Digit2", "Digit3", "Digit4",
]);
interface Snapshot {
  board: number[][];
  score: number;
  lines: number;
  level: number;
  scoreState: ScoreState;
  type: number;
  holdUsed: boolean;
  energyBefore: number;
  energyGain: number;
}
const makePiece = (type: number): Piece => {
  const shape = PIECES[type].map((row) => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
};
const randomPiece = () =>
  makePiece(
    Math.random() < SPECIAL_CHANCE
      ? SPECIALS[Math.floor(Math.random() * SPECIALS.length)]
      : Math.floor(Math.random() * 7) + 1,
  );
const rotateCW = (shape: number[][]) => shape[0].map((_, c) => shape.map((row) => row[c]).reverse());
const emptyRow = () => new Array<number>(COLS).fill(0);
const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));
export function createCaida(
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
  options: GameOptions = {},
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;
  // El idioma se lee una sola vez, al crear el motor.
  const lang = options.lang ?? DEFAULT_LANG;
  const messages = MESSAGES[lang];
  const m = messages.caida;
  const powerupText = (id: string) => m.powerups[id as keyof typeof m.powerups];
  let palette = readPalette(canvas);
  let scale = 1;
  const chDef = CHALLENGES.find((c) => c.id === options.challenge?.id);
  const chIndex = options.challenge?.level ?? 0;
  const chLevel = chDef?.levels[chIndex];
  const chText = chDef ? m.challenges[chDef.id as keyof typeof m.challenges] : undefined;
  const startLevel = chDef ? 1 : (options.startLevel ?? 1);
  // ── Estado ─────────────────────────────────────────────────────────────────
  let board: number[][] = [];
  let current = randomPiece();
  let next = randomPiece();
  let queue: Piece[] = []; // piezas tras `next` (Visión anticipada)
  let score = 0;
  let lines = 0;
  let level = startLevel;
  let dropAccum = 0;
  let scoreState = createScoreState();
  let lastWasRotation = false;
  let abil: AbilityState<Snapshot> = createAbilityState<Snapshot>();
  let inventory: PowerUp[] = [];
  let aim: { slot: number; def: PowerUp; r: number; c: number; axis: "row" | "col" } | null = null;
  let freeze = 0;
  let shake = 0;
  let lockFlash = 0;
  let effects: Effect[] = [];
  let toasts: { text: string; t: number }[] = [];
  let abilityMenu = false;
  let chState: ChallengeState = {};
  let running = false;
  let paused = false;
  let gameOver = false;
  let gameOverSent = false;
  let outcome: { won: boolean; text: string } | undefined;
  let sentStats: GameStats | null = null;
  let frame: number | null = null;
  // En pausa solo se redibuja si algo visible cambió o el canvas cambió de tamaño (eso lo borra).
  let dirty = true;
  let drawnWidth = 0;
  let drawnHeight = 0;
  let lastTime: number | null = null;
  // Teclas pulsadas desde que se (re)anudó: la repetición de una que venía mantenida se ignora.
  const fresh = new Set<string>();
  // Teclas capturadas cuyo `keyup` falta por anular (un botón con foco se activa al soltar Espacio).
  const captured = new Set<string>();
  const notify = (text: string) => {
    toasts = [...toasts, { text, t: 1800 }].slice(-3);
  };
  const addScore = (points: number) => {
    score = Math.min(score + points, MAX_SCORE);
  };
  function collides(shape: number[][], ox: number, oy: number) {
    return shape.some((row, r) =>
      row.some((cell, c) => {
        if (!cell) return false;
        const x = ox + c;
        const y = oy + r;
        return x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y][x] !== 0);
      }),
    );
  }
  // La pieza activa nunca debe quedar dentro del tablero tras cambiarlo.
  function liftCurrent() {
    while (collides(current.shape, current.x, current.y) && current.y > -current.shape.length) current.y--;
    return !collides(current.shape, current.x, current.y);
  }
  const api: ChallengeApi = {
    setBoard(rows) {
      board = rows.map((row) => [...row].map((cell) => (cell === "X" ? GARBAGE : 0)));
      return board;
    },
    countBoard: (b) => b.reduce((n, row) => n + row.filter((v) => v === GARBAGE).length, 0),
    addGarbageRow() {
      if (board[0].some(Boolean)) return false;
      const hole = Math.floor(Math.random() * COLS);
      board.shift();
      board.push(Array.from({ length: COLS }, (_, c) => (c === hole ? 0 : GARBAGE)));
      return liftCurrent();
    },
  };
  function finish(won: boolean) {
    if (gameOver) return;
    gameOver = true;
    abilityMenu = false;
    aim = null;
    if (chDef && chLevel) {
      const res = chDef.result?.(chState, chLevel, m.challenges);
      recordAttempt(chDef.id, chIndex, won, res);
      outcome = { won, text: [`${chText!.name} · ${chText!.levels[chIndex]}`, res?.text].filter(Boolean).join(" — ") };
    }
    playSound(won ? "perfect" : "gameover");
  }
  function checkChallenge() {
    if (!chDef || !chLevel || gameOver) return gameOver;
    const status = chDef.status(chState, chLevel);
    if (status === "playing") return false;
    finish(status === "win");
    return true;
  }
  function spawn() {
    lastWasRotation = false;
    current = next;
    next = queue.shift()!;
    queue.push(randomPiece());
    if (collides(current.shape, current.x, current.y)) finish(false);
  }
  // ── Power-ups ──────────────────────────────────────────────────────────────
  function grant(def: PowerUp) {
    if (chDef) return;
    if (inventory.length >= POWERUP_CONFIG.maxInventory) return notify(m.notices.inventoryFull);
    inventory.push(def);
    playSound("powerup");
    notify(m.notices.obtained(powerupText(def.id).name));
  }
  // Quita las líneas completas y da energía, pieza premio y power-ups. Los puntos van aparte.
  function clearLines() {
    const kept = board.filter((row) => row.includes(0));
    const cleared = ROWS - kept.length;
    if (!cleared) return 0;
    board = [...Array.from({ length: cleared }, emptyRow), ...kept];
    const before = lines;
    lines += cleared;
    level = startLevel + Math.floor(lines / 10);
    if (!chDef && addEnergy(abil, cleared) && abil.energy >= ABILITY_CONFIG.maxEnergy) {
      playSound("energyFull");
      notify(m.notices.energyFull);
    }
    if (cleared === 4) {
      next = makePiece(12);
      notify(m.notices.tetris1x1);
    }
    const milestones = Math.floor(lines / POWERUP_CONFIG.everyLines) - Math.floor(before / POWERUP_CONFIG.everyLines);
    for (let i = 0; i < milestones; i++) if (Math.random() < POWERUP_CONFIG.spawnChance) grant(rollPowerUp());
    return cleared;
  }
  function floatText(text: string, color: string, row: number, size = 14) {
    effects.push({ kind: "text", text, color, size, x: (COLS * BLOCK) / 2, y: 220 + row * 30, t: 0, dur: 1500 });
  }
  function feedback(ev: ScoreEvent) {
    if (!ev.cleared) {
      if (ev.tspin !== "none") floatText(ev.title, palette.colors[3], 0);
      playSound(ev.tspin !== "none" ? "tspin" : "lock");
      return;
    }
    let row = 0;
    floatText(ev.title, palette.ink, row++, 18);
    if (ev.b2bApplied) floatText(m.canvas.backToBack, palette.colors[2], row++);
    if (ev.multiplier >= 2) floatText(m.canvas.combo(ev.multiplier), palette.accent, row++);
    if (ev.perfect) floatText(m.canvas.perfectClear, palette.colors[2], row++, 18);
    floatText(`+${formatNumber(ev.points, messages.numberLocale)}`, palette.colors[4], row);
    playSound(`clear${Math.min(ev.cleared, 4)}`);
    if (ev.multiplier >= 2) playSound("combo", 1 + 0.08 * (ev.multiplier - 2));
    if (ev.tspin !== "none") {
      playSound("tspin");
      effects.push({ kind: "flash", color: palette.colors[3], t: 0, dur: 600 });
    }
    if (ev.b2bApplied) {
      playSound("b2b");
      effects.push({ kind: "frame", color: palette.colors[2], t: 0, dur: 1200 });
    }
    if (ev.perfect) {
      playSound("perfect");
      effects.push({ kind: "flash", color: palette.colors[2], t: 0, dur: 900 });
      shake = 500;
    }
  }
  function lockPiece() {
    const tspin = detectTSpin(board, current, lastWasRotation, ROWS, COLS);
    const lockLevel = level; // el nivel de la jugada es el anterior a limpiar
    const snap: Snapshot | null = chDef
      ? null
      : {
          board: board.map((row) => [...row]), score, lines, level, scoreState: { ...scoreState },
          type: current.type, holdUsed: abil.holdUsed, energyBefore: abil.energy, energyGain: 0,
        };
    current.shape.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell && current.y + r >= 0) board[current.y + r][current.x + c] = cell;
      }),
    );
    lockFlash = 250;
    const cleared = clearLines();
    if (snap) snap.energyGain = abil.energy - snap.energyBefore;
    abil.snapshot = snap;
    abil.holdUsed = false;
    abil.undoneThisPiece = false;
    if (chDef && chLevel) chDef.onLock?.(chState, { cleared, lines, board }, chLevel, api);
    const ev = scoreLock(scoreState, {
      cleared, tspin, level: lockLevel, boardEmpty: board.every((row) => row.every((v) => !v)),
    });
    addScore(ev.points);
    feedback(ev);
    if (checkChallenge()) return;
    spawn();
  }
  // ── Movimiento ─────────────────────────────────────────────────────────────
  function move(dx: number) {
    if (collides(current.shape, current.x + dx, current.y)) return;
    current.x += dx;
    lastWasRotation = false;
  }
  function rotate() {
    const dir = (chDef && chLevel && chDef.rotateDir?.(chState, chLevel)) || 1;
    const shape = dir < 0 ? rotateCW(rotateCW(rotateCW(current.shape))) : rotateCW(current.shape);
    const kick = KICKS.find((k) => !collides(shape, current.x + k, current.y));
    if (kick === undefined) return;
    current.shape = shape;
    current.x += kick;
    lastWasRotation = true;
  }
  function ghostY() {
    let y = current.y;
    while (!collides(current.shape, current.x, y + 1)) y++;
    return y;
  }
  // Baja una fila o, si no puede, fija la pieza. Devuelve si bajó.
  function step() {
    if (collides(current.shape, current.x, current.y + 1)) {
      lockPiece();
      return false;
    }
    current.y++;
    lastWasRotation = false;
    return true;
  }
  function hardDrop() {
    const y = ghostY();
    addScore(scoreDrop(y - current.y, true));
    if (y > current.y) lastWasRotation = false;
    current.y = y;
    lockPiece();
  }
  function hold() {
    if (chDef || aim) return;
    if (abil.holdUsed) return notify(m.notices.holdUsed);
    const type = current.type;
    if (abil.held === null) {
      abil.held = type;
      spawn();
    } else {
      const piece = makePiece(abil.held);
      if (collides(piece.shape, piece.x, piece.y)) return notify(m.notices.noSpace);
      abil.held = type;
      current = piece;
      lastWasRotation = false;
    }
    abil.holdUsed = true;
    playSound("ability");
  }
  function burst(cells: { r: number; c: number }[], color: string) {
    for (const { r, c } of cells) {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 0.18 * (0.4 + Math.random());
        effects.push({
          kind: "particle", x: (c + 0.5) * BLOCK, y: (r + 0.5) * BLOCK, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.05,
          size: 2 + Math.random() * 3, color, t: 0, dur: 500 + Math.random() * 300,
        });
      }
    }
  }
  function applyPowerUp(slot: number, target: Target) {
    const def = inventory[slot];
    const res = applySafely(board, def, target);
    if (!res) return notify(m.notices.cannotApply);
    if (!res.cells.length && !res.durationMs) return notify(m.notices.noEffect(powerupText(def.id).name));
    const count = (b: number[][]) => b.reduce((n, row) => n + row.filter(Boolean).length, 0);
    const destroyed = count(board) - count(res.board);
    board = res.board;
    inventory.splice(slot, 1);
    if (destroyed > 0) addScore(destroyed * POWERUP_CONFIG.scorePerCell);
    if (res.durationMs) freeze = res.durationMs;
    notify(m.notices.used(powerupText(def.id).name));
    if (def.id === "bomb") {
      effects.push({ kind: "ring", x: (target.c! + 0.5) * BLOCK, y: (target.r! + 0.5) * BLOCK, size: BLOCK * 2.2, color: def.color, t: 0, dur: 450 });
      shake = 300;
    }
    if (def.id === "freeze") effects.push({ kind: "flash", color: def.color, t: 0, dur: 500 });
    else effects.push({ kind: "cells", cells: res.cells, color: def.color, t: 0, dur: 450 });
    burst(res.cells, def.color);
    lastWasRotation = false;
    if (!liftCurrent()) finish(false);
    playSound("powerup");
    const lockLevel = level;
    const cleared = clearLines(); // gravedad o rayo pueden completar líneas
    if (cleared) addScore(scoreClearOnly(cleared, lockLevel)); // sin tocar combo ni B2B
  }
  function activatePowerUp(slot: number) {
    const def = inventory[slot];
    if (!def) return;
    if (aim?.slot === slot) aim = null;
    else if (!def.target) applyPowerUp(slot, {});
    else aim = { slot, def, r: Math.floor(ROWS / 2), c: Math.floor(COLS / 2), axis: "row" };
  }
  function confirmAim() {
    if (!aim) return;
    const { slot, def, r, c, axis } = aim;
    if (def.target === "color" && !(board[r][c] >= 1 && board[r][c] <= 7)) return notify(m.notices.pickColor);
    aim = null;
    applyPowerUp(slot, def.target === "cell" ? { r, c } : def.target === "line" ? { axis, index: axis === "row" ? r : c } : { color: board[r][c] });
  }
  function aimCells() {
    if (!aim) return [];
    const { def, r, c, axis } = aim;
    const all = board.flatMap((row, y) => row.map((v, x) => ({ r: y, c: x, v })));
    if (def.target === "cell") return all.filter((p) => Math.abs(p.r - r) <= 1 && Math.abs(p.c - c) <= 1);
    if (def.target === "line") return all.filter((p) => (axis === "row" ? p.r === r : p.c === c));
    const color = board[r][c];
    return color >= 1 && color <= 7 ? all.filter((p) => p.v === color) : [];
  }
  // ── Habilidades ────────────────────────────────────────────────────────────
  // Devolver false cancela la activación y no gasta energía.
  const abilities: Record<AbilityId, () => boolean> = {
    lookahead: () => true,
    slow: () => true,
    swap() {
      let piece: Piece;
      do piece = randomPiece();
      while (piece.type === current.type);
      piece.x = Math.max(0, Math.min(current.x, COLS - piece.shape[0].length));
      for (let y = current.y; y >= current.y - piece.shape.length; y--) {
        if (collides(piece.shape, piece.x, y)) continue;
        piece.y = y;
        current = piece;
        lastWasRotation = false;
        return true;
      }
      notify(m.notices.noSpaceSwap);
      return false;
    },
    undo() {
      const s = abil.snapshot!;
      ({ board, score, lines, level, scoreState } = s);
      abil.holdUsed = s.holdUsed;
      abil.energy = Math.max(0, abil.energy - s.energyGain);
      queue.unshift(next);
      queue.pop();
      next = makePiece(current.type);
      current = makePiece(s.type);
      abil.snapshot = null;
      abil.undoneThisPiece = true;
      lastWasRotation = false;
      lockFlash = 0;
      dropAccum = 0;
      return true;
    },
  };
  function selectAbility(id: AbilityId) {
    const def = ABILITY_BY_ID[id];
    const why = canActivate(abil, id, { aiming: aim !== null, gameOver }, m);
    if (why) {
      notify(why.toUpperCase());
      playSound("lock");
      return;
    }
    if (!abilities[id]()) return;
    spendAbility(abil, id);
    notify(m.abilities[id].name.toUpperCase());
    effects.push({ kind: "frame", color: def.color, t: 0, dur: 600 });
    playSound("ability");
    closeAbilityMenu();
  }
  function openAbilityMenu() {
    if (chDef) return;
    if (aim) return notify(m.notices.finishAiming);
    abilityMenu = true;
  }
  function closeAbilityMenu() {
    abilityMenu = false;
    fresh.clear();
  }
  // ── Entrada ────────────────────────────────────────────────────────────────
  const active = () => running && !paused && !gameOver;
  function onKeyDown(e: KeyboardEvent) {
    if (!running || gameOver || e.ctrlKey || e.metaKey || e.altKey || isTextField(e.target)) return;
    unlockAudio();
    // P y Esc pausan la app, salvo que aquí haya algo que cerrar.
    if (e.code === "KeyP" || e.code === "Escape") {
      if (abilityMenu || (aim && e.code === "Escape")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.code === "Escape") {
          if (abilityMenu) closeAbilityMenu();
          else aim = null;
          dirty = true;
        }
      }
      return;
    }
    if (paused || !GAME_KEYS.has(e.code)) return;
    e.preventDefault();
    captured.add(e.code);
    if (!e.repeat) fresh.add(e.code);
    else if (!fresh.has(e.code)) return;
    const digit = e.code.startsWith("Digit") ? Number(e.code.slice(5)) : 0;
    if (e.code === "KeyM") {
      if (!e.repeat) toggleMute();
    } else if (abilityMenu) {
      if (e.code === "KeyQ") closeAbilityMenu();
      const def = ABILITIES.find((a) => a.key === digit);
      if (def) selectAbility(def.id);
    } else if (digit) {
      if (!e.repeat) activatePowerUp(digit - 1);
    } else if (aim) {
      if (e.code === "ArrowLeft") aim.c = Math.max(0, aim.c - 1);
      if (e.code === "ArrowRight") aim.c = Math.min(COLS - 1, aim.c + 1);
      if (e.code === "ArrowUp") aim.r = Math.max(0, aim.r - 1);
      if (e.code === "ArrowDown") aim.r = Math.min(ROWS - 1, aim.r + 1);
      if (e.code === "KeyR") aim.axis = aim.axis === "row" ? "col" : "row";
      if ((e.code === "Enter" || e.code === "Space") && !e.repeat) confirmAim();
    } else if (e.code === "ArrowLeft") move(-1);
    else if (e.code === "ArrowRight") move(1);
    else if (e.code === "ArrowDown") {
      if (step()) addScore(scoreDrop(1, false));
    } else if (!e.repeat) {
      if (e.code === "ArrowUp" || e.code === "KeyX") rotate();
      else if (e.code === "Space") hardDrop();
      else if (e.code === "KeyQ") openAbilityMenu();
      else if (HOLD_KEYS.includes(e.code)) hold();
    }
  }
  function onKeyUp(e: KeyboardEvent) {
    if (captured.delete(e.code)) e.preventDefault();
  }
  // Coordenadas lógicas del puntero.
  function point(e: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    const k = Math.min(rect.width / W, rect.height / H);
    return {
      x: (e.clientX - rect.left - (rect.width - W * k) / 2) / k,
      y: (e.clientY - rect.top - (rect.height - H * k) / 2) / k,
    };
  }
  function aimAt(x: number, y: number) {
    if (!aim) return;
    aim.c = Math.min(COLS - 1, Math.max(0, Math.floor((x - BOARD_X) / BLOCK)));
    aim.r = Math.min(ROWS - 1, Math.max(0, Math.floor(y / BLOCK)));
  }
  function onMouseMove(e: MouseEvent) {
    const { x, y } = point(e);
    aimAt(x, y);
  }
  function onClick(e: MouseEvent) {
    if (!active()) return;
    unlockAudio();
    const { x, y } = point(e);
    if (abilityMenu) {
      const i = ABILITIES.findIndex((_, n) => inside(abilityRect(n), x, y));
      if (i >= 0) selectAbility(ABILITIES[i].id);
      else closeAbilityMenu();
      return;
    }
    const slot = chDef ? -1 : [0, 1, 2].find((i) => inside(slotRect(i), x, y)) ?? -1;
    if (slot >= 0) activatePowerUp(slot);
    else if (aim) {
      aimAt(x, y);
      confirmAim();
    } else if (inside(ENERGY_RECT, x, y)) openAbilityMenu();
  }
  function onContextMenu(e: MouseEvent) {
    if (!aim) return;
    e.preventDefault();
    aim = null;
  }
  // ── Bucle ──────────────────────────────────────────────────────────────────
  function view(): View {
    const progress = chDef && chLevel ? chDef.progress(chState, chLevel, m.challenges) : null;
    return {
      board, current, next, gameOver, lockFlash, shake, freeze, effects, toasts, abilityMenu, inventory,
      ghostY: gameOver ? current.y : ghostY(),
      hideLocked: Boolean(chDef && chLevel && chDef.hideLocked?.(chState, chLevel)),
      aim: aim && { r: aim.r, c: aim.c, color: aim.def.color, hint: m.canvas.aimCancel(powerupText(aim.def.id).hint ?? ""), cells: aimCells() },
      aimSlot: aim?.slot ?? null,
      energy: abil.energy,
      timers: abil.timers,
      lookahead: abil.timers.lookahead > 0 ? queue : null,
      hold: abil.held === null ? null : makePiece(abil.held),
      holdUsed: abil.holdUsed,
      combo: Math.max(1, Math.min(scoreState.chain, SCORING_CONFIG.comboCap)),
      b2b: scoreState.b2b,
      challenge: progress && chDef && chLevel
        ? {
          ...progress,
          name: chText!.name,
          level: m.canvas.level(chIndex + 1, chText!.levels[chIndex]),
          badge: chDef.badge?.(chState, chLevel, m.challenges),
        }
        : null,
    };
  }
  function draw() {
    dirty = false;
    drawnWidth = canvas.width;
    drawnHeight = canvas.height;
    scale = Math.min(canvas.width / W, canvas.height / H);
    render(ctx, palette, view(), scale, m);
  }
  function emitStats() {
    if (sentStats?.score === score && sentStats.lines === lines && sentStats.level === level) return;
    sentStats = { score, lines, level };
    callbacks.onStats(sentStats);
  }
  function update(dt: number) {
    shake = Math.max(0, shake - dt);
    lockFlash = Math.max(0, lockFlash - dt);
    for (const e of effects) {
      e.t += dt;
      if (e.kind === "particle") {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
    }
    effects = effects.filter((e) => e.t < e.dur);
    for (const t of toasts) t.t -= dt;
    toasts = toasts.filter((t) => t.t > 0);
    if (gameOver || abilityMenu) return;
    if (chDef && chLevel) {
      chDef.onTick?.(chState, dt, chLevel, api);
      if (checkChallenge()) return;
    }
    if (freeze > 0) {
      freeze = Math.max(0, freeze - dt);
      dropAccum = 0;
    } else if (!aim) dropAccum += dt;
    tickAbilities(abil, dt);
    const interval = Math.max(100, 1000 - (level - 1) * 90);
    if (dropAccum >= interval * (abil.timers.slow > 0 ? ABILITY_CONFIG.slowFactor : 1)) {
      dropAccum = 0;
      step();
    }
  }
  // En pausa no se dibuja de forma continua: solo al pausar, al cambiar de tamaño o de tema y al cargar una fuente.
  function loop(ts: number) {
    frame = requestAnimationFrame(loop);
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
    lastTime = ts;
    if (!paused) update(dt);
    if (!paused || dirty || canvas.width !== drawnWidth || canvas.height !== drawnHeight) draw();
    emitStats();
    if (gameOver && !gameOverSent) {
      gameOverSent = true;
      callbacks.onGameOver(score, outcome);
    }
  }
  function stopLoop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
  }
  const repaint = () => {
    dirty = true;
  };
  document.fonts.addEventListener("loadingdone", repaint);
  // En captura: así P y Esc llegan aquí antes que la pausa de la app.
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("contextmenu", onContextMenu);
  return {
    start() {
      stopLoop();
      board = Array.from({ length: ROWS }, emptyRow);
      score = 0;
      lines = 0;
      level = startLevel;
      dropAccum = 0;
      scoreState = createScoreState();
      abil = createAbilityState<Snapshot>();
      inventory = [];
      effects = [];
      toasts = [];
      aim = null;
      freeze = shake = lockFlash = 0;
      abilityMenu = gameOver = gameOverSent = false;
      outcome = undefined;
      sentStats = null;
      next = randomPiece();
      queue = Array.from({ length: ABILITY_CONFIG.lookaheadCount }, randomPiece);
      spawn();
      if (chDef && chLevel) {
        chState = chDef.setup?.(chLevel, api) ?? {};
        liftCurrent();
      }
      running = true;
      paused = false;
      emitStats();
      frame = requestAnimationFrame(loop);
    },
    pause() {
      paused = true;
      aim = null;
      dirty = true;
    },
    resume() {
      paused = false;
      fresh.clear();
    },
    refreshTheme() {
      palette = readPalette(canvas);
      dirty = true;
    },
    destroy() {
      stopLoop();
      running = false;
      document.fonts.removeEventListener("loadingdone", repaint);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("click", onClick);
      canvas.removeEventListener("contextmenu", onContextMenu);
    },
  };
}
