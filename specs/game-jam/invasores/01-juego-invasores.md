# SPEC JAM-01 — Juego INVASORES en el reproductor

> **Estado:** Borrador
> **Depende de:** SPEC 06, SPEC 07
> **Fecha:** 2026-12-21
> **Tema de la jam:** INVASORES (id `invasores`), shooter de oleadas estilo Space Invaders
> **Objetivo:** Crear un shooter de oleadas original en la ficha `invasores` como quinto juego real, con formación que se acelera al perder tropas, búnkeres destructibles, HUD de la app y ranking en Supabase.

## Por qué existe este spec

`invasores` sigue simulada: solo tiene una arena decorativa con puntuación falsa y sin ranking. No hay un juego terminado que portar ni assets aportados, así que el motor se escribe desde cero y todo se dibuja en canvas con los colores neón de la app. El registro de juegos (SPEC 07) ya existe, por lo que el juego solo añade un motor, sus datos y su entrada.

El tema se refleja en la mecánica, no solo en el decorado. La formación es un único organismo: cuanto menos invasores quedan, más rápido marcha. Quien dispara sin cuidado aumenta la presión, y quien deja que bajen pierde el planeta de golpe. Los búnkeres se erosionan por ambos lados, de modo que cubrirse es un recurso que se gasta. Asteroides es vuelo libre con inercia; aquí el cañón solo se mueve en horizontal y toda la decisión está en cuándo y a quién disparar.

## Alcance

**Dentro:**

- Motor de INVASORES en TypeScript, escrito desde cero: cañón, formación de 5 × 11 invasores, bombas, 4 búnkeres destructibles, nave nodriza (UFO) y 10 oleadas.
- Formación que marcha por pasos y se acelera según los invasores vivos.
- Un solo disparo del jugador en pantalla a la vez, con disparo continuo al mantener `Espacio`.
- 3 vidas, derrota por impacto de bomba o por invasión, y victoria al limpiar la oleada 10.
- Sprites de invasores dibujados con matrices de bits, y cañón, UFO y búnkeres con rectángulos, todo en canvas.
- HUD de la app con puntuación, vidas y nivel (la oleada).
- Pantalla de inicio, pausa, fin de partida y guardado, a cargo de la app.
- Ranking de `invasores` activado en Supabase.

**Fuera de alcance (para otros specs):**

- Sonido y tecla `M`.
- Power-ups, vidas extra, invasores blindados y jefes.
- Ratón y controles táctiles.
- Más de 10 oleadas, modo infinito y selector de oleada.
- Temas de pantalla y skins.
- Estadísticas guardadas en `localStorage`.
- Cambios en los textos, la portada o el color de la ficha.
- Convertir en juegos reales las otras fichas simuladas.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos nuevos. La ficha `invasores` ya existe en `games` (`cat = 'SHOOTER'`, `cover = 'cover-invaders'`, `color = 'green'`, `sort_order = 5`) y sus textos encajan con el juego, así que no se crea ficha ni clase `cover-*` y no se tocan `app/globals.css` ni la portada. Solo cambia una fila, con una migración nueva:

| Tabla   | Fila               | Columna           | Antes   | Después |
| ------- | ------------------ | ----------------- | ------- | ------- |
| `games` | `id = 'invasores'` | `has_leaderboard` | `false` | `true`  |

La migración es `supabase/migrations/<marca de tiempo>_spec_NN_ranking_invasores.sql`, donde `NN` es el número que reciba este spec al pasar a `specs/`. Solo hace el `update` de esa fila. Las migraciones de BLOQUE BUSTER y SERPENTINA sirven de modelo.

El contrato de `lib/engine.ts` no cambia. El motor exporta `createInvasores`, de tipo `CreateGame`, y no usa `GameOptions`. `GameStats` ya tiene `lives` y `level` opcionales: el motor informa `score`, `lives` y `level`, y `level` es el número de oleada.

### Registro

Entrada nueva en `components/games/registry.ts`. No hay campos nuevos en `RealGame`, no se usa `extras` y no hay `credit`, porque no hay assets de terceros.

