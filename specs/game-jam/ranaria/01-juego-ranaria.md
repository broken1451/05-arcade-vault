# SPEC JAM-01 — Juego RANARIA en el reproductor

> **Estado:** Borrador
> **Depende de:** SPEC 06, SPEC 07, SPEC 11
> **Fecha:** 2026-12-23
> **Tema de la jam:** RANARIA (id `ranaria`): "Cruza carriles de coches y troncos a contrarreloj; mecánica nueva de esquivar".
> **Objetivo:** Convertir la ficha simulada `ranaria` en un juego real y original de cruzar carretera y río contra el reloj, que premia esquivar en el último instante, con HUD de la app y ranking en Supabase.

## Por qué existe este spec

`ranaria` sigue simulada: muestra una arena decorativa, una puntuación falsa y no tiene ranking. No hay código ni assets que portar, así que el motor se escribe desde cero con las reglas de este spec. La ficha ya describe este juego (coches, troncos, nenúfares y reloj), por lo que se reutiliza sin cambiar su `id`.

El tema se refleja en el **roce**, la mecánica de esquivar de este juego. Salir de un carril justo antes de que llegue un vehículo acumula un **bote**. El bote se cobra al llegar a un nenúfar y se pierde al morir. Esquivar con margen es seguro y puntúa poco. Esquivar tarde es arriesgado y puntúa mucho.

Nombre, arte, niveles y sonido son propios. No se copia ningún personaje, sprite, trazado ni música de juegos comerciales.

## Alcance

**Dentro:**

- Motor de RANARIA en TypeScript y canvas, escrito desde cero: saltos por casillas, 5 carriles de vehículos, 5 carriles de troncos y 5 nenúfares.
- Reloj por rana, 3 vidas, 8 niveles, derrota y victoria.
- Mecánica de roce y bote.
- Gráficos dibujados en canvas con las variables de color de `app/globals.css`, sin archivos de imagen.
- Control con flechas y `WASD`, con cola de 1 salto.
- HUD de la app con puntuación, vidas y nivel.
- Pantalla de inicio, pausa, fin de partida y guardado, a cargo de la app.
- Textos del juego en `es` y `en` en `lib/i18n/dictionary.ts`.
- Cambio del título en inglés del catálogo, hoy `FROGGER`, por `RANARIA`.
- Ranking de `ranaria` activado en Supabase.

**Fuera de alcance (para otros specs):**

- Salto largo, sirenas, troncos que se hunden, luciérnagas, vidas extra y niveles 9 a 12. Van en JAM-02.
- Sonido y tecla `M`. Van en JAM-02.
- Ratón.
- Controles táctiles nuevos, salvo la cruceta si el SPEC 13 ya está implementado.
- Temas de pantalla, skins y selector de nivel.
- Cambios en el `id`, la portada, el color, la categoría o los textos en español de la ficha.
- Cambios en `lib/engine.ts` y en `components/game-player.tsx`.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos de base de datos nuevos. Solo cambia una fila, con una migración nueva:

| Tabla   | Fila             | Columna           | Antes   | Después |
| ------- | ---------------- | ----------------- | ------- | ------- |
| `games` | `id = 'ranaria'` | `has_leaderboard` | `false` | `true`  |

La ficha se queda como está: `title` `RANARIA`, `cat` `ARCADE`, `cover` `cover-rana`, `color` `green` y `sort_order` 7.

El contrato de `lib/engine.ts` no cambia. El motor exporta `createRanaria`, de tipo `CreateGame`, y no usa `GameOptions`. `GameStats` ya tiene `lives` y `level`.

### Registro

Entrada nueva en `components/games/registry.ts`. No se usa `extras`.

| Campo    | Valor de `ranaria`       |
| -------- | ------------------------ |
| `create` | `createRanaria`          |
| `hud`    | `{ lives: 3, level: 1 }` |

Los textos van en `games.ranaria` de `lib/i18n/dictionary.ts`. El juego no tiene `credit`.

| Campo         | `es`                         | `en`                   |
| ------------- | ---------------------------- | ---------------------- |
| `title`       | `RANARIA`                    | `RANARIA`              |
| `startPrompt` | `PULSA ESPACIO PARA EMPEZAR` | `PRESS SPACE TO START` |

| Teclas                 | Acción (`es`) | Acción (`en`) |
| ---------------------- | ------------- | ------------- |
| `←` `↑` `↓` `→` `WASD` | Saltar        | Hop           |
| `P` `Esc`              | Pausa         | Pause         |

En `catalog.ranaria` del bloque `en`, `title` pasa de `FROGGER` a `RANARIA`. `short` y `long` no cambian en ningún idioma.

