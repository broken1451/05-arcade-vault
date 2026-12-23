# SPEC 15 — INVASORES completa

> **Estado:** Aprobado
> **Depende de:** SPEC 06, SPEC 07
> **Fecha:** 2026-12-23
> **Tema de la jam:** INVASORES (id `invasores`), shooter de oleadas estilo Space Invaders
> **Objetivo:** Crear un shooter de oleadas original en la ficha `invasores` como quinto juego real, con 15 oleadas, 3 jefes, invasores blindados, power-ups, vidas extra, sonido sintetizado, HUD de la app y ranking en Supabase.

## Por qué existe este spec

`invasores` sigue simulada: solo tiene una arena decorativa con puntuación falsa y sin ranking. No hay un juego terminado que portar ni assets aportados, así que el motor se escribe desde cero y todo se dibuja en canvas con los colores neón de la app. El registro de juegos (SPEC 07) ya existe, por lo que el juego solo añade un motor, sus datos y su entrada.

El tema se refleja en la mecánica, no solo en el decorado. La formación es un único organismo: cuanto menos invasores quedan, más rápido marcha. Quien dispara sin cuidado aumenta la presión, y quien deja que bajen pierde el planeta de golpe. Los búnkeres se erosionan por ambos lados, de modo que cubrirse es un recurso que se gasta. Asteroides es vuelo libre con inercia; aquí el cañón solo se mueve en horizontal y toda la decisión está en cuándo y a quién disparar.

Además, los invasores dejan de ser un decorado repetido. Los blindados fuerzan a elegir a quién se dispara primero, los jefes obligan a esquivar abanicos de bombas en lugar de erosionar una formación, y las cápsulas hacen que el UFO sea una decisión de riesgo: perseguirlo cuesta tiempo con la formación bajando.

## Alcance

**Dentro:**

- Motor de INVASORES en TypeScript, escrito desde cero: cañón, formación de 5 × 11 invasores, bombas, 4 búnkeres destructibles y nave nodriza (UFO).
- Formación que marcha por pasos y se acelera según los invasores vivos.
- 15 oleadas, con jefes en las oleadas 5, 10 y 15.
- Invasores blindados en la fila superior a partir de la oleada 6.
- Cápsulas que sueltan el UFO y los jefes, con 3 power-ups: Ráfaga, Escudo y Reparación.
- Un solo disparo del jugador en pantalla (hasta 3 con Ráfaga), con disparo continuo al mantener `Espacio`.
- 3 vidas, más una por jefe derrotado, con un máximo de 5.
- Derrota por impacto de bomba o por invasión, y victoria al derrotar al jefe de la oleada 15.
- Sprites de invasores dibujados con matrices de bits y el resto con rectángulos y círculos, todo en canvas.
- Sonido sintetizado con Web Audio y tecla `M` para silenciar, con la preferencia `av-sound` de CAÍDA.
- HUD de la app con puntuación, vidas y nivel (la oleada).
- Pantalla de inicio, pausa, fin de partida y guardado, a cargo de la app.
- Ranking de `invasores` activado en Supabase.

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
- Convertir en juegos reales las otras fichas simuladas.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos nuevos. La ficha `invasores` ya existe en `games` (`cat = 'SHOOTER'`, `cover = 'cover-invaders'`, `color = 'green'`, `sort_order = 5`) y sus textos encajan con el juego, así que no se crea ficha ni clase `cover-*` y no se tocan `app/globals.css` ni la portada. Solo cambia una fila, con una migración nueva:

| Tabla   | Fila               | Columna           | Antes   | Después |
| ------- | ------------------ | ----------------- | ------- | ------- |
| `games` | `id = 'invasores'` | `has_leaderboard` | `false` | `true`  |

La migración es `supabase/migrations/<marca de tiempo>_spec_15_ranking_invasores.sql`. Solo hace el `update` de esa fila. Las migraciones de BLOQUE BUSTER y SERPENTINA sirven de modelo.

El contrato de `lib/engine.ts` no cambia. El motor exporta `createInvasores`, de tipo `CreateGame`, y no usa `GameOptions`. `GameStats` ya tiene `lives` y `level` opcionales: el motor informa `score`, `lives` y `level`, y `level` es el número de oleada. El HUD muestra hasta 5 corazones sin cambios en `components/game-player.tsx`.

`lib/invasores/waves.ts` tiene una tabla de 15 oleadas que distingue su tipo (en el plan empieza con 10 formaciones y el paso 10 la completa):

