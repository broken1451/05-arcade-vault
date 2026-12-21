# SPEC JAM-02 — INVASORES completa

> **Estado:** Borrador
> **Depende de:** SPEC 06, SPEC 07, SPEC JAM-01
> **Fecha:** 2026-12-21
> **Tema de la jam:** INVASORES (id `invasores`), shooter de oleadas estilo Space Invaders
> **Objetivo:** Ampliar `invasores` a 15 oleadas con 3 jefes, invasores blindados, power-ups, vidas extra y sonido sintetizado con tecla `M`.

## Por qué existe este spec

El juego base (JAM-01) es una defensa de 10 oleadas parecidas entre sí: cambian la velocidad y las bombas, pero no lo que hay que hacer. Esta ampliación le da ritmo y objetivos de partida: tres oleadas de jefe que cortan el patrón, invasores que exigen dos disparos, cápsulas que recompensan abatir al UFO y un sonido que cierra el bucle del tema. La formación ya se acelera al perder tropas, y ahora además se oye: la marcha de cuatro notas acelera con ella.

El tema se refleja en que los invasores dejan de ser un decorado repetido. Los blindados fuerzan a elegir a quién se dispara primero, los jefes obligan a esquivar abanicos de bombas en lugar de erosionar una formación, y las cápsulas hacen que el UFO, antes un extra opcional, sea una decisión de riesgo: perseguirlo cuesta tiempo con la formación bajando.

La ampliación no toca la base de datos ni el contrato de motores. Todos los cambios están en el motor, en su tabla de oleadas, en un módulo de audio nuevo y en una línea del registro.

## Alcance

**Dentro:**

- Pasar de 10 a 15 oleadas, con jefes en las oleadas 5, 10 y 15.
- Invasores blindados en la fila superior a partir de la oleada 6.
- Cápsulas que sueltan el UFO y los jefes, con 3 power-ups: Ráfaga, Escudo y Reparación.
- Vidas extra al derrotar a un jefe, con un máximo de 5.
- Sonido sintetizado con Web Audio y tecla `M` para silenciar, con la preferencia `av-sound` de CAÍDA.
- Nuevas reglas de puntuación para las oleadas, los blindados y los jefes, y un máximo recalculado.

**Fuera de alcance (para otros specs):**

- Ratón y controles táctiles.
- Modo infinito y selector de oleada.
- Temas de pantalla y skins.
- Estadísticas guardadas en `localStorage`.
- Botón y control de volumen.
- Indicadores de rachas o combos, porque el HUD de la app no tiene dónde mostrarlos.
- Cambios en los textos, la portada o el color de la ficha.
- Activar `extras` en el registro.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas, migraciones ni tipos de base de datos nuevos. `invasores` ya tiene `has_leaderboard = true` desde JAM-01, y el contrato de `lib/engine.ts` no cambia. `GameStats` ya tiene `lives` y `level`: el HUD muestra hasta 5 corazones sin cambios en `components/game-player.tsx`.

`lib/invasores/waves.ts` pasa de una tabla de 10 oleadas iguales a una tabla de 15 que distingue su tipo:

```ts
type Wave =
  | { kind: "formacion" /* oy, base, bombas… */ }
  | { kind: "jefe" /* vida, velocidad… */ };
```

### Registro

La entrada `invasores` de `components/games/registry.ts` solo gana una tecla en `controls`. No cambian `create`, `title`, `startPrompt`, `hud` ni `credit`, y no se usa `extras`.

| Teclas          | Acción    |
| --------------- | --------- |
| `←` `→` `A` `D` | Mover     |
| `Espacio`       | Disparar  |
| `M`             | Silenciar |
| `P` `Esc`       | Pausa     |

### Reglas de INVASORES completa

**Qué cambia respecto a JAM-01**

| Regla de JAM-01                                | En esta ampliación                                                            |
| ---------------------------------------------- | ----------------------------------------------------------------------------- |
| 10 oleadas; ganar al limpiar la 10             | 15 oleadas; ganar al derrotar al jefe de la 15.                               |
| Todas las oleadas son formaciones              | Las oleadas 5, 10 y 15 son jefes.                                             |
| Vidas: 3 y sin extra                           | 3 al empezar, +1 por jefe derrotado, máximo 5.                                |
| Un solo proyectil en pantalla                  | Igual, salvo con Ráfaga activa: hasta 3 y un mínimo de 180 ms entre disparos. |
| El UFO solo da puntos                          | Al derribarlo suelta una cápsula.                                             |
| Todos los invasores caen con un disparo        | Los de la fila 0 caen con dos disparos desde la oleada 6.                     |
| Sin sonido, sin `M`                            | Sonido sintetizado y `M` para silenciar.                                      |
| Puntuación máxima 107.370                      | Puntuación máxima 237.880 (se recalcula abajo).                               |
| Victoria: 2.000 por vida restante, con 3 vidas | Igual, pero con hasta 5 vidas restantes.                                      |

