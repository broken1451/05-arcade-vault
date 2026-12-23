# SPEC 16 — RANARIA completa

> **Estado:** aprobado
> **Depende de:** SPEC 06, SPEC 07, SPEC 11
> **Fecha:** 2026-12-23
> **Tema de la jam:** RANARIA (id `ranaria`): "Cruza carriles de coches y troncos a contrarreloj; mecánica nueva de esquivar".
> **Objetivo:** Convertir la ficha simulada `ranaria` en un juego real y original de cruzar carretera y río contra el reloj, con 12 niveles, roce y bote, salto largo, sirenas, troncos que se hunden, luciérnagas, vidas extra, sonido sintetizado, HUD de la app y ranking en Supabase.

## Por qué existe este spec

`ranaria` sigue simulada: muestra una arena decorativa, una puntuación falsa y no tiene ranking. No hay código ni assets que portar, así que el motor se escribe desde cero con las reglas de este spec. La ficha ya describe este juego (coches, troncos, nenúfares y reloj), por lo que se reutiliza sin cambiar su `id`.

El tema se refleja en tres formas de esquivar:

- **Roce:** salir de un carril justo antes de que llegue un vehículo acumula un **bote**, que se cobra al llegar a un nenúfar y se pierde al morir.
- **Salto largo:** pasa por encima de un carril entero, pero sus cargas solo se ganan con roces.
- **Sirena:** rompe el patrón fijo del tráfico y obliga a reaccionar a un aviso.

Nombre, arte, niveles y sonido son propios. No se copia ningún personaje, sprite, trazado ni música de juegos comerciales.

Este spec une en uno solo los borradores `JAM-01` (juego base) y `JAM-02` (ampliación) de `specs/game-jam/ranaria/`.

## Alcance

**Dentro:**

- Motor de RANARIA en TypeScript y canvas, escrito desde cero: saltos por casillas, 5 carriles de vehículos, 5 carriles de troncos y 5 nenúfares.
- Reloj por rana, 3 vidas, 12 niveles, derrota y victoria.
- Mecánica de roce y bote.
- Salto largo con `Espacio` y cargas ganadas con roces.
- Vehículo de emergencia con aviso previo, desde el nivel 3.
- Troncos que se hunden, desde el nivel 4.
- Luciérnaga de bonus en un nenúfar libre.
- Vida extra al completar los niveles 4 y 8, con un máximo de 5.
- Gráficos dibujados en canvas con las variables de color de `app/globals.css`, sin archivos de imagen.
- Sonido sintetizado con Web Audio y tecla `M`, con la preferencia `av-sound` de CAÍDA.
- Control con flechas, `WASD` y `Espacio`, con cola de 1 salto.
- HUD de la app con puntuación, vidas y nivel.
- Pantalla de inicio, pausa, fin de partida y guardado, a cargo de la app.
- Textos del juego en `es` y `en` en `lib/i18n/dictionary.ts`.
- Cambio del título en inglés del catálogo, hoy `FROGGER`, por `RANARIA`.
- Ranking de `ranaria` activado en Supabase.

**Fuera de alcance (para otros specs):**

- Música de fondo.
- Ratón y controles táctiles (el SPEC 13 sigue en borrador).
- Modo sin fin y selector de nivel.
- Temas de pantalla y skins.
- Estadísticas en `localStorage`.
- Botón y control de volumen.
- Activar `extras` en el registro.
- Cambios en el `id`, la portada, el color, la categoría o los textos en español de la ficha.
- Cambios en `lib/engine.ts` y en `components/game-player.tsx`.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos de base de datos nuevos. Solo cambia una fila, con una migración nueva:

| Tabla   | Fila             | Columna           | Antes   | Después |
| ------- | ---------------- | ----------------- | ------- | ------- |
| `games` | `id = 'ranaria'` | `has_leaderboard` | `false` | `true`  |

La ficha se queda como está: `title` `RANARIA`, `cat` `ARCADE`, `cover` `cover-rana`, `color` `green` y `sort_order` 7.

El contrato de `lib/engine.ts` no cambia. El motor exporta `createRanaria`, de tipo `CreateGame`, y no usa `GameOptions`. `GameStats` ya tiene `lives` y `level`, y el HUD muestra hasta 5 corazones sin cambios en `components/game-player.tsx`.

