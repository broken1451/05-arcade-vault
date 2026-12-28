# SPEC JAM-01 — Juego NEÓN RUNNER en el reproductor

> **Estado:** Borrador
> **Depende de:** SPEC 06, SPEC 07, SPEC 11, SPEC 17
> **Fecha:** 2026-12-28
> **Tema de la jam:** NEÓN RUNNER (runner lateral infinito, sorteado de las ideas pendientes de `game-planner`)
> **Objetivo:** Crear NEÓN RUNNER, un runner lateral sin fin de saltar y agacharse, como juego real con ficha nueva, HUD de la app, mando táctil y ranking en Supabase.

## Por qué existe este spec

El catálogo no tiene ningún runner. Ningún juego del registro obliga a reaccionar a un desplazamiento automático que no se puede frenar: RANARIA avanza casilla a casilla y al ritmo del jugador. No hay un juego terminado que portar ni assets aportados, así que el motor se escribe desde cero y los gráficos se dibujan en canvas.

El tema se refleja en la mecánica: el corredor no se detiene, el jugador solo decide cuándo saltar, cuánto saltar y cuándo agacharse, y la velocidad sube con la distancia. Los orbes con cadena premian arriesgar un salto que no hace falta.

## Alcance

**Dentro:**

- Motor de NEÓN RUNNER en TypeScript, escrito desde cero: carrera automática, salto de altura variable, agacharse, caída rápida, 4 obstáculos, 10 niveles de velocidad y orbes con cadena.
- Gráficos neón dibujados en canvas, con las variables de `app/globals.css`.
- Control con teclado y con el mando táctil.
- HUD de la app con puntuación y nivel (sin vidas).
- Pantalla de inicio, pausa, fin de partida y guardado, a cargo de la app.
- Ficha nueva `neon-runner`, con portada `cover-runner` y textos en ES y EN.
- Ranking de `neon-runner` activado en Supabase.

**Fuera de alcance (para otros specs):**

- Variante de inversión de gravedad y sonido (van en JAM-02).
- Skins y temas de pantalla.
- Huecos en el suelo, power-ups, vidas extra y jefes.
- Semilla diaria o recorrido fijo.
- Control con ratón.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos nuevos. Se inserta una fila en `games` con una migración nueva:

