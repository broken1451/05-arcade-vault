# Memoria de skin-designer

Objetivo: cada juego real con al menos `classic` (por defecto), `neon` y `retro`.

## Estado por juego

Formato: `- AAAA-MM-DD · juego (id) · estado · detalle`. Estados: `completo`, `parcial`, `sin-tocar`.

- 2026-12-21 · CAÍDA (caida) · parcial · tiene `neon`, `retro`, `pastel` y `pixel`; falta `classic`; el predeterminado es `neon`
- 2026-12-21 · ASTEROIDES (asteroides) · completo · no tenía skins; añadidos classic (vectorial blanco, por defecto), neon (aspecto previo, con brillo) y retro (formas planas) en lib/asteroids/skins.ts (carpeta real: lib/asteroids); pref av-asteroides-skin; reutiliza skin-picker.tsx; pendiente comprobar jugando
- 2026-12-21 · BLOQUE BUSTER (bloque-buster) · completo · no tenía skins; añadidos classic (sprites originales, por defecto), neon y retro en lib/bloque-buster/skins.ts; pref av-bloque-buster-skin; selector components/games/skin-picker.tsx; pendiente comprobar jugando
- 2026-12-21 · SERPENTINA (serpentina) · completo · no tenía skins; añadidos classic (aspecto original con sprites de frutas, por defecto), neon y retro en lib/serpentina/skins.ts; pref av-serpentina-skin; reutiliza skin-picker.tsx; pendiente comprobar jugando
- 2026-12-28 · RANARIA (ranaria) · completo · no tenía skins; añadidos classic (aspecto original con variables CSS, por defecto), neon y retro en lib/ranaria/skins.ts; pref av-ranaria-skin; reutiliza skin-picker.tsx; revisados con captura en Chrome headless, pendiente comprobar jugando
- 2026-12-28 · GLOTÓN (gloton) · completo · no tenía skins; añadidos classic (aspecto original del spec 19, por defecto), neon (paredes índigo) y retro (sprites de píxeles) en lib/gloton/skins.ts; pref av-gloton-skin; reutiliza skin-picker.tsx; revisados con captura en Chrome headless, pendiente comprobar jugando