### Archivos

| Archivo                                | Cambio                                               |
| -------------------------------------- | ---------------------------------------------------- |
| `lib/ranaria/levels.ts` (nuevo)        | Constantes del mundo, carriles, nenúfares y niveles. |
| `lib/ranaria/engine.ts` (nuevo)        | Motor completo.                                      |
| `lib/ranaria/audio.ts` (nuevo)         | Efectos sintetizados.                                |
| `components/games/registry.ts`         | Entrada `ranaria`.                                   |
| `lib/i18n/dictionary.ts`               | `games.ranaria` y título en inglés del catálogo.     |
| `supabase/migrations/` (archivo nuevo) | Ranking de `ranaria`.                                |

### Registro y textos

Entrada nueva en `components/games/registry.ts`, sin `extras`:

| Campo    | Valor de `ranaria`       |
| -------- | ------------------------ |
| `create` | `createRanaria`          |
| `hud`    | `{ lives: 3, level: 1 }` |

Los textos van en `games.ranaria` de `lib/i18n/dictionary.ts`. El juego no tiene `credit`.

| Campo         | `es`                         | `en`                   |
| ------------- | ---------------------------- | ---------------------- |
| `title`       | `RANARIA`                    | `RANARIA`              |
| `startPrompt` | `PULSA ESPACIO PARA EMPEZAR` | `PRESS SPACE TO START` |

| Teclas (`es` / `en`)   | Acción (`es`) | Acción (`en`) |
| ---------------------- | ------------- | ------------- |
| `←` `↑` `↓` `→` `WASD` | Saltar        | Hop           |
| `Espacio` / `Space`    | Salto largo   | Long leap     |
| `M`                    | Silenciar     | Mute          |
| `P` `Esc`              | Pausa         | Pause         |

En `catalog.ranaria` del bloque `en`, `title` pasa de `FROGGER` a `RANARIA`. `short` y `long` no cambian en ningún idioma.

## Reglas del juego

### Mundo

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
| 13    | Cargas y barra de tiempo          | 520–560  |

- `dt` limitado a 50 ms.
- La simulación avanza en pasos fijos de 1/120 s, para que nada se atraviese.

### Carriles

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

### Nenúfares

- Hay 5, en la fila 0, con centro en `x` = 80, 240, 400, 560 y 720.
- Cada uno está libre u ocupado.

### Estado inicial

- Nivel 1, 3 vidas, 0 puntos, bote 0, 1 carga y los 5 nenúfares libres.
- La rana aparece en la fila 12, con el centro en `x = 420`.
- Los carriles se mueven desde el primer fotograma.
- El reloj de la rana corre desde que aparece.
- El `Espacio` que cierra la pantalla de inicio no mueve la rana ni gasta la carga.

### Movimiento

- Cada pulsación da un salto de 40 px en una de las 4 direcciones.
- El salto dura 120 ms y se interpola en línea recta.
- Se guarda como máximo 1 salto pendiente, normal o largo. Una pulsación nueva sustituye al pendiente.
- Mantener una tecla no repite el salto (`e.repeat` se ignora).
- No se puede saltar por debajo de la fila 12.
- En las filas 6 a 12, un salto lateral que dejaría el centro fuera de `x` 20–780 se ignora.
- En el río, un salto lateral está permitido mientras el centro quede entre `x` 0 y 800.
- Un salto lateral desde un tronco conserva el arrastre del tronco. Un salto vertical mantiene la `x` de partida.

### Salto largo

- `Espacio` salta 2 filas hacia arriba en 220 ms y gasta 1 carga.
- En el aire no hay colisión con vehículos ni comprobación de agua.
- Al aterrizar se aplican las reglas normales de la fila de destino: vehículo, tronco o nenúfar.
- La `x` no cambia durante el salto largo.
- Desde la fila 1 no está permitido y no gasta carga.
- Sin cargas, `Espacio` no hace nada.
- Las filas pasadas por encima puntúan como alcanzadas.
- Salir de un carril con salto largo puede dar roce, con la misma regla.

### Cargas

