# SPEC 05 — Juego de Asteroides en el reproductor

> **Estado:** aprobado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-16
> **Objetivo:** Portar el juego de `references/started-games/02-asteroids/` al reproductor de la app como primer juego real, en `/games/asteroides/jugar`, con estética neón e integrado con el HUD, la pausa y el guardado de puntuación.

## Por qué existe este spec

El reproductor solo simula puntuaciones. Ya hay un Asteroides terminado en canvas y JavaScript puro, que hay que adaptar a Next.js, React y TypeScript. Es el primer juego real, así que también fija cómo se conectará un juego con el reproductor.

## Alcance

**Dentro:**

- Renombrar la ficha "ROCAS" (`rocas`) a "ASTEROIDES" (`asteroides`).
- Motor del juego en TypeScript, portado de `game.js` con la misma jugabilidad: rotación, propulsión, disparo, espacio toroidal, asteroides que se parten, niveles, 3 vidas, invencibilidad al reaparecer, partículas y power-up de disparo triple.
- Estética neón con los colores de la app.
- HUD, pausa, fin de partida y guardado de puntuación a cargo de la app.
- Pantalla de inicio con los controles.
- Pausa con botón, con `P` o `Esc`, y automática al perder el foco.
- Guardado en `localStorage["av_scores"]`, como hoy.

**Fuera de alcance (para otros specs):**

- Controles táctiles.
- Puntuaciones en Supabase y ranking real.
- Mostrar `av_scores` en el detalle o en el Salón de la Fama.
- Sonido.
- OVNIs u otras mecánicas que no estén en `game.js`.
- Convertir en juegos reales las otras 7 fichas, que siguen simuladas.
- Redirección desde `/games/rocas`.
- Tests automatizados.

## Modelo de datos

No hay estructuras persistidas nuevas. `av_scores` conserva su formato, y las partidas de este juego se guardan con `game: "asteroides"`.

Cambios en la ficha de `lib/games.ts` (los campos no citados no cambian):

| Campo   | Valor                                                                                                                                          |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`    | `"asteroides"`                                                                                                                                 |
| `title` | `"ASTEROIDES"`                                                                                                                                 |
| `long`  | "Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Atrapa el disparo triple." |

Contrato entre el motor y React:

```ts
// lib/asteroids/engine.ts
export interface GameStats {
  score: number;
  lives: number;
  level: number;
}

export interface EngineCallbacks {
  onStats: (stats: GameStats) => void; // solo cuando cambia algún valor
  onGameOver: (finalScore: number) => void; // una vez por partida
}

export interface AsteroidsEngine {
  start: () => void; // partida nueva desde cero
  pause: () => void;
  resume: () => void;
  destroy: () => void; // cancela el bucle y quita los listeners
}

export function createAsteroids(
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
): AsteroidsEngine;
```

Reglas que se conservan de `game.js`:

- Mundo lógico de 800 × 600 y `dt` limitado a 50 ms.
- Puntos: grande 20, mediano 50, pequeño 100.
- Un power-up como máximo por nivel: 15 % de probabilidad por asteroide destruido, garantizado al quinto; dura 5 s y desaparece a los 12 s si no se recoge.
- Un disparo por pulsación de `Espacio`, con 0,2 s de enfriamiento.

Colores (tomados de las variables de `app/globals.css`):

| Elemento               | Color                                  |
| ---------------------- | -------------------------------------- |
| Nave y vidas del HUD   | `--cyan` (nave), estilo actual (vidas) |
| Llama del propulsor    | `--yellow`                             |
| Asteroides             | `--magenta`                            |
| Balas y partículas     | `--yellow`                             |
| Power-up y su contador | `--green`                              |
| Fondo                  | negro                                  |

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual del reproductor.

1. En `lib/games.ts`, renombrar la ficha según la tabla. En `components/home.tsx`, cambiar "Rocas" por "Asteroides" en la actividad simulada. La clase `cover-rocas` no cambia. Verificación: `/games/asteroides` muestra la ficha y el reproductor simulado sigue funcionando.
2. Crear `lib/asteroids/engine.ts` con el porte de `game.js`: clases y estado encapsulados dentro de `createAsteroids` (sin variables globales ni acceso a `window` al importar), colores neón, sin marcador, vidas ni "GAME OVER" en el canvas (solo el contador del disparo triple). Verificación: `npm run build` compila.
3. Crear `components/asteroids-game.tsx` (`"use client"`): monta el canvas dentro de `.crt-screen`, crea el motor en un efecto y lo destruye en la limpieza. El canvas ocupa toda la pantalla CRT y se escala según `devicePixelRatio` para verse nítido.
4. En `components/game-player.tsx`, renderizar el juego real cuando `game.id === "asteroides"` y la arena simulada en los demás. La puntuación, las vidas y el nivel del HUD salen de `onStats`, y el intervalo de puntuación simulada no corre para este juego. `onGameOver` y el botón FIN abren el modal actual. Verificación: se juega una partida completa y se guarda la puntuación.
5. Añadir la pantalla de inicio (controles y "PULSA ESPACIO PARA EMPEZAR"), la pausa con `P`/`Esc` y la pausa automática con `blur` y `visibilitychange`. Al pausar o reanudar, descartar las teclas pulsadas.
6. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/asteroides/jugar` y un juego simulado.

