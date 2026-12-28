# SPEC JAM-02 — ÚLTIMO FARO completo

> **Estado:** Borrador
> **Depende de:** SPEC JAM-01
> **Fecha:** 2026-12-28
> **Tema de la jam:** DEFENSOR (id `defensor`): scroll horizontal cíclico y rescate de humanos
> **Objetivo:** Añadir a ÚLTIMO FARO el destello del faro, dos amenazas nuevas, dos oleadas nocturnas y sonido sintetizado.

## Por qué existe este spec

El JAM-01 es completo, pero a partir de la mitad casi solo sube los números. La ampliación añade decisiones ligadas a la defensa y al rescate. Entregar colonos recarga un arma de emergencia. La ristra pasa a ser un botín que pueden robar. De noche solo se ve lo que alumbran la nave y el faro.

## Alcance

**Dentro:**

- Destello: arma de emergencia con cargas, que se ganan entregando colonos.
- Coraza: Garfio acorazado que aguanta 2 impactos.
- Urraca: enemigo que roba colonos de la ristra.
- Oleadas 5 y 10 nocturnas, con bonus doble por colonos vivos.
- Sonido sintetizado con Web Audio, con la tecla `M`.
- Botón B del mando y textos en español e inglés.

**Fuera de alcance (para otros specs):**

- Más oleadas, modo infinito, jefes y selector de oleada.
- Vidas extra.
- Temas de pantalla, skins y control de volumen.
- Estadísticas en `localStorage`.
- Cambios en la ficha y en la portada.
- Ratón y tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas, tipos ni migraciones nuevas. `lib/engine.ts` y `components/game-player.tsx` no cambian. Las cargas del destello se dibujan dentro del mundo, no en el HUD.

### Registro

`touch` de `defensor` gana `{ code: "KeyX", labelKey: "flash", area: "b" }`. `touch.buttons.flash` es nuevo en `lib/i18n/dictionary.ts`: "Destello" y "Flash". `games.defensor.controls` gana dos filas.

| Teclas | Acción (ES / EN) | Mando |
| ------ | ---------------- | ----- |
| `X`    | Destello / Flash | B     |
| `M`    | Silenciar / Mute | —     |

El resto de teclas sigue igual. El hueco C no se usa. El silencio no es necesario para completar la partida, así que no va en el mando.

### Reglas de ÚLTIMO FARO

**Qué cambia y qué sigue igual**

- Siguen igual: mundo, cámara, radar, nave, disparo, colonos, caída, ristra, entrega, Sembradores, Cuervos, vidas, victoria y derrota.
- Cambian: la composición de las oleadas, el bonus de colonos en las oleadas nocturnas, el dibujo de las oleadas 5 y 10 y la condición de fin de oleada, que incluye Corazas y Urracas.

**Destello**

- Se empieza con 2 cargas. El máximo son 3.
- Cada 6 colonos entregados dan 1 carga. Con 3 cargas, el contador no avanza.
- `X` gasta una carga. Hay 1.000 ms entre dos destellos y mantener la tecla no repite.
- Afecta a lo que está a 400 px o menos de la nave en horizontal.
- Destruye Garfios, Brasas, Sembradores, Urracas, Cuervos, minas y proyectiles. A una Coraza le quita un impacto.
- Los enemigos destruidos puntúan como con un disparo.
- Los colonos que cargaban caen con las reglas normales. Los que estaban altos mueren si no se atrapan.
- No afecta a la nave ni a la ristra.
- Efecto visual: anillo `--yellow` que crece de 0 a 400 px de radio en 300 ms. No hay pantalla completa en blanco.
- Las cargas se ven como puntos de 6 px sobre la nave.
- El contador de entregas se ve como 6 lámparas de 5 px en la torre del faro.

**Coraza**

- Es un Garfio con un aro `--silver`. Se comporta y dispara como él.
- El primer impacto rompe el aro y no suma. El segundo la destruye y suma 300 × oleada.
- Si llega arriba con un colono, pasa a ser Brasa.
- Sustituye a parte de los Garfios de la oleada. El total de ladrones no cambia.

**Urraca**

- Mide 32 × 22, color `--magenta` con alas `--ink`. Puntos base: 400.
- Entra con el primer grupo de la oleada.
- Con la ristra vacía patrulla a 80 px/s, entre `y = 100` y `260`.
- Con colonos en la ristra va a por el último, a 300 px/s. La nave es más rápida y puede escapar.
- Al tocarlo se lo lleva y sube a la velocidad de subida de la oleada. Las Urracas no cuentan para el máximo de robos a la vez.
- Si llega a `y = 96`, el colono muere. La Urraca no se convierte y sigue patrullando.
- Si se destruye cargada, el colono cae. Volver a atraparlo no suma los 250 otra vez.
- Tarda 4.000 ms en volver a por la ristra tras perder o soltar un colono.
- Chocar con ella quita una vida, como con cualquier enemigo.
- No dispara.
- En el radar parpadea cada 150 ms mientras persigue la ristra.

