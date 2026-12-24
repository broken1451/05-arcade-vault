# SPEC 17 — Gamepad MK-II en móvil, tableta y pantallas pequeñas

> **Estado:** aprobado
> **Depende de:** SPEC 13 (controles táctiles para jugar en móvil)
> **Fecha:** 2026-12-24
> **Objetivo:** Sustituir el aspecto del mando táctil por el diseño "Gamepad MK-II" de `references/gamepad-assets/` en todos los juegos reales, actuales y futuros, sin perder ninguna acción, y mostrarlo también en ventanas pequeñas.

## Por qué existe este spec

El SPEC 13 dejó un mando que funciona (`components/games/touch-controls.tsx`), con botones sueltos bajo el canvas. `references/gamepad-assets/` define un mando con carcasa, D-pad con gema central y botones A y B en neón. Este spec cambia la apariencia y la forma del mando, conserva su lógica de pulsaciones y lo amplía a las ventanas estrechas de escritorio.

Referencia visual: `references/gamepad-assets/gamepad.html` y `gamepad-neon.png`. Es material de consulta: no se edita ni se importa desde la app.

## Alcance

**Dentro:**

- Rediseño de `components/games/touch-controls.tsx` según el MK-II: carcasa con borde interior y textura de puntos, D-pad en cruz con triángulos SVG y gema central pulsante, y botones de acción redondos con letra.
- Misma forma en todos los juegos: D-pad a la izquierda, B y A a la derecha. Los botones que un juego no usa se ven atenuados y no responden.
- Tercer botón C (verde, más pequeño), que solo aparece en los juegos que lo usan. Hoy, solo CAÍDA.
- Botón PAUSA / REANUDAR dentro de la carcasa, en el centro. Si no cabe entre el D-pad y los botones, va centrado en una fila inferior de la carcasa.
- Reparto de acciones, igual que el actual:

  | Juego         | D-pad                  | A           | B          | C             |
  | ------------- | ---------------------- | ----------- | ---------- | ------------- |
  | ASTEROIDES    | ◀ ▶ (girar)            | disparar    | propulsor  | —             |
  | BLOQUE BUSTER | ◀ ▶                    | lanzar bola | atenuado   | —             |
  | SERPENTINA    | ▲ ▼ ◀ ▶                | atenuado    | atenuado   | —             |
  | INVASORES     | ◀ ▶                    | disparar    | atenuado   | —             |
  | RANARIA       | ▲ ▼ ◀ ▶                | salto largo | atenuado   | —             |
  | CAÍDA         | ◀ ▶ ▼ (con repetición) | girar       | caída dura | guardar pieza |

- Mostrar el mando con `@media (pointer: coarse), (max-width: 620px)`: teléfonos y tabletas táctiles, y cualquier ventana de 620 px de ancho o menos, aunque se use con ratón.
- La misma condición gobierna la parte alta compacta, el aviso "TOCA PARA EMPEZAR" y el arranque con un toque o clic en `components/games/game-start.tsx`.
- Los juegos nuevos reciben el mando solo con declarar `touch` en `components/games/registry.ts`, que ya es obligatorio. Se documenta en `.agents/skills/nuevo-juego/integracion.md`.
- Actualizar `CLAUDE.md` y `.claude/agents/mobile-porter.md`, que hoy dicen o suponen que el mando no aparece en escritorio.
- Se usan las variables de color y las fuentes de `app/globals.css`. Animaciones desactivadas con `prefers-reduced-motion`.
- Diseño con `/frontend-design`, según `CLAUDE.md`.

**Fuera de alcance (para otros specs):**

- Habilidades y modo de apuntado de CAÍDA, y botón de silencio.
- Iluminar el mando al pulsar el teclado, y el mapa de teclas Z/J y X/K de `gamepad.html`.
- Modo horizontal con el mando a los lados. Solo se garantiza el vertical.
- Juegos simulados (`gloton`, `duelo-pixel`): no tienen motor.
- Interruptor para mostrar u ocultar el mando, vibración y gestos sobre el canvas.
- Cambios en los motores, en `lib/engine.ts`, en Supabase o en el guardado de puntuaciones.
- Adaptación del resto de rutas de la app.
- Tests automatizados.

## Modelo de datos

No hay tablas ni migraciones. En `components/games/registry.ts`, `TouchButton` pierde el campo `glyph`: el D-pad dibuja triángulos según `area`, y los botones de acción muestran la letra de su `area`.

```ts
export interface TouchButton {
  code: string; // e.code que emite
  labelKey: keyof Messages["touch"]["buttons"]; // aria-label
  repeat?: boolean; // repite `keydown` mientras esté pulsado
  area: "up" | "down" | "left" | "right" | "a" | "b" | "c"; // hueco del mando
}
```

`RealGame.touch` sigue siendo `TouchButton[]`. El componente dibuja siempre los huecos `up`, `down`, `left`, `right`, `a` y `b`, deshabilitados si ningún botón los declara, y `c` solo si está declarado.

No hacen falta textos nuevos en `lib/i18n/dictionary.ts`.

Se conserva sin cambios de comportamiento la lógica actual del componente: `keydown` / `keyup` sintéticos sobre `window`, captura de puntero, varios dedos, repetición, soltar al salir del botón y liberar todo al pausar, perder el foco y desmontar.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. El hook `.claude/hooks/format-and-lint.sh` elimina las líneas en blanco de TS/JS/CSS al guardar.

