# SPEC JAM-01 — Juego GLOTÓN en el reproductor

> **Estado:** Borrador
> **Depende de:** SPEC 06, SPEC 07, SPEC 11, SPEC 17, SPEC 18
> **Fecha:** 2026-12-28
> **Tema de la jam:** GLOTÓN: devorar en un laberinto mientras te persiguen
> **Objetivo:** Crear un juego original de laberinto en la ficha `gloton`, en el que la barriga llena vale más puntos pero frena a la criatura, con HUD de la app, mando táctil y ranking en Supabase.

## Por qué existe este spec

`gloton` sigue simulada y no hay código de referencia que portar. El motor se escribe desde cero con las reglas de este spec.

El juego no replica ningún clásico. El personaje, los cuatro espectros, sus conductas, los laberintos, la puntuación, el arte y el sonido son propios.

El tema se refleja en la **barriga**:

- Cada bocado se acumula en la barriga.
- La barriga solo se convierte en puntos extra al volver a la madriguera, en el centro del laberinto.
- Cuanto más llena está, más vale cada bocado y más lenta va la criatura.
- Si un espectro la atrapa, lo acumulado se pierde.

Devorar y huir son la misma decisión: seguir comiendo o volver a digerir.

## Alcance

**Dentro:**

- Motor de GLOTÓN en TypeScript, escrito desde cero: movimiento por casillas, bocados, barriga, madriguera, píldoras y cuatro espectros con conductas distintas.
- 2 laberintos propios que se alternan a lo largo de 8 niveles.
- Victoria al limpiar el nivel 8 y derrota al perder la última vida.
- Criatura, espectros y laberinto dibujados en canvas con las variables de color de `app/globals.css`.
- Sonidos sintetizados con Web Audio, sin archivos.
- Control con flechas, `WASD` y el D-pad del mando táctil.
- Textos del juego en español e inglés.
- HUD de la app con puntuación, vidas y nivel.
- Portada `cover-glot` redibujada con la criatura propia.
- Ranking de `gloton` activado en Supabase.

**Fuera de alcance (para otros specs):**

- Eructo, compuertas y golosinas (JAM-02).
- Skins, temas de pantalla y selector de nivel.
- Gestos de deslizamiento.
- Botón y control de volumen.
- Cambios en los textos, la categoría, el color o el orden de la ficha.
- Convertir en juego real `duelo-pixel`.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos de base de datos nuevos. La ficha `gloton` ya existe (`ARCADE`, `yellow`, `cover-glot`, `sort_order` 4). Solo cambia una columna, con una migración nueva:

| Tabla   | Fila            | Columna           | Antes   | Después |
| ------- | --------------- | ----------------- | ------- | ------- |
| `games` | `id = 'gloton'` | `has_leaderboard` | `false` | `true`  |

El contrato de `lib/engine.ts` no cambia. El motor exporta `createGloton`, de tipo `CreateGame`, y no usa `GameOptions`. No dibuja texto, así que no necesita `lang`. `GameStats` ya tiene `lives` y `level`.

### Registro

Entrada nueva en `components/games/registry.ts`. No hay campos nuevos en `RealGame` y no se usa `extras`.

| Campo    | Valor de `gloton`         |
| -------- | ------------------------- |
| `create` | `createGloton`            |
| `hud`    | `{ lives: 3, level: 1 }`  |
| `touch`  | `[UP, DOWN, LEFT, RIGHT]` |

Los textos van en `games.gloton`, dentro de `lib/i18n/dictionary.ts`:

| Campo         | Español                        | Inglés                   |
| ------------- | ------------------------------ | ------------------------ |
| `title`       | `"GLOTÓN"`                     | `"GLUTTON"`              |
| `startPrompt` | `"PULSA ESPACIO PARA EMPEZAR"` | `"PRESS SPACE TO START"` |

No hay `credit`, porque no hay assets de terceros. Los textos de `catalog.gloton` no cambian.

| Teclas                 | Acción (ES / EN) |
| ---------------------- | ---------------- |
| `←` `↑` `↓` `→` `WASD` | Mover / Move     |
| `M`                    | Silenciar / Mute |
| `P` `Esc`              | Pausa / Pause    |

