# SPEC JAM-02 — GLOTÓN completa: eructo, compuertas y golosinas

> **Estado:** Borrador
> **Depende de:** JAM-01
> **Fecha:** 2026-12-28
> **Tema de la jam:** GLOTÓN: devorar en un laberinto mientras te persiguen
> **Objetivo:** Ampliar GLOTÓN con un eructo que gasta la barriga para aturdir espectros, compuertas que cambian el laberinto y tres golosinas con efectos propios.

## Por qué existe este spec

En la base, la barriga solo sirve para cobrar puntos. El eructo le da un segundo uso: defenderse a cambio de esos puntos. Las compuertas cambian las rutas de huida y las golosinas obligan a salir del camino. Todo gira en torno a comer y a que no te atrapen.

## Alcance

**Dentro:**

- Eructo con `Espacio` y con el botón `A` del mando.
- Compuertas en los dos laberintos, desde el nivel 3.
- Tres golosinas: queso, guindilla y menta.
- Tres sonidos nuevos.
- Textos nuevos del control y del botón en español e inglés.

**Fuera de alcance (para otros specs):**

- Laberintos nuevos y más de 8 niveles.
- Espectros nuevos o jefes.
- Modos de juego, desafíos y selector de nivel.
- Skins y temas.
- Estadísticas guardadas en el navegador.
- Tests automatizados.

## Modelo de datos

No cambia la base de datos ni hay migración. No cambian `lib/engine.ts`, `GameStats` ni `components/game-player.tsx`.

### Registro

| Campo   | Valor de `gloton`                                                         |
| ------- | ------------------------------------------------------------------------- |
| `touch` | `[UP, DOWN, LEFT, RIGHT, { code: "Space", labelKey: "burp", area: "a" }]` |

En `lib/i18n/dictionary.ts`:

| Clave                     | Español   | Inglés |
| ------------------------- | --------- | ------ |
| `touch.buttons.burp`      | `Eructar` | `Burp` |
| Control nuevo de `gloton` | `Eructar` | `Burp` |

| Teclas                 | Acción    |
| ---------------------- | --------- |
| `←` `↑` `↓` `→` `WASD` | Mover     |
| `Espacio`              | Eructar   |
| `M`                    | Silenciar |
| `P` `Esc`              | Pausa     |

| Hueco del mando               | Acción   |
| ----------------------------- | -------- |
| `up`, `down`, `left`, `right` | Mover    |
| `a`                           | Eructar  |
| `b`                           | Atenuado |

### Reglas de GLOTÓN completa

**Qué cambia respecto a JAM-01**

| Regla                                  | Cambio                                      |
| -------------------------------------- | ------------------------------------------- |
| `Espacio`                              | Pasa de no hacer nada en partida a eructar. |
| Barriga                                | Además de digerirse, se gasta al eructar.   |
| Laberintos                             | Desde el nivel 3 tienen compuertas.         |
| Caminos de los espectros y del PORTERO | Tratan una compuerta cerrada como pared.    |
| Línea de visión del VIGÍA              | Una compuerta cerrada la corta.             |
| Puntuación                             | Se añaden las golosinas.                    |

Movimiento, píldoras, espanto, conductas, vidas, niveles, velocidades y fin de partida no cambian.

**Eructo**

- Cuesta 10 bocados de la barriga. Con menos de 10 no pasa nada.
- Aturde a los espectros que estén a 4 casillas o menos, medidas por pasillos.
- El aturdimiento dura 2 s. Un espectro aturdido no se mueve y se puede atravesar sin daño.
- Un espectro aturdido no se devora ni suma puntos.
- Los espectros espantados no se ven afectados.
- Una píldora comida durante el aturdimiento lo anula y espanta al espectro.
- Después de eructar hay 3 s de recarga.
- Los 10 bocados se gastan aunque no haya ningún espectro cerca.
- El tramo de velocidad y el multiplicador se recalculan al instante.
- La pulsación repetida de tecla (`e.repeat`) se ignora.
- El `Espacio` que cierra la pantalla de inicio no eructa.

**Compuertas**

Cada laberinto tiene dos grupos de dos casillas. Un grupo está cerrado mientras el otro está abierto.

| Laberinto | Grupo A              | Grupo B               |
| --------- | -------------------- | --------------------- |
| 1         | `(9, 4)`, `(15, 12)` | `(14, 5)`, `(10, 11)` |
| 2         | `(9, 4)`, `(15, 12)` | `(8, 3)`, `(16, 13)`  |