- La partida empieza con 1 carga.
- Cada 2 roces confirmados dan 1 carga.
- El máximo son 3 cargas. Con 3 cargas, los roces no avanzan el contador.
- Las cargas y el contador se conservan al morir y al cambiar de nivel.
- Se dibujan como 3 rombos en la fila 13, a la izquierda de la barra de tiempo.

### Carretera

- La caja de la rana mide 24 × 24 px y sigue su posición interpolada.
- La caja de un vehículo mide su largo por 32 px de alto, centrada en su carril.
- Si las dos cajas se solapan, la rana muere. Vale en reposo y durante el salto normal.

### Sirena

- Aparece desde el nivel 3, en un carril de carretera al azar.
- El intervalo entre sirenas es un número al azar entre 12 y 18 s.
- Primero hay un aviso de 1.000 ms: una flecha parpadeante en el borde por donde entrará.
- Después cruza un vehículo blanco (`--ink`) de 80 px a 360 px/s, en el sentido del carril. Su velocidad no se multiplica por el nivel.
- Matar y dar roce funcionan como con cualquier vehículo.
- Solo hay una sirena a la vez. Atraviesa a los demás vehículos sin afectarlos.
- El contador se detiene durante la muerte, el cambio de nivel y la pausa.
- Una sirena en curso desaparece al morir la rana y al cambiar de nivel.

### Río

- Al aterrizar en las filas 1 a 5, el centro de la rana debe estar sobre un tronco a flote, con 6 px de tolerancia en cada extremo.
- Si no lo está, la rana se ahoga.
- En reposo sobre un tronco, la rana se mueve a la velocidad del tronco.
- Si el centro de la rana sale de `x` 0–800, muere.
- Durante el salto no se comprueba el agua.

### Troncos que se hunden

- Desde el nivel 4 se hunde un tronco de la fila 4 y uno de la fila 2: el primero de cada bucle.
- Desde el nivel 9 se hunde además el tercero de la fila 2.
- El ciclo dura 5.500 ms: 3.000 ms a flote, 1.000 ms parpadeando y 1.500 ms sumergido.
- La fila 2 empieza el ciclo en 0 ms y la fila 4 en 2.750 ms.
- Sumergido no sostiene a la rana. La rana que esté encima se ahoga.
- Sumergido se dibuja solo su contorno al 20 % de opacidad.

### Llegada

- Al saltar a la fila 0, la rana llega si su centro está a 24 px o menos del centro de un nenúfar libre.
- El nenúfar queda ocupado.
- Si cae en la orilla o en un nenúfar ocupado, muere.
- La rana siguiente aparece 600 ms después en la salida.
- Durante esos 600 ms el reloj se detiene y las teclas de salto se ignoran.
- La rana nueva empieza con el reloj lleno, el bote a 0 y sin roces contados.

### Luciérnaga

- Cada 10 s aparece en un nenúfar libre al azar y dura 5 s.
- Llegar a ese nenúfar mientras está suma `500 × nivel` en el acto. No va al bote.
- Se dibuja como un punto `--yellow` que late.
- Desaparece al morir la rana y al cambiar de nivel, y el contador vuelve a 10 s.

### Roce y bote

- Hay roce al iniciar un salto vertical desde un carril de la carretera si un vehículo de ese carril se acerca y le faltan 250 ms o menos para tocar la caja de la rana.
- El tiempo que falta es la distancia horizontal entre las dos cajas dividida por la velocidad del vehículo.
- El roce se confirma al aterrizar con vida.
- Cuenta como máximo un roce por carril y por rana, así que hay 5 por rana como máximo.
- El roce número `k` de la rana suma `25 × k × nivel` al bote.
- El bote se suma a la puntuación al llegar a un nenúfar y se pierde al morir.
- Al confirmarse un roce, la rana destella en `--yellow` durante 200 ms y sobre ella flota el valor del bote durante 800 ms.

### Reloj, muerte y vidas

- Cada rana tiene el tiempo de su nivel.
- Si el reloj llega a 0 antes de llegar, la rana muere.
- Morir cuesta 1 vida, muestra una animación de 800 ms y vacía el bote.
- Durante la animación los carriles siguen moviéndose, el reloj se detiene y las teclas de salto se ignoran.
- Después aparece una rana nueva en la salida con el reloj lleno y sin roces contados. Los nenúfares ocupados se conservan.
- Completar el nivel 4 y el nivel 8 da 1 vida, con un máximo de 5.

