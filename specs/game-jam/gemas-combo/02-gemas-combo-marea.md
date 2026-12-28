# SPEC JAM-02 — Juego MAREA DE GEMAS en el reproductor

> **Estado:** Borrador
> **Depende de:** SPEC 06, SPEC 07, SPEC 17, SPEC JAM-01
> **Fecha:** 2026-12-28
> **Tema de la jam:** COMBO GEMAS (`gemas-combo`), un match-3 con cascadas, esfuerzo medio
> **Objetivo:** Añadir `gemas-marea`, un match-3 en tiempo real en el que la pila de gemas sube sin parar y las cadenas la frenan.

## Por qué existe este spec

COMBO GEMAS (JAM-01) se piensa sin prisa. MAREA DE GEMAS usa las mismas gemas con un giro: el tablero sube desde abajo y obliga a decidir en marcha. El combo pasa de dar puntos a dar también tiempo, porque cada cadena congela la subida.

**Relación con el JAM-01:**

| Se comparte                                        | Cambia                                                            |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| `lib/gemas-combo/board.ts`, `gems.ts` y `audio.ts` | Motor propio, `lib/gemas-marea/engine.ts`                         |
| Las 6 gemas, sus formas y colores                  | Tablero de 6 × 12 en lugar de 8 × 8                               |
| Campo `pointer` de `RealGame`                      | Cursor de 2 casillas y solo intercambio horizontal                |
| La preferencia `av-sound`                          | Tiempo real, sin movimientos, sin gemas especiales y sin victoria |

Este spec **no cambia ninguna regla** del JAM-01. Es otro juego, con ficha, `id` y ranking propios. Las puntuaciones de `gemas-combo` siguen siendo válidas y no se comparan con las de `gemas-marea`.

Objetivos:

- Una partida dura entre 2 y 10 minutos.
- Jugar mejor significa preparar cadenas mientras otras gemas desaparecen.
- Se puede jugar con teclado, ratón, dedo o solo con el mando.

## Alcance

**Dentro:**

- Motor en tiempo real: pila que sube, cursor doble, caída, cadenas, congelación, peligro y derrota.
- Subida manual de la pila.
- Control con teclado, ratón, toque y mando táctil.
- Ficha nueva, portada `cover-tide`, textos en ES y EN y ranking en Supabase.

**Fuera de alcance (para otros specs):**

- Gemas especiales y gemas basura.
- Multijugador y rival controlado por la máquina.
- Modo puzzle con tableros fijos.
- Skins, temas y selector de nivel.
- Música de fondo.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas, tipos ni campos de `GameStats` nuevos. Una migración, `<marca de tiempo>_jam_gemas_marea.sql`, inserta esta fila en `games` con `has_leaderboard = true`:

| Columna      | Valor                                                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `gemas-marea`                                                                                                                                                             |
| `title`      | `MAREA DE GEMAS`                                                                                                                                                          |
| `short`      | `La pila de gemas sube. Encadena para frenarla.`                                                                                                                          |
| `long`       | `Las gemas suben desde abajo sin descanso. Intercámbialas de dos en dos, alinea tres o más y encadena caídas para congelar la marea. Si la pila toca el techo, se acabó.` |
| `cat`        | `PUZZLE`                                                                                                                                                                  |
| `cover`      | `cover-tide`                                                                                                                                                              |
| `color`      | `cyan`                                                                                                                                                                    |
| `sort_order` | `10`. Si ya está ocupado, el máximo actual más 1.                                                                                                                         |

`cover-tide` es una clase nueva en `app/globals.css`: fondo degradado azul oscuro, tres columnas de gemas de alturas distintas pegadas al borde inferior (`--cyan`, `--violet`, `--green`) y una línea `--red` arriba.

La puntuación va a `scores` con `game_id = 'gemas-marea'`: entero de 0 a 1.000.000 y nombre de 1 a 10 caracteres.

Textos nuevos en `lib/i18n/dictionary.ts`:

