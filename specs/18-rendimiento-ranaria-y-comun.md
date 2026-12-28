# SPEC 18 — Rendimiento de RANARIA y de las capas comunes

> **Estado:** aprobado
> **Depende de:** SPEC 16 (RANARIA), SPEC 17 (Gamepad MK-II)
> **Fecha:** 2026-12-28
> **Objetivo:** Que RANARIA vaya fluida a unos 60 FPS en ordenador, móvil y tableta sin cambiar el aspecto neón, corrigiendo también las causas de lentitud que comparte toda la app.

## Por qué existe este spec

Al jugar a RANARIA se notan movimiento a tirones, retraso al pulsar, lentitud en toda la página y calentamiento. Ocurre en ordenador, móvil y tableta, y con las tres skins. Puede que afecte también a los demás juegos.

Solo se ha observado con `npm run dev`, que es más lento que producción, y no se sabe desde cuándo ocurre. Todavía no hay ninguna medición.

Una lectura del código señala estos sospechosos, **sin confirmar**:

| Sospechoso                                                                             | Dónde                                 | A quién afecta         |
| -------------------------------------------------------------------------------------- | ------------------------------------- | ---------------------- |
| La rejilla del fondo anima `background-position`, así que se repinta en cada fotograma | `.av-bg::before`, `app/globals.css`   | Toda la app            |
| Capas con `mix-blend-mode` a pantalla completa y encima del canvas                     | `.av-bg::after`, `.crt-screen::after` | Toda la app y el juego |
| `backdrop-filter` de la barra sobre un fondo que se mueve                              | `.av-nav`, `app/globals.css`          | Toda la app            |
| Canvas a la resolución real de la pantalla, sin límite de `devicePixelRatio`           | `components/games/game-canvas.tsx`    | Los seis juegos        |
| Fondo, carriles y objetos se redibujan enteros en cada fotograma, también en pausa     | `lib/ranaria/engine.ts`               | RANARIA                |
| `shadowBlur` en vehículos, troncos y nenúfares en cada fotograma                       | `lib/ranaria/skins.ts`, skin `neon`   | RANARIA (solo `neon`)  |

Además, `components/game-player.tsx` guarda las estadísticas de la partida en `useState`, así que cada cambio de puntos, vidas o nivel vuelve a renderizar todo el reproductor, en los seis juegos. Los motores solo avisan cuando un valor cambia, no en cada fotograma, por lo que no se espera que sea la causa principal.

Como las tres skins van mal y `classic` no usa brillos, `shadowBlur` no puede ser la única causa.

## Alcance

**Dentro:**

- `components/game-player.tsx` con el mínimo de `useState`: lo que cambia durante la partida vive en `useRef` y no vuelve a renderizar el reproductor. Se hace aunque la medición no lo señale.
- Medición antes de cambiar nada: desarrollo frente a producción, y versión confirmada frente a la de las skins nuevas.
- Corrección de las causas comunes que la medición confirme: fondo de la app, capas del marco CRT, barra de navegación y tamaño del canvas.
- Corrección de las causas propias de RANARIA que la medición confirme, en sus tres skins.
- Medición de CAÍDA, ASTEROIDES, BLOQUE BUSTER, SERPENTINA e INVASORES después de las correcciones comunes, con los resultados anotados en este spec.
- El aspecto se mantiene: se optimiza cómo se dibuja. Un efecto solo se simplifica si la medición demuestra que no hay otra forma, y casi sin diferencia visible.

**Fuera de alcance (para otros specs):**

- Cambios en los motores o las skins de los otros cinco juegos. Si alguno no llega a la meta, se propone otro spec.
- Reglas, velocidades, cajas de choque, puntuación y niveles de RANARIA.
- La duración del salto (120 ms) y la cola de 1 salto: son diseño del juego, no rendimiento.
- Carga inicial de la página, tamaño del bundle, consultas a Supabase y Lighthouse.
- La arena decorativa de los juegos simulados.
- Contador de FPS dentro de la app, ajustes de calidad y tests automatizados.
- Cambios en `lib/engine.ts`, en la base de datos o en el guardado de puntuaciones.

## Modelo de datos

No hay tablas, migraciones, claves de `localStorage` ni textos nuevos.

Los resultados de las mediciones se anotan en este spec, en una sección `## Mediciones` al final, con esta forma:

| Juego | Skin | Entorno (dev / prod) | CPU (1x / 4x) | FPS medianos | Fotograma p95 (ms) | Tecla a fotograma p95 (ms) |
| ----- | ---- | -------------------- | ------------- | ------------ | ------------------ | -------------------------- |

## Estado en React

