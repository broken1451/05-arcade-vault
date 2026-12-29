# Auditorías de seguridad

Estado de lo auditado por el agente `audit-app`. El detalle de cada auditoría queda en su log, fuera de Git.

## Auditorías

| Fecha | Rama | Commit | Alcance | Crítica | Alta | Media | Baja | Log |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-29 | `spec-21-seguridad-basica` | `febdf35` | Completa; base de datos real no comprobada (sin conexión de lectura) | 0 | 0 | 2 | 1 | `audit-logs/2026-12-29-1601.md` |
| 2026-12-29 | `spec-21-seguridad-basica` | `febdf35` | Solo base de datos real | 0 | 0 | 1 | 1 | `audit-logs/2026-12-29-1612.md` |

## Cobertura

En la base de datos, la fecha es la de la última consulta al estado real; `nunca` indica que no se ha consultado.

| Área | Punto | Última fecha | Commit | Estado | Archivos u objetos |
| --- | --- | --- | --- | --- | --- |
| Base de datos | RLS | 2026-12-29 | `febdf35` | correcto | Tablas de `public`, `ensure_rls` |
| Base de datos | Políticas | 2026-12-29 | `febdf35` | correcto | `games`, `scores`, `profiles` |
| Base de datos | Permisos | 2026-12-29 | `febdf35` | hallazgo | Tablas y columnas de `public` |
| Base de datos | Funciones y vistas | 2026-12-29 | `febdf35` | correcto | `rls_auto_enable()`, `game_stats` |
| Base de datos | Reglas del SPEC 20 | 2026-12-29 | `febdf35` | hallazgo | `profiles`, `scores` |
| Base de datos | Otros esquemas | 2026-12-29 | `febdf35` | parcial: permisos y `storage` correctos; lista de esquemas expuestos no comprobada | `storage` y esquemas expuestos |
| Base de datos | Avisos | 2026-12-29 | `febdf35` | aceptado: solo el de contraseñas filtradas | Avisos de seguridad de Supabase |
| Base de datos | Diferencias | 2026-12-29 | `febdf35` | correcto | `supabase/migrations/` |
| Aplicación | Claves | 2026-12-29 | `febdf35` | correcto | Repositorio, historial, `lib/supabase/admin.ts` |
| Aplicación | Navegador | 2026-12-29 | `febdf35` | correcto | `.next/static` |
| Aplicación | Sesión | 2026-12-29 | `febdf35` | correcto | `proxy.ts`, `lib/supabase/proxy.ts`, `lib/session.tsx`, `app/auth/confirm`, `app/auth/callback` |
| Aplicación | Redirecciones | 2026-12-29 | `febdf35` | hallazgo | `lib/auth.ts` y los usos de `safeNext` |
| Aplicación | Enumeración de cuentas | 2026-12-29 | `febdf35` | parcial: entrada con nombre correcta; registro y recuperación no comprobados | `app/auth/actions.ts`, `components/auth-form.tsx`, `components/recover-form.tsx` |
| Aplicación | Server Actions y route handlers | 2026-12-29 | `febdf35` | hallazgo | `app/auth/actions.ts`, `app/about/actions.ts`, `app/api/health/supabase`, `app/auth/confirm`, `app/auth/callback` |
| Aplicación | XSS e inyección | 2026-12-29 | `febdf35` | correcto | `app/`, `components/`, `lib/`, `supabase/templates/` |
| Aplicación | Headers | 2026-12-29 | `febdf35` | correcto | `next.config.ts`, `proxy.ts` |
| Aplicación | Contraseña | 2026-12-29 | `febdf35` | correcto | `lib/auth.ts` y los formularios de cuenta |
| Aplicación | Dependencias | 2026-12-29 | `febdf35` | correcto | `package-lock.json` |

## Hallazgos

| Id | Gravedad | Resumen | Archivo u objeto | Estado | Detectado | Último cambio |
| --- | --- | --- | --- | --- | --- | --- |
| AUD-001 | Media | La validación de la ruta de retorno es incompleta | `lib/auth.ts` | abierto | 2026-12-29 | 2026-12-29 |
| AUD-002 | Media | Falta reforzar una restricción de las puntuaciones | `public.scores` | abierto | 2026-12-29 | 2026-12-29 |
| AUD-003 | Baja | Falta una validación de entrada en el acceso con nombre | `app/auth/actions.ts` | abierto | 2026-12-29 | 2026-12-29 |
| AUD-004 | Baja | Los permisos por defecto de los objetos nuevos son más amplios de lo necesario | Esquema `public` | abierto | 2026-12-29 | 2026-12-29 |