| Hueco del mando               | `code`                                            | Acción    |
| ----------------------------- | ------------------------------------------------- | --------- |
| `up`, `down`, `left`, `right` | `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight` | Mover     |
| `a`, `b`                      | ninguno                                           | Atenuados |

Ningún botón usa `repeat`: la criatura conserva la dirección.

### Reglas de GLOTÓN

**Mundo**

- Mundo lógico de 800 × 600, escalado y centrado, con fondo negro.
- Laberinto de 25 columnas × 17 filas de 32 px (800 × 544), con su borde superior en `y = 28`.
- Las casillas se nombran `(columna, fila)`, desde `(0, 0)` arriba a la izquierda.
- `dt` limitado a 50 ms. El movimiento se simula en pasos de 8 px como máximo.

**Laberintos**

Leyenda: `#` pared, `.` bocado, `o` píldora, `G` grieta, `M` madriguera y espacio en blanco para la plaza sin bocados.

Laberinto 1, **La Despensa** (niveles 1, 3, 5 y 7). Tiene 210 bocados.

```text
#########################
#G...............o.....G#
#.#####.###.#.#.#####.#.#
#.#.........#...#.....#.#
#.#.###.#.###.#.#.###.#.#
#o......#...........#...#
#.###.#.#.#.###.#.#.###.#
#...#......   ..#.......#
#.#.#####.# M #.#####.#.#
#.......#..   ......#...#
#.###.#.#.###.#.#.#.###.#
#...#...........#......o#
#.#.###.#.#.###.#.###.#.#
#.#.....#...#.........#.#
#.#.#####.#.#.###.#####.#
#G.....o...............G#
#########################
```

Laberinto 2, **La Bodega** (niveles 2, 4, 6 y 8). Tiene 212 bocados.

```text
#########################
#G...............o.....G#
#.#.#.###.#####.###.#.#.#
#.#.#...............#...#
#.#.###.#.#.###.#.#.#.#.#
#o#...#...#.......#...#.#
#.#.#.###.#.#.#.###.#.#.#
#..........   #.......#.#
#.###.###.# M #.###.###.#
#.#.......#   ..........#
#.#.#.###.#.#.#.###.#.#.#
#.#...#.......#...#...#o#
#.#.#.#.#.###.#.#.###.#.#
#...#...............#.#.#
#.#.#.###.#####.###.#.#.#
#G.....o...............G#
#########################
```

- Los dos laberintos tienen simetría de giro de 180°, no de espejo.
- Ninguna casilla abierta tiene una sola salida.
- No hay túneles que crucen los bordes.

**La madriguera**

- Es la casilla `(12, 8)`, en el centro de una plaza de 3 × 3 sin bocados.
- La criatura empieza y renace en ella.
- Los espectros pueden cruzarla. No es un refugio.

**Estado inicial**

- Nivel 1, 0 puntos, 3 vidas y barriga vacía.
- Todo está quieto hasta la primera pulsación de una dirección abierta.
- El `Espacio` que cierra la pantalla de inicio no mueve nada.

**Movimiento**

- La criatura se mueve por el centro de los pasillos.
- La última dirección pulsada se recuerda hasta que pueda aplicarse, en el centro de una casilla.
- El giro de 180° se aplica en el acto.
- Contra una pared, sin otra dirección válida, la criatura se detiene.

**La barriga**

- Cada bocado añade 1 a la barriga. Cada espectro devorado añade 5.
- La capacidad es 40. El exceso se pierde, pero el bocado sigue puntuando sus 5 puntos.

| Tramo | Bocados en la barriga | Multiplicador | Velocidad de la criatura | Radio dibujado |
| ----- | --------------------- | ------------- | ------------------------ | -------------- |
| 1     | 0 a 9                 | ×1            | 160 px/s                 | 11 px          |
| 2     | 10 a 19               | ×2            | 147 px/s                 | 12,5 px        |
| 3     | 20 a 29               | ×3            | 134 px/s                 | 14 px          |
| 4     | 30 a 40               | ×4            | 122 px/s                 | 15,5 px        |

- **Digerir:** al entrar en la madriguera se suman `5 × bocados × multiplicador` puntos y la barriga queda vacía.
- Digerir es instantáneo y no detiene a la criatura.
- Con 9 bocados se cobran 45 puntos, con 20 se cobran 300 y con 40 se cobran 800.
- Al limpiar un nivel, la barriga se digiere sola con la misma fórmula.
- Al perder una vida, la barriga se vacía sin puntuar.

