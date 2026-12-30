# SPEC 22 — Límites de longitud en puntuaciones y en la entrada con nombre

> **Estado:** borrador
> **Depende de:** SPEC 06, SPEC 20, SPEC 21
> **Fecha:** 2026-12-29
> **Objetivo:** Impedir que lleguen textos sin límite a la base de datos y a Supabase Auth, y enseñar a `security-guidance` las reglas de seguridad del proyecto.

## Por qué existe este spec

Una revisión de la autenticación dejó abiertos dos hallazgos de longitud, ya detectados en las auditorías del 2026-12-29:

| Hallazgo | Gravedad | Qué pasa                                                                                                                                       |
| -------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| AUD-002  | Media    | `scores_name_check` cuenta los caracteres después de quitar los espacios de los extremos. Un nombre de una letra y miles de espacios la cumple |
| AUD-003  | Baja     | `signInWithName` comprueba que nombre y contraseña son texto, pero no cuánto miden                                                             |

AUD-002 permite a un invitado guardar filas enormes llamando a la API, que harían lentos `/games/[id]` y `/salon`.

`security-guidance` está activado en `.claude/settings.json`, pero solo conoce sus reglas generales.

## Alcance

**Dentro:**

- Migración que limita a 10 la longitud total de `scores.name`.
- Límite de longitud en `signInWithName`, antes de llamar a Supabase.
- Archivo `.claude/claude-security-guidance.md` con reglas propias del proyecto, incluido en Git.
- Actualizar `README.md` y `CLAUDE.md`.

**Fuera de alcance (para otros specs):**

- Permisos por defecto de los objetos nuevos de `public` (AUD-004).
- Pedir reautenticación para cambiar la contraseña.
- Límite de intentos compartido al entrar con nombre (riesgo aceptado en el SPEC 20).
- Límite de envíos y validación de las puntuaciones.
- Longitud de los campos del formulario de contacto.

## Modelo de datos

No hay tablas, columnas ni tipos nuevos. No hace falta regenerar `lib/supabase/types.ts`.

### Migración `<fecha>_spec_22_longitudes.sql`

```sql
alter table public.scores
  add constraint scores_name_largo check (char_length(name) <= 10);
```

- `scores_name_check` se conserva: sigue exigiendo al menos un carácter visible.
- `saveScore` (`lib/data/scores.ts`) ya recorta el nombre antes de insertarlo.
- En la base real, el nombre más largo medía 10 el 2026-12-29. Se vuelve a comprobar antes de aplicar.

### Límites de la entrada con nombre

| Entrada    | Máximo | Si lo supera                          |
| ---------- | ------ | ------------------------------------- |
| `name`     | 50     | `{ ok: false, error: "credentials" }` |
| `password` | 256    | `{ ok: false, error: "credentials" }` |

La comprobación va en `app/auth/actions.ts`, junto a la de tipo y antes de crear ningún cliente de Supabase. No hay textos nuevos: se reutiliza el error `credentials`.

### Reglas para `security-guidance`

`.claude/claude-security-guidance.md` recoge, en español, estas reglas:

1. Todo argumento de una Server Action o de un route handler es entrada pública: se valida su tipo y su longitud antes de usarlo.
2. `SUPABASE_SECRET_KEY` y `lib/supabase/admin.ts` solo se usan en el servidor, y nunca con el prefijo `NEXT_PUBLIC_`.
3. El correo de una cuenta nunca se devuelve al navegador a partir de su nombre.
4. Todo parámetro `next` pasa por `safeNext` (`lib/auth.ts`).
5. En el servidor, la sesión se comprueba con `getClaims` o `getUser`, no con `getSession`.
6. Toda tabla nueva de `public` lleva RLS y solo los `grant` que necesita.
7. Toda columna de texto que se pueda escribir desde la API limita su longitud total.
8. `scores.user_id` lo pone la base de datos: el cliente no lo envía.

El plugin añade este archivo a la revisión que hace al terminar cada turno. La revisión de commits y push no lo lee. El total de reglas, incluidas las del usuario, no puede pasar de 8 KB.

## Plan de implementación

Antes de tocar `app/auth/actions.ts`, leer la guía de Server Actions en `node_modules/next/dist/docs/`.

1. **Reglas del plugin.** Crear `.claude/claude-security-guidance.md`. Verificación: en el siguiente turno, `~/.claude/security/log.txt` ya no dice que se salta ese archivo del proyecto. Va primero para que los pasos siguientes se revisen con estas reglas.
2. **Migración.** Comprobar que `select count(*) from public.scores where char_length(name) > 10` da 0, crear el archivo en `supabase/migrations/` y aplicarlo con el MCP de Supabase. Verificación: `scores_name_largo` aparece en `pg_constraint`.
3. **Entrada con nombre.** Añadir los dos límites en `app/auth/actions.ts`. Verificación: un nombre de 51 caracteres en `/auth` muestra el error de credenciales.
4. **Documentación.** Actualizar la sección de seguridad de `README.md` y, en `CLAUDE.md`, las restricciones de `scores` y el archivo de reglas.

## Criterios de aceptación

- [ ] Con la clave pública, insertar en `scores` un nombre de una letra y 100 espacios responde con el código `23514`.
- [ ] Con la clave pública, insertar un nombre de 11 caracteres responde con el código `23514`.
- [ ] Guardar una puntuación como invitado, con un nombre de 10 caracteres, funciona.
- [ ] Guardar una puntuación con una cuenta iniciada funciona.
- [ ] Entrar con un nombre de 51 caracteres, o con una contraseña de 257, muestra el error de credenciales y no genera ninguna petición en los registros de Supabase Auth.
- [ ] Entrar con nombre y con correo, con credenciales correctas, sigue funcionando.
- [ ] `.claude/claude-security-guidance.md` está en Git, contiene las ocho reglas y ocupa menos de 8 KB.
- [ ] `~/.claude/security/log.txt` muestra que la revisión del final de un turno se ejecuta sin el aviso `no API credentials`.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Sí:** una restricción nueva. **No:** sustituir `scores_name_check`, porque añadir es más simple y conserva la regla del carácter visible.
- **Sí:** limitar en la base de datos. **No:** solo en la app, porque se salta llamando a la API.
- **Sí:** 50 para el nombre y 256 para la contraseña. Son holgados y no dejan fuera ninguna cuenta. **No:** 10 y 72, porque atarían la acción a reglas que pueden cambiar.
- **Sí:** responder `credentials`. **No:** un error propio, porque no aporta nada al jugador.
- **Sí:** reglas propias para el plugin, con las convenciones que ya sigue el proyecto.
- **No:** AUD-004 ni la reautenticación, que quedan para otro spec.

## Riesgos identificados

| Riesgo                                                               | Mitigación                                                                         |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Alguna fila guardada después del 2026-12-29 supera los 10 caracteres | La consulta del paso 2 lo detecta. Se decide con el usuario qué hacer con la fila  |
| El plugin se queda sin credenciales y no revisa                      | El criterio del registro lo comprueba. El resto de criterios no depende del plugin |

## Qué **no** entra en este spec

- AUD-004.
- Reautenticación al cambiar la contraseña.
- Límites de intentos y de envíos.
- Validación de puntuaciones.

Cada uno, si llega, va en su propio spec.