### Reglas de RANARIA

**Mundo**

- Mundo lógico de 800 × 560, escalado y centrado, con fondo negro.
- Rejilla de 20 columnas por 14 filas, con casillas de 40 × 40 px.
- La fila 0 está arriba.

| Filas | Zona                              | `y` (px) |
| ----- | --------------------------------- | -------- |
| 0     | Orilla superior con los nenúfares | 0–40     |
| 1–5   | Río                               | 40–240   |
| 6     | Mediana segura                    | 240–280  |
| 7–11  | Carretera                         | 280–480  |
| 12    | Orilla de salida, segura          | 480–520  |
| 13    | Barra de tiempo                   | 520–560  |

- `dt` limitado a 50 ms.
- La simulación avanza en pasos fijos de 1/120 s, para que nada se atraviese.

**Carriles**

Cada carril es un bucle de 1.200 px. Los objetos están separados por un periodo fijo. El borde izquierdo de cada objeto recorre de `x = -200` a `x = 1000`, así que entra y sale fuera de la vista. El desfase es la posición inicial del primer objeto dentro del bucle: su borde izquierdo empieza en `x = desfase - 200`.

Carretera:

| Fila | Vehículo   | Sentido | Velocidad base (px/s) | Largo (px) | Periodo (px) | Desfase (px) | Color       |
| ---- | ---------- | ------- | --------------------- | ---------- | ------------ | ------------ | ----------- |
| 11   | Utilitario | →       | 60                    | 40         | 300          | 0            | `--yellow`  |
| 10   | Moto       | ←       | 90                    | 40         | 300          | 150          | `--cyan`    |
| 9    | Camión     | →       | 70                    | 80         | 400          | 80           | `--violet`  |
| 8    | Bólido     | ←       | 120                   | 40         | 600          | 300          | `--red`     |
| 7    | Furgoneta  | →       | 80                    | 60         | 300          | 40           | `--magenta` |

Río:

| Fila | Sentido | Velocidad base (px/s) | Largo base (px) | Periodo (px) | Desfase (px) |
| ---- | ------- | --------------------- | --------------- | ------------ | ------------ |
| 5    | ←       | 50                    | 160             | 300          | 0            |
| 4    | →       | 70                    | 120             | 300          | 90           |
| 3    | ←       | 60                    | 200             | 400          | 200          |
| 2    | →       | 90                    | 120             | 240          | 60           |
| 1    | ←       | 55                    | 160             | 300          | 150          |

**Nenúfares**

- Hay 5, en la fila 0, con centro en `x` = 80, 240, 400, 560 y 720.
- Cada uno está libre u ocupado.

**Estado inicial**

- Nivel 1, 3 vidas, 0 puntos, bote 0 y los 5 nenúfares libres.
- La rana aparece en la fila 12, con el centro en `x = 420`.
- Los carriles se mueven desde el primer fotograma.
- El reloj de la rana corre desde que aparece.
- El `Espacio` que cierra la pantalla de inicio no mueve la rana.

**Movimiento**

- Cada pulsación da un salto de 40 px en una de las 4 direcciones.
- El salto dura 120 ms y se interpola en línea recta.
- Se guarda como máximo 1 salto pendiente. Una pulsación nueva sustituye al pendiente.
- Mantener una tecla no repite el salto (`e.repeat` se ignora).
- No se puede saltar por debajo de la fila 12.
- En las filas 6 a 12, un salto lateral que dejaría el centro fuera de `x` 20–780 se ignora.
- En el río, un salto lateral está permitido mientras el centro quede entre `x` 0 y 800.
- Un salto lateral desde un tronco conserva el arrastre del tronco. Un salto vertical mantiene la `x` de partida.

**Carretera**

- La caja de la rana mide 24 × 24 px y sigue su posición interpolada.
- La caja de un vehículo mide su largo por 32 px de alto, centrada en su carril.
- Si las dos cajas se solapan, la rana muere. Vale en reposo y durante el salto.

**Río**

- Al aterrizar en las filas 1 a 5, el centro de la rana debe estar sobre un tronco, con 6 px de tolerancia en cada extremo.
- Si no lo está, la rana se ahoga.
- En reposo sobre un tronco, la rana se mueve a la velocidad del tronco.
- Si el centro de la rana sale de `x` 0–800, muere.
- Durante el salto no se comprueba el agua.

**Llegada**

