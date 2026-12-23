# SPEC JAM-02 — RANARIA completa

> **Estado:** Borrador
> **Depende de:** SPEC 08, SPEC JAM-01
> **Fecha:** 2026-12-23
> **Tema de la jam:** RANARIA (id `ranaria`): "Cruza carriles de coches y troncos a contrarreloj; mecánica nueva de esquivar".
> **Objetivo:** Ampliar `ranaria` a 12 niveles con salto largo, sirenas, troncos que se hunden, luciérnagas, vidas extra y sonido sintetizado con tecla `M`.

## Por qué existe este spec

El juego base (JAM-01) repite los mismos carriles cada vez más rápido. Esta ampliación añade decisiones nuevas sin cambiar el tablero.

El tema se refleja en dos formas más de esquivar. El **salto largo** pasa por encima de un carril entero, pero sus cargas solo se ganan con roces. La **sirena** rompe el patrón fijo del tráfico y obliga a reaccionar a un aviso. Así el roce de JAM-01 deja de ser solo puntos y pasa a alimentar la defensa del jugador.

La ampliación no toca la base de datos ni el contrato de motores.

## Alcance

**Dentro:**

- Salto largo con `Espacio` y cargas ganadas con roces.
- Vehículo de emergencia con aviso previo, desde el nivel 3.
- Troncos que se hunden, desde el nivel 4.
- Luciérnaga de bonus en un nenúfar libre.
- Vida extra al completar los niveles 4 y 8, con un máximo de 5.
- Niveles 9 a 12.
- Sonido sintetizado con Web Audio y tecla `M`, con la preferencia `av-sound` de CAÍDA.
- Puntuación máxima recalculada.

**Fuera de alcance (para otros specs):**

- Música de fondo.
- Ratón.
- Modo sin fin y selector de nivel.
- Temas de pantalla y skins.
- Estadísticas en `localStorage`.
- Botón y control de volumen.
- Activar `extras` en el registro.
- Cambios en los textos, la portada o el color de la ficha.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas, migraciones ni tipos de base de datos nuevos. `ranaria` ya tiene `has_leaderboard = true` desde JAM-01. El contrato de `lib/engine.ts` no cambia. `GameStats` ya tiene `lives` y `level`, y el HUD muestra hasta 5 corazones sin cambios en `components/game-player.tsx`.

Archivos que cambian:

| Archivo                        | Cambio                                                |
| ------------------------------ | ----------------------------------------------------- |
| `lib/ranaria/levels.ts`        | Niveles 9 a 12 y valores de sirena y hundimiento.     |
| `lib/ranaria/engine.ts`        | Mecánicas nuevas y llamadas de sonido.                |
| `lib/ranaria/audio.ts` (nuevo) | Efectos sintetizados.                                 |
| `lib/i18n/dictionary.ts`       | Dos controles nuevos en `games.ranaria`, `es` y `en`. |

### Registro

La entrada `ranaria` de `components/games/registry.ts` no cambia en `create` ni `hud`, y no usa `extras`. Los controles quedan así:

| Teclas (`es`)          | Acción (`es`) | Acción (`en`) |
| ---------------------- | ------------- | ------------- |
| `←` `↑` `↓` `→` `WASD` | Saltar        | Hop           |
| `Espacio` (`Space`)    | Salto largo   | Long leap     |
| `M`                    | Silenciar     | Mute          |
| `P` `Esc`              | Pausa         | Pause         |

Si `RealGame` ya tiene el campo `touch` (SPEC 13), se añade un quinto botón con el `code` `Space` y la etiqueta de "Salto largo" en el diccionario. El silencio no tiene botón táctil.

### Reglas de RANARIA completa

**Qué cambia respecto a JAM-01**

| Regla de JAM-01                       | En esta ampliación                           |
| ------------------------------------- | -------------------------------------------- |
| Solo saltos de 1 casilla              | Además, salto largo de 2 filas hacia arriba. |
| `Espacio` no hace nada en partida     | `Espacio` hace el salto largo.               |
| Tráfico siempre fijo                  | Sirena desde el nivel 3.                     |
| Los troncos nunca se hunden           | Algunos se hunden desde el nivel 4.          |
| Nenúfares sin bonus                   | Luciérnaga de `500 × nivel`.                 |
| 3 vidas sin extras                    | Vida extra tras los niveles 4 y 8, máximo 5. |
| 8 niveles, victoria al completar el 8 | 12 niveles, victoria al completar el 12.     |
| Sin sonido ni `M`                     | Sonido sintetizado y `M`.                    |
| Máximo de 203.850                     | Máximo de 626.500.                           |

