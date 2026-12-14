# SPEC 02 — Home de Arcade Vault y biblioteca en /games

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-14
> **Objetivo:** Poner en `/` el Home de `references/templates/home-about/home.jsx`, mover la biblioteca y sus rutas a `/games`, y añadir al menú "Acerca de" con una página provisional.

## Por qué existe este spec

El SPEC 01 dejó la biblioteca en `/`. Ahora hay una plantilla de landing (`home.jsx`) que debe ser la página principal, así que la biblioteca pasa a `/games`. La plantilla también incluye una pantalla "Acerca de" (`about.jsx`), de la que aquí solo se toma la opción del menú.

## Alcance

**Dentro:**

- Home en `/` portado de `home.jsx`, con todas sus secciones y textos sin cambios: hero con siluetas, "¿Por qué Arcade Vault?", juegos disponibles, estadísticas, actividad en vivo, precios con preguntas frecuentes y CTA final.
- Animación de aparición al hacer scroll (`.reveal` con `IntersectionObserver`).
- Biblioteca en `/games`, detalle en `/games/[id]` y reproductor en `/games/[id]/jugar`.
- Menú (escritorio y móvil): Inicio · Games · Salón de la Fama · Acerca de.
- Página `/about` con solo el título y un aviso "PRÓXIMAMENTE".
- Actualizar los enlaces internos que hoy apuntan a la biblioteca o a `/juegos`.
- Copiar a `app/globals.css` los estilos del Home que faltan, desde `references/templates/home-about/styles.css`.

**Fuera de alcance (para otros specs):**

- El contenido de `about.jsx` (textos, secciones y estilos propios de esa pantalla).
- Datos reales en estadísticas, actividad en vivo, top de jugadores o precios.
- Redirecciones desde las URLs antiguas `/juegos/...`.
- Cambios de diseño en biblioteca, detalle, reproductor, auth y salón.
- Juegos reales, backend y autenticación real.

## Modelo de datos

No hay estructuras persistidas nuevas ni cambios en `localStorage`.

- Las tarjetas del Home salen de `GAMES.slice(0, 6)` de `lib/games.ts`.
- Los datos simulados propios del Home (características, estadísticas, últimas puntuaciones, top de jugadores y preguntas frecuentes) son constantes en el módulo del componente Home, copiadas de `home.jsx`.

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño de la plantilla.

1. Mover la biblioteca a `app/games/page.tsx`, y `app/juegos/[id]/` a `app/games/[id]/`, actualizando los tipos `PageProps<"/games/[id]">` y `PageProps<"/games/[id]/jugar">`. Dejar `app/page.tsx` provisionalmente con una redirección a `/games`. Actualizar los enlaces en `components/game-card.tsx`, `components/game-player.tsx`, `components/hall-of-fame.tsx`, `app/games/[id]/page.tsx` y `app/not-found.tsx` para que "volver al vault/biblioteca" vaya a `/games`. Verificación: se navega biblioteca → detalle → reproductor.
2. Actualizar `components/nav.tsx`: añadir "Inicio" (`/`), renombrar "Biblioteca" a "Games" (`/games`) y añadir "Acerca de" (`/about`), en el menú de escritorio y en el móvil, con su estado activo. El logo sigue apuntando a `/`. Crear en el mismo paso `app/about/page.tsx` con el aviso "PRÓXIMAMENTE". Verificación: los cuatro enlaces navegan y se resaltan.
3. Copiar a `app/globals.css` las reglas del Home que faltan (`home-*`, `silo`, `reveal`, `section-*`, `feature-*`, `mini-*`, `stats-*`, `activity-*`, `ticker`, `tick-*`, `top-*`, `tp-*`, `pricing-*`, `price-*`, `pc-*`, `faq-*`, `final-*`), con sus animaciones y media queries. No copiar las reglas exclusivas de "Acerca de" ni duplicar clases ya existentes.
4. Crear `components/home.tsx` (con sus piezas: siluetas, iconos, mini tarjeta y efecto de aparición) y renderizarlo en `app/page.tsx` en lugar de la redirección. Los botones navegan así: "Explorar juegos", "Ver todos los juegos" e "Insertar moneda" → `/games`; "Crear cuenta" y "Empezar gratis" → `/auth`; "Ver salón" → `/salon`; cada mini tarjeta → `/games/[id]`.
5. Ejecutar `npm run lint` y `npm run build`, y revisar `/` en escritorio y a 375 px.

## Criterios de aceptación

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `/` muestra, en este orden: hero, "¿Por qué Arcade Vault?" (4 tarjetas), juegos disponibles (6 tarjetas), estadísticas, actividad en vivo, precios con preguntas frecuentes y CTA final.
- [ ] Las secciones bajo el hero aparecen al hacer scroll.
- [ ] Cada botón y mini tarjeta del Home navega al destino indicado en el paso 4.
- [ ] `/games` muestra los 8 juegos, y la búsqueda y el filtro por categoría siguen funcionando.
- [ ] `/games/[id]` y `/games/[id]/jugar` funcionan, y un id inexistente muestra la página not-found.
- [ ] `/juegos/bloque-buster` muestra la página not-found.
- [ ] No queda ninguna referencia a `/juegos` en `app/`, `components/` ni `lib/`.
- [ ] "VOLVER AL VAULT" y "VOLVER A LA BIBLIOTECA" llevan a `/games`.
- [ ] El menú muestra Inicio, Games, Salón de la Fama y Acerca de, en escritorio y en el panel móvil.
- [ ] El enlace activo es el correcto en `/`, `/games`, `/games/[id]`, `/salon` y `/about`.
- [ ] `/about` muestra el título y "PRÓXIMAMENTE", sin texto de `about.jsx`.
- [ ] A 375 px el Home no tiene scroll horizontal.
- [ ] La consola no muestra errores ni avisos de hidratación en `/`, `/games` y `/about`.

## Decisiones tomadas y descartadas

- **Sí:** mover detalle y reproductor a `/games/[id]`, por consistencia. Reemplaza la decisión del SPEC 01 de usar `/juegos`. **No:** mover solo la biblioteca.
- **Sí:** etiqueta "Games" en el menú. **No:** mantener "Biblioteca" o usar "Juegos".
- **Sí:** `/about` como página "Próximamente". **No:** enlace inactivo ni portar `about.jsx`.
- **Sí:** copiar los textos y datos simulados de `home.jsx` tal cual. **No:** texto de relleno ni recortar secciones.
- **Sí:** iniciar sesión y "jugar como invitado" siguen redirigiendo a `/`, que ahora es el Home.
- **No:** redirecciones desde `/juegos/...`, porque el MVP no está publicado con esas URLs como compromiso.
- **Cambio posterior (2026-12-14):** el Home pasa a `/home` y `/` redirige allí (`next.config.ts`). Donde este spec dice que el Home está en `/`, léase `/home`. "Inicio", el logo y el inicio de sesión apuntan a `/home`.

## Riesgos identificados

| Riesgo | Mitigación |
| ------ | ---------- |
| Las clases nuevas chocan con las existentes (`stat`, `final-`, `pulse`) | Comparar cada regla antes de copiarla y no duplicar selectores. |
| El contenido `.reveal` queda oculto si el observer no se ejecuta | Registrar el `IntersectionObserver` en `useEffect` del componente cliente y desconectarlo al desmontar. |
| Tipos de ruta obsoletos en `.next` tras mover carpetas | Ejecutar `npm run build` para regenerarlos. |
