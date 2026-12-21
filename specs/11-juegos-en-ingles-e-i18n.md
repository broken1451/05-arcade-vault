# SPEC 11 — Juegos en inglés y selector de idioma ES/EN

> **Estado:** aprobado
> **Depende de:** SPEC 05, SPEC 07, SPEC 08, SPEC 09, SPEC 10
> **Fecha:** 2026-12-21
> **Objetivo:** Añadir un diccionario ES/EN con selector en la cabecera, con inglés por defecto, y traducir por completo lo que se ve en `/games/[id]/jugar` (reproductor, controles, motores y extras de CAÍDA).

## Por qué existe este spec

Hoy todo el texto del reproductor y de los motores está escrito en español dentro de los componentes, del registro y de los motores. La petición original era que "los juegos sean en inglés". Al aclararla se pidió además un selector ES/EN y, a la larga, toda la app en dos idiomas. Eso toca más de tres áreas (reproductor, motores, resto de la app y catálogo en Supabase), así que se parte en tres specs:

1. **SPEC 11 (este):** infraestructura i18n, selector y traducción de los juegos.
2. **Spec futuro:** el resto de la app (`/home`, `/games`, `/salon`, `/about`, `/auth`, cabecera y pie), usando el diccionario de este spec.
3. **Spec futuro:** nombres y descripciones de `games` en Supabase, que exige migración y decidir si van en columnas por idioma o en una tabla de traducciones.

Mientras no existan los specs 2 y 3, la app queda mezclada a propósito: el reproductor sigue el idioma elegido y el resto sigue en español.

## Alcance

**Dentro:**

- Diccionario tipado con dos idiomas, `es` y `en`, en `lib/i18n/`. `en` es el idioma por defecto.
- Selector ES/EN en la cabecera global, visible en toda la app. Solo afecta, de momento, a los textos del reproductor y de los juegos.
- Preferencia `av-lang` en `localStorage`, con el mismo mecanismo que el resto de preferencias de `components/games/preferences.ts`.
- Traducción de `components/game-player.tsx`: etiquetas del HUD, botones de pausa y reanudar, mensajes de pausa, modal de fin de partida, estados de guardado, campo de nombre y errores visibles.
- Traducción de `components/games/game-start.tsx`, `caida-options.tsx` y `skin-picker.tsx`: pantalla de inicio, desplegables de desafío, sonido y volumen, y selector de skin.
- Traducción de `components/games/preferences.ts`: nombres de temas de pantalla (Arcade, Claro, LCD, Ámbar, Ocaso) y de skins (Clásico, Neón, Retro, Pastel, Píxel).
- Traducción del registro `components/games/registry.ts`: título, `startPrompt`, `credit` y acciones y teclas de los controles (`Espacio`, `Ratón`, `Clic`, etc.).
- Traducción de los textos visibles de los motores: `lib/caida/` (`challenges.ts`, `powerups.ts`, `abilities.ts`, `render.ts`, `engine.ts`, `skins.ts`), `lib/asteroids/`, `lib/bloque-buster/` y `lib/serpentina/`.
- Nombres de los juegos en pantalla, solo en el reproductor: `SNAKE`, `BLOCK BUSTER`, `ASTEROIDS` y `DROP`.
- Formato numérico del reproductor según el idioma: `en-US` en inglés y `es-ES` en español.
- Los juegos simulados heredan el inglés porque comparten el reproductor.

**Fuera de alcance (para otros specs):**

- Resto de la app: `/home`, `/games`, `/games/[id]`, `/salon`, `/about`, `/auth`, cabecera (menos el selector), pie y página de error.
- Nombres y descripciones del catálogo en Supabase y cualquier migración.
- Traducir los ids, las rutas y las claves de `localStorage`.
- Cambiar `<html lang>`, que sigue fijo en `es`.
- Metadatos (`title`, `description`) y textos de `README.md`, `CREDITS.md`, comentarios de código y mensajes de `console` (siguen en español).
- Cambio de idioma en vivo dentro del canvas con una partida en curso.
- Detectar el idioma del navegador y más idiomas que ES y EN.
- Formato de números en rankings y catálogo (siguen en `es-ES` hasta el spec 2).
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas ni migraciones. Solo hay estructuras nuevas en el código.