**Siguen igual**

- Mundo, cañón, velocidad del cañón, proyectil del jugador y reaparición con invulnerabilidad.
- Formación de 5 × 11, paso de 12 px, bajada de 24 px, paso mínimo de 70 ms e invasión en `y = 536`.
- Bombas de formación, 4 búnkeres de 73 celdas, erosión y restauración por oleada.
- Estados de la partida y sus plazos: espera, juego, impacto, entre oleadas y final.
- Controles de movimiento y disparo, captura de teclas y subpasos de 6 px para los proyectiles.
- UFO: tamaño, velocidad, máximo de 2 por oleada de formación y reglas de puntos.
- Valores de las oleadas 1 a 4 y 6 a 9: son los mismos que en la tabla de JAM-01 para el mismo número de oleada.

**Oleadas**

El multiplicador de puntos de cada oleada sigue siendo su número. En las oleadas de formación nuevas (11 a 14), la velocidad de las bombas sigue el patrón de JAM-01 (+14 px/s por oleada) con un tope de 360 px/s. Las bombas máximas siguen el patrón de +1 cada 3 oleadas con un tope de 5. El intervalo baja 70 ms por oleada con un mínimo de 450 ms.

| Oleada | Tipo      | `oy` | Base de paso (ms) | Bombas (px/s) | Bombas máx. | Intervalo (ms) | Blindados |
| ------ | --------- | ---- | ----------------- | ------------- | ----------- | -------------- | --------- |
| 1      | Formación | 64   | 560               | 220           | 2           | 1100           | No        |
| 2      | Formación | 78   | 535               | 234           | 2           | 1030           | No        |
| 3      | Formación | 92   | 510               | 248           | 2           | 960            | No        |
| 4      | Formación | 106  | 485               | 262           | 3           | 890            | No        |
| 5      | Jefe      | -    | -                 | -             | -           | -              | -         |
| 6      | Formación | 134  | 435               | 290           | 3           | 750            | Sí        |
| 7      | Formación | 134  | 410               | 304           | 4           | 680            | Sí        |
| 8      | Formación | 134  | 385               | 318           | 4           | 610            | Sí        |
| 9      | Formación | 134  | 360               | 332           | 4           | 540            | Sí        |
| 10     | Jefe      | -    | -                 | -             | -           | -              | -         |
| 11     | Formación | 134  | 310               | 360           | 5           | 450            | Sí        |
| 12     | Formación | 134  | 300               | 360           | 5           | 450            | Sí        |
| 13     | Formación | 134  | 300               | 360           | 5           | 450            | Sí        |
| 14     | Formación | 134  | 300               | 360           | 5           | 450            | Sí        |
| 15     | Jefe      | -    | -                 | -             | -           | -              | -         |

- No hay oleada 16: la partida termina con victoria al derrotar al jefe de la 15.
- La base de paso de las oleadas 12 a 14 se queda en 300 ms: bajar 25 ms por oleada daría 285, y se fija 300 como suelo. La velocidad real sigue limitada por el paso mínimo de 70 ms.
- Con `oy = 134` la invasión sigue exigiendo 10 bajadas de 24 px con la formación completa.
- `START_WAVE` sigue valiendo 1 en el código entregado.

**Invasores blindados**

- En las oleadas de formación 6 en adelante, los 11 invasores de la fila 0 (calamares) tienen 2 puntos de vida.
- El blindado sin daño se dibuja en `--red`. El primer impacto hace desaparecer el proyectil, no suma puntos y lo deja en `--magenta`, el color normal del calamar.
- El segundo impacto lo destruye y suma 60 × oleada, en lugar de 30 × oleada.
- Las bombas, la marcha y los búnkeres lo tratan como cualquier otro invasor.

**Jefes**