- Al saltar de la fila 1 a la 0, la rana llega si su centro está a 24 px o menos del centro de un nenúfar libre.
- El nenúfar queda ocupado.
- Si cae en la orilla o en un nenúfar ocupado, muere.
- La rana siguiente aparece 600 ms después en la salida.
- Durante esos 600 ms el reloj se detiene y las teclas de salto se ignoran.
- La rana nueva empieza con el reloj lleno, el bote a 0 y sin roces contados.

**Roce y bote**

- Hay roce al iniciar un salto vertical desde un carril de la carretera si un vehículo de ese carril se acerca y le faltan 250 ms o menos para tocar la caja de la rana.
- El tiempo que falta es la distancia horizontal entre las dos cajas dividida por la velocidad del vehículo.
- El roce se confirma al aterrizar con vida.
- Cuenta como máximo un roce por carril y por rana, así que hay 5 por rana como máximo.
- El roce número `k` de la rana suma `25 × k × nivel` al bote.
- El bote se suma a la puntuación al llegar a un nenúfar.
- El bote se pierde al morir.
- Al confirmarse un roce, la rana destella en `--yellow` durante 200 ms y sobre ella flota el valor del bote durante 800 ms.

**Reloj y muerte**

- Cada rana tiene el tiempo de su nivel.
- Si el reloj llega a 0 antes de llegar, la rana muere.
- Morir cuesta 1 vida, muestra una animación de 800 ms y vacía el bote.
- Durante la animación los carriles siguen moviéndose, el reloj se detiene y las teclas de salto se ignoran.
- Después aparece una rana nueva en la salida con el reloj lleno y sin roces contados. Los nenúfares ocupados se conservan.

**Niveles**

El nivel multiplica todas las velocidades base y acorta los troncos.

| Nivel | Factor de velocidad | Recorte de tronco (px) | Reloj por rana (s) |
| ----- | ------------------- | ---------------------- | ------------------ |
| 1     | ×1,00               | 0                      | 30                 |
| 2     | ×1,10               | 0                      | 28                 |
| 3     | ×1,20               | 20                     | 27                 |
| 4     | ×1,30               | 20                     | 26                 |
| 5     | ×1,40               | 20                     | 24                 |
| 6     | ×1,50               | 40                     | 23                 |
| 7     | ×1,60               | 40                     | 22                 |
| 8     | ×1,70               | 40                     | 20                 |

- Al ocupar los 5 nenúfares termina el nivel.
- Los niveles 1 a 7 dan paso al siguiente tras 1.500 ms en los que los nenúfares parpadean. En ese tiempo no hay reloj ni saltos.
- El nivel nuevo empieza con los nenúfares libres y los carriles en sus desfases.
- El nivel 8 es el último. No hay nivel 9.
- El vehículo más rápido va a 204 px/s en el nivel 8. Tarda casi 2 s en ir del borde al centro.
- El tronco más corto mide 80 px en el nivel 8.

**Puntuación**

| Acción                                    | Puntos                       |
| ----------------------------------------- | ---------------------------- |
| Alcanzar una fila nueva (filas 11 a 1)    | 10 × nivel                   |
| Llegar a un nenúfar                       | 200 × nivel + bote           |
| Cada segundo entero que sobra en el reloj | 10 × nivel                   |
| Completar el nivel                        | 1.000 × nivel                |
| Ganar la partida                          | 2.000 por cada vida restante |

- La marca de fila más alta solo se reinicia al llegar a un nenúfar. Morir no la reinicia, así que no se puede puntuar dos veces la misma fila.
- El nivel que multiplica es el nivel en curso.
- La puntuación es entera y se limita a 1.000.000.

**Puntuación máxima**

Por cada rana que llega en el nivel `n` hay como mucho: 110 `n` por filas, 200 `n` por el nenúfar, 375 `n` de bote (25 × (1+2+3+4+5)) y 10 `n` por segundo sobrante. Cruzar exige 12 saltos de 120 ms, así que sobran como mucho el reloj menos 2 segundos. Un nivel suma `(5 × (685 + 10 × segundos) + 1.000) × n`.

| Nivel | Segundos sobrantes máx. | Puntos del nivel |
| ----- | ----------------------- | ---------------- |
| 1     | 28                      | 5.825            |
| 2     | 26                      | 11.450           |
| 3     | 25                      | 17.025           |
| 4     | 24                      | 22.500           |
| 5     | 22                      | 27.625           |
| 6     | 21                      | 32.850           |
| 7     | 20                      | 37.975           |
| 8     | 18                      | 42.600           |

Los niveles suman 197.850. Con 3 vidas al ganar se suman 6.000. El máximo teórico es **203.850**, por debajo de 1.000.000.

**Fin de partida**