**Siguen igual:** el mundo, los carriles y desfases, el salto de 120 ms, las colisiones, el río, la llegada, el roce de 250 ms, el bote, el reloj por rana y los puntos por fila, nenúfar, segundo y nivel.

**Salto largo**

- `Espacio` salta 2 filas hacia arriba en 220 ms.
- Gasta 1 carga.
- En el aire no hay colisión con vehículos ni comprobación de agua.
- Al aterrizar se aplican las reglas normales de la fila de destino: vehículo, tronco o nenúfar.
- La `x` no cambia durante el salto largo.
- Desde la fila 1 no está permitido y no gasta carga.
- Sin cargas, `Espacio` no hace nada.
- Se puede guardar como salto pendiente, igual que un salto normal.
- Las filas pasadas por encima puntúan como alcanzadas.
- Salir de un carril con salto largo puede dar roce, con la misma regla.

**Cargas**

- La partida empieza con 1 carga.
- Cada 2 roces confirmados dan 1 carga.
- El máximo son 3 cargas. Con 3 cargas, los roces no avanzan el contador.
- Las cargas y el contador se conservan al morir y al cambiar de nivel.
- Se dibujan como 3 rombos en la fila 13, a la izquierda de la barra de tiempo. La barra pasa a medir 660 px, de `x = 120` a `x = 780`.

**Sirena**

- Aparece desde el nivel 3, en un carril de carretera al azar.
- El intervalo entre sirenas es un número al azar entre 12 y 18 s.
- Primero hay un aviso de 1.000 ms: una flecha parpadeante en el borde por donde entrará.
- Después cruza un vehículo blanco (`--ink`) de 80 px a 360 px/s, en el sentido del carril.
- Matar y dar roce funcionan como con cualquier vehículo.
- Solo hay una sirena a la vez.
- Atraviesa a los demás vehículos sin afectarlos.
- El contador se detiene durante la muerte, el cambio de nivel y la pausa.
- Una sirena en curso desaparece al morir la rana y al cambiar de nivel.

**Troncos que se hunden**

- Desde el nivel 4 se hunde un tronco de la fila 4 y uno de la fila 2: el primero de cada bucle.
- Desde el nivel 9 se hunde además el tercero de la fila 2.
- El ciclo dura 5.500 ms: 3.000 ms a flote, 1.000 ms parpadeando y 1.500 ms sumergido.
- La fila 2 empieza el ciclo en 0 ms y la fila 4 en 2.750 ms.
- Sumergido no sostiene a la rana. La rana que esté encima se ahoga.
- Sumergido se dibuja solo su contorno al 20 % de opacidad.

**Luciérnaga**

- Cada 10 s aparece en un nenúfar libre al azar y dura 5 s.
- Llegar a ese nenúfar mientras está suma `500 × nivel` en el acto. No va al bote.
- Se dibuja como un punto `--yellow` que late.
- Desaparece al morir la rana y al cambiar de nivel, y el contador vuelve a 10 s.

**Vidas extra**

- Completar el nivel 4 y el nivel 8 da 1 vida.
- El máximo son 5 vidas.

**Niveles**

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

- El nivel 12 es el último. No hay nivel 13.
- En el nivel 12, el vehículo normal más rápido va a 228 px/s.
- La sirena no se multiplica por el nivel. Con su aviso, tarda más de 2 s en llegar al centro.

**Puntuación máxima**

Por cada rana en el nivel `n` hay como mucho: 110 `n` por filas, 200 `n` por el nenúfar, 375 `n` de bote, 500 `n` de luciérnaga y 10 `n` por segundo sobrante. Sobran como mucho el reloj menos 2 segundos, también con salto largo. Un nivel suma `(5 × (1.185 + 10 × segundos) + 1.000) × n`.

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

Los niveles suman 616.500. Con 5 vidas al ganar se suman 10.000. El máximo teórico es **626.500**, por debajo de 1.000.000. El motor limita la puntuación a 1.000.000.

**Comparación con el ranking anterior**

Las puntuaciones de JAM-01 no son comparables: esta versión tiene más niveles y más fuentes de puntos. No se borran ni se migran.

**Fin de partida**

- **Derrota:** al perder la última vida.
- **Victoria:** al ocupar el quinto nenúfar del nivel 12. Se suman 2.000 por vida restante.

### Controles

- `Espacio` hace el salto largo. Mantenerlo no repite.
- El `Espacio` que cierra la pantalla de inicio no gasta carga.
- `M` silencia y reactiva el sonido.
- En pausa, `Espacio` y `M` no hacen nada.

