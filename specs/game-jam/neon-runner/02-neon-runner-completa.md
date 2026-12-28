# SPEC JAM-02 — NEÓN RUNNER completa: variante POLARIDAD y sonido

> **Estado:** Borrador
> **Depende de:** SPEC JAM-01
> **Fecha:** 2026-12-28
> **Tema de la jam:** NEÓN RUNNER (runner lateral infinito, sorteado de las ideas pendientes de `game-planner`)
> **Objetivo:** Añadir la variante NEÓN POLAR, un runner en el que se invierte la gravedad en lugar de saltar, con ficha y ranking propios, y dar sonido a las dos variantes.

## Por qué existe este spec

JAM-01 deja un runner clásico. Esta ampliación reutiliza su carrera, sus niveles, sus orbes y su puntuación para una segunda forma de jugar: el corredor va por un pasillo con suelo y techo, y su única acción es cambiar de superficie.

El tema se refleja en la mecánica: la carrera sigue sin frenos, pero la decisión ya no es cuánto saltar, sino en qué lado estar y en qué momento cruzar. Los orbes flotan en el centro del pasillo y solo se cogen en pleno vuelo.

## Alcance

**Dentro:**

- Variante NEÓN POLAR: pasillo con suelo y techo, inversión de gravedad, pinchos, torres, huecos y núcleos flotantes, 10 niveles y orbes con cadena.
- Ficha nueva `neon-runner-polar`, con portada `cover-polar`, textos en ES y EN y ranking propio.
- Reparto del motor en una parte común y una parte por variante.
- Sonido sintetizado con Web Audio en las dos variantes, con la tecla `M`.

**Fuera de alcance (para otros specs):**

- Cambios en las reglas o la puntuación del NEÓN RUNNER clásico.
- Música de fondo, botón y control de volumen.
- Selector de variante dentro del reproductor.
- Skins y temas de pantalla.
- Power-ups, vidas, jefes, semilla diaria y estadísticas.
- Control con ratón.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos nuevos. Se inserta una fila en `games` con una migración nueva:

| Columna           | Valor                                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`              | `neon-runner-polar`                                                                                                                                 |
| `title`           | `NEÓN POLAR`                                                                                                                                        |
| `short`           | `Invierte la gravedad y corre por el techo.`                                                                                                        |
| `long`            | `El pasillo tiene dos suelos. Cambia de polaridad para esquivar pinchos, torres y huecos, y atrapa los orbes en pleno vuelo mientras todo acelera.` |
| `cat`             | `ARCADE`                                                                                                                                            |
| `cover`           | `cover-polar`                                                                                                                                       |
| `color`           | `cyan`                                                                                                                                              |
| `has_leaderboard` | `true`                                                                                                                                              |
| `sort_order`      | `10`                                                                                                                                                |

El contrato de `lib/engine.ts` no cambia. `lib/neon-runner/engine.ts` exporta `createNeonRunner` y el nuevo `createNeonPolar`, los dos de tipo `CreateGame`. Ninguno usa `GameOptions`.

`cover-polar` es una clase nueva en `app/globals.css`: fondo oscuro, una línea `--cyan` abajo, una línea `--violet` arriba, un rectángulo en cada una (el segundo boca abajo) y un punto `--yellow` en el centro.

### Qué cambia respecto a JAM-01

| Parte de JAM-01                             | En NEÓN RUNNER clásico | En NEÓN POLAR                  |
| ------------------------------------------- | ---------------------- | ------------------------------ |
| Mundo de 800 × 600 y corredor en `x = 120`  | Igual                  | Igual                          |
| `dt` y subpasos                             | Igual                  | Igual                          |
| Salto y agacharse                           | Igual                  | Sustituidos por la inversión   |
| Obstáculos y tabla de niveles               | Igual                  | Propios (abajo)                |
| Nivel cada 300 puntos de distancia          | Igual                  | Igual                          |
| Puntuación, cadena, límite y fin de partida | Igual                  | Igual, más la caída por huecos |
| Sonido                                      | Nuevo                  | Nuevo                          |

Las puntuaciones guardadas del clásico siguen siendo comparables, porque sus reglas no cambian. Las de NEÓN POLAR van en su propio ranking y no se mezclan.

### Registro

Entrada nueva `neon-runner-polar` en `components/games/registry.ts`, sin campos nuevos en `RealGame` y sin `extras`.

| Campo    | Valor de `neon-runner-polar` |
| -------- | ---------------------------- |
| `create` | `createNeonPolar`            |
| `hud`    | `{ level: 1 }`               |
| `touch`  | Tabla de abajo               |

| Hueco del mando | `code`      | `labelKey`     | ES       | EN   |
| --------------- | ----------- | -------------- | -------- | ---- |
| `a`             | `Space`     | `flip` (nuevo) | Invertir | Flip |
| `up`            | `ArrowUp`   | `up`           | Arriba   | Up   |
| `down`          | `ArrowDown` | `down`         | Abajo    | Down |

Textos en `lib/i18n/dictionary.ts`, en ES y EN:

| Clave                                    | ES                           | EN                                                                                                                                    |
| ---------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `games["neon-runner-polar"].title`       | `NEÓN POLAR`                 | `NEON POLAR`                                                                                                                          |
| `games["neon-runner-polar"].startPrompt` | `PULSA ESPACIO PARA EMPEZAR` | `PRESS SPACE TO START`                                                                                                                |
| `catalog["neon-runner-polar"].title`     | `NEÓN POLAR`                 | `NEON POLAR`                                                                                                                          |
| `catalog["neon-runner-polar"].short`     | El de la ficha               | `Flip gravity and run on the ceiling.`                                                                                                |
| `catalog["neon-runner-polar"].long`      | El de la ficha               | `The corridor has two floors. Flip your polarity to dodge spikes, towers and gaps, and grab orbs mid-flight as everything speeds up.` |

| Teclas    | Acción (ES)       | Acción (EN)       |
| --------- | ----------------- | ----------------- |
| `Espacio` | Invertir gravedad | Flip gravity      |
| `↑` `W`   | Ir al techo       | Go to the ceiling |
| `↓` `S`   | Ir al suelo       | Go to the floor   |
| `M`       | Silenciar         | Mute              |
| `P` `Esc` | Pausa             | Pause             |

La lista de controles de `neon-runner` gana la fila `M` "Silenciar".

### Reglas de NEÓN POLAR

**Mundo**

- El suelo es la línea `y = 480` y el techo es la línea `y = 120`.
- El corredor mide 32 × 48. Su zona de choque es de 24 × 44, recortada 4 px por los lados y por el lado de la cabeza.
- En el suelo su zona de choque ocupa `y` 436–480. En el techo ocupa `y` 120–164.

**Estado inicial**

- El corredor está en el suelo y corre desde el primer fotograma.
- No hay obstáculos ni orbes. El primer obstáculo aparece a los 1.500 ms.
- Puntuación 0, nivel 1, cadena 0.

**Inversión de gravedad**

- Solo se puede invertir con los pies en una superficie. En pleno vuelo no se puede volver.
- `Espacio` cambia a la superficie contraria. `↑` lleva al techo y `↓` al suelo. Pedir la superficie en la que ya se está no hace nada.
- El cruce es a velocidad constante de 900 px/s. Recorre 312 px en unos 347 ms.
- El dibujo del corredor se voltea al empezar el cruce.
- Una pulsación hecha hasta 100 ms antes de tocar la superficie se aplica al tocarla.
- Una pulsación con `e.repeat` se ignora. El `Espacio` que cierra la pantalla de inicio no invierte.
- Al pausar o reanudar se olvida la pulsación pendiente.

**Obstáculos**

| Obstáculo | Tamaño (px)                       | Dónde                           | Color                     |
| --------- | --------------------------------- | ------------------------------- | ------------------------- |
| Pincho    | 24 × 32                           | Sobre el suelo o el techo       | `--magenta`               |
| Torre     | 32 × 120                          | Sobre el suelo o el techo       | `--orange`                |
| Hueco     | 96 a 160 de ancho, entero al azar | Falta de suelo o de techo       | Negro, con bordes `--red` |
| Núcleo    | 40 × 40                           | Centro del pasillo, `y` 280–320 | `--red`                   |

- Cada tramo tiene un solo obstáculo.
- Pinchos, torres y huecos caen en el suelo o en el techo con un 50 % cada uno.
- Nunca hay más de 2 obstáculos de superficie seguidos en el mismo lado. El tercero va al lado contrario. Los núcleos no cuentan ni reinician esta cuenta.
- La distancia entre obstáculos es `velocidad × T`, igual que en JAM-01, con los `T` de esta tabla.
- El corredor cae por un hueco si está en esa superficie y el centro de su dibujo (`x = 136`) queda dentro del ancho del hueco. Cuenta también al llegar volando.

**Niveles**

| Nivel | Velocidad (px/s) | `Tmin` (s) | `Tmax` (s) | Pincho | Hueco | Torre | Núcleo |
| ----- | ---------------- | ---------- | ---------- | ------ | ----- | ----- | ------ |
| 1     | 340              | 0,90       | 1,40       | 100 %  | 0 %   | 0 %   | 0 %    |
| 2     | 376              | 0,87       | 1,37       | 60 %   | 40 %  | 0 %   | 0 %    |
| 3     | 412              | 0,84       | 1,34       | 40 %   | 30 %  | 30 %  | 0 %    |
| 4     | 448              | 0,81       | 1,31       | 30 %   | 25 %  | 25 %  | 20 %   |
| 5     | 484              | 0,78       | 1,28       | 30 %   | 25 %  | 25 %  | 20 %   |
| 6     | 520              | 0,75       | 1,25       | 30 %   | 25 %  | 25 %  | 20 %   |
| 7     | 556              | 0,72       | 1,22       | 30 %   | 25 %  | 25 %  | 20 %   |
| 8     | 592              | 0,69       | 1,19       | 30 %   | 25 %  | 25 %  | 20 %   |
| 9     | 628              | 0,66       | 1,16       | 30 %   | 25 %  | 25 %  | 20 %   |
| 10    | 664              | 0,63       | 1,13       | 30 %   | 25 %  | 25 %  | 20 %   |

- A partir del nivel 10 el HUD sigue subiendo, pero los valores son los del 10.
- El nivel 10 llega a los 116 s de carrera, aproximadamente.
- En el nivel 10 un obstáculo tarda unos 976 ms en ir del borde derecho al corredor. `Tmin` (630 ms) deja unos 250 ms de margen sobre un cruce completo.

**Orbes y cadena**

- Al crear cada tramo hay un 35 % de probabilidad de poner un orbe en su punto medio, con el centro en `y = 300`.
- Solo se recoge en pleno vuelo.
- La cadena y sus puntos son los de JAM-01: `50 × min(cadena, 5)`, y vuelve a 0 si un orbe se escapa.

**Puntuación**

| Acción          | Puntos                  |
| --------------- | ----------------------- |
| Recorrer 20 px  | 1                       |
| Recoger un orbe | 50, 100, 150, 200 o 250 |

- La puntuación se limita a 1.000.000.
- En el nivel 10 se ganan unos 33 puntos por segundo de distancia y unos 90 de orbes si no se falla ninguno. Llegar al límite costaría más de 2 horas sin fallar.

**Fin de partida**

- **Derrota:** chocar con un pincho, una torre o un núcleo, o caer por un hueco. El juego se congela 600 ms y después llama a `onGameOver`. El modal muestra "FIN DEL JUEGO".
- **Victoria:** llegar a 1.000.000, con `{ won: true, text: "" }`. El modal muestra "¡VICTORIA!".
- `onGameOver` se llama una vez por partida.

### Controles

- El motor lee `e.code` en `window`, con `keydown`.
- Captura teclas solo con la partida en marcha e ignora los campos de texto.
- `Espacio` y las flechas no desplazan la página ni pulsan botones durante la partida.
- En pausa, `M` no hace nada.

### Gráficos

- No hay assets. Todo se dibuja en canvas con las variables de `app/globals.css`.
- El fondo de edificios es el de JAM-01.
- Suelo `--cyan` y techo `--violet`, con las marcas que se desplazan.
- El corredor es `--cyan` en el suelo y `--violet` en el techo.
- Núcleo: círculo `--red` con un anillo que gira una vuelta cada segundo.
- El canvas no muestra puntuación, nivel, "PAUSA" ni "GAME OVER".

### Sonido

Los sonidos se sintetizan con osciladores de Web Audio en `lib/neon-runner/audio.ts` (nuevo).

| Evento           | Onda       | Frecuencia (Hz)                    | Duración |
| ---------------- | ---------- | ---------------------------------- | -------- |
| Saltar (clásico) | `square`   | 440 → 660                          | 80 ms    |
| Invertir (POLAR) | `triangle` | 300 → 600                          | 100 ms   |
| Recoger orbe     | `sine`     | `880 + 110 × (min(cadena, 5) - 1)` | 60 ms    |
| Subir de nivel   | `square`   | 523 y después 784                  | 160 ms   |
| Chocar o caer    | `sawtooth` | 200 → 50                           | 300 ms   |

- El silencio y el volumen son los de la preferencia `av-sound`, leída con `getSound` y `toggleMute` de `lib/caida/audio.ts`.
- Si el navegador bloquea el audio, el juego sigue sin sonido.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz y la portada, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual.

1. Repartir el motor de JAM-01: `lib/neon-runner/core.ts` (bucle, puntuación, cadena, niveles, teclado y ciclo de vida), `lib/neon-runner/classic.ts` (reglas del clásico) y `lib/neon-runner/engine.ts` (exporta `createNeonRunner`). Verificación: el clásico cumple los criterios de juego de JAM-01.
2. Crear `lib/neon-runner/audio.ts`, conectar los sonidos al clásico y añadir la tecla `M` a sus controles en `lib/i18n/dictionary.ts`. Verificación: el clásico suena y `M` lo silencia.
3. Crear `lib/neon-runner/polar.ts` y exportar `createNeonPolar` desde `engine.ts`, según las reglas de este spec. Verificación: `npm run build` compila.
4. Añadir en `lib/i18n/dictionary.ts`, en ES y EN, los textos de `games["neon-runner-polar"]`, `catalog["neon-runner-polar"]` y `touch.buttons.flip`. Añadir la entrada en `components/games/registry.ts`. Verificación: `npm run build` compila.
5. Crear la clase `cover-polar` en `app/globals.css`. Crear en `supabase/migrations/` la migración `<marca de tiempo>_jam_ficha_neon_polar.sql`, que inserta la fila con `has_leaderboard = true`, y aplicarla con el MCP de Supabase. Verificación: la ficha aparece en `/games` y se juega en `/games/neon-runner-polar/jugar`.
6. Ejecutar `npm run lint` y `npm run build`. Probar en el navegador las dos variantes, el mando a 390×844 y 360×740, los demás juegos reales y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida de NEÓN POLAR no empieza hasta superar la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD muestra puntuación y nivel, sin vidas.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en el suelo, en el nivel 1, con 0 puntos y sin obstáculos.
- [ ] En 390×844 y 360×740 NEÓN POLAR se completa solo con el mando, con canvas y mando visibles a la vez.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada, sonidos ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Los demás juegos, reales y simulados, siguen funcionando.
- [ ] El NEÓN RUNNER clásico conserva todas las reglas de JAM-01.

**Juego**

- [ ] La ficha `neon-runner-polar` aparece en `/games` con su portada, en ES y en EN.
- [ ] `Espacio` cambia de superficie, `↑` y `W` llevan al techo y `↓` y `S` al suelo.
- [ ] En pleno vuelo no se puede cambiar de dirección.
- [ ] Una pulsación justo antes de tocar la superficie se aplica al tocarla.
- [ ] El `Espacio` que cierra la pantalla de inicio no invierte la gravedad.
- [ ] En el nivel 1 solo hay pinchos, y los núcleos aparecen a partir del nivel 4.
- [ ] Nunca salen 3 obstáculos de superficie seguidos en el mismo lado.
- [ ] Estar en una superficie sobre un hueco termina la partida.
- [ ] Cruzar por encima de un hueco del otro lado no afecta.
- [ ] Chocar con un núcleo en pleno vuelo termina la partida, y en una superficie se pasa sin tocarlo.
- [ ] Los orbes solo se recogen en vuelo y suman 50, 100, 150, 200 y 250, y después 250 cada vez.
- [ ] La velocidad no aumenta a partir del nivel 10.
- [ ] La puntuación nunca supera 1.000.000, y al llegar el modal muestra "¡VICTORIA!".
- [ ] En las dos variantes suenan la acción, los orbes, la subida de nivel y el choque.
- [ ] `M` silencia las dos variantes y la preferencia se conserva al recargar.
- [ ] El canvas no muestra marcador, nivel ni "GAME OVER".

**Ranking**

- [ ] Guardar una partida de NEÓN POLAR crea una fila en `scores` con `game_id = 'neon-runner-polar'`.
- [ ] Su puntuación aparece en `/games/neon-runner-polar` y en `/salon`, y no en el ranking de `neon-runner`.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- NEÓN POLAR es una segunda ficha con su propio ranking. La alternativa es un selector de modo en `neon-runner`, que exige cambiar `components/game-player.tsx`.
- El título es `NEÓN POLAR`.
- En pleno vuelo no se puede volver atrás.
- El sonido entra en las dos variantes, sin música.

**Sí**

- **Segunda ficha**, porque cada variante necesita su ranking y el catálogo ya lo resuelve sin interfaz nueva.
- **Motor común con dos juegos de reglas**, para no duplicar el bucle ni la puntuación.
- **Cruce a velocidad constante**, para que el jugador pueda calcular el momento.
- **Máximo 2 obstáculos seguidos por lado**, para que no se pueda ganar quedándose quieto.
- **Orbes en el centro**, para que puntuar obligue a cruzar cuando no hace falta.
- **Sonido sintetizado**, porque no hay archivos de audio propios.

**No**

- **Cambiar las reglas del clásico**, que dejaría las puntuaciones anteriores sin comparación posible.
- **Mezclar las dos variantes en un ranking**, porque su puntuación por segundo es distinta.
- **Varios obstáculos en el mismo tramo**, que puede crear situaciones sin salida.

## Riesgos identificados

| Riesgo                                                       | Mitigación                                                                           |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Repartir el motor rompe el clásico                           | Se hace en un paso propio y se verifica con los criterios de JAM-01.                 |
| El azar crea una secuencia imposible                         | Un obstáculo por tramo y `Tmin` mayor que el cruce; probar 5 minutos en el nivel 10. |
| La muerte por hueco parece injusta en el borde               | Se decide por el centro del dibujo, así que medio corredor puede asomar sin caer.    |
| El navegador bloquea el audio                                | Crear el contexto tras la primera pulsación y seguir sin sonido si falla.            |
| Dos fichas casi iguales confunden en el catálogo             | Portada, color y texto corto distintos.                                              |
| Con `cacheComponents`, el catálogo puede no mostrar la ficha | Comprobar `/games` tras aplicar la migración y reconstruir si falta.                 |

## Qué **no** está en este spec

- Cambios de reglas en el clásico.
- Música ni control de volumen.
- Selector de modo en el reproductor.
- Skins ni temas de pantalla.
- Power-ups, vidas, jefes, semilla diaria ni estadísticas.
- Control con ratón.

Cada una de estas cosas, si llega, va en su propio spec.
