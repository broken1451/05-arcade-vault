# Juegos implementados

Juegos de Arcade Vault que funcionan: tienen motor propio y ranking real. Datos de la tabla `games` de Supabase (`has_leaderboard = true`), contrastados con `components/games/registry.ts` el 2026-12-18.

| Juego         | `id`            | Categoría | Motor                         | Spec                                                                                                  |
| ------------- | --------------- | --------- | ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| BLOQUE BUSTER | `bloque-buster` | ARCADE    | `lib/bloque-buster/engine.ts` | [09](../specs/09-juego-bloque-buster.md)                                                              |
| CAÍDA         | `caida`         | PUZZLE    | `lib/caida/engine.ts`         | [07](../specs/07-juego-caida.md), [08](../specs/08-caida-completa.md)                                 |
| SERPENTINA    | `serpentina`    | ARCADE    | `lib/serpentina/engine.ts`    | [10](../specs/10-juego-serpentina.md)                                                                 |
| ASTEROIDES    | `asteroides`    | SHOOTER   | `lib/asteroids/engine.ts`     | [05](../specs/05-juego-asteroides.md)                                                                 |

Cada juego se abre en `/games/<id>` y se juega en `/games/<id>/jugar`. Todos empiezan con Espacio.

## BLOQUE BUSTER

Rebota la pelota y destruye muros de neón. Estilo Arkanoid.

- **HUD:** puntuación, vidas (3) y nivel.
- **Créditos:** sprites de Petraheim.

| Teclas           | Acción    |
| ---------------- | --------- |
| `←` `→` o ratón  | Mover     |
| `Espacio` o clic | Sacar     |
| `M`              | Silenciar |
| `P` `Esc`        | Pausa     |

## CAÍDA

Encaja las piezas antes de que el techo te aplaste. Estilo Tetris.

- **HUD:** puntuación, líneas y nivel.
- **Extras:** temas, skins, sonido, desafíos y menú de pausa completo. Es el único juego que los tiene.

| Teclas      | Acción             |
| ----------- | ------------------ |
| `←` `→`     | Mover              |
| `↑` `X`     | Rotar              |
| `↓`         | Bajar              |
| `Espacio`   | Soltar             |
| `C` `Shift` | Reserva            |
| `1` `2` `3` | Power-up           |
| `R`         | Rayo fila/columna  |
| `Q`         | Habilidades        |
| `M`         | Silenciar          |
| `P` `Esc`   | Pausa              |

## SERPENTINA

Crece sin morder tu propia cola. Estilo Snake.

- **HUD:** puntuación y nivel.
- **Créditos:** sprites de Google Snake (The Spriters Resource).

| Teclas                   | Acción |
| ------------------------ | ------ |
| `←` `↑` `↓` `→` o `WASD` | Mover  |
| `P` `Esc`                | Pausa  |

## ASTEROIDES

Pulveriza asteroides en gravedad cero. Estilo Asteroids.

- **HUD:** puntuación, vidas (3) y nivel.

| Teclas    | Acción    |
| --------- | --------- |
| `←` `→`   | Rotar     |
| `↑`       | Propulsar |
| `Espacio` | Disparar  |
| `P` `Esc` | Pausa     |
