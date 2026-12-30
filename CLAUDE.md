# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault: a platform to play retro-style games online and compete for the highest score. The UI is bilingual (`en` by default, and `es`), with its copy in `lib/i18n/dictionary.ts` (game titles and descriptions come from Supabase and are translated through its `catalog`): add every new text in both languages. Code comments, specs and the README are in Spanish.

Current state:

- **Playable games:** `asteroides`, `caida` (Tetris), `bloque-buster` (Arkanoid), `serpentina` (Snake), `invasores`, `ranaria` (road and river crossing) and `gloton` (original maze game), each with a real leaderboard.
- **Simulated games:** `duelo-pixel` only shows a decorative arena with a fake score, and has no leaderboard.
- **Accounts are real (spec 20):** Supabase Auth with email, Google and GitHub. Each account has a unique, fixed player name that signs its scores. Playing requires an account (`proxy.ts` and `components/game-player.tsx`); guests can only browse. The database still accepts guest scores under a free-form name, except a name that belongs to an account.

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

Jam specs (`specs/game-jam/<game-id>/`) are titled `JAM-NN`. `/spec-impl` only looks in `specs/`, so an approved one must first be moved there with the next free number, updating its title and dependencies.

## Agents

For an agent's limits, process and memory, read its definition in `.claude/agents/<name>.md`.

- [`game-planner`](.claude/agents/game-planner.md): recommends which game to add next. It writes no code or specs.
- [`game-jam`](.claude/agents/game-jam.md): turns a theme into one game with at least two full draft specs. It writes no code.
- [`game-expander`](.claude/agents/game-expander.md): proposes expansions for an existing real game and implements them only once the user accepts.
- [`skin-designer`](.claude/agents/skin-designer.md): implements the missing skins (`classic`, `neon`, `retro`) of the games it is given. It does nothing if no game is named.
- [`mobile-porter`](.claude/agents/mobile-porter.md): reviews and fixes the phone and tablet version without changing desktop.
- [`game-performance`](.claude/agents/game-performance.md): measures and optimizes real games (except `ranaria`, already optimized) without changing rules or looks.
- [`audit-app`](.claude/agents/audit-app.md): audits the security of the database and the app and reports findings with recommended fixes. It writes only one log per audit in `audit-logs/` (ignored by Git) and `references/security/auditorias.md`, with what was audited, when, and the state of each finding. It reads Supabase through the read-only `supabase-lectura` MCP server.

When the user accepts or rejects a proposal from `game-planner` or `game-expander`, pass the decision and the reason back to that agent so it records them. Don't edit `.claude/agent-memory/` by hand.

## Stack and conventions

- Next.js 16.5.1, React 19.3.1, TypeScript (strict), Tailwind CSS v4 via the `@tailwindcss/turbopack` loader (`next.config.ts`), Supabase, and Resend for email.
- App Router only, under `app/`. Path alias `@/*` maps to the repo root (not `src/`).
- This Next.js version has breaking changes from older releases. Per `AGENTS.md`, read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code, and heed deprecation notices. For example, use the global `LayoutProps<"/">` and `PageProps<"/games/[id]">` helpers instead of hand-written props, and `proxy.ts` instead of `middleware.ts`.
- `next.config.ts` adds five security headers to responses (spec 21). There is no `Content-Security-Policy`.
- `cacheComponents` is on: request-time data must be read inside `<Suspense>`, with `connection()` where needed (see `lib/data/games.ts`). Navigating away hides a route without unmounting it, so client state must be reset explicitly (see the `useLayoutEffect` in `components/game-player.tsx`).
- `app/globals.css` holds the whole design: palette variables, component classes, `cover-*` game covers and screen themes. The app is always dark. Tailwind is imported **without preflight** on purpose, because the design relies on browser default styles.
- `next dev` regenerates the managed blocks in `AGENTS.md`; commit it along with your work rather than reverting it.
- A `PostToolUse` hook (`.claude/hooks/format-and-lint.sh`) runs on every Write/Edit: it removes all blank lines from TS/JS/JSON/CSS files, then runs Prettier and ESLint with `--fix`. Don't add the blank lines back.
- `references/` holds design templates, original games and assets. It is source material, not app code: don't edit it (except `security/auditorias.md`, kept by `audit-app`), and ignore the `CLAUDE.md`, specs and skills inside it.

## Architecture

### Routes

- `/` redirects to `/home` (`next.config.ts`).
- `/games` (library), `/games/[id]` (detail and leaderboard), `/games/[id]/jugar` (player), `/salon` (Hall of Fame), `/auth`.
- `/about`: contact form, sent with Resend from the Server Action in `app/about/actions.ts`.
- `/api/health/supabase`: connection check.
- `/auth/recuperar`, `/auth/nueva-clave` and `/auth/nombre`: password recovery and name selection.
- `/auth/confirm` (email links) and `/auth/callback` (Google and GitHub): route handlers that open the session.

### Accounts