| Nivel | Compuertas | Cambio cada (s) |
| ----- | ---------- | --------------- |
| 1 y 2 | No         | —               |
| 3 y 4 | Sí         | 8               |
| 5 y 6 | Sí         | 7               |
| 7 y 8 | Sí         | 6               |

- Cada nivel y cada renacimiento empiezan con el grupo A cerrado.
- Los grupos se alternan con el intervalo de la tabla. El contador espera a la primera pulsación y se detiene en pausa.
- La compuerta que va a cerrarse parpadea durante 1,5 s.
- Una casilla cuenta como ocupada desde que la criatura o un espectro empieza a entrar en ella.
- Una compuerta no se cierra sobre una casilla ocupada: espera a que quede libre.
- El bocado de una casilla cerrada se conserva.
- Con cualquiera de los dos grupos cerrado, todo el laberinto sigue conectado y sin callejones.
- Los espectros recalculan su camino en el centro de cada casilla, así que rodean la compuerta cerrada.

**Golosinas**

- Aparecen dos por nivel: al comer el bocado 70 y el bocado 140.
- Salen en una casilla abierta que no tenga bocado ni píldora, que son las ya limpiadas o las de la plaza.
- Nunca salen en una grieta ni en una compuerta.
- La casilla se elige al azar entre las que están a 8 o más casillas de la criatura por pasillos.
- Si ninguna cumple la distancia, sale en la más lejana.
- Desaparecen a los 9 s. Parpadean durante los últimos 2 s.
- El tipo sigue un ciclo fijo en toda la partida: queso, guindilla y menta. Morir no lo reinicia.

| Golosina  | Puntos | Efecto                                            |
| --------- | ------ | ------------------------------------------------- |
| Queso     | 100    | Añade 10 bocados a la barriga, sin pasar de 40.   |
| Guindilla | 200    | La criatura va un 25 % más rápida durante 5 s.    |
| Menta     | 50     | Digiere la barriga en el acto, estés donde estés. |

- La guindilla se aplica sobre la velocidad del tramo actual.
- Perder una vida o limpiar el nivel quita la golosina del laberinto y el efecto de la guindilla.

**Puntuación máxima**

- El eructo no suma puntos.
- En 8 niveles hay 16 golosinas: 6 quesos, 5 guindillas y 5 mentas.
- Puntos directos: 6 × 100 + 5 × 200 + 5 × 50 = 1.850.
- Bocados extra del queso: 6 × 10 × 20 = 1.200 puntos de digestión.
- Máximo: 129.800 + 1.850 + 1.200 = 132.850.
- Sigue muy por debajo del límite de 1.000.000.

**Comparación con el ranking anterior**

Las puntuaciones de JAM-01 no son comparables con las nuevas. Las golosinas añaden puntos y las compuertas cambian la dificultad. Las filas de `scores` se conservan.

### Controles

- `Espacio` eructa solo con la partida en marcha y sin pausa.
- El botón `A` emite el mismo `e.code` y no usa `repeat`.

### Gráficos

| Elemento          | Dibujo                                                   |
| ----------------- | -------------------------------------------------------- |
| Compuerta cerrada | Tres barrotes en `--violet`.                             |
| Compuerta abierta | Dos marcas tenues de 4 px en los extremos.               |
| Eructo            | Anillo `--green` que crece hasta 4 casillas en 300 ms.   |
| Espectro aturdido | Atenuado al 40 %, con tres estrellas `--yellow` girando. |
| Queso             | Cuña `--yellow` con dos agujeros.                        |
| Guindilla         | Vaina curva `--red` con rabo `--green`.                  |
| Menta             | Hoja `--cyan`.                                           |

- El canvas sigue sin mostrar marcador ni textos.
- El anillo de la madriguera y el tamaño de la criatura siguen indicando la barriga.

### Sonido