| Campo         | Valor de `invasores`           |
| ------------- | ------------------------------ |
| `create`      | `createInvasores`              |
| `title`       | `"INVASORES"`                  |
| `startPrompt` | `"PULSA ESPACIO PARA EMPEZAR"` |
| `hud`         | `{ lives: 3, level: 1 }`       |

| Teclas          | Acción   |
| --------------- | -------- |
| `←` `→` `A` `D` | Mover    |
| `Espacio`       | Disparar |
| `P` `Esc`       | Pausa    |

### Reglas de INVASORES

**Mundo**

- Mundo lógico de 800 × 600, escalado y centrado, con fondo negro.
- `dt` limitado a 50 ms.
- Fondo de 40 estrellas fijas de 1 o 2 px, con opacidad entre 0,25 y 0,6. Sus posiciones salen de un generador con semilla fija, no de `Math.random`, para que no parpadeen entre partidas.
- Línea de suelo de 2 px y color `--green` al 50 % de opacidad, en `y = 580`, de borde a borde.
- Todas las constantes de este spec viven en `lib/invasores/waves.ts`, salvo los bitmaps, que viven en `lib/invasores/sprites.ts`.

**Cañón**

- Tamaño de 48 × 20, con su borde superior en `y = 544`. Empieza centrado en `x = 400`.
- Velocidad de 320 px/s. El centro se limita al rango `[24, 776]`.
- Se dibuja con tres rectángulos: base de 48 × 10 abajo, cuerpo de 28 × 6 centrado encima y cañón de 4 × 4 en el centro superior.
- Color `--yellow`.

**Disparo del jugador**

- Proyectil de 4 × 14 y 720 px/s hacia arriba. Nace con su borde superior en `y = 530` y centrado en el cañón.
- Solo puede haber uno en pantalla. Desaparece al impactar o al salir por arriba (`y + 14 < 0`).
- Mantener `Espacio` dispara de nuevo en cuanto el proyectil desaparece, sin enfriamiento.
- El `Espacio` que cierra la pantalla de inicio no dispara. Solo una pulsación nueva (`keydown` sin `repeat`) activa el disparo; los `keydown` con `repeat` se ignoran hasta entonces.
- Color `--yellow`.

**Formación**

- 11 columnas × 5 filas. Celda de 48 × 36. Cada invasor mide 33 × 24 y está en la celda con un desplazamiento de (7, 6).
- La formación tiene un origen `(ox, oy)`, que es la esquina de la celda superior izquierda. Empieza en `ox = 136` y `oy` según la tabla de oleadas.
- Filas de invasores:

| Fila | Tipo     | Color       | Puntos base |
| ---- | -------- | ----------- | ----------- |
| 0    | Calamar  | `--magenta` | 30          |
| 1, 2 | Cangrejo | `--cyan`    | 20          |
| 3, 4 | Pulpo    | `--violet`  | 10          |

- Cada invasor se dibuja con una matriz de bits de 6 columnas × 8 filas, reflejada en horizontal hasta 11 columnas. Cada bit es un cuadrado de 3 × 3 px, de modo que el sprite mide 33 × 24. Hay dos fotogramas por tipo, y se alternan en cada paso de la formación.
- El diseño exacto de los bits es propio y libre. Solo debe cumplir que las tres siluetas se distinguen entre sí y que los dos fotogramas de un tipo difieren en las patas.
- La formación marcha por pasos, no de forma continua:
  - Intervalo entre pasos, en ms: `max(70, base × vivos / 55)`, con `base` de la tabla de oleadas.
  - Un acumulador de tiempo da un paso por cada intervalo cumplido, y como mucho uno por fotograma.
  - Paso horizontal de 12 px. Empieza moviéndose a la derecha.
  - Si el paso horizontal dejaría a algún invasor vivo con su borde derecho por encima de 780 (o el izquierdo por debajo de 20), ese paso no se mueve en horizontal. En su lugar, la formación baja 24 px (`oy += 24`) e invierte la dirección.
