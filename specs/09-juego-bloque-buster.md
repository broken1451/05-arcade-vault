# SPEC 09 — Juego BLOQUE BUSTER en el reproductor

> **Estado:** aprobado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-17
> **Objetivo:** Portar el juego de `references/started-games/04-arkanoid/` a la ficha `bloque-buster` como tercer juego real, con sus sprites y sonidos, físicas mejoradas, HUD de la app y ranking en Supabase.

## Por qué existe este spec

`bloque-buster` sigue simulada y ya hay un Arkanoid terminado que encaja con su ficha. El registro de juegos del SPEC 07 ya existe, así que este juego solo añade un motor, sus assets y su entrada.

## Alcance

**Dentro:**

- Motor de BLOQUE BUSTER en TypeScript, portado de `game.js` y `levels.js`: 5 niveles, 3 vidas y explosión de bloques.
- Físicas mejoradas: saque manual, ángulo de rebote según el punto de la paleta y rebote lateral en los bloques.
- Sprites y sonidos originales, copiados a `public/games/bloque-buster/`.
- Control con teclado y ratón.
- HUD de la app con puntuación, vidas y nivel.
- Pantalla de inicio, pausa, fin de partida y guardado, a cargo de la app.
- Crédito al autor de los sprites en la pantalla de inicio.
- Ranking de `bloque-buster` activado en Supabase.

**Fuera de alcance (para otros specs):**

- Power-ups y bloques resistentes.
- Controles táctiles.
- Selector de nivel.
- Temas de pantalla y skins.
- Botón y control de volumen.
- Cambios en los textos, la portada o el color de la ficha.
- Convertir en juegos reales las otras fichas simuladas.
- Tests automatizados.

## Modelo de datos

No hay tablas, columnas, políticas ni tipos nuevos. Solo cambia una fila, con una migración nueva:

| Tabla   | Fila                   | Columna           | Antes   | Después |
| ------- | ---------------------- | ----------------- | ------- | ------- |
| `games` | `id = 'bloque-buster'` | `has_leaderboard` | `false` | `true`  |

El contrato de `lib/engine.ts` no cambia. El motor exporta `createBloqueBuster`, de tipo `CreateGame`, y no usa `GameOptions`.

### Registro

`RealGame`, en `components/games/registry.ts`, gana un campo opcional `credit?: string`, que la pantalla de inicio muestra bajo los controles.

| Campo         | Valor de `bloque-buster`       |
| ------------- | ------------------------------ |
| `create`      | `createBloqueBuster`           |
| `title`       | `"BLOQUE BUSTER"`              |
| `startPrompt` | `"PULSA ESPACIO PARA EMPEZAR"` |
| `hud`         | `{ lives: 3, level: 1 }`       |
| `credit`      | `"Sprites: Petraheim"`         |

| Teclas           | Acción    |
| ---------------- | --------- |
| `←` `→` `Ratón`  | Mover     |
| `Espacio` `Clic` | Sacar     |
| `M`              | Silenciar |
| `P` `Esc`        | Pausa     |

### Reglas de BLOQUE BUSTER

**Mundo**

- Mundo lógico de 800 × 600, escalado y centrado, con fondo negro.
- Paleta de 81 × 14 en `y = 560`, a 400 px/s. Empieza centrada.
- Pelota de 16 × 16.
- Rejilla de 10 × 6 bloques de 64 × 24, con origen en (80, 80).
- `dt` limitado a 50 ms.

**Niveles**

Los patrones y colores son los de `levels.js`.

| Nivel | Patrón           | Bloques | Velocidad | Pelota (px/s) |
| ----- | ---------------- | ------- | --------- | ------------- |
| 1     | Rejilla completa | 60      | ×1.00     | ≈ 361         |
| 2     | Pirámide         | 40      | ×1.10     | ≈ 397         |
| 3     | Ajedrez          | 30      | ×1.21     | ≈ 436         |
| 4     | Filas con huecos | 39      | ×1.33     | ≈ 480         |
| 5     | Marco y cruz     | 39      | ×1.46     | ≈ 526         |

**Saque**

- Al empezar, al perder una vida y al pasar de nivel, la pelota espera pegada a la paleta y la sigue.
- `Espacio` o un clic en el juego la sacan hacia arriba y a la derecha, con `vx = 200` y `vy = -300`, por la velocidad del nivel.
- El `Espacio` que cierra la pantalla de inicio no saca la pelota.

**Rebotes**