| Clave                              | ES                           | EN                                                                                                                                                            |
| ---------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `touch.buttons.swap`               | `Intercambiar`               | `Swap`                                                                                                                                                        |
| `touch.buttons.raise`              | `Subir fila`                 | `Raise row`                                                                                                                                                   |
| `games["gemas-marea"].title`       | `MAREA DE GEMAS`             | `GEM TIDE`                                                                                                                                                    |
| `games["gemas-marea"].startPrompt` | `PULSA ESPACIO PARA EMPEZAR` | `PRESS SPACE TO START`                                                                                                                                        |
| `catalog["gemas-marea"].title`     | `MAREA DE GEMAS`             | `GEM TIDE`                                                                                                                                                    |
| `catalog["gemas-marea"].short`     | El de la ficha               | `The gem stack rises. Chain to hold it back.`                                                                                                                 |
| `catalog["gemas-marea"].long`      | El de la ficha               | `Gems rise from below without rest. Swap them in pairs, line up three or more and chain falls to freeze the tide. If the stack hits the ceiling, it is over.` |

### Registro

| Campo     | Valor de `gemas-marea` |
| --------- | ---------------------- |
| `create`  | `createGemasMarea`     |
| `hud`     | `{ level: 1 }`         |
| `pointer` | `true`                 |
| `extras`  | No se usa              |
| `credit`  | No tiene               |

Lista `games["gemas-marea"].controls` de la pantalla de inicio:

| Teclas ES              | Acción ES    | Teclas EN              | Acción EN |
| ---------------------- | ------------ | ---------------------- | --------- |
| `←` `↑` `↓` `→` `WASD` | Mover        | `←` `↑` `↓` `→` `WASD` | Move      |
| `Espacio` `Clic`       | Intercambiar | `Space` `Click`        | Swap      |
| `X`                    | Subir fila   | `X`                    | Raise row |
| `M`                    | Silenciar    | `M`                    | Mute      |
| `P` `Esc`              | Pausa        | `P` `Esc`              | Pause     |

| Hueco del mando | `code`        | `labelKey` | `repeat`                                |
| --------------- | ------------- | ---------- | --------------------------------------- |
| `up`            | `ArrowUp`     | `up`       | Sí                                      |
| `down`          | `ArrowDown`   | `down`     | Sí                                      |
| `left`          | `ArrowLeft`   | `left`     | Sí                                      |
| `right`         | `ArrowRight`  | `right`    | Sí                                      |
| `a`             | `Space`       | `swap`     | No                                      |
| `b`             | `KeyX`        | `raise`    | No. Actúa mientras se mantiene pulsado. |
| `c`             | No se declara |            |                                         |

### Reglas de MAREA DE GEMAS

**Mundo**

- Mundo lógico de 800 × 600, escalado y centrado, con fondo negro.
- Tablero de 6 columnas × 12 filas, con casillas de 46 × 46 px. Ocupa de `x = 262` a `538` y de `y = 1` a `553`.
- Bajo el tablero, de `y = 553` a `599`, asoma la fila siguiente, atenuada al 40 %. No se puede tocar ni alinear.
- Las filas se cuentan de 1 (abajo) a 12 (arriba).
- `dt` limitado a 50 ms.

**Estado inicial**

- Nivel 1 y 0 puntos.
- Las filas 1 a 5 están llenas, sin alineaciones. Las filas 6 a 12 están vacías.
- El cursor cubre las columnas 3 y 4 de la fila 3.
- La subida empieza a los 1.500 ms.

**Intercambio y caída**

- El cursor cubre dos casillas vecinas en horizontal. Se mueve de la columna 1 a la 5 y de la fila 1 a la 12.
- Intercambiar permuta las dos casillas en 100 ms. No hace falta que forme una alineación.
- Una de las dos puede estar vacía: la gema se desplaza y, si no tiene apoyo, cae.
- Las gemas caen a 60 ms por casilla.
- Se puede intercambiar mientras otras gemas desaparecen o caen.
- No se puede intercambiar una casilla que está desapareciendo o cayendo.

**Alineaciones y cadenas**

