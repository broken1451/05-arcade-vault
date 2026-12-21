# SPEC 12 — Traducción del resto de la app (ES/EN)

> **Estado:** aprobado
> **Depende de:** SPEC 11 (aprobado e implementado en la rama `spec-11-juegos-en-ingles-e-i18n`; no se puede empezar hasta que esté cerrado)
> **Fecha:** 2026-12-21
> **Objetivo:** Que el selector ES/EN de la cabecera traduzca toda la app, no solo el reproductor: `/home`, `/games`, `/games/[id]`, `/salon`, `/about`, `/auth`, cabecera, pie, estados de carga, error y 404, con el diccionario de `lib/i18n/` del SPEC 11.

## Por qué existe este spec

El SPEC 11 dejó el selector en la cabecera, pero solo traduce el reproductor y los juegos. Fuera de `/games/[id]/jugar`, elegir `EN` no cambia nada, y eso es confuso. Este spec cierra esa mezcla de idiomas para todo lo que es texto fijo de la interfaz.

Los nombres y descripciones de los juegos vienen de la tabla `games` de Supabase y siguen en español. Cambiarlos exige migración y decidir el modelo de datos, así que quedan para un spec 13. Mientras no exista, `/games` y `/games/[id]` mostrarán el título y la descripción de cada juego en español aunque el resto de la pantalla esté en inglés.

## Alcance

**Dentro:**

- Ampliar `lib/i18n/dictionary.ts` con una sección por pantalla (`nav`, `footer`, `home`, `library`, `gameDetail`, `leaderboard`, `hallOfFame`, `about`, `auth`, `states`). `es` con los textos actuales exactos y `en` con la traducción. TypeScript sigue obligando a que ambos tengan las mismas claves.
- Traducir los textos fijos de: `components/nav.tsx`, `footer.tsx`, `home.tsx`, `library.tsx`, `game-card.tsx`, `game-leaderboard.tsx`, `leaderboard-boundary.tsx`, `leaderboard-frame.tsx`, `catalog-loading.tsx`, `hall-of-fame.tsx`, `about.tsx`, `auth-form.tsx`, `app/error.tsx`, `app/not-found.tsx` y los encabezados y etiquetas de las páginas de `app/`.
- Filtros de categoría (`CATS`): los ids (`TODOS`, `ARCADE`, `PUZZLE`…) no cambian; el texto visible sale del diccionario.
- Etiquetas fijas de la ficha del juego (`1 JUGADOR`, `TECLADO / TÁCTIL`, `RETRO 1985`, `PARTIDAS`, `MEJOR GLOBAL`, `DIFICULTAD`…), si son texto del código y no datos de Supabase.
- Formato numérico por idioma en rankings, catálogo, ficha y salón, con `formatNumber` del SPEC 11 en lugar de `toLocaleString("es-ES")`.
- Formato de fecha por idioma en los rankings. Hoy `lib/data/scores.ts` entrega la fecha ya formateada en `es-ES` y en el servidor; pasa a entregar el valor ISO y se formatea en el cliente según el idioma, con zona UTC fija para que no haya diferencias entre servidor y navegador.
- Formulario de contacto: etiquetas, marcadores, validaciones y mensajes de éxito y error visibles.
- Mensajes visibles del formulario de `/auth` (la sesión sigue simulada).
- Atributos de accesibilidad con texto (`aria-label`, `alt`, `title`) de los componentes migrados.
- Traducir también `Nav` y el pie, que el SPEC 11 dejó en español. El `aria-label` bilingüe del selector se queda como está.

**Fuera de alcance (para otros specs):**

- Nombres y descripciones de `games` en Supabase y cualquier migración (spec 13). Incluye `title`, `short` y `long` de cada juego.
- `<html lang>` dinámico, metadatos (`title`, `description`) y detección del idioma del navegador.
- Correo que se envía con Resend desde `app/about/actions.ts`: sigue en español. Es un mensaje interno para quien administra el sitio.
- Comentarios de código, `README.md`, `CREDITS.md` y mensajes de `console`.
- Más idiomas que ES y EN.
- Cambiar los ids, las rutas y las claves de `localStorage` (incluido `av-lang`).
- Tests automatizados.

## Modelo de datos