- La velocidad es constante dentro de cada nivel. Los rebotes solo cambian la dirección.
- Paredes izquierda, derecha y superior: se invierte el eje correspondiente.
- Paleta: el ángulo respecto a la vertical depende del punto de impacto, de forma lineal. Es 0° en el centro y 60° en cada extremo.
- Bloques: un golpe lateral invierte `vx`; uno por arriba o por abajo invierte `vy`.
- Como máximo se rompe un bloque en cada paso de simulación.
- El movimiento se simula en pasos de 8 px como máximo, para que la pelota no atraviese la paleta ni los bloques.

**Puntuación**

| Acción           | Puntos                       |
| ---------------- | ---------------------------- |
| Romper un bloque | 10 × nivel                   |
| Ganar la partida | 1.000 por cada vida restante |

- El máximo posible es 8.810: 5.810 por bloques y 3.000 de bonus.

**Vidas, niveles y fin de partida**

- Se empieza con 3 vidas, en el nivel 1.
- Si la pelota cae por debajo del borde inferior, se pierde una vida.
- Al romper el último bloque de los niveles 1 a 4 se carga el siguiente. La paleta conserva su posición.
- **Derrota:** al perder la tercera vida. El modal muestra "FIN DEL JUEGO".
- **Victoria:** al romper el último bloque del nivel 5. Se suma el bonus y el modal muestra "¡VICTORIA!".
- El motor solo pasa un `ChallengeOutcome` (`{ won: true, text: "" }`) a `onGameOver` en la victoria. El reproductor ya lo convierte en el título.

### Controles

- El ratón centra la paleta en la posición del puntero sobre el juego, sin salirse de los bordes.
- La conversión de puntero a mundo tiene en cuenta el escalado y el centrado del canvas.
- En pausa, el ratón, el clic y `M` no hacen nada.
- Las flechas y `Espacio` no desplazan la página ni pulsan botones durante la partida.

### Gráficos y sonido

| Archivo en `public/games/bloque-buster/` | Origen                            |
| ---------------------------------------- | --------------------------------- |
| `spritesheet.png`                        | `assets/spritesheet-breakout.png` |
| `ball-bounce.mp3`                        | `assets/sounds/ball-bounce.mp3`   |
| `break-sound.mp3`                        | `assets/sounds/break-sound.mp3`   |
| `CREDITS.md`                             | Nuevo: acredita a Petraheim       |

- Las coordenadas de los sprites y de los 4 fotogramas de explosión son las de `assets/spritesheet.js`. La explosión dura 150 ms.
- La partida no avanza hasta que el spritesheet ha cargado.
- `ball-bounce.mp3` suena al rebotar en paredes y paleta, y `break-sound.mp3` al romper un bloque.
- El silencio y el volumen son los de la preferencia `av-sound` de CAÍDA, leída con `getSound` y `toggleMute` de `lib/caida/audio.ts`.
- El canvas no muestra puntuación, vidas, nivel, "PAUSA" ni "GAME OVER".

## Plan de implementación

Antes de escribir código Next.js, leer la guía correspondiente en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando el diseño actual del reproductor.

1. Copiar los tres assets a `public/games/bloque-buster/` y crear `CREDITS.md`. Verificación: `/games/bloque-buster/spritesheet.png` se ve en el navegador.
2. Crear `lib/bloque-buster/levels.ts` con los 5 niveles. Verificación: `npm run build` compila.
3. Crear `lib/bloque-buster/engine.ts` con `createBloqueBuster`, según las reglas de este spec. Sin variables globales ni acceso a `window` al importar. Captura teclas solo con la partida en marcha, ignora los campos de texto y `destroy()` quita todos los listeners. Verificación: `npm run build` compila.
4. Añadir `credit` a `RealGame`, mostrarlo en `components/games/game-start.tsx` (con su estilo en `app/globals.css`), pasarlo desde `components/game-player.tsx` y añadir la entrada `bloque-buster` al registro. Verificación: se juega una partida completa en `/games/bloque-buster/jugar`.
5. Crear en `supabase/migrations/` la migración que pone `has_leaderboard = true` en `bloque-buster` y aplicarla con el MCP de Supabase. Verificación: una partida guardada aparece en `/games/bloque-buster` y en `/salon`.
6. Ejecutar `npm run lint` y `npm run build`, y probar en el navegador `/games/bloque-buster/jugar`, `/games/asteroides/jugar`, `/games/caida/jugar` y un juego simulado.

## Criterios de aceptación