- Una alineación es una fila o columna de 3 o más gemas iguales y apoyadas.
- Las gemas alineadas parpadean 400 ms y desaparecen.
- Las gemas que estaban encima de un hueco así quedan marcadas como **de cadena**.
- El contador de cadena empieza en 1. Una alineación que incluye una gema de cadena le suma 1.
- Una gema pierde la marca si se apoya y no forma alineación.
- El contador vuelve a 1 cuando no quedan gemas desapareciendo, cayendo ni marcadas.
- El multiplicador de una alineación con gemas de cadena es el contador. El de cualquier otra es 1.
- El tope del multiplicador es 8.
- Desde la cadena 2 aparece `x2`, `x3`, etc., durante 700 ms.

**Subida de la pila**

- La pila sube de forma continua a la velocidad del nivel.
- Al completar 46 px, la fila asomada pasa a ser la fila 1 y se genera otra debajo.
- El cursor sube con las gemas. No pasa de la fila 12.
- La fila nueva no forma alineaciones ni en horizontal ni con las dos filas de encima.
- La subida se detiene mientras hay gemas desapareciendo o cayendo.
- **Congelación:** cuando el contador vuelve a 1 tras una cadena de 2 o más, la subida se detiene `min(4000, 1000 × (cadena - 1))` ms, con la cadena máxima alcanzada. No se acumula: vale la mayor.
- **Subida manual:** mantener `X` sube la pila a 230 px/s. Al soltarla se termina la fila en curso a esa velocidad. Anula la congelación.

**Peligro y fin de partida**

- Si una gema apoyada ocupa la fila 12, la subida se detiene y empieza una cuenta de 2.000 ms.
- El borde superior parpadea en `--red` y las columnas afectadas tiemblan.
- La cuenta se congela mientras hay gemas desapareciendo o cayendo.
- Si la fila 12 se vacía, la cuenta se anula y la subida sigue.
- Si la cuenta llega a 0, la partida termina. El modal muestra "FIN DEL JUEGO".
- No hay victoria. `onGameOver` se llama una vez, sin `ChallengeOutcome`.

**Puntuación**

| Acción                                 | Puntos              |
| -------------------------------------- | ------------------- |
| Cada gema eliminada                    | 10 × multiplicador  |
| Eliminar 4 gemas a la vez              | +20 × multiplicador |
| Eliminar 5 o más a la vez              | +50 × multiplicador |
| Cada fila completada con subida manual | 1                   |

- "A la vez" son las gemas que empiezan a parpadear en el mismo fotograma.
- No hay techo natural. La puntuación se limita a 1.000.000.

**Niveles**

- El nivel es `1 + floor(gemas eliminadas / 30)`.

| Nivel           | Subida (px/s)                    | Segundos por fila | Tipos de gema en filas nuevas |
| --------------- | -------------------------------- | ----------------- | ----------------------------- |
| 1               | 4                                | 11,5              | 5                             |
| 2               | 5                                | 9,2               | 5                             |
| 3               | 6                                | 7,7               | 5                             |
| 4               | 7,5                              | 6,1               | 5                             |
| 5               | 9                                | 5,1               | 6                             |
| 6               | 11                               | 4,2               | 6                             |
| 7               | 13                               | 3,5               | 6                             |
| 8               | 15,5                             | 3,0               | 6                             |
| 9               | 18                               | 2,6               | 6                             |
| 10 a 18         | 21, y +3 por nivel (45 en el 18) | de 2,2 a 1,0      | 6                             |
| 19 y superiores | 46 (tope)                        | 1,0               | 6                             |

- En el tope entran 6 gemas por segundo, así que la partida acaba terminando.
- El nivel no tiene límite; la velocidad sí.

**Estados**

| Estado      | Qué pasa                                     |
| ----------- | -------------------------------------------- |
| `rising`    | La pila sube.                                |
| `resolving` | Hay gemas desapareciendo o cayendo. No sube. |
| `frozen`    | Congelación por cadena. No sube.             |
| `danger`    | Cuenta de 2.000 ms. No sube.                 |
| `gameover`  | No acepta entrada.                           |