### Niveles

El nivel multiplica las velocidades base de los carriles y acorta los troncos.

| Nivel | Factor de velocidad | Recorte de tronco (px) | Reloj por rana (s) | Sirena | Troncos que se hunden |
| ----- | ------------------- | ---------------------- | ------------------ | ------ | --------------------- |
| 1     | ×1,00               | 0                      | 30                 | No     | 0                     |
| 2     | ×1,10               | 0                      | 28                 | No     | 0                     |
| 3     | ×1,20               | 20                     | 27                 | Sí     | 0                     |
| 4     | ×1,30               | 20                     | 26                 | Sí     | 2                     |
| 5     | ×1,40               | 20                     | 24                 | Sí     | 2                     |
| 6     | ×1,50               | 40                     | 23                 | Sí     | 2                     |
| 7     | ×1,60               | 40                     | 22                 | Sí     | 2                     |
| 8     | ×1,70               | 40                     | 20                 | Sí     | 2                     |
| 9     | ×1,75               | 40                     | 20                 | Sí     | 3                     |
| 10    | ×1,80               | 40                     | 20                 | Sí     | 3                     |
| 11    | ×1,85               | 40                     | 20                 | Sí     | 3                     |
| 12    | ×1,90               | 40                     | 20                 | Sí     | 3                     |

- Al ocupar los 5 nenúfares termina el nivel.
- Los niveles 1 a 11 dan paso al siguiente tras 1.500 ms en los que los nenúfares parpadean. En ese tiempo no hay reloj ni saltos.
- El nivel nuevo empieza con los nenúfares libres y los carriles en sus desfases.
- El nivel 12 es el último. No hay nivel 13.
- En el nivel 12, el vehículo normal más rápido va a 228 px/s. El tronco más corto mide 80 px.

### Puntuación

| Acción                                    | Puntos                       |
| ----------------------------------------- | ---------------------------- |
| Alcanzar una fila nueva (filas 11 a 1)    | 10 × nivel                   |
| Llegar a un nenúfar                       | 200 × nivel + bote           |
| Llegar al nenúfar de la luciérnaga        | 500 × nivel más              |
| Cada segundo entero que sobra en el reloj | 10 × nivel                   |
| Completar el nivel                        | 1.000 × nivel                |
| Ganar la partida                          | 2.000 por cada vida restante |

- La marca de fila más alta solo se reinicia al llegar a un nenúfar. Morir no la reinicia, así que no se puede puntuar dos veces la misma fila.
- El nivel que multiplica es el nivel en curso.
- La puntuación es entera y se limita a 1.000.000.

### Puntuación máxima

Por cada rana que llega en el nivel `n` hay como mucho: 110 `n` por filas, 200 `n` por el nenúfar, 375 `n` de bote, 500 `n` de luciérnaga y 10 `n` por segundo sobrante. Sobran como mucho el reloj menos 2 segundos, también con salto largo. Un nivel suma `(5 × (1.185 + 10 × segundos) + 1.000) × n`.

| Nivel | Segundos sobrantes máx. | Puntos del nivel |
| ----- | ----------------------- | ---------------- |
| 1     | 28                      | 8.325            |
| 2     | 26                      | 16.450           |
| 3     | 25                      | 24.525           |
| 4     | 24                      | 32.500           |
| 5     | 22                      | 40.125           |
| 6     | 21                      | 47.850           |
| 7     | 20                      | 55.475           |
| 8     | 18                      | 62.600           |
| 9     | 18                      | 70.425           |
| 10    | 18                      | 78.250           |
| 11    | 18                      | 86.075           |
| 12    | 18                      | 93.900           |

Los niveles suman 616.500. Con 5 vidas al ganar se suman 10.000. El máximo teórico es **626.500**, por debajo de 1.000.000.

### Fin de partida