| Oleada | Vida | Velocidad (px/s) | Intervalo del abanico (ms) | Bombas (px/s) | Cápsulas con vida ≤ | Puntos |
| ------ | ---- | ---------------- | -------------------------- | ------------- | ------------------- | ------ |
| 5      | 16   | 110              | 1500                       | 230           | 11 y 6              | 5.000  |
| 10     | 24   | 150              | 1200                       | 260           | 16 y 8              | 10.000 |
| 15     | 32   | 190              | 950                        | 290           | 22 y 11             | 15.000 |

- El jefe es un casco de 120 × 28 con un puente de 64 × 16 centrado encima, de 120 × 44 en total. Su borde superior está en `y = 70`.
- El casco es `--magenta`, el puente `--cyan` y lleva tres ventanas de 12 × 8 en `--yellow`, centradas en el casco y separadas 32 px entre sí.
- Aparece centrado en `x = 400` tras la espera de 800 ms y se mueve en horizontal, empezando hacia la derecha. Rebota cuando su centro llega a 70 o a 730.
- Cada proyectil del jugador que lo toca le quita 1 de vida y desaparece. El jefe se dibuja en `--ink` durante 80 ms tras cada impacto.
- Sobre el casco, a `y = 62`, hay una barra de 120 × 4: la parte restante en `--green` y el resto en `--red` al 40 % de opacidad. Es un indicador del mundo, no un marcador.
- Dispara un abanico de 3 bombas cada intervalo, empezando un intervalo después de la espera. Salen del centro inferior del casco con ángulos de −18°, 0° y +18° respecto a la vertical y la velocidad de la tabla.
  - Las bombas del jefe son de 4 × 14, color `--orange`, y no giran.
  - No cuentan para el máximo de bombas, que solo aplica a las formaciones.
  - Desaparecen al salir por los lados (`x < −10` o `x > 810`) o al llegar a `y = 580`.
  - El jefe no usa el 35 % de bombas dirigidas.
- No hay invasión, UFO ni formación en las oleadas de jefe. Los búnkeres sí están y se erosionan igual.
- Cuando su vida baja por primera vez a cada umbral de "Cápsulas con vida ≤", suelta una cápsula desde el centro inferior del casco.
- Al llegar a 0 de vida:
  - Explota durante 1.200 ms, con las bombas borradas. Esos 1.200 ms son un estado de congelación como el de Impacto.
  - Suma los puntos de la tabla, más el bonus de oleada de JAM-01.
  - Da +1 vida, con un máximo de 5.
  - Si es la oleada 15, se suma el bonus de vidas y la partida acaba con victoria. Si no, sigue el estado Entre oleadas.

**Cápsulas y power-ups**

- El UFO derribado y el jefe sueltan cápsulas. Una cápsula mide 24 × 16, cae recta a 110 px/s y desaparece al llegar a `y = 580` o al limpiar la oleada.
- Se recoge al solaparse con el cañón, incluso durante la invulnerabilidad. No se puede recoger durante la explosión del cañón.
- El tipo sigue un ciclo fijo para toda la partida: un contador cuenta las cápsulas soltadas, y `contador mod 3` da el tipo (0 = Ráfaga, 1 = Escudo, 2 = Reparación). El contador vuelve a 0 al empezar una partida.

| Power-up   | Cápsula (borde y símbolo)       | Efecto                                                                                                                            |
| ---------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Ráfaga     | `--cyan`, 3 barras de 2 × 8     | Durante 12.000 ms permite hasta 3 proyectiles en pantalla, con 180 ms como mínimo entre disparos. Recoger otra reinicia el plazo. |
| Escudo     | `--yellow`, un anillo           | La próxima bomba que toque el cañón desaparece sin quitar vida y el escudo se rompe. Dura hasta usarse, incluso entre oleadas.    |
| Reparación | `--green`, 4 cuadrados de 4 × 4 | Restaura al instante las 73 celdas de cada uno de los 4 búnkeres.                                                                 |

- El plazo de Ráfaga se cuenta con `dt` y se detiene en pausa. Al perder una vida, se mantiene.
- Ráfaga se ve en el mundo: el cañón lleva dos cañones extra de 4 × 4 en `--cyan`, a 12 px a cada lado del centro, que parpadean cada 100 ms en los últimos 2.000 ms.
- Escudo se ve en el mundo: un anillo `--yellow` de 2 px y 34 px de radio alrededor del centro del cañón.
- Un Escudo no se acumula: si ya hay uno activo, recoger otro no hace nada.
- Los power-ups se pierden al terminar la partida.

