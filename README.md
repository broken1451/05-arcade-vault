## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```

## Commands

- `npm run dev` — start dev server (Next.js with Turbopack)
- `npm run build` / `npm start` — production build / serve
- `npm run lint` — ESLint (flat config in `eslint.config.mjs`; there is no `--fix` baked into the script)
- No test runner is configured yet.

## Cuentas de jugador

Se puede jugar como invitado o con una cuenta de Supabase Auth (correo, Google o GitHub). Cada cuenta tiene un nombre único y fijo que firma sus puntuaciones; los invitados guardan con nombre libre, salvo que sea el de una cuenta.

| Ruta                | Función                               |
| ------------------- | ------------------------------------- |
| `/auth`             | Iniciar sesión y crear cuenta         |
| `/auth/recuperar`   | Pedir el enlace para cambiar la clave |
| `/auth/nueva-clave` | Escribir la contraseña nueva          |
| `/auth/nombre`      | Elegir el nombre de una cuenta sin él |
| `/auth/confirm`     | Destino de los enlaces de los correos |
| `/auth/callback`    | Vuelta de Google y GitHub             |

Tablas: `games`, `scores` (con `user_id` en las puntuaciones de cuenta) y `profiles` (nombre público de cada cuenta).

## Configuración

Copia `.env.example` a `.env.local` y rellena los valores. `SUPABASE_SECRET_KEY` (`sb_secret_...`) solo se usa en el servidor: no la publiques ni le pongas el prefijo `NEXT_PUBLIC_`.

En el panel de Supabase:

- URL Configuration: Site URL `http://localhost:3000` y Redirect URL `http://localhost:3000/**`.
- Email: confirmación activa y la regla de contraseña de "Seguridad".
- Google y GitHub: activados, con el retorno `<NEXT_PUBLIC_SUPABASE_URL>/auth/v1/callback` en cada app OAuth.
- Email Templates: copiar `supabase/templates/confirmation.html` y `recovery.html`.

Antes de publicar, ver "Antes de publicar" en `specs/20-autenticacion-y-cuentas.md`.

## Seguridad

Detalle en `specs/21-seguridad-basica.md`.

En el código y la base de datos:

- RLS activo en `games`, `scores` y `profiles`; la clave pública no puede modificar ni borrar puntuaciones.
- `next.config.ts` añade `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security` y `Permissions-Policy`.
- Las contraseñas nuevas piden 8 caracteres o más, con minúscula, mayúscula, número y símbolo (`lib/auth.ts`). Las anteriores siguen sirviendo para entrar.
- `proxy.ts` redirige a `/auth` a quien entra sin sesión en `/auth/nombre` o `/auth/nueva-clave`, y saca de `/auth` a quien ya tiene la sesión iniciada.
- `rls_auto_enable()` no se puede ejecutar con la API.

Ajustes a mano en el panel de Supabase (**pendientes de comprobar**: el 2026-12-29 la API seguía aceptando contraseñas de 6 caracteres sin requisitos):

| Ajuste                                           | Valor                                      |
| ------------------------------------------------ | ------------------------------------------ |
| Auth, Email: longitud mínima de contraseña       | 8                                          |
| Auth, Email: requisitos de contraseña            | Minúsculas, mayúsculas, números y símbolos |
| Auth, Rate Limits: registros e inicios de sesión | 10 cada 5 minutos por IP                   |

Sin hacer:

- Protección contra contraseñas filtradas (requiere el plan Pro; el panel muestra el aviso).
- CAPTCHA.
- `Content-Security-Policy`.
- Límites en el formulario de contacto y en el guardado de puntuaciones.
- Validar en el servidor que una puntuación es legítima.
