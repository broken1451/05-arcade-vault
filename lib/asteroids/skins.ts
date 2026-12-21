// Skins de ASTEROIDES: solo cambian el dibujo; reglas, velocidad y puntos son del motor.
// Un color que empieza por "--" es una variable CSS de app/globals.css y la resuelve el motor.
export type SkinId = "classic" | "neon" | "retro";
export interface Palette {
  ship: string;
  flame: string;
  asteroid: string;
  spark: string; // balas y partículas
  powerUp: string;
  powerUpText: string; // texto "3x" sobre el power-up en los skins con relleno
}
export interface Skin {
  id: SkinId;
  name: string;
  background: string;
  colors: Palette;
  glow: number; // multiplicador del shadowBlur; 0 = sin brillo
  lineWidth: number;
  flat: boolean; // formas rellenas y cuadradas, sin trazo fino
}
export const SKINS: Record<SkinId, Skin> = {
  // Vectorial blanco sobre negro, como el arcade original
  classic: {
    id: "classic",
    name: "Clásico",
    background: "#000",
    colors: {
      ship: "#fff",
      flame: "#fff",
      asteroid: "#fff",
      spark: "#fff",
      powerUp: "#fff",
      powerUpText: "#fff",
    },
    glow: 0,
    lineWidth: 1.5,
    flat: false,
  },
  // Colores del tema de la app con brillo
  neon: {
    id: "neon",
    name: "Neón",
    background: "#05060f",
    colors: {
      ship: "--cyan",
      flame: "--yellow",
      asteroid: "--magenta",
      spark: "--yellow",
      powerUp: "--green",
      powerUpText: "--green",
    },
    glow: 1,
    lineWidth: 1.5,
    flat: false,
  },
  // Paleta limitada de 8 bits, formas planas
  retro: {
    id: "retro",
    name: "Retro",
    background: "#1a1c2c",
    colors: {
      ship: "#41a6f6",
      flame: "#ffcd75",
      asteroid: "#ef7d57",
      spark: "#f4f4f4",
      powerUp: "#38b764",
      powerUpText: "#1a1c2c",
    },
    glow: 0,
    lineWidth: 2,
    flat: true,
  },
};
export const SKIN_LIST = Object.values(SKINS);
export const resolveSkin = (id: string | undefined): Skin =>
  SKINS[id as SkinId] ?? SKINS.classic;
