# SPEC JAM-01 — Juego COMBO GEMAS en el reproductor

> **Estado:** Borrador
> **Depende de:** SPEC 06, SPEC 07, SPEC 17
> **Fecha:** 2026-12-28
> **Tema de la jam:** COMBO GEMAS (`gemas-combo`), un match-3 con cascadas, esfuerzo medio
> **Objetivo:** Crear un match-3 original por niveles, con movimientos contados y cascadas que multiplican, como juego real `gemas-combo` con ranking en Supabase.

## Por qué existe este spec

En las fichas de las migraciones, el único puzzle es CAÍDA, que va contra el tiempo. COMBO GEMAS premia planificar la jugada sin prisa. El tema está en la mecánica: cada cascada sube un multiplicador, y las alineaciones largas dejan gemas especiales que provocan más cascadas.

Este es el **modo clásico** y el juego base. La segunda variante, MAREA DE GEMAS (JAM-02), es un juego aparte en tiempo real. Las dos comparten el dibujo de las gemas, la detección de alineaciones y el sonido. Cada una tiene su ficha, su `id` y su ranking.

Objetivos:

- Una partida completa dura entre 5 y 15 minutos.
- Jugar mejor significa encadenar más y gastar menos movimientos.
- Se puede jugar con teclado, ratón, dedo o solo con el mando.

## Alcance

**Dentro:**

- Motor en TypeScript, escrito desde cero: tablero 8 × 8, intercambios, cascadas, 2 gemas especiales, 10 niveles, victoria y derrota.
- Gemas dibujadas en canvas, con forma y color propios, sin imágenes.
- Sonidos sintetizados con Web Audio.
- Control con teclado, ratón, toque sobre el canvas y mando táctil.
- Campo nuevo `moves` en `GameStats` y casilla "Movimientos" en el HUD.
- Campo nuevo `pointer` en `RealGame`, para que el canvas reciba toques en táctil.
- Ficha nueva, portada `cover-gems`, textos en ES y EN y ranking en Supabase.

**Fuera de alcance (para otros specs):**

- MAREA DE GEMAS, que es el JAM-02.
- Gema bomba por formas en L o en T.
- Pistas automáticas, deshacer y power-ups comprables.
- Objetivos por color, casillas bloqueadas y tableros con huecos.
- Skins, temas de pantalla y selector de nivel.
- Música de fondo y botón de silencio.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos de Supabase nuevos. Una migración nueva, `<marca de tiempo>_jam_gemas_combo.sql`, inserta esta fila en `games` con `has_leaderboard = true`:

| Columna      | Valor                                                                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `gemas-combo`                                                                                                                                                                                  |
| `title`      | `COMBO GEMAS`                                                                                                                                                                                  |
| `short`      | `Encadena cascadas de gemas sin quedarte sin jugadas.`                                                                                                                                         |
| `long`       | `Intercambia gemas vecinas y alinea tres o más. Cada cascada sube el multiplicador. Las líneas de cuatro y de cinco dejan gemas especiales. Supera diez niveles con los movimientos contados.` |
| `cat`        | `PUZZLE`                                                                                                                                                                                       |
| `cover`      | `cover-gems`                                                                                                                                                                                   |
| `color`      | `magenta`                                                                                                                                                                                      |
| `sort_order` | `9`. Si ya está ocupado, el máximo actual más 1.                                                                                                                                               |

`cover-gems` es una clase nueva en `app/globals.css`: fondo degradado morado oscuro y, en `::after`, una fila de tres rombos `--magenta` alineados en el centro, con dos gemas sueltas `--cyan` y `--yellow` y brillo `drop-shadow`.

La puntuación usa la tabla `scores` existente: `game_id = 'gemas-combo'`, `score` entero de 0 a 1.000.000 y `name` de 1 a 10 caracteres. El guardado lo hace `components/game-player.tsx` con `saveScore`.

### Cambios en el contrato y en la app