Regla para todo el código de este spec: `useState` solo para lo que cambia qué se dibuja en pantalla (inicio, pausa, fin, guardado). Lo demás va en `useRef`, y no se añade ningún `useState` nuevo si hay otra forma.

- `stats` pasa de `useState` a `useRef`. El HUD se separa en `components/game-hud.tsx`, que escribe puntos, vidas, líneas y nivel directamente en sus nodos, también en la arena simulada.
- `over` pasa a guardar la puntuación final (`number | null`), que se fija una vez al terminar, por el motor o por el botón de fin. El modal y el guardado la leen de ahí.
- El resto de `useState` se revisa uno a uno: el que se pueda derivar o pasar a `useRef` sin que la pantalla quede desfasada, se cambia.
- Un ref no refresca la pantalla: el HUD se vuelve a escribir al reiniciar, al salir de la ruta y al cambiar de idioma.

## Método de medición

El mismo en todos los pasos, para poder comparar:

- Chromium con ventana visible (sin ventana puede no usar la GPU), a 1440×900 con `devicePixelRatio` 2, y a 390×844 táctil con `devicePixelRatio` 3.
- Partida en marcha durante 30 s, midiendo los intervalos entre llamadas a `requestAnimationFrame`.
- CPU sin ralentizar y ralentizada 4x.
- Panel Performance para separar el coste de script, pintado y composición.
- El script de medición es temporal y no se añade al repositorio. No se guardan puntuaciones de prueba.

## Plan de implementación

Antes de implementar, confirmar en git los cambios pendientes de las skins de RANARIA, para que la rama de este spec parta de ellos. Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. El hook `.claude/hooks/format-and-lint.sh` elimina las líneas en blanco al guardar.

1. **Línea base.** Medir RANARIA con las tres skins en dev y en producción, y repetir `classic` en la versión anterior a las skins. Anotar los resultados y qué sospechosos se confirman. Verificación: la tabla está en el spec y cada paso siguiente se apoya en ella. Si en producción ya se cumple la meta, se anota y se consulta antes de seguir.
2. **Capas comunes.** En `app/globals.css`, según lo confirmado: mover la rejilla con `transform` en lugar de `background-position`, sustituir `mix-blend-mode` por opacidad normal equivalente y revisar `backdrop-filter`. Verificación: capturas antes y después sin diferencia apreciable, y menos pintado en el panel Performance.
3. **Estado del reproductor.** Aplicar la sección «Estado en React» en `game-player.tsx` y crear `game-hud.tsx`. Verificación: con React DevTools Profiler, sumar puntos o perder una vida no renderiza `GamePlayer`; en los seis juegos y en la arena simulada, el HUD, el fin de partida, el reinicio, el guardado y el cambio de idioma muestran los valores correctos.
4. **Tamaño del canvas.** Si el número de píxeles pesa, limitar en `game-canvas.tsx` el `devicePixelRatio` a 2. Verificación: los seis juegos se ven nítidos y el ratón en BLOQUE BUSTER apunta donde debe.
5. **Bucle de RANARIA.** En `lib/ranaria/engine.ts`: no redibujar en pausa salvo que cambie el tamaño o la skin, y evitar el trabajo repetido por fotograma (lista de objetos de cada carril). Verificación: en pausa no hay dibujo continuo, y la partida se juega igual que antes.
6. **Dibujo de RANARIA.** En `lib/ranaria/skins.ts` y el motor, dibujar una sola vez en un canvas auxiliar lo que no cambia (fondo, vehículos, troncos y nenúfares, con su brillo) y copiarlo en cada fotograma. Se regenera al cambiar el tamaño o la skin. Verificación: las tres skins se ven igual y mejora el coste de script y pintado.
7. **Otros juegos y cierre.** Medir los otros cinco, anotar resultados y señalar cuáles necesitan otro spec. Repetir la medición final de RANARIA en producción, ejecutar `npm run lint` y `npm run build`, y pedir la prueba en un móvil y una tableta reales.

Los pasos 4, 5 y 6 se omiten si la medición no confirma su causa, y se anota el motivo.

## Criterios de aceptación