- **Derrota:** al perder la última vida, tras la animación de muerte. El modal muestra "FIN DEL JUEGO".
- **Victoria:** al ocupar el quinto nenúfar del nivel 12. Se suman el bonus de nivel y el bonus por vidas, y el modal muestra "¡VICTORIA!".
- El motor solo pasa un `ChallengeOutcome` (`{ won: true, text: "" }`) a `onGameOver` en la victoria.
- `onGameOver` se llama una vez por partida.

## Controles

- `←` `↑` `↓` `→` y `A` `W` `S` `D` equivalen entre sí.
- `Espacio` hace el salto largo. Mantenerlo no repite.
- `M` silencia y reactiva el sonido.
- Las flechas y `Espacio` no desplazan la página ni pulsan botones durante la partida (`preventDefault` en `keydown` y `keyup`).
- El motor captura teclas solo con la partida en marcha, ignora los campos de texto y las pulsaciones con `Ctrl`, `Cmd` o `Alt`.
- Al pausar o reanudar se vacía el salto pendiente.
- En pausa no avanzan los carriles, el reloj ni las animaciones, y `Espacio` y `M` no hacen nada.

## Gráficos

Todo se dibuja en canvas. No hay archivos en `public/games/`. Los colores se leen de `app/globals.css` con `getComputedStyle`.

| Elemento        | Dibujo                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------- |
| Rana            | Rombo redondeado `--green` de 28 px con dos ojos `--ink` orientados según el último salto.   |
| Vehículos       | Rectángulos redondeados del color de su carril, con dos faros `--ink` en el lado de avance.  |
| Troncos         | Cápsulas `--orange` al 70 % de opacidad con dos vetas.                                       |
| Río             | Fondo `--blue` al 25 % de opacidad.                                                          |
| Carretera       | Fondo negro con líneas discontinuas `--ink-faint`.                                           |
| Orillas         | Franjas `--violet` al 25 % de opacidad.                                                      |
| Nenúfares       | Círculos `--green` de 36 px con un corte en cuña. Ocupado: con una rana dibujada dentro.     |
| Barra de tiempo | Barra de 660 × 12 px en la fila 13, de `x = 120` a `x = 780`. `--green`, y `--red` bajo 5 s. |
| Muerte          | Anillo que se expande, `--red` en la carretera o por tiempo y `--cyan` en el agua.           |

Durante el salto largo la rana crece hasta un 140 % y vuelve a su tamaño.

El canvas no muestra puntuación, vidas, nivel, "PAUSA" ni "GAME OVER". La barra de tiempo, las cargas y el bote flotante son elementos de juego y se quedan en el canvas. El canvas no tiene textos que traducir.

## Sonido

No hay archivos de audio. `lib/ranaria/audio.ts` crea su propio `AudioContext` tras el primer gesto. Lee el silencio y el volumen con `getSound` y silencia con `toggleMute`, ambos de `lib/caida/audio.ts`. Si el audio falla, el juego sigue sin sonido.

| Evento           | Sonido (notas originales)                      |
| ---------------- | ---------------------------------------------- |
| Salto            | Cuadrada de 330 Hz, 40 ms                      |
| Salto largo      | Triangular de 260 a 780 Hz, 200 ms             |
| Roce             | Senoidal de 990 Hz, 60 ms                      |
| Carga ganada     | 660 y 990 Hz, 70 ms cada una                   |
| Nenúfar          | 523, 784 y 659 Hz, 90 ms cada una              |
| Luciérnaga       | 1.320 y 1.760 Hz, 80 ms cada una               |
| Atropello        | Sierra de 220 a 60 Hz, 350 ms                  |
| Chapuzón         | Senoidal de 500 a 90 Hz, 300 ms                |
| Aviso de sirena  | 700 y 500 Hz alternas, 4 notas de 250 ms       |
| Nivel completado | 392, 523, 659, 587 y 784 Hz, 110 ms cada una   |
| Últimos 5 s      | Cuadrada de 880 Hz, 50 ms, una vez por segundo |

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual del reproductor.