| Archivo                        | Cambio                                                                                             |
| ------------------------------ | -------------------------------------------------------------------------------------------------- |
| `lib/engine.ts`                | `GameStats` gana `moves?: number`.                                                                 |
| `components/game-hud.tsx`      | Casilla nueva, visible solo si `initial.moves` existe.                                             |
| `components/games/registry.ts` | `RealGame` gana `pointer?: boolean`.                                                               |
| `components/game-player.tsx`   | Pone `data-pointer` en `.crt-screen` si `real.pointer`.                                            |
| `app/globals.css`              | Dentro de `(pointer: coarse)`, `.crt-screen[data-pointer] canvas` recupera `pointer-events: auto`. |
| `lib/i18n/dictionary.ts`       | Textos nuevos, en ES y EN (tablas de este spec).                                                   |

| Clave                              | ES                           | EN                                                                                                                                                                                        |
| ---------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `player.hud.moves`                 | `Movimientos`                | `Moves`                                                                                                                                                                                   |
| `touch.buttons.select`             | `Elegir`                     | `Select`                                                                                                                                                                                  |
| `touch.buttons.cancel`             | `Soltar gema`                | `Deselect`                                                                                                                                                                                |
| `games["gemas-combo"].title`       | `COMBO GEMAS`                | `GEM COMBO`                                                                                                                                                                               |
| `games["gemas-combo"].startPrompt` | `PULSA ESPACIO PARA EMPEZAR` | `PRESS SPACE TO START`                                                                                                                                                                    |
| `catalog["gemas-combo"].title`     | `COMBO GEMAS`                | `GEM COMBO`                                                                                                                                                                               |
| `catalog["gemas-combo"].short`     | El de la ficha               | `Chain gem cascades before you run out of moves.`                                                                                                                                         |
| `catalog["gemas-combo"].long`      | El de la ficha               | `Swap neighboring gems and line up three or more. Every cascade raises the multiplier. Lines of four and five leave special gems behind. Beat ten levels with a limited number of moves.` |

### Registro

| Campo     | Valor de `gemas-combo`              |
| --------- | ----------------------------------- |
| `create`  | `createGemasCombo`                  |
| `hud`     | `{ moves: 25, level: 1 }`           |
| `pointer` | `true`                              |
| `extras`  | No se usa                           |
| `credit`  | No tiene: no hay assets de terceros |

Lista `games["gemas-combo"].controls` de la pantalla de inicio:

| Teclas ES                | Acción ES               | Teclas EN               | Acción EN     |
| ------------------------ | ----------------------- | ----------------------- | ------------- |
| `←` `↑` `↓` `→` `WASD`   | Mover                   | `←` `↑` `↓` `→` `WASD`  | Move          |
| `Espacio` `Enter` `Clic` | Elegir                  | `Space` `Enter` `Click` | Select        |
| `Flechas`                | Intercambiar la elegida | `Arrows`                | Swap selected |
| `X`                      | Soltar                  | `X`                     | Deselect      |
| `M`                      | Silenciar               | `M`                     | Mute          |
| `P` `Esc`                | Pausa                   | `P` `Esc`               | Pause         |

| Hueco del mando | `code`        | `labelKey` | `repeat` |
| --------------- | ------------- | ---------- | -------- |
| `up`            | `ArrowUp`     | `up`       | Sí       |
| `down`          | `ArrowDown`   | `down`     | Sí       |
| `left`          | `ArrowLeft`   | `left`     | Sí       |
| `right`         | `ArrowRight`  | `right`    | Sí       |
| `a`             | `Space`       | `select`   | No       |
| `b`             | `KeyX`        | `cancel`   | No       |
| `c`             | No se declara |            |          |

### Reglas de COMBO GEMAS

**Mundo**

- Mundo lógico de 800 × 600, escalado y centrado, con fondo negro.
- Tablero de 8 columnas × 8 filas, con casillas de 72 × 72 px y origen en (112, 12).
- Barra de meta vertical en `x = 728`, de 24 × 576 px desde `y = 12`. Se llena de abajo arriba.
- `dt` limitado a 50 ms.

**Gemas**

