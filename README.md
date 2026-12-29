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
- Email: confirmación activa y contraseña de 8 caracteres como mínimo.
- Google y GitHub: activados, con el retorno `<NEXT_PUBLIC_SUPABASE_URL>/auth/v1/callback` en cada app OAuth.
- Email Templates: copiar `supabase/templates/confirmation.html` y `recovery.html`.

Antes de publicar, ver "Antes de publicar" en `specs/20-autenticacion-y-cuentas.md`.