| Elemento           | Dónde                             | Descripción                                                                                                               |
| ------------------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `Lang`             | `lib/i18n/dictionary.ts`          | `"en" \| "es"`.                                                                                                           |
| `Messages`         | `lib/i18n/dictionary.ts`          | Forma del diccionario, derivada de `es`. Las cadenas con datos son funciones, por ejemplo `lines: (n: number) => string`. |
| `MESSAGES`         | `lib/i18n/dictionary.ts`          | `Record<Lang, Messages>`. TypeScript obliga a que `en` tenga las mismas claves que `es`.                                  |
| `useLang`          | `components/games/preferences.ts` | Devuelve `[lang, setLang]`. Preferencia `av-lang` con `"en"` por defecto.                                                 |
| `GameOptions.lang` | `lib/engine.ts`                   | Campo opcional nuevo: `lang?: Lang`, por defecto `"en"`.                                                                  |

Reglas del diccionario:

- Los ids (`timeattack`, `bomb`, `classic`…) no cambian. El texto va en el diccionario indexado por id.
- Los textos de canvas y de DOM salen del mismo diccionario, sin duplicar cadenas.
- `usePreference` se exporta de `components/games/preferences.ts` para que `useLang` y el selector lo usen.
- El servidor pinta siempre `en`, y el valor guardado se aplica tras montar. Es el comportamiento actual de `usePreference`, así que no hay avisos de hidratación.

### Registro

`RealGame` deja de guardar los textos en claro. Conserva `create`, `hud` y `extras`, y los textos pasan al diccionario, por clave de juego.

| Campo                        | Antes                              | Después                                                                 |
| ---------------------------- | ---------------------------------- | ----------------------------------------------------------------------- |
| `title`                      | `"SERPENTINA"`                     | Diccionario: `SNAKE`                                                    |
| `startPrompt`                | `"PULSA ESPACIO PARA EMPEZAR"`     | Diccionario: `PRESS SPACE TO START`                                     |
| `controls[].action` y `keys` | `"Mover"`, `"Espacio"`, `"Ratón"`… | Diccionario: `Move`, `Space`, `Mouse`…                                  |
| `credit`                     | `"Sprites: Petraheim"`             | Diccionario. El texto de los dos créditos actuales no cambia en inglés. |

Los símbolos de teclas (`←`, `P`, `Esc`, `WASD`) no se traducen.

### Nombres y textos fijos

| `id`            | ES (actual)   | EN           |
| --------------- | ------------- | ------------ |
| `asteroides`    | ASTEROIDES    | ASTEROIDS    |
| `caida`         | CAÍDA         | DROP         |
| `bloque-buster` | BLOQUE BUSTER | BLOCK BUSTER |
| `serpentina`    | SERPENTINA    | SNAKE        |

| ES (actual)                  | EN                     |
| ---------------------------- | ---------------------- |
| `PULSA ESPACIO PARA EMPEZAR` | `PRESS SPACE TO START` |
| `PAUSA` / `REANUDAR`         | `PAUSE` / `RESUME`     |
| `FIN DEL JUEGO`              | `GAME OVER`            |
| `¡VICTORIA!` / `DERROTA`     | `VICTORY!` / `DEFEAT`  |
| `GUARDAR PUNTUACIÓN`         | `SAVE SCORE`           |
| `INVITADO`                   | `GUEST`                |

El resto de cadenas del reproductor y de CAÍDA se traducen siguiendo el mismo criterio, con mayúsculas donde hoy las hay. El nombre por defecto `GUEST` se guarda tal cual en `scores.name` si el usuario no lo cambia, y respeta el límite de 1 a 10 caracteres.

### Motores

- El reproductor pasa `lang` en `GameOptions` al crear el motor. El motor lee el diccionario una sola vez, al crearse.
- Cambiar de idioma con el reproductor abierto actualiza al instante el DOM de la app (HUD, botones, modal). El canvas usa el idioma que tenía el motor al crearse, y se actualiza la próxima vez que se crea.
- `lib/engine.ts` documenta `lang` en `GameOptions`. Los motores sin texto de canvas (BLOCK BUSTER y SNAKE) lo aceptan y no lo usan.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz del selector, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño neón actual.