**Píldoras y espanto**

- Hay 4 píldoras por nivel, en `(17, 1)`, `(1, 5)`, `(23, 11)` y `(7, 15)`.
- Al comer una, los espectros que están en el laberinto quedan espantados, dan media vuelta y huyen.
- Los que aún no han salido de su grieta no se ven afectados.
- Un espectro espantado huye por la salida que más lo aleja, al 60 % de su velocidad, y puede devorarse.
- El espanto parpadea durante sus últimos 2 s.
- Otra píldora durante el espanto reinicia su duración y la cadena.
- Devorar espectros con la misma píldora vale 100, 250, 450 y 700 puntos.
- Un espectro devorado desaparece. Reaparece en su grieta 4 s después, con la grieta parpadeando el último segundo.
- El espectro que reaparece no está espantado, así que cada píldora permite devorar 4 como máximo.

**Espectros**

| Nombre   | Grieta     | Color       | Silueta                           | Conducta                                                                                                                                                   |
| -------- | ---------- | ----------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SABUESO  | `(1, 1)`   | `--magenta` | Gota con hocico en punta y un ojo | Va a la casilla donde estaba la criatura hace 1,5 s, o a la madriguera si aún no hay rastro. Con 20 o más bocados en la barriga, va a su casilla actual.   |
| TRAMPERO | `(23, 1)`  | `--violet`  | Triángulo con dos pinzas          | Va al siguiente cruce de 3 o más salidas en el camino de la criatura, siguiendo su pasillo hasta 12 casillas. A 3 casillas o menos, va a por ella.         |
| PORTERO  | `(23, 15)` | `--cyan`    | Farol cuadrado con dos ojos       | Con 10 o más bocados en la barriga, va al punto medio del camino más corto entre la criatura y la madriguera. Con menos, ronda las 8 casillas de la plaza. |
| VIGÍA    | `(1, 15)`  | `--green`   | Anillo con un ojo grande          | Deambula al azar. Si ve a la criatura en línea recta sin paredes, carga a por ella un 15 % más rápido, hasta 1 s después de perderla de vista.             |

- Cada espectro decide en el centro de cada casilla.
- Elige la salida con el camino más corto a su objetivo, calculado por anchura sobre la rejilla.
- No da media vuelta, salvo al empezar el espanto.
- Los empates se resuelven en este orden: arriba, izquierda, abajo, derecha.
- **Descanso:** cada 24 s de juego, los cuatro deambulan al azar durante 4 s. El contador se detiene durante el espanto.
- Salen de sus grietas uno a uno, en este orden: SABUESO, TRAMPERO, PORTERO y VIGÍA.
- El primero sale al empezar a moverse la criatura. Los demás, cada intervalo de salida del nivel.

**Colisiones**

- Hay contacto si los centros están a menos de 20 px.
- Contacto con un espectro espantado: se devora.
- Contacto con un espectro normal: se pierde una vida.

**Dificultad**

| Nivel | Laberinto | Espectros (px/s) | Espanto (s) | Intervalo de salida (s) |
| ----- | --------- | ---------------- | ----------- | ----------------------- |
| 1     | 1         | 120              | 8,0         | 4,0                     |
| 2     | 2         | 126              | 7,0         | 3,5                     |
| 3     | 1         | 132              | 6,5         | 3,0                     |
| 4     | 2         | 136              | 6,0         | 3,0                     |
| 5     | 1         | 140              | 5,0         | 2,5                     |
| 6     | 2         | 144              | 4,5         | 2,0                     |
| 7     | 1         | 148              | 4,0         | 2,0                     |
| 8     | 2         | 152              | 3,5         | 1,5                     |

- Después del nivel 8 no hay más niveles: la partida acaba en victoria.
- La criatura con la barriga en el tramo 1 siempre es más rápida que un espectro que no carga.
- Con la barriga en el tramo 4, los espectros son más rápidos desde el nivel 2.

**Puntuación**

| Acción                            | Puntos                        |
| --------------------------------- | ----------------------------- |
| Comer un bocado                   | 5                             |
| Comer una píldora                 | 25                            |
| Devorar espectros (misma píldora) | 100, 250, 450 y 700           |
| Digerir                           | `5 × bocados × multiplicador` |
| Limpiar el nivel N                | 500 × N                       |
| Victoria                          | 2.000 por cada vida restante  |