**Vidas**

- Se empieza con 3 vidas. Cada jefe derrotado da +1, con un máximo de 5.
- El HUD ya muestra los corazones de `lives`.

**Puntuación**

| Acción                                                   | Puntos                                                    |
| -------------------------------------------------------- | --------------------------------------------------------- |
| Destruir un calamar (fila 0) sin blindaje                | 30 × oleada                                               |
| Destruir un calamar blindado (fila 0, desde la oleada 6) | 60 × oleada (el primer impacto no suma)                   |
| Destruir un cangrejo (filas 1 y 2)                       | 20 × oleada                                               |
| Destruir un pulpo (filas 3 y 4)                          | 10 × oleada                                               |
| Destruir el UFO con el primer disparo desde que aparece  | 300 × oleada                                              |
| Destruir el UFO con cualquier otro disparo               | 100 × oleada                                              |
| Derrotar a un jefe                                       | 5.000, 10.000 o 15.000, según la oleada                   |
| Limpiar una oleada (incluidas las de jefe)               | 200 × oleada, más 1 por celda de búnker viva              |
| Ganar la partida (derrotar al jefe de la oleada 15)      | 2.000 por cada vida restante, tras sumar la vida del jefe |

- El motor limita la puntuación a 1.000.000 y la redondea a entero antes de informarla.
- **Máximo posible: 237.880**, con esta cuenta. Las oleadas de formación son 1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13 y 14: la suma de sus números es 10 + 30 + 50 = 90.
  - Invasores de las oleadas 1 a 4: 990 × (1 + 2 + 3 + 4) = 9.900.
  - Invasores de las oleadas 6 a 9 y 11 a 14, con la fila 0 blindada: una formación vale 11 × (60 + 2 × 20 + 2 × 10) = 1.320 puntos base, y 1.320 × (30 + 50) = 105.600.
  - UFO: 2 por oleada de formación a 300 × oleada, es decir 2 × 300 × 90 = 54.000.
  - Limpiar las 12 oleadas de formación: 200 × 90 = 18.000.
  - Jefes: 5.000 + 10.000 + 15.000 = 30.000.
  - Limpiar las 3 oleadas de jefe: 200 × (5 + 10 + 15) = 6.000.
  - Búnkeres: 292 celdas × 15 oleadas = 4.380.
  - Victoria: 5 vidas × 2.000 = 10.000.
  - Total: 9.900 + 105.600 + 54.000 + 18.000 + 30.000 + 6.000 + 4.380 + 10.000 = 237.880, muy por debajo del límite de 1.000.000.
- Las cápsulas y los power-ups no suman puntos por sí mismos.

**Comparabilidad del ranking**

- Las puntuaciones guardadas con las reglas de JAM-01 no son comparables con las de esta ampliación: hay más oleadas, más fuentes de puntos y un máximo distinto.
- No se borran ni se migran. `scores` no tiene una columna de versión de reglas, y añadirla queda fuera de este spec.

### Controles

- Los controles de JAM-01 no cambian.
- `M` silencia y vuelve a activar el sonido. Solo actúa con la partida en marcha, ignora `repeat` y no actúa en pausa. La tecla usa `toggleMute` de `lib/caida/audio.ts`.
- `M` no desplaza la página. No hace falta `preventDefault`.
- Al pausar, reanudar o perder el foco se sigue vaciando el estado de las teclas.

### Gráficos y sonido

- Sigue sin haber assets: no se crea `public/games/invasores/`. Los sprites de `lib/invasores/sprites.ts` no cambian.
- El jefe, las cápsulas, el escudo y los cañones de Ráfaga se dibujan con rectángulos y círculos en canvas, con los colores indicados arriba, leídos con `getComputedStyle`.
- Explosión del jefe: 1.200 ms, con 16 cuadrados de 6 × 6 px en `--magenta`, `--cyan` y `--yellow` que se alejan del centro del casco.
- El canvas sigue sin mostrar puntuación, vidas, oleada, "PAUSA" ni "GAME OVER". La barra del jefe, el escudo y los cañones extra son parte del mundo.

**Sonido**

