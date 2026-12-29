# SPEC 20 — Registro, inicio de sesión y cuentas de jugador

> **Estado:** aprobado
> **Depende de:** SPEC 04, SPEC 06, SPEC 12
> **Fecha:** 2026-12-29
> **Objetivo:** Sustituir el login simulado por cuentas reales de Supabase Auth (correo, Google y GitHub), con un nombre de jugador único que firma las puntuaciones de cada cuenta.

## Por qué existe este spec

`lib/session.tsx` solo guarda un nombre en `localStorage` e ignora la contraseña. Los botones de Google y GitHub son decorativos, y cualquiera puede guardar una puntuación con el nombre de otro.

El SPEC 04 dejó listos los clientes y el proxy que refresca la sesión, y el SPEC 06 aplazó Auth y asumió la suplantación de nombres. Este spec cierra ambas cosas.

Es un spec grande a propósito: se propuso dividirlo en dos o tres y se decidió hacerlo entero.

## Alcance

**Dentro:**

- Registro con nombre de jugador, correo y contraseña, con confirmación por correo.
- Inicio de sesión con correo o nombre de jugador, más contraseña.
- Acceso con Google y con GitHub.
- Recuperación de contraseña: petición, correo y pantalla para la contraseña nueva.
- Tabla `profiles` con un nombre único y fijo por cuenta.
- Pantalla para elegir nombre, para las cuentas que aún no lo tienen.
- Puntuaciones vinculadas a la cuenta cuando hay sesión. Los invitados siguen guardando con nombre libre.
- Bloqueo en la base de datos del nombre de una cuenta para quien no sea su dueño.
- "Tu mejor marca" del Salón calculada por cuenta, no por nombre.
- Menú de cuenta en la barra (nombre, correo y cerrar sesión), y su equivalente en el menú móvil.
- Vuelta a la página de origen tras entrar.
- Plantillas de correo con el texto en inglés y en español.
- Textos nuevos de la app en los dos idiomas.
- Código válido para cualquier dominio, sin direcciones fijas.

**Fuera de alcance (para otros specs):**

- Publicar la app y configurar un SMTP propio (ver "Antes de publicar").
- Cambiar el nombre, el correo o la contraseña desde una pantalla de cuenta, y borrar la cuenta.
- Página de perfil, avatar e historial de partidas.
- Conservar la puntuación de un invitado mientras inicia sesión.
- Asignar a una cuenta las puntuaciones guardadas antes como invitado.
- Vincular o desvincular proveedores a mano, MFA, passkeys, enlaces mágicos y CAPTCHA.
- Rutas protegidas: toda la app sigue abierta a invitados.
- Validar en el servidor que una puntuación es legítima.
- Tests automatizados.

## Modelo de datos

### Migración `<fecha>_spec_20_cuentas.sql`

```sql
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null unique
    check (name ~ '^[A-ZÑ0-9_-]{3,10}$' and name not in ('GUEST', 'INVITADO')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert (id, name) on public.profiles to authenticated;

create policy "profiles_lectura_publica"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "profiles_insercion_propia"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

-- Sin permiso de insert sobre user_id: lo pone la base de datos y el
-- cliente no puede falsificarlo.
alter table public.scores
  add column user_id uuid default auth.uid()
    references public.profiles (id) on delete set null;

create index scores_user_idx on public.scores (user_id, game_id, score desc);

drop policy "scores_insercion_publica" on public.scores;

create policy "scores_insercion_invitado"
  on public.scores for insert
  to anon
  with check (
    user_id is null
    and exists (
      select 1 from public.games g
      where g.id = scores.game_id and g.has_leaderboard
    )
    and not exists (
      select 1 from public.profiles p
      where p.name = upper(btrim(scores.name, E' \t\n\r'))
    )
  );

create policy "scores_insercion_cuenta"
  on public.scores for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.games g
      where g.id = scores.game_id and g.has_leaderboard
    )
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.name = scores.name
    )
  );
```

- No hay permisos de `update` ni `delete` sobre `profiles`: el nombre es fijo.
- `GUEST` e `INVITADO` están reservados porque son los nombres por defecto de los invitados.
- Las 12 puntuaciones actuales quedan con `user_id` nulo.
- `scores.name` se conserva como copia. Como el nombre es fijo, no se desincroniza.
- Los permisos de `insert` de `scores` no cambian: `(game_id, name, score)`.
- El correo nunca se guarda en `profiles`, que es pública.

