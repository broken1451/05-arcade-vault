// Constantes y tabla de niveles de GLOTÓN (spec 19). Sin estado ni acceso a window.
export const WORLD_W = 800;
export const WORLD_H = 600;
export const COLS = 25;
export const ROWS = 17;
export const TILE = 32;
export const MAZE_TOP = 28; // borde superior del laberinto en el mundo lógico
export const MAX_DT = 0.05; // s
export const MAX_STEP = 8; // px de avance máximo por paso de simulación
export const CONTACT_DIST = 20; // px entre centros
// Casillas como [columna, fila], desde [0, 0] arriba a la izquierda.
export type Cell = readonly [col: number, row: number];
export const DEN: Cell = [12, 8]; // madriguera
export const START_LIVES = 3;
export const EXTRA_LIFE_LEVEL = 4; // al limpiarlo se gana una vida
export const MAX_LEVEL = 8;
export const MAX_SCORE = 1_000_000;
// Duraciones en segundos.
export const DEATH_TIME = 1.2;
export const LEVEL_TIME = 1.5;
export const DIGEST_FX_TIME = 0.4;
export const FRIGHT_BLINK_TIME = 2;
export const SPECTER_RESPAWN_TIME = 4;
export const SPECTER_RESPAWN_BLINK_TIME = 1;
export const REST_EVERY = 24; // cada cuánto descansan los espectros
export const REST_TIME = 4;
// Barriga.
export const BELLY_MAX = 40;
export const BELLY_PER_PELLET = 1;
export const BELLY_PER_SPECTER = 5;
// Tramos de la barriga, de menor a mayor. `min` es el número de bocados en el que empieza cada uno.
export const BELLY_TIERS = [
  { min: 0, multiplier: 1, speed: 160, radius: 11, sparks: 6 },
  { min: 10, multiplier: 2, speed: 147, radius: 12.5, sparks: 12 },
  { min: 20, multiplier: 3, speed: 134, radius: 14, sparks: 18 },
  { min: 30, multiplier: 4, speed: 122, radius: 15.5, sparks: 24 },
] as const;
export type BellyTier = (typeof BELLY_TIERS)[number];
export function bellyTier(belly: number): BellyTier {
  let tier: BellyTier = BELLY_TIERS[0];
  for (const t of BELLY_TIERS) if (belly >= t.min) tier = t;
  return tier;
}
// Puntuación.
export const PELLET_POINTS = 5;
export const PILL_POINTS = 25;
export const DEVOUR_POINTS = [100, 250, 450, 700] as const; // con la misma píldora
export const DIGEST_POINTS = 5; // por bocado y multiplicador
export const LEVEL_POINTS = 500; // por número de nivel
export const LIFE_POINTS = 2000; // por vida restante al ganar
// Espectros.
export const FRIGHT_SPEED_FACTOR = 0.6;
export const HOUND_DELAY = 1.5; // s de rastro que sigue el SABUESO
export const HOUND_DIRECT_BELLY = 20; // con esta barriga va a la casilla actual
export const TRAPPER_LOOKAHEAD = 12; // casillas
export const TRAPPER_CLOSE = 3; // casillas
export const KEEPER_BELLY = 10; // con esta barriga se interpone
export const LOOKOUT_CHARGE_FACTOR = 1.15;
export const LOOKOUT_MEMORY = 1; // s de carga tras perder de vista
export interface LevelSpec {
  maze: 0 | 1;
  specterSpeed: number; // px/s
  fright: number; // s de espanto
  release: number; // s entre salidas de las grietas
  gates: number; // s entre cambios de compuertas; 0 si no hay
}
export const LEVELS: readonly LevelSpec[] = [
  { maze: 0, specterSpeed: 120, fright: 8, release: 4, gates: 0 },
  { maze: 1, specterSpeed: 126, fright: 7, release: 3.5, gates: 0 },
  { maze: 0, specterSpeed: 132, fright: 6.5, release: 3, gates: 8 },
  { maze: 1, specterSpeed: 136, fright: 6, release: 3, gates: 8 },
  { maze: 0, specterSpeed: 140, fright: 5, release: 2.5, gates: 7 },
  { maze: 1, specterSpeed: 144, fright: 4.5, release: 2, gates: 7 },
  { maze: 0, specterSpeed: 148, fright: 4, release: 2, gates: 6 },
  { maze: 1, specterSpeed: 152, fright: 3.5, release: 1.5, gates: 6 },
];
// Compuertas.
export const GATE_WARNING_TIME = 1.5; // s de parpadeo antes de cerrarse
// Eructo.
export const BURP_COST = 10; // bocados
export const BURP_RANGE = 4; // casillas por pasillos
export const BURP_COOLDOWN = 3;
export const BURP_FX_TIME = 0.3;
export const STUN_TIME = 2;
// Golosinas, en el orden de su ciclo.
export const TREATS = [
  { kind: "queso", points: 100 },
  { kind: "guindilla", points: 200 },
  { kind: "menta", points: 50 },
] as const;
export type TreatKind = (typeof TREATS)[number]["kind"];
export const TREAT_AT = [70, 140] as const; // bocados comidos en el nivel
export const TREAT_TIME = 9;
export const TREAT_BLINK_TIME = 2;
export const TREAT_MIN_DIST = 8; // casillas por pasillos
export const CHEESE_BELLY = 10;
export const CHILI_SPEED_FACTOR = 1.25;
export const CHILI_TIME = 5;
