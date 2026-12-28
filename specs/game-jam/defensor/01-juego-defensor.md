# SPEC JAM-01 — Juego ÚLTIMO FARO en el reproductor

> **Estado:** Borrador
> **Depende de:** SPEC 06, SPEC 07, SPEC 11, SPEC 17
> **Fecha:** 2026-12-28
> **Tema de la jam:** DEFENSOR (id `defensor`): scroll horizontal cíclico y rescate de humanos
> **Objetivo:** Crear ÚLTIMO FARO, un shooter original de scroll cíclico en el que se rescata colonos al vuelo y se les lleva en ristra hasta un faro, con ficha nueva `defensor`, HUD de la app y ranking en Supabase.

## Por qué existe este spec

No hay ninguna ficha del catálogo que encaje con un juego de defensa y rescate. No hay un juego que portar ni assets aportados. El motor se escribe desde cero y todo se dibuja en canvas.

El juego es original dentro de un género conocido. El título, los personajes, el arte, las oleadas y los valores son propios. No se copian nombres ni diseños de ningún juego de otra empresa.

El tema se refleja en la mecánica. El mundo es un anillo que da la vuelta, así que cada amenaza está a izquierda o a derecha. Los Garfios roban colonos y los suben al cielo. Derribar al ladrón no basta: hay que atrapar al colono antes de que se estrelle. Los rescatados cuelgan de la nave en una ristra de hasta 4. La gran recompensa llega al entregarlos en el faro, y una ristra larga vale mucho más. Si no queda ningún colono, el faro se apaga y la partida se pierde.

Ningún juego del registro tiene scroll, mundo cíclico ni escolta. Asteroides es vuelo libre en una pantalla e INVASORES defiende desde una línea fija.

## Alcance

**Dentro:**

- Motor de ÚLTIMO FARO en TypeScript, escrito desde cero: nave, mundo cíclico, cámara, radar, colonos, faro, 4 tipos de enemigo y 10 oleadas.
- Rescate al vuelo, ristra de hasta 4 colonos y entrega en el faro con puntos crecientes.
- 3 vidas, derrota por vidas o por quedarse sin colonos, y victoria al superar la oleada 10.
- Gráficos dibujados en canvas con las variables de color de la app.
- Ficha nueva `defensor`, con clase `cover-faro` y textos en español e inglés.
- Control con flechas y `WASD`, y mando táctil.
- HUD de la app con puntuación, vidas y nivel (la oleada).
- Pantalla de inicio, pausa, fin de partida y guardado, a cargo de la app.
- Ranking de `defensor` activado en Supabase.

**Fuera de alcance (para otros specs):**

- Sonido y tecla `M`.
- Destello (bomba de pantalla), enemigos acorazados, ladrones de la ristra y oleadas nocturnas.
- Vidas extra, ratón, selector de oleada y modo infinito.
- Temas de pantalla y skins.
- Estadísticas en `localStorage`.
- Convertir en juegos reales las fichas simuladas.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos nuevos. Se añade una fila a `games` en dos migraciones nuevas, donde `NN` es el número que reciba este spec al pasar a `specs/`:

1. `supabase/migrations/<marca de tiempo>_spec_NN_ficha_defensor.sql` inserta la ficha con `has_leaderboard = false`.
2. `supabase/migrations/<marca de tiempo>_spec_NN_ranking_defensor.sql` pone `has_leaderboard = true`.

| Campo        | Valor                                           |
| ------------ | ----------------------------------------------- |
| `id`         | `defensor`                                      |
| `title`      | `ÚLTIMO FARO`                                   |
| `short`      | `Rescata colonos en un mundo que da la vuelta.` |
| `long`       | Ver abajo                                       |
| `cat`        | `SHOOTER`                                       |
| `cover`      | `cover-faro`                                    |
| `color`      | `yellow`                                        |
| `sort_order` | `9`                                             |