El intercambio y el cursor funcionan en los cuatro primeros estados. La pausa congela todos los temporizadores.

**Casos límite**

- Intercambiar dos casillas vacías o dos gemas iguales no hace nada visible.
- Un intercambio que forma una alineación durante la cuenta de peligro puede salvar la partida.
- `X` no hace nada durante `resolving` ni `danger`.
- Dos alineaciones en el mismo fotograma cuentan como una sola subida de cadena.
- Una gema que entra en una casilla por un intercambio no se marca de cadena.
- Pausar o perder el foco suelta `X` y cancela el arrastre.
- El `Espacio` que cierra la pantalla de inicio no intercambia: se ignora `e.repeat`.
- Pulsar FIN guarda la puntuación que muestra el HUD.
- Redimensionar la ventana en pausa repinta el tablero sin avanzar.
- `destroy()` no llama a ningún callback.
- El nombre vacío o largo y el fallo al guardar los resuelve la app, como en el JAM-01.

### Controles

**Teclado**

- Las flechas y `WASD` mueven el cursor, con la repetición del sistema.
- `Espacio` intercambia, una vez por pulsación.
- Mantener `X` sube la pila.
- `M` silencia.
- El motor lee `e.code` en `window`, solo con la partida en marcha, e ignora los campos de texto.
- Las flechas y `Espacio` no desplazan la página ni pulsan botones.

**Ratón y toque**

- Tocar una casilla pone ahí la mitad izquierda del cursor. En la columna 6, la mitad derecha.
- Tocar dentro del cursor intercambia.
- Arrastrar una gema 23 px de mundo o más en horizontal la intercambia con esa vecina.
- El arrastre vertical no hace nada.
- Con ratón no hay subida manual: se usa `X`. En táctil, el botón B.

**Mando**

- D-pad mueve, A intercambia y B sube la pila.
- Con el mando se puede jugar la partida completa.

### Gráficos y sonido

