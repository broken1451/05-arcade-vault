# SPEC 01 — MVP visual de Arcade Vault (todas las pantallas)

> **Estado:** Implementado
> **Depende de:** ninguna (el estilo base ya vive en `app/globals.css` y las fuentes en `app/layout.tsx`)
> **Fecha:** 2026-12-11
> **Objetivo:** Portar a Next.js App Router las cinco pantallas de `references/templates/` (biblioteca, detalle, reproductor, auth y salón de la fama) como MVP solo visual, sin implementar ningún juego.

## Por qué existe este spec

`references/templates/` es un prototipo en React con Babel en el navegador, enrutado por hash y con datos simulados. El MVP lo lleva a una app real de Next.js 16 con rutas, TypeScript estricto y componentes reutilizables. Se conserva el diseño tal cual, así que el trabajo es de migración y no de rediseño.

## Alcance

**Dentro:**

- Cinco pantallas con rutas reales: biblioteca, detalle de juego, reproductor, auth y salón de la fama.
- Navegación global (`Nav` con menú móvil) y footer, montados en `app/layout.tsx`.
- Datos simulados tipados en `lib/games.ts`: `GAMES`, `CATS`, `PLAYERS` y `seededScores`.
- Sesión simulada con `localStorage` (clave `av_user`) a través de un provider de React.
- Reproductor con arena decorativa, HUD, pausa, puntaje simulado con `setInterval` y modal de fin de juego.
- Guardado de puntuaciones en `localStorage` (clave `av_scores`) desde el modal de fin de juego.
- Página `not-found` para ids de juego inexistentes.
- Verificar que `app/globals.css` cubre todas las clases usadas por las plantillas y completar lo que falte.

**Fuera de alcance (para otros specs):**

- Cualquier juego real: el reproductor solo simula puntaje.
- Backend, base de datos y autenticación real (no hay validación de usuario ni contraseña).
- Login con Google o GitHub: los botones son decorativos.
- Mostrar en el salón o en el detalle las puntuaciones guardadas en `av_scores`. Solo se escriben.
- Tests automatizados (no hay test runner configurado).
- Internacionalización: todo el texto está en español.

## Modelo de datos

```ts
// lib/games.ts
export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type NeonColor = "cyan" | "magenta" | "green" | "yellow";

export interface Game {
  id: string;        // slug de la URL, p. ej. "bloque-buster"
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;     // clase CSS existente en globals.css, p. ej. "cover-bricks"
  color: NeonColor;
  best: number;
  plays: string;     // texto ya formateado, p. ej. "12.4K"
}

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string;      // "DD/MM/2026"
}

// lib/session.tsx
export interface User { name: string }  // MAYÚSCULAS, máx. 10 caracteres

// Guardado en localStorage
// av_user:   User | null
// av_scores: { game: string; score: number; name: string; at: number }[]
```

Convenciones:

- Los 9 juegos y sus textos se copian sin cambios de `references/templates/data.jsx`.
- `seededScores(seed, count)` conserva el algoritmo de la plantilla para que los datos sean deterministas y no causen errores de hidratación.
- Los números se formatean con `toLocaleString("es-ES")`.
- La lectura de `localStorage` ocurre solo en `useEffect`, nunca durante el render del servidor.

## Plan de implementación