Texto de `long`: "Los Garfios roban a los colonos de un planeta anillo. Derríbalos, atrapa a los que caen y llévalos colgando hasta el faro. Cuantos más entregues de una vez, más puntos. Si no queda nadie, la luz se apaga."

La clase `.cover-faro`, nueva en `app/globals.css`, se dibuja solo con CSS: fondo degradado de azul noche a negro, una torre `--silver` en el centro, un haz `--yellow` hacia ambos lados, una línea de suelo `--green` y una nave `--cyan` de 24 × 8 px arriba a la izquierda.

`lib/i18n/dictionary.ts` gana `games.defensor` y `catalog.defensor` en los dos idiomas. En inglés el título es `LAST BEACON`, `short` es "Rescue settlers on a world that wraps around." y `long` es "Grapplers are stealing the settlers of a ring world. Shoot them down, catch those who fall and tow them to the lighthouse. The more you deliver at once, the more you score. If nobody is left, the light goes out."

El contrato de `lib/engine.ts` no cambia. El motor exporta `createDefensor`, de tipo `CreateGame`, y no usa `GameOptions`. Informa `score`, `lives` y `level`.

### Registro

Entrada nueva en `components/games/registry.ts`. No se usa `extras` y no hay crédito.

| Campo    | Valor de `defensor`             |
| -------- | ------------------------------- |
| `create` | `createDefensor`                |
| `hud`    | `{ lives: 3, level: 1 }`        |
| `touch`  | `[UP, DOWN, LEFT, RIGHT, FIRE]` |

`title` es `ÚLTIMO FARO` (`LAST BEACON`). `startPrompt` es `PULSA ESPACIO PARA EMPEZAR` (`PRESS SPACE TO START`).

| Teclas          | Acción (ES / EN)      | Mando |
| --------------- | --------------------- | ----- |
| `←` `→` `A` `D` | Propulsar / Thrust    | ◀ ▶   |
| `↑` `↓` `W` `S` | Subir y bajar / Climb | ▲ ▼   |
| `Espacio`       | Disparar / Fire       | A     |
| `P` `Esc`       | Pausa / Pause         | PAUSA |

Los huecos B y C del mando no se usan.

### Reglas de ÚLTIMO FARO

**Mundo**

- Vista lógica de 800 × 600, escalada y centrada, con fondo negro.
- El mundo mide 3.200 px de ancho y es cíclico. Toda posición `x` se toma módulo 3.200.
- Las distancias horizontales usan el camino más corto, en el rango de −1.600 a 1.600. Vale para dibujar, colisionar y perseguir.
- El radar ocupa la franja superior. El suelo es plano, en `y = 560`.
- Detrás hay una silueta de colinas a media velocidad de la cámara y 60 estrellas fijas. Son decorativas y salen de un generador con semilla fija.
- `dt` limitado a 50 ms. Los disparos se simulan en subpasos de 12 px como máximo.
- Todos los plazos se cuentan con `dt`. En pausa no avanzan.
- Las colisiones usan rectángulos.
- Las constantes y la tabla de oleadas viven en `lib/defensor/waves.ts`.

**Estado inicial**

- Nave en `x = 0`, `y = 300`, quieta y mirando a la derecha.
- 8 colonos repartidos en `x = 200 + 400 × i`, con `i` de 0 a 7.
- Faro en `x = 0`.
- 3 vidas, oleada `START_WAVE` (1) y 0 puntos.
- Cada oleada empieza con 1.500 ms de espera. La nave se mueve y dispara, y no aparecen enemigos.
- El `Espacio` que cierra la pantalla de inicio no dispara. Solo un `keydown` sin `repeat` activa el disparo.

**Nave**

- Mide 48 × 20. Su centro se limita a `y` entre 90 y 540.
- Horizontal: acelera a 900 px/s² hasta 420 px/s. Sin tecla, frena a 250 px/s². Con las dos direcciones a la vez no hay empuje.
- La inercia permite subir o bajar mientras la nave planea.
- Vertical: 280 px/s constantes, sin inercia.
- La nave mira hacia la última dirección horizontal pulsada.

