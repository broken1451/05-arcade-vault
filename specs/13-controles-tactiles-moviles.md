# SPEC 13 — Controles táctiles para jugar en móvil

> **Estado:** borrador
> **Depende de:** SPEC 05 (Asteroides), SPEC 08 (CAÍDA completa), SPEC 09 (BLOQUE BUSTER), SPEC 10 (SERPENTINA), SPEC 11 (diccionario ES/EN en `lib/i18n/`)
> **Fecha:** 2026-12-23
> **Objetivo:** Que los cuatro juegos reales se puedan jugar de principio a fin en un móvil con pantalla táctil, con botones en pantalla bajo el canvas que se muestran solo en dispositivos táctiles.

## Por qué existe este spec

Los cuatro motores (`lib/asteroids`, `lib/bloque-buster`, `lib/caida`, `lib/serpentina`) solo escuchan `keydown` / `keyup` en `window`; BLOQUE BUSTER y CAÍDA añaden `mousemove`, que en un móvil no se dispara al arrastrar el dedo. La pantalla de inicio (`components/games/game-start.tsx`) solo arranca con la tecla Espacio. En un móvil, por tanto, ningún juego se puede empezar ni controlar.

La solución elegida no toca los motores: el reproductor dibuja botones y emite `KeyboardEvent` sintéticos con los mismos `e.code` que ya entienden. Así el contrato de `lib/engine.ts` queda igual y el teclado de escritorio no cambia.

## Alcance

**Dentro:**