### Tipos en la app

```ts
// lib/session.tsx
export interface User {
  id: string;
  name: string;
  email: string;
}
type SessionStatus = "loading" | "guest" | "needs-name" | "ready";
interface SessionContextValue {
  status: SessionStatus;
  user: User | null; // solo con status "ready"
  refresh: () => Promise<void>; // vuelve a leer la sesión tras una Server Action
  signOut: () => Promise<void>;
}
```

`login` desaparece. La clave `av_user` de `localStorage` deja de usarse y se borra al arrancar.

El nombre elegido al registrarse viaja en los metadatos del usuario (`player_name`). El perfil se crea al confirmar el correo, no antes.

### Entorno

| Variable              | Uso                                                                                          |
| --------------------- | -------------------------------------------------------------------------------------------- |
| `SUPABASE_SECRET_KEY` | Clave `sb_secret_...`. Solo servidor, para buscar el correo de un nombre. Sin `NEXT_PUBLIC_` |

## Pantallas y rutas

| Ruta                | Tipo          | Función                                                              |
| ------------------- | ------------- | -------------------------------------------------------------------- |
| `/auth`             | página        | Pestañas de iniciar sesión y crear cuenta, Google, GitHub e invitado |
| `/auth/recuperar`   | página        | Pide el correo y envía el enlace                                     |
| `/auth/nueva-clave` | página        | Contraseña nueva, con la sesión que abre el enlace                   |
| `/auth/nombre`      | página        | Elegir nombre cuando la cuenta no tiene perfil                       |
| `/auth/confirm`     | route handler | Valida `token_hash` de los correos con `verifyOtp`                   |
| `/auth/callback`    | route handler | Cambia el `code` de Google o GitHub por una sesión                   |

Las pantallas reutilizan `auth-card`, `auth-tabs`, `field` y `btn`. Se diseñan con `/frontend-design`, dentro del estilo neón actual.

### Flujos

**Crear cuenta**

1. Pide nombre, correo y contraseña. El nombre se pasa a mayúsculas al escribir.
2. Se comprueba que el nombre está libre en `profiles`. Si no, se avisa junto al campo.
3. `signUp` desde el navegador, con `emailRedirectTo` = `<origen>/auth/confirm?next=<ruta>`.
4. La tarjeta pasa a "revisa tu correo", con un botón para reenviarlo.
5. El enlace abre `/auth/confirm`, que inicia la sesión, crea el perfil con `player_name` y vuelve a `next`.
6. Si el nombre se ocupó entretanto o no es válido, va a `/auth/nombre`.

Si el correo ya tiene cuenta, Supabase no lo dice y se muestra la misma pantalla de "revisa tu correo".

**Iniciar sesión**

- Un solo campo, "Correo o usuario". Si contiene `@`, es un correo; un nombre no puede llevarla.
- Con correo: `signInWithPassword` desde el navegador.
- Con nombre: Server Action en `app/auth/actions.ts`. Busca el perfil, obtiene el correo con el cliente de `lib/supabase/admin.ts` e inicia la sesión con el cliente de servidor. Después, el navegador llama a `refresh()`.
- La acción nunca devuelve el correo. Si el nombre no existe, intenta igualmente entrar con un correo inexistente, para que la respuesta y su duración sean similares.
- Una cuenta sin confirmar aún no tiene perfil, así que solo puede identificarse con su correo. En ese caso se ofrece reenviar la confirmación.

**Google y GitHub**

- `signInWithOAuth` desde el navegador, con `redirectTo` = `<origen>/auth/callback?next=<ruta>`.
- Con perfil, vuelve a `next`. Sin perfil, va a `/auth/nombre?next=<ruta>`.
- Si el correo coincide con el de una cuenta confirmada, Supabase vincula el proveedor a esa cuenta y conserva su nombre.

**Recuperar contraseña**

1. `/auth/recuperar` llama a `resetPasswordForEmail`, con `redirectTo` = `<origen>/auth/confirm?next=/auth/nueva-clave`.
2. Siempre responde lo mismo: "si existe una cuenta con ese correo, te hemos enviado un enlace".
3. El enlace abre la sesión y lleva a `/auth/nueva-clave`, que usa `updateUser({ password })` y termina en `/home`.
4. Sin sesión, `/auth/nueva-clave` muestra un enlace a `/auth/recuperar`.