1. **Marcado del mando.** En `touch-controls.tsx`, dibujar la carcasa, el D-pad (SVG y gema), los huecos de acción y PAUSA, incluidos los deshabilitados, sin tocar la lógica de pulsaciones. Quitar `glyph` de `registry.ts`. Verificación: `npm run lint` y `npm run build`; en táctil los seis juegos siguen respondiendo.
2. **Estilos MK-II.** En `app/globals.css`, sustituir el bloque del mando por el de la referencia, adaptado a las variables del proyecto: estados pulsado (`data-held`) y atenuado, A magenta, B cian y C verde. Verificación: comparar a 390×844 con `gamepad-neon.png`.
3. **Ajuste de tamaños.** Encajar canvas y mando en vertical, revisando el cálculo de `max-width` de `.av-player .crt`. Verificación: a 390×844 y a 360×740 se ven completos a la vez, sin desbordamiento horizontal, en los seis juegos.
4. **Pantallas pequeñas.** Cambiar la condición a `(pointer: coarse), (max-width: 620px)` en CSS y en `onTap` de `game-start.tsx`. La regla `.av-player canvas { pointer-events: none }` se queda solo en `(pointer: coarse)`, para que el ratón siga moviendo la pala de BLOQUE BUSTER en una ventana estrecha. Verificación: en escritorio, al estrechar la ventana aparece el mando y al ensancharla desaparece; teclado y ratón funcionan en ambos casos.
5. **Documentación para juegos nuevos.** Añadir a `integracion.md` la sección del mando (huecos disponibles, qué es obligatorio y qué pasa con los que no se usan), y actualizar `CLAUDE.md` y `mobile-porter.md`. Si `.claude/agents/game-jam.md` no remite a `integracion.md`, añadir allí la misma regla. Verificación: siguiendo solo `integracion.md` se sabe cómo declarar el mando de un juego nuevo.
6. **Cierre.** Probar los seis juegos con emulación táctil (Playwright, `hasTouch` e `isMobile`): empezar, mover, usar cada acción, pausar, reanudar y perder. Comprobar escritorio ancho y estrecho, `npm run lint`, `npm run build`, consola limpia y al menos un juego en un móvil real.

## Criterios de aceptación

- [ ] En los seis juegos reales, en táctil, el mando muestra la carcasa, el D-pad con gema y los botones A y B del MK-II.
- [ ] Cada juego responde según la tabla de reparto de este spec.
- [ ] Los botones no usados se ven atenuados, no emiten ninguna tecla y los lectores de pantalla no los ofrecen como activos.
- [ ] El botón C aparece solo en CAÍDA.
- [ ] PAUSA / REANUDAR está dentro del mando y responde aunque haya otro botón pulsado.
- [ ] CAÍDA conserva la repetición al mantener ◀, ▶ y ▼.
- [ ] ASTEROIDES permite girar y disparar a la vez con dos dedos.
- [ ] Al pausar, terminar, cambiar de pestaña o salir de la ruta no queda ninguna tecla pegada.
- [ ] En un PC con la ventana de más de 620 px el mando no aparece; con 620 px o menos aparece y se puede usar con el ratón.
- [ ] En una ventana estrecha de escritorio, el teclado funciona y la pala de BLOQUE BUSTER sigue al ratón.
- [ ] A 390×844 y a 360×740 el canvas y el mando caben a la vez, sin desbordamiento horizontal.
- [ ] Cada botón mide al menos 48×48 px, salvo las flechas del D-pad en pantallas de 620 px o menos, que miden 46×46 px como en la referencia. Todos los activos tienen `aria-label` en ES y EN.
- [ ] Un juego nuevo con `touch` declarado muestra el mando sin tocar el componente ni el CSS.
- [ ] Con `prefers-reduced-motion` la gema no se anima.
- [ ] `npm run lint` y `npm run build` terminan sin errores y la consola no muestra errores ni avisos de hidratación.

## Decisiones tomadas y descartadas

- **Sí:** rediseñar el mando actual conservando su lógica. **No:** reescribirlo desde `gamepad.html`; su script solo cambia clases y no envía teclas.
- **Sí:** mantener las acciones que ya ofrece el mando en cada juego. **No:** añadir silencio, habilidades o apuntado.
- **Sí:** forma fija con botones atenuados. **No:** ocultar los que no se usan.
- **Sí:** botón C para CAÍDA, con A girar y B caída dura como hoy. **No:** pasar el giro a ▲.
- **Sí:** PAUSA en el centro del mando. **No:** dejarla solo en la parte alta.
- **Sí:** táctil o ancho de 620 px o menos (el corte de la referencia). **No:** solo táctil; cambia la decisión del SPEC 13 de no mostrar el mando en un PC.
- **Sí:** solo CSS para mostrar u ocultar. **No:** detección por JavaScript en el render, que provocaría diferencias de hidratación.

## Riesgos identificados

| Riesgo                                                                                          | Mitigación                                                                                           |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| La carcasa es más alta y ancha que el mando actual y deja el canvas pequeño o desborda a 360 px | Paso 3; reducir márgenes de la carcasa antes que el tamaño de los botones, y PAUSA en fila inferior. |
| Con letras en vez de símbolos, el jugador no sabe qué hace A o B                                | Aceptado por fidelidad a la referencia. Si molesta, se añade una leyenda en otro spec.               |
| `:hover` y `:active` de la referencia dejan botones "encendidos" en táctil                      | El estado pulsado depende solo de `data-held`; `:hover` solo con `(hover: hover)`.                   |
| Al cambiar la condición de visibilidad, el CSS y `game-start.tsx` se desincronizan              | Usar la misma media query en ambos y probarlo en el paso 4.                                          |
| La emulación no reproduce del todo Safari en iOS                                                | El paso 6 exige una prueba en un móvil real.                                                         |
