import type { Messages } from "@/lib/i18n/dictionary";
// Sistema de habilidades cargables: lógica pura (sin DOM). El pegamento y el render viven en game.js.
// Para añadir una habilidad: entrada en ABILITIES {id, icon, color, cost, key, durationMs?} y su texto (name, desc) en el diccionario
// y un caso en `ABILITY_EFFECTS` (game.js). Las reglas anti-conflicto están en `canActivate`.
export const ABILITY_CONFIG = {
  maxEnergy: 100,
  energyByLines: [0, 8, 16, 24, 40],   // energía ganada según líneas limpiadas de una vez (1–4)
  slowFactor: 2.5,                      // multiplica el intervalo de caída durante «Tiempo lento»
  lookaheadCount: 5,
};
export type AbilityId = "lookahead" | "swap" | "slow" | "undo";
export interface Ability {
  id: AbilityId;
  icon: string;
  color: string;
  cost: number;
  key: number;
  durationMs?: number;
}
export const ABILITIES: Ability[] = [
  { id: 'lookahead', icon: '🔮', color: '#ba68c8', cost: 30, key: 1, durationMs: 20000 },
  { id: 'swap',      icon: '🔀', color: '#ffb74d', cost: 25, key: 2 },
  { id: 'slow',      icon: '🐢', color: '#4fc3f7', cost: 40, key: 3, durationMs: 10000 },
  { id: 'undo',      icon: '⏪', color: '#ef5350', cost: 50, key: 4 },
];
export const ABILITY_BY_ID = Object.fromEntries(ABILITIES.map(a => [a.id, a])) as Record<AbilityId, Ability>;
export function createAbilityState<Snapshot>() {
  return {
    energy: 0,
    timers: { lookahead: 0, swap: 0, slow: 0, undo: 0 },   // ms restantes de las habilidades temporales
    held: null as number | null,          // tipo de pieza guardada en HOLD (siempre disponible)
    holdUsed: false,       // ya se usó Hold con la pieza actual (se libera al aparecer la siguiente)
    snapshot: null as Snapshot | null,      // estado previo a la última colocación (lo gestiona game.js)
    undoneThisPiece: false,
  };
}
// Suma energía por líneas limpiadas; devuelve la energía realmente ganada.
export type AbilityState<Snapshot> = ReturnType<typeof createAbilityState<Snapshot>>;
export function addEnergy(state: AbilityState<unknown>, cleared: number) {
  const gain = ABILITY_CONFIG.energyByLines[Math.min(cleared, 4)] || 0;
  const before = state.energy;
  state.energy = Math.min(ABILITY_CONFIG.maxEnergy, state.energy + gain);
  return state.energy - before;
}
// null si se puede activar; si no, el motivo (texto para mostrar al jugador).
// ctx: { aiming, gameOver } — estado del juego que la lógica pura no conoce.
export function canActivate(
  state: AbilityState<unknown>,
  id: AbilityId,
  ctx: { aiming: boolean; gameOver: boolean },
  m: Messages["caida"],
) {
  const def = ABILITY_BY_ID[id];
  if (!def) return m.reasons.unknown;
  if (ctx.gameOver) return m.reasons.over;
  if (state.energy < def.cost) return m.reasons.energy;
  if (ctx.aiming) return m.reasons.aiming;
  if (def.durationMs && state.timers[id] > 0) return m.reasons.active(m.abilities[id].name);
  if (id === 'undo' && !state.snapshot) return m.reasons.nothingToUndo;
  if (id === 'swap' && state.undoneThisPiece) return m.reasons.swapAfterUndo;
  return null;
}
// Descuenta la energía y arranca el temporizador si la habilidad es temporal.
export function spendAbility(state: AbilityState<unknown>, id: AbilityId) {
  const def = ABILITY_BY_ID[id];
  state.energy = Math.max(0, state.energy - def.cost);
  if (def.durationMs) state.timers[id] = def.durationMs;
}
export function tickAbilities(state: AbilityState<unknown>, dt: number) {
  for (const k of Object.keys(state.timers) as AbilityId[]) state.timers[k] = Math.max(0, state.timers[k] - dt);
}