**Cuenta sin nombre**

- Con estado `needs-name`, cualquier ruta fuera de `/auth/*` redirige a `/auth/nombre`.
- La pantalla permite también cerrar sesión, para seguir como invitado.

**Vuelta a la página de origen**

- La barra enlaza a `/auth?next=<ruta actual>`.
- `next` solo admite rutas internas: empieza por `/`, y no por `//` ni por `/\`. Si no es válida, se usa `/home`.
- Con la sesión ya iniciada, `/auth` redirige a `next`.

**Cerrar sesión**

- `signOut({ scope: "local" })`: cierra solo este navegador y no cambia de página.

### Reglas y errores del formulario

| Campo o caso                        | Regla o mensaje                                    |
| ----------------------------------- | -------------------------------------------------- |
| Nombre                              | De 3 a 10 caracteres: `A-Z`, `Ñ`, `0-9`, `_` y `-` |
| Contraseña                          | 8 caracteres o más, al crear cuenta y al cambiarla |
| Credenciales incorrectas            | Un solo mensaje, exista o no la cuenta             |
| Correo sin confirmar                | Aviso con botón para reenviar                      |
| Nombre ocupado                      | Aviso junto al campo                               |
| Enlace caducado o ya usado          | `/auth?error=link` explica que hay que pedir otro  |
| Google o GitHub cancelado o fallido | `/auth?error=oauth`                                |
| Límite de envíos o de intentos      | "Espera un momento y vuelve a intentarlo"          |
| Correo no autorizado por el SMTP    | "No se pudo enviar el correo"                      |
| Fallo de red                        | Mensaje genérico, conservando lo escrito           |

Durante cada envío, el botón queda desactivado. Los errores usan `role="alert"`, y los campos llevan `autocomplete` (`username`, `email`, `current-password`, `new-password`).

### Fin de partida

- **Con sesión:** muestra el nombre de la cuenta sin campo editable y el botón de guardar.
- **Invitado:** igual que hoy. Si el nombre es de una cuenta (error `42501`), se muestra "ese nombre pertenece a una cuenta" y puede cambiarlo.

## Plan de implementación

Antes de escribir código Next.js, leer en `node_modules/next/dist/docs/app/` las guías `authentication.md`, `authentication-with-cache-components.md`, `route-handlers.md` y `proxy.md`.

1. **Configuración manual (la hace el usuario).** Con el spec como guía:
   - Supabase, URL Configuration: Site URL `http://localhost:3000` y Redirect URL `http://localhost:3000/**`.
   - Supabase, Email: confirmación activa y mínimo de 8 caracteres en la contraseña.
   - Google Cloud y GitHub: una app OAuth en cada uno, con retorno a `<NEXT_PUBLIC_SUPABASE_URL>/auth/v1/callback`. Sus credenciales se pegan en Supabase, no en el repositorio.
   - `SUPABASE_SECRET_KEY` en `.env.local`.
   - Verificación: `/auth/v1/settings` devuelve `google: true`, `github: true` y `mailer_autoconfirm: false`.