- Un paso solo cuenta mientras la oleada esté en juego (no durante la pausa, la espera ni la congelación).
- **Invasión:** tras cada paso, si el borde inferior de algún invasor vivo llega a `y = 536`, se pierde la partida.
- Cada paso borra las celdas de búnker que se solapen con algún invasor.

**Bombas de los invasores**

- Bomba de 4 × 14, color `--orange`, que cae recta. Nace centrada bajo el invasor que dispara, con su borde superior en el borde inferior de este.
- Desaparece al impactar o cuando su borde superior llega a `y = 580`.
- Cada oleada tiene un máximo de bombas simultáneas, una velocidad de caída y un intervalo de disparo (tabla de oleadas).
- Un temporizador cuenta hacia atrás en ms. Al llegar a 0 y con menos bombas que el máximo:
  - Se elige una columna con invasores vivos. Con un 35 % de probabilidad es la columna cuyo centro está más cerca del cañón; en caso contrario, una al azar con la misma probabilidad.
  - Dispara el invasor vivo más bajo de esa columna.
  - El temporizador se reinicia a `intervalo × (0,8 + 0,4 × aleatorio)`.
- Si ya hay el máximo de bombas, el temporizador se queda en 0 y se reintenta en el fotograma siguiente.
- Si un proyectil del jugador y una bomba se solapan, ambos desaparecen y no suman puntos.

**Búnkeres**

- 4 búnkeres de 11 × 8 celdas de 6 × 6 px (66 × 48 px), con el borde superior en `y = 470` y la esquina izquierda en `x = 67, 267, 467, 667` (centros en 100, 300, 500 y 700).
- Celdas que no existen en la forma de cada búnker:
  - Muesca inferior: columnas 4 a 6 en las filas 5 a 7 (9 celdas).
  - Esquinas superiores: las celdas (fila, columna) (0,0), (0,1), (1,0), (0,9), (0,10) y (1,10) (6 celdas).
- Cada búnker tiene 73 celdas y los cuatro suman 292.
- Las celdas son de color `--green`.
- El primer proyectil que toque una celda viva (el del jugador o una bomba) desaparece y erosiona el búnker:
  - Se destruyen las celdas vivas dentro de una ventana de 3 columnas (la de impacto y sus dos vecinas) por 2 filas (la de impacto y la siguiente en el sentido del movimiento).
  - La columna de impacto es la del centro del proyectil, y la fila de impacto, la de la celda tocada.
- Los búnkeres se restauran enteros al empezar cada oleada.

**Nave nodriza (UFO)**

- Rectángulo de 60 × 24 con su borde superior en `y = 40`, color `--red`. Se dibuja con una cúpula de 24 × 8 centrada encima de un casco de 60 × 16.
- Velocidad de 150 px/s en horizontal. Cruza la pantalla entera y desaparece al salir por el lado opuesto. Nace fuera de pantalla: la primera sale del lado izquierdo y las siguientes alternan el lado.
- Solo aparece si quedan 8 invasores vivos o más.
- Aparece como máximo 2 veces por oleada:
  - La primera, entre 12.000 y 18.000 ms después de que empiece la oleada.
  - La segunda, entre 14.000 y 20.000 ms después de que desaparezca la primera, ya sea por impacto o por salir.
  - Los plazos solo corren mientras la oleada está en juego.
- Si un disparo la alcanza, explota con un destello de 300 ms y suma puntos (ver puntuación).
- Cada disparo del jugador mientras el UFO está en pantalla incrementa un contador. El proyectil guarda si fue el primero desde que el UFO apareció.

**Oleadas y dificultad**

La oleada `n` va de 1 a 10. Las columnas "Bombas máx." y "Intervalo" son las del apartado de bombas. `oy` es la `y` inicial de la formación.