- `lib/invasores/audio.ts` (nuevo) exporta `unlockAudio()` y `playSound(name)`. Crea su propio `AudioContext` y su propia ganancia maestra, sin tocar los de CAÍDA.
- El módulo lee `getSound()` de `lib/caida/audio.ts` en cada `playSound`: si `muted` es `true` o `volume` es 0, no suena nada. Si no, aplica `volume × volume` como curva de volumen. La preferencia es `av-sound`, la misma que la de CAÍDA y BLOQUE BUSTER.
- `unlockAudio()` se llama en `start()`, tras el gesto del `Espacio` de la pantalla de inicio. El rechazo de `resume()` se captura y el juego sigue sin sonido.
- Cada sonido es una lista de notas `{ freq, dur, delay, type, gain, slideTo }` como las de `lib/caida/audio.ts`. No hay archivos de audio.

| Sonido        | Cuándo                                                         | Notas                                                                                       |
| ------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `marcha`      | En cada paso de la formación                                   | Cuatro notas en ciclo: 131, 123, 117 y 110 Hz, `square`, 0,08 s, 0,2                        |
| `latido`      | Cada 700 ms durante las oleadas de jefe                        | 70 Hz, `sine`, 0,15 s, 0,2                                                                  |
| `disparo`     | Al disparar                                                    | 880 → 440 Hz, `square`, 0,08 s, 0,12                                                        |
| `invasor`     | Al destruir un invasor                                         | 400 → 80 Hz, `sawtooth`, 0,14 s, 0,16                                                       |
| `blindaje`    | Al impactar en un blindado sin destruirlo                      | 220 Hz, `square`, 0,06 s, 0,14                                                              |
| `ufo`         | Cada 160 ms mientras el UFO está en pantalla, alternando notas | 880 y 660 Hz, `triangle`, 0,08 s, 0,1                                                       |
| `ufoMuere`    | Al derribar el UFO                                             | 1200 → 200 Hz, `sawtooth`, 0,4 s, 0,2                                                       |
| `impacto`     | Al perder una vida                                             | 200 → 40 Hz, `sawtooth`, 0,9 s, 0,25                                                        |
| `capsula`     | Al recoger una cápsula                                         | 500 → 1200 Hz, `sine`, 0,15 s, 0,2                                                          |
| `jefeGolpe`   | Al impactar en el jefe                                         | 150 Hz, `square`, 0,05 s, 0,14                                                              |
| `jefeAbanico` | Al disparar el abanico del jefe                                | 90 Hz, `sawtooth`, 0,12 s, 0,18                                                             |
| `jefeMuere`   | Al derrotar al jefe                                            | 300 → 40 Hz, `sawtooth`, 1,1 s, 0,25                                                        |
| `oleada`      | Al limpiar una oleada que no es la última                      | 523, 659, 784 y 1047 Hz, `triangle`, 0,1 s cada una con 0,1 s de retardo entre ellas, 0,2   |
| `victoria`    | Al ganar la partida                                            | 523, 659, 784, 1047, 1319 y 1568 Hz, `triangle`, 0,12 s cada una con 0,12 s de retardo, 0,2 |
| `derrota`     | Al empezar el estado Final de una derrota                      | 400 → 80 Hz, `sawtooth`, 0,5 s, 0,15                                                        |

- Con la partida en pausa no suena nada ni avanza ningún temporizador de sonido. Los temporizadores de `ufo` y `latido` se cuentan con `dt`.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual del reproductor.

