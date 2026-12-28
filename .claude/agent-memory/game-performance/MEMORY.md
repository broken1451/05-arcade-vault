# Memoria de game-performance

Objetivo: que cada juego real cumpla la meta de `specs/18-rendimiento-ranaria-y-comun.md` sin cambiar su aspecto ni sus reglas. RANARIA queda fuera: ya se optimizó en ese spec.

## Estado por juego y skin

Formato: `- AAAA-MM-DD · juego (id) · skin · estado · antes → después (FPS medianos / fotograma p95 / tecla p95, peor caso) · causa y detalle`. Estados: `cumple`, `corregido`, `pendiente`.

- 2026-12-28 · ASTEROIDES (asteroides) · classic · cumple · 59,9 / 18,3 / 31,9 → 59,9 / 17,6 / 32,2 · sin cambios de dibujo; solo se quitó el redibujo en pausa.
- 2026-12-28 · ASTEROIDES (asteroides) · neon · cumple · 59,9 / 18,3 / 32,8 → 59,9 / 17,6 / 32,8 · `shadowBlur` cuesta 1,1-1,4 ms de GPU por fotograma y 4,5-5,8 con 28 asteroides grandes; a 60 Hz no hace perder fotogramas, no se anuló ni se tocó.
- 2026-12-28 · ASTEROIDES (asteroides) · retro · cumple · 59,9 / 18,4 / 33,3 → 59,9 / 17,6 / 31,7 · sin cambios de dibujo. El "antes" de las tres incluye carga alta (chunk alterado en el navegador); el "después", solo partida normal.
- 2026-12-28 · INVASORES (invasores) · única (sin selector de skins) · cumple · 59,9 / 18,4 / 33,6 → 59,9 / 18,4 / 33,7 (GPU 1,3 ms y script 0,9 ms por fotograma como máximo) · sin shadowBlur ni cambios de dibujo; solo se quitó el redibujo en pausa.
- 2026-12-28 · BLOQUE BUSTER (bloque-buster) · classic · cumple · 59,9 / 18,5 / 34,0 → 59,9 / 18,3 / 33,7 · sin cambios de dibujo; solo se quitó el redibujo en pausa.
- 2026-12-28 · BLOQUE BUSTER (bloque-buster) · neon · cumple · 59,9 / 18,3 / 34,1 → 59,9 / 18,2 / 33,8 · `shadowBlur` por bloque cuesta unos 4-4,5 ms de GPU por fotograma con el tablero lleno (0,5 en las otras); a 60 Hz no pierde fotogramas, no se anuló ni se tocó. Sin medir a 120/165 Hz.
- 2026-12-28 · BLOQUE BUSTER (bloque-buster) · retro · cumple · 59,9 / 18,4 / 35,2 → 59,9 / 18,3 / 33,9 · sin cambios de dibujo.
- 2026-12-28 · CAÍDA (caida) · neon · corregido · 30,0 / 34,6 / 58,3 → 59,9 / 17,6 / 35,1 · `shadowBlur` por bloque (14,5 ms de GPU con 128 bloques, menos de 1 después); copias con `lib/canvas-sprites.ts` (genérico) y pausa sin redibujo. Medido con tablero casi lleno (piezas O, columnas 8-9 libres).
- 2026-12-28 · CAÍDA (caida) · retro · cumple · 59,9 / 18,3 / 33,4 → 59,9 / 17,6 / 34,0 · sin cambios de dibujo (píxeles idénticos).
- 2026-12-28 · CAÍDA (caida) · pastel · cumple · 59,9 / 18,3 / 34,4 → 59,9 / 17,6 / 34,3 · sin cambios de dibujo.
- 2026-12-28 · CAÍDA (caida) · pixel · cumple · 59,9 / 18,4 / 34,4 → 59,9 / 17,5 / 34,5 · sin cambios de dibujo.
- 2026-12-28 · SERPENTINA (serpentina) · classic · cumple · 59,9 / 17,6 / 32,9 → 59,9 / 17,7 / 31,7 · `shadowBlur` en `fillRect` no cuesta (GPU 1,5 ms con 200 segmentos); solo se quitó el redibujo en pausa.
- 2026-12-28 · SERPENTINA (serpentina) · neon · corregido · 29,2 / 50,6 / 82,7 → 59,9 / 17,7 / 32,9 · `shadowBlur` con fill+stroke por segmento (20 ms de GPU con 200 segmentos, 1-2 después); copia del segmento con `lib/canvas-sprites.ts`. Con serpiente corta ya cumplía: medir con serpiente de 200.
- 2026-12-28 · SERPENTINA (serpentina) · retro · cumple · 59,9 / 17,7 / 32,5 → 59,9 / 17,7 / 32,2 · sin cambios de dibujo.

## Sospechosos descartados

Formato: `- AAAA-MM-DD · juego (id) · sospechoso · resultado al anularlo`.

Ninguno todavía.