Máximo por nivel, sin contar el bonus de nivel:

| Concepto                           | Laberinto 1 | Laberinto 2 |
| ---------------------------------- | ----------- | ----------- |
| Bocados (210 o 212) × 5            | 1.050       | 1.060       |
| 4 píldoras × 25                    | 100         | 100         |
| 4 píldoras × 1.500 en espectros    | 6.000       | 6.000       |
| Digestión: (bocados + 16 × 5) × 20 | 5.800       | 5.840       |
| **Total**                          | **12.950**  | **13.000**  |

- Máximo posible: 129.800.
- Los 8 niveles suman 4 × 12.950 + 4 × 13.000 = 103.800.
- Bonus de nivel: 500 × (1 + 2 + … + 8) = 18.000.
- Bonus de victoria: 4 vidas × 2.000 = 8.000.
- Queda muy por debajo del límite de 1.000.000. El motor limita la puntuación a 1.000.000 igualmente.

**Vidas, niveles y fin de partida**

- Se empieza con 3 vidas. Al limpiar el nivel 4 se gana 1.
- Al perder una vida hay 1.200 ms de animación. Después la criatura vuelve a la madriguera y los espectros a sus grietas.
- Los bocados y píldoras ya comidos no vuelven.
- Tras renacer, todo espera a la primera pulsación de dirección.
- Un nivel se limpia al comer el último bocado. Las píldoras no cuentan.
- Entre niveles hay 1.500 ms con el laberinto parpadeando. El nivel nuevo también espera a la primera pulsación.
- **Derrota:** al perder la última vida. El modal muestra "FIN DEL JUEGO".
- **Victoria:** al limpiar el nivel 8. El motor pasa `{ won: true, text: "" }` a `onGameOver` y el modal muestra "¡VICTORIA!".
- `onGameOver` se llama una vez por partida.

### Controles

- `←` `↑` `↓` `→` y `A` `W` `S` `D` equivalen entre sí. El motor las lee en `window` por `e.code`.
- Las flechas y `Espacio` no desplazan la página ni pulsan botones durante la partida.
- El motor captura teclas solo con la partida en marcha e ignora los campos de texto.
- Al pausar o reanudar se olvida la dirección pendiente.
- En pausa, `M` no hace nada.

### Gráficos

No hay archivos de imagen. Todo se dibuja en canvas.

| Elemento   | Dibujo                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pared      | Contorno de 2 px en `--blue` con brillo.                                                                                                                      |
| Bocado     | Rombo de 6 px en `--yellow`.                                                                                                                                  |
| Píldora    | Cápsula de 16 × 10 px, mitad `--red` y mitad `--ink`, que late cada 600 ms.                                                                                   |
| Madriguera | Anillo en `--orange`. Brilla más cuanto mayor es el tramo de la barriga.                                                                                      |
| Grieta     | Zigzag de 24 px en `--ink-dim`.                                                                                                                               |
| Criatura   | Bola `--orange` con dos cuernos, dos ojos y una mandíbula inferior que baja y sube al comer. No usa boca en forma de cuña. Los ojos miran hacia donde avanza. |
| Espectro   | Su silueta y color de la tabla. Espantado, solo contorno en `--ink` y ojos en espiral.                                                                        |
| Digestión  | Estallido de 6, 12, 18 o 24 chispas según el tramo, durante 400 ms.                                                                                           |

- El laberinto y las siluetas se pintan una vez con `createSprites` de `lib/canvas-sprites.ts` y se copian en cada fotograma.
- El canvas no muestra puntuación, vidas, nivel, textos, "PAUSA" ni "GAME OVER".
- La portada `.cover-glot` se redibuja en `app/globals.css`: la criatura con cuernos en `--orange`, tres rombos `--yellow` y un espectro `--magenta` en gota, sobre el fondo actual. Desaparece el círculo amarillo con cuña.

### Sonido

`lib/gloton/audio.ts` (nuevo) sintetiza con Web Audio. El silencio y el volumen son los de la preferencia `av-sound`, con `getSound` y `toggleMute` de `lib/caida/audio.ts`.