- Componente cliente `components/games/touch-controls.tsx`: botones en pantalla bajo el canvas, uno por acción, que emiten `keydown` al tocar y `keyup` al soltar sobre `window`, con el `code` de la tecla equivalente.
- Distribución de botones por juego, declarada en `components/games/registry.ts` (campo `touch` de `RealGame`):
  - **ASTEROIDES:** girar a la izquierda (`ArrowLeft`), girar a la derecha (`ArrowRight`), propulsor (`ArrowUp`) y disparo (`Space`).
  - **BLOQUE BUSTER:** izquierda (`ArrowLeft`), derecha (`ArrowRight`) y lanzar bola (`Space`).
  - **SERPENTINA:** cruceta de cuatro direcciones (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`).
  - **CAÍDA (solo lo básico):** izquierda, derecha, bajada suave (`ArrowDown`), girar (`ArrowUp`), caída dura (`Space`) y guardar pieza (`KeyC`).
- Botones que se mantienen pulsados (giro, propulsor, movimiento de la pala) mantienen la tecla "abajo" mientras el dedo siga sobre ellos. Los botones de CAÍDA que en teclado se repiten (izquierda, derecha, bajada) repiten el `keydown` con `repeat: true` mientras estén pulsados.
- Varios dedos a la vez: cada botón tiene su propio puntero (por ejemplo, girar y disparar en ASTEROIDES).
- Liberar todas las teclas emitidas (`keyup`) al pausar, al terminar la partida, al perder el foco y al desmontar el componente, para que no queden teclas "pegadas".
- Arrancar la partida con un toque en la pantalla de inicio (`GameStart`), además de Espacio. En táctil, el aviso de inicio dice "TOCA PARA EMPEZAR" / "TAP TO START".
- Mostrar los controles solo en dispositivos táctiles, con CSS `@media (pointer: coarse)`. Sin JavaScript de detección, para no provocar diferencias de hidratación.
- Layout en vertical: el canvas se ajusta al ancho de la pantalla y los controles quedan debajo. `touch-action: none` en el canvas y en los botones, `user-select: none`, sin menú contextual por pulsación larga, sin zoom por doble toque ni scroll mientras se juega sobre ellos.
- Textos nuevos (`aria-label` de cada botón y el aviso de inicio táctil) en `lib/i18n/dictionary.ts`, en `es` y `en` con las mismas claves.
- Botones con área táctil de al menos 48×48 px, y estilo neón coherente con el resto del reproductor (usar `/frontend-design`, según `CLAUDE.md`).

**Fuera de alcance (para otros specs):**

- Habilidades de CAÍDA (`KeyQ` y dígitos), modo de apuntado, silencio (`KeyM`), selector de temas y skins con el dedo. En móvil, CAÍDA queda en su modo básico.
- Arrastrar el dedo sobre el canvas para mover la pala de BLOQUE BUSTER o apuntar en CAÍDA (gestos). Solo botones.
- Modo horizontal con controles a los lados. Solo se garantiza el vertical; en horizontal el canvas debe seguir siendo usable, pero no se diseña para ello.
- Giroscopio, vibración háptica y sonido específico para móvil.
- Un interruptor para mostrar u ocultar los controles, o detección por ancho de pantalla.
- Adaptar el resto de la app (`/home`, `/games`, `/salon`, `/about`, `/auth`) a móvil. Solo el reproductor `/games/[id]/jugar`.
- Los juegos simulados (`gloton`, `invasores`, `ranaria`, `duelo-pixel`): no tienen motor real.
- Cambios en los motores, en `lib/engine.ts`, en Supabase o en el guardado de puntuaciones.
- PWA, instalación en pantalla de inicio y bloqueo de orientación.
- Tests automatizados.

## Modelo de datos

No hay tablas ni migraciones. Cambios en el código:

```ts
// components/games/registry.ts
export interface TouchButton {
  code: string; // e.code que emite, el mismo que ya entiende el motor
  labelKey: keyof Messages["touch"]["buttons"]; // clave del diccionario, para el aria-label
  glyph: string; // símbolo visible, por ejemplo "◀", "▶", "▲", "▼", "⟳", "⤓"
  repeat?: boolean; // true: repite keydown con repeat mientras esté pulsado (CAÍDA)
  area: string; // nombre del área en la rejilla CSS del juego
}
export interface TouchLayout {
  layout: "dpad" | "paddle" | "ship" | "stack"; // elige la rejilla CSS
  buttons: TouchButton[];
}
export interface RealGame {
  // ...campos actuales
  touch: TouchLayout; // obligatorio: todo juego real debe poder jugarse en táctil
}
```

```ts
// lib/i18n/dictionary.ts: sección nueva `touch`, con las mismas claves en es y en
touch: {
  startPrompt: "TOCA PARA EMPEZAR",
  buttons: { left: "Izquierda", right: "Derecha", up: "Arriba", down: "Abajo", rotate: "Girar", thrust: "Propulsor", fire: "Disparar", launch: "Lanzar bola", softDrop: "Bajar", hardDrop: "Caída directa", hold: "Guardar pieza" },
}
```

Reglas:

- Un botón es un par de eventos `keydown` / `keyup` con `bubbles: true` sobre `window`. El motor no distingue si vienen del teclado o de un botón.
- `Space` en `GameStart` se mantiene; el toque se añade, no lo sustituye.
- Los nombres de campos y claves de arriba son la propuesta del spec; si al implementar cambian, se actualiza este documento.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para todo lo visual, usar `/frontend-design` respetando el diseño neón actual. Recordar que el hook de `.claude/hooks/format-and-lint.sh` elimina las líneas en blanco de TS/JS/CSS al guardar.

1. **Inventario.** Leer los cuatro motores y confirmar qué `e.code` usa cada uno realmente (por ejemplo, si `ArrowDown` hace algo en ASTEROIDES) y cómo tratan `e.repeat`, sobre todo CAÍDA (`fresh` / `captured`). Leer en `app/globals.css` cómo se dimensionan `.crt`, `.crt-screen` y el canvas. Anotar en este spec cualquier diferencia con lo supuesto. No cambia código. Verificación: la lista de botones por juego del alcance coincide con las teclas que los motores leen.
2. **Diccionario.** Añadir la sección `touch` a `es` y `en` en `lib/i18n/dictionary.ts`. Verificación: `npm run build` compila; quitar una clave de `en` hace fallar el tipo.
3. **Componente `touch-controls.tsx`.** Botones con `pointerdown` / `pointerup` / `pointercancel` / `pointerleave`, `setPointerCapture`, emisión de `keydown` / `keyup` sintéticos, repetición con temporizador para `repeat: true`, y liberación de todas las teclas al desmontar, al pausar y en `blur`. Todavía sin conectar. Verificación: `npm run lint` y `npm run build`.
4. **Registro.** Añadir `touch` a cada entrada de `components/games/registry.ts` con la distribución de botones del alcance. Verificación: TypeScript obliga a que los cuatro juegos reales lo tengan.
5. **Conectar en `game-player.tsx`.** Renderizar `TouchControls` bajo `.crt` solo para juegos reales y con la partida en marcha (`playing`); pasar `paused` para soltar las teclas. Verificación: en escritorio no se ve nada nuevo; el DOM contiene los botones pero están ocultos por CSS.
6. **Pantalla de inicio táctil.** En `components/games/game-start.tsx`, un toque en la pantalla llama a `onStart`, y el aviso muestra `touch.startPrompt` en táctil (visible solo con `(pointer: coarse)`; el aviso de teclado se oculta ahí). Verificación: en escritorio sigue arrancando con Espacio; con emulación táctil arranca con un toque.
7. **CSS.** En `app/globals.css`: ocultar `.touch-controls` por defecto y mostrarlo con `@media (pointer: coarse)`; rejillas por `layout`; botones de al menos 48×48 px; `touch-action: none`, `user-select: none` y `-webkit-touch-callout: none` en canvas y botones; canvas escalado al ancho en pantallas estrechas. Verificación: a 390×844 y a 360×740 el canvas y los controles se ven completos a la vez al llegar al reproductor (el HUD puede quedar arriba), sin desbordar horizontalmente.
8. **Verificación en emulación táctil.** Con Playwright (`hasTouch`, `isMobile`, perfiles de iPhone y de Android), jugar cada juego: empezar con un toque, mover, disparar / lanzar / girar, pausar con el botón PAUSA del HUD, reanudar, perder y guardar la puntuación. Probar dos botones a la vez en ASTEROIDES. Revisar la consola sin errores ni avisos de hidratación.
9. **Cierre.** `npm run lint` y `npm run build` sin errores; comprobar a mano en escritorio que el teclado sigue igual en los cuatro juegos; probar al menos un juego en un móvil real y anotar el resultado.

## Criterios de aceptación

- [ ] En un dispositivo con `(pointer: coarse)` aparecen los controles bajo el canvas en los cuatro juegos reales; en escritorio con ratón no aparecen.
- [ ] Un toque en la pantalla de inicio arranca la partida; en escritorio, Espacio sigue funcionando.
- [ ] ASTEROIDES: se puede girar, propulsar y disparar, incluso a la vez (dos dedos), y al soltar el botón la acción se detiene.
- [ ] BLOQUE BUSTER: se puede mover la pala con los botones, lanzar la bola y completar un nivel.
- [ ] SERPENTINA: la cruceta cambia la dirección y la serpiente no puede darse la vuelta sobre sí misma, igual que con el teclado.
- [ ] CAÍDA: se puede mover (con repetición al mantener), girar, bajar, hacer caída directa y guardar pieza; las habilidades y el apuntado no aparecen en táctil.
- [ ] Mantener un botón sobre el canvas o los controles no hace scroll, zoom ni abre el menú contextual del navegador.
- [ ] Al pulsar PAUSA, al terminar la partida, al cambiar de pestaña y al salir de la ruta no queda ninguna tecla "pegada": al reanudar o reiniciar la nave, la pala o la pieza no se mueven solas.
- [ ] Cada botón mide al menos 48×48 px y tiene `aria-label` en el idioma elegido (ES y EN).
- [ ] A 390×844 y a 360×740 en vertical, el canvas y los controles caben a la vez en pantalla y no hay desbordamiento horizontal.
- [ ] Guardar la puntuación al terminar una partida táctil funciona igual que en escritorio.
- [ ] El comportamiento con teclado en escritorio no cambia en ninguno de los cuatro juegos.
- [ ] `npm run lint` y `npm run build` terminan sin errores, y la consola del navegador no muestra errores ni avisos de hidratación en `/games/[id]/jugar`.

## Decisiones tomadas y descartadas

- **Sí:** botones en pantalla que emiten `KeyboardEvent` sintéticos. **No:** gestos dentro de cada motor ni un enfoque híbrido; obligarían a tocar los cuatro motores y son menos precisos que un botón.
- **Sí:** no modificar los motores ni `lib/engine.ts`. **No:** añadir un método `input()` al contrato, que cambiaría los cuatro motores y el reproductor a la vez.
- **Sí:** CAÍDA solo con lo básico (mover, girar, bajar, caída dura, guardar pieza). **No:** habilidades ni modo de apuntado, que necesitan un menú táctil propio y harían el spec demasiado grande; van en un spec posterior.
- **Sí:** diseño en vertical, canvas al ancho y controles debajo. **No:** horizontal obligatoria ni doble layout; más CSS y más casos que verificar.
- **Sí:** detección con `@media (pointer: coarse)`. **No:** interruptor guardado en `localStorage` ni detección por ancho: un ancho estrecho no implica táctil, y un tablet grande sí lo es.
- **Sí:** mostrar u ocultar solo con CSS. **No:** `matchMedia` en JavaScript, que provocaría diferencias de hidratación con `cacheComponents`.
- **Sí:** ES y EN para `aria-label` y aviso de inicio. **No:** símbolos sin texto accesible.
- **Sí:** el toque en `GameStart` se añade a Espacio. **No:** quitar Espacio.

## Riesgos identificados

| Riesgo                                                                                                | Mitigación                                                                                                             |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| CAÍDA ignora o trata distinto los `keydown` repetidos sintéticos (`fresh` / `captured`)               | Paso 1 lo revisa antes de escribir código; el paso 8 prueba mantener izquierda, derecha y bajada.                      |
| Teclas "pegadas" si el dedo sale del botón, el navegador cancela el toque o la partida se pausa       | `setPointerCapture`, `pointercancel`, `pointerleave` y liberación global al pausar, `blur` y desmontar.                |
| Los motores ignoran `keydown` cuando `paused` o `over` y pierden el `keyup`                           | El componente lleva su propio registro de teclas emitidas y las suelta siempre, aunque el motor no las atienda.        |
| El alto del reproductor (HUD + canvas + controles) no cabe en pantallas pequeñas                      | Limitar la altura del canvas con `dvh` y verificar a 390×844 y a 360×740 (paso 7).                                     |
| Safari de iOS hace zoom, scroll o muestra el menú de selección al mantener el dedo                    | `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y prueba en un iPhone real o en su emulación. |
| Portátiles con pantalla táctil y ratón como principal (`pointer: fine`) no verán los botones          | Aceptado: es el coste de no tener interruptor. Si molesta, se abre un spec con el ajuste.                              |
| La emulación de Playwright no reproduce del todo Safari ni la latencia real de un móvil               | El paso 9 exige probar al menos un juego en un móvil real.                                                             |
| Los tres motores con `mousemove` (BLOQUE BUSTER y CAÍDA) reciben un `mousemove` emulado tras un toque | Revisar en el paso 8 que el toque en el canvas no mueva la pala ni cambie el apuntado de forma inesperada.             |

## Qué **no** está en este spec

- Habilidades, apuntado, temas y skins de CAÍDA con el dedo.
- Gestos de arrastre sobre el canvas.
- Layout horizontal con controles laterales.
- Adaptación a móvil del resto de la app.
- Juegos simulados.
- Interruptor para mostrar u ocultar los controles.

Cada una de estas cosas, si llega, va en su propio spec.