| Oleada | `oy` | Base de paso (ms) | Bombas (px/s) | Bombas máx. | Intervalo (ms) |
| ------ | ---- | ----------------- | ------------- | ----------- | -------------- |
| 1      | 64   | 560               | 220           | 2           | 1100           |
| 2      | 78   | 535               | 234           | 2           | 1030           |
| 3      | 92   | 510               | 248           | 2           | 960            |
| 4      | 106  | 485               | 262           | 3           | 890            |
| 5      | 120  | 460               | 276           | 3           | 820            |
| 6      | 134  | 435               | 290           | 3           | 750            |
| 7      | 134  | 410               | 304           | 4           | 680            |
| 8      | 134  | 385               | 318           | 4           | 610            |
| 9      | 134  | 360               | 332           | 4           | 540            |
| 10     | 134  | 335               | 346           | 5           | 470            |

- No hay oleada 11: la partida termina con victoria al limpiar la 10.
- Con `oy = 134`, el borde inferior de la fila 4 empieza en `y = 308`. La invasión exige 10 bajadas de 24 px con la formación completa, y más si los invasores de abajo ya han caído.
- La constante `START_WAVE` de `waves.ts` vale 1. Se puede subir temporalmente para probar oleadas altas, pero el spec exige que quede en 1.

**Flujo de la partida**

| Estado        | Duración | Qué ocurre                                                                                            |
| ------------- | -------- | ----------------------------------------------------------------------------------------------------- |
| Espera        | 800 ms   | Al empezar y al aparecer cada formación. El cañón se mueve y dispara; nada más avanza.                |
| Juego         | -        | La formación marcha, caen bombas y aparece el UFO.                                                    |
| Impacto       | 1.000 ms | El cañón explota. Todo se congela y se borran las bombas y el proyectil del jugador. Luego reaparece. |
| Entre oleadas | 1.200 ms | Sin invasores ni bombas. El cañón se mueve, pero no dispara.                                          |
| Final         | 1.000 ms | Tras la derrota o la victoria, la pantalla se congela antes de llamar a `onGameOver`.                 |

- Al reaparecer, el cañón vuelve a `x = 400` y es invulnerable 1.500 ms: parpadea cada 100 ms y las bombas lo atraviesan.
- Los plazos del estado se cuentan con `dt`, no con temporizadores del navegador. Con la partida en pausa no avanzan.
- Orden de la simulación en cada fotograma: movimiento del cañón, disparo, proyectil del jugador, paso de la formación, bombas, UFO y plazos.
- Los proyectiles se simulan en subpasos de 6 px como máximo, para que no atraviesen búnkeres ni invasores. En cada subpaso, el primer impacto gana, en este orden: invasor, UFO, bomba, búnker.

**Puntuación**

| Acción                                                  | Puntos                                       |
| ------------------------------------------------------- | -------------------------------------------- |
| Destruir un invasor                                     | puntos base de su fila × oleada              |
| Destruir el UFO con el primer disparo desde que aparece | 300 × oleada                                 |
| Destruir el UFO con cualquier otro disparo              | 100 × oleada                                 |
| Limpiar una oleada                                      | 200 × oleada, más 1 por celda de búnker viva |
| Ganar la partida (limpiar la oleada 10)                 | 2.000 por cada vida restante                 |

- Un invasor destruido suma al instante, y el bonus de oleada se suma al destruir el último.
- El motor limita la puntuación a 1.000.000 y la redondea a entero antes de informarla.
- **Máximo posible: 107.370**, con esta cuenta:
  - Invasores: una formación completa vale 11 × (30 + 2 × 20 + 2 × 10) = 990 puntos base. Con el multiplicador de cada oleada, 990 × (1 + 2 + … + 10) = 990 × 55 = 54.450.
  - UFO: como máximo 2 por oleada a 300 × oleada, es decir 2 × 300 × 55 = 33.000.
  - Limpiar oleadas: 200 × 55 = 11.000.
  - Búnkeres: 292 celdas × 10 oleadas = 2.920.
  - Victoria: 3 vidas × 2.000 = 6.000.
  - Total: 54.450 + 33.000 + 11.000 + 2.920 + 6.000 = 107.370, muy por debajo del límite de 1.000.000.

**Vidas y fin de partida**