1. Crear `lib/games.ts` con los tipos, `GAMES`, `CATS`, `PLAYERS` y `seededScores`. Verificación: `npm run build` compila.
2. Crear `lib/session.tsx` (`"use client"`) con `SessionProvider` y el hook `useSession()` (`user`, `login`, `signOut`, `saveScore`). Hidratar `av_user` en `useEffect`. Envolver `children` con el provider en `app/layout.tsx`.
3. Crear `components/nav.tsx` y `components/footer.tsx`. Usar `next/link` y `usePathname` para el estado activo, con menú móvil. Montarlos en `app/layout.tsx` con `<main className="av-main">`. Verificación: la barra y el footer se ven en `/`.
4. Crear `components/game-card.tsx` y `components/library.tsx` (hero, búsqueda, chips de categoría, grilla, estado vacío). Reemplazar `app/page.tsx` por la biblioteca. Verificación: filtrar por texto y por categoría funciona.
5. Crear `app/juegos/[id]/page.tsx` con el detalle (portada, tags, estadísticas, leaderboard con `seededScores`). Usar `PageProps<"/juegos/[id]">` con `params` asíncrono y `notFound()` si el id no existe. Añadir `app/not-found.tsx`.
6. Crear `components/auth-form.tsx` y `app/auth/page.tsx` (pestañas entrar y crear cuenta, invitado, botones sociales decorativos). Al enviar: `login` y redirección a `/`. Verificación: el nombre aparece en la barra tras iniciar sesión.
7. Crear `components/hall-of-fame.tsx` y `app/salon/page.tsx` (pestañas por juego, podio, tabla y fila "tu mejor marca" si hay sesión).
8. Crear `components/game-player.tsx` y `app/juegos/[id]/jugar/page.tsx` (HUD, pausa, puntaje simulado, nivel, modal de fin con guardado en `av_scores`, jugar de nuevo y volver).
9. Revisar `app/globals.css` contra las clases de `references/templates/styles.css` y copiar solo las que falten. Ejecutar `npm run lint` y `npm run build` sin errores.

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`.

## Criterios de aceptación

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] Existen las rutas `/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/auth` y `/salon`, y cada una renderiza sin errores en la consola del navegador.
- [ ] `/` muestra los 9 juegos y la búsqueda por nombre filtra la grilla sin distinguir mayúsculas.
- [ ] Al elegir una categoría en `/` solo se ven los juegos de esa categoría. "TODOS" los muestra todos.
- [ ] Una búsqueda sin coincidencias muestra "NO HAY RESULTADOS".
- [ ] Pulsar una tarjeta o su botón JUGAR navega a `/juegos/[id]` del juego correcto.
- [ ] `/juegos/[id]` muestra descripción, estadísticas y un leaderboard de 10 filas.
- [ ] `/juegos/inexistente` muestra la página not-found.
- [ ] "JUGAR AHORA" lleva a `/juegos/[id]/jugar`.
- [ ] En el reproductor el puntaje sube solo mientras no esté en pausa y se detiene con PAUSA.
- [ ] Pulsar FIN abre el modal con la puntuación final.
- [ ] Guardar en el modal añade una entrada a `localStorage["av_scores"]` y muestra "PUNTUACIÓN GUARDADA".
- [ ] "JUGAR DE NUEVO" reinicia puntaje, vidas y nivel.
- [ ] Iniciar sesión en `/auth` guarda `av_user`, redirige a `/` y la barra muestra el nombre en mayúsculas (máx. 10 caracteres).
- [ ] "JUGAR COMO INVITADO" redirige a `/` sin guardar usuario.
- [ ] Pulsar el nombre de usuario en la barra cierra la sesión y borra `av_user`.
- [ ] Recargar la página conserva la sesión.
- [ ] `/salon` muestra podio, tabla de 12 filas y pestañas por juego, y cambiar de pestaña cambia los datos.
- [ ] La fila "tu mejor marca" aparece en `/salon` solo con sesión iniciada.
- [ ] A 375 px de ancho aparece el botón hamburguesa y el panel móvil abre y cierra.
- [ ] El enlace activo de la barra está resaltado en cada ruta, incluidas `/juegos/[id]` y `/juegos/[id]/jugar` para "Biblioteca".
- [ ] La consola no muestra errores de hidratación al cargar cada ruta.

## Decisiones tomadas y descartadas

- **Sí:** rutas reales de App Router. Las URLs son enlazables y es lo idiomático. **No:** una sola página con hash y `useState` como la plantilla.
- **Sí:** slug `/juegos/[id]` y `/juegos/[id]/jugar`, en español como el resto de la UI. **No:** `/games/...`.
- **Sí:** reutilizar el CSS ya portado en `app/globals.css`, con clases globales como en la plantilla. **No:** reescribir a utilidades de Tailwind, por el costo y el riesgo de divergir del diseño.
- **Sí:** login simulado con `localStorage` (`av_user`, `av_scores`), igual que la plantilla. **No:** backend real, porque excede un MVP visual y va en otro spec.
- **Sí:** reproductor con puntaje simulado, para probar el flujo completo sin ningún juego. **No:** arena estática sin modal.
- **Sí:** server components por defecto, y `"use client"` solo donde hay estado o `localStorage` (nav, biblioteca, auth, salón, reproductor, provider).
- **Sí:** datos tipados en `lib/games.ts`, importables desde server y client. **No:** exponerlos con `window.*` como la plantilla.
- **No:** mostrar `av_scores` en el salón, para no mezclar datos simulados y reales sin diseño definido.

## Riesgos identificados

| Riesgo | Mitigación |
| ------ | ---------- |
| Error de hidratación al leer `localStorage` | Leer solo dentro de `useEffect`. El estado inicial del usuario es `null`. |
| `localStorage` no disponible (modo privado) | Envolver lecturas y escrituras en `try/catch`, como en la plantilla. La app sigue funcionando sin persistir. |
| Next.js 16 cambia APIs (`params` asíncrono, tipos globales) | Leer `node_modules/next/dist/docs/` antes de cada página y usar `PageProps<...>`. |
| Faltan clases CSS respecto a `styles.css` | El paso 9 compara ambos archivos y completa lo que falte. |
| `Math.random` en el reproductor | Usarlo solo dentro de efectos del cliente, nunca durante el render. |

## Qué **no** está en este spec

- Ningún juego real, ni siquiera uno.
- Backend, base de datos o autenticación real.
- OAuth con Google o GitHub.
- Mostrar las puntuaciones guardadas del usuario en el salón o en el detalle.
- Tests automatizados.

Cada una de estas cosas, si llega, va en su propio spec.