1. Crear `lib/i18n/dictionary.ts` con `Lang`, `Messages` y `MESSAGES`, y rellenar `es` con los textos actuales exactos. Exportar `usePreference` en `components/games/preferences.ts` y añadir `useLang`. Verificación: `npm run build` compila y el diccionario `es` contiene todos los textos que hoy están en el código.
2. Rellenar `en` con la traducción completa. Verificación: `npm run build` falla si falta alguna clave en `en`.
3. Añadir el selector ES/EN a `components/nav.tsx` (componente cliente nuevo, con su estilo en `app/globals.css`). Verificación: el selector aparece en todas las rutas, cambia de idioma y el valor sobrevive a recargar la página.
4. Migrar `components/game-player.tsx`, `components/games/game-start.tsx`, `caida-options.tsx`, `skin-picker.tsx`, `preferences.ts` y `registry.ts` al diccionario, con el formato numérico según idioma. Verificación: `/games/serpentina/jugar` se ve en inglés de la pantalla de inicio al modal de fin y vuelve a español con el selector.
5. Añadir `lang` a `GameOptions` en `lib/engine.ts` y pasarlo desde el reproductor al crear el motor. Verificación: `npm run build` compila.
6. Migrar los motores al diccionario: `lib/asteroids/` (`engine.ts` y `skins.ts`), `lib/bloque-buster/skins.ts`, `lib/serpentina/skins.ts` y `lib/caida/` (`challenges.ts`, `powerups.ts`, `abilities.ts`, `render.ts`, `engine.ts`, `skins.ts`). Verificación: una partida de CAÍDA con desafío, power-up y habilidad se ve entera en inglés.
7. Ejecutar `npm run lint` y `npm run build`. Revisar con `grep -nE "[áéíóúñ¡¿]"` los archivos migrados y confirmar que solo quedan comentarios, mensajes de `console` y el bloque `es` del diccionario. Probar en el navegador los cuatro juegos reales y un juego simulado en los dos idiomas.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Con `localStorage` limpio, el reproductor está en inglés.
- [ ] La consola no muestra errores ni avisos de hidratación en ningún idioma.
- [ ] `grep -nE "[áéíóúñ¡¿]"` sobre los archivos migrados solo encuentra comentarios, mensajes de `console` y el bloque `es` del diccionario.
- [ ] `en` y `es` tienen las mismas claves, y TypeScript lo exige.
- [ ] Ningún id, ruta ni clave de `localStorage` ha cambiado.
- [ ] El resto de la app (home, catálogo, rankings, about, auth, nav y pie) sigue en español, salvo el selector.

**Selector**

- [ ] El selector ES/EN aparece en la cabecera de todas las rutas.
- [ ] Elegir un idioma lo guarda en `av-lang` y se conserva al recargar.
- [ ] Cambiar el idioma dentro de `/games/[id]/jugar` actualiza al instante HUD, botones, modal y pantalla de inicio.
- [ ] Si `localStorage` no está disponible, el selector funciona hasta recargar la pestaña.

**Juegos**

- [ ] Los títulos en el reproductor son `ASTEROIDS`, `DROP`, `BLOCK BUSTER` y `SNAKE`, y las rutas siguen siendo las mismas.
- [ ] La pantalla de inicio de cada juego real muestra título, controles (`Space`, `Mouse`, `Click`…), crédito y `PRESS SPACE TO START` en inglés.
- [ ] El HUD, el botón de pausa, el mensaje de pausa y el modal muestran `GAME OVER`, `VICTORY!` o `DEFEAT` en inglés.
- [ ] Guardar una puntuación muestra los estados y errores en inglés, y el nombre por defecto es `GUEST`.
- [ ] Las puntuaciones del reproductor y del modal se formatean como `1,000` en inglés y `1.000` en español.
- [ ] En CAÍDA, desafíos, niveles, power-ups, habilidades, avisos y textos del canvas están en inglés.
- [ ] En ASTEROIDS, los textos del canvas están en inglés.
- [ ] Los temas de pantalla y los skins de los cuatro juegos muestran nombres en el idioma elegido.
- [ ] Con el idioma cambiado a mitad de partida, la partida sigue sin reiniciarse ni perder estado y el canvas conserva el idioma con el que se creó.
- [ ] Al salir y volver al reproductor, el canvas usa el idioma elegido.
- [ ] Los juegos simulados muestran el reproductor en inglés.
- [ ] El modal de fin y el guardado siguen funcionando, y las filas de `scores` no cambian de forma.

