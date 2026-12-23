// Datos de RANARIA: mundo, carriles, nenúfares y niveles. Las medidas van en píxeles lógicos.
export const WORLD_W = 800;
export const WORLD_H = 560;
export const TILE = 40;
export const ROW_PADS = 0; // orilla superior con los nenúfares
export const ROW_RIVER_TOP = 1;
export const ROW_RIVER_BOTTOM = 5;
export const ROW_MEDIAN = 6;
export const ROW_ROAD_TOP = 7;
export const ROW_ROAD_BOTTOM = 11;
export const ROW_START = 12;
export const ROW_HUD = 13; // cargas y barra de tiempo
export const START_X = 420;
export const LOOP_LENGTH = 1200;
export const LOOP_MIN_X = -200; // borde izquierdo mínimo de un objeto
export const START_LEVEL = 1;
export type Direction = 1 | -1; // 1 hacia la derecha, -1 hacia la izquierda
export interface Lane {
  row: number;
  dir: Direction;
  speed: number; // px/s en el nivel 1
  length: number;
  period: number; // separación fija entre objetos
  offset: number; // posición inicial del primer objeto dentro del bucle
}
export interface RoadLane extends Lane {
  color: string; // variable de app/globals.css
}
export const ROAD_LANES: readonly RoadLane[] = [
  // Utilitario
  {
    row: 11,
    dir: 1,
    speed: 60,
    length: 40,
    period: 300,
    offset: 0,
    color: "--yellow",
  },
  // Moto
  {
    row: 10,
    dir: -1,
    speed: 90,
    length: 40,
    period: 300,
    offset: 150,
    color: "--cyan",
  },
  // Camión
  {
    row: 9,
    dir: 1,
    speed: 70,
    length: 80,
    period: 400,
    offset: 80,
    color: "--violet",
  },
  // Bólido
  {
    row: 8,
    dir: -1,
    speed: 120,
    length: 40,
    period: 600,
    offset: 300,
    color: "--red",
  },
  // Furgoneta
  {
    row: 7,
    dir: 1,
    speed: 80,
    length: 60,
    period: 300,
    offset: 40,
    color: "--magenta",
  },
];
export const RIVER_LANES: readonly Lane[] = [
  { row: 5, dir: -1, speed: 50, length: 160, period: 300, offset: 0 },
  { row: 4, dir: 1, speed: 70, length: 120, period: 300, offset: 90 },
  { row: 3, dir: -1, speed: 60, length: 200, period: 400, offset: 200 },
  { row: 2, dir: 1, speed: 90, length: 120, period: 240, offset: 60 },
  { row: 1, dir: -1, speed: 55, length: 160, period: 300, offset: 150 },
];
// Centro en x de cada nenúfar.
export const PADS: readonly number[] = [80, 240, 400, 560, 720];
export interface Level {
  speed: number; // factor sobre la velocidad base de los carriles
  logTrim: number; // px que se recortan a cada tronco
  time: number; // segundos de reloj por rana
  siren: boolean;
  sinking: number; // troncos que se hunden: 0, 2 o 3
}
export const LEVELS: readonly Level[] = [
  { speed: 1, logTrim: 0, time: 30, siren: false, sinking: 0 },
  { speed: 1.1, logTrim: 0, time: 28, siren: false, sinking: 0 },
  { speed: 1.2, logTrim: 20, time: 27, siren: true, sinking: 0 },
  { speed: 1.3, logTrim: 20, time: 26, siren: true, sinking: 2 },
  { speed: 1.4, logTrim: 20, time: 24, siren: true, sinking: 2 },
  { speed: 1.5, logTrim: 40, time: 23, siren: true, sinking: 2 },
  { speed: 1.6, logTrim: 40, time: 22, siren: true, sinking: 2 },
  { speed: 1.7, logTrim: 40, time: 20, siren: true, sinking: 2 },
  { speed: 1.75, logTrim: 40, time: 20, siren: true, sinking: 3 },
  { speed: 1.8, logTrim: 40, time: 20, siren: true, sinking: 3 },
  { speed: 1.85, logTrim: 40, time: 20, siren: true, sinking: 3 },
  { speed: 1.9, logTrim: 40, time: 20, siren: true, sinking: 3 },
];
