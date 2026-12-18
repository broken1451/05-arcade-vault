# SPEC 10 — Juego SERPENTINA (Snake) en el reproductor

> **Estado:** aprobado
> **Depende de:** SPEC 06, SPEC 07, SPEC 09
> **Fecha:** 2026-12-18
> **Objetivo:** Crear un juego de Snake original en la ficha `serpentina` como cuarto juego real, con las frutas de `references/sources-assets/snake-assets/` como comida, HUD de la app y ranking en Supabase.

## Por qué existe este spec

`serpentina` sigue simulada y no hay un Snake terminado que portar, así que el motor se escribe desde cero con las reglas de este spec. El registro de juegos (SPEC 07) y el campo `credit` (SPEC 09) ya existen, por lo que el juego solo añade un motor, sus assets y su entrada. Los assets aportados son solo frutas: la serpiente se dibuja en canvas con los colores neón de la app.

## Alcance

**Dentro:**

- Motor de SERPENTINA en TypeScript, escrito desde cero: tablero de casillas, serpiente que crece, frutas, niveles por velocidad, derrota por choque y victoria al llenar el tablero.
- Frutas pixel-art del spritesheet `fruits.png` (fila central), con una fruta distinta al azar en cada aparición.
- Serpiente y tablero con estética neón, con los colores de `app/globals.css`.
- Control con flechas y `WASD`, con cola de 2 giros.
- HUD de la app con puntuación y nivel (sin vidas).
- Pantalla de inicio, pausa, fin de partida y guardado, a cargo de la app.
- Crédito de los sprites en la pantalla de inicio y en `CREDITS.md`.
- Ranking de `serpentina` activado en Supabase.

**Fuera de alcance (para otros specs):**

- Controles táctiles y gestos de deslizamiento.
- Obstáculos, muros interiores, power-ups, frutas especiales y modos de juego (por ejemplo, tablero toroidal).
- Temas de pantalla, skins y selector de nivel.
- Sonido y tecla `M`.
- Interpolación entre casillas: la serpiente se mueve casilla a casilla.
- Cambios en los textos, la portada o el color de la ficha.
- Convertir en juegos reales las otras fichas simuladas.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos nuevos. Solo cambia una fila, con una migración nueva:

| Tabla   | Fila                | Columna           | Antes   | Después |
| ------- | ------------------- | ----------------- | ------- | ------- |
| `games` | `id = 'serpentina'` | `has_leaderboard` | `false` | `true`  |

El contrato de `lib/engine.ts` no cambia. El motor exporta `createSerpentina`, de tipo `CreateGame`, y no usa `GameOptions`. `GameStats` ya tiene `lives` y `level` opcionales: el motor solo informa `score` y `level`, y el HUD ya oculta "Vidas" cuando `lives` es `undefined`.

### Registro

Entrada nueva en `components/games/registry.ts`. No hay campos nuevos en `RealGame` y no se usa `extras`.

| Campo         | Valor de `serpentina`                             |
| ------------- | ------------------------------------------------- |
| `create`      | `createSerpentina`                                |
| `title`       | `"SERPENTINA"`                                    |
| `startPrompt` | `"PULSA ESPACIO PARA EMPEZAR"`                    |
| `hud`         | `{ level: 1 }`                                    |
| `credit`      | `"Sprites: Google Snake (The Spriters Resource)"` |

| Teclas                 | Acción |
| ---------------------- | ------ |
| `←` `↑` `↓` `→` `WASD` | Mover  |
| `P` `Esc`              | Pausa  |

### Reglas de SERPENTINA

**Mundo**

- Tablero de 20 × 15 casillas de 32 × 32 px. Mundo lógico de 640 × 480, escalado y centrado, con fondo negro.
- Rejilla tenue visible, con el color `--green` a baja opacidad.
- `dt` limitado a 50 ms. El movimiento usa un acumulador de tiempo: un paso por cada intervalo de la velocidad del nivel.

**Estado inicial**

- Longitud 3, en la fila 7: cabeza en la casilla (6, 7) y cuerpo en (5, 7) y (4, 7). Dirección inicial: derecha.
- La serpiente está quieta hasta la primera pulsación de dirección. El `Espacio` que cierra la pantalla de inicio no la mueve.
- La primera pulsación válida fija la dirección y arranca el movimiento. `←` (inverso a la dirección inicial) se ignora.
- Hay una fruta en el tablero desde el principio.

**Movimiento y giros**

- Cada paso mueve la cabeza una casilla en la dirección actual. El cuerpo la sigue.
- Se guardan hasta 2 giros pendientes en una cola; cada paso consume uno.
- Un giro de 180° respecto a la última dirección encolada se ignora.
- Un giro igual a la última dirección encolada se ignora.