**Oleadas nocturnas**

- Las oleadas 5 y 10 son nocturnas.
- Solo se ve lo que está a 220 px de la nave o a 160 px del faro. El borde de la luz se difumina 40 px.
- Los proyectiles, las minas y los trazos se ven siempre.
- El radar no cambia.
- El bonus por colono vivo pasa a 200 × oleada.

**Oleadas y dificultad**

Velocidades, intervalos, plazos, robos a la vez y Sembradores son los de la tabla del JAM-01. Cambia esto:

| Oleada | Garfios | Corazas | Ladrones en total | Urracas | Noche |
| ------ | ------- | ------- | ----------------- | ------- | ----- |
| 1      | 5       | 0       | 5                 | 0       | No    |
| 2      | 6       | 0       | 6                 | 0       | No    |
| 3      | 6       | 1       | 7                 | 0       | No    |
| 4      | 7       | 1       | 8                 | 1       | No    |
| 5      | 6       | 2       | 8                 | 1       | Sí    |
| 6      | 7       | 2       | 9                 | 1       | No    |
| 7      | 7       | 3       | 10                | 1       | No    |
| 8      | 7       | 3       | 10                | 2       | No    |
| 9      | 7       | 4       | 11                | 2       | No    |
| 10     | 8       | 4       | 12                | 2       | Sí    |

No hay oleada 11.

**Puntuación máxima: 409.850.** Parte de los 344.950 del JAM-01.

- Corazas: valen 150 base más que un Garfio. La suma de Corazas × oleada es 150. 150 × 150 = 22.500.
- Urracas: la suma de Urracas × oleada es 76. 76 × 400 = 30.400.
- Noche: 8 colonos × 100 extra × (5 + 10) = 12.000.
- Total: 344.950 + 22.500 + 30.400 + 12.000 = 409.850.

El destello no crea puntos nuevos. Hay como mucho un rescate por cada uno de los 86 ladrones. Una Urraca solo roba colonos aún sin entregar, así que recuperar uno no crea otro rescate. El motor mantiene el límite de 1.000.000.

**Comparación con el ranking anterior**

Las puntuaciones del JAM-01 no son comparables: hay más enemigos, un arma nueva y bonus nocturno. El ranking no se borra ni se separa.

### Sonido

- `lib/defensor/audio.ts` (nuevo) sintetiza los sonidos, sin archivos.
- El volumen y el silencio son la preferencia `av-sound`, con `getSound` y `toggleMute` de `lib/caida/audio.ts`.
- El contexto de audio se crea tras un gesto del usuario. Si el navegador lo bloquea, el juego sigue sin sonido.
- En pausa no suena nada y `M` no hace nada.