### Gráficos y sonido

- No hay archivos de imagen ni de audio. Todo se dibuja o se sintetiza.
- Durante el salto largo la rana crece hasta un 140 % y vuelve a su tamaño.
- El canvas no muestra textos, marcador ni menús.

`lib/ranaria/audio.ts` crea su propio `AudioContext` tras el primer gesto. Lee el silencio y el volumen con `getSound` y silencia con `toggleMute`, ambos de `lib/caida/audio.ts`.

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

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`.

1. Ampliar `lib/ranaria/levels.ts` a 12 niveles y mover la victoria al nivel 12 en `lib/ranaria/engine.ts`, con las vidas extra. Verificación: `npm run build` compila y el nivel 9 se puede alcanzar.
2. Añadir en el motor el salto largo y las cargas, y el control en `games.ranaria` de `lib/i18n/dictionary.ts`. Verificación: `Espacio` salta 2 filas y gasta una carga.
3. Añadir los troncos que se hunden. Verificación: en el nivel 4 un tronco parpadea, se hunde y vuelve.
4. Añadir la sirena. Verificación: en el nivel 3 aparece el aviso y después el vehículo.
5. Añadir la luciérnaga. Verificación: llegar a su nenúfar suma `500 × nivel`.
6. Crear `lib/ranaria/audio.ts`, conectar los eventos y añadir el control `M` al diccionario. Verificación: suenan los efectos, `M` los silencia y la preferencia se conserva al recargar.
7. Si `RealGame` tiene `touch`, añadir el botón de salto largo en `components/games/registry.ts`. Verificación: `npm run build` compila.
8. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/ranaria/jugar`, CAÍDA con sonido y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Pausa, FIN y "JUGAR DE NUEVO" funcionan, y la partida nueva tiene 1 carga, 3 vidas y nivel 1.
- [ ] Al salir y volver no hay sonidos, velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Los demás juegos siguen funcionando.

**Juego**

- [ ] La pantalla de inicio muestra los 4 controles en el idioma elegido.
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
- [ ] Completar el nivel 8 lleva al 9, y completar el 12 abre el modal con "¡VICTORIA!".
- [ ] Suenan los eventos de la tabla y `M` los silencia.
- [ ] El canvas no muestra puntuación, vidas, nivel ni textos.

**Ranking**

- [ ] Una partida guardada aparece en `/games/ranaria` y en `/salon`.
- [ ] Las filas anteriores de `ranaria` en `scores` se conservan.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- El salto largo usa `Espacio`, solo va hacia arriba y sus cargas salen de los roces.
- La partida completa tiene 12 niveles.
- Las puntuaciones de JAM-01 se quedan en el ranking, aunque no son comparables.
- Hay efectos de sonido pero no música.

### Decisiones

- **Sí:** salto largo con cargas. **No:** salto largo libre o por enfriamiento, que anularía la carretera.
- **Sí:** salto largo solo hacia arriba. **No:** en 4 direcciones, que exige combinar teclas.
- **Sí:** aviso de 1 s antes de la sirena. **No:** aparición sin aviso, que sería injusta.
- **Sí:** hundimiento con ciclo fijo y parpadeo. **No:** hundimiento al azar.
- **Sí:** 4 niveles nuevos con subidas pequeñas de velocidad. **No:** modo sin fin.
- **Sí:** sonido en un módulo propio con la preferencia compartida. **No:** añadir los sonidos a `lib/caida/audio.ts`.
- **Sí:** efectos sintetizados. **No:** archivos de audio, porque el proyecto no tiene ninguno para este juego.
- **No:** depredadores en los nenúfares, que añaden poco frente a la luciérnaga.

## Riesgos identificados

| Riesgo                                                  | Mitigación                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------ |
| La sirena y el tráfico dejan un carril sin salida       | El aviso dura 1.000 ms y el jugador puede esperar fuera del carril o saltarlo. |
| Los troncos hundidos bloquean el río                    | Como máximo se hunde 1 de 4 en la fila 4 y 2 de 5 en la fila 2.                |
| `Espacio` pulsa el botón con el foco                    | `preventDefault` en `keydown` y `keyup` con la partida en marcha.              |
| El navegador bloquea el audio                           | Crear el `AudioContext` tras un gesto. Si falla, el juego sigue sin sonido.    |
| Una sirena con azar cambia la dificultad entre partidas | El intervalo está acotado entre 12 y 18 s y solo cambia el carril.             |

## Qué **no** está en este spec

- Música de fondo.
- Modo sin fin ni selector de nivel.
- Skins ni temas.
- Estadísticas guardadas.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec.
