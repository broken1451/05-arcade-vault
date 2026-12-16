# SPEC 08 — CAÍDA completa

> **Estado:** implementado
> **Depende de:** SPEC 07
> **Fecha:** 2026-12-16
> **Objetivo:** Traer a `caida` las funciones del Tetris de `03-claude-tetris`.

## Alcance

- Piezas especiales (10 %: pentominós +, U, Y y tuerca) y pieza 1×1 tras un Tetris.
- Reserva (Hold), combos, T-Spin, Back-to-Back y Perfect Clear.
- Power-ups (bomba, rayo, tinte, gravedad, congelar) y habilidades cargables.
- Modo Desafío: 5 desafíos de 3 niveles, con estadísticas en `localStorage`.
- Menú de pausa con reanudar, reiniciar, controles y nivel inicial (1–10).
- Skins (Neón, Retro, Pastel, Píxel), cinco temas de pantalla y sonido con volumen y silencio.

## Fuera de alcance

- Récords locales: el ranking es el de Supabase. Solo se guardan partidas clásicas.
- Controles táctiles y tests automatizados.

## Notas

- Las puntuaciones anteriores a este spec usan otras reglas y no son comparables.
- Las reglas viven en `lib/caida/`; sus valores son los del proyecto original.