```ts
type Wave =
  | { kind: "formacion" /* oy, base, bombas… */ }
  | { kind: "jefe" /* vida, velocidad… */ };
```

### Registro

Entrada nueva en `components/games/registry.ts`. No hay campos nuevos en `RealGame`, no se usa `extras` y no hay `credit`, porque no hay assets de terceros.

| Campo         | Valor de `invasores`           |
| ------------- | ------------------------------ |
| `create`      | `createInvasores`              |
| `title`       | `"INVASORES"`                  |
| `startPrompt` | `"PULSA ESPACIO PARA EMPEZAR"` |
| `hud`         | `{ lives: 3, level: 1 }`       |

| Teclas          | Acción    |
| --------------- | --------- |
| `←` `→` `A` `D` | Mover     |
| `Espacio`       | Disparar  |
| `M`             | Silenciar |
| `P` `Esc`       | Pausa     |

### Reglas de INVASORES

**Mundo**

- Mundo lógico de 800 × 600, escalado y centrado, con fondo negro.
- `dt` limitado a 50 ms.
- Fondo de 40 estrellas fijas de 1 o 2 px, con opacidad entre 0,25 y 0,6. Sus posiciones salen de un generador con semilla fija, no de `Math.random`, para que no parpadeen entre partidas.
- Línea de suelo de 2 px y color `--green` al 50 % de opacidad, en `y = 580`, de borde a borde.
- Todas las constantes de este spec viven en `lib/invasores/waves.ts`, salvo los bitmaps, que viven en `lib/invasores/sprites.ts`. Las notas de los sonidos viven en `lib/invasores/audio.ts`.

**Cañón**

- Tamaño de 48 × 20, con su borde superior en `y = 544`. Empieza centrado en `x = 400`.
- Velocidad de 320 px/s. El centro se limita al rango `[24, 776]`.
- Se dibuja con tres rectángulos: base de 48 × 10 abajo, cuerpo de 28 × 6 centrado encima y cañón de 4 × 4 en el centro superior.
- Color `--yellow`.

**Disparo del jugador**

- Proyectil de 4 × 14 y 720 px/s hacia arriba. Nace con su borde superior en `y = 530` y centrado en el cañón.
- Solo puede haber uno en pantalla, salvo con Ráfaga activa. Desaparece al impactar o al salir por arriba (`y + 14 < 0`).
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

**Invasores blindados**

- En las oleadas de formación 6 en adelante, los 11 invasores de la fila 0 (calamares) tienen 2 puntos de vida.
- El blindado sin daño se dibuja en `--red`. El primer impacto hace desaparecer el proyectil, no suma puntos y lo deja en `--magenta`, el color normal del calamar.
- El segundo impacto lo destruye y suma 60 × oleada, en lugar de 30 × oleada.
- Las bombas, la marcha y los búnkeres lo tratan como cualquier otro invasor.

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
- Al derribarlo suelta una cápsula.
- No aparece en las oleadas de jefe.

**Oleadas y dificultad**

La oleada `n` va de 1 a 15 y el multiplicador de puntos de cada oleada es su número. Las columnas "Bombas máx." e "Intervalo" son las del apartado de bombas. `oy` es la `y` inicial de la formación.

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
- `START_WAVE` vale 1 en el código entregado.
- La constante `START_WAVE` de `waves.ts` se puede subir temporalmente para probar oleadas altas.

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
  - Suma los puntos de la tabla, más el bonus de oleada.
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

**Flujo de la partida**

| Estado             | Duración | Qué ocurre                                                                                            |
| ------------------ | -------- | ----------------------------------------------------------------------------------------------------- |
| Espera             | 800 ms   | Al empezar y al aparecer cada formación o jefe. El cañón se mueve y dispara; nada más avanza.         |
| Juego              | -        | La formación marcha o el jefe ataca, caen bombas y aparece el UFO.                                    |
| Impacto            | 1.000 ms | El cañón explota. Todo se congela y se borran las bombas y el proyectil del jugador. Luego reaparece. |
| Entre oleadas      | 1.200 ms | Sin invasores ni bombas. El cañón se mueve, pero no dispara.                                          |
| Final              | 1.000 ms | Tras la derrota o la victoria, la pantalla se congela antes de llamar a `onGameOver`.                 |
| Explosión del jefe | 1.200 ms | Se borran las bombas y todo se congela, como en Impacto.                                              |