| Columna           | Valor                                                                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`              | `neon-runner`                                                                                                                                         |
| `title`           | `NEÓN RUNNER`                                                                                                                                         |
| `short`           | `Corre, salta y agáchate sin tocar el neón.`                                                                                                          |
| `long`            | `La ciudad no se detiene y tú tampoco. Salta pinchos y torres, deslízate bajo los drones y encadena orbes de energía mientras la carrera se acelera.` |
| `cat`             | `ARCADE`                                                                                                                                              |
| `cover`           | `cover-runner`                                                                                                                                        |
| `color`           | `magenta`                                                                                                                                             |
| `has_leaderboard` | `true`                                                                                                                                                |
| `sort_order`      | `9`                                                                                                                                                   |

El contrato de `lib/engine.ts` no cambia. El motor exporta `createNeonRunner`, de tipo `CreateGame`, y no usa `GameOptions`. El motor informa `score` y `level` en `GameStats`, y no informa `lives`.

`cover-runner` es una clase nueva en `app/globals.css`: fondo en degradado oscuro violeta, una línea de suelo `--cyan`, un rectángulo `--cyan` inclinado (el corredor), dos triángulos `--magenta` y un punto `--yellow`.

### Registro

Entrada nueva en `components/games/registry.ts`. No hay campos nuevos en `RealGame` y no se usa `extras`.

| Campo    | Valor de `neon-runner` |
| -------- | ---------------------- |
| `create` | `createNeonRunner`     |
| `hud`    | `{ level: 1 }`         |
| `touch`  | Tabla de abajo         |

| Hueco del mando | `code`      | `labelKey` (nuevo) | ES        | EN   |
| --------------- | ----------- | ------------------ | --------- | ---- |
| `a`             | `Space`     | `jump`             | Saltar    | Jump |
| `down`          | `ArrowDown` | `duck`             | Agacharse | Duck |

Ningún botón usa `repeat`. El motor lee `keydown` y `keyup` en `window`, así que mantener un botón equivale a mantener la tecla.

Textos en `lib/i18n/dictionary.ts`, en ES y EN:

| Clave                              | ES                           | EN                                                                                                                                |
| ---------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `games["neon-runner"].title`       | `NEÓN RUNNER`                | `NEON RUNNER`                                                                                                                     |
| `games["neon-runner"].startPrompt` | `PULSA ESPACIO PARA EMPEZAR` | `PRESS SPACE TO START`                                                                                                            |
| `catalog["neon-runner"]` (`title`) | `NEÓN RUNNER`                | `NEON RUNNER`                                                                                                                     |
| `catalog["neon-runner"]` (`short`) | El de la ficha               | `Run, jump and duck without touching the neon.`                                                                                   |
| `catalog["neon-runner"]` (`long`)  | El de la ficha               | `The city never stops and neither do you. Jump spikes and towers, slide under drones and chain energy orbs as the run speeds up.` |

| Teclas            | Acción (ES)               | Acción (EN)         |
| ----------------- | ------------------------- | ------------------- |
| `Espacio` `↑` `W` | Saltar (mantén: más alto) | Jump (hold: higher) |
| `↓` `S`           | Agacharse / caer rápido   | Duck / fast fall    |
| `P` `Esc`         | Pausa                     | Pause               |

En EN la tecla se escribe `Space`.

### Reglas de NEÓN RUNNER

**Mundo**

- Mundo lógico de 800 × 600, escalado y centrado, con fondo negro.
- El suelo es la línea `y = 480`.
- El corredor no se mueve en horizontal: su borde izquierdo está en `x = 120`. Los obstáculos y los orbes se desplazan hacia la izquierda a la velocidad del nivel.
- `dt` limitado a 50 ms. La simulación avanza en subpasos en los que nada se mueve más de 8 px.

**Corredor**

| Estado   | Dibujo (ancho × alto) | Zona de choque (`x`, `y`) con los pies en el suelo |
| -------- | --------------------- | -------------------------------------------------- |
| De pie   | 32 × 48               | `x` 124–148, `y` 436–480                           |
| Agachado | 32 × 24               | `x` 124–148, `y` 460–480                           |

La zona de choque recorta 4 px del dibujo por los lados y por arriba. En el aire, sube con el corredor.

**Estado inicial**

- El corredor está de pie en el suelo y corre desde el primer fotograma.
- No hay obstáculos ni orbes. El primer obstáculo aparece a los 1.500 ms.
- Puntuación 0, nivel 1, cadena 0.

**Salto y agacharse**

- Gravedad: 2.400 px/s².
- Un salto empieza con 800 px/s hacia arriba. Alcanza unos 133 px y dura unos 667 ms.
- Al soltar la tecla de salto, si la velocidad hacia arriba supera 450 px/s, baja a 450 px/s. Así un toque corto da un salto bajo, de unos 42 px como mínimo.
- Solo se salta desde el suelo. No hay doble salto.
- Una pulsación de salto hecha hasta 100 ms antes de aterrizar salta al tocar el suelo.
- `↓` en el suelo agacha al corredor mientras se mantiene.
- `↓` en el aire multiplica la gravedad por 3 (7.200 px/s²) mientras se mantiene. Si sigue pulsada al aterrizar, el corredor queda agachado.
- Saltar con `↓` pulsada no hace nada.
- Una pulsación con `e.repeat` no inicia un salto. El `Espacio` que cierra la pantalla de inicio no hace saltar.
- Al pausar o reanudar se olvidan las teclas mantenidas y el salto pendiente.

**Obstáculos**

| Obstáculo    | Tamaño (px) | Posición vertical (`y`) | Cómo se pasa       | Color       |
| ------------ | ----------- | ----------------------- | ------------------ | ----------- |
| Pincho       | 24 × 32     | 448–480                 | Saltar             | `--magenta` |
| Doble pincho | 56 × 32     | 448–480                 | Saltar             | `--magenta` |
| Torre        | 32 × 64     | 416–480                 | Salto alto         | `--orange`  |
| Dron         | 48 × 24     | 424–448                 | Agacharse o saltar | `--violet`  |

- La zona de choque de un obstáculo es su rectángulo completo.
- Un obstáculo nuevo aparece con su borde izquierdo en `x = 800`.
- La distancia entre el borde derecho de un obstáculo y el izquierdo del siguiente es `velocidad × T`. `T` se elige al azar, con reparto uniforme, entre `Tmin` y `Tmax` del nivel actual.
- El tipo se elige al azar con las probabilidades del nivel.

**Niveles**

- El nivel es `1 + floor(puntos de distancia / 300)`.
- Los puntos de los orbes no suben de nivel.

| Nivel | Velocidad (px/s) | `Tmin` (s) | `Tmax` (s) | Pincho | Doble | Torre | Dron |
| ----- | ---------------- | ---------- | ---------- | ------ | ----- | ----- | ---- |
| 1     | 360              | 1,10       | 1,70       | 100 %  | 0 %   | 0 %   | 0 %  |
| 2     | 400              | 1,07       | 1,67       | 60 %   | 0 %   | 40 %  | 0 %  |
| 3     | 440              | 1,04       | 1,64       | 40 %   | 0 %   | 30 %  | 30 % |
| 4     | 480              | 1,01       | 1,61       | 25 %   | 25 %  | 25 %  | 25 % |
| 5     | 520              | 0,98       | 1,58       | 25 %   | 25 %  | 25 %  | 25 % |
| 6     | 560              | 0,95       | 1,55       | 25 %   | 25 %  | 25 %  | 25 % |
| 7     | 600              | 0,92       | 1,52       | 25 %   | 25 %  | 25 %  | 25 % |
| 8     | 640              | 0,89       | 1,49       | 25 %   | 25 %  | 25 %  | 25 % |
| 9     | 680              | 0,86       | 1,46       | 25 %   | 25 %  | 25 %  | 25 % |
| 10    | 720              | 0,83       | 1,43       | 25 %   | 25 %  | 25 %  | 25 % |

- A partir del nivel 10 el HUD sigue subiendo de nivel, pero la velocidad, los tiempos y las probabilidades son los del 10.
- El nivel 10 llega a los 108 s de carrera, aproximadamente.
- En el nivel 10 un obstáculo tarda 900 ms en ir del borde derecho al corredor. `Tmin` (830 ms) es mayor que un salto completo (667 ms).

**Orbes y cadena**

- Al crear cada hueco entre dos obstáculos, hay un 35 % de probabilidad de poner un orbe en su punto medio.
- El orbe mide 16 × 16 y su centro está en `y = 380`. Solo se alcanza saltando.
- Recogerlo suma 1 a la cadena y da `50 × min(cadena, 5)` puntos.
- Si un orbe sale por la izquierda del corredor sin recogerse, la cadena vuelve a 0.
- La cadena se ve como hasta 5 cuadrados `--yellow` de 4 × 4 sobre el corredor.

**Puntuación**

| Acción          | Puntos                  |
| --------------- | ----------------------- |
| Recorrer 20 px  | 1                       |
| Recoger un orbe | 50, 100, 150, 200 o 250 |

- La puntuación es `floor(px recorridos / 20) + puntos de orbes`.
- El recorrido no tiene techo, así que la puntuación se limita a 1.000.000.
- En el nivel 10 se ganan 36 puntos por segundo de distancia y unos 75 de orbes si no se falla ninguno. Llegar al límite costaría unas 2,5 horas sin chocar.

**Fin de partida**

- **Derrota:** la zona de choque del corredor se solapa con un obstáculo. El juego se congela 600 ms con el corredor parpadeando y después llama a `onGameOver`. El modal muestra "FIN DEL JUEGO". Durante esos 600 ms no se suman puntos.
- **Victoria:** la puntuación llega a 1.000.000. El motor pasa `{ won: true, text: "" }` a `onGameOver` y el modal muestra "¡VICTORIA!".
- `onGameOver` se llama una vez por partida.

### Controles

- `Espacio`, `↑` y `W` equivalen entre sí. `↓` y `S` equivalen entre sí.
- El motor lee `e.code`.
- El motor captura teclas solo con la partida en marcha e ignora los campos de texto.
- `Espacio` y las flechas no desplazan la página ni pulsan botones durante la partida.

### Gráficos

- No hay assets. No se crea `public/games/neon-runner/`.
- Los colores se leen con `getComputedStyle`.
- Fondo: dos capas de siluetas de edificios en `--blue`, con opacidad 0,15 y 0,3, que se mueven al 20 % y al 50 % de la velocidad.
- Suelo: línea de 2 px `--cyan` y marcas verticales cada 40 px que se desplazan con el mundo.
- Corredor: rectángulo `--cyan` con una visera `--ink` y dos piernas que alternan cada 40 px recorridos.
- Pinchos: triángulos. Torre: rectángulo con franjas. Dron: rombo alargado con una luz que parpadea cada 200 ms.
- Orbe: círculo `--yellow` con halo.
- El canvas no muestra puntuación, nivel, "PAUSA" ni "GAME OVER".

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz y la portada, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual.

1. Crear `lib/neon-runner/engine.ts` con `createNeonRunner`: bucle, mundo, corredor, salto, agacharse y teclado. Sin variables globales ni acceso a `window` al importar. `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners. Verificación: `npm run build` compila.
2. Añadir al motor obstáculos, niveles, choques, orbes, puntuación y fin de partida. Verificación: `npm run build` compila y `npm run lint` pasa.
3. Añadir en `lib/i18n/dictionary.ts`, en ES y EN, los textos de `games["neon-runner"]`, `catalog["neon-runner"]` y `touch.buttons.jump` y `touch.buttons.duck`. Añadir la entrada `neon-runner` en `components/games/registry.ts`. Verificación: `npm run build` compila.
4. Crear la clase `cover-runner` en `app/globals.css`. Crear en `supabase/migrations/` la migración `<marca de tiempo>_jam_ficha_neon_runner.sql`, que inserta la fila de la ficha con `has_leaderboard = true`, y aplicarla con el MCP de Supabase. Verificación: la ficha aparece en `/games` con su portada y se juega en `/games/neon-runner/jugar`.
5. Ejecutar `npm run lint` y `npm run build`. Probar en el navegador una partida guardada en `/games/neon-runner`, el mando a 390×844 y 360×740, los demás juegos reales y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta superar la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en el nivel 1 con 0 puntos, sin obstáculos y con la cadena a 0.
- [ ] En 390×844 y 360×740 el juego se completa solo con el mando, con canvas y mando visibles a la vez.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Los demás juegos, reales y simulados, siguen funcionando.