- [ ] La tabla de mediciones tiene el antes y el después de RANARIA en las tres skins, en producción.
- [ ] En producción y con CPU 1x, RANARIA da al menos 58 FPS medianos y un fotograma p95 de 20 ms o menos, en las tres skins y en los dos tamaños de pantalla.
- [ ] Con CPU 4x se cumple lo mismo a 390×844.
- [ ] El tiempo entre una pulsación y el siguiente fotograma es de 50 ms o menos en el p95.
- [ ] Durante la partida, los cambios de puntos, vidas, líneas o nivel no vuelven a renderizar `GamePlayer`.
- [ ] `GamePlayer` tiene menos `useState` que antes y el código nuevo no añade ninguno que se pueda evitar.
- [ ] El HUD y el fin de partida muestran los valores correctos tras reiniciar, salir y volver a la ruta, o cambiar de idioma.
- [ ] Con la partida en pausa, RANARIA no redibuja el canvas de forma continua.
- [ ] Al redimensionar, cambiar de skin o girar la tableta en pausa, el canvas se ve completo y nítido.
- [ ] Las capturas antes y después de `/home`, `/games` y de una partida no muestran diferencias apreciables.
- [ ] Las reglas de RANARIA (roce, salto largo, sirena, troncos que se hunden, luciérnaga) funcionan igual que en el SPEC 16.
- [ ] Los otros cinco juegos tienen su medición anotada y siguen funcionando con teclado, ratón y mando.
- [ ] La prueba en un móvil y una tableta reales confirma que va fluido, sin calentamiento anormal en 5 minutos.
- [ ] `npm run lint` y `npm run build` terminan sin errores y la consola está limpia.

## Decisiones tomadas y descartadas

- **Sí:** medir antes de cambiar. **No:** aplicar optimizaciones a ciegas; los sospechosos salen solo de leer el código.
- **Sí:** causas comunes más RANARIA, y solo medir el resto. **No:** optimizar los seis motores en este spec.
- **Sí:** `useRef` y escritura directa en el HUD, con `useState` al mínimo, por indicación del autor. **No:** un `useState` por cada valor que cambia en la partida. A cambio, hay que refrescar el HUD a mano.
- **Sí:** que se vea igual. **No:** quitar o congelar efectos durante la partida.
- **Sí:** meta de 60 FPS con cifras, más prueba en dispositivos reales. **No:** darlo por bueno a ojo.
- **Sí:** juzgar la meta en producción. **No:** usar dev, que incluye el coste de desarrollo de React y Next.

## Riesgos identificados

| Riesgo                                                                  | Mitigación                                                                                   |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| El problema solo existe en dev                                          | El paso 1 lo detecta y se consulta antes de tocar código.                                    |
| La CPU ralentizada no imita la GPU ni Safari de un móvil real           | La prueba en dispositivos reales es un criterio de aceptación.                               |
| Quitar `mix-blend-mode` o cambiar la animación altera el aspecto        | Capturas antes y después; si se nota, se conserva el efecto y se busca otra causa.           |
| Los canvas auxiliares quedan desfasados al cambiar tamaño, skin o nivel | Regenerarlos en esos tres casos y probarlo en pausa y en marcha.                             |
| Los canvas auxiliares con brillo se recortan en los bordes              | Dejar margen alrededor de cada dibujo según el radio del brillo.                             |
| Los cambios comunes rompen otra pantalla                                | Revisar todas las rutas en escritorio y móvil antes del cierre.                              |
| El HUD queda desfasado al escribirse por refs y no por estado           | Probar reinicio, salida de la ruta, cambio de idioma y fin por el botón, en los seis juegos. |

## Hallazgos y soluciones

Estado a 2026-12-28: hechos los pasos 1, 2, 3, 5 (solo la pausa) y 6. Falta el paso 7. Las cifras completas están en «Mediciones».

### Qué se encontró

| Sospechoso                                  | Resultado                                                                                             | Qué se hizo                                                             |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `shadowBlur` en la skin `neon`              | **Confirmado, causa principal.** Unos 10 ms de GPU por fotograma y p95 de hasta 33,4 ms en escritorio | Canvas auxiliares (paso 6)                                              |
| Rejilla del fondo con `background-position` | **Confirmado en parte.** Pinta en cada fotograma y suma GPU, pero sola no hace perder fotogramas      | `transform` (paso 2)                                                    |
| `mix-blend-mode`                            | No confirmado: sin un patrón estable                                                                  | Sin cambios                                                             |
| `backdrop-filter`                           | No confirmado: sin un patrón estable                                                                  | Sin cambios                                                             |
| Canvas sin límite de `devicePixelRatio`     | No confirmado: pasar de 3 a 2 no mejora el coste de GPU                                               | Paso 4 omitido                                                          |
| Redibujo completo en cada fotograma         | El script del motor pesa poco (6 % del tiempo o menos)                                                | Solo se quitó el redibujo en pausa, que exige un criterio de aceptación |
| `useState` de las estadísticas              | No señalado por la medición                                                                           | Se cambió igualmente, como pide el alcance (paso 3)                     |

- `classic` y `retro` ya cumplían la meta antes de cambiar nada. No se reprodujo la lentitud descrita con esas dos skins.
- Dev y producción rinden parecido, y `classic` rinde igual antes y después de las skins nuevas.