- Sin archivos nuevos: se usan los dibujos de `lib/gemas-combo/gems.ts`, a 38 × 38 px.
- Cursor: dos marcos `--cyan` de 3 px.
- Marco del tablero `--line`; línea de techo `--red` en peligro.
- Durante la congelación, el marco del tablero se vuelve `--cyan` y se vacía como una barra, sin cifras.
- El canvas no muestra puntuación, nivel, "PAUSA" ni "GAME OVER".
- Se reutilizan los sonidos `cambio`, `rompe` (con la cadena como paso) y `nivel` del JAM-01.
- Se añade `peligro` a `lib/gemas-combo/audio.ts`: cuadrada, 220 Hz, 120 ms, cada 500 ms durante la cuenta.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`. El JAM-01 tiene que estar implementado.

1. Crear `lib/gemas-marea/engine.ts` con `createGemasMarea`: tablero, cursor, intercambio y caída. `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners. Verificación: `npm run build` compila.
2. Añadir alineaciones, cadenas y puntuación, con `lib/gemas-combo/board.ts`. Si `board.ts` necesita cambios, comprobar `gemas-combo`. Verificación: `npm run build` compila.
3. Añadir subida, congelación, peligro, niveles y el sonido `peligro` en `lib/gemas-combo/audio.ts`. Verificación: `npm run build` compila.
4. Añadir la entrada en `components/games/registry.ts`, los textos ES y EN en `lib/i18n/dictionary.ts` y la clase `cover-tide` en `app/globals.css`. Verificación: `npm run lint` y `npm run build`.
5. Crear la migración `<marca de tiempo>_jam_gemas_marea.sql` y aplicarla con el MCP de Supabase. Verificación: se juega en `/games/gemas-marea/jugar` y una partida guardada aparece en `/games/gemas-marea` y en `/salon`.
6. Actualizar la lista de juegos reales de `CLAUDE.md`. Probar en escritorio y en táctil (390×844 y 360×740), y comprobar `gemas-combo`, los demás juegos reales y uno simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` o tocar la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El HUD muestra puntuación y nivel, sin vidas, líneas ni movimientos.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la subida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la puntuación del HUD.
- [ ] "JUGAR DE NUEVO" empieza en el nivel 1 con 0 puntos y 5 filas.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] `gemas-combo` y los demás juegos siguen funcionando.
- [ ] Los textos del juego y de la ficha cambian entre ES y EN.

**Juego**

- [ ] La pila sube una fila cada 11,5 s en el nivel 1.
- [ ] Se puede intercambiar sin formar alineación.
- [ ] Una gema desplazada sobre un hueco cae.
- [ ] Alinear 3 gemas suma 30, y 4 gemas suman 60.
- [ ] Una alineación causada por una caída puntúa con `x2`.
- [ ] Una cadena de 3 congela la subida 2.000 ms.
- [ ] Mantener `X` o B sube la pila, y cada fila suma 1.
- [ ] Una gema en la fila 12 activa la cuenta de 2.000 ms y el parpadeo.
- [ ] Vaciar la fila 12 a tiempo reanuda la subida.
- [ ] Agotar la cuenta abre "FIN DEL JUEGO".
- [ ] Al eliminar 30 gemas el HUD sube de nivel.
- [ ] Desde el nivel 5 las filas nuevas tienen 6 tipos.
- [ ] La partida se puede jugar solo con teclado y solo con el mando. Con ratón funciona todo salvo la subida manual.
- [ ] `M` silencia y la preferencia se conserva al recargar.
- [ ] El canvas no muestra marcador, nivel ni "GAME OVER".

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'gemas-marea'`.
- [ ] La puntuación aparece en `/games/gemas-marea` y en `/salon`.
- [ ] El ranking de `gemas-combo` no muestra puntuaciones de `gemas-marea`.
- [ ] La puntuación guardada es un entero entre 0 y 1.000.000.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- **Ficha propia** `gemas-marea`. La alternativa es un selector de modo, que exigiría una columna nueva en `scores`.
- **Sin gemas especiales**, para que la habilidad esté en las cadenas.
- **Velocidades de la tabla.** Son estimadas y sin probar.
- **Nombre** MAREA DE GEMAS.

### Decisiones

- **Sí:** pila que sube e intercambio libre. **No:** un clásico con reloj, que sería casi el mismo juego que el JAM-01.
- **Sí:** cursor de 2 casillas, que intercambia con un solo botón del mando. **No:** elegir y dirigir, demasiado lento en tiempo real.
- **Sí:** las cadenas congelan la subida. **No:** que solo den puntos.
- **Sí:** cuenta de 2.000 ms al tocar el techo. **No:** derrota instantánea.
- **Sí:** subida manual, para buscar más material de cadena. **No:** esperar sin nada que hacer.
- **Sí:** motor propio. **No:** un parámetro de modo en el motor del JAM-01, que mezclaría reglas por turnos y en tiempo real.

## Riesgos identificados

| Riesgo                                                       | Mitigación                                                                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Las reglas de cadena dan falsos positivos                    | La marca solo se pone por un hueco que deja una eliminación, y se quita al apoyarse sin alinear. |
| La subida y la caída se pisan                                | La subida se detiene mientras hay gemas desapareciendo o cayendo.                                |
| La partida se alarga demasiado                               | Ajustar solo la tabla de niveles.                                                                |
| Se parece a CAÍDA                                            | Aquí no caen piezas: la pila sube y se intercambian gemas.                                       |
| La casilla mide unos 21 px en un móvil de 390 px             | El mando cubre todo el juego. Si el toque falla, desactivar `pointer` en esta entrada.           |
| Con `cacheComponents`, el catálogo puede no mostrar la ficha | Comprobar tras la migración y reconstruir si falta.                                              |

## Qué **no** está en este spec

- Gemas especiales ni gemas basura.
- Multijugador ni rival.
- Modo puzzle.
- Skins, temas, selector de nivel ni música.
- Cambios en las reglas de COMBO GEMAS.

Cada una de estas cosas, si llega, va en su propio spec.