| Sonido      | Cuándo                    | Forma      | Notas                                                |
| ----------- | ------------------------- | ---------- | ---------------------------------------------------- |
| `bocado`    | Comer un bocado           | `square`   | Alterna 330 y 392 Hz, 40 ms                          |
| `digestion` | Digerir                   | `sine`     | De 220 a 90 Hz en 300 ms                             |
| `pildora`   | Comer una píldora         | `triangle` | 392, 523 y 659 Hz, 80 ms cada una                    |
| `devorar`   | Devorar un espectro       | `sawtooth` | De 150 a 600 Hz en 180 ms                            |
| `carga`     | El VIGÍA empieza a cargar | `square`   | 880 Hz dos veces, 60 ms                              |
| `muerte`    | Perder una vida           | `sawtooth` | De 500 a 60 Hz en 800 ms                             |
| `nivel`     | Limpiar un nivel          | `triangle` | 523, 659, 784 y 1047 Hz, 100 ms cada una             |
| `victoria`  | Ganar                     | `triangle` | 523, 659, 784, 1047, 1319 y 1568 Hz, 120 ms cada una |

El contexto de audio se crea al empezar la partida. Si el navegador lo bloquea, el juego sigue en silencio.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la portada, usar `/frontend-design`, según `CLAUDE.md`.

1. Crear `lib/gloton/config.ts` (constantes y tabla de niveles) y `lib/gloton/mazes.ts` (los 2 laberintos como listas de 17 cadenas de 25 caracteres). Verificación: `npm run build` compila, cada laberinto cuenta 210 y 212 bocados, todas las casillas abiertas están conectadas y ninguna tiene una sola salida.
2. Crear `lib/gloton/engine.ts` con `createGloton`: bucle, movimiento, bocados, barriga, madriguera, niveles y puntuación, todavía sin espectros. Sin variables globales ni acceso a `window` al importar. Colores leídos con `getComputedStyle`. `destroy()` cancela el `requestAnimationFrame` y quita los listeners. Verificación: `npm run build` compila.
3. Añadir `games.gloton` en español e inglés a `lib/i18n/dictionary.ts` y la entrada `gloton` a `components/games/registry.ts`. Verificación: en `/games/gloton/jugar` se recorren los laberintos y el HUD muestra 3 vidas.
4. Crear `lib/gloton/specters.ts` con las 4 conductas, el descanso, las grietas y las colisiones, y conectarlo al motor con las píldoras y el espanto. Verificación: se gana y se pierde una partida.
5. Crear `lib/gloton/audio.ts` y lanzar los sonidos desde el motor. Verificación: suenan y `M` los silencia.
6. Redibujar `.cover-glot` en `app/globals.css`. Verificación: la biblioteca muestra la portada nueva en `/games`.
7. Crear en `supabase/migrations/` la migración `<marca de tiempo>_ranking_gloton.sql` que pone `has_leaderboard = true` en `gloton`, y aplicarla con el MCP de Supabase. Verificación: una partida guardada aparece en `/games/gloton` y en `/salon`.
8. Actualizar en `CLAUDE.md` las listas de juegos reales y simulados. Verificación: `gloton` figura solo entre los reales.
9. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/gloton/jugar` con teclado y en 390 × 844 y 360 × 740, los demás juegos reales y `duelo-pixel`.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta superar la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en el nivel 1 con 0 puntos, 3 vidas y la barriga vacía.
- [ ] En 390 × 844 y 360 × 740 se juega solo con el mando, con canvas y mando visibles a la vez.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada, sonidos ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Los demás juegos, reales y simulados, siguen funcionando.

**Juego**

- [ ] La pantalla de inicio y los controles se ven en español y en inglés.
- [ ] Nada se mueve hasta la primera pulsación de una dirección abierta.
- [ ] Las flechas, `WASD` y el D-pad mueven la criatura, y un giro pulsado antes del cruce se aplica al llegar.
- [ ] Comer un bocado suma 5 puntos y 1 a la barriga.
- [ ] Con 10, 20 y 30 bocados la criatura crece y va más lenta.
- [ ] La barriga no pasa de 40.
- [ ] Entrar en la madriguera con 20 bocados suma 300 puntos y vacía la barriga.
- [ ] Perder una vida vacía la barriga sin sumar puntos.
- [ ] Limpiar un nivel digiere la barriga, suma 500 por el nivel y carga el otro laberinto.
- [ ] Comer una píldora suma 25 y espanta a los espectros que están en el laberinto.
- [ ] Devorar 4 espectros con una píldora suma 100, 250, 450 y 700, y 5 bocados cada uno.
- [ ] Un espectro devorado reaparece en su grieta a los 4 s sin estar espantado.
- [ ] El SABUESO persigue la posición actual con 20 o más bocados en la barriga.
- [ ] El PORTERO se interpone hacia la madriguera con 10 o más bocados en la barriga.
- [ ] El TRAMPERO se dirige al siguiente cruce de la criatura.
- [ ] El VIGÍA acelera al verla en línea recta.
- [ ] Cada 24 s los espectros deambulan durante 4 s.
- [ ] Limpiar el nivel 4 da una vida.
- [ ] Perder la última vida abre el modal con "FIN DEL JUEGO".
- [ ] Limpiar el nivel 8 suma 2.000 por vida y abre el modal con "¡VICTORIA!".
- [ ] Suenan los efectos y `M` los silencia, también tras recargar.
- [ ] El canvas no muestra marcador, vidas, nivel ni "GAME OVER".
- [ ] La portada de `gloton` muestra la criatura con cuernos y ningún círculo con cuña.

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'gloton'`.
- [ ] La puntuación aparece en `/games/gloton` y en `/salon`.
- [ ] En `games`, solo `duelo-pixel` queda con `has_leaderboard = false`.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- El giro propio es la barriga con digestión en la madriguera.
- La partida tiene 8 niveles y termina en victoria. No es infinita.
- La criatura es naranja y con cuernos, aunque la ficha conserva el color `yellow`.
- Se redibuja la portada `cover-glot`, porque la actual recuerda al clásico.
- En inglés el título sigue siendo "GLUTTON", como en el catálogo.
- El sonido sintetizado entra en la base.
- La barriga se ve en el tamaño de la criatura, sin contador numérico.