2. **Base de datos.** Crear y aplicar la migración con el MCP de Supabase, y regenerar `lib/supabase/types.ts`. Verificación: guardar como invitado sigue funcionando, y los avisos de seguridad de Supabase no muestran problemas nuevos.
3. **Plantillas de correo.** Crear `supabase/templates/confirmation.html` y `recovery.html`, bilingües y con un solo enlace: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email` y `...&type=recovery`. El usuario las copia en el panel. Verificación: la vista previa muestra los dos idiomas.
4. **Piezas comunes.** Crear `lib/auth.ts` (reglas de nombre y contraseña, validación de `next`, traducción de errores), `lib/data/profiles.ts` (leer, comprobar y crear perfil), `lib/supabase/admin.ts` (con `server-only`) y los textos de `auth`, `nav` y `player` en `lib/i18n/dictionary.ts`. Añadir la variable a `.env.example`. Verificación: lint y build.
5. **Rutas de retorno.** Crear `app/auth/confirm/route.ts` y `app/auth/callback/route.ts`. Verificación: un enlace inválido acaba en `/auth?error=link`.
6. **Sesión y acceso con correo.** Reescribir `lib/session.tsx` sobre Supabase, `components/auth-form.tsx` y `app/auth/actions.ts`, y crear `/auth/nombre`. No llamar a otros métodos de Supabase con `await` dentro de `onAuthStateChange`, porque puede bloquear el cliente. Verificación: registro, confirmación, entrada con correo y con nombre, y recarga conservando la sesión.
7. **Google y GitHub.** Conectar los dos botones. Verificación: primer acceso con elección de nombre, y segundo acceso directo.
8. **Recuperación.** Crear `/auth/recuperar` y `/auth/nueva-clave`, con enlace desde el formulario. Verificación: la contraseña antigua deja de servir y la nueva funciona.
9. **Barra.** Menú de cuenta en `components/nav.tsx`, accesible con teclado (`aria-expanded`, `Esc`, clic fuera), y cerrar sesión en el menú móvil. Los enlaces a `/auth` llevan `next`. Verificación: a 1440, 768 y 390 px de ancho.
10. **Puntuaciones.** Adaptar el fin de partida en `components/game-player.tsx`, y `getPlayerBest` en `lib/data/scores.ts` para que busque por `user_id`; `components/hall-of-fame.tsx` le pasa el de la sesión. Verificación: la puntuación guardada tiene `user_id` y aparece en "tu mejor marca".
11. **Cierre.** Actualizar `CLAUDE.md` y `README.md` (login real, rutas, tablas y variable nueva). Borrar los usuarios y puntuaciones de prueba. Ejecutar lint y build.

Para probar los enlaces sin agotar el límite de correos, se pueden generar con `auth.admin.generateLink`, en un script temporal fuera del repositorio. Al menos un correo de cada tipo se prueba de verdad.

## Criterios de aceptación

**Acceso**

- [ ] Crear una cuenta muestra "revisa tu correo" y no inicia sesión hasta abrir el enlace.
- [ ] El enlace de confirmación inicia la sesión, crea el perfil y la barra muestra el nombre elegido.
- [ ] Se puede entrar con el correo y con el nombre, escrito en mayúsculas o minúsculas.
- [ ] Una contraseña incorrecta y un usuario inexistente muestran el mismo mensaje.
- [ ] Entrar por primera vez con Google y con GitHub lleva a elegir nombre; la segunda vez entra directo.
- [ ] Una cuenta sin nombre que abre `/games` acaba en `/auth/nombre`.
- [ ] Tras recuperar la contraseña, la nueva funciona y la antigua no.
- [ ] Un enlace ya usado muestra un aviso y no un error de la app.
- [ ] Entrar desde `/salon` devuelve a `/salon`; con `next=//example.com` se acaba en `/home`.
- [ ] Recargar la página conserva la sesión.
- [ ] Cerrar sesión funciona desde el menú de cuenta y desde el menú móvil.

**Nombres y puntuaciones**

- [ ] No se puede registrar un nombre ocupado, `GUEST`, `INVITADO`, de 2 caracteres ni con espacios.
- [ ] Con sesión, el fin de partida no permite cambiar el nombre y la fila guardada tiene el `user_id` de la cuenta.
- [ ] Un invitado puede guardar con un nombre libre, y su fila tiene `user_id` nulo.
- [ ] Un invitado no puede guardar con el nombre de una cuenta, tampoco en minúsculas ni con espacios alrededor, y ve el aviso.
- [ ] Llamando directamente a la API, una cuenta no puede guardar con otro nombre, enviar un `user_id`, crear el perfil de otra ni cambiar el suyo.
- [ ] "Tu mejor marca" muestra solo puntuaciones de la cuenta, aunque haya filas antiguas con el mismo nombre.
- [ ] Las puntuaciones anteriores siguen en los rankings.

**General**

- [ ] `SUPABASE_SECRET_KEY` no aparece en `.next/static` ni en ninguna respuesta al navegador.
- [ ] El correo de un jugador no se puede leer con la clave pública.
- [ ] Todos los textos nuevos cambian entre español e inglés, y cada correo incluye los dos idiomas.
- [ ] `av_user` ya no existe en `localStorage` ni en el código.
- [ ] Las pantallas nuevas se ven bien a 1440, 768 y 390 px, y se pueden usar solo con teclado.
- [ ] `npm run lint` y `npm run build` terminan sin errores, y la consola no muestra avisos de hidratación.

## Antes de publicar

No forma parte de los criterios de este spec. El código no necesita cambios; solo falta configurar:

- Site URL con el dominio público y la dirección exacta de `/auth/confirm` y `/auth/callback` en Redirect URLs, admitiendo su parámetro `next`.
- SMTP propio con un dominio verificado, por ejemplo en Resend. Sin él, solo reciben correos los miembros de la organización de Supabase.
- `SUPABASE_SECRET_KEY` y el resto de variables en el servicio de alojamiento.
- Pantalla de consentimiento de Google publicada, no en modo de pruebas.
- Valorar CAPTCHA y límites de envío.

## Decisiones tomadas y descartadas

- **Sí:** todo en un spec, por decisión del usuario. **No:** dividirlo en acceso y puntuaciones, que era la recomendación.
- **Sí:** correo, Google y GitHub, porque los botones ya existen en el diseño.
- **Sí:** confirmación obligatoria del correo. **No:** entrar al instante, porque admite correos ajenos.
- **Sí:** envío de pruebas de Supabase por ahora. **No:** SMTP propio, que necesita un dominio.
- **Sí:** entrar con correo o con nombre. Obliga a usar la clave secreta en el servidor. **No:** una función pública que devuelva el correo, porque lo expondría.
- **Sí:** crear el perfil al confirmar el correo. **No:** un trigger al registrarse, porque una cuenta sin confirmar bloquearía el nombre para siempre.
- **Sí:** nombre único y fijo. **No:** editable, porque obliga a decidir qué pasa con los rankings guardados.
- **Sí:** nombres de cuenta limitados a `A-Z`, `Ñ`, `0-9`, `_` y `-`. Los invitados conservan la regla del SPEC 06.
- **Sí:** los invitados siguen guardando puntuaciones. **No:** exigir cuenta.
- **Sí:** la suplantación se bloquea en las políticas de la base de datos. **No:** solo en la interfaz, que se puede saltar.
- **Sí:** `user_id` lo rellena la base de datos. **No:** enviarlo desde el cliente.
- **Sí:** las direcciones de retorno salen del origen actual. **No:** una variable con la URL de la app.
- **Sí:** correos con los dos idiomas. **No:** elegir según el idioma del registro.
- **Sí:** cerrar sesión solo en el navegador actual. **No:** en todos los dispositivos.
- **Sí** (al implementar): `/auth/confirm` acepta también el `code` del enlace por defecto, porque los correos seguían saliendo con las plantillas de Supabase. Con ellas el enlace solo sirve en el mismo navegador y el texto va en inglés. **No:** tratarlo en `/auth/callback`, como apuntaba la alternativa de los riesgos.

## Riesgos identificados

| Riesgo                                                                                             | Mitigación                                                                                                                                              |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El envío de Supabase tiene un límite por hora muy bajo y solo llega a miembros de la organización  | Probar con el correo de la organización y generar el resto de enlaces con `generateLink`                                                                |
| El panel no permite editar las plantillas con el envío incluido                                    | Comprobarlo en el paso 3. Alternativa: el enlace por defecto, que vuelve con un `code` y se trata en `/auth/callback`; solo sirve en el mismo navegador |
| La clave secreta da acceso total a la base de datos                                                | Solo en `lib/supabase/admin.ts`, con `server-only`, y comprobación del bundle en los criterios                                                          |
| La entrada con nombre sale desde el servidor, así que todos comparten el límite de intentos por IP | Asumido con el tráfico actual. Entrar con correo va directo. Si crece, activar el reenvío de IP de Supabase                                             |
| Un invitado registra antes que otro jugador el nombre que este usaba                               | Asumido: el primero en registrarse se lo queda, y las filas antiguas no se vinculan                                                                     |
| Un invitado imita un nombre con caracteres parecidos (`KΑI` con alfa griega)                       | Asumido: el invitado conserva nombre libre. Restringirlo queda para otro spec                                                                           |
| Tras una Server Action, el cliente del navegador no se entera de la sesión nueva                   | Llamar a `refresh()` antes de navegar                                                                                                                   |
| La sesión caduca durante la partida y el guardado llega como invitado                              | La base de datos lo rechaza por usar el nombre de una cuenta; se muestra el aviso y la puntuación no se pierde mientras siga abierto el modal           |
| Algunos filtros de correo abren los enlaces y los gastan                                           | El aviso de enlace usado permite pedir otro                                                                                                             |
