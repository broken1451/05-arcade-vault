// Los cuatro espectros de GLOTÓN: conductas, grietas, descanso, espanto y colisiones (spec 19).
import * as C from "@/lib/gloton/config";
import * as M from "@/lib/gloton/mazes";
export type SpecterKind = "sabueso" | "trampero" | "portero" | "vigia";
// En su orden de salida, cada uno con su grieta.
const ROSTER: readonly { kind: SpecterKind; crack: C.Cell }[] = [
  { kind: "sabueso", crack: [1, 1] },
  { kind: "trampero", crack: [23, 1] },
  { kind: "portero", crack: [23, 15] },
  { kind: "vigia", crack: [1, 15] },
];
// Las 8 casillas de la plaza que ronda el PORTERO, en círculo.
const PLAZA: readonly C.Cell[] = [
  [11, 7],
  [12, 7],
  [13, 7],
  [13, 8],
  [13, 9],
  [12, 9],
  [11, 9],
  [11, 8],
];
export interface Specter extends M.Mover {
  kind: SpecterKind;
  crack: C.Cell;
  // held: aún no ha salido. eaten: devorado, esperando reaparecer.
  mode: "held" | "out" | "eaten";
  frightened: boolean;
  stun: number; // s de aturdimiento que quedan
  respawn: number; // s que le faltan para reaparecer
  charge: number; // s de carga del VIGÍA que quedan
  patrol: number; // casilla de la plaza a la que va el PORTERO
}
// Lo que los espectros saben de la partida.
export interface SpecterView {
  open: M.IsOpen;
  creature: M.Mover;
  belly: number;
}
export function createPack() {
  let spec = C.LEVELS[0];
  let list: Specter[] = [];
  let released = 0;
  let releaseIn = 0; // s
  let fright = 0; // s de espanto que quedan
  let chain = 0; // devorados con la píldora actual
  let restIn = C.REST_EVERY; // s hasta el siguiente descanso
  let resting = 0; // s de descanso que quedan
  let time = 0; // s de juego, para el rastro
  let trail: { at: number; col: number; row: number }[] = [];
  // Casilla en la que estaba la criatura hace HOUND_DELAY, si ya hay rastro.
  let scent: { col: number; row: number } | null = null;
  function place(s: Specter) {
    s.col = s.crack[0];
    s.row = s.crack[1];
    s.t = 0;
    s.dir = M.RIGHT;
    s.frightened = false;
    s.stun = 0;
    s.charge = 0;
  }
  function reset(level: C.LevelSpec) {
    spec = level;
    list = ROSTER.map(({ kind, crack }) => ({
      kind,
      crack,
      col: crack[0],
      row: crack[1],
      dir: M.RIGHT,
      t: 0,
      mode: "held",
      frightened: false,
      stun: 0,
      respawn: 0,
      charge: 0,
      patrol: 0,
    }));
    released = 0;
    releaseIn = 0;
    fright = 0;
    chain = 0;
    restIn = C.REST_EVERY;
    resting = 0;
    time = 0;
    trail = [];
    scent = null;
  }
  // Línea recta sin paredes.
  function sees(s: Specter, view: SpecterView) {
    const [col, row] = M.tileOf(s);
    const [toCol, toRow] = M.tileOf(view.creature);
    if (col !== toCol && row !== toRow) return false;
    const dx = Math.sign(toCol - col);
    const dy = Math.sign(toRow - row);
    for (let c = col, r = row; c !== toCol || r !== toRow; c += dx, r += dy)
      if (!view.open(c + dx, r + dy)) return false;
    return true;
  }
  function follow(view: SpecterView) {
    const [col, row] = M.tileOf(view.creature);
    const last = trail.at(-1);
    if (!last || last.col !== col || last.row !== row)
      trail.push({ at: time, col, row });
    while (trail.length && trail[0].at <= time - C.HOUND_DELAY) {
      // La última casilla anterior al plazo es donde estaba entonces.
      scent = trail[0];
      if (trail.length === 1 || trail[1].at > time - C.HOUND_DELAY) break;
      trail.shift();
    }
  }
  // Avanza los temporizadores. Devuelve true si el VIGÍA empieza a cargar.
  function tick(dt: number, view: SpecterView) {
    time += dt;
    follow(view);
    if (released < list.length) {
      releaseIn -= dt;
      if (releaseIn <= 0) {
        list[released++].mode = "out";
        releaseIn += spec.release;
      }
    }
    for (const s of list) {
      s.stun = Math.max(0, s.stun - dt);
      if (s.mode !== "eaten") continue;
      s.respawn -= dt;
      if (s.respawn > 0) continue;
      place(s);
      s.mode = "out";
    }
    if (fright > 0) {
      fright = Math.max(0, fright - dt);
      if (fright === 0) for (const s of list) s.frightened = false;
    } else if (resting > 0) {
      resting = Math.max(0, resting - dt);
    } else {
      restIn -= dt;
      if (restIn <= 0) {
        resting = C.REST_TIME;
        restIn = C.REST_EVERY;
      }
    }
    let charged = false;
    for (const s of list) {
      if (s.kind !== "vigia") continue;
      const before = s.charge;
      s.charge = Math.max(0, s.charge - dt);
      if (s.mode !== "out" || s.frightened || s.stun > 0 || resting > 0)
        s.charge = 0;
      else if (sees(s, view)) {
        charged = before === 0;
        s.charge = C.LOOKOUT_MEMORY;
      }
    }
    return charged;
  }
  // Casilla a la que quiere ir; null si deambula al azar.
  function target(s: Specter, view: SpecterView): C.Cell | null {
    if (resting > 0) return null;
    const creature = M.tileOf(view.creature);
    switch (s.kind) {
      case "sabueso":
        if (view.belly >= C.HOUND_DIRECT_BELLY) return creature;
        return scent ? [scent.col, scent.row] : C.DEN;
      case "trampero": {
        const near = M.distances(view.open, ...creature);
        if (near[M.cellIndex(s.col, s.row)] <= C.TRAPPER_CLOSE) return creature;
        return crossroad(view);
      }
      case "portero": {
        if (view.belly >= C.KEEPER_BELLY) return midway(view);
        const [col, row] = PLAZA[s.patrol];
        if (s.col === col && s.row === row)
          s.patrol = (s.patrol + 1) % PLAZA.length;
        return PLAZA[s.patrol];
      }
      case "vigia":
        return s.charge > 0 ? creature : null;
    }
  }
  // Siguiente cruce de 3 o más salidas siguiendo el pasillo de la criatura.
  function crossroad(view: SpecterView): C.Cell {
    let [col, row] = M.tileOf(view.creature);
    let dir = view.creature.dir;
    for (let i = 0; i < C.TRAPPER_LOOKAHEAD; i++) {
      const exits = M.DIRS.filter(
        (d) => !M.isReverse(d, dir) && view.open(col + d.x, row + d.y),
      );
      if (!exits.length) break;
      dir = exits.includes(dir) ? dir : exits[0];
      col += dir.x;
      row += dir.y;
      if (M.DIRS.filter((d) => view.open(col + d.x, row + d.y)).length >= 3)
        break;
    }
    return [col, row];
  }
  // Punto medio del camino más corto entre la criatura y la madriguera.
  function midway(view: SpecterView): C.Cell {
    const toDen = M.distances(view.open, ...C.DEN);
    let [col, row] = M.tileOf(view.creature);
    const steps = Math.floor(toDen[M.cellIndex(col, row)] / 2);
    for (let i = 0; i < steps; i++) {
      const next = toDen[M.cellIndex(col, row)] - 1;
      const d = M.DIRS.find(
        (d) => toDen[M.cellIndex(col + d.x, row + d.y)] === next,
      );
      if (!d) break;
      col += d.x;
      row += d.y;
    }
    return [col, row];
  }
  // En el centro de cada casilla. No da media vuelta si tiene otra salida.
  function decide(s: Specter, view: SpecterView) {
    const open = M.DIRS.filter((d) => view.open(s.col + d.x, s.row + d.y));
    const ahead = open.filter((d) => !M.isReverse(d, s.dir));
    const exits = ahead.length ? ahead : open;
    if (!exits.length) return false;
    const goal = s.frightened ? M.tileOf(view.creature) : target(s, view);
    if (!goal) {
      s.dir = exits[Math.floor(Math.random() * exits.length)];
      return true;
    }
    // Sin pasar por donde está, para que el camino no dé media vuelta.
    let dist = M.distances(
      view.open,
      goal[0],
      goal[1],
      s.frightened ? -1 : M.cellIndex(s.col, s.row),
    );
    if (exits.every((d) => dist[M.cellIndex(s.col + d.x, s.row + d.y)] < 0))
      dist = M.distances(view.open, goal[0], goal[1]);
    // Huyendo busca la mayor distancia; persiguiendo, la menor. Los empates, por orden de DIRS.
    let best = exits[0];
    let bestScore = -Infinity;
    for (const d of exits) {
      const value = dist[M.cellIndex(s.col + d.x, s.row + d.y)];
      const score =
        value < 0 ? -Infinity : s.frightened ? value : -Number(value);
      if (score > bestScore) {
        best = d;
        bestScore = score;
      }
    }
    s.dir = best;
    return true;
  }
  function speed(s: Specter) {
    if (s.frightened) return spec.specterSpeed * C.FRIGHT_SPEED_FACTOR;
    return spec.specterSpeed * (s.charge > 0 ? C.LOOKOUT_CHARGE_FACTOR : 1);
  }
  function move(dt: number, view: SpecterView) {
    for (const s of list) {
      if (s.mode !== "out" || s.stun > 0) continue;
      let left = speed(s) * dt;
      while (left > 0) {
        if (s.t === 0 && !decide(s, view)) break;
        const advance = Math.min(left, C.TILE - s.t);
        s.t += advance;
        left -= advance;
        if (s.t >= C.TILE) {
          s.col += s.dir.x;
          s.row += s.dir.y;
          s.t = 0;
        }
      }
    }
  }
  // Los que están en el laberinto se espantan y dan media vuelta.
  function frighten() {
    fright = spec.fright;
    chain = 0;
    for (const s of list) {
      if (s.mode !== "out") continue;
      s.frightened = true;
      s.stun = 0; // la píldora anula el aturdimiento
      s.charge = 0;
      M.reverse(s);
    }
  }
  // Aturde a los que estén a BURP_RANGE casillas o menos por pasillos. A los espantados no.
  function stun(view: SpecterView) {
    const near = M.distances(view.open, ...M.tileOf(view.creature));
    for (const s of list) {
      if (s.mode !== "out" || s.frightened) continue;
      const distance = near[M.cellIndex(...M.tileOf(s))];
      if (distance < 0 || distance > C.BURP_RANGE) continue;
      s.stun = C.STUN_TIME;
      s.charge = 0;
    }
  }
  // Devuelve los puntos que vale.
  function devour(s: Specter) {
    s.mode = "eaten";
    s.frightened = false;
    s.respawn = C.SPECTER_RESPAWN_TIME;
    const last = C.DEVOUR_POINTS.length - 1;
    return C.DEVOUR_POINTS[Math.min(chain++, last)];
  }
  const touching = (creature: M.Mover) => {
    const x = M.centerX(creature);
    const y = M.centerY(creature);
    return list.filter(
      (s) =>
        s.mode === "out" &&
        Math.hypot(M.centerX(s) - x, M.centerY(s) - y) < C.CONTACT_DIST,
    );
  };
  return {
    reset,
    tick,
    move,
    frighten,
    stun,
    devour,
    touching,
    get list(): readonly Specter[] {
      return list;
    },
    get fright() {
      return fright;
    },
    get maxSpeed() {
      return spec.specterSpeed * C.LOOKOUT_CHARGE_FACTOR;
    },
  };
}