1. Crear `lib/ranaria/levels.ts` con las constantes del mundo, `START_LEVEL = 1` y las tablas de carriles, nenúfares y los 12 niveles. Verificación: `npm run build` compila.
2. Crear `lib/ranaria/engine.ts` con `createRanaria`: carriles, saltos, colisiones, río, llegada, reloj, vidas, niveles, vidas extra, derrota y victoria. Sin variables globales ni acceso a `window` al importar. `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners. Verificación: `npm run build` compila.
3. Añadir `games.ranaria` en `es` y `en` de `lib/i18n/dictionary.ts` (sin `Espacio` ni `M` todavía), cambiar `catalog.ranaria.title` de `en` a `RANARIA` y añadir la entrada `ranaria` en `components/games/registry.ts`. Verificación: se juega en `/games/ranaria/jugar`, el HUD muestra puntuación, vidas y nivel, y la ficha en inglés muestra `RANARIA`.
4. Añadir al motor la puntuación, los bonus, el roce y el bote. Verificación: un roce muestra el bote y llegar a un nenúfar lo suma.
5. Añadir el salto largo, las cargas y el control `Espacio` en el diccionario. Verificación: `Espacio` salta 2 filas y gasta una carga.
6. Añadir los troncos que se hunden. Verificación: con `START_LEVEL = 4` temporal, un tronco parpadea, se hunde y vuelve. Dejar `START_LEVEL` en 1.
7. Añadir la sirena. Verificación: con `START_LEVEL = 3` temporal, aparece el aviso y después el vehículo. Dejar `START_LEVEL` en 1.
8. Añadir la luciérnaga. Verificación: llegar a su nenúfar suma `500 × nivel`.
9. Crear `lib/ranaria/audio.ts`, conectar los eventos y añadir el control `M` al diccionario. Verificación: suenan los efectos, `M` los silencia y la preferencia se conserva al recargar.
10. Crear en `supabase/migrations/` la migración `<marca de tiempo>_spec_16_ranking_ranaria.sql`, que pone `has_leaderboard = true` en `ranaria`, y aplicarla con el MCP de Supabase. Verificación: una partida guardada aparece en `/games/ranaria` y en `/salon`.
11. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/ranaria/jugar`, los demás juegos reales (CAÍDA con sonido) y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` en la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida y el reloj, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en el nivel 1 con 0 puntos, 3 vidas, 1 carga, bote 0 y nenúfares libres.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay sonidos, velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Los demás juegos, reales y simulados, siguen funcionando.

**Juego**

- [ ] La pantalla de inicio muestra los 4 controles en el idioma elegido y ningún crédito.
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
- [ ] Salir de un carril con un vehículo a 250 ms o menos muestra el destello y el bote; con más margen no suma.
- [ ] Un segundo roce en el mismo carril con la misma rana no suma.
- [ ] Morir vacía el bote, y llegar a un nenúfar lo suma a la puntuación.
- [ ] Repetir una fila ya alcanzada no suma puntos, tampoco después de morir.
- [ ] Llegar a un nenúfar suma 200 por el nivel y 10 por el nivel y por cada segundo sobrante.
- [ ] Ocupar los 5 nenúfares suma 1.000 por el nivel, sube el HUD de nivel y acelera los carriles.
- [ ] `Espacio` salta 2 filas, gasta 1 carga y pasa por encima de un vehículo sin morir.
- [ ] Aterrizar en el agua o sobre un vehículo con salto largo quita una vida.
- [ ] Desde la fila 1 o sin cargas, `Espacio` no hace nada.
- [ ] Cada 2 roces suman 1 carga, hasta un máximo de 3.
- [ ] El `Espacio` de la pantalla de inicio no gasta la carga inicial.
- [ ] Desde el nivel 3 la sirena avisa 1.000 ms antes de entrar.
- [ ] Desde el nivel 4 se hunden 2 troncos, y 3 desde el nivel 9.
- [ ] Un tronco sumergido no sostiene a la rana.
- [ ] La luciérnaga dura 5 s y su nenúfar suma `500 × nivel`.
- [ ] Completar los niveles 4 y 8 suma 1 vida, sin pasar de 5.
- [ ] Perder la última vida abre el modal con "FIN DEL JUEGO".
- [ ] Completar el nivel 12 suma 2.000 por vida restante y abre el modal con "¡VICTORIA!".
- [ ] Suenan los eventos de la tabla y `M` los silencia.
- [ ] El canvas no muestra puntuación, vidas, nivel ni textos.

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'ranaria'`.
- [ ] La puntuación aparece en `/games/ranaria` y en `/salon`.
- [ ] En `games`, la migración cambia solo la fila `ranaria`.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- La mecánica de esquivar es el roce con bote, más el salto largo que se carga con roces.
- El título en inglés es `RANARIA`. El actual, `FROGGER`, es una marca comercial.
- La partida completa tiene 12 niveles y termina en victoria. No hay modo sin fin.
- Son 3 vidas iniciales y el reloj va de 30 s a 20 s por rana.
- El movimiento es por saltos de casilla, no libre.
- Hay efectos de sonido pero no música.

