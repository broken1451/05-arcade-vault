# Memoria de mobile-porter

Objetivo: que Arcade Vault se vea y se use bien en móvil y tableta sin cambiar el escritorio. Referencia del reproductor: `specs/13-controles-tactiles-moviles.md`.

## Estado por ruta o juego

Formato: `- AAAA-MM-DD · ruta o juego · estado · detalle`. Estados: `bien`, `corregido`, `pendiente`.

- 2026-12-28 · /games/ranaria · corregido · estrellas de dificultad en una línea a 520px o menos (CSS común a todas las fichas)
- 2026-12-28 · /games/ranaria/jugar · corregido · selector de skin y botones del HUD a 48px, modal de fin apilado, aviso de pausa táctil; probado solo en emulación, falta iPhone real
- 2026-12-28 · /games/gloton · bien · ES/EN, sin desbordamiento, estrellas en una línea
- 2026-12-28 · /games/gloton/jugar · bien · skins classic/neon/retro; canvas y mando visibles a 390x844, 360x740, 820x1180 y 1180x820; solo emulación, falta iPhone real
- 2026-12-28 · nav global (visto en rutas de ranaria) · pendiente · hamburguesa 38x37, Sign In 36px de alto; a 620px "Sign In" parte en dos líneas y el mando queda 9px bajo el borde a 620x800