**Velocidad y nivel**

| Nivel          | Casillas/s   | Intervalo (ms) |
| -------------- | ------------ | -------------- |
| 1              | 8            | 125            |
| 2              | 9            | ≈ 111          |
| 3              | 10           | 100            |
| …              | +1 por nivel | …              |
| 9 y superiores | 16 (tope)    | 62,5           |

- El nivel es `1 + floor(frutas comidas / 5)`.
- La velocidad es `min(16, 7 + nivel)` casillas/s.
- El nivel no tiene tope; solo la velocidad.

**Frutas**

- Hay una sola fruta a la vez, en una casilla libre al azar (no ocupada por la serpiente).
- Al comerla, la serpiente crece una casilla y aparece otra fruta de un tipo distinto al anterior.
- El tipo sale de las 22 frutas del atlas, de las que se usa la lista completa.
- Cada fruta se dibuja centrada en su casilla y escalada para caber en 28 × 28 px, sin deformar la proporción.

**Puntuación**

| Acción                       | Puntos     |
| ---------------------------- | ---------- |
| Comer una fruta              | 10 × nivel |
| Llenar el tablero (victoria) | +1.000     |

- El nivel que se aplica es el que había antes de comer la fruta.
- Máximo posible: 90.700 (89.700 por 297 frutas y 1.000 de bonus), muy por debajo del límite de 1.000.000.

**Fin de partida**

- **Derrota:** la cabeza sale del tablero o entra en una casilla del cuerpo. La cola cuenta como libre en el paso en que se mueve. El modal muestra "FIN DEL JUEGO".
- **Victoria:** la serpiente ocupa las 300 casillas. Se suma el bonus y el modal muestra "¡VICTORIA!".
- El motor solo pasa un `ChallengeOutcome` (`{ won: true, text: "" }`) a `onGameOver` en la victoria. El reproductor ya lo convierte en el título.
- `onGameOver` se llama una vez por partida.

### Controles

- `←` `↑` `↓` `→` y `A` `W` `S` `D` equivalen entre sí.
- Las flechas y `Espacio` no desplazan la página ni pulsan botones durante la partida.
- El motor captura teclas solo con la partida en marcha e ignora los campos de texto.
- Al pausar o reanudar se vacía la cola de giros.

### Gráficos

| Archivo en `public/games/serpentina/` | Origen                                              |
| ------------------------------------- | --------------------------------------------------- |
| `fruits.png`                          | `references/sources-assets/snake-assets/fruits.png` |
| `CREDITS.md`                          | Nuevo: acredita el origen de los sprites            |

- `lib/serpentina/sprites.ts` (nuevo) exporta las coordenadas `{ x, y, w, h }` de las 22 frutas de la fila central, tomadas de `snake-assets/sprites.js` (`y = 136`, `h = 160`). No se carga `sprites.js` ni se usa `window.SPRITE_ATLAS`.
- La hoja mide 3790 × 442 px. Solo se usa la fila central (pixel-art).
- La partida no avanza hasta que `fruits.png` ha cargado.
- Cabeza: `--cyan`. Cuerpo: `--green`. La cabeza lleva dos ojos negros orientados según la dirección.
- Si el spritesheet falla al cargar, el juego dibuja la fruta como un círculo `--magenta` y sigue funcionando.
- El canvas no muestra puntuación, nivel, "PAUSA" ni "GAME OVER".

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual del reproductor.