**Juego**

- [ ] La ficha `neon-runner` aparece en `/games` con su portada, en ES y en EN.
- [ ] El HUD muestra puntuación y nivel, y no muestra vidas.
- [ ] El `Espacio` que cierra la pantalla de inicio no hace saltar.
- [ ] `Espacio`, `↑` y `W` saltan, y mantener la tecla da un salto más alto que un toque.
- [ ] No hay doble salto.
- [ ] Una pulsación justo antes de aterrizar salta al tocar el suelo.
- [ ] `↓` y `S` agachan al corredor en el suelo y aceleran la caída en el aire.
- [ ] Agachado se pasa bajo un dron, y de pie se choca con él.
- [ ] En el nivel 1 solo aparecen pinchos, y los drones aparecen a partir del nivel 3.
- [ ] El HUD sube de nivel cada 300 puntos de distancia y la carrera se acelera.
- [ ] A partir del nivel 10 la velocidad no aumenta.
- [ ] Recoger orbes seguidos suma 50, 100, 150, 200 y 250, y después 250 cada vez.
- [ ] Dejar pasar un orbe reinicia la cadena.
- [ ] Chocar congela el juego 600 ms y abre el modal con "FIN DEL JUEGO".
- [ ] La puntuación nunca supera 1.000.000, y al llegar el modal muestra "¡VICTORIA!".
- [ ] El canvas no muestra marcador, nivel ni "GAME OVER".

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'neon-runner'`.
- [ ] La puntuación aparece en `/games/neon-runner` y en `/salon`.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- Un solo choque termina la partida. La alternativa son 3 vidas con invulnerabilidad.
- El título es `NEÓN RUNNER` y en inglés `NEON RUNNER`.
- La ficha es `ARCADE` y `magenta`.
- El sonido no entra en la base, sino en JAM-02.

**Sí**

- **Ficha nueva `neon-runner`**, porque ninguna ficha simulada habla de correr.
- **Una sola vida**, porque es lo propio del género y hace las partidas cortas y repetibles.
- **Salto de altura variable y caída rápida**, para que haya habilidad más allá de pulsar a tiempo.
- **Orbes con cadena**, para que dos jugadores con la misma distancia no puntúen igual.
- **Niveles por distancia**, para que la dificultad no dependa de los orbes.
- **Gráficos en canvas**, porque no hay assets aportados.
- **HUD con puntuación y nivel**, con los campos que ya tiene `GameStats`.

**No**

- **Doble salto**, que quita tensión al momento de saltar.
- **Huecos en el suelo**, que se reservan para la variante de JAM-02.
- **Selector de nivel inicial**, que alteraría el ranking.
- **Metros o cadena en el HUD**, que exigirían cambiar `lib/engine.ts` y `components/game-player.tsx`.

## Riesgos identificados

| Riesgo                                                              | Mitigación                                                                                         |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Con un fotograma largo, un obstáculo atraviesa al corredor          | `dt` limitado a 50 ms y subpasos de 8 px como máximo.                                              |
| Un orbe tienta a saltar justo antes de un obstáculo                 | Es el riesgo buscado; la caída rápida permite corregir y dejar pasar el orbe solo corta la cadena. |
| La tecla queda "pegada" tras una pausa y el corredor sigue agachado | Olvidar las teclas mantenidas al pausar y al reanudar.                                             |
| La puntuación cambia muchas veces por segundo                       | `onStats` solo cuando cambia el entero; `GameHud` escribe en el DOM sin renderizar.                |
| Con `cacheComponents`, el catálogo puede no mostrar la ficha nueva  | Comprobar `/games` tras aplicar la migración y reconstruir si falta.                               |

## Qué **no** está en este spec

- Inversión de gravedad, sonido ni segunda ficha.
- Skins ni temas de pantalla.
- Huecos, power-ups, vidas ni jefes.
- Semilla diaria.
- Control con ratón.

Cada una de estas cosas, si llega, va en su propio spec.
