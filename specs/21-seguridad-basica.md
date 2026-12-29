# SPEC 21 — Medidas de seguridad básicas

> **Estado:** aprobado
> **Depende de:** SPEC 04, SPEC 06, SPEC 20
> **Fecha:** 2026-12-29
> **Objetivo:** Cerrar el checklist de `references/security/security-checklist.md` con headers de seguridad en Next.js, ajustes de Supabase Auth, contraseñas seguras y la corrección de los avisos de seguridad que admite el plan actual.

## Por qué existe este spec

Parte del checklist ya está cubierta, pero nadie lo ha comprobado. El 2026-12-29 el panel mostraba tres avisos de seguridad:

| Aviso                                                                 | Qué se hace                |
| --------------------------------------------------------------------- | -------------------------- |
| `anon` puede ejecutar `public.rls_auto_enable()` (`SECURITY DEFINER`) | Se revoca el permiso       |
| `authenticated` puede ejecutar la misma función                       | Se revoca el permiso       |
| Protección contra contraseñas filtradas desactivada                   | Queda pendiente (plan Pro) |

## Alcance

**Dentro:**

- Comprobar que RLS está activo en `games`, `scores` y `profiles`.
- Exigir contraseñas de 8 caracteres o más con minúscula, mayúscula, número y símbolo, en la app (expresión regular) y en Supabase.
- Aplicar la regla en "crear cuenta" y en "contraseña nueva", con sus textos en español e inglés.
- Bajar el límite por IP de registros en Supabase Auth.
- Cinco headers de seguridad en todas las respuestas de Next.js.
- Migración que revoca la ejecución de `public.rls_auto_enable()`.
- Documentar los ajustes hechos a mano en el panel.
- Proteger `/auth/nombre` y `/auth/nueva-clave` en `proxy.ts`: sin sesión, redirigen a `/auth`.

**Fuera de alcance (para otros specs):**

- Protección contra contraseñas filtradas: requiere el plan Pro de Supabase.
- Consultar HaveIBeenPwned desde la app.
- CAPTCHA.
- Límite de envíos del formulario de contacto y del guardado de puntuaciones.
- Validar en el servidor que una puntuación es legítima.
- Avisos de rendimiento de Supabase.

## Modelo de datos

No hay tablas, columnas ni tipos nuevos.

### Regla de contraseña

En `lib/auth.ts`, `isValidPassword` pasa a usar esta expresión regular:

```ts
const PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*()_+\-=\[\]{};'\\:"|<>?,./`~]).{8,}$/;
```

- Las letras y los símbolos son los mismos que cuenta Supabase. `Ñ`, las letras con tilde y el espacio se pueden usar, pero no cumplen ningún requisito.
- La usan `components/auth-form.tsx` (solo en "crear cuenta") y `components/new-password-form.tsx`.
- Iniciar sesión no valida el formato: las cuentas con una contraseña anterior siguen entrando.
- El error `passwordShort` pasa a llamarse `passwordWeak`, también como traducción de `weak_password`.

| Texto en `lib/i18n/dictionary.ts` | `es`                                                                  | `en`                                                                        |
| --------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `auth.passwordHint`               | 8 o más, con mayúscula, minúscula, número y símbolo                   | 8 or more, with uppercase, lowercase, number and symbol                     |
| `auth.errors.passwordWeak`        | La contraseña necesita 8 caracteres, mayúscula, minúscula, número y símbolo. | The password needs 8 characters, uppercase, lowercase, number and symbol. |

### Migración `<fecha>_spec_21_seguridad.sql`

```sql
revoke execute on function public.rls_auto_enable()
  from public, anon, authenticated;
```

`rls_auto_enable()` la usa el event trigger `ensure_rls`, que activa RLS en cada tabla nueva de `public`. La función y el trigger se conservan.

La función no está en las migraciones del repositorio. La migración debe poder aplicarse también en una base de datos que no la tenga, así que el `revoke` va condicionado a que exista (`to_regprocedure`).

### Headers

Se definen en `next.config.ts`, con `headers()` y `source: "/(.*)"`.

| Header                      | Valor                                      |
| --------------------------- | ------------------------------------------ |
| `X-Content-Type-Options`    | `nosniff`                                  |
| `X-Frame-Options`           | `DENY`                                     |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`          |
| `Strict-Transport-Security` | `max-age=63072000`                         |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()` |

### Protección de rutas

Se añade al `proxy.ts` que ya existe, sin cambiar su `matcher` ni el refresco de la sesión (`lib/supabase/proxy.ts`). Guía: https://nextjs.org/docs/app/getting-started/proxy

| Ruta                | Sin sesión       |
| ------------------- | ---------------- |
| `/auth/nombre`      | Redirige a `/auth` |
| `/auth/nueva-clave` | Redirige a `/auth` |

El resto de rutas sigue siendo público: los invitados juegan y guardan puntuaciones. La redirección conserva las cookies que haya refrescado la sesión.

### Ajustes del panel de Supabase

| Ajuste                                           | Valor                                                      |
| ------------------------------------------------ | ---------------------------------------------------------- |
| Auth, Email: longitud mínima de contraseña       | 8                                                          |
| Auth, Email: requisitos de contraseña            | Minúsculas, mayúsculas, números y símbolos                 |
| Auth, Rate Limits: registros e inicios de sesión | 10 cada 5 minutos por IP (hoy, el valor por defecto es 30) |

## Plan de implementación

Antes de tocar `next.config.ts`, leer `node_modules/next/dist/docs/app/api-reference/config/next-config-js/headers.md`.

1. **Headers.** Añadir `headers()` a `next.config.ts`. Verificación: `npm run build`, `npm start` y `curl -I http://localhost:3000/home` muestra los cinco.
2. **Función.** Crear la migración en `supabase/migrations/` y aplicarla con el MCP de Supabase. Verificación: los avisos de seguridad ya no mencionan `rls_auto_enable`.
3. **Contraseña en la app.** Cambiar `lib/auth.ts`, los dos formularios y los textos. Verificación: `abcdefgh` muestra el error y `Abcdef1!` se acepta.
4. **Panel (lo hace el usuario).** Aplicar los tres ajustes de la tabla anterior y guardar. El mínimo de 8 ya se pidió en el SPEC 20, así que solo hay que confirmarlo.
5. **Comprobación de Auth.** Con la clave pública, llamar a `/auth/v1/signup`:
   - con una contraseña de 7 caracteres, que debe responder `weak_password`;
   - con `abcdefgh`, que debe responder lo mismo;
   - repetidas veces con esa misma contraseña hasta recibir 429.

   Las peticiones rechazadas cuentan para el límite, así que no se crean usuarios ni se envían correos.