| Tipo | Forma     | Color      |
| ---- | --------- | ---------- |
| 1    | Rombo     | `--red`    |
| 2    | Hexágono  | `--orange` |
| 3    | Triángulo | `--yellow` |
| 4    | Cuadrado  | `--green`  |
| 5    | Círculo   | `--blue`   |
| 6    | Estrella  | `--violet` |

- La forma distingue cada tipo aunque no se distinga el color.

**Estado inicial**

- Nivel 1, 0 puntos y 25 movimientos.
- El tablero se genera al azar, sin ninguna alineación de 3 y con al menos 1 jugada válida.
- El cursor empieza en la columna 4, fila 4, contando desde 1. No hay gema elegida.

**Intercambios**

- Solo se intercambian dos gemas vecinas en horizontal o vertical.
- El intercambio es válido si crea una alineación o si una de las dos es un prisma.
- Un intercambio válido gasta 1 movimiento.
- Un intercambio no válido se deshace y no gasta nada.
- El intercambio dura 150 ms. Al deshacerse dura otros 150 ms.

**Cascadas**

- Una alineación es una fila o columna de 3 o más gemas seguidas del mismo tipo. No hay diagonales.
- Se resuelven a la vez todas las alineaciones del tablero.
- Las gemas tardan 200 ms en desaparecer.
- Después caen a 80 ms por casilla y entran gemas nuevas al azar por arriba.
- Si hay nuevas alineaciones, empieza otro paso de cascada.
- El multiplicador es el número de paso: 1 en la jugada, 2 en la primera cascada. El tope es 8.
- Desde el multiplicador 2 aparece `x2`, `x3`, etc. sobre las gemas, durante 700 ms.
- Mientras se resuelve, se puede mover el cursor, pero no elegir ni intercambiar.

**Gemas especiales**

| Gema   | Cómo se crea                                                               | Qué hace                                                                         |
| ------ | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Rayo   | 4 en línea. Conserva el tipo y lleva una raya en la dirección de la línea. | Al desaparecer, limpia su fila (línea horizontal) o su columna (línea vertical). |
| Prisma | 5 o más en línea. Es blanco, no tiene tipo y no forma alineaciones.        | Al intercambiarlo con una gema, limpia todas las de ese tipo y él mismo.         |

- La especial aparece en la casilla de la línea que movió el jugador. En cascadas, en la casilla central de la línea (índice `floor(largo / 2)` desde 0).
- Si esa casilla ya tiene una especial, la nueva va a la primera casilla normal de la línea, y la antigua se activa. Sin casillas normales, no se crea.
- Prisma con prisma limpia las 64 casillas.
- Prisma con rayo limpia el tipo del rayo, y todos los rayos de ese tipo se activan.
- Un prisma alcanzado por un rayo limpia el tipo más abundante del tablero. En empate, el de número menor.
- Las activaciones se encadenan dentro del mismo paso. Cada especial se activa una sola vez.
- Las formas en L o en T se tratan como dos líneas. No crean gema bomba.

**Puntuación**

| Acción                                              | Puntos             |
| --------------------------------------------------- | ------------------ |
| Cada gema que desaparece o se convierte en especial | 10 × multiplicador |
| Completar un nivel, por cada movimiento sobrante    | 20 × nivel         |
| Ganar la partida                                    | 5.000              |

- Una gema cuenta una sola vez por paso, aunque esté en dos líneas.
- No hay techo natural, porque las cascadas dependen del azar. La puntuación se limita a 1.000.000.
- Referencia: cumplir justo las 10 metas suma 15.700. El bonus máximo teórico por movimientos es 24.780 (24 × 20 × 28 en los niveles 1 a 7 y 21 × 20 × 27 en los niveles 8 a 10). Con la victoria, una partida excelente ronda 45.000.

**Niveles**

La meta son los puntos ganados dentro del nivel, sin contar el bonus de movimientos.