No hay tablas ni migraciones. Cambios en el código:

| Elemento            | Dónde                    | Descripción                                                                                                                       |
| ------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Secciones nuevas    | `lib/i18n/dictionary.ts` | Una por pantalla, con funciones para las cadenas con datos, por ejemplo `plays: (n: number) => string`.                           |
| `ScoreRow.date`     | `lib/games.ts`           | Pasa de texto formateado a cadena ISO. El formato por idioma lo hace el componente cliente.                                       |
| `formatDate`        | `lib/i18n/dictionary.ts` | `(iso: string, locale: string) => string`, con zona UTC fija. Se añade `dateLocale` al diccionario o se reutiliza `numberLocale`. |
| Componentes cliente | `components/`            | Los componentes de servidor con texto (`footer`, `catalog-loading`, `leaderboard-frame`, `game-leaderboard`) pasan a cliente.     |

Reglas:

- Los textos que vienen de Supabase (`title`, `short`, `long`, `cat`) no se tocan; solo se traducen las etiquetas que el código añade alrededor.
- Un texto, una clave. Si un texto ya existe en el diccionario del SPEC 11 (por ejemplo `GUEST` o `BACK TO THE VAULT`), se reutiliza.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`, sobre todo lo relativo a Server y Client Components con `cacheComponents` activo. Para cualquier cambio visual, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño neón actual.

1. Inventario: listar todos los textos fijos en español de los archivos del alcance y definir las secciones del diccionario. Rellenar `es` con los textos actuales exactos y `en` con un marcador temporal (`en: es` por sección). Verificación: `npm run build` compila.
2. Traducir `en` completo. Verificación: `npm run build` falla si falta una clave en `en`.
3. Cabecera, pie y estados globales: `nav.tsx`, `footer.tsx`, `app/error.tsx`, `app/not-found.tsx`, `catalog-loading.tsx`. Verificación: cambian de idioma en todas las rutas.
4. `/home`: `home.tsx` completo, con el formato numérico por idioma. Verificación: `/home` entera cambia de idioma sin recargar.
5. Catálogo y ficha: `library.tsx`, `game-card.tsx`, filtros de categoría y la ficha `/games/[id]`. Verificación: las etiquetas cambian y el título y la descripción siguen en español, como indica el alcance.
6. Rankings y salón: `game-leaderboard.tsx`, `leaderboard-boundary.tsx`, `leaderboard-frame.tsx`, `hall-of-fame.tsx`, y el cambio de `ScoreRow.date` a ISO con `formatDate`. Verificación: números y fechas siguen el idioma (`1,000` y `12/21/2026` en inglés; `1.000` y `21/12/2026` en español).
7. `/about` y `/auth`: textos, validaciones y mensajes del formulario. Verificación: se envía el formulario de contacto y se inicia sesión simulada en los dos idiomas.
8. Ejecutar `npm run lint` y `npm run build`. Revisar con `grep -nE "[áéíóúñ¡¿]"` los archivos migrados y confirmar que solo quedan comentarios, mensajes de `console`, el correo de Resend, los datos de Supabase y el bloque `es` del diccionario. Probar todas las rutas en los dos idiomas.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Con `localStorage` limpio, toda la app está en inglés.
- [ ] La consola no muestra errores ni avisos de hidratación en ningún idioma ni en ninguna ruta.
- [ ] `en` y `es` tienen las mismas claves, y TypeScript lo exige.
- [ ] `grep -nE "[áéíóúñ¡¿]"` sobre los archivos migrados solo encuentra lo indicado en el paso 8.
- [ ] Ningún id, ruta, clave de `localStorage` ni columna de Supabase ha cambiado.

**Selector**

- [ ] Al pulsar `ES` o `EN` cambia el texto fijo de todas las rutas: `/home`, `/games`, `/games/[id]`, `/games/[id]/jugar`, `/salon`, `/about`, `/auth`, error y 404.
- [ ] El cambio es inmediato, sin recargar, y se conserva al recargar y al navegar entre rutas.
- [ ] Cabecera y pie cambian de idioma también.

**Contenido**

- [ ] Los filtros de categoría funcionan igual con los ids originales y muestran su texto en el idioma elegido.
- [ ] Números de rankings, catálogo, ficha y salón se formatean como `1,000` en inglés y `1.000` en español.
- [ ] Las fechas de los rankings se muestran en el formato del idioma y son iguales en servidor y navegador.
- [ ] El formulario de contacto, con sus validaciones y mensajes, funciona en los dos idiomas, y el correo enviado sigue en español.
- [ ] El inicio de sesión simulado y sus mensajes funcionan en los dos idiomas.
- [ ] Título y descripción de cada juego siguen en español (dato de Supabase) hasta el spec 13.
- [ ] Guardar una puntuación sigue funcionando y las filas de `scores` no cambian de forma.

## Decisiones tomadas y descartadas

- **Sí:** reutilizar el diccionario, `useLang` y `useMessages` del SPEC 11. **No:** una librería de i18n (`next-intl`, `i18next`), que exige rutas por idioma o cookies y choca con `cacheComponents`.
- **Sí:** `localStorage` y el valor guardado se aplica tras montar, como en el SPEC 11. **No:** cookie ni rutas `/en` y `/es`.
- **Sí:** convertir a cliente los componentes de servidor que tienen texto. **No:** duplicar el texto en el servidor para los dos idiomas.
- **Sí:** `ScoreRow.date` en ISO y formato en el cliente. **No:** formatear la fecha en el servidor, que no conoce el idioma elegido.
- **Sí:** el spec 13 se queda con el catálogo en Supabase. **No:** meter la migración aquí.
- **Sí:** el correo de contacto en español. **No:** traducirlo, porque no lo ve el visitante.

## Preguntas abiertas (resolver antes de aprobar)

1. **Idioma por defecto de toda la app.** El SPEC 11 fijó `en` por defecto, pensando en el reproductor. Con este spec, todo el sitio, hoy en español, se abriría en inglés para quien no haya elegido idioma. ¿Se mantiene `en` o la app pasa a `es` por defecto? Cambiarlo tocaría `DEFAULT_LANG` y los criterios del SPEC 11.
2. **Parpadeo al cargar.** El servidor pinta siempre el idioma por defecto y el guardado se aplica tras montar, así que quien eligió el otro idioma verá un instante el texto por defecto en cada carga. En el reproductor pasaba casi desapercibido, pero en todas las pantallas se notará. Opciones: aceptarlo, ocultar el contenido hasta montar, o pasar a cookie (que obliga a tocar `proxy.ts` y a leer cookies en el layout con `cacheComponents`).
3. **Metadatos y `<html lang>`.** Siguen en español en este spec, así que el buscador y los lectores de pantalla verán `es` aunque la app esté en inglés. ¿Se acepta, o se abre un spec propio?

## Riesgos identificados

| Riesgo                                                                          | Mitigación                                                                                                         |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Mezcla visible: pantalla en inglés con título y descripción de juego en español | Es intencional hasta el spec 13. Se anota en el spec y en la respuesta final.                                      |
| Parpadeo del idioma por defecto al cargar cada página                           | Ver pregunta abierta 2. Medirlo en el navegador antes de aprobar.                                                  |
| Avisos de hidratación al pasar componentes de servidor a cliente                | El servidor pinta siempre `en` y el valor guardado se aplica tras montar. Probar cada ruta con la consola abierta. |
| Quedan cadenas en español sin migrar                                            | `grep -nE "[áéíóúñ¡¿]"` en el paso 8 y claves obligatorias por tipo en `Messages`.                                 |
| El texto inglés desborda botones, tarjetas o la cabecera, sobre todo en móvil   | Revisar cada pantalla en inglés y a 520 px de ancho.                                                               |
| Cambiar `ScoreRow.date` rompe a quien la use ya formateada                      | Buscar todos los usos antes de cambiar el tipo; TypeScript los marcará.                                            |
| Récords y estadísticas de desafío guardados en `localStorage` en otro idioma    | Aceptado: es texto de una marca anterior, se renueva al superarla.                                                 |

## Qué **no** está en este spec

- Nombres y descripciones de `games` en Supabase (spec 13).
- Metadatos, `<html lang>` dinámico y detección del idioma del navegador.
- Correo enviado con Resend.
- Más idiomas que ES y EN.

Cada una de estas cosas, si llega, va en su propio spec.