- `lib/session.tsx` exposes `status` (`loading`, `guest`, `needs-name`, `ready`), `user`, `refresh` and `signOut`. An account without a name is redirected to `/auth/nombre` from any route outside `/auth/*`. Don't call Supabase with `await` inside `onAuthStateChange`.
- The profile is created when the email is confirmed, not at sign-up. The chosen name travels in the user metadata (`player_name`).
- `lib/auth.ts` holds the name and password rules (new passwords: 8+ with lowercase, uppercase, number and symbol, mirrored in the Supabase dashboard; sign-in never validates the format), `safeNext` (use it for every `next` parameter) and the error translation.
- Signing in with a name goes through the Server Action in `app/auth/actions.ts`, which never returns the email.
- `lib/supabase/admin.ts` uses the secret key and bypasses RLS: server only.
- `proxy.ts` redirects guests from `/auth/nombre`, `/auth/nueva-clave` and `/games/[id]/jugar` to `/auth`, and sends signed-in users who open `/auth` to `next`; every other route is public.
- Email templates live in `supabase/templates/` and are pasted by hand into the Supabase dashboard. `/auth/confirm` accepts their `token_hash` and also the `code` of Supabase's default templates, which only works in the browser that asked for the email.

### Games

- `lib/engine.ts` defines the contract: each engine exports a `CreateGame` function that takes a canvas, the `onStats` / `onGameOver` callbacks and optional `options` (start level, challenge, language), and returns `start`, `pause`, `resume`, `destroy` and an optional `refreshTheme` (re-reads theme and skin).
- Engines live in `lib/<game>/engine.ts`: plain TypeScript and canvas, no React. The folder matches the game `id`, except `asteroides`, which is in `lib/asteroids/`. Assets and their `CREDITS.md` go in `public/games/<id>/`.
- `components/games/registry.ts` maps a game `id` to its engine, HUD fields and gamepad buttons (`touch`, required). Visible texts (title, controls, credit) live in `lib/i18n/dictionary.ts`. Games not listed there get the simulated arena.
- `components/games/touch-controls.tsx` is the on-screen gamepad (MK-II, spec 17), shown with `(pointer: coarse), (max-width: 620px)`; `game-start.tsx` uses the same query. It has fixed `up`/`down`/`left`/`right`/`a`/`b` slots (dimmed when unused) and an optional `c`. New games only declare `touch`; see `.agents/skills/nuevo-juego/integracion.md`.
- `lib/canvas-sprites.ts` is a shared cache of pre-drawn canvas sprites; use it for expensive drawing that doesn't change between frames.
- `components/game-player.tsx` owns the start screen, pause, game-over modal and score saving, and renders the HUD through `components/game-hud.tsx`, so that score changes don't re-render the player. Engines must not draw any of these.
- `extras: true` in the registry enables screen themes, sound controls, challenges, the full pause menu and `caida`'s own skin selector. Only `caida` uses it, and that UI is specific to it.
- Skins: `asteroides`, `bloque-buster`, `serpentina`, `ranaria` and `gloton` have `classic` (default), `neon` and `retro`, defined in the engine folder's `skins.ts`, saved through `components/games/preferences.ts` and chosen with `components/games/skin-picker.tsx`. `caida` has `neon` (default), `retro`, `pastel` and `pixel`, but no `classic`. `invasores` has no skins.
- Sound: `caida`, `bloque-buster`, `invasores`, `ranaria` and `gloton` share the mute setting in `lib/caida/audio.ts`.

To add a game, follow `.agents/skills/nuevo-juego/integracion.md`: engine, assets, registry entry, and a migration that sets `has_leaderboard = true`.

### Data (Supabase)

- The database is the only source for the game catalog: tables `games`, `scores` and `profiles` (one public name per account, never the email), and view `game_stats` (best score and plays). `lib/games.ts` only has types and categories.
- Use `lib/data/games.ts`, `lib/data/scores.ts` and `lib/data/profiles.ts` for queries instead of querying from components.
- Clients in `lib/supabase/`: `client.ts` (browser), `server.ts` (server, with cookies) and `public.ts` (server, public data without a session) and `admin.ts` (server, secret key). `proxy.ts` at the root refreshes the session.
- Schema changes go in a new file in `supabase/migrations/`, applied with the Supabase MCP server (`.mcp.json`). If the schema changes, regenerate `lib/supabase/types.ts`.
- RLS allows public reads and score inserts only for games with `has_leaderboard`. Guests can't use the name of an account; accounts can only save under their own name, and the database fills `scores.user_id` (never send it). Constraints: score is an integer from 0 to 1,000,000, and name is 1 to 10 characters; account names are 3 to 10 of `A-Z`, `Ñ`, `0-9`, `_`, `-`.

### Environment

Copy `.env.example` to `.env.local`. Supabase needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; the contact form needs `RESEND_API_KEY` and `CONTACT_TO_EMAIL`; signing in with a name needs `SUPABASE_SECRET_KEY` (never with a `NEXT_PUBLIC_` prefix).
