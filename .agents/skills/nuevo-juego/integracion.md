# Integrar un juego en Arcade Vault

Lo que todo spec de juego debe tener en cuenta. Comprueba el estado actual del código antes de copiarlo al spec.

## Registro de juegos (una sola vez)

Si `components/game-player.tsx` todavía usa `isAsteroids`, el reproductor solo conoce Asteroides. El primer paso del plan, verificable por separado y antes de añadir el juego nuevo, es pasar a un registro:

- `lib/engine.ts` (nuevo): contrato común sacado de `lib/asteroids/engine.ts`. `createX(canvas, { onStats, onGameOver })` devuelve `start`, `pause`, `resume` y `destroy`. En `GameStats`, `lives` y `level` pasan a ser opcionales.
- `components/games/registry.ts` (nuevo): por cada `id`, el motor, el título, los controles y el texto de la pantalla de inicio.
- Generalizar `components/asteroids-game.tsx` (canvas, `devicePixelRatio`, `ResizeObserver`, ciclo de vida) y `components/asteroids-start.tsx`, junto con la clase `.ast-start`, para reutilizarlos.
- Asteroides se comporta igual que antes: los criterios del SPEC 05 sirven de regresión.
- Los juegos sin entrada en el registro siguen con la arena simulada.

Si el registro ya existe, el juego nuevo solo añade su entrada.

## Motor

`lib/<id>/engine.ts`:

- TypeScript sin React; se comunica con la app por callbacks.
- Sin variables globales ni acceso a `window` al importar.
- Mundo lógico de tamaño fijo, escalado al canvas, y `dt` limitado.
- Colores leídos de las variables de `app/globals.css` con `getComputedStyle`.
- Sin marcador, vidas, menús ni "GAME OVER" en el canvas.
- Captura teclas solo con la partida en marcha e ignora los campos de texto.
- `onStats` solo cuando cambia un valor; `onGameOver` una vez por partida.
- `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners.

Los assets van en `public/games/<id>/`.

## Reproductor

Ya resueltos en `components/game-player.tsx`; el juego los reutiliza:

- Pantalla de inicio.
- Pausa con botón, `P`, `Esc` y pérdida de foco, sin reanudar sola.
- Botón FIN, modal de fin de partida, guardado y "JUGAR DE NUEVO".
- Reinicio al salir de la ruta (con `cacheComponents` la ruta se oculta sin desmontarse).

## Mando (Gamepad MK-II)

Todo juego real declara `touch: TouchButton[]` en su entrada de `components/games/registry.ts`; sin ese campo no compila. Con declararlo basta: el mando aparece en táctil y en ventanas de 620 px o menos, sin tocar `touch-controls.tsx` ni el CSS. El spec del juego debe decir qué hace cada hueco que use.

Cada botón tiene:

- `code`: el `e.code` de la tecla a la que sustituye. El mando emite `keydown` y `keyup` sintéticos sobre `window`, así que el motor tiene que leer el teclado ahí y por `e.code`.
- `area`: el hueco que ocupa, sin repetirlo en el mismo juego.
- `labelKey`: su `aria-label`, una clave de `touch.buttons` en `lib/i18n/dictionary.ts`. Si la acción es nueva, añadir el texto en ES y EN.
- `repeat` (opcional): repite `keydown` mientras se mantiene pulsado, para juegos que avanzan una casilla por evento.

| Hueco                          | Para qué                       | Si el juego no lo usa |
| ------------------------------ | ------------------------------ | --------------------- |
| `up`, `down`, `left`, `right`  | Direcciones del D-pad          | Se ve atenuado        |
| `a`                            | Acción principal               | Se ve atenuado        |
| `b`                            | Segunda acción                 | Se ve atenuado        |
| `c`                            | Tercera acción                 | No se dibuja          |

- Todo lo necesario para jugar una partida completa debe caber en esos siete huecos. Los botones de acción solo muestran su letra.
- El D-pad siempre dibuja flechas: úsalo para direcciones o para acciones que una flecha explique (girar la nave, bajar la pieza).
- PAUSA / REANUDAR ya va dentro del mando; no se declara.

## Base de datos y leaderboard

- Migración nueva en `supabase/migrations/`, aplicada con el MCP de Supabase: `insert` de la ficha, o `update` de una existente, con `has_leaderboard = true`.
- No hacen falta tablas, vistas, políticas ni tipos nuevos.
- Con ese flag, el ranking funciona en el modal, en `/games/[id]` y en `/salon` (`lib/data/scores.ts`).
- La puntuación es un entero entre 0 y 1.000.000. El juego no puede salir de ese rango: redondear o limitar si hace falta.

## Ficha

- `cat`: `ARCADE`, `PUZZLE`, `SHOOTER` o `VERSUS`.
- `color`: `cyan`, `magenta`, `green` o `yellow`.
- `sort_order`: el siguiente libre si la ficha es nueva.
- `cover`: si es nueva, crear la clase `cover-*` en `app/globals.css`.
- Renombrar un `id`: `scores.game_id` lo referencia, así que el spec debe decir qué pasa con las puntuaciones guardadas. Revisar también `components/home.tsx` y el `useState("asteroides")` de `components/hall-of-fame.tsx`.

## Reglas del repositorio

- Antes de escribir código Next.js, leer la guía en `node_modules/next/dist/docs/` (`AGENTS.md`).
- Para la interfaz, usar `/frontend-design` (`CLAUDE.md`), respetando el diseño actual.

## Criterios de aceptación base

Añade a estos los propios del juego:

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta superar la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] La puntuación guardada crea una fila en `scores` con el `game_id` correcto.
- [ ] Aparece en `/games/<id>` y en `/salon`.
- [ ] Pausa, FIN y "JUGAR DE NUEVO" funcionan.
- [ ] En táctil (390×844 y 360×740) el juego se puede completar solo con el mando, con canvas y mando visibles a la vez.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Los demás juegos, reales y simulados, siguen funcionando.