- Se empieza con 3 vidas, en la oleada `START_WAVE` (1).
- Una bomba que toca el cañón (fuera de la invulnerabilidad) quita una vida.
- **Derrota por bombas:** al perder la tercera vida. El cañón explota durante el estado Final y luego se llama a `onGameOver`.
- **Derrota por invasión:** el estado Final empieza al instante, sin pérdida de vida intermedia.
- **Victoria:** al destruir el último invasor de la oleada 10. Se suman el bonus de oleada y el de vidas, y tras el estado Final el modal muestra "¡VICTORIA!".
- En ambas derrotas el modal muestra "FIN DEL JUEGO".
- El motor solo pasa un `ChallengeOutcome` (`{ won: true, text: "" }`) a `onGameOver` en la victoria. El reproductor ya lo convierte en el título.
- `onGameOver` se llama una vez por partida. `onStats` solo se llama cuando cambian `score`, `lives` o `level`.

### Controles

- `←` y `A` mueven a la izquierda; `→` y `D`, a la derecha. Si se pulsan ambas direcciones a la vez, el cañón no se mueve.
- `Espacio` dispara.
- El motor captura teclas solo con la partida en marcha e ignora los campos de texto y las combinaciones con `Ctrl`, `Meta` o `Alt`.
- Las flechas y `Espacio` no desplazan la página ni pulsan botones durante la partida. `A` y `D` no necesitan `preventDefault`.
- Al pausar, reanudar o perder el foco se vacía el estado de las teclas pulsadas, para que no quede ninguna "atascada".
- No hay ratón ni controles táctiles.

### Gráficos

- No hay assets: no se crea `public/games/invasores/`.
- `lib/invasores/sprites.ts` (nuevo) exporta las matrices de bits de los 3 invasores (2 fotogramas cada uno), de 6 columnas × 8 filas.
- Colores leídos con `getComputedStyle` de `--cyan`, `--magenta`, `--violet`, `--green`, `--yellow`, `--red` y `--orange`. Si una variable falta, se usa un respaldo fijo en la constante de colores del motor.
- Destello al destruir un invasor: 220 ms, con el color de su tipo, como 6 cuadrados de 3 × 3 px que se alejan del centro.
- Explosión del cañón: 1.000 ms, alternando cada 100 ms entre dos formas de 9 cuadrados de 4 × 4 px.
- El canvas no muestra puntuación, vidas, oleada, "PAUSA" ni "GAME OVER". Tampoco muestra cifras de puntos sobre el UFO.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual del reproductor.