1. Crear `lib/invasores/audio.ts` con `unlockAudio` y `playSound`, y la tabla de sonidos. Conectar en `lib/invasores/engine.ts` los sonidos de los eventos que ya existen en JAM-01 (`marcha`, `disparo`, `invasor`, `ufo`, `ufoMuere`, `impacto`, `oleada`, `victoria` y `derrota`) y la tecla `M` con `toggleMute`. Añadir `M` a `controls` en `components/games/registry.ts`. Verificación: la partida suena, `M` silencia y la preferencia se conserva al recargar. En pausa no suena nada.
2. Añadir los invasores blindados al motor y a `lib/invasores/waves.ts` (indicador `blindados` por oleada), con el sonido `blindaje`. Verificación: con `START_WAVE = 6` temporal, la fila 0 sale en `--red`, el primer impacto la deja en `--magenta` y el segundo suma 60 × oleada. Dejar `START_WAVE` en 1.
3. Añadir las cápsulas y los 3 power-ups al motor, con el ciclo fijo, los efectos y el sonido `capsula`. Verificación: el primer UFO derribado suelta Ráfaga, el segundo Escudo y el tercero Reparación; cada efecto se ve en el cañón o en los búnkeres.
4. Reestructurar `lib/invasores/waves.ts` a la tabla de 15 oleadas con los tipos `formacion` y `jefe`, y añadir al motor las oleadas de jefe, las vidas extra, la oleada 15 como final de partida y los sonidos `latido`, `jefeGolpe`, `jefeAbanico` y `jefeMuere`. Verificación: con `START_WAVE = 5` temporal, el jefe se mueve, dispara abanicos, suelta cápsulas a los umbrales, y al derrotarlo suma 5.000, el HUD sube a 4 vidas y empieza la oleada 6. Con `START_WAVE = 15`, derrotar al jefe abre "¡VICTORIA!". Dejar `START_WAVE` en 1.
5. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/invasores/jugar`, `/games/asteroides/jugar`, `/games/caida/jugar`, `/games/bloque-buster/jugar`, `/games/serpentina/jugar` y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] No hay migración nueva y `invasores` sigue con `has_leaderboard = true`.
- [ ] La partida no empieza hasta pulsar `Espacio` en la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en la oleada 1 con 0 puntos, 3 vidas, sin power-ups y con los búnkeres enteros.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada, sonidos ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Asteroides, CAÍDA, BLOQUE BUSTER, SERPENTINA y los juegos simulados siguen funcionando.

**Juego**

- [ ] La pantalla de inicio muestra `M` entre los controles.
- [ ] La partida tiene 15 oleadas y el HUD llega a "15".
- [ ] Las oleadas 5, 10 y 15 son de jefe, y las demás de formación.
- [ ] Las oleadas 1 a 4 y 6 a 9 tienen los mismos valores que en JAM-01.
- [ ] A partir de la oleada 6, la fila 0 sale en `--red` y necesita dos impactos.
- [ ] El primer impacto en un blindado no suma puntos y lo deja en `--magenta`.
- [ ] Destruir un blindado suma 60 × oleada.
- [ ] En la oleada 11 los invasores lanzan bombas a 360 px/s y hay hasta 5 a la vez.
- [ ] El jefe se mueve en horizontal, rebota en 70 y 730, y su velocidad es la de su oleada.
- [ ] Cada impacto le quita 1 de vida, lo dibuja en `--ink` 80 ms y baja su barra.
- [ ] El jefe dispara abanicos de 3 bombas a −18°, 0° y +18° con el intervalo de su oleada.
- [ ] Las bombas del jefe salen del campo por los lados sin quedar flotando.
- [ ] No hay UFO ni invasión durante una oleada de jefe, pero los búnkeres siguen ahí.
- [ ] El jefe suelta una cápsula en cada uno de los dos umbrales de vida de su oleada.
- [ ] Derrotar a un jefe suma sus puntos, el bonus de oleada y da una vida, sin pasar de 5.
- [ ] Derribar al UFO suelta una cápsula, y el tipo sigue el ciclo Ráfaga, Escudo, Reparación.
- [ ] Ráfaga permite 3 proyectiles a la vez durante 12.000 ms, con 180 ms entre disparos, y se ve con dos cañones extra en `--cyan`.
- [ ] Los cañones extra parpadean en los últimos 2.000 ms de Ráfaga.
- [ ] Escudo absorbe una bomba sin quitar vida, se rompe y se ve como un anillo `--yellow`.
- [ ] Escudo persiste de una oleada a la siguiente hasta usarse.
- [ ] Reparación restaura las 73 celdas de los 4 búnkeres.
- [ ] Una cápsula se recoge al tocar el cañón y desaparece al llegar a `y = 580`.
- [ ] Derrotar al jefe de la oleada 15 suma 2.000 por vida restante y abre el modal con "¡VICTORIA!".
- [ ] Las derrotas por bombas y por invasión siguen abriendo "FIN DEL JUEGO".
- [ ] La puntuación nunca supera 1.000.000 y siempre es entera.
- [ ] `START_WAVE` vale 1 en el código entregado.
- [ ] El canvas no muestra marcador, vidas, oleada ni "GAME OVER".

**Sonido**

- [ ] La marcha suena en cada paso de la formación y cicla las cuatro notas.
- [ ] Suenan los disparos, las explosiones, el UFO, el impacto, las cápsulas y los jefes.
- [ ] `M` silencia y reactiva el sonido, y la preferencia se conserva al recargar.
- [ ] El silencio de `M` es el mismo que en CAÍDA y BLOQUE BUSTER.
- [ ] En pausa no suena nada y `M` no hace nada.
- [ ] Si el navegador bloquea el audio, el juego sigue sin errores en consola.

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'invasores'`.
- [ ] La puntuación aparece en `/games/invasores` y en `/salon`.
- [ ] Las puntuaciones de JAM-01 que ya existan no se borran.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- **Sí:** 15 oleadas con 3 jefes. **No:** quedarse en 10. Sin jefes, las oleadas 6 a 10 serían más de lo mismo.
- **Sí:** vidas extra solo al derrotar a un jefe, con máximo de 5. **No:** vidas por puntuación, que obligaría al HUD a mostrar un umbral.
- **Sí:** ciclo fijo de cápsulas (Ráfaga, Escudo, Reparación). **No:** tipo al azar, que mete suerte en el ranking.
- **Sí:** la puntuación de JAM-01 no es comparable y no se borra. **No:** columna de versión de reglas en `scores`, que exige migración y cambios en el ranking.
- **Sí:** blindados solo en la fila 0 y desde la oleada 6. **No:** blindar toda la formación, que alarga demasiado las oleadas.
- **Sí:** sonido sintetizado con Web Audio y la preferencia `av-sound`. **No:** descargar sonidos, porque no hay material aportado.