**Disparo**

- Trazo de 16 × 3 que sale del morro, hacia donde mira la nave.
- Velocidad: 1.000 px/s más la velocidad horizontal de la nave en ese sentido (nunca se resta).
- Dura 450 ms. Alcanza al menos 450 px.
- Cadencia de 160 ms al mantener `Espacio`. Máximo 4 trazos en pantalla.
- Un trazo destruye un enemigo o una mina y desaparece. Atraviesa a los colonos sin dañarlos.

**Cámara y radar**

- La nave se dibuja en `x = 240` de la vista si mira a la derecha y en `x = 560` si mira a la izquierda.
- Al girar, la cámara se desplaza hasta la nueva posición a 600 px/s.
- El radar mide 640 × 48 px, entre `x = 80` y `720`, desde `y = 8`.
- El radar muestra el mundo entero, centrado en la nave. La escala es 0,2 en horizontal y 0,1 en vertical desde `y = 80`.
- En el radar aparecen la nave, el faro, los colonos, los enemigos y un marco de 160 px que señala la vista.
- Un colono que está siendo robado parpadea en el radar cada 150 ms.

**Colonos**

- Miden 14 × 22.
- En el suelo caminan a 20 px/s y cambian de sentido al azar cada 2 a 5 s.
- Estados: caminando, robado, cayendo y en ristra.
- Un colono solo se puede atrapar mientras cae. No se puede recoger del suelo.
- Caída: gravedad de 180 px/s² y velocidad máxima de 220 px/s.
- Si se suelta con los pies por encima de `y = 360` (más de 200 px de altura), muere al tocar el suelo. Si no, aterriza y vuelve a caminar.
- Se atrapa cuando toca una zona de 56 × 40 centrada en la nave.

**Ristra y faro**

- La ristra admite 4 colonos. Con 4, los que caen no se pueden atrapar.
- Cuelgan bajo la nave, separados 18 px. No sufren daño mientras cuelgan.
- Con la nave baja, los que quedarían bajo el suelo se dibujan apoyados en él.
- El faro es una torre de 40 × 140 px. No tiene colisión.
- Zona de entrega: a 70 px o menos del faro en horizontal y con la nave en `y ≥ 420`.
- Al entrar en la zona se entregan todos a la vez. Salen caminando junto al faro, a 30 px como máximo, y pueden volver a ser robados.
- Con la ristra ocupada, el faro lanza destellos de luz cada 400 ms.

**Enemigos**

| Enemigo   | Tamaño  | Color      | Comportamiento                             | Puntos base |
| --------- | ------- | ---------- | ------------------------------------------ | ----------- |
| Garfio    | 36 × 30 | `--green`  | Patrulla, baja a por un colono y lo sube   | 150         |
| Brasa     | 30 × 30 | `--red`    | Garfio que logró subir un colono; persigue | 200         |
| Sembrador | 36 × 24 | `--violet` | Vaga y deja minas                          | 250         |
| Cuervo    | 40 × 16 | `--orange` | Castigo a quien tarda; persigue muy rápido | 0           |