1. Crear `lib/invasores/waves.ts` con las constantes del mundo, `START_WAVE = 1` y la tabla de las 10 oleadas. Verificación: `npm run build` compila.
2. Crear `lib/invasores/sprites.ts` con las matrices de bits de los 3 invasores. Verificación: `npm run build` compila.
3. Crear `lib/invasores/engine.ts` con `createInvasores`: mundo, cañón, disparo, formación con marcha acelerada, puntuación por invasor, limpieza de oleadas, transición entre oleadas y victoria. Todavía sin bombas, búnkeres ni UFO. Sin variables globales ni acceso a `window` al importar. Colores leídos con `getComputedStyle`. Captura teclas solo con la partida en marcha, ignora los campos de texto y `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners. Añadir la entrada `invasores` al registro en `components/games/registry.ts`. Verificación: en `/games/invasores/jugar` se mueve el cañón, se dispara, la formación se acelera, se limpian oleadas y el HUD sube de nivel. El botón FIN abre el modal.
4. Añadir al motor las bombas, las vidas, el impacto con reaparición, la derrota por bombas y por invasión, y el `onGameOver` con el estado Final. Verificación: el HUD baja las vidas, la tercera abre "FIN DEL JUEGO", y dejar bajar la formación hasta `y = 536` también.
5. Añadir al motor los búnkeres con su erosión y la restauración por oleada, y el bonus por celdas. Verificación: los proyectiles propios y las bombas desgastan los búnkeres; los invasores que los cruzan los borran.
6. Añadir al motor el UFO, su puntuación y el bonus de vidas de la victoria. Verificación: el UFO aparece, el primer disparo suma 300 × oleada y otro suma 100 × oleada; con `START_WAVE = 10` temporal se gana la partida y el modal muestra "¡VICTORIA!". Dejar `START_WAVE` en 1.
7. Crear en `supabase/migrations/` la migración que pone `has_leaderboard = true` en `invasores` y aplicarla con el MCP de Supabase. Verificación: una partida guardada aparece en `/games/invasores` y en `/salon`.
8. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/invasores/jugar`, `/games/asteroides/jugar`, `/games/caida/jugar`, `/games/bloque-buster/jugar`, `/games/serpentina/jugar` y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` en la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en la oleada 1 con 0 puntos, 3 vidas, el cañón centrado y los búnkeres enteros.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Asteroides, CAÍDA, BLOQUE BUSTER, SERPENTINA y los juegos simulados siguen funcionando.

**Juego**

- [ ] La pantalla de inicio muestra los controles y no muestra crédito.
- [ ] El HUD muestra puntuación, vidas y nivel.
- [ ] `←` `→` y `A` `D` mueven el cañón sin salirse de la pantalla, y las dos direcciones a la vez no lo mueven.
- [ ] Las flechas y `Espacio` no desplazan la página durante la partida.
- [ ] El `Espacio` que cierra la pantalla de inicio no dispara.
- [ ] Solo hay un proyectil del jugador en pantalla, y mantener `Espacio` dispara de nuevo al desaparecer el anterior.
- [ ] La formación mide 5 × 11 y marcha por pasos de 12 px, con dos fotogramas que se alternan.
- [ ] Al llegar al borde, la formación baja 24 px y cambia de sentido.
- [ ] La formación marcha más rápido cuanto menos invasores quedan, con un paso mínimo de 70 ms.
- [ ] Destruir un invasor suma sus puntos base por la oleada: 30, 20 o 10 en la oleada 1.
- [ ] Los invasores disparan bombas, nunca más del máximo de la oleada, y la bomba sale del invasor más bajo de su columna.
- [ ] Un proyectil del jugador y una bomba que se tocan desaparecen sin sumar puntos.
- [ ] Una bomba que toca el cañón quita una vida y congela la partida 1.000 ms.
- [ ] El cañón reaparece centrado, parpadea y las bombas lo atraviesan durante 1.500 ms.
- [ ] Los búnkeres tienen 73 celdas cada uno, con la muesca y las esquinas indicadas.
- [ ] Un proyectil o una bomba erosiona un búnker en una ventana de 3 × 2 celdas y desaparece.
- [ ] Los invasores que cruzan un búnker borran las celdas que tocan.
- [ ] Los búnkeres vuelven enteros al empezar cada oleada.
- [ ] El UFO aparece solo con 8 invasores vivos o más, y como máximo 2 veces por oleada.
- [ ] El UFO derribado con el primer disparo desde su aparición suma 300 × oleada y, con cualquier otro, 100 × oleada.
- [ ] Limpiar una oleada suma 200 × oleada más 1 por cada celda de búnker viva.
- [ ] Entre oleadas pasan 1.200 ms sin invasores, y la siguiente formación espera 800 ms antes de moverse.
- [ ] A partir de la oleada 6 la formación empieza en `oy = 134`.
- [ ] Que un invasor vivo llegue a `y = 536` abre el modal con "FIN DEL JUEGO", sin importar las vidas.
- [ ] Perder la tercera vida abre el modal con "FIN DEL JUEGO".
- [ ] Limpiar la oleada 10 suma 2.000 por vida restante y abre el modal con "¡VICTORIA!".
- [ ] La puntuación nunca supera 1.000.000 y siempre es entera.
- [ ] `START_WAVE` vale 1 en el código entregado.
- [ ] El canvas no muestra marcador, vidas, oleada ni "GAME OVER".

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'invasores'`.
- [ ] La puntuación aparece en `/games/invasores` y en `/salon`.
- [ ] En `games`, solo `asteroides`, `caida`, `bloque-buster`, `serpentina` e `invasores` tienen `has_leaderboard = true`.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- **Sí:** 10 oleadas con victoria final. **No:** modo infinito. Da un final claro y un máximo calculable; el infinito queda para otro spec si se quiere.
- **Sí:** un solo proyectil en pantalla, como el original. **No:** ráfaga libre, que quita la tensión de apuntar. La ampliación lo cambia de forma temporal con un power-up.
- **Sí:** 3 vidas y derrota instantánea por invasión. **No:** invasión que cuesta una vida, que alarga la partida sin aportar decisión.
- **Sí:** sin sonido en la base. **No:** sintetizarlo ya, porque la ampliación lo trae completo con la tecla `M`.
- **Sí:** el UFO da 300 × oleada solo si se derriba con el primer disparo desde que aparece. **No:** valor al azar, que mete suerte en el ranking.
- **Sí:** solo teclado. **No:** ratón, porque en un juego de formación no aporta nada que las flechas no den.