6. **Comprobación de RLS.** Consultar `pg_tables` y `pg_policies` para las tres tablas. No se espera ningún cambio.
7. **Protección de rutas.** Antes, leer la guía de `proxy` en `node_modules/next/dist/docs/`. Verificación: `curl -I` sin cookies sobre `/auth/nombre` y `/auth/nueva-clave` responde con una redirección a `/auth`.
8. **Documentación.** Añadir a `README.md` una sección de seguridad con los ajustes del panel y lo pendiente. Actualizar `CLAUDE.md` con los headers y la regla de contraseña.

## Criterios de aceptación

- [ ] `pg_tables.rowsecurity` es `true` en `games`, `scores` y `profiles`.
- [ ] Con la clave pública, un `update` y un `delete` sobre `scores` no cambian ninguna fila.
- [ ] Un registro directo a la API con 7 caracteres, o con `abcdefgh`, responde `weak_password`.
- [ ] "Crear cuenta" y "contraseña nueva" rechazan una contraseña de 7 caracteres, o sin mayúscula, minúscula, número o símbolo, y aceptan `Abcdef1!`.
- [ ] El aviso y la ayuda de la contraseña cambian entre español e inglés.
- [ ] Una cuenta con una contraseña que ya no cumple la regla puede seguir entrando.
- [ ] Una ráfaga de registros desde una misma IP acaba en respuesta 429.
- [ ] `/home`, `/games`, `/auth` y un archivo estático responden con los cinco headers y sus valores exactos.
- [ ] La app no se puede cargar dentro de un `iframe`.
- [ ] Los avisos de seguridad de Supabase solo muestran el de contraseñas filtradas.
- [ ] Una tabla de prueba creada en `public` sigue naciendo con RLS activo. Se borra después.
- [ ] Jugar, guardar una puntuación, entrar con Google y con GitHub y enviar el formulario de contacto siguen funcionando.
- [ ] Sin sesión, `/auth/nombre` y `/auth/nueva-clave` redirigen a `/auth`. Con sesión, se abren.
- [ ] El enlace de recuperación y la elección de nombre siguen funcionando.
- [ ] `README.md` recoge los ajustes del panel y lo pendiente.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Sí:** dejar pendiente la protección contra contraseñas filtradas. **No:** consultar HaveIBeenPwned desde la app, porque se salta llamando a Supabase directamente.
- **Sí:** validar la contraseña con una expresión regular en la app y exigir lo mismo en Supabase. **No:** solo en la app, porque se salta llamando a la API. Sustituye la regla del SPEC 20.
- **No:** validar el formato al iniciar sesión, porque dejaría fuera a las cuentas existentes.
- **Sí:** limitar por IP en Supabase. **No:** limitar en Next.js, porque el registro va del navegador a Supabase. **No:** CAPTCHA por ahora.
- **Sí:** 10 cada 5 minutos. Deja margen para varios intentos legítimos y es un tercio del valor por defecto.
- **Sí:** los tres headers del checklist más HSTS y `Permissions-Policy`.
- **No:** `includeSubDomains` ni `preload` en HSTS, porque afectan a todo el dominio y cuesta revertirlos.
- **No:** `Content-Security-Policy`, porque puede romper la app y necesita su propio análisis.
- **Sí:** revocar el permiso de `rls_auto_enable()`. **No:** borrarla, porque sostiene la activación automática de RLS.

## Riesgos identificados

| Riesgo                                                                             | Mitigación                                                                           |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| El límite por IP se aplica también a reenvíos, recuperación y cambio de contraseña | Cada endpoint cuenta por separado. Si molesta a usuarios reales, subirlo en el panel |
| El límite admite una ráfaga inicial de unas 30 peticiones                          | Asumido: frena el abuso sostenido, no una ráfaga corta. Para eso haría falta CAPTCHA |
| Las pruebas del límite bloquean un rato la IP propia                               | Hacerlas al final y esperar unos minutos                                             |
| Un bot reparte los registros entre muchas IP                                       | Asumido. El límite de correos del proyecto acota el daño                             |

## Qué **no** entra en este spec

- Protección contra contraseñas filtradas.
- CAPTCHA.
- `Content-Security-Policy`.
- Límites en el formulario de contacto y en las puntuaciones.

Cada uno, si llega, va en su propio spec.