### Qué se cambió

**Rejilla del fondo (`app/globals.css`, `app/layout.tsx`)**

- La rejilla pasa de `.av-bg::before` a `.av-floor`, un contenedor quieto con la perspectiva y el desvanecimiento. Dentro, las líneas bajan con `transform`.
- Hizo falta un elemento nuevo en `layout.tsx`: al mover el mismo elemento que lleva `mask-image`, el desvanecimiento se movía con él.
- Resultado en `classic` a 60 Hz: el pintado bajó de unos 11 ms por segundo a 0, y la GPU por fotograma de 2,4 a 0,5 ms.

**Estado del reproductor (`components/game-player.tsx`, `components/game-hud.tsx`)**

- `stats` es un `useRef`, y `GameHud` escribe puntos, vidas, líneas y nivel en sus nodos.
- `over` guarda la puntuación final (`number | null`) y se fija una sola vez.
- `GamePlayer` pasa de 10 `useState` a 9. `outcome` podría unirse con `over`, pero este spec fija el tipo de `over`.
- Resultado: ningún render de `GamePlayer` al cambiar las estadísticas; solo uno al terminar la partida.

**Pausa (`lib/ranaria/engine.ts`)**

- En pausa solo se redibuja cuando cambia el tamaño del canvas o la skin.

**Dibujo de RANARIA (`lib/ranaria/skins.ts`, `lib/ranaria/engine.ts`)**

- El fondo, los vehículos, los troncos y los nenúfares (con su rana) se pintan una vez en canvas auxiliares y después se copian. Se regeneran al cambiar el tamaño o la skin.
- Las copias se ajustan a píxeles enteros, y cada dibujo lleva un margen de 32 unidades para que el brillo no se recorte.
- La sirena, la rana, la luciérnaga, las cargas y la barra de tiempo se siguen dibujando en cada fotograma.
- Resultado: `neon` cumple la meta en las tres pantallas. La GPU por fotograma bajó a entre 0,8 y 1,7 ms.

### Cómo se comprobó

- **Rendimiento:** las tres skins, en 1440×900 y 390×844, con CPU 1x y 4x, en producción. La pulsación llega al fotograma en 34 ms o menos en el p95.
- **Fondo:** capturas de `/home`, `/games` y la pantalla de inicio de una partida, sin más diferencias que entre dos capturas de la misma versión.
- **HUD:** en los seis juegos y en la arena simulada, fin, reinicio y salir y volver. El guardado se interceptó en los seis juegos, sin escribir en la base de datos. Los renders se contaron con un script, no con React DevTools.
- **Cambio de idioma:** probado con la partida en marcha en ASTEROIDES, BLOQUE BUSTER, INVASORES y la arena simulada.
- **Pausa:** 0 dibujos en 2 s, y canvas completo al redimensionar y al cambiar de skin.
- **Aspecto de RANARIA:** 30 fotogramas idénticos antes y después, con diferencias de menos de un píxel en los bordes y una variación de tono apenas visible en la barra de tiempo.

### Pendiente y límites

- Paso 7: medir los otros cinco juegos y la prueba en un móvil y una tableta reales.
- Sin comprobar: el mando táctil tras el cambio del HUD, el giro en una tableta real y las reglas de RANARIA jugando a fondo (el cambio es solo de dibujo).
- Las medidas son de Chrome en un Apple M4 Pro con batería. CPU 4x no ralentiza la GPU, y 390×844 emulado no equivale a un móvil real.
- Observación fuera de este spec: RANARIA redibuja al ritmo de la pantalla. A 120 o 165 Hz hace entre dos y casi tres veces más trabajo que a 60, lo que puede influir en el calentamiento.

## Mediciones

### Paso 1: línea base (2026-12-28)

Apple M4 Pro, Google Chrome con ventana visible, con batería. Cada pasada de la matriz dura 30 s (20 s en 120 y 165 Hz) con un salto lateral cada 400 ms. «Tecla a fotograma» va de la pulsación al inicio del segundo `requestAnimationFrame`, con el cambio ya dibujado. «antes» es el último commit (`b7afd1f`), sin las skins nuevas.

#### Pantalla de 60 Hz

