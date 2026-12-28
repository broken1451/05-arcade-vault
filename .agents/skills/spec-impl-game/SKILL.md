---
name: spec-impl-game
description: Implementa el spec aprobado de un juego siguiendo /spec-impl y, al terminar, lanza los agentes skin-designer y mobile-porter, uno después del otro.
disable-model-invocation: true
argument-hint: <NN-spec-name>
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(npm run lint), Bash(npm run build), Bash(cat:*), Bash(ls:*)
---

# /spec-impl-game — Implementar el spec de un juego, con skins y móvil

## Contexto de la sesión

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "The specs/ folder does not exist"`

Configuración del flujo:
!`cat specs/.spec-config.yml 2>/dev/null || echo "No config file — defaults apply: AutoCreateBranch: true, AutoCommitSteps: false"`

## Parte 1: implementar el spec

Lee completo `.agents/skills/spec-impl/SKILL.md` y sigue sus cuatro fases al pie de la letra. No invoques `/spec-impl` con la herramienta Skill: solo lo puede lanzar el usuario.

- Donde ese archivo dice `$ARGUMENTS`, el argumento es: `$ARGUMENTS`
- Donde remite a su "Session context", usa el contexto de arriba.

Todas sus reglas siguen vigentes: validación del estado, rama, pausa tras cada paso, commits según `specs/.spec-config.yml` y alcance del spec. Si `/spec-impl` se detiene (sin argumento, spec no encontrado o sin aprobar), detente tú también y no lances ningún agente.

## Parte 2: skins y móvil

Empieza solo cuando se cumpla todo esto:

1. El usuario ha confirmado el último paso del plan.
2. `npm run lint` y `npm run build` terminan sin errores. Si fallan por el spec, arréglalo antes de seguir.

Saca el `id` del juego del spec y comprueba que está en `components/games/registry.ts`. Si el spec no es de un juego de ese registro, no lances agentes y dilo. Si el spec toca varios juegos y no está claro cuál, pregunta.

Lanza los dos agentes con la herramienta Agent, **nunca en paralelo**: no lances el segundo hasta tener el informe final del primero.

1. `skin-designer`. En el prompt, da el `id` del juego (sin juego no hace nada) y la ruta del spec implementado.
2. `mobile-porter`. En el prompt, limítalo a ese juego y sus rutas (`/games/<id>` y `/games/<id>/jugar`), y pásale los archivos que tocó `skin-designer` para que revise también el selector de skins.

Si `skin-designer` falla, no termina o deja `lint` o `build` en rojo, no lances `mobile-porter`: explica qué pasó y pregunta cómo seguir.

Los agentes no hacen commits y tú tampoco, aunque `AutoCommitSteps` sea `true`: sus cambios quedan sin confirmar para que el usuario los revise.

## Cierre

Resume los dos informes (skins añadidos, problemas de móvil corregidos, archivos tocados y resultado de lint y build) y di qué debe probar el usuario a mano. Recuerda el paso final de `/spec-impl`: verificar los criterios de aceptación y marcar el spec como "Implementado".
