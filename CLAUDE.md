# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault: a platform to play retro-style games online and compete for the highest score. UI copy, code comments, specs and the README are in Spanish.

Current state:

- **Playable games:** `asteroides`, `caida` (Tetris), `bloque-buster` (Arkanoid), `serpentina` (Snake), `invasores`, `ranaria` (road and river crossing) and `gloton` (original maze game), each with a real leaderboard.
- **Simulated games:** `duelo-pixel` only shows a decorative arena with a fake score, and has no leaderboard.
- **Login is simulated:** `lib/session.tsx` only stores a name in `localStorage` (`av_user`); the password is ignored. Supabase Auth is not wired to the UI, so scores are saved anonymously under a free-form name.

## Commands

- `npm run dev`: dev server (Turbopack)
- `npm run build` / `npm start`: production build / serve
- `npm run lint`: ESLint
- There is no test runner. Verify with lint, build and by playing in the browser.

## Skills

Usa siempre `/frontend-design` para diseñar la interfaz de usuario, respetando el diseño neón actual.

The project is spec-driven: every feature has a numbered spec in `specs/`.

- `/spec`: write a spec for a feature.
- `/nuevo-juego <reference folder or idea>`: write the spec for a new playable game (project's own skill). It writes no code.
- `/spec-impl <NN-slug>`: implement an approved spec step by step. Per `specs/.spec-config.yml`, it creates the `spec-NN-slug` branch automatically and does not commit.
- `/spec-impl-game <NN-slug>`: implement an approved game spec by following `/spec-impl`, then run `skin-designer` and `mobile-porter` on that game, one after the other (project's own skill).

All four can only be started by the user. Skills live in `.agents/skills/`; `.claude/skills/` only holds symlinks to them. `spec` and `spec-impl` come from `Klerith/fernando-skills`, and `frontend-design` from `anthropics/skills` (`skills-lock.json`).

## Agents

- `game-planner` (`.claude/agents/game-planner.md`): decides which game to add next and recommends one plus two alternatives. Use it before `/nuevo-juego`, when the user asks what game to add or wants ideas. It writes no code or specs.
- Its state lives in `.claude/agent-memory/game-planner/`: `MEMORY.md` (recommended games and whether they were accepted or rejected) and `TODO.md` (every idea, alternatives included).
- When the user accepts or rejects a suggestion, pass the decision and the reason to the agent so it records them. Don't edit those files by hand.
- `game-jam` (`.claude/agents/game-jam.md`): given a theme, designs one game and writes at least two full specs (base game and expansion) in `specs/game-jam/<game-id>/`, without asking questions. Use it when the user gives a jam theme; use `game-planner` when they only want to decide which game to add. It writes no code.
- `skin-designer` (`.claude/agents/skin-designer.md`): audits that every real game has at least three skins (`classic` default, `neon`, `retro`), using `caida` as reference, and writes a draft spec for what is missing. Use it when the user asks to review or complete skins. It writes no code; its state lives in `.claude/agent-memory/skin-designer/`.
- `game-expander` (`.claude/agents/game-expander.md`): proposes expansions (modes, levels, power-ups, enemies, challenges) for real games only, ends every proposal by asking whether to apply it, and implements it itself (with lint and build) only after the user accepts. It touches no schema, `lib/engine.ts`, specs or other games, and does no commits. Use it when the user wants ideas to improve an existing game; use `game-planner` for new games and `skin-designer` for skins. Its state lives in `.claude/agent-memory/game-expander/` (`MEMORY.md`, `TODO.md`). Relay its final question to the user and pass the answer back to it.
- `mobile-porter` (`.claude/agents/mobile-porter.md`): reviews every route on phone and tablet sizes, using spec 13 as the reference for the player, and fixes what looks or works wrong without changing desktop. Use it when the user asks to check or fix the mobile or responsive version. It touches no engines, schema or specs, saves no scores and does no commits. Its state lives in `.claude/agent-memory/mobile-porter/`.
- `game-performance` (`.claude/agents/game-performance.md`): measures real games in a production build, fixes only the causes the measurements confirm and measures again, using spec 18 as the reference. It excludes `ranaria`, which is already optimized. Use it when the user says a game is slow or asks to measure or optimize one or all games. It only touches `lib/<game>/` (plus a shared `lib/canvas-sprites.ts` if needed), changes no rules or looks, saves no scores and does no commits. Its state lives in `.claude/agent-memory/game-performance/`.
- Jam specs are always drafts titled `JAM-NN`. `/spec-impl` only looks in `specs/`, so an approved one must first be moved there with the next free number, updating its title and dependencies.

## Stack and conventions

- Next.js 16.5.1, React 19.3.1, TypeScript (strict), Tailwind CSS v4 via the `@tailwindcss/turbopack` loader (`next.config.ts`), Supabase, and Resend for email.
- App Router only, under `app/`. Path alias `@/*` maps to the repo root (not `src/`).
- This Next.js version has breaking changes from older releases. Per `AGENTS.md`, read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code, and heed deprecation notices. For example, use the global `LayoutProps<"/">` and `PageProps<"/games/[id]">` helpers instead of hand-written props, and `proxy.ts` instead of `middleware.ts`.
- `cacheComponents` is on: request-time data must be read inside `<Suspense>`, with `connection()` where needed (see `lib/data/games.ts`). Navigating away hides a route without unmounting it, so client state must be reset explicitly (see the `useLayoutEffect` in `components/game-player.tsx`).
- `app/globals.css` holds the whole design: palette variables, component classes, `cover-*` game covers and screen themes. The app is always dark. Tailwind is imported **without preflight** on purpose, because the design relies on browser default styles.
- `next dev` regenerates the managed blocks in `AGENTS.md`; commit it along with your work rather than reverting it.
- A `PostToolUse` hook (`.claude/hooks/format-and-lint.sh`) runs on every Write/Edit: it removes all blank lines from TS/JS/JSON/CSS files, then runs Prettier and ESLint with `--fix`. Don't add the blank lines back.
- `references/` holds design templates, original games and assets. It is source material, not app code: don't edit it, and ignore the `CLAUDE.md`, specs and skills inside it.

## Architecture

### Routes

- `/` redirects to `/home` (`next.config.ts`).
- `/games` (library), `/games/[id]` (detail and leaderboard), `/games/[id]/jugar` (player), `/salon` (Hall of Fame), `/auth`.
- `/about`: contact form, sent with Resend from the Server Action in `app/about/actions.ts`.
- `/api/health/supabase`: connection check.

### Games

- `lib/engine.ts` defines the contract: each engine exports a `CreateGame` function that takes a canvas and the `onStats` / `onGameOver` callbacks, and returns `start`, `pause`, `resume` and `destroy`.
- Engines live in `lib/<game>/engine.ts`: plain TypeScript and canvas, no React. Assets and their `CREDITS.md` go in `public/games/<id>/`.
- `components/games/registry.ts` maps a game `id` to its engine, HUD fields and gamepad buttons (`touch`, required). Visible texts (title, controls, credit) live in `lib/i18n/dictionary.ts`. Games not listed there get the simulated arena.
- `components/games/touch-controls.tsx` is the on-screen gamepad (MK-II, spec 17), shown with `(pointer: coarse), (max-width: 620px)`; `game-start.tsx` uses the same query. It has fixed `up`/`down`/`left`/`right`/`a`/`b` slots (dimmed when unused) and an optional `c`. New games only declare `touch`; see `.agents/skills/nuevo-juego/integracion.md`.
- `components/game-player.tsx` owns the HUD, start screen, pause, game-over modal and score saving. Engines must not draw any of these.
- `extras: true` in the registry enables themes, skins, sound, challenges and the full pause menu. Only `caida` uses it, and that UI is specific to it.

To add a game, follow `.agents/skills/nuevo-juego/integracion.md`: engine, assets, registry entry, and a migration that sets `has_leaderboard = true`.

### Data (Supabase)

- The database is the only source for the game catalog: tables `games` and `scores`, and view `game_stats` (best score and plays). `lib/games.ts` only has types and categories.
- Use `lib/data/games.ts` and `lib/data/scores.ts` for queries instead of querying from components.
- Clients in `lib/supabase/`: `client.ts` (browser), `server.ts` (server, with cookies) and `public.ts` (server, public data without a session). `proxy.ts` at the root refreshes the session.
- Schema changes go in a new file in `supabase/migrations/`, applied with the Supabase MCP server (`.mcp.json`). If the schema changes, regenerate `lib/supabase/types.ts`.
- RLS allows public reads and score inserts only for games with `has_leaderboard`. Constraints: score is an integer from 0 to 1,000,000, and name is 1 to 10 characters.

### Environment

Copy `.env.example` to `.env.local`. Supabase needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; the contact form needs `RESEND_API_KEY` and `CONTACT_TO_EMAIL`.
