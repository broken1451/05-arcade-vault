# SPEC 06 — Leaderboard y tabla de juegos

> **Estado:** implementado
> **Depende de:** SPEC 04, SPEC 05
> **Fecha:** 2026-12-16
> **Objetivo:** Guardar el catálogo de juegos y las puntuaciones de Asteroides en Supabase, y mostrar un leaderboard real en el Salón de la Fama y en el detalle de cada juego.

## Por qué existe este spec

El catálogo está fijo en `lib/games.ts`, las puntuaciones se quedan en `localStorage` y los rankings se inventan con `seededScores`. SPEC 04 dejó la conexión con Supabase, todavía sin tablas, y SPEC 05 añadió el primer juego real.

## Alcance

**Dentro:**

- Tablas `games` y `scores`, vista `game_stats`, restricciones y políticas RLS.
- Migraciones SQL en `supabase/migrations/`, aplicadas con el MCP de Supabase, y tipos TypeScript generados.
- Carga inicial de las 8 fichas actuales.
- La app lee el catálogo desde Supabase, que pasa a ser la única fuente.
- Guardado anónimo (nombre libre) de las puntuaciones de Asteroides.
- Leaderboard real en `/salon` y en `/games/[id]`.
- "Mejor puntuación" y "Partidas" calculadas a partir de las puntuaciones guardadas.
- Estados de carga, vacío y error con reintento.
- Dejar de escribir en `av_scores`.

**Fuera de alcance (para otros specs):**

- Registro, inicio de sesión y Supabase Auth.
- Validación de puntuaciones en servidor, anti-trampas y límite de frecuencia.
- Ranking de los otros 7 juegos, que siguen simulados.
- "Actividad en vivo" y "Top jugadores" del Home, y sus cifras fijas, que siguen inventadas.
- Mostrar tu posición en el modal de fin de partida.
- Actualización del ranking en tiempo real (Realtime).
- Panel para administrar juegos.
- Migrar o borrar las puntuaciones guardadas en `av_scores`.
- Tests automatizados.

## Modelo de datos

### Tabla `games`

| Columna           | Tipo      | Reglas                                        |
| ----------------- | --------- | --------------------------------------------- |
| `id`              | `text`    | Clave primaria (`"asteroides"`, `"caida"`, …) |
| `title`           | `text`    | No nulo                                       |
| `short`           | `text`    | No nulo                                       |
| `long`            | `text`    | No nulo                                       |
| `cat`             | `text`    | `ARCADE`, `PUZZLE`, `SHOOTER` o `VERSUS`      |
| `cover`           | `text`    | No nulo, clase CSS                            |
| `color`           | `text`    | `cyan`, `magenta`, `green` o `yellow`         |
| `has_leaderboard` | `boolean` | No nulo; `true` solo en `asteroides`          |
| `sort_order`      | `integer` | No nulo, conserva el orden actual             |

### Tabla `scores`

| Columna      | Tipo          | Reglas                                                  |
| ------------ | ------------- | ------------------------------------------------------- |
| `id`         | `bigint`      | Identidad, clave primaria                               |
| `game_id`    | `text`        | No nulo, referencia a `games.id`                        |
| `name`       | `text`        | No nulo, 1 a 10 caracteres sin contar espacios extremos |
| `score`      | `integer`     | No nulo, entre 0 y 1.000.000                            |
| `created_at` | `timestamptz` | No nulo, por defecto `now()`                            |

Índice: `(game_id, score desc, created_at asc)`.

### Vista `game_stats`

Una fila por juego con `game_id`, `best` (máximo, nulo si no hay puntuaciones) y `plays` (número de puntuaciones guardadas). Se crea con `security_invoker`.

### Permisos (RLS activado en ambas tablas)

- `games`: solo lectura pública.
- `scores`: lectura pública e inserción pública, sin actualizar ni borrar.
- La inserción exige que el juego tenga `has_leaderboard = true`.
- El cliente no puede fijar `id` ni `created_at`.

### Código

```ts
// lib/games.ts (se eliminan GAMES, PLAYERS y seededScores)
export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: NeonColor;
  hasLeaderboard: boolean;
  best: number | null; // null: sin puntuaciones
  plays: number;
}

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string; // dd/mm/aaaa
}
```

| Archivo                  | Contenido                                                       |
| ------------------------ | --------------------------------------------------------------- |
| `lib/supabase/types.ts`  | Tipos generados de la base de datos.                            |
| `lib/supabase/public.ts` | Cliente sin cookies, para leer datos públicos en el servidor.   |
| `lib/data/games.ts`      | `getGames()` y `getGame(id)`, con `best` y `plays`.             |
| `lib/data/scores.ts`     | `getTopScores(client, gameId, limit)` y `saveScore(client, …)`. |

### Reglas del ranking

- Cuentan todas las partidas; un nombre puede aparecer varias veces.
- Orden: puntuación descendente y, en empate, la más antigua primero.
- Top 12 en el Salón y top 10 en el detalle, como hoy.
- En el Salón, "Tu mejor marca" es la mejor puntuación guardada con el nombre de la sesión actual, con su posición real. Sin sesión o sin marca, no se muestra.

## Plan de implementación

Antes de escribir código, leer en `node_modules/next/dist/docs/` las guías de Cache Components, obtención de datos, `generateStaticParams`, `notFound` y manejo de errores, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual.