- **Derrota:** al perder la tercera vida, tras la animación de muerte. El modal muestra "FIN DEL JUEGO".
- **Victoria:** al ocupar el quinto nenúfar del nivel 8. Se suman el bonus de nivel y el bonus por vidas, y el modal muestra "¡VICTORIA!".
- El motor solo pasa un `ChallengeOutcome` (`{ won: true, text: "" }`) a `onGameOver` en la victoria.
- `onGameOver` se llama una vez por partida.

### Controles

- `←` `↑` `↓` `→` y `A` `W` `S` `D` equivalen entre sí.
- Las flechas y `Espacio` no desplazan la página ni pulsan botones durante la partida.
- El motor captura teclas solo con la partida en marcha, ignora los campos de texto y las pulsaciones con `Ctrl`, `Cmd` o `Alt`.
- Al pausar o reanudar se vacía el salto pendiente.
- En pausa no avanzan los carriles, el reloj ni las animaciones.
- Si `RealGame` ya tiene el campo `touch` (SPEC 13), la entrada usa `layout: "dpad"` con `ArrowUp`, `ArrowDown`, `ArrowLeft` y `ArrowRight`, igual que SERPENTINA.

### Gráficos

Todo se dibuja en canvas. No hay archivos en `public/games/`. Los colores se leen de `app/globals.css` con `getComputedStyle`.

| Elemento        | Dibujo                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------- |
| Rana            | Rombo redondeado `--green` de 28 px con dos ojos `--ink` orientados según el último salto.     |
| Vehículos       | Rectángulos redondeados del color de su carril, con dos faros `--ink` en el lado de avance.    |
| Troncos         | Cápsulas `--orange` al 70 % de opacidad con dos vetas.                                         |
| Río             | Fondo `--blue` al 25 % de opacidad.                                                            |
| Carretera       | Fondo negro con líneas discontinuas `--ink-faint`.                                             |
| Orillas         | Franjas `--violet` al 25 % de opacidad.                                                        |
| Nenúfares       | Círculos `--green` de 36 px con un corte en cuña. Ocupado: con una rana dibujada dentro.       |
| Barra de tiempo | Barra de 760 × 12 px, centrada en la fila 13. Es `--green` y pasa a `--red` por debajo de 5 s. |
| Muerte          | Anillo que se expande, `--red` en la carretera o por tiempo y `--cyan` en el agua.             |

El canvas no muestra puntuación, vidas, nivel, "PAUSA" ni "GAME OVER". La barra de tiempo y el bote flotante son elementos de juego y se quedan en el canvas. El canvas no tiene textos que traducir.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual del reproductor.