1. Copiar `fruits.png` a `public/games/serpentina/` y crear `CREDITS.md`. Verificación: `/games/serpentina/fruits.png` se ve en el navegador.
2. Crear `lib/serpentina/sprites.ts` con las 22 frutas del atlas. Verificación: `npm run build` compila.
3. Crear `lib/serpentina/engine.ts` con `createSerpentina`, según las reglas de este spec. Sin variables globales ni acceso a `window` al importar. Colores leídos con `getComputedStyle`. Captura teclas solo con la partida en marcha, ignora los campos de texto y `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners. Verificación: `npm run build` compila.
4. Añadir la entrada `serpentina` al registro en `components/games/registry.ts`. Verificación: se juega una partida completa en `/games/serpentina/jugar` y el HUD no muestra "Vidas".
5. Crear en `supabase/migrations/` la migración `<marca de tiempo>_spec_10_ranking_serpentina.sql` que pone `has_leaderboard = true` en `serpentina`, y aplicarla con el MCP de Supabase. Verificación: una partida guardada aparece en `/games/serpentina` y en `/salon`.
6. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/serpentina/jugar`, `/games/asteroides/jugar`, `/games/caida/jugar`, `/games/bloque-buster/jugar` y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` en la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en el nivel 1 con 0 puntos, longitud 3 y la serpiente quieta.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Asteroides, CAÍDA, BLOQUE BUSTER y los juegos simulados siguen funcionando.

**Juego**

- [ ] La pantalla de inicio muestra los controles y "Sprites: Google Snake (The Spriters Resource)".
- [ ] El HUD muestra puntuación y nivel, y no muestra vidas.
- [ ] La serpiente no se mueve hasta la primera pulsación de dirección, y `←` no la mueve al inicio.
- [ ] Las flechas y `WASD` giran la serpiente.
- [ ] Un giro de 180° se ignora.
- [ ] Dos giros pulsados dentro de un mismo paso se aplican en pasos consecutivos.
- [ ] Las flechas y `Espacio` no desplazan la página durante la partida.
- [ ] Comer una fruta alarga la serpiente una casilla y suma 10 por el nivel.
- [ ] La nueva fruta nunca aparece sobre la serpiente y su tipo es distinto al anterior.
- [ ] Las frutas se ven como sprites del atlas, sin deformarse, dentro de su casilla.
- [ ] Al comer 5 frutas el HUD sube de nivel y la serpiente se mueve más rápido.
- [ ] A partir del nivel 9 la velocidad no sigue aumentando.
- [ ] Salir del tablero abre el modal con "FIN DEL JUEGO".
- [ ] Morderse el cuerpo abre el modal con "FIN DEL JUEGO".
- [ ] Moverse a la casilla que deja libre la cola no cuenta como choque.
- [ ] Llenar las 300 casillas suma 1.000 y abre el modal con "¡VICTORIA!".
- [ ] El canvas no muestra marcador, nivel ni "GAME OVER".

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'serpentina'`.
- [ ] La puntuación aparece en `/games/serpentina` y en `/salon`.
- [ ] En `games`, solo `asteroides`, `caida`, `bloque-buster` y `serpentina` tienen `has_leaderboard = true`.

## Decisiones tomadas y descartadas

- **Sí:** usar la ficha `serpentina`. **No:** crear una ficha `snake` nueva, que duplicaría la del catálogo.
- **Sí:** muro mortal. **No:** tablero toroidal ni 3 vidas, que alejan el juego del Snake clásico y rebajan la dificultad del ranking.
- **Sí:** 10 × nivel por fruta, un nivel cada 5 frutas y velocidad de 8 a 16 casillas/s. **No:** 10 puntos fijos ni valores distintos por tipo de fruta.
- **Sí:** victoria al llenar el tablero, con bonus de 1.000. **No:** solo derrota.
- **Sí:** serpiente dibujada en neón y frutas del spritesheet. **No:** todo neón ni una sola fruta fija.
- **Sí:** flechas y `WASD` con cola de 2 giros. **No:** solo flechas, que pierden giros rápidos.
- **Sí:** HUD con puntuación y nivel. **No:** vidas, ni un campo de longitud nuevo en `GameStats`.
- **Sí:** sin sonido, porque los assets aportados no incluyen audio. **No:** inventar sonidos sintetizados.
- **Sí:** reutilizar el registro y el campo `credit` existentes. **No:** tocar `RealGame`, `game-player.tsx` ni `game-start.tsx`.
- **Sí:** crédito genérico "Google Snake (The Spriters Resource)", porque `sprites.js` solo cita esa página y no un autor.

## Riesgos identificados

| Riesgo                                                                    | Mitigación                                                                                                                                 |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Los sprites proceden del juego Snake de Google, sin licencia explícita    | Acreditar la fuente en pantalla y en `CREDITS.md`. Si la app se publica con fines comerciales, revisar la licencia o sustituir las frutas. |
| Dos pulsaciones rápidas dentro de un paso provocan un giro de 180° mortal | Cola de 2 giros y comparación con la última dirección encolada, no con la dirección actual.                                                |
| El spritesheet tarda en cargar o falla                                    | No avanzar la partida hasta que cargue; si falla, dibujar un círculo `--magenta`.                                                          |
| El tablero casi lleno hace lento buscar casillas libres al azar           | Elegir entre la lista de casillas libres, no por reintentos.                                                                               |
| Con `cacheComponents`, el catálogo puede seguir sin ranking               | Comprobar el modal de `serpentina` tras aplicar la migración y reconstruir si falta.                                                       |
| Las flechas desplazan la página o pulsan botones                          | `preventDefault` solo con la partida en marcha, sin capturar campos de texto.                                                              |

## Qué **no** está en este spec

- Controles táctiles.
- Obstáculos, power-ups, frutas especiales ni modos de juego.
- Temas, skins ni selector de nivel.
- Sonido.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec.