| Nivel | Tipos de gema | Movimientos | Meta  | Puntos por movimiento necesarios |
| ----- | ------------- | ----------- | ----- | -------------------------------- |
| 1     | 5             | 25          | 1.000 | 40                               |
| 2     | 5             | 25          | 1.200 | 48                               |
| 3     | 5             | 25          | 1.500 | 60                               |
| 4     | 6             | 25          | 1.200 | 48                               |
| 5     | 6             | 25          | 1.400 | 56                               |
| 6     | 6             | 25          | 1.600 | 64                               |
| 7     | 6             | 25          | 1.800 | 72                               |
| 8     | 6             | 22          | 1.800 | 82                               |
| 9     | 6             | 22          | 2.000 | 91                               |
| 10    | 6             | 22          | 2.200 | 100                              |

- No hay nivel 11: completar el 10 es la victoria.

**Cambio de nivel y fin de partida**

- La meta se comprueba cuando la cascada termina, nunca a mitad.
- Al alcanzarla se suma el bonus, sube el nivel y cae un tablero nuevo en 900 ms. No se conservan gemas especiales.
- **Victoria:** alcanzar la meta del nivel 10. Se suman el bonus de movimientos y 5.000. El modal muestra "¡VICTORIA!".
- **Derrota:** quedar en 0 movimientos sin la meta. El modal muestra "FIN DEL JUEGO".
- El motor pasa `{ won: true, text: "" }` a `onGameOver` solo en la victoria.
- `onGameOver` se llama una vez, cuando termina la última animación.

**Estados**

| Estado      | Qué pasa                            | Sale a                                                  |
| ----------- | ----------------------------------- | ------------------------------------------------------- |
| `idle`      | Espera una jugada.                  | `swapping`                                              |
| `swapping`  | Se anima el intercambio.            | `clearing`, o `idle` si no es válido                    |
| `clearing`  | Desaparecen gemas.                  | `falling`                                               |
| `falling`   | Caen y entran gemas.                | `clearing`, `shuffling`, `levelup`, `gameover` o `idle` |
| `shuffling` | Se rebaraja en 500 ms.              | `idle`                                                  |
| `levelup`   | Cae el tablero del nivel siguiente. | `idle`                                                  |
| `gameover`  | No acepta entrada.                  | Fin                                                     |

La pausa no es un estado del motor: congela todos los temporizadores del estado actual.

**Casos límite**

- **Sin jugadas válidas:** se rebarajan las gemas, conservando las especiales, sin gastar movimientos. El resultado no tiene alineaciones y tiene al menos 1 jugada. Tras 100 intentos fallidos se genera un tablero nuevo.
- Un prisma en el tablero cuenta como jugada válida.
- El último movimiento alcanza la meta: se pasa de nivel, no se pierde.
- Pulsar FIN a mitad de una cascada guarda la puntuación que muestra el HUD.
- Pausar o perder el foco suelta la gema elegida y cancela el arrastre.
- Redimensionar la ventana en pausa repinta el tablero sin avanzar.
- `destroy()` a mitad de una animación no llama a ningún callback.
- Un nombre vacío no se puede guardar y uno largo se corta a 10: ya lo hace la app.
- Si falla el guardado, la app muestra el error y permite reintentar.
- Si el navegador no permite audio, el juego sigue en silencio.

### Controles

**Teclado**

- Las flechas y `WASD` mueven el cursor una casilla. El cursor no da la vuelta en los bordes.
- `Espacio` o `Enter` eligen la gema del cursor. Sobre la misma gema, la sueltan.
- Con una gema elegida, una dirección la intercambia con esa vecina. El cursor sigue a la gema si el intercambio es válido.
- Las repeticiones (`e.repeat`) mueven el cursor, pero no intercambian ni eligen.
- `X` suelta la gema elegida. `M` silencia.
- El motor lee `e.code` en `window`, solo con la partida en marcha, e ignora los campos de texto.
- Las flechas y `Espacio` no desplazan la página ni pulsan botones.

**Ratón y toque**

- Se usan Pointer Events sobre el canvas, con captura del puntero.
- Tocar una gema la elige. Tocar una vecina las intercambia. Tocar otra lejana elige esa.
- Arrastrar una gema 36 px de mundo o más en una dirección la intercambia con esa vecina.
- La conversión de puntero a mundo tiene en cuenta el escalado y el centrado.
- Los toques fuera del tablero no hacen nada.

**Mando**