### Resto de decisiones

- **Sí:** usar la ficha existente `invasores`, cuyos textos y portada ya describen este juego. **No:** crear una ficha nueva, que duplicaría la del catálogo.
- **Sí:** formación que se acelera según los invasores vivos, con paso mínimo de 70 ms. **No:** velocidad fija por oleada, que pierde la tensión del final de cada oleada.
- **Sí:** puntuación por tipo de invasor × oleada, bonus de oleada, bonus por celdas de búnker y bonus por vidas. **No:** puntos fijos, que no distinguen a un buen jugador.
- **Sí:** el bonus por búnkeres. **No:** ignorar los búnkeres, que se volverían decoración.
- **Sí:** bombas dirigidas al cañón con un 35 % de probabilidad. **No:** solo aleatorias, que dejan acampar en una esquina.
- **Sí:** formación 5 × 11 y celdas de 48 × 36. **No:** menos columnas, que dejarían sitio de sobra y harían trivial la invasión.
- **Sí:** sprites en matrices de bits reflejadas, propios. **No:** copiar los sprites del juego original.
- **Sí:** todo dibujado en canvas, sin assets. **No:** descargar sprites ni sonidos, porque no hay material aportado.
- **Sí:** `START_WAVE` constante para pruebas. **No:** usar `GameOptions.startLevel`, que el reproductor solo gestiona para CAÍDA.
- **Sí:** reutilizar el registro existente. **No:** tocar `RealGame`, `game-player.tsx` ni `game-start.tsx`.

## Riesgos identificados

| Riesgo                                                            | Mitigación                                                                                                            |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Un proyectil rápido atraviesa un búnker o un invasor              | Simular los proyectiles en subpasos de 6 px como máximo y resolver el primer impacto en un orden fijo.                |
| El último invasor es demasiado rápido para acertarle              | Paso mínimo de 70 ms (171 px/s), menos que los 320 px/s del cañón. Los pasos discretos permiten calcular el adelanto. |
| La oleada 10 resulta imposible                                    | Probar con `START_WAVE` temporal. Si no se gana, ajustar la base de paso o el intervalo de bombas de la tabla.        |
| Mantener `Espacio` dispara al cerrar la pantalla de inicio        | Solo un `keydown` sin `repeat` activa el disparo.                                                                     |
| Una tecla queda "atascada" al pausar o perder el foco             | Vaciar el estado de teclas al pausar, reanudar y en `blur`.                                                           |
| Las flechas desplazan la página o pulsan botones                  | `preventDefault` solo con la partida en marcha, sin capturar campos de texto.                                         |
| El temporizador de disparo de bombas es predecible y se aprovecha | Jitter del ±20 % en el intervalo y un 35 % de bombas dirigidas.                                                       |
| Con `cacheComponents`, el catálogo puede seguir sin ranking       | Comprobar el modal de `invasores` tras aplicar la migración y reconstruir si falta.                                   |

## Qué **no** está en este spec

- Sonido ni tecla `M`.
- Power-ups, vidas extra, invasores blindados ni jefes.
- Ratón ni controles táctiles.
- Más de 10 oleadas ni modo infinito.
- Temas, skins ni selector de oleada.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec. La ampliación `02-invasores-completa.md` cubre las mecánicas y el sonido.