| Evento            | Onda       | Frecuencia (Hz)      | Duración (ms) |
| ----------------- | ---------- | -------------------- | ------------- |
| Disparo           | `square`   | 900 a 300            | 70            |
| Enemigo destruido | `sawtooth` | 320 a 70             | 140           |
| Colono robado     | `triangle` | 600 y 450, dos notas | 2 × 120       |
| Colono cayendo    | `sine`     | 1.000 a 400          | 500           |
| Captura           | `triangle` | 660 y 990            | 2 × 80        |
| Entrega           | `triangle` | 523, 659, 784, 1.047 | 4 × 90        |
| Colono muerto     | `sawtooth` | 200 a 60             | 350           |
| Destello          | `sine`     | 150 a 1.200          | 300           |
| Vida perdida      | `sawtooth` | 200 a 40             | 900           |
| Aparece un Cuervo | `square`   | 1.200 y 900          | 2 × 100       |

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`.

1. Añadir a `lib/defensor/waves.ts` las columnas de Corazas, Urracas y noche, y las constantes del destello. Verificación: `npm run build` compila.
2. Añadir el destello en `lib/defensor/engine.ts`, con cargas, lámparas del faro, anillo, botón B en `components/games/registry.ts` y textos en `lib/i18n/dictionary.ts`. Verificación: `X` y B limpian la zona.
3. Añadir la Coraza en `engine.ts` y `sprites.ts`. Verificación: en la oleada 3 una Coraza aguanta 2 disparos.
4. Añadir la Urraca en `engine.ts` y `sprites.ts`. Verificación: en la oleada 4 roba el último colono de la ristra.
5. Añadir las oleadas nocturnas. Verificación: con `START_WAVE = 5` temporal solo se ve alrededor de la nave y del faro. Dejarlo en 1.
6. Crear `lib/defensor/audio.ts`, conectar los eventos y la tecla `M`, y añadir su fila a los controles. Verificación: suenan los 10 eventos y `M` los silencia.
7. Ejecutar `npm run lint` y `npm run build`. Probar con teclado y mando, y comprobar que CAÍDA, BLOQUE BUSTER, INVASORES y RANARIA conservan su sonido.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Siguen cumpliéndose los criterios del JAM-01 que este spec no cambia.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] "JUGAR DE NUEVO" deja 2 cargas y el contador de entregas a 0.
- [ ] Los demás juegos siguen funcionando.

**Juego**

- [ ] La pantalla de inicio muestra los controles nuevos en español y en inglés.
- [ ] `X` y el botón B gastan una carga y destruyen lo que está a 400 px o menos.
- [ ] Mantener `X` actúa una sola vez.
- [ ] Sin cargas, `X` no hace nada.
- [ ] 6 entregas dan 1 carga y nunca hay más de 3.
- [ ] El destello no daña a la ristra, y los colonos cargados por enemigos caen.
- [ ] La Coraza aguanta 1 impacto y el segundo suma 300 × oleada.
- [ ] El destello solo quita el aro a una Coraza entera.
- [ ] La Urraca roba el último colono de la ristra y sube con él.
- [ ] La nave puede escapar de la Urraca en línea recta.
- [ ] Destruir una Urraca suma 400 × oleada.
- [ ] Recuperar un colono robado por una Urraca no suma otros 250.
- [ ] La oleada no termina con una Coraza o una Urraca viva.
- [ ] Las oleadas 5 y 10 son nocturnas, con proyectiles, minas y radar visibles.
- [ ] En una oleada nocturna cada colono vivo suma 200 × oleada.
- [ ] Suenan los 10 eventos de la tabla y `M` los silencia.
- [ ] La preferencia de silencio se conserva al recargar.
- [ ] Las cargas se ven sobre la nave y no en el HUD.

**Ranking**

- [ ] Una partida guardada aparece en `/games/defensor` y en `/salon`.

## Decisiones tomadas y descartadas

### Supuestos por confirmar

- **El destello se recarga con entregas.** **No:** recargar por puntos, que no premia el rescate.
- **Conservar las puntuaciones del JAM-01.** **No:** borrarlas con una migración. Si el usuario prefiere un ranking limpio, hay que añadirla. Si la ampliación se implementa antes de publicar, no hace falta.
- **Dos oleadas nocturnas.** **No:** noche al azar, que mete suerte en el ranking.
- **La Urraca roba de la ristra.** Castiga acumular 4 colonos. Si resulta frustrante, se baja su velocidad.

### Resto de decisiones

- **Sí:** destello de alcance limitado. **No:** limpiar el mundo entero, que quita valor al radar.
- **Sí:** cargas dibujadas sobre la nave. **No:** un campo nuevo en `GameStats`.
- **Sí:** sonido sintetizado. **No:** archivos de audio de terceros.
- **Sí:** `X` para el destello. **No:** `Shift`, que en algunos teclados interfiere con otras combinaciones.
- **Sí:** una sola ampliación. **No:** un tercer spec, porque los cambios viven en `lib/defensor/`.

## Riesgos identificados

| Riesgo                                               | Mitigación                                                                |
| ---------------------------------------------------- | ------------------------------------------------------------------------- |
| La noche hace injustos los choques                   | Radar completo, proyectiles y minas siempre visibles, y luz de 220 px.    |
| La Urraca hace inviable la ristra de 4               | Es más lenta que la nave y espera 4.000 ms entre intentos.                |
| El destello vuelve triviales las oleadas             | Máximo 3 cargas, alcance de 400 px y caída de colonos como coste.         |
| Demasiados sonidos a la vez                          | Un solo sonido por tipo de evento en cada fotograma.                      |
| El anillo del destello molesta a jugadores sensibles | Sin destello de pantalla completa.                                        |
| La noche baja el rendimiento en móvil                | Dibujar la sombra con un solo gradiente radial por luz y medir a 360×740. |

## Qué **no** está en este spec

- Más oleadas, modo infinito ni jefes.
- Vidas extra ni selector de oleada.
- Temas, skins ni control de volumen.
- Estadísticas guardadas.

Cada una de estas cosas, si llega, va en su propio spec.
