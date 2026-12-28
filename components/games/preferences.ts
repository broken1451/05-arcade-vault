import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_LANG, LANGS, MESSAGES } from "@/lib/i18n/dictionary";
// Preferencias del jugador guardadas en localStorage. El servidor siempre pinta el valor por defecto.
const listeners = new Set<() => void>();
const memory = new Map<string, string>(); // sin almacenamiento, duran lo que la pestaña
function read(key: string) {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}
function write(key: string, value: string) {
  memory.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // se queda en memoria
  }
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function usePreference<T extends string>(key: string, values: readonly T[], fallback: T) {
  const saved = useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = values.find((v) => v === saved) ?? fallback;
  const select = useCallback((next: T) => write(key, next), [key]);
  return [value, select] as const;
}
// Los colores de cada tema están en app/globals.css; "neon" es el de la app.
export const SCREEN_THEME_IDS = ["neon", "light", "lcd", "amber", "sunset"] as const;
export const START_LEVELS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"] as const;
export const SKIN_IDS = ["neon", "retro", "pastel", "pixel"] as const;
export const useScreenTheme = () => usePreference("av-screen-theme", SCREEN_THEME_IDS, "neon");
export const useSkin = () => usePreference("av-caida-skin", SKIN_IDS, "neon");
const BLOQUE_BUSTER_SKIN_IDS = ["classic", "neon", "retro"] as const;
export const useBloqueBusterSkin = () =>
  usePreference("av-bloque-buster-skin", BLOQUE_BUSTER_SKIN_IDS, "classic");
const SERPENTINA_SKIN_IDS = ["classic", "neon", "retro"] as const;
export const useSerpentinaSkin = () =>
  usePreference("av-serpentina-skin", SERPENTINA_SKIN_IDS, "classic");
const ASTEROIDES_SKIN_IDS = ["classic", "neon", "retro"] as const;
export const useAsteroidesSkin = () =>
  usePreference("av-asteroides-skin", ASTEROIDES_SKIN_IDS, "classic");
const RANARIA_SKIN_IDS = ["classic", "neon", "retro"] as const;
export const useRanariaSkin = () =>
  usePreference("av-ranaria-skin", RANARIA_SKIN_IDS, "classic");
const GLOTON_SKIN_IDS = ["classic", "neon", "retro"] as const;
export const useGlotonSkin = () =>
  usePreference("av-gloton-skin", GLOTON_SKIN_IDS, "classic");
export const useStartLevel = () => usePreference("av-caida-start-level", START_LEVELS, "1");
export const useLang = () => usePreference("av-lang", LANGS, DEFAULT_LANG);
// Diccionario del idioma elegido. El servidor pinta siempre el idioma por defecto.
export function useMessages() {
  const [lang] = useLang();
  return MESSAGES[lang];
}