**Base**

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] La partida no empieza hasta pulsar `Espacio` en la pantalla de inicio.
- [ ] Se puede jugar una partida completa y el HUD coincide con el juego.
- [ ] El botón PAUSA, `P`, `Esc` y el cambio de ventana detienen la partida, y no se reanuda sola.
- [ ] El botón FIN abre el modal con la misma puntuación que el HUD.
- [ ] "JUGAR DE NUEVO" empieza en el nivel 1 con 0 puntos, 3 vidas y la pelota sobre la paleta.
- [ ] El teclado funciona con normalidad en el modal y fuera del reproductor.
- [ ] Al salir y volver no hay velocidad duplicada, sonidos ni teclas capturadas.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] Asteroides, CAÍDA y los juegos simulados siguen funcionando.

**Juego**

- [ ] La pantalla de inicio muestra los controles y "Sprites: Petraheim".
- [ ] `←`, `→` y el ratón mueven la paleta sin salirse de la pantalla.
- [ ] La pelota no sale hasta pulsar `Espacio` o hacer clic.
- [ ] Un golpe en el centro de la paleta sale vertical y uno en un extremo sale a 60° hacia ese lado.
- [ ] Un golpe en el lateral de un bloque invierte la dirección horizontal.
- [ ] La pelota no atraviesa la paleta ni los bloques en el nivel 5.
- [ ] Romper un bloque suma 10 por el nivel y muestra su explosión.
- [ ] Al perder la pelota baja una vida en el HUD.
- [ ] Al limpiar un nivel del 1 al 4, el HUD sube de nivel y aparece el patrón siguiente.
- [ ] Perder la tercera vida abre el modal con "FIN DEL JUEGO".
- [ ] Limpiar el nivel 5 suma 1.000 por vida restante y abre el modal con "¡VICTORIA!".
- [ ] Suenan los rebotes y las roturas, y `M` los silencia.
- [ ] La preferencia de silencio se conserva al recargar la página.
- [ ] El canvas no muestra marcador, vidas, nivel ni "GAME OVER".

**Ranking**

- [ ] Guardar una partida crea una fila en `scores` con `game_id = 'bloque-buster'`.
- [ ] La puntuación aparece en `/games/bloque-buster` y en `/salon`.
- [ ] En `games`, solo `asteroides`, `caida` y `bloque-buster` tienen `has_leaderboard = true`.

## Decisiones tomadas y descartadas

- **Sí:** usar la ficha `bloque-buster`. **No:** crear una ficha nueva.
- **Sí:** saque manual, ángulo en la paleta y rebote lateral. **No:** porte fiel de las físicas, que no deja apuntar.
- **Sí:** velocidad constante por nivel, con las medidas del original. **No:** acelerar cada 10 bloques.
- **Sí:** teclado y ratón. **No:** solo teclado.
- **Sí:** terminar con victoria en el nivel 5. **No:** repetir los niveles sin fin.
- **Sí:** 10 × nivel y bonus por vida, para que haya diferencias en el ranking. **No:** 10 puntos fijos por bloque.
- **Sí:** spritesheet original con crédito en pantalla y en `CREDITS.md`. **No:** formas neón dibujadas en canvas.
- **Sí:** los dos mp3 originales, con `M` y la preferencia `av-sound`. **No:** botón de silencio.
- **Sí:** "¡VICTORIA!" al ganar y "FIN DEL JUEGO" al perder.
- **No:** el selector de nivel de la pausa del original, que alteraría el ranking.

## Riesgos identificados

| Riesgo                                                      | Mitigación                                                                              |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| La pelota rápida atraviesa la paleta o los bloques          | Simular en pasos de 8 px como máximo.                                                   |
| El navegador bloquea el audio y `play()` rechaza la promesa | Capturar el rechazo; el juego sigue sin sonido.                                         |
| El spritesheet tarda en cargar                              | No avanzar la partida hasta que cargue.                                                 |
| La licencia del spritesheet solo dice "Credits Appreciated" | Acreditar al autor. Si la app se publica con fines comerciales, revisar la licencia.    |
| Con `cacheComponents`, el catálogo puede seguir sin ranking | Comprobar el modal de `bloque-buster` tras aplicar la migración y reconstruir si falta. |

## Qué **no** está en este spec

- Power-ups ni bloques resistentes.
- Controles táctiles.
- Selector de nivel, temas ni skins.
- Otros juegos reales.

Cada una de estas cosas, si llega, va en su propio spec.