- **Garfio, patrulla:** se mueve en horizontal a 80 px/s, entre `y = 100` y `260`. Tras 2 a 6 s elige el colono libre más cercano, si no se ha llegado al máximo de robos simultáneos. Un colono es libre si camina y ningún Garfio lo tiene como objetivo.
- **Garfio, bajada:** va en horizontal a 80 px/s hasta situarse sobre su objetivo y baja a la velocidad de la oleada. Mientras baja, lo sigue en horizontal a 60 px/s.
- **Garfio, subida:** al tocar al colono lo cuelga debajo y sube a la velocidad de la oleada.
- **Conversión:** si el centro del Garfio llega a `y = 96`, el colono muere y el Garfio pasa a ser una Brasa.
- **Derribo:** si se destruye un Garfio cargado, el colono empieza a caer.
- **Brasa:** persigue a la nave a la velocidad de la oleada, con un vaivén vertical de ±60 px/s. No dispara.
- **Sembrador:** avanza a 80 px/s y oscila 80 px en vertical, con un periodo de 3 s. Deja una mina cada 3 s, hasta 6 minas cada uno.
- **Mina:** 12 × 12, quieta, color `--magenta`. Se destruye de un disparo, no puntúa y dura hasta el final de la oleada.
- **Cuervo:** aparece cuando la oleada supera su plazo, a 500 px por detrás de la nave. Llega otro cada 15 s, con un máximo de 3 a la vez. Vuela a 340 px/s, menos que la nave. No cuenta como enemigo de la oleada. El plazo empieza al acabar la espera inicial.
- **Disparos enemigos:** solo disparan los Garfios. Cada uno tiene su temporizador, con el intervalo de la oleada × un factor al azar de 0,7 a 1,3. Disparan si están a entre 200 y 420 px en horizontal de la nave. El proyectil mide 6 × 6, va recto hacia donde está la nave y desaparece a los 900 px. Máximo 6 a la vez.

**Aparición**

- Los Garfios de la oleada entran en grupos de 3 (el último puede ser menor), uno cada 10 s.
- El primer grupo entra al acabar la espera inicial.
- Si no queda ningún enemigo de la oleada en el mundo y faltan grupos, el siguiente entra a los 2 s.
- Todos los Sembradores entran con el primer grupo.
- Los enemigos aparecen a 500 px o más de la nave, entre `y = 100` y `260`.

**Oleadas y dificultad**

| Oleada | Garfios | Sembradores | Robos a la vez | Bajada (px/s) | Subida (px/s) | Brasa (px/s) | Proyectil (px/s) | Disparo (ms) | Cuervo (s) |
| ------ | ------- | ----------- | -------------- | ------------- | ------------- | ------------ | ---------------- | ------------ | ---------- |
| 1      | 5       | 0           | 1              | 60            | 45            | 150          | 220              | 3200         | 60         |
| 2      | 6       | 0           | 1              | 65            | 50            | 160          | 230              | 3000         | 58         |
| 3      | 7       | 1           | 2              | 70            | 55            | 170          | 240              | 2800         | 56         |
| 4      | 8       | 1           | 2              | 75            | 60            | 180          | 255              | 2600         | 54         |
| 5      | 8       | 2           | 2              | 80            | 65            | 190          | 270              | 2400         | 52         |
| 6      | 9       | 2           | 2              | 85            | 70            | 200          | 285              | 2200         | 50         |
| 7      | 10      | 2           | 3              | 90            | 75            | 215          | 300              | 2000         | 48         |
| 8      | 10      | 3           | 3              | 95            | 80            | 230          | 310              | 1800         | 46         |
| 9      | 11      | 3           | 3              | 100           | 85            | 245          | 325              | 1600         | 44         |
| 10     | 12      | 4           | 3              | 105           | 90            | 260          | 340              | 1400         | 42         |

- No hay oleada 11.
- La oleada termina cuando han entrado todos los grupos, no queda ningún Garfio, Brasa ni Sembrador y ningún colono cae ni cuelga de la nave.
- Al destruir el último enemigo se retiran minas, proyectiles y Cuervos, y el plazo del Cuervo se detiene.
- Entre oleadas pasan 2.000 ms. La nave conserva su posición.
- Tras las oleadas 3, 6 y 9 llegan 2 colonos nuevos, hasta un máximo de 8. Aparecen caminando junto al faro.
- `START_WAVE` sirve para probar oleadas altas y el código entregado lo deja en 1.

**Puntuación**

| Acción                          | Puntos                                |
| ------------------------------- | ------------------------------------- |
| Destruir un enemigo             | puntos base × oleada                  |
| Atrapar un colono que cae       | 250, una sola vez por cada robo       |
| Entregar `k` colonos de una vez | 500 × `k`² (500, 2.000, 4.500, 8.000) |
| Superar una oleada              | 100 × oleada por colono vivo          |
| Ganar la partida                | 2.000 por vida restante               |