## Criterios de aceptación

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La biblioteca, el Home, el detalle y el Salón muestran "ASTEROIDES", y `/games/rocas` muestra la página not-found.
- [ ] No queda ninguna referencia al id `rocas` ni al texto "Rocas" en `lib/` o `components/` (la clase `cover-rocas` se mantiene).
- [ ] Al entrar en `/games/asteroides/jugar` se ve la pantalla de inicio y la partida no corre hasta pulsar `Espacio`.
- [ ] `←` y `→` rotan la nave, `↑` propulsa y `Espacio` dispara.
- [ ] Las flechas y `Espacio` no desplazan la página ni activan el botón que tenga el foco durante la partida.
- [ ] La nave, las balas y los asteroides reaparecen por el borde opuesto.
- [ ] Un asteroide grande se parte en dos medianos y un mediano en dos pequeños, sumando 20, 50 y 100 puntos.
- [ ] Al destruir todos los asteroides sube el nivel en el HUD y aparecen `3 + nivel` asteroides grandes.
- [ ] Cada choque resta una vida en el HUD y la nave reaparece parpadeando.
- [ ] Recoger el power-up activa el disparo triple durante 5 s, con contador visible.
- [ ] El canvas no muestra marcador, vidas ni "GAME OVER".
- [ ] El botón PAUSA, `P` y `Esc` detienen y reanudan la partida sin perder el estado.
- [ ] Cambiar de pestaña o de ventana pausa la partida, y no se reanuda sola.
- [ ] Al perder la tercera vida, o al pulsar FIN, se abre el modal con la misma puntuación que el HUD.
- [ ] Mientras se escriben las iniciales en el modal, el teclado funciona con normalidad y no afecta al juego.
- [ ] "GUARDAR PUNTUACIÓN" añade a `av_scores` una entrada con `game: "asteroides"`.
- [ ] "JUGAR DE NUEVO" empieza una partida con 0 puntos, 3 vidas y nivel 1.
- [ ] Al salir del reproductor y volver aparece la pantalla de inicio, sin velocidad duplicada ni teclas capturadas en otras páginas.
- [ ] Los otros 7 juegos siguen funcionando con el reproductor simulado.
- [ ] La consola no muestra errores ni avisos de hidratación.

## Decisiones tomadas y descartadas

- **Sí:** renombrar ROCAS a ASTEROIDES. **No:** conservar el nombre o añadir una novena ficha.
- **Sí:** HUD y modal de la app. **No:** marcador y "GAME OVER" del canvas, que duplicarían información y no permiten guardar.
- **Sí:** seguir con `av_scores`. **No:** Supabase o mostrar puntuaciones guardadas, que van en otro spec.
- **Sí:** neón y solo teclado. **No:** blanco sobre negro original ni controles táctiles.
- **Sí:** pantalla de inicio al entrar. "JUGAR DE NUEVO" empieza directamente, sin volver a ella.
- **Sí:** motor en TypeScript sin React, comunicado por callbacks. **No:** cargar `game.js` con una etiqueta `<script>` o un `iframe`, ni guardar el estado de cada fotograma en React.
- **Sí:** el contador del disparo triple se queda en el canvas, porque es un estado temporal de la partida.
- **No:** un registro genérico de juegos. Con un solo juego real basta una condición en el reproductor; se generaliza cuando llegue el segundo.
- **No:** redirección desde `/games/rocas`, igual que se decidió con `/juegos/...` en el SPEC 02.

## Riesgos identificados

| Riesgo                                                                              | Mitigación                                                                                                                 |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Con `cacheComponents`, al navegar la ruta puede quedar oculta conservando su estado | Destruir el motor en la limpieza del efecto y, al volver a montarlo, reiniciar el estado de React a la pantalla de inicio. |
| El modo estricto ejecuta los efectos dos veces y deja dos bucles                    | `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners.                                                |
| Los listeners de teclado bloquean el campo de iniciales                             | Ignorar eventos de campos de texto y no capturar teclas con el modal abierto.                                              |
| El canvas no lee variables CSS directamente                                         | Resolverlas con `getComputedStyle` al crear el motor.                                                                      |
| En móvil no se puede jugar                                                          | Asumido en este spec; los controles táctiles van aparte.                                                                   |

## Qué **no** está en este spec

- Controles táctiles.
- Ranking real o Supabase.
- Sonido.
- Un segundo juego real.

Cada una de estas cosas, si llega, va en su propio spec.