| Juego   | Skin            | Tamaño   | Entorno | CPU | FPS medianos | Fotograma p95 (ms) | Tecla a fotograma p95 (ms) |
| ------- | --------------- | -------- | ------- | --- | ------------ | ------------------ | -------------------------- |
| RANARIA | classic         | 1440×900 | prod    | 1x  | 59,9         | 17,5               | 33,7                       |
| RANARIA | classic         | 1440×900 | prod    | 4x  | 59,9         | 17,5               | 32,5                       |
| RANARIA | classic         | 390×844  | prod    | 1x  | 59,9         | 17,6               | 31,9                       |
| RANARIA | classic         | 390×844  | prod    | 4x  | 59,9         | 17,5               | 33,2                       |
| RANARIA | neon            | 1440×900 | prod    | 1x  | 59,9         | 33,3               | 36,6                       |
| RANARIA | neon            | 1440×900 | prod    | 4x  | 59,9         | 33,3               | 36,4                       |
| RANARIA | neon            | 390×844  | prod    | 1x  | 59,9         | 17,3               | 32,9                       |
| RANARIA | neon            | 390×844  | prod    | 4x  | 59,9         | 17,5               | 32,9                       |
| RANARIA | retro           | 1440×900 | prod    | 1x  | 59,9         | 17,6               | 32,7                       |
| RANARIA | retro           | 1440×900 | prod    | 4x  | 59,9         | 17,5               | 33,5                       |
| RANARIA | retro           | 390×844  | prod    | 1x  | 59,9         | 17,6               | 33,6                       |
| RANARIA | retro           | 390×844  | prod    | 4x  | 59,9         | 17,5               | 33,4                       |
| RANARIA | classic         | 1440×900 | dev     | 1x  | 59,9         | 17,4               | 33,4                       |
| RANARIA | classic         | 1440×900 | dev     | 4x  | 59,9         | 17,5               | 33,4                       |
| RANARIA | classic         | 390×844  | dev     | 1x  | 59,9         | 17,6               | 32,1                       |
| RANARIA | classic         | 390×844  | dev     | 4x  | 59,9         | 17,5               | 32,9                       |
| RANARIA | neon            | 1440×900 | dev     | 1x  | 59,9         | 17,3               | 33,8                       |
| RANARIA | neon            | 1440×900 | dev     | 4x  | 59,9         | 33,4               | 38,8                       |
| RANARIA | neon            | 390×844  | dev     | 1x  | 59,9         | 17,5               | 34,3                       |
| RANARIA | neon            | 390×844  | dev     | 4x  | 59,9         | 17,6               | 33                         |
| RANARIA | retro           | 1440×900 | dev     | 1x  | 59,9         | 17,4               | 32,7                       |
| RANARIA | retro           | 1440×900 | dev     | 4x  | 59,9         | 17,5               | 33,5                       |
| RANARIA | retro           | 390×844  | dev     | 1x  | 59,9         | 17,6               | 32,2                       |
| RANARIA | retro           | 390×844  | dev     | 4x  | 59,9         | 17,5               | 33,7                       |
| RANARIA | classic (antes) | 1440×900 | prod    | 1x  | 59,9         | 17,6               | 32,4                       |
| RANARIA | classic (antes) | 1440×900 | prod    | 4x  | 59,9         | 17,5               | 33,6                       |
| RANARIA | classic (antes) | 390×844  | prod    | 1x  | 59,9         | 17,4               | 31,8                       |
| RANARIA | classic (antes) | 390×844  | prod    | 4x  | 59,9         | 17,6               | 32,6                       |
| RANARIA | classic (antes) | 1440×900 | dev     | 1x  | 59,9         | 17,6               | 31,8                       |
| RANARIA | classic (antes) | 1440×900 | dev     | 4x  | 59,9         | 17,5               | 33,4                       |
| RANARIA | classic (antes) | 390×844  | dev     | 1x  | 59,9         | 17,6               | 34                         |
| RANARIA | classic (antes) | 390×844  | dev     | 4x  | 59,9         | 17,5               | 33,3                       |

#### Producción en pantallas de 120 y 165 Hz

Chrome no siempre adoptó la frecuencia de la pantalla pedida: los FPS medianos indican la real.