- Un colono que se vuelve a atrapar tras morir la nave no suma otra vez los 250.
- El motor limita la puntuación a 1.000.000 y la informa entera.

**Puntuación máxima: 344.950.** Cada Garfio roba como mucho un colono, así que hay como mucho un rescate por Garfio. Hay 86 Garfios y 18 Sembradores en total.

- Garfios: la suma de Garfios × oleada es 533. 533 × 150 = 79.950.
- Sembradores: la suma de Sembradores × oleada es 134. 134 × 250 = 33.500.
- Capturas: 86 × 250 = 21.500.
- Entregas, con ristras de 4 y el resto en una: 8.500 + 10.000 + 12.500 + 16.000 + 16.000 + 16.500 + 18.000 + 18.000 + 20.500 + 24.000 = 160.000.
- Colonos vivos: 8 × 100 × 55 = 44.000.
- Victoria: 3 × 2.000 = 6.000.
- Total: 79.950 + 33.500 + 21.500 + 160.000 + 44.000 + 6.000 = 344.950.

Una Brasa puntúa más que un Garfio, pero dejar convertir pierde la captura, la entrega y un colono. Los Cuervos y las minas no puntúan, así que alargar la partida no da puntos.

**Vidas y fin de partida**

- Quita una vida el choque con un enemigo, una mina o un proyectil.
- El enemigo, la mina o el proyectil que choca se destruye sin puntuar. Si era un Garfio cargado, su colono cae.
- Tras el choque todo se congela 1.500 ms. Luego se borran los proyectiles y los Cuervos, y se reinicia el plazo del Cuervo.
- La nave reaparece donde murió, quieta, e invulnerable 2.000 ms. Parpadea cada 100 ms y no choca con nada.
- La ristra cae desde donde estaba cada colono.
- **Derrota:** al perder la tercera vida o al morir el último colono. El modal muestra "FIN DEL JUEGO".
- **Victoria:** al superar la oleada 10. El modal muestra "¡VICTORIA!".
- Si la derrota y el fin de oleada coinciden, gana la derrota.
- Antes de llamar a `onGameOver` la pantalla se congela 1.000 ms.
- El motor solo pasa `{ won: true, text: "" }` en la victoria.
- `onGameOver` se llama una vez por partida. `onStats` solo se llama cuando cambia un valor.

### Controles

- El motor lee el teclado en `window` y por `e.code`, para que funcione el mando.
- Captura teclas solo con la partida en marcha, e ignora los campos de texto y las combinaciones con `Ctrl`, `Meta` o `Alt`.
- Las flechas y `Espacio` no desplazan la página ni pulsan botones durante la partida.
- Al pausar, reanudar o perder el foco se vacían las teclas pulsadas.

### Gráficos

- No hay assets: no se crea `public/games/defensor/`.
- Todo se dibuja con trazos y rectángulos en canvas.
- Nave: huso `--cyan` con una estela de 3 trazos al propulsar.
- Colonos: figura `--yellow`.
- Faro: torre `--silver` con lámpara `--yellow`. Suelo: línea `--green`.
- Garfio: cuerpo redondo con dos pinzas hacia abajo. Brasa: rombo que late. Sembrador: hexágono. Cuervo: flecha estrecha.
- Explosión: 8 cuadrados de 3 px del color del objeto, que se alejan durante 250 ms.
- Los colores se leen con `getComputedStyle`, con un respaldo fijo si falta la variable.
- El canvas no muestra puntuación, vidas, oleada, "PAUSA" ni "GAME OVER".

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual.