## Decisiones tomadas y descartadas

- **Sí:** dividir en tres specs (juegos, resto de la app y catálogo). **No:** un único spec con toda la app, que incluiría migración y modelo de datos.
- **Sí:** diccionario con selector ES/EN. **No:** reemplazo directo del español, que impediría recuperarlo.
- **Sí:** inglés por defecto. **No:** español ni idioma del navegador, que arriesga avisos de hidratación.
- **Sí:** `localStorage` con `usePreference`, el patrón del proyecto. **No:** cookie, que obligaría a tocar `proxy.ts` y a leer cookies en el layout con `cacheComponents`.
- **Sí:** selector en la cabecera global, aunque de momento solo afecte a los juegos. **No:** esconderlo en el reproductor ni en una pantalla de ajustes que no existe.
- **Sí:** el motor fija el idioma al crearse. **No:** cambio en vivo en el canvas, que exige re-leer el idioma en cada fotograma y añade riesgo de fugas.
- **Sí:** nombres `SNAKE`, `BLOCK BUSTER`, `ASTEROIDS` y `DROP` en el reproductor, con los mismos ids. **No:** `FALL` para CAÍDA, que no sugiere el Tetris.
- **Sí:** formato numérico por idioma solo en el reproductor. **No:** tocar los rankings y el catálogo, que son del spec 2.
- **Sí:** cabecera y pie en español hasta el spec 2, sin traducir. **No:** invadir el alcance del spec 2.
- **Sí:** `<html lang>` fijo en `es`. **No:** hacerlo dinámico, que exige leer el idioma en el servidor.
- **Sí:** nombres de archivos y de claves de este spec como propuesta. Se pueden renombrar al implementar si el código lo pide, sin cambiar el comportamiento.

## Riesgos identificados

| Riesgo                                                                                                   | Mitigación                                                                                                                  |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Mezcla de idiomas visible: cabecera y catálogo en español, reproductor en inglés                         | Es intencional hasta los specs 2 y 3. Se anota en el spec y en la respuesta final.                                          |
| Quedan cadenas en español sin migrar                                                                     | `grep -nE "[áéíóúñ¡¿]"` sobre los archivos migrados en el paso 7, y claves obligatorias por tipo en `Messages`.             |
| Las cadenas de CAÍDA con datos (`text`, `result`, `label`) pierden información al moverse al diccionario | Convertirlas en funciones del diccionario con los mismos parámetros y comprobar cada desafío y power-up en el navegador.    |
| El texto inglés es más largo y desborda botones, canvas o paneles                                        | Revisar visualmente los cuatro juegos en inglés, sobre todo `render.ts` de CAÍDA y los controles con `controls.length > 6`. |
| El cambio de idioma rompe el estado de una partida en curso                                              | El motor solo lee el idioma al crearse y el selector solo cambia el DOM. Probar un cambio a mitad de partida.               |
| `GUEST` se guarda en `scores.name` y mezcla nombres entre idiomas                                        | Aceptado: es un valor por defecto editable y respeta el límite de 10 caracteres.                                            |
| `localStorage` no disponible                                                                             | `usePreference` ya cae a memoria.                                                                                           |

## Qué **no** está en este spec

- Traducir home, catálogo, rankings, about, auth, cabecera y pie.
- Nombres y descripciones del catálogo en Supabase.
- `<html lang>` dinámico, metadatos y detección del idioma del navegador.
- Más idiomas que ES y EN.
- Cambio de idioma en vivo dentro del canvas.

Cada una de estas cosas, si llega, va en su propio spec.