### Resto de decisiones

- **Sí:** jefes con vida de 16, 24 y 32, pensada para que se venzan en menos de 40 s con acierto razonable. **No:** más vida, que convierte la pelea en espera.
- **Sí:** un abanico de 3 bombas para el jefe. **No:** bombas dirigidas, que no dejan hueco para esquivar.
- **Sí:** el UFO desaparece durante las oleadas de jefe, y el jefe suelta sus propias cápsulas. **No:** ambos a la vez, que satura la pantalla.
- **Sí:** módulo propio `lib/invasores/audio.ts` que reutiliza `getSound` y `toggleMute`. **No:** añadir sonidos a la tabla cerrada de `lib/caida/audio.ts`, que obligaría a tocar CAÍDA.
- **Sí:** indicadores de Ráfaga, Escudo y la barra del jefe dentro del mundo. **No:** un campo nuevo en `GameStats`, ni cambios en `components/game-player.tsx`.
- **Sí:** mantener `extras` desactivado. **No:** activar su interfaz, que es específica de CAÍDA.
- **No:** combos y rachas, porque el HUD no tiene dónde mostrarlos sin dibujar un marcador en el canvas.
- **No:** modos de juego ni estadísticas, que necesitarían interfaz propia fuera del reproductor.

## Riesgos identificados

| Riesgo                                                         | Mitigación                                                                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| La oleada 14 o el jefe 15 son imposibles                       | Probar con `START_WAVE` temporal. Si no se ganan, ajustar base de paso, intervalo de bombas o vida del jefe. |
| El jefe se vuelve eterno con un solo proyectil en pantalla     | Vida de 16 a 32 y cápsulas de Ráfaga a mitad de pelea.                                                       |
| Las bombas del jefe quedan fuera de pantalla y se acumulan     | Borrarlas al salir por los lados o por `y = 580`.                                                            |
| Los sonidos se acumulan y saturan el audio                     | Sonidos cortos, ganancia máxima de 0,25 y marcha de una nota por paso.                                       |
| El navegador bloquea el audio y `resume()` rechaza la promesa  | Capturar el rechazo; el juego sigue sin sonido.                                                              |
| Las cápsulas de Ráfaga rompen el equilibrio de la oleada final | Límite de 12.000 ms y 3 proyectiles, con 180 ms entre disparos.                                              |
| Las puntuaciones de JAM-01 desordenan el ranking               | Dejarlo anotado en el spec. Si hace falta, otro spec añade versión de reglas al ranking.                     |
| Los tiempos de `ufo` y `latido` siguen avanzando en pausa      | Contarlos con `dt` del motor, no con temporizadores del navegador.                                           |

## Qué **no** está en este spec

- Ratón ni controles táctiles.
- Modo infinito ni selector de oleada.
- Temas de pantalla ni skins.
- Estadísticas, combos ni rachas.
- Botón ni control de volumen.
- Cambios en `lib/engine.ts`, `components/game-player.tsx` ni `components/games/game-start.tsx`.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec.