- Al reaparecer, el cañón vuelve a `x = 400` y es invulnerable 1.500 ms: parpadea cada 100 ms y las bombas lo atraviesan.
- Los plazos del estado se cuentan con `dt`, no con temporizadores del navegador. Con la partida en pausa no avanzan.
- Orden de la simulación en cada fotograma: movimiento del cañón, disparo, proyectil del jugador, paso de la formación o movimiento del jefe, bombas, UFO y plazos.
- Los proyectiles se simulan en subpasos de 6 px como máximo, para que no atraviesen búnkeres ni invasores. En cada subpaso, el primer impacto gana, en este orden: invasor o jefe, UFO, bomba, búnker.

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

**Vidas y fin de partida**

- Se empieza con 3 vidas, en la oleada `START_WAVE` (1). Cada jefe derrotado da +1, con un máximo de 5.
- Una bomba que toca el cañón (fuera de la invulnerabilidad y sin Escudo) quita una vida.
- **Derrota por bombas:** al perder la última vida. El cañón explota durante el estado Final y luego se llama a `onGameOver`.
- **Derrota por invasión:** el estado Final empieza al instante, sin pérdida de vida intermedia.
- **Victoria:** al derrotar al jefe de la oleada 15. Se suman los puntos del jefe, el bonus de oleada y el de vidas, y tras el estado Final el modal muestra "¡VICTORIA!".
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
- `M` silencia y vuelve a activar el sonido. Solo actúa con la partida en marcha, ignora `repeat` y no actúa en pausa. La tecla usa `toggleMute` de `lib/caida/audio.ts`.
- `M` no desplaza la página. No hace falta `preventDefault`.

### Gráficos

- No hay assets: no se crea `public/games/invasores/`.
- `lib/invasores/sprites.ts` (nuevo) exporta las matrices de bits de los 3 invasores (2 fotogramas cada uno), de 6 columnas × 8 filas.
- Colores leídos con `getComputedStyle` de `--cyan`, `--magenta`, `--violet`, `--green`, `--yellow`, `--red` y `--orange`. Si una variable falta, se usa un respaldo fijo en la constante de colores del motor.
- Destello al destruir un invasor: 220 ms, con el color de su tipo, como 6 cuadrados de 3 × 3 px que se alejan del centro.
- Explosión del cañón: 1.000 ms, alternando cada 100 ms entre dos formas de 9 cuadrados de 4 × 4 px.
- El canvas no muestra puntuación, vidas, oleada, "PAUSA" ni "GAME OVER". Tampoco muestra cifras de puntos sobre el UFO.
- El jefe, las cápsulas, el escudo y los cañones de Ráfaga se dibujan con rectángulos y círculos en canvas, con los colores indicados arriba, leídos con `getComputedStyle`.
- Explosión del jefe: 1.200 ms, con 16 cuadrados de 6 × 6 px en `--magenta`, `--cyan` y `--yellow` que se alejan del centro del casco.
- La barra del jefe, el escudo y los cañones extra son parte del mundo, no un marcador.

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