1. Crear en `supabase/migrations/` las migraciones del esquema (tablas, índice, vista, permisos) y de la carga de las 8 fichas. Aplicarlas con el MCP de Supabase y generar `lib/supabase/types.ts`. Verificación: `games` tiene 8 filas y los avisos de seguridad de Supabase no señalan las tablas ni la vista.
2. Crear `lib/supabase/public.ts`, `lib/data/games.ts` y `lib/data/scores.ts`, y tipar los clientes existentes. Verificación: `npm run build` compila y la app se ve igual.
3. Pasar el catálogo a Supabase: las páginas de Home, biblioteca, detalle, reproductor y Salón leen los juegos en el servidor y los entregan a los componentes por props. Quitar `GAMES` y `generateStaticParams`. Añadir el estado de error con botón de reintento. Las tarjetas y el detalle muestran `best` y `plays`, o "—" si no hay datos. Verificación: las 8 fichas se ven en el mismo orden.
4. En `components/game-player.tsx`, guardar en Supabase la puntuación de los juegos con `hasLeaderboard`. El botón muestra "GUARDANDO…", queda deshabilitado mientras tanto y, si falla, permite reintentar sin perder el nombre ni la puntuación. Los demás juegos muestran "ESTE JUEGO AÚN NO TIENE RANKING" en lugar del formulario. Quitar `saveScore` y `av_scores` de `lib/session.tsx`. Verificación: tras una partida aparece una fila nueva en `scores`.
5. En `app/games/[id]/page.tsx`, mostrar el top 10 real, leído en cada visita dentro de `Suspense`, con estados de carga, vacío y error. Verificación: la partida guardada aparece en el detalle.
6. En `components/hall-of-fame.tsx`, leer el top 12 del juego seleccionado con el cliente de navegador. La pestaña inicial es Asteroides. El podio admite menos de 3 puntuaciones. Verificación: cambiar de pestaña muestra datos reales o el estado vacío.
7. Borrar `seededScores` y `PLAYERS`. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/home`, `/games`, `/games/asteroides`, una partida, `/salon` y un juego simulado.

## Criterios de aceptación

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `supabase/migrations/` contiene el SQL que reproduce el esquema y las 8 fichas.
- [ ] `games` tiene 8 filas y solo `asteroides` tiene `has_leaderboard = true`.
- [ ] No quedan referencias a `GAMES`, `seededScores`, `PLAYERS` ni `av_scores` en `app/`, `components/` o `lib/`.
- [ ] Cambiar el título de un juego en Supabase se refleja en la app sin tocar código (tras reconstruir, si la página está cacheada).
- [ ] Guardar una partida de Asteroides crea una fila en `scores` con `game_id`, `name` y `score` correctos.
- [ ] La partida guardada aparece en `/games/asteroides` y en `/salon`, también desde otro navegador.
- [ ] El ranking ordena por puntuación y, en empate, por antigüedad.
- [ ] Sin puntuaciones, el Salón y el detalle muestran un estado vacío, y "Mejor" muestra "—".
- [ ] Con 1 o 2 puntuaciones, el podio se ve sin errores.
- [ ] Los otros 7 juegos no permiten guardar y muestran el ranking vacío.
- [ ] Con la publishable key, insertar un nombre vacío o de 11 caracteres, una puntuación negativa o mayor que 1.000.000, o un juego sin ranking, se rechaza.
- [ ] Con la publishable key, no se puede modificar ni borrar ninguna fila, ni insertar en `games`.
- [ ] Con Supabase inaccesible, se muestra un error con reintento, no una pantalla rota.
- [ ] Si falla el guardado, el modal conserva la puntuación y permite reintentar.
- [ ] Pulsar varias veces "GUARDAR PUNTUACIÓN" crea una sola fila.
- [ ] `/games/no-existe` sigue mostrando la página not-found.
- [ ] La consola no muestra errores ni avisos de hidratación.

## Decisiones tomadas y descartadas

- **Sí:** `games` en Supabase como única fuente. **No:** catálogo local de respaldo, que obligaría a mantener dos fuentes.
- **Sí:** guardado anónimo con nombre libre. **No:** login anónimo de Supabase ni Auth previo.
- **Sí:** RLS y restricciones. **No:** ruta de servidor con secret key.
- **Sí:** ranking solo para Asteroides, marcado con `has_leaderboard`. **No:** guardar puntuaciones simuladas ni mezclar datos inventados con reales.
- **Sí:** todas las partidas cuentan. **No:** una sola marca por nombre.
- **Sí:** calcular "Mejor" y "Partidas" con una vista. **No:** columnas fijas de ejemplo. "Partidas" cuenta puntuaciones guardadas, no partidas empezadas.
- **Sí:** ignorar `av_scores`. **No:** migrarlo ni mantenerlo como respaldo.
- **Sí:** migraciones en el repositorio. **No:** cambios solo desde el panel.

## Riesgos identificados

| Riesgo                                                                   | Mitigación                                                                     |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Cualquiera puede enviar puntuaciones falsas o en masa                    | Asumido. Las restricciones limitan el formato; el anti-trampas va aparte.      |
| Los nombres son libres y pueden ser ofensivos o suplantar a otro jugador | Asumido hasta que haya Auth; se borran a mano desde Supabase.                  |
| Con `cacheComponents`, el ranking puede quedar cacheado y desactualizado | Leer las puntuaciones en cada petición, dentro de `Suspense`.                  |
| La app pasa a depender de Supabase, también al compilar                  | Estado de error con reintento, y comprobar el build con las variables puestas. |