| Pantalla pedida | Juego   | Skin    | Tamaño   | Entorno | CPU | FPS medianos | Fotograma p95 (ms) | Tecla a fotograma p95 (ms) |
| --------------- | ------- | ------- | -------- | ------- | --- | ------------ | ------------------ | -------------------------- |
| 120 Hz          | RANARIA | classic | 1440×900 | prod    | 1x  | 120,5        | 9,1                | 16,8                       |
| 120 Hz          | RANARIA | classic | 1440×900 | prod    | 4x  | 120,5        | 9,2                | 16,6                       |
| 120 Hz          | RANARIA | classic | 390×844  | prod    | 1x  | 120,5        | 9,3                | 16,6                       |
| 120 Hz          | RANARIA | classic | 390×844  | prod    | 4x  | 120,5        | 9,2                | 17,7                       |
| 120 Hz          | RANARIA | neon    | 1440×900 | prod    | 1x  | 59,9         | 33,3               | 47,9                       |
| 120 Hz          | RANARIA | neon    | 1440×900 | prod    | 4x  | 59,2         | 33,3               | 39,5                       |
| 120 Hz          | RANARIA | neon    | 390×844  | prod    | 1x  | 59,9         | 25                 | 33,6                       |
| 120 Hz          | RANARIA | neon    | 390×844  | prod    | 4x  | 59,9         | 25                 | 35,4                       |
| 120 Hz          | RANARIA | retro   | 1440×900 | prod    | 1x  | 120,5        | 9,2                | 16,5                       |
| 120 Hz          | RANARIA | retro   | 1440×900 | prod    | 4x  | 120,5        | 9,2                | 17,4                       |
| 120 Hz          | RANARIA | retro   | 390×844  | prod    | 1x  | 120,5        | 9,2                | 16,6                       |
| 120 Hz          | RANARIA | retro   | 390×844  | prod    | 4x  | 120,5        | 9,2                | 18                         |
| 165 Hz          | RANARIA | classic | 1440×900 | prod    | 1x  | 120,5        | 9,2                | 17,5                       |
| 165 Hz          | RANARIA | classic | 1440×900 | prod    | 4x  | 120,5        | 9,2                | 16,9                       |
| 165 Hz          | RANARIA | classic | 390×844  | prod    | 1x  | 120,5        | 9,2                | 16,4                       |
| 165 Hz          | RANARIA | classic | 390×844  | prod    | 4x  | 120,5        | 9,2                | 17,2                       |
| 165 Hz          | RANARIA | neon    | 1440×900 | prod    | 1x  | 59,9         | 25,1               | 38,7                       |
| 165 Hz          | RANARIA | neon    | 1440×900 | prod    | 4x  | 54,9         | 23,9               | 36,7                       |
| 165 Hz          | RANARIA | neon    | 390×844  | prod    | 1x  | 54,9         | 18,6               | 32,7                       |
| 165 Hz          | RANARIA | neon    | 390×844  | prod    | 4x  | 55,2         | 18,8               | 33,2                       |
| 165 Hz          | RANARIA | retro   | 1440×900 | prod    | 1x  | 163,9        | 6,5                | 12,1                       |
| 165 Hz          | RANARIA | retro   | 1440×900 | prod    | 4x  | 166,7        | 6,7                | 13,2                       |
| 165 Hz          | RANARIA | retro   | 390×844  | prod    | 1x  | 163,9        | 9                  | 15,1                       |
| 165 Hz          | RANARIA | retro   | 390×844  | prod    | 4x  | 120,5        | 9,2                | 17,3                       |

#### Aislando sospechosos (producción, 1440×900, CPU 1x, 15 s)