- D-pad mueve el cursor y, con una gema elegida, la intercambia.
- A elige. B suelta.
- Con el mando se puede completar la partida sin tocar el canvas.

### Gráficos y sonido

- No hay archivos en `public/games/`. Todo se dibuja en canvas con las variables de `app/globals.css`.
- Cada gema cabe en 56 × 56 px, con relleno, borde claro y brillo.
- Cursor: marco `--cyan` de 3 px. Gema elegida: marco `--yellow` que late.
- Barra de meta: borde `--line` y relleno `--magenta`, sin cifras.
- El canvas no muestra puntuación, movimientos, nivel, "PAUSA" ni "GAME OVER".

| Sonido (`lib/gemas-combo/audio.ts`) | Cuándo                        | Forma                                            |
| ----------------------------------- | ----------------------------- | ------------------------------------------------ |
| `cambio`                            | Intercambio válido            | Seno, 440 Hz, 60 ms                              |
| `error`                             | Intercambio no válido         | Cuadrada, 140 Hz, 100 ms                         |
| `rompe`                             | Cada paso de cascada          | Triángulo, `523 × 2^((paso - 1) / 6)` Hz, 120 ms |
| `especial`                          | Se activa un rayo o un prisma | Sierra, de 300 a 1.200 Hz, 200 ms                |
| `nivel`                             | Nivel superado                | Arpegio 523, 659, 784, 1.047 Hz, 100 ms por nota |

El volumen y el silencio son la preferencia `av-sound`, leída con `getSound` y `toggleMute` de `lib/caida/audio.ts`.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`.

1. Añadir `moves` a `GameStats` en `lib/engine.ts`, la casilla en `components/game-hud.tsx` y `player.hud.moves` en el diccionario. Verificación: `npm run build` compila y los juegos actuales no muestran la casilla.
2. Añadir `pointer` a `RealGame` en `components/games/registry.ts`, `data-pointer` en `components/game-player.tsx` y la regla en `app/globals.css`. Verificación: en emulación táctil, BLOQUE BUSTER sigue sin reaccionar a toques sobre el canvas.
3. Crear `lib/gemas-combo/board.ts`: generar tablero, buscar alineaciones, buscar jugadas y rebarajar. Sin canvas ni `window`, con columnas, filas y casillas vacías como parámetros. Verificación: `npm run build` compila.
4. Crear `lib/gemas-combo/gems.ts` (dibujo de las gemas) y `lib/gemas-combo/audio.ts`. Verificación: `npm run build` compila.
5. Crear `lib/gemas-combo/engine.ts` con `createGemasCombo`: intercambios, cascadas y puntuación del nivel 1. `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners. Verificación: `npm run build` compila.
6. Añadir al motor las gemas especiales, los 10 niveles, la victoria y la derrota. Verificación: `npm run build` compila.
7. Añadir la entrada del registro, los botones y textos ES y EN en el diccionario y la clase `cover-gems`. Verificación: `npm run lint` y `npm run build`.
8. Crear la migración `<marca de tiempo>_jam_gemas_combo.sql` y aplicarla con el MCP de Supabase. Verificación: se juega en `/games/gemas-combo/jugar` y una partida guardada aparece en `/games/gemas-combo` y en `/salon`.
9. Actualizar la lista de juegos reales de `CLAUDE.md`. Probar en escritorio y en táctil (390×844 y 360×740), y revisar los demás juegos reales y uno simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` o tocar la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El HUD muestra puntuación, movimientos y nivel, sin vidas ni líneas.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la puntuación del HUD.
- [ ] "JUGAR DE NUEVO" empieza en el nivel 1 con 0 puntos y 25 movimientos.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Los demás juegos, reales y simulados, siguen funcionando.
- [ ] Los textos del juego y de la ficha cambian entre ES y EN.

**Juego**

- [ ] El tablero inicial no tiene alineaciones y tiene al menos una jugada.
- [ ] Un intercambio no válido vuelve atrás y no gasta movimiento.
- [ ] Un intercambio válido gasta 1 movimiento.
- [ ] Alinear 3 gemas en la jugada suma 30.
- [ ] La primera cascada suma el doble por gema y muestra `x2`.
- [ ] Alinear 4 crea un rayo, y al romperlo se limpia su fila o columna.
- [ ] Alinear 5 crea un prisma, y al intercambiarlo se limpia un tipo.
- [ ] Prisma con prisma limpia las 64 casillas.
- [ ] Sin jugadas válidas, el tablero se rebaraja sin gastar movimientos.
- [ ] Alcanzar la meta suma 20 × nivel por movimiento sobrante y sube de nivel.
- [ ] Desde el nivel 4 aparecen 6 tipos de gema.
- [ ] Quedarse sin movimientos sin la meta abre "FIN DEL JUEGO".
- [ ] Superar el nivel 10 suma 5.000 y abre "¡VICTORIA!".
- [ ] La partida se puede jugar solo con teclado, solo con ratón y solo con el mando.
- [ ] En táctil, tocar y arrastrar sobre el canvas elige e intercambia gemas.
- [ ] El canvas no muestra marcador, movimientos, nivel ni "GAME OVER".
- [ ] `M` silencia y la preferencia se conserva al recargar.

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'gemas-combo'`.
- [ ] La puntuación aparece en `/games/gemas-combo` y en `/salon`.
- [ ] La puntuación guardada es un entero entre 0 y 1.000.000.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- **Movimientos contados** y no reloj. La urgencia queda para el JAM-02.
- **10 niveles con victoria.** La alternativa es un modo sin fin.
- **Metas de la tabla de niveles.** Son estimadas: nadie las ha jugado todavía.
- **Toque sobre el canvas**, que exige el campo nuevo `pointer`. Sin él, en táctil solo habría mando.
- **Dos fichas** en el catálogo, una por variante.
- **Nombre** COMBO GEMAS y color magenta.