1. Crear `lib/invasores/waves.ts` con las constantes del mundo, `START_WAVE = 1` y la tabla de las 10 oleadas. Verificación: `npm run build` compila.
2. Crear `lib/invasores/sprites.ts` con las matrices de bits de los 3 invasores. Verificación: `npm run build` compila.
3. Crear `lib/invasores/engine.ts` con `createInvasores`: mundo, cañón, disparo, formación con marcha acelerada, puntuación por invasor, limpieza de oleadas, transición entre oleadas y victoria. Todavía sin bombas, búnkeres ni UFO. Sin variables globales ni acceso a `window` al importar. Colores leídos con `getComputedStyle`. Captura teclas solo con la partida en marcha, ignora los campos de texto y `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners. Añadir la entrada `invasores` al registro en `components/games/registry.ts`. Verificación: en `/games/invasores/jugar` se mueve el cañón, se dispara, la formación se acelera, se limpian oleadas y el HUD sube de nivel. El botón FIN abre el modal.
4. Añadir al motor las bombas, las vidas, el impacto con reaparición, la derrota por bombas y por invasión, y el `onGameOver` con el estado Final. Verificación: el HUD baja las vidas, la tercera abre "FIN DEL JUEGO", y dejar bajar la formación hasta `y = 536` también.
5. Añadir al motor los búnkeres con su erosión y la restauración por oleada, y el bonus por celdas. Verificación: los proyectiles propios y las bombas desgastan los búnkeres; los invasores que los cruzan los borran.
6. Añadir al motor el UFO, su puntuación y el bonus de vidas de la victoria. Verificación: el UFO aparece, el primer disparo suma 300 × oleada y otro suma 100 × oleada; con `START_WAVE = 10` temporal se gana la partida y el modal muestra "¡VICTORIA!". Dejar `START_WAVE` en 1.
7. Crear `lib/invasores/audio.ts` con `unlockAudio` y `playSound`, y la tabla de sonidos. Conectar en `lib/invasores/engine.ts` los sonidos de los eventos de los pasos anteriores (`marcha`, `disparo`, `invasor`, `ufo`, `ufoMuere`, `impacto`, `oleada`, `victoria` y `derrota`) y la tecla `M` con `toggleMute`. Añadir `M` a `controls` en `components/games/registry.ts`. Verificación: la partida suena, `M` silencia y la preferencia se conserva al recargar. En pausa no suena nada.
8. Añadir los invasores blindados al motor y a `lib/invasores/waves.ts` (indicador `blindados` por oleada), con el sonido `blindaje`. Verificación: con `START_WAVE = 6` temporal, la fila 0 sale en `--red`, el primer impacto la deja en `--magenta` y el segundo suma 60 × oleada. Dejar `START_WAVE` en 1.
9. Añadir las cápsulas y los 3 power-ups al motor, con el ciclo fijo, los efectos y el sonido `capsula`. Verificación: el primer UFO derribado suelta Ráfaga, el segundo Escudo y el tercero Reparación; cada efecto se ve en el cañón o en los búnkeres.
10. Reestructurar `lib/invasores/waves.ts` a la tabla de 15 oleadas con los tipos `formacion` y `jefe`, y añadir al motor las oleadas de jefe, las vidas extra, la oleada 15 como final de partida y los sonidos `latido`, `jefeGolpe`, `jefeAbanico` y `jefeMuere`. Verificación: con `START_WAVE = 5` temporal, el jefe se mueve, dispara abanicos, suelta cápsulas a los umbrales, y al derrotarlo suma 5.000, el HUD sube a 4 vidas y empieza la oleada 6. Con `START_WAVE = 15`, derrotar al jefe abre "¡VICTORIA!". Dejar `START_WAVE` en 1.
11. Crear en `supabase/migrations/` la migración que pone `has_leaderboard = true` en `invasores` y aplicarla con el MCP de Supabase. Verificación: una partida guardada aparece en `/games/invasores` y en `/salon`.
12. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/invasores/jugar`, `/games/asteroides/jugar`, `/games/caida/jugar`, `/games/bloque-buster/jugar`, `/games/serpentina/jugar` y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` en la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en la oleada 1 con 0 puntos, 3 vidas, el cañón centrado, sin power-ups y con los búnkeres enteros.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada, sonidos ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Asteroides, CAÍDA, BLOQUE BUSTER, SERPENTINA y los juegos simulados siguen funcionando.

**Juego**

- [ ] La pantalla de inicio muestra los controles, incluida `M`, y no muestra crédito.
- [ ] El HUD muestra puntuación, vidas y nivel.
- [ ] `←` `→` y `A` `D` mueven el cañón sin salirse de la pantalla, y las dos direcciones a la vez no lo mueven.
- [ ] Las flechas y `Espacio` no desplazan la página durante la partida.
- [ ] El `Espacio` que cierra la pantalla de inicio no dispara.
- [ ] Sin Ráfaga, solo hay un proyectil del jugador en pantalla, y mantener `Espacio` dispara de nuevo al desaparecer el anterior.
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
- [ ] La partida tiene 15 oleadas y el HUD llega a "15".
- [ ] Las oleadas 5, 10 y 15 son de jefe, y las demás de formación.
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
- [ ] En `games`, solo `asteroides`, `caida`, `bloque-buster`, `serpentina` e `invasores` tienen `has_leaderboard = true`.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- **Sí:** 15 oleadas con 3 jefes. **No:** quedarse en 10. Sin jefes, las oleadas 6 a 10 serían más de lo mismo.
- **Sí:** vidas extra solo al derrotar a un jefe, con máximo de 5. **No:** vidas por puntuación, que obligaría al HUD a mostrar un umbral.
- **Sí:** ciclo fijo de cápsulas (Ráfaga, Escudo, Reparación). **No:** tipo al azar, que mete suerte en el ranking.
- **Sí:** un solo proyectil en pantalla, como el original. **No:** ráfaga libre, que quita la tensión de apuntar. La Ráfaga lo cambia de forma temporal.
- **Sí:** 3 vidas y derrota instantánea por invasión. **No:** invasión que cuesta una vida, que alarga la partida sin aportar decisión.
- **Sí:** el UFO da 300 × oleada solo si se derriba con el primer disparo desde que aparece. **No:** valor al azar, que mete suerte en el ranking.
- **Sí:** solo teclado. **No:** ratón, porque en un juego de formación no aporta nada que las flechas no den.
- **Sí:** blindados solo en la fila 0 y desde la oleada 6. **No:** blindar toda la formación, que alarga demasiado las oleadas.
- **Sí:** sonido sintetizado con Web Audio y la preferencia `av-sound`. **No:** descargar sonidos, porque no hay material aportado.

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
- **Sí:** jefes con vida de 16, 24 y 32, pensada para que se venzan en menos de 40 s con acierto razonable. **No:** más vida, que convierte la pelea en espera.
- **Sí:** un abanico de 3 bombas para el jefe. **No:** bombas dirigidas, que no dejan hueco para esquivar.
- **Sí:** el UFO desaparece durante las oleadas de jefe, y el jefe suelta sus propias cápsulas. **No:** ambos a la vez, que satura la pantalla.
- **Sí:** módulo propio `lib/invasores/audio.ts` que reutiliza `getSound` y `toggleMute`. **No:** añadir sonidos a la tabla cerrada de `lib/caida/audio.ts`, que obligaría a tocar CAÍDA.
- **Sí:** indicadores de Ráfaga, Escudo y la barra del jefe dentro del mundo. **No:** un campo nuevo en `GameStats`, ni cambios en `components/game-player.tsx`.
- **Sí:** mantener `extras` desactivado. **No:** activar su interfaz, que es específica de CAÍDA.
- **No:** combos y rachas, porque el HUD no tiene dónde mostrarlos sin dibujar un marcador en el canvas.
- **No:** modos de juego ni estadísticas, que necesitarían interfaz propia fuera del reproductor.

## Riesgos identificados

| Riesgo                                                            | Mitigación                                                                                                            |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Un proyectil rápido atraviesa un búnker o un invasor              | Simular los proyectiles en subpasos de 6 px como máximo y resolver el primer impacto en un orden fijo.                |
| El último invasor es demasiado rápido para acertarle              | Paso mínimo de 70 ms (171 px/s), menos que los 320 px/s del cañón. Los pasos discretos permiten calcular el adelanto. |
| Mantener `Espacio` dispara al cerrar la pantalla de inicio        | Solo un `keydown` sin `repeat` activa el disparo.                                                                     |
| Una tecla queda "atascada" al pausar o perder el foco             | Vaciar el estado de teclas al pausar, reanudar y en `blur`.                                                           |
| Las flechas desplazan la página o pulsan botones                  | `preventDefault` solo con la partida en marcha, sin capturar campos de texto.                                         |
| El temporizador de disparo de bombas es predecible y se aprovecha | Jitter del ±20 % en el intervalo y un 35 % de bombas dirigidas.                                                       |
| Con `cacheComponents`, el catálogo puede seguir sin ranking       | Comprobar el modal de `invasores` tras aplicar la migración y reconstruir si falta.                                   |
| La oleada 14 o el jefe 15 son imposibles                          | Probar con `START_WAVE` temporal. Si no se ganan, ajustar base de paso, intervalo de bombas o vida del jefe.          |
| El jefe se vuelve eterno con un solo proyectil en pantalla        | Vida de 16 a 32 y cápsulas de Ráfaga a mitad de pelea.                                                                |
| Las bombas del jefe quedan fuera de pantalla y se acumulan        | Borrarlas al salir por los lados o por `y = 580`.                                                                     |
| Los sonidos se acumulan y saturan el audio                        | Sonidos cortos, ganancia máxima de 0,25 y marcha de una nota por paso.                                                |
| El navegador bloquea el audio y `resume()` rechaza la promesa     | Capturar el rechazo; el juego sigue sin sonido.                                                                       |
| Las cápsulas de Ráfaga rompen el equilibrio de la oleada final    | Límite de 12.000 ms y 3 proyectiles, con 180 ms entre disparos.                                                       |
| Los tiempos de `ufo` y `latido` siguen avanzando en pausa         | Contarlos con `dt` del motor, no con temporizadores del navegador.                                                    |

## Qué **no** está en este spec

- Ratón ni controles táctiles.
- Modo infinito ni selector de oleada.
- Temas de pantalla ni skins.
- Estadísticas, combos ni rachas.
- Botón ni control de volumen.
- Cambios en `lib/engine.ts`, `components/game-player.tsx` ni `components/games/game-start.tsx`.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec.