| Pantalla pedida | Skin    | Variante     | FPS medianos | Fotograma p95 (ms) | GPU por fotograma (ms) | Pintado (ms por segundo) |
| --------------- | ------- | ------------ | ------------ | ------------------ | ---------------------- | ------------------------ |
| 60 Hz           | classic | sin cambios  | 59,9         | 17,4               | 2,4                    | 10,8                     |
| 60 Hz           | classic | sin-rejilla  | 59,9         | 17,3               | 0,9                    | 0                        |
| 60 Hz           | classic | sin-blend    | 59,9         | 17,7               | 2,2                    | 12,5                     |
| 60 Hz           | classic | sin-backdrop | 59,9         | 17,6               | 2,2                    | 12,8                     |
| 60 Hz           | classic | sin-capas    | 59,9         | 17,6               | 0,9                    | 0                        |
| 60 Hz           | classic | sin-blur     | 59,9         | 17,6               | 2,1                    | 12,4                     |
| 60 Hz           | neon    | sin cambios  | 59,9         | 33,4               | 9,7                    | 2,9                      |
| 60 Hz           | neon    | sin-rejilla  | 59,9         | 33,3               | 8,9                    | 0                        |
| 60 Hz           | neon    | sin-blend    | 59,9         | 17,3               | 9,6                    | 3,7                      |
| 60 Hz           | neon    | sin-backdrop | 59,9         | 17,2               | 9,6                    | 3,9                      |
| 60 Hz           | neon    | sin-capas    | 59,9         | 33,3               | 8,6                    | 0                        |
| 60 Hz           | neon    | sin-blur     | 59,9         | 17,3               | 2,6                    | 11                       |
| 120 Hz          | classic | sin cambios  | 120,5        | 9,1                | 0,9                    | 8                        |
| 120 Hz          | classic | sin-rejilla  | 120,5        | 9                  | 0,5                    | 0                        |
| 120 Hz          | classic | sin-blend    | 120,5        | 8,9                | 1,4                    | 13,4                     |
| 120 Hz          | classic | sin-backdrop | 120,5        | 8,8                | 0,9                    | 8                        |
| 120 Hz          | classic | sin-capas    | 120,5        | 9                  | 0,5                    | 0                        |
| 120 Hz          | classic | sin-blur     | 120,5        | 8,8                | 0,9                    | 8                        |
| 120 Hz          | neon    | sin cambios  | 59,9         | 33,4               | 9,8                    | 3,4                      |
| 120 Hz          | neon    | sin-rejilla  | 59,9         | 33,3               | 8,9                    | 0                        |
| 120 Hz          | neon    | sin-blend    | 59,9         | 33,4               | 9,8                    | 3,5                      |
| 120 Hz          | neon    | sin-backdrop | 59,9         | 26                 | 10,1                   | 3,9                      |
| 120 Hz          | neon    | sin-capas    | 59,9         | 25                 | 8,9                    | 0                        |
| 120 Hz          | neon    | sin-blur     | 120,5        | 9,2                | 1,1                    | 8,1                      |
| 165 Hz          | classic | sin cambios  | 120,5        | 9,3                | 1,0                    | 9,1                      |
| 165 Hz          | classic | sin-rejilla  | 120,5        | 9,2                | 0,5                    | 0                        |
| 165 Hz          | classic | sin-blend    | 120,5        | 9,3                | 0,6                    | 15,8                     |
| 165 Hz          | classic | sin-backdrop | 120,5        | 9,3                | 1,0                    | 8,5                      |
| 165 Hz          | classic | sin-capas    | 120,5        | 9,3                | 0,5                    | 0                        |
| 165 Hz          | classic | sin-blur     | 120,5        | 9,2                | 1,1                    | 9,4                      |
| 165 Hz          | neon    | sin cambios  | 59,9         | 25,4               | 10,0                   | 4,1                      |
| 165 Hz          | neon    | sin-rejilla  | 59,9         | 25,1               | 9,1                    | 0                        |
| 165 Hz          | neon    | sin-blend    | 59,9         | 25,1               | 9,9                    | 3,8                      |
| 165 Hz          | neon    | sin-backdrop | 59,9         | 25,3               | 9,9                    | 3,5                      |
| 165 Hz          | neon    | sin-capas    | 59,9         | 25,1               | 8,9                    | 0                        |
| 165 Hz          | neon    | sin-blur     | 59,9         | 17,3               | 1,7                    | 7,5                      |

#### Conclusiones

- **Meta en producción:** `classic` y `retro` la cumplen. `neon` no: en escritorio el p95 es de 23,9 a 33,4 ms.
- **Confirmado, `shadowBlur` en `neon`:** unos 10 ms de GPU por fotograma, y de 1 a 3 ms al anularlo.
- **Confirmado en parte, rejilla animada:** obliga a pintar en cada fotograma y suma GPU (2,4 a 0,9 ms en `classic` a 60 Hz), pero por sí sola no hace perder fotogramas en este equipo.
- **No confirmados:** `mix-blend-mode` y `backdrop-filter` (resultados sin un patrón estable), tamaño del canvas (`devicePixelRatio` 2 en vez de 3 no mejora el coste de GPU) y script del motor (6 % del tiempo o menos).
- **Sin reproducir:** la lentitud con `classic` y `retro`. Dev y producción van parecido, y `classic` rinde igual antes y después de las skins.
- **Límites:** CPU 4x no ralentiza la GPU, y 390×844 emulado no equivale a un móvil real. No se midió la pausa.

### Paso 6: después de los canvas auxiliares (producción, 30 s)

Incluye los pasos 2, 3 y 5 (solo la pausa). El paso 4 se omitió: limitar el `devicePixelRatio` no mejoró el coste de GPU. Del paso 5 se omitió la lista de objetos por carril: el script del motor pesa poco.