### Decisiones

- **Sí:** ficha nueva. **No:** reutilizar una simulada, porque `gloton` y `duelo-pixel` no encajan.
- **Sí:** campo `moves` en el HUD. **No:** usar "Vidas" o "Líneas" para otra cosa, ni dibujar la cifra en el canvas.
- **Sí:** dos especiales. **No:** bomba en L o en T, que añade casos sin cambiar la estrategia.
- **Sí:** bonus por movimiento sobrante, para distinguir buenos jugadores. **No:** seguir jugando tras cumplir la meta.
- **Sí:** 5 tipos al principio y 6 después. **No:** 7 tipos, que deja muy pocas jugadas.
- **Sí:** gemas en canvas con forma y color. **No:** spritesheet, porque no hay assets de gemas en el repositorio.
- **Sí:** un `id` por variante. **No:** un selector de modo en un solo juego, que mezclaría puntuaciones porque `scores` no tiene columna de modo.

## Riesgos identificados

| Riesgo                                                       | Mitigación                                                                             |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Las metas son demasiado fáciles o difíciles                  | Jugar 3 partidas antes del paso 8 y ajustar solo la tabla de niveles.                  |
| Las casillas miden unos 33 px en un móvil de 390 px          | Arrastrar tolera la imprecisión y el mando es la alternativa.                          |
| Activar el puntero en táctil afecta a otros juegos           | La regla CSS solo aplica con `data-pointer`.                                           |
| El toque sobre el canvas desplaza la página                  | `touch-action: none` ya se aplica a `.av-player canvas`. Comprobarlo en un móvil real. |
| Una cascada larga bloquea al jugador                         | Cada paso dura menos de 1 s y el cursor sigue respondiendo.                            |
| Los rayos y prismas encadenan activaciones sin fin           | Cada especial se activa una sola vez.                                                  |
| Con `cacheComponents`, el catálogo puede no mostrar la ficha | Comprobar tras la migración y reconstruir si falta.                                    |

## Qué **no** está en este spec

- El modo MAREA DE GEMAS.
- Bomba en L o T, pistas, deshacer ni power-ups comprables.
- Objetivos por color ni casillas bloqueadas.
- Skins, temas ni selector de nivel.
- Música ni botón de silencio.

Cada una de estas cosas, si llega, va en su propio spec.
