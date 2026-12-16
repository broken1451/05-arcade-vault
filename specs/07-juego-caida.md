# SPEC 07 — Juego CAÍDA en el reproductor

> **Estado:** implementado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-16
> **Ampliado por:** SPEC 08 (las exclusiones de sonido y mecánicas ya no aplican)
> **Objetivo:** Portar el juego de `references/started-games/03-tetris/` a la ficha `caida` como segundo juego real, con estética neón, HUD de la app y ranking en Supabase.

## Por qué existe este spec

`caida` sigue simulada, y el reproductor solo conoce Asteroides (`isAsteroids` en `components/game-player.tsx`). Al llegar el segundo juego real, toca generalizar la conexión entre juegos y reproductor, algo que el SPEC 05 dejó aplazado.

## Alcance

**Dentro:**

- Registro de juegos reales, con Asteroides migrado a él sin cambios de comportamiento.
- Motor de CAÍDA en TypeScript, portado de `game.js`: tablero de 10 × 20, 8 piezas (incluida la "tuerca"), rotación con desplazamientos, pieza fantasma, siguiente pieza, niveles y puntuación.
- Estética neón, con un color distinto para cada pieza.
- HUD de la app con puntuación, líneas y nivel, sin vidas.
- Pantalla de inicio, pausa, fin de partida y guardado, a cargo de la app.
- Ranking de `caida` activado en Supabase.
- Selector de tema de la pantalla de juego: Neón (por defecto), Claro, LCD, Ámbar y Ocaso. Amplía el claro/oscuro del original y se recuerda en `localStorage` (`av-screen-theme`).

**Fuera de alcance (para otros specs):**

- Sonido.
- Controles táctiles.
- Margen antes de fijar la pieza, bolsa aleatoria, guardar pieza (_hold_) y giro antihorario.
- Cambios en los textos, la portada o el color de la ficha.
- Convertir en juegos reales las otras fichas simuladas.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos nuevos. Solo cambia una fila, con una migración nueva:

| Tabla   | Fila           | Columna           | Antes   | Después |
| ------- | -------------- | ----------------- | ------- | ------- |
| `games` | `id = 'caida'` | `has_leaderboard` | `false` | `true`  |

### Contrato común de los motores

```ts
// lib/engine.ts
export interface GameStats {
  score: number;
  lives?: number; // solo Asteroides
  level?: number;
  lines?: number; // solo CAÍDA
}

export interface EngineCallbacks {
  onStats: (stats: GameStats) => void; // solo cuando cambia algún valor
  onGameOver: (finalScore: number) => void; // una vez por partida
}

export interface GameEngine {
  start: () => void; // partida nueva desde cero
  pause: () => void;
  resume: () => void;
  destroy: () => void; // cancela el bucle y quita los listeners
}

export type CreateGame = (
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
) => GameEngine;
```

`components/games/registry.ts` tiene una entrada por `id` con el motor, el título, los controles, el texto de la pantalla de inicio y los datos del HUD:

| `id`         | Motor             | HUD además de la puntuación |
| ------------ | ----------------- | --------------------------- |
| `asteroides` | `createAsteroids` | Vidas y nivel               |
| `caida`      | `createCaida`     | Líneas y nivel              |

### Reglas de CAÍDA

**Tablero y piezas**

- 10 columnas × 20 filas.
- 8 piezas con la misma probabilidad (1 de 8), sin bolsa.
- Las piezas y sus matrices son las de `PIECES` en `game.js`. La tuerca es un 3 × 3 con el centro hueco.
- Cada pieza aparece en la fila superior, en la columna `floor(10 / 2) - floor(ancho / 2)`.

**Movimiento**

- Rotación horaria. Si choca, prueba los desplazamientos `0, -1, +1, -2, +2` columnas y, si todos fallan, no rota.
- La pieza fantasma muestra dónde aterrizará, con opacidad 0,2.
- La pieza se fija en cuanto no puede bajar, sin margen.

**Niveles y velocidad**

- Empieza en nivel 1 con 0 líneas.
- `nivel = floor(líneas / 10) + 1`.
- Intervalo de caída: `max(100, 1000 - (nivel - 1) × 90)` ms.
- `dt` limitado a 50 ms.

**Puntuación**

| Acción                        | Puntos             |
| ----------------------------- | ------------------ |
| 1 línea                       | 100 × nivel        |
| 2 líneas                      | 300 × nivel        |
| 3 líneas                      | 500 × nivel        |
| 4 líneas                      | 800 × nivel        |
| Bajar con `↓`                 | 1 por fila         |
| Caída instantánea (`Espacio`) | 2 por celda bajada |

- El nivel que multiplica es el anterior a sumar las líneas limpiadas.
- La puntuación se limita a 1.000.000.

**Fin de partida**

- Termina cuando una pieza nueva choca al aparecer.

### Controles

| Tecla       | Acción            | Al mantenerla |
| ----------- | ----------------- | ------------- |
| `←` `→`     | Mover             | Se repite     |
| `↓`         | Bajar una fila    | Se repite     |
| `↑` o `X`   | Rotar             | Una sola vez  |
| `Espacio`   | Caída instantánea | Una sola vez  |
| `P` o `Esc` | Pausa (la app)    | Una sola vez  |

- La repetición es la del sistema (`e.repeat`).
- Pulsar `↓` cuando la pieza ya no puede bajar la fija.

### Canvas