1. Crear `lib/ranaria/levels.ts` con las tablas de carriles, nenúfares y niveles. Verificación: `npm run build` compila.
2. Crear `lib/ranaria/engine.ts` con `createRanaria`: carriles, saltos, colisiones, río, llegada, reloj, vidas y niveles. Sin variables globales ni acceso a `window` al importar. `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners. Verificación: `npm run build` compila.
3. Añadir en el motor el roce, el bote, la puntuación y los bonus. Verificación: `npm run build` compila.
4. Añadir `games.ranaria` en `es` y `en` de `lib/i18n/dictionary.ts` y cambiar `catalog.ranaria.title` de `en` a `RANARIA`. Verificación: `npm run build` compila y la ficha en inglés muestra `RANARIA`.
5. Añadir la entrada `ranaria` en `components/games/registry.ts`, con `touch` si el campo existe. Verificación: se juega una partida completa en `/games/ranaria/jugar` y el HUD muestra puntuación, vidas y nivel.
6. Crear en `supabase/migrations/` la migración `<marca de tiempo>_spec_jam_01_ranking_ranaria.sql`, que pone `has_leaderboard = true` en `ranaria`, y aplicarla con el MCP de Supabase. Verificación: una partida guardada aparece en `/games/ranaria` y en `/salon`.
7. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/ranaria/jugar`, los demás juegos reales y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` en la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida y el reloj, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en el nivel 1 con 0 puntos, 3 vidas, bote 0 y nenúfares libres.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Los demás juegos, reales y simulados, siguen funcionando.

**Juego**

- [ ] La pantalla de inicio muestra los controles en el idioma elegido y ningún crédito.
- [ ] El título es `RANARIA` en español y en inglés, y la palabra `FROGGER` ya no aparece en la app.
- [ ] Las flechas y `WASD` mueven la rana una casilla por pulsación, y mantenerlas no repite.
- [ ] Un salto pulsado durante otro salto se ejecuta al terminar.
- [ ] La rana no puede salir por los lados en tierra firme ni bajar de la salida.
- [ ] Tocar un vehículo quita una vida.
- [ ] Aterrizar en el agua quita una vida.
- [ ] La rana se mueve con el tronco y muere si sale por un lado.
- [ ] Llegar a un nenúfar libre lo ocupa y saca una rana nueva 600 ms después.
- [ ] Saltar a la orilla o a un nenúfar ocupado quita una vida.
- [ ] La barra de tiempo se vacía, se pone roja por debajo de 5 s y al llegar a 0 quita una vida.
- [ ] Salir de un carril con un vehículo a 250 ms o menos muestra el destello y el bote.
- [ ] Salir de un carril con más margen no suma bote.
- [ ] Un segundo roce en el mismo carril con la misma rana no suma.
- [ ] Morir vacía el bote, y llegar a un nenúfar lo suma a la puntuación.
- [ ] Repetir una fila ya alcanzada no suma puntos, tampoco después de morir.
- [ ] Llegar a un nenúfar suma 200 por el nivel y 10 por el nivel y por cada segundo sobrante.
- [ ] Ocupar los 5 nenúfares suma 1.000 por el nivel, sube el HUD de nivel y acelera los carriles.
- [ ] Perder la tercera vida abre el modal con "FIN DEL JUEGO".
- [ ] Completar el nivel 8 suma 2.000 por vida restante y abre el modal con "¡VICTORIA!".
- [ ] El canvas no muestra puntuación, vidas, nivel ni "GAME OVER".

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'ranaria'`.
- [ ] La puntuación aparece en `/games/ranaria` y en `/salon`.
- [ ] En `games`, la migración cambia solo la fila `ranaria`.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- La mecánica nueva de esquivar es el roce con bote que se pierde al morir. JAM-02 le añade el salto largo.
- El título en inglés es `RANARIA`. El actual, `FROGGER`, es una marca comercial.
- La partida termina en el nivel 8 con victoria. No hay modo sin fin.
- Son 3 vidas y el reloj va de 30 s a 20 s por rana.
- El movimiento es por saltos de casilla, no libre.
- El juego base no tiene sonido.

### Decisiones

- **Sí:** usar la ficha `ranaria`, cuyos textos ya describen este juego. **No:** crear otra.
- **Sí:** roce medido en tiempo (250 ms). **No:** medido en píxeles, que sería más difícil en los carriles rápidos.
- **Sí:** bote que solo se cobra al llegar. **No:** puntos inmediatos por roce, que premiarían arriesgar sin cruzar.
- **Sí:** un roce por carril y rana. **No:** roces ilimitados, que permitirían quedarse puntuando en la carretera.
- **Sí:** la marca de fila sobrevive a la muerte. **No:** reiniciarla, que premiaría morir a propósito.
- **Sí:** barra de tiempo en el canvas. **No:** un campo de tiempo en `GameStats`, que obliga a tocar `lib/engine.ts` y el reproductor.
- **Sí:** gráficos dibujados en canvas. **No:** sprites, porque el proyecto no tiene ninguno propio para este juego.
- **Sí:** carriles fijos y cíclicos. **No:** tráfico aleatorio, que hace injusta la comparación en el ranking.
- **Sí:** sin `extras`. **No:** su interfaz, que es específica de CAÍDA.
- **Sí:** skins para un spec posterior. **No:** incluirlas en el juego base.

## Riesgos identificados

| Riesgo                                                         | Mitigación                                                                                                           |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| La rana muere sin que el jugador entienda por qué              | Caja de la rana (24 px) menor que el dibujo (28 px) y animación distinta en el agua y en carretera.                  |
| El roce resulta imposible o demasiado fácil                    | La ventana es una constante única. Un salto tarda unos 84 ms en salir de la caja, así que quedan unos 166 ms útiles. |
| El parecido con un juego comercial                             | Nombre, formas, carriles y puntuación propios. Sin sprites ni música ajenos.                                         |
| Con `cacheComponents`, el catálogo puede seguir sin ranking    | Comprobar el modal de `ranaria` tras aplicar la migración y reconstruir si falta.                                    |
| Las flechas desplazan la página                                | `preventDefault` solo con la partida en marcha, sin capturar campos de texto.                                        |
| El agente `skin-designer` marcará que `ranaria` no tiene skins | Aceptado. Las skins van en su propio spec.                                                                           |

## Qué **no** está en este spec

- Salto largo, sirenas, troncos que se hunden, luciérnagas y vidas extra.
- Niveles 9 a 12.
- Sonido.
- Skins, temas y selector de nivel.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec.