### Decisiones

- **Sí:** usar la ficha `gloton`. **No:** crear una ficha nueva, que la duplicaría.
- **Sí:** barriga que puntúa al digerir y frena. **No:** puntos directos sin riesgo, que dejan el juego sin decisión propia.
- **Sí:** madriguera central sin protección. **No:** refugio seguro, que invita a esperar.
- **Sí:** espectros que entran por grietas en las esquinas. **No:** una casa central.
- **Sí:** conductas ligadas a la barriga, al rastro, a los cruces y a la línea de visión. **No:** las cuatro conductas del clásico ni sus fases de dispersión.
- **Sí:** dos laberintos propios con simetría de giro y sin túneles. **No:** laberinto en espejo con túneles laterales.
- **Sí:** cadena de 100, 250, 450 y 700. **No:** la cadena que duplica.
- **Sí:** 8 niveles con victoria. **No:** niveles sin fin, sin techo de puntuación calculable.
- **Sí:** HUD con los campos actuales. **No:** un campo de barriga en `GameStats`, que obliga a tocar el reproductor.
- **No:** skins en este spec. Se añaden después, como en los demás juegos.

## Riesgos identificados

| Riesgo                                                      | Mitigación                                                                                         |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| El juego se percibe como una copia del clásico              | Criatura con cuernos, siluetas, conductas, laberintos, tablas y sonidos propios, sin boca en cuña. |
| En un móvil de 360 px cada casilla mide unos 14 px          | Siluetas distintas además del color, y nada de detalles menores de 4 px del mundo.                 |
| La barriga pasa inadvertida al no tener número              | Cuatro tamaños de criatura, brillo de la madriguera y estallido proporcional al digerir.           |
| Dos espectros encierran a la criatura                       | Ningún callejón sin salida, descansos periódicos y salida escalonada.                              |
| Calcular caminos en cada fotograma cuesta                   | Calcular solo cuando un espectro llega al centro de una casilla, sobre 425 casillas.               |
| Una fila del laberinto se copia mal                         | El paso 1 verifica longitud, número de bocados, conexión y ausencia de callejones.                 |
| Con `cacheComponents`, el catálogo puede seguir sin ranking | Comprobar el modal de `gloton` tras aplicar la migración y reconstruir si falta.                   |

## Qué **no** está en este spec

- Eructo, compuertas ni golosinas.
- Skins, temas ni selector de nivel.
- Gestos de deslizamiento.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec.