- Mundo lógico de 800 × 600, escalado y centrado.
- Tablero de 300 × 600 en el centro (celdas de 30).
- A la derecha, el rótulo "SIGUIENTE" y la siguiente pieza.
- Sin marcador, líneas, nivel ni "GAME OVER".

### Colores

Variables de `app/globals.css`. `--red`, `--blue`, `--orange` y `--violet` son nuevas.

| Pieza  | Variable   |
| ------ | ---------- |
| I      | `--cyan`   |
| O      | `--yellow` |
| T      | `--violet` |
| S      | `--green`  |
| Z      | `--red`    |
| J      | `--blue`   |
| L      | `--orange` |
| Tuerca | `--silver` |

El fondo es negro en Neón. Los demás temas redefinen el fondo y estas variables dentro de `.crt-screen`.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual del reproductor.

1. Crear `lib/engine.ts` con el contrato común y hacer que `lib/asteroids/engine.ts` lo use. Verificación: `npm run build` compila.
2. Crear `components/games/registry.ts` con la entrada `asteroides`. Generalizar `components/asteroids-game.tsx` en `components/games/game-canvas.tsx` y `components/asteroids-start.tsx` en `components/games/game-start.tsx`, renombrando la clase `.ast-start` a `.game-start`. En `components/game-player.tsx`, sustituir `isAsteroids` por la consulta al registro y sacar de él los datos del HUD. Verificación: Asteroides cumple los criterios de juego del SPEC 05 y los demás siguen simulados.
3. Crear `lib/caida/engine.ts` con `createCaida`, según las reglas de este spec, y añadir las 4 variables de color en `app/globals.css`. Sin variables globales ni acceso a `window` al importar. Captura teclas solo con la partida en marcha e ignora los campos de texto. Verificación: `npm run build` compila.
4. Añadir la entrada `caida` al registro y el dato "Líneas" al HUD. La pantalla de inicio muestra "CAÍDA", los controles y "PULSA ESPACIO PARA EMPEZAR". Verificación: se juega una partida completa en `/games/caida/jugar`.
5. Crear en `supabase/migrations/` la migración que pone `has_leaderboard = true` en `caida` y aplicarla con el MCP de Supabase. Verificación: una partida guardada aparece en `/games/caida` y en `/salon`.
6. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/caida/jugar`, `/games/asteroides/jugar` y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` en la pantalla de inicio, y esa pulsación no deja caer la primera pieza.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza con el tablero vacío, 0 puntos, 0 líneas y nivel 1.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Asteroides funciona como antes, con vidas y nivel en el HUD y sin líneas.
- [ ] Los juegos simulados siguen funcionando.

**Juego**

- [ ] `←` y `→` mueven la pieza sin atravesar paredes ni bloques, y se repiten al mantenerlas.
- [ ] `↑` y `X` rotan en sentido horario, también pegado a una pared si algún desplazamiento lo permite.
- [ ] Mantener `↑`, `X` o `Espacio` actúa una sola vez.
- [ ] `↓` baja una fila y suma 1 punto.
- [ ] `Espacio` fija la pieza donde está la fantasma y suma 2 puntos por celda.
- [ ] Las flechas y `Espacio` no desplazan la página ni pulsan botones durante la partida.
- [ ] Aparecen las 8 piezas, cada una con su color.
- [ ] La siguiente pieza mostrada es la que entra después.
- [ ] Una fila completa desaparece y las de arriba bajan.
- [ ] Limpiar 1, 2, 3 o 4 líneas suma 100, 300, 500 u 800 por el nivel.
- [ ] A las 10 líneas el HUD muestra nivel 2 y la pieza cae cada 910 ms.
- [ ] Cuando una pieza nueva no cabe, se abre el modal de fin de partida.
- [ ] El canvas no muestra marcador ni "GAME OVER", y el HUD no muestra vidas.

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'caida'`.
- [ ] La puntuación aparece en `/games/caida` y en `/salon`.
- [ ] En `games`, solo `asteroides` y `caida` tienen `has_leaderboard = true`.

## Decisiones tomadas y descartadas

- **Sí:** usar la ficha `caida`. **No:** crear una novena ficha.
- **Sí:** mantener la tuerca con la misma probabilidad. **No:** quitarla ni hacerla más rara.
- **Sí:** porte fiel de reglas. **No:** margen antes de fijar ni bolsa de piezas.
- **Sí:** repetir solo mover y bajar. **No:** repetir rotar y caída instantánea, que dejaría caer varias piezas seguidas.
- **Sí:** 8 colores, con 4 variables nuevas y `--silver` para la tuerca. **No:** compartir los 4 neón entre dos piezas.
- **Sí:** siguiente pieza dentro del canvas. **No:** en el HUD ni eliminarla.
- **Sí:** HUD con líneas y sin vidas.
- **Sí:** registro de juegos. **No:** una segunda condición por `id` en el reproductor.
- **Sí:** solo teclado y sin sonido, como Asteroides.

## Riesgos identificados

| Riesgo                                                      | Mitigación                                                                           |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Generalizar el reproductor rompe Asteroides                 | Se hace en pasos propios, antes de añadir CAÍDA, y se prueba con el SPEC 05.         |
| El HUD conserva datos de un juego al pasar a otro           | El registro decide qué datos se muestran, y salir de la ruta reinicia la partida.    |
| Con `cacheComponents`, el catálogo puede seguir sin ranking | Comprobar el modal de `caida` tras aplicar la migración y reconstruir si hace falta. |

## Qué **no** está en este spec

- Sonido.
- Controles táctiles.
- Cambios en las mecánicas respecto a `game.js`.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec.