| Sonido      | Cuándo              | Forma      | Notas                         |
| ----------- | ------------------- | ---------- | ----------------------------- |
| `eructo`    | Al eructar          | `sawtooth` | De 110 a 55 Hz en 350 ms      |
| `compuerta` | Al cambiar de grupo | `square`   | 196 y 147 Hz, 60 ms cada una  |
| `golosina`  | Al comer una        | `triangle` | 784 y 1175 Hz, 80 ms cada una |

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`.

1. Añadir las constantes nuevas a `lib/gloton/config.ts` y las compuertas a `lib/gloton/mazes.ts`. Verificación: `npm run build` compila y, con cada grupo cerrado, no hay casillas aisladas ni con una sola salida.
2. Aplicar las compuertas en `lib/gloton/engine.ts` y `lib/gloton/specters.ts`: paso, caminos, visión, aviso y alternancia. Verificación: en el nivel 3 las compuertas alternan y nadie las atraviesa.
3. Añadir el eructo al motor, el aturdimiento a `lib/gloton/specters.ts` y el sonido a `lib/gloton/audio.ts`. Verificación: `Espacio` aturde a un espectro cercano y gasta 10 bocados.
4. Añadir el botón `A` en `components/games/registry.ts`, y `burp` y el control en `lib/i18n/dictionary.ts` en los dos idiomas. Verificación: en 390 × 844 el botón `A` eructa.
5. Añadir las golosinas al motor y sus sonidos. Verificación: aparecen en los bocados 70 y 140 y cada efecto funciona.
6. Ejecutar `npm run lint` y `npm run build`, y jugar una partida completa con teclado y con el mando.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Los criterios de JAM-01 se siguen cumpliendo, salvo el hueco `a`, que ahora eructa.
- [ ] El botón `A` se ve activo y su `aria-label` cambia con el idioma.
- [ ] La partida se completa en 390 × 844 y 360 × 740 solo con el mando.
- [ ] La consola no muestra errores ni avisos de hidratación.

**Juego**

- [ ] Con 9 bocados, `Espacio` no hace nada.
- [ ] Con 10 o más, eructar resta 10 bocados y recalcula la velocidad.
- [ ] Los espectros a 4 casillas o menos quedan quietos 2 s y se pueden atravesar.
- [ ] Un espectro a 5 casillas o más no se aturde.
- [ ] No se puede volver a eructar hasta 3 s después.
- [ ] El `Espacio` que cierra la pantalla de inicio no eructa.
- [ ] Los niveles 1 y 2 no tienen compuertas.
- [ ] En el nivel 3 los grupos se alternan cada 8 s, en el 5 cada 7 s y en el 7 cada 6 s.
- [ ] La compuerta parpadea 1,5 s antes de cerrarse.
- [ ] Una compuerta no se cierra sobre la criatura ni sobre un espectro.
- [ ] Ningún espectro atraviesa una compuerta cerrada.
- [ ] Aparece una golosina al comer 70 bocados y otra al comer 140.
- [ ] La golosina desaparece a los 9 s.
- [ ] El queso añade 10 bocados sin pasar de 40.
- [ ] La guindilla acelera durante 5 s.
- [ ] La menta digiere la barriga fuera de la madriguera.
- [ ] El canvas no muestra marcador ni textos.

**Ranking**

- [ ] Una partida guardada con la ampliación aparece en `/games/gloton` y en `/salon`.
- [ ] Las puntuaciones anteriores siguen visibles.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- El eructo aturde y no devora: es defensa pura.
- El eructo cuesta 10 bocados y tiene 3 s de recarga.
- Las compuertas empiezan en el nivel 3.
- Las puntuaciones de la base se conservan aunque no sean comparables.

### Decisiones

- **Sí:** eructo que gasta barriga. **No:** disparo gratuito, que rompe la tensión de la persecución.
- **Sí:** aturdir sin puntos. **No:** puntos por aturdir, que premiarían eructar sin parar.
- **Sí:** compuertas en posiciones fijas y alternancia regular. **No:** muros al azar, que pueden encerrar al jugador.
- **Sí:** golosinas en ciclo fijo. **No:** tipo al azar, que mete suerte en el ranking.
- **Sí:** un solo botón nuevo. **No:** usar también `b`.
- **No:** un tercer laberinto. Las compuertas ya cambian las rutas.
- **No:** borrar las puntuaciones anteriores.

## Riesgos identificados

| Riesgo                                         | Mitigación                                                             |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| Una compuerta crea un callejón o aísla bocados | Posiciones fijas y comprobación del paso 1 con cada grupo cerrado.     |
| Una compuerta cambia justo al huir             | Aviso de 1,5 s y ritmo regular.                                        |
| El eructo hace el juego fácil                  | Cuesta puntos, dura 2 s y tiene recarga.                               |
| El `Espacio` pulsa un botón con el foco        | `preventDefault` en `keydown` y `keyup` solo con la partida en marcha. |
| La golosina se confunde con un bocado          | Forma propia de al menos 18 px y parpadeo al final.                    |

## Qué **no** está en este spec

- Laberintos nuevos ni más niveles.
- Espectros nuevos ni jefes.
- Modos, desafíos ni selector de nivel.
- Skins ni temas.
- Estadísticas locales.

Cada una de estas cosas, si llega, va en su propio spec.