### Decisiones

- **Sí:** usar la ficha `ranaria`, cuyos textos ya describen este juego. **No:** crear otra.
- **Sí:** roce medido en tiempo (250 ms). **No:** medido en píxeles, que sería más difícil en los carriles rápidos.
- **Sí:** bote que solo se cobra al llegar. **No:** puntos inmediatos por roce, que premiarían arriesgar sin cruzar.
- **Sí:** un roce por carril y rana. **No:** roces ilimitados, que permitirían quedarse puntuando en la carretera.
- **Sí:** la marca de fila sobrevive a la muerte. **No:** reiniciarla, que premiaría morir a propósito.
- **Sí:** salto largo con cargas, solo hacia arriba. **No:** libre, por enfriamiento o en 4 direcciones.
- **Sí:** aviso de 1 s antes de la sirena. **No:** aparición sin aviso, que sería injusta.
- **Sí:** hundimiento con ciclo fijo y parpadeo. **No:** hundimiento al azar.
- **Sí:** barra de tiempo en el canvas. **No:** un campo de tiempo en `GameStats`, que obliga a tocar `lib/engine.ts` y el reproductor.
- **Sí:** gráficos y sonido generados por código. **No:** sprites ni archivos de audio, porque el proyecto no tiene ninguno propio para este juego.
- **Sí:** carriles fijos y cíclicos. **No:** tráfico aleatorio, que hace injusta la comparación en el ranking. La sirena es la única excepción.
- **Sí:** sonido en un módulo propio con la preferencia compartida. **No:** añadirlo a `lib/caida/audio.ts`.
- **Sí:** sin `extras`. **No:** su interfaz, que es específica de CAÍDA.
- **No:** depredadores en los nenúfares, que añaden poco frente a la luciérnaga.

## Riesgos identificados

| Riesgo                                                         | Mitigación                                                                                                           |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| La rana muere sin que el jugador entienda por qué              | Caja de la rana (24 px) menor que el dibujo (28 px) y animación distinta en el agua y en carretera.                  |
| El roce resulta imposible o demasiado fácil                    | La ventana es una constante única. Un salto tarda unos 84 ms en salir de la caja, así que quedan unos 166 ms útiles. |
| La sirena y el tráfico dejan un carril sin salida              | El aviso dura 1.000 ms y el jugador puede esperar fuera del carril o saltarlo.                                       |
| Los troncos hundidos bloquean el río                           | Como máximo se hunde 1 de 4 en la fila 4 y 2 de 5 en la fila 2.                                                      |
| Una sirena con azar cambia la dificultad entre partidas        | El intervalo está acotado entre 12 y 18 s y solo cambia el carril.                                                   |
| El navegador bloquea el audio                                  | Crear el `AudioContext` tras un gesto. Si falla, el juego sigue sin sonido.                                          |
| El parecido con un juego comercial                             | Nombre, formas, carriles y puntuación propios. Sin sprites ni música ajenos.                                         |
| Con `cacheComponents`, el catálogo puede seguir sin ranking    | Comprobar el modal de `ranaria` tras aplicar la migración y reconstruir si falta.                                    |
| Las flechas y `Espacio` desplazan la página o pulsan botones   | `preventDefault` solo con la partida en marcha, sin capturar campos de texto.                                        |
| El agente `skin-designer` marcará que `ranaria` no tiene skins | Aceptado. Las skins van en su propio spec.                                                                           |

## Qué **no** está en este spec

- Música de fondo.
- Modo sin fin ni selector de nivel.
- Skins ni temas.
- Estadísticas guardadas.
- Controles táctiles.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec.