1. Crear la migración de la ficha y aplicarla con el MCP de Supabase, añadir `.cover-faro` en `app/globals.css` y `catalog.defensor` en `lib/i18n/dictionary.ts`. Verificación: la ficha se ve en `/games` en los dos idiomas y usa la arena simulada.
2. Crear `lib/defensor/waves.ts` (constantes y oleadas) y `lib/defensor/world.ts` (módulo y distancia cíclica). Verificación: `npm run build` compila.
3. Crear `lib/defensor/sprites.ts` (funciones de dibujo) y `lib/defensor/engine.ts` con nave, cámara, radar, faro, colonos que caminan y disparo. Añadir la entrada al registro y `games.defensor` al diccionario. `destroy()` cancela el `requestAnimationFrame` y quita los listeners. Verificación: en `/games/defensor/jugar` se puede dar la vuelta al mundo y volver al faro.
4. Añadir los Garfios con robo, subida, caída, disparos, conversión en Brasa, puntos por derribo y aparición en grupos. Verificación: un colono soltado bajo sobrevive y uno soltado alto muere.
5. Añadir captura, ristra y entrega. Verificación: entregar 1 y 2 colonos suma 500 y 2.000.
6. Añadir vidas, choques, reaparición y las dos derrotas. Verificación: el HUD baja las vidas y el modal se abre una sola vez.
7. Añadir fin de oleada, bonus, colonos de refuerzo, Sembradores, minas, Cuervos y victoria. Verificación: con `START_WAVE = 10` temporal se gana. Dejarlo en 1.
8. Crear la migración del ranking y aplicarla. Añadir `defensor` a la lista de juegos de `CLAUDE.md`. Verificación: una partida guardada aparece en `/games/defensor` y en `/salon`.
9. Ejecutar `npm run lint` y `npm run build`. Probar el juego con teclado y con mando a 390×844 y 360×740, y los demás juegos reales y simulados.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` o tocar la pantalla de inicio, y ese `Espacio` no dispara.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en la oleada 1 con 0 puntos, 3 vidas y 8 colonos.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] A 390×844 y 360×740 se puede completar el juego solo con el mando, con canvas y mando visibles.
- [ ] La ficha y los textos cambian entre español e inglés.
- [ ] Los demás juegos, reales y simulados, siguen funcionando.

**Juego**

- [ ] Volar 3.200 px en un sentido devuelve a la nave al punto de partida, sin saltos visibles.
- [ ] Enemigos, disparos y colisiones funcionan al cruzar la costura en `x = 0`.
- [ ] La nave acelera hasta 420 px/s, planea al soltar y no sale de `y` entre 90 y 540.
- [ ] Al girar, la cámara deja más vista por delante.
- [ ] El radar muestra el mundo entero y hace parpadear al colono robado.
- [ ] Mantener `Espacio` dispara cada 160 ms, con 4 trazos como máximo.
- [ ] Los trazos no dañan a los colonos.
- [ ] Un Garfio baja, agarra a un colono y lo sube.
- [ ] Si el Garfio llega arriba, muere el colono y aparece una Brasa.
- [ ] Solo disparan los Garfios que están a entre 200 y 420 px en horizontal.
- [ ] Un colono soltado con los pies por encima de `y = 360` muere al caer, y por debajo sobrevive.
- [ ] No se puede recoger un colono del suelo.
- [ ] Atrapar un colono que cae suma 250 y lo cuelga bajo la nave.
- [ ] La ristra no pasa de 4.
- [ ] Entregar 1, 2, 3 o 4 colonos suma 500, 2.000, 4.500 u 8.000.
- [ ] Los colonos entregados vuelven a caminar junto al faro.
- [ ] Destruir un Garfio, una Brasa o un Sembrador suma 150, 200 o 250 por la oleada.
- [ ] Cada Sembrador deja como máximo 6 minas.
- [ ] El Cuervo aparece al superar el plazo de la oleada y no puntúa.
- [ ] La oleada no termina mientras un colono caiga o cuelgue.
- [ ] Superar una oleada suma 100 × oleada por colono vivo.
- [ ] Tras las oleadas 3, 6 y 9 llegan hasta 2 colonos, sin pasar de 8.
- [ ] Al chocar baja una vida, la ristra cae y la nave reaparece invulnerable 2.000 ms.
- [ ] Perder la tercera vida o el último colono abre el modal con "FIN DEL JUEGO".
- [ ] Superar la oleada 10 suma 2.000 por vida y abre el modal con "¡VICTORIA!".
- [ ] `START_WAVE` vale 1 en el código entregado.
- [ ] El canvas no muestra marcador, vidas, oleada ni "GAME OVER".

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'defensor'`.
- [ ] La puntuación aparece en `/games/defensor` y en `/salon`.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- **Título visible `ÚLTIMO FARO` / `LAST BEACON`.** El `id` sigue siendo `defensor`. **No:** "DEFENSOR", demasiado cercano al nombre del juego que inspira el género.
- **Entrega en un faro, con ristra de hasta 4.** **No:** dejar a cada colono en el suelo donde sea, que no da decisión de riesgo.
- **10 oleadas con victoria.** **No:** modo infinito, que no tiene máximo calculable.
- **3 vidas y derrota al quedarse sin colonos.** **No:** seguir sin colonos con enemigos enfurecidos.
- **Los disparos no dañan a los colonos.** **No:** fuego amigo, que castiga mucho en táctil.
- **Sin destello ni sonido en la base.** Los trae la ampliación.
- **Cuatro pantallas de ancho (3.200 px).** Un mundo mayor hace imposibles algunos rescates.

