// Constantes y oleadas de INVASORES (SPEC 15).
// Mundo lógico
export const WORLD_W = 800;
export const WORLD_H = 600;
export const MAX_DT = 50; // ms
// Fondo
export const STAR_COUNT = 40;
export const STAR_ALPHA_MIN = 0.25;
export const STAR_ALPHA_MAX = 0.6;
// Línea de suelo
export const GROUND_Y = 580;
export const GROUND_H = 2;
export const GROUND_ALPHA = 0.5;
// Oleada inicial. Se puede subir temporalmente para probar oleadas altas.
export const START_WAVE: number = 1;
export interface FormationWave {
  kind: "formacion";
  oy: number; // y inicial de la formación
  base: number; // base del intervalo entre pasos, en ms
  bombSpeed: number; // px/s
  maxBombs: number;
  bombInterval: number; // ms
  blindados: boolean; // la fila 0 aguanta dos impactos
}
export interface BossWave {
  kind: "jefe";
  hp: number;
  speed: number; // px/s
  fanInterval: number; // ms entre abanicos
  bombSpeed: number; // px/s
  capsuleAt: number[]; // suelta una cápsula al bajar a estas vidas
  points: number;
}
export type Wave = FormationWave | BossWave;
const formation = (
  oy: number,
  base: number,
  bombSpeed: number,
  maxBombs: number,
  bombInterval: number,
  blindados = false,
): Wave => ({
  kind: "formacion",
  oy,
  base,
  bombSpeed,
  maxBombs,
  bombInterval,
  blindados,
});
const boss = (
  hp: number,
  speed: number,
  fanInterval: number,
  bombSpeed: number,
  capsuleAt: number[],
  points: number,
): Wave => ({
  kind: "jefe",
  hp,
  speed,
  fanInterval,
  bombSpeed,
  capsuleAt,
  points,
});
// El índice 0 es la oleada 1. La partida acaba al vencer la última.
export const WAVES: Wave[] = [
  formation(64, 560, 220, 2, 1100),
  formation(78, 535, 234, 2, 1030),
  formation(92, 510, 248, 2, 960),
  formation(106, 485, 262, 3, 890),
  boss(16, 110, 1500, 230, [11, 6], 5000),
  formation(134, 435, 290, 3, 750, true),
  formation(134, 410, 304, 4, 680, true),
  formation(134, 385, 318, 4, 610, true),
  formation(134, 360, 332, 4, 540, true),
  boss(24, 150, 1200, 260, [16, 8], 10_000),
  formation(134, 310, 360, 5, 450, true),
  formation(134, 300, 360, 5, 450, true),
  formation(134, 300, 360, 5, 450, true),
  formation(134, 300, 360, 5, 450, true),
  boss(32, 190, 950, 290, [22, 11], 15_000),
];
// Duración de los estados, en ms
export const WAIT_TIME = 800;
export const BETWEEN_TIME = 1200;
export const FINAL_TIME = 1000;
// Cañón
export const CANNON_W = 48;
export const CANNON_H = 20;
export const CANNON_Y = 544; // borde superior
export const CANNON_SPEED = 320; // px/s
export const CANNON_MIN_X = 24;
export const CANNON_MAX_X = 776;
// Disparo del jugador
export const SHOT_W = 4;
export const SHOT_H = 14;
export const SHOT_Y = 530;
export const SHOT_SPEED = 720; // px/s
export const MAX_SHOTS = 1;
export const SUBSTEP = 6; // px como máximo por subpaso
// Formación
export const COLS = 11;
export const ROWS = 5;
export const CELL_W = 48;
export const CELL_H = 36;
export const INVADER_W = 33;
export const INVADER_H = 24;
export const INVADER_DX = 7;
export const INVADER_DY = 6;
export const PIXEL = 3;
export const FORMATION_X = 136;
export const STEP_X = 12;
export const STEP_DOWN = 24;
export const MIN_STEP_INTERVAL = 70; // ms
export const EDGE_LEFT = 20;
export const EDGE_RIGHT = 780;
export const FLASH_TIME = 220; // ms
// Puntuación
export const ROW_POINTS = [30, 20, 20, 10, 10]; // por fila, antes de multiplicar por la oleada
export const WAVE_BONUS = 200; // por número de oleada
export const MAX_SCORE = 1_000_000;
// Partida
export const START_LIVES = 3;
// Bombas de los invasores
export const BOMB_W = 4;
export const BOMB_H = 14;
export const AIM_CHANCE = 0.35; // columna más cercana al cañón
export const BOMB_JITTER_MIN = 0.8; // fracción del intervalo
export const BOMB_JITTER_RANGE = 0.4;
// Vidas e invasión
export const IMPACT_TIME = 1000; // ms
export const INVULNERABLE_TIME = 1500; // ms
export const BLINK_TIME = 100; // ms
export const EXPLOSION_TIME = 1000; // ms
export const INVASION_Y = 536;
// Búnkeres
export const BUNKER_XS = [67, 267, 467, 667]; // borde izquierdo de cada uno
export const BUNKER_Y = 470; // borde superior
export const BUNKER_COLS = 11;
export const BUNKER_ROWS = 8;
export const BUNKER_CELL = 6;
export const EROSION_ROWS = 2; // la de impacto y la siguiente en el sentido del movimiento
export const EROSION_SIDE = 1; // columnas a cada lado de la de impacto
// Celdas que no existen, como [fila, columna]
export const BUNKER_CORNERS = [
  [0, 0],
  [0, 1],
  [1, 0],
  [0, 9],
  [0, 10],
  [1, 10],
];
export const BUNKER_NOTCH = { fromRow: 5, fromCol: 4, toCol: 6 };
// Nave nodriza (UFO)
export const UFO_W = 60;
export const UFO_H = 24;
export const UFO_Y = 40; // borde superior
export const UFO_SPEED = 150; // px/s
export const UFO_MIN_ALIVE = 8; // invasores vivos para que aparezca
export const UFO_PER_WAVE = 2;
export const UFO_FIRST_DELAY = [12_000, 18_000]; // ms desde que empieza la oleada
export const UFO_NEXT_DELAY = [14_000, 20_000]; // ms desde que desaparece la anterior
export const UFO_FLASH_TIME = 300; // ms
export const UFO_POINTS = 100; // por número de oleada
export const UFO_FIRST_SHOT_POINTS = 300;
export const LIFE_BONUS = 2000; // por vida restante al ganar
// Sonidos repetidos
export const UFO_BEEP_TIME = 160; // ms
// Invasores blindados
export const ARMORED_POINTS = 60; // por número de oleada, en lugar de los de la fila 0
// Cápsulas
export const CAPSULE_W = 24;
export const CAPSULE_H = 16;
export const CAPSULE_SPEED = 110; // px/s
export const CAPSULE_CYCLE = ["rafaga", "escudo", "reparacion"] as const;
// Ráfaga
export const BURST_TIME = 12_000; // ms
export const BURST_SHOTS = 3;
export const BURST_COOLDOWN = 180; // ms entre disparos
export const BURST_WARNING = 2000; // ms finales con parpadeo
export const BURST_CANNON_DX = 12; // px desde el centro
// Escudo
export const SHIELD_RADIUS = 34;
export const SHIELD_WIDTH = 2;
// Jefes
export const BOSS_W = 120;
export const BOSS_Y = 70; // borde superior del puente
export const BOSS_BRIDGE_W = 64;
export const BOSS_BRIDGE_H = 16;
export const BOSS_HULL_H = 28;
export const BOSS_MIN_X = 70; // centro
export const BOSS_MAX_X = 730;
export const BOSS_WINDOW_W = 12;
export const BOSS_WINDOW_H = 8;
export const BOSS_WINDOW_GAP = 32; // entre ventanas
export const BOSS_HIT_TIME = 80; // ms en blanco tras un impacto
export const BOSS_BAR_Y = 62;
export const BOSS_BAR_H = 4;
export const BOSS_BAR_ALPHA = 0.4; // vida perdida
export const BOSS_FAN_ANGLES = [-18, 0, 18]; // grados respecto a la vertical
export const BOSS_BOMB_EXIT = 10; // px fuera del campo antes de borrarla
export const BOSS_BEAT_TIME = 700; // ms entre latidos
export const BOSS_BOOM_TIME = 1200; // ms
export const MAX_LIVES = 5;