| Pantalla pedida | Juego   | Skin    | Tamaño   | Entorno | CPU | FPS medianos | Fotograma p95 (ms) | Tecla a fotograma p95 (ms) |
| --------------- | ------- | ------- | -------- | ------- | --- | ------------ | ------------------ | -------------------------- |
| 60 Hz           | RANARIA | classic | 1440×900 | prod    | 1x  | 59,9         | 17,4               | 33,2                       |
| 60 Hz           | RANARIA | classic | 1440×900 | prod    | 4x  | 59,9         | 17,5               | 34                         |
| 60 Hz           | RANARIA | classic | 390×844  | prod    | 1x  | 59,9         | 17,6               | 32,3                       |
| 60 Hz           | RANARIA | classic | 390×844  | prod    | 4x  | 59,9         | 17,5               | 33,8                       |
| 60 Hz           | RANARIA | neon    | 1440×900 | prod    | 1x  | 59,9         | 17,6               | 33,9                       |
| 60 Hz           | RANARIA | neon    | 1440×900 | prod    | 4x  | 59,9         | 17,5               | 33,7                       |
| 60 Hz           | RANARIA | neon    | 390×844  | prod    | 1x  | 59,9         | 17,5               | 33,1                       |
| 60 Hz           | RANARIA | neon    | 390×844  | prod    | 4x  | 59,9         | 17,5               | 33,8                       |
| 60 Hz           | RANARIA | retro   | 1440×900 | prod    | 1x  | 59,9         | 17,5               | 32,9                       |
| 60 Hz           | RANARIA | retro   | 1440×900 | prod    | 4x  | 59,9         | 17,7               | 33,3                       |
| 60 Hz           | RANARIA | retro   | 390×844  | prod    | 1x  | 59,9         | 17,6               | 32                         |
| 60 Hz           | RANARIA | retro   | 390×844  | prod    | 4x  | 59,9         | 17,5               | 33,7                       |
| 120 Hz          | RANARIA | classic | 1440×900 | prod    | 1x  | 120,5        | 9                  | 16,5                       |
| 120 Hz          | RANARIA | classic | 1440×900 | prod    | 4x  | 61           | 17,5               | 32,5                       |
| 120 Hz          | RANARIA | classic | 390×844  | prod    | 1x  | 120,5        | 9,1                | 16,8                       |
| 120 Hz          | RANARIA | classic | 390×844  | prod    | 4x  | 120,5        | 9,1                | 16,9                       |
| 120 Hz          | RANARIA | neon    | 1440×900 | prod    | 1x  | 120,5        | 9,1                | 16,8                       |
| 120 Hz          | RANARIA | neon    | 1440×900 | prod    | 4x  | 120,5        | 9,2                | 17                         |
| 120 Hz          | RANARIA | neon    | 390×844  | prod    | 1x  | 120,5        | 9,1                | 17,2                       |
| 120 Hz          | RANARIA | neon    | 390×844  | prod    | 4x  | 120,5        | 9,1                | 16,8                       |
| 120 Hz          | RANARIA | retro   | 1440×900 | prod    | 1x  | 120,5        | 9,1                | 16,8                       |
| 120 Hz          | RANARIA | retro   | 1440×900 | prod    | 4x  | 120,5        | 9,2                | 16,5                       |
| 120 Hz          | RANARIA | retro   | 390×844  | prod    | 1x  | 120,5        | 9,1                | 16,2                       |
| 120 Hz          | RANARIA | retro   | 390×844  | prod    | 4x  | 120,5        | 9,2                | 16,4                       |
| 165 Hz          | RANARIA | classic | 1440×900 | prod    | 1x  | 163,9        | 6,5                | 12,7                       |
| 165 Hz          | RANARIA | classic | 1440×900 | prod    | 4x  | 166,7        | 6,8                | 12,8                       |
| 165 Hz          | RANARIA | classic | 390×844  | prod    | 1x  | 163,9        | 6,6                | 12,5                       |
| 165 Hz          | RANARIA | classic | 390×844  | prod    | 4x  | 166,7        | 6,7                | 12,7                       |
| 165 Hz          | RANARIA | neon    | 1440×900 | prod    | 1x  | 163,9        | 6,5                | 12,5                       |
| 165 Hz          | RANARIA | neon    | 1440×900 | prod    | 4x  | 166,7        | 6,7                | 12,6                       |
| 165 Hz          | RANARIA | neon    | 390×844  | prod    | 1x  | 163,9        | 6,6                | 12,1                       |
| 165 Hz          | RANARIA | neon    | 390×844  | prod    | 4x  | 166,7        | 6,7                | 12,5                       |
| 165 Hz          | RANARIA | retro   | 1440×900 | prod    | 1x  | 163,9        | 6,5                | 12,5                       |
| 165 Hz          | RANARIA | retro   | 1440×900 | prod    | 4x  | 166,7        | 6,7                | 12,7                       |
| 165 Hz          | RANARIA | retro   | 390×844  | prod    | 1x  | 163,9        | 6,6                | 12,3                       |
| 165 Hz          | RANARIA | retro   | 390×844  | prod    | 4x  | 166,7        | 6,7                | 12,9                       |

En `neon`, la GPU por fotograma bajó de unos 10 ms a entre 0,8 y 1,7 ms.