### Resto de decisiones

- **Sí:** mundo cíclico con radar. **No:** niveles con bordes, que pierden el tema.
- **Sí:** capturar solo en el aire. **No:** recoger del suelo, que permite evacuar sin riesgo.
- **Sí:** inercia horizontal y control vertical directo. **No:** inercia en los dos ejes, difícil con mando.
- **Sí:** tecla de dirección que propulsa y orienta. **No:** tecla aparte para girar, que ocupa un hueco más del mando.
- **Sí:** entrega a 500 × `k`². **No:** puntos fijos por colono.
- **Sí:** Cuervos sin puntos. **No:** puntuarlos, que permite acumular sin límite.
- **Sí:** dibujo en canvas propio. **No:** sprites de terceros.
- **Sí:** ficha nueva. **No:** reutilizar `gloton` o `duelo-pixel`, cuyos textos no encajan.

## Riesgos identificados

| Riesgo                                                        | Mitigación                                                                               |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Errores en la costura del mundo cíclico                       | Una sola función de distancia en `world.ts`, usada por dibujo, colisión e IA.            |
| El jugador no sabe que debe llevar los colonos al faro        | La ficha lo explica y el faro destella con la ristra ocupada.                            |
| En móvil el canvas es pequeño y los colonos apenas se ven     | Color `--yellow` para colonos y radar. Probar a 360×740.                                 |
| Moverse en diagonal con el mando exige dos dedos              | La inercia horizontal permite propulsar, soltar y subir.                                 |
| Las oleadas altas resultan imposibles                         | Probar con `START_WAVE`. El rescate más lejano exige 4,1 s y la subida dura 4,7 s o más. |
| Un proyectil sale demasiado cerca para reaccionar             | Los Garfios no disparan a menos de 200 px en horizontal.                                 |
| El esfuerzo del motor es alto                                 | Plan en pasos jugables. Si el motor crece, separar la IA en `lib/defensor/enemies.ts`.   |
| Con `cacheComponents`, el catálogo puede no reflejar la ficha | Comprobar tras cada migración y reconstruir si falta.                                    |

## Qué **no** está en este spec

- Sonido ni tecla `M`.
- Destello, enemigos acorazados, ladrones de ristra ni oleadas nocturnas.
- Vidas extra, ratón, selector de oleada ni modo infinito.
- Temas, skins ni estadísticas guardadas.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec. La ampliación `02-defensor-completa.md` cubre las mecánicas nuevas y el sonido.
