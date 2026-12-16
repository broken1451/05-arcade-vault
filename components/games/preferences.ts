import { useCallback, useSyncExternalStore } from "react";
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
function usePreference<T extends string>(key: string, values: readonly T[], fallback: T) {
  const saved = useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = values.find((v) => v === saved) ?? fallback;
  const select = useCallback((next: T) => write(key, next), [key]);
  return [value, select] as const;
}
// Los colores de cada tema están en app/globals.css; "neon" es el de la app.
export const SCREEN_THEMES = [
  { id: "neon", name: "Arcade" },
  { id: "light", name: "Claro" },
  { id: "lcd", name: "LCD" },
  { id: "amber", name: "Ámbar" },
  { id: "sunset", name: "Ocaso" },
] as const;
export const START_LEVELS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"] as const;
const THEME_IDS = SCREEN_THEMES.map((t) => t.id);
const SKIN_IDS = ["neon", "retro", "pastel", "pixel"] as const;
export const useScreenTheme = () => usePreference("av-screen-theme", THEME_IDS, "neon");
export const useSkin = () => usePreference("av-caida-skin", SKIN_IDS, "neon");
export const useStartLevel = () => usePreference("av-caida-start-level", START_LEVELS, "1");
