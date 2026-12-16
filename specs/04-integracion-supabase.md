# SPEC 04 — Integración de Supabase

> **Estado:** aprobado
> **Depende de:** Ninguna
> **Fecha:** 2026-12-16
> **Objetivo:** Conectar la app con el proyecto de Supabase mediante clientes de navegador y servidor, un proxy que refresca la sesión y una ruta que comprueba la conexión, sin cambiar la interfaz.

## Por qué existe este spec

La sesión y las puntuaciones viven hoy en `localStorage`. El login real y las puntuaciones compartidas necesitan Supabase, y este spec deja solo la base sobre la que se construirán en specs posteriores.

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables de entorno de URL y publishable key, documentadas en `.env.example`.
- Cliente de Supabase para componentes cliente y cliente para el servidor.
- `proxy.ts` en la raíz, que refresca la sesión en cada petición de página.
- Ruta `GET /api/health/supabase` para comprobar la conexión.

**Fuera de alcance (para otros specs):**

- Registro, inicio y cierre de sesión con Supabase Auth.
- Rutas protegidas o redirecciones según la sesión.
- Tablas, migraciones, políticas RLS y datos.
- Supabase CLI, carpeta `supabase/` y tipos TypeScript generados.
- Cambios en `lib/session.tsx` o en `localStorage`.
- Cambios de interfaz.
- Secret key o cliente con permisos de administrador.
- Storage, Realtime y Edge Functions.
- Tests automatizados.

## Modelo de datos

No hay tablas ni estructuras persistidas nuevas. El proyecto de Supabase (`dkrthvqhjzdtiltgqomc`) sigue sin tablas ni migraciones.

Variables de entorno (`.env.local`):

| Variable                               | Contenido                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | URL del proyecto: `https://dkrthvqhjzdtiltgqomc.supabase.co`.                  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`), desde el panel de Supabase, en API Keys. |

Ambas llegan al navegador, y por eso llevan el prefijo `NEXT_PUBLIC_`. `SUPABASE_DB_PASSWORD` se queda en `.env.example`, pero este spec no la usa.

Archivos:

| Archivo                            | Exporta                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| `lib/supabase/client.ts`           | `createClient()`, con `createBrowserClient`.                                          |
| `lib/supabase/server.ts`           | `createClient()` asíncrona, con `createServerClient` y `cookies()` de `next/headers`. |
| `lib/supabase/proxy.ts`            | `updateSession(request)`.                                                             |
| `proxy.ts`                         | `proxy(request)` y `config.matcher`.                                                  |
| `app/api/health/supabase/route.ts` | Handler `GET`.                                                                        |

Respuestas de la ruta de salud:

| Caso                                                             | Código | Cuerpo            |
| ---------------------------------------------------------------- | ------ | ----------------- |
| Supabase responde correctamente                                  | 200    | `{ "ok": true }`  |
| Falta una variable, la clave no es válida o Supabase no responde | 503    | `{ "ok": false }` |

## Plan de implementación

Antes de escribir código, leer en `node_modules/next/dist/docs/` las guías de `proxy.js`, Route Handlers, `cookies()` y variables de entorno, según `AGENTS.md`. Consultar también la guía vigente de Supabase para SSR con Next.js.

1. Instalar `@supabase/supabase-js` y `@supabase/ssr`. Añadir las dos variables a `.env.example`, con un comentario de dónde obtenerlas, y rellenarlas en `.env.local`. Verificación: `npm run build` compila.
2. Crear `lib/supabase/client.ts` y `lib/supabase/server.ts`. En el cliente de servidor, `setAll` ignora el error que se produce al escribir cookies desde un Server Component, porque de eso se encarga el proxy. Verificación: `npm run build` compila.
3. Crear `app/api/health/supabase/route.ts`. Llama a `${NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings` con la cabecera `apikey`, sin caché y con un tiempo máximo de 5 segundos. Los fallos se registran con `console.error`, sin devolver detalles al cliente. Verificación: `curl -i localhost:3000/api/health/supabase` responde 200.
4. Crear `lib/supabase/proxy.ts` y `proxy.ts`. `updateSession` crea un cliente con las cookies de la petición, llama a `supabase.auth.getClaims()`, y aplica a la respuesta las cookies y las cabeceras de caché que entrega `setAll`. Si falta una variable, deja pasar la petición sin tocarla. El `matcher` excluye `_next/static`, `_next/image`, `favicon.ico`, imágenes y `/api/health`. Verificación: las páginas se ven y navegan igual que antes.
5. Ejecutar `npm run lint` y `npm run build`, y revisar `/home`, `/games`, `/salon`, `/about` y `/auth`.

## Criterios de aceptación

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `package.json` incluye `@supabase/supabase-js` y `@supabase/ssr`.
- [ ] `.env.example` incluye las dos variables nuevas, sin valores.
- [ ] Con las variables correctas, `GET /api/health/supabase` responde 200 y `{ "ok": true }`.
- [ ] Con una publishable key inválida, responde 503 y `{ "ok": false }`.
- [ ] Sin las variables, responde 503 y las páginas siguen cargando.
- [ ] La respuesta de la ruta de salud no incluye la clave, la URL ni el detalle del error.
- [ ] `/` sigue redirigiendo a `/home`.
- [ ] El login simulado y el guardado de puntuaciones funcionan como antes.
- [ ] La consola no muestra errores ni avisos de hidratación en `/home`, `/games` y `/auth`.
- [ ] No hay ninguna secret key ni contraseña en el código ni en el repositorio.

## Decisiones tomadas y descartadas

- **Sí:** clientes de navegador y servidor más proxy, para dejar lista la base de Auth. **No:** un único cliente sin cookies.
- **Sí:** `@supabase/ssr`, que gestiona la sesión en cookies para App Router.
- **Sí:** `proxy.ts`, porque Next.js 16 marca `middleware` como obsoleto.
- **Sí:** publishable key. **No:** la clave `anon` heredada.
- **Sí:** `getClaims()` en el proxy, que valida el token. **No:** `getSession()`, que no lo revalida en el servidor.
- **Sí:** ruta de salud permanente, útil también tras desplegar. **No:** script de terminal ni prueba temporal.
- **Sí:** comprobar contra `/auth/v1/settings`, porque valida URL y clave sin necesitar tablas.
- **No:** Supabase CLI ni tipos generados todavía. Entran con el primer spec que cree tablas.

## Riesgos identificados

| Riesgo                                                                              | Mitigación                                                               |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| El proxy añade trabajo a cada petición y, si falla, afecta a toda la app            | `matcher` que excluye estáticos, y paso directo si faltan las variables. |
| Sin usuarios todavía, el refresco de sesión no se puede probar de extremo a extremo | Seguir el patrón oficial de Supabase y verificarlo en el spec de Auth.   |
| La ruta de salud es pública                                                         | Solo responde `ok`, sin detalles.                                        |
| Las variables `NEXT_PUBLIC_` se fijan al compilar                                   | Definirlas en el entorno de despliegue antes del build.                  |
